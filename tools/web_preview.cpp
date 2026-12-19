// Source-map preview and shared vehicle-tool server (legacy game routes retired).
// Historical Phase 7.9 implementation: 3D WEB GAME CLIENT SERVER — drives the real
// SimLoopBridge on a fixed-timestep sim thread (60 Hz, wall-clock) and
// serves the Three.js game client:
//   GET  /        -> tools/web_preview3d.html (3D game)
//   GET  /2d      -> current 3D client (legacy renderer retired)
//   GET  /world   -> static world JSON
//   GET  /state   -> latest snapshot (steer/wheel/doors/brake telemetry)
//   POST /input   -> {th,br,st} manual drive (autopilot resumes after 4 s)
//   POST /action  -> {"name":...} cockpit/body/rig/one-shot actions
//   POST /vehicle -> {"name":"mercedes_tourismo"} (current garage fleet only)
// Autopilot: pure-pursuit lane following with zone stops.
#include <arpa/inet.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>

#include <algorithm>
#include <array>
#include <atomic>
#include <cctype>
#include <cerrno>
#include <chrono>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <filesystem>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

#include <nlohmann/json.hpp>
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/rt/manufacturing.hpp"
#include "aura/rt/paths.hpp"
#include "aura/sim/cruise_ai.hpp"
#include "aura/world/audio_model.hpp"
#include "aura/world/engine_start.hpp"
#include "engine/godot/aura_bridge.hpp"
#include "source_city_policy.hpp"

namespace rt = aura::rt;
namespace sim = aura::sim;
namespace world = aura::world;
using aura::engine::SimLoopBridge;

namespace {

std::string jsonEscape(const std::string& s) {
    std::string out;
    for (char c : s) {
        if (c == '"' || c == '\\') {
            out += '\\';
            out += c;
        } else if (c == '\n') {
            out += "\\n";
        } else if (static_cast<unsigned char>(c)<0x20) {
            constexpr char hex[]="0123456789abcdef";
            out += "\\u00";
            out += hex[(static_cast<unsigned char>(c)>>4)&15];
            out += hex[static_cast<unsigned char>(c)&15];
        } else {
            out += c;
        }
    }
    return out;
}

std::string readFileOr(const std::string& path, const std::string& fallback) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return fallback;
    std::stringstream ss;
    ss << f.rdbuf();
    return ss.str();
}

const char* surfaceName(int t) {
    switch (t) {
    case 0: return "asphalt";
    case 1: return "sett";
    case 2: return "gravel";
    case 3: return "dirt";
    case 4: return "mud";
    case 5: return "grass";
    case 6: return "sand";
    case 7: return "rock";
    }
    return "asphalt";
}

const char* dayPhase(double h) {
    if (h >= 5.25 && h < 9.5) return "MORNING";
    if (h >= 9.5 && h < 14.5) return "MIDDAY";
    if (h >= 14.5 && h < 17.25) return "AFTERNOON";
    if (h >= 17.25 && h < 20.0) return "EVENING";
    return "NIGHT";
}

double wrapAngle(double a) {
    while (a > M_PI) a -= 2.0 * M_PI;
    while (a < -M_PI) a += 2.0 * M_PI;
    return a;
}

// ------------------------------------------------------------- autopilot
struct WorldCache {
    std::vector<std::array<double, 2>> zoneMid;
    int depotZone{-1};
    int parkingZone{-1};
};

struct Autopilot {
    struct LaneMeta {
        double sx{0}, sy{0}, sdx{1}, sdy{0};
        double ex{0}, ey{0}, edx{1}, edy{0};
        bool hasOut{false};
        bool valid{false};
    };

    double laneCacheFor{-999};
    int indexedLaneCount{-1};
    int tailLane{-1};
    std::vector<LaneMeta> meta;
    std::unordered_map<long long, std::vector<int>> startGrid;
    std::vector<std::array<double, 2>> laneCache;

    static long long cellKey(int cx, int cy) {
        return (static_cast<long long>(cx) << 32) ^
               static_cast<unsigned int>(cy);
    }

    void ensureIndex(SimLoopBridge& br) {
        const int nLanes = br.laneCount();
        if (nLanes == indexedLaneCount) return;
        indexedLaneCount = nLanes;
        meta.assign(static_cast<std::size_t>(std::max(0, nLanes)), LaneMeta{});
        startGrid.clear();
        for (int i = 0; i < nLanes; ++i) {
            const std::vector<double> f = br.lanePoly(i, 6.0);
            if (f.size() < 4) continue;
            LaneMeta m{};
            m.sx = f[0];
            m.sy = f[1];
            m.ex = f[f.size() - 2];
            m.ey = f[f.size() - 1];
            const double sl = std::hypot(f[2] - f[0], f[3] - f[1]);
            if (sl > 1e-4) {
                m.sdx = (f[2] - f[0]) / sl;
                m.sdy = (f[3] - f[1]) / sl;
            }
            const std::size_t k = f.size();
            const double el = std::hypot(f[k - 2] - f[k - 4], f[k - 1] - f[k - 3]);
            if (el > 1e-4) {
                m.edx = (f[k - 2] - f[k - 4]) / el;
                m.edy = (f[k - 1] - f[k - 3]) / el;
            }
            m.valid = true;
            meta[static_cast<std::size_t>(i)] = m;
            const int cx = static_cast<int>(std::floor(m.sx / 6.0));
            const int cy = static_cast<int>(std::floor(m.sy / 6.0));
            startGrid[cellKey(cx, cy)].push_back(i);
        }
        for (int i = 0; i < nLanes; ++i) {
            auto& m = meta[static_cast<std::size_t>(i)];
            if (!m.valid) continue;
            const int cx = static_cast<int>(std::floor(m.ex / 6.0));
            const int cy = static_cast<int>(std::floor(m.ey / 6.0));
            for (int dx = -1; dx <= 1 && !m.hasOut; ++dx) {
                for (int dy = -1; dy <= 1 && !m.hasOut; ++dy) {
                    auto it = startGrid.find(cellKey(cx + dx, cy + dy));
                    if (it == startGrid.end()) continue;
                    for (int j : it->second) {
                        if (j == i) continue;
                        const auto& mj = meta[static_cast<std::size_t>(j)];
                        if (std::hypot(mj.sx - m.ex, mj.sy - m.ey) < 4.8 &&
                            std::hypot(mj.ex - m.sx, mj.ey - m.sy) > 3.5 &&
                            (m.edx * mj.sdx + m.edy * mj.sdy) > -0.45) {
                            m.hasOut = true;
                            break;
                        }
                    }
                }
            }
        }
    }

    void appendLaneWaypoints(SimLoopBridge& br, int laneIdx) {
        if (laneIdx < 0 || laneIdx >= br.laneCount()) return;
        const std::vector<double> flat = br.lanePoly(laneIdx, 3.0);
        if (flat.size() < 4) return;
        const double off = br.laneTravelOffset(laneIdx);
        const std::size_t pts = flat.size() / 2;
        for (std::size_t i = 0; i < pts; ++i) {
            const std::size_t a = (i + 1 < pts) ? i : i - 1;
            const std::size_t b = (i + 1 < pts) ? i + 1 : i;
            const double dx = flat[b * 2] - flat[a * 2];
            const double dy = flat[b * 2 + 1] - flat[a * 2 + 1];
            const double h = std::atan2(dy, dx);
            const double wx = flat[i * 2] - std::sin(h) * off;
            const double wy = flat[i * 2 + 1] + std::cos(h) * off;
            if (!laneCache.empty() &&
                std::hypot(wx - laneCache.back()[0], wy - laneCache.back()[1]) < 1.1) {
                continue;
            }
            laneCache.push_back({wx, wy});
        }
        tailLane = laneIdx;
    }

    int pickNextLane(int fromLane) const {
        if (fromLane < 0 || fromLane >= static_cast<int>(meta.size())) return -1;
        const auto& m = meta[static_cast<std::size_t>(fromLane)];
        if (!m.valid) return -1;
        const int cx = static_cast<int>(std::floor(m.ex / 6.0));
        const int cy = static_cast<int>(std::floor(m.ey / 6.0));
        int bestIdx = -1;
        double bestScore = -1e9;
        for (int dx = -1; dx <= 1; ++dx) {
            for (int dy = -1; dy <= 1; ++dy) {
                auto it = startGrid.find(cellKey(cx + dx, cy + dy));
                if (it == startGrid.end()) continue;
                for (int j : it->second) {
                    if (j == fromLane) continue;
                    const auto& mj = meta[static_cast<std::size_t>(j)];
                    const double gap = std::hypot(mj.sx - m.ex, mj.sy - m.ey);
                    if (gap > 4.8) continue;
                    const double dot = m.edx * mj.sdx + m.edy * mj.sdy;
                    if (dot < -0.55) continue;
                    const bool isUTurn = std::hypot(mj.ex - m.sx, mj.ey - m.sy) < 3.8;
                    const double score = dot + (mj.hasOut ? 2.5 : 0.0) -
                                         (isUTurn ? 4.0 : 0.0) - 0.08 * gap;
                    if (score > bestScore) {
                        bestScore = score;
                        bestIdx = j;
                    }
                }
            }
        }
        return bestIdx;
    }

    void drive(SimLoopBridge& br, const WorldCache& wc, int nextTermIdx,
               bool holdAtStop, double& th, double& brk, double& steer) {
        if (holdAtStop) {
            th = 0.0;
            brk = 0.75;
            steer = 0.0;
            return;
        }
        ensureIndex(br);
        const int lane = br.playerLane();
        double px = 0.0, py = 0.0, yaw = 0.0;
        br.playerPose(px, py, yaw);
        const double u = br.playerSpeed();

        if (laneCacheFor < -900.0) {
            laneCache.clear();
            tailLane = -1;
        }

        std::size_t best = 0;
        double bestD = 1e30;
        for (std::size_t i = 0; i < laneCache.size(); ++i) {
            const double dx = laneCache[i][0] - px;
            const double dy = laneCache[i][1] - py;
            const double d = dx * dx + dy * dy;
            if (d < bestD) {
                bestD = d;
                best = i;
            }
        }

        if (laneCache.size() < 2 || bestD > 81.0) {
            laneCache.clear();
            tailLane = -1;
            int seedLane = lane;
            if (seedLane < 0 || seedLane >= br.laneCount()) {
                // Find nearest valid lane start/end if player temporarily off-lane
                double nearD = 1e30;
                for (int i = 0; i < br.laneCount(); ++i) {
                    if (!meta[static_cast<std::size_t>(i)].valid) continue;
                    const double d = std::hypot(meta[static_cast<std::size_t>(i)].sx - px,
                                                meta[static_cast<std::size_t>(i)].sy - py);
                    if (d < nearD) { nearD = d; seedLane = i; }
                }
            }
            appendLaneWaypoints(br, seedLane);
            laneCacheFor = seedLane;
            best = 0;
            bestD = 1e30;
            for (std::size_t i = 0; i < laneCache.size(); ++i) {
                const double dx = laneCache[i][0] - px;
                const double dy = laneCache[i][1] - py;
                const double d = dx * dx + dy * dy;
                if (d < bestD) { bestD = d; best = i; }
            }
        }

        // Trim waypoints well behind the coach so the rolling route stays bounded
        if (best > 10 && laneCache.size() > 20) {
            const std::size_t drop = best - 4;
            laneCache.erase(laneCache.begin(),
                            laneCache.begin() + static_cast<std::ptrdiff_t>(drop));
            best -= drop;
        }

        // Extend multi-lane city route >= 45 waypoints (~135 m) ahead across junctions
        for (int guard = 0; guard < 10 && best + 45 > laneCache.size(); ++guard) {
            const int nxtLane = pickNextLane(tailLane);
            if (nxtLane < 0) break;
            appendLaneWaypoints(br, nxtLane);
        }

        if (laneCache.size() < 2) {
            th = brk = steer = 0.0;
            return;
        }

        const double look = std::clamp(8.5 + 0.85 * std::max(0.0, u), 9.0, 38.0);
        const bool closed =
            laneCache.size() >= 8 &&
            std::hypot(laneCache.front()[0] - laneCache.back()[0],
                       laneCache.front()[1] - laneCache.back()[1]) < 2.5;
        const std::size_t n = laneCache.size();
        double rem = look;
        std::size_t seg = best;
        while (rem > 1e-3) {
            const std::size_t j = (seg + 1 < n) ? seg + 1 : (closed ? 0 : seg);
            if (j == seg) break;
            const double segLen = std::hypot(laneCache[j][0] - laneCache[seg][0],
                                             laneCache[j][1] - laneCache[seg][1]);
            if (segLen < 1e-4 || rem >= segLen) {
                rem -= segLen;
                seg = j;
                if (!closed && seg + 1 >= n) { rem = 0.0; break; }
            } else {
                break;
            }
        }
        const std::size_t nxt = (seg + 1 < n) ? seg + 1 : (closed ? 0 : seg);
        const double segLen = std::hypot(laneCache[nxt][0] - laneCache[seg][0],
                                         laneCache[nxt][1] - laneCache[seg][1]);
        const double frac = segLen > 1e-4 ? std::clamp(rem / segLen, 0.0, 1.0) : 0.0;
        const double aimX = laneCache[seg][0] +
                            frac * (laneCache[nxt][0] - laneCache[seg][0]);
        const double aimY = laneCache[seg][1] +
                            frac * (laneCache[nxt][1] - laneCache[seg][1]);
        const double aimHeading = std::atan2(aimY - py, aimX - px);
        const double err = wrapAngle(aimHeading - yaw);
        steer = std::clamp(1.25 * err, -1.0, 1.0);
        // Cruise intelligence: the researched CruiseAi contract
        // (src/aura/sim/cruise_ai.hpp - AASHTO comfort limits, 3.4 m/s^2
        // braking envelopes, HCM gap constants) replaces the old fixed
        // 13.5 m/s cruise constant and ad-hoc gap rule.
        const bool wet = false; // the preview bridge exposes no rain state
        double cruise = 0.0;
        {
            // Look-ahead segment plan from the cached lane polyline: radius
            // per waypoint triplet (circumradius) -> curve vs straight.
            std::vector<sim::CruiseAi::Segment> segs;
            double run = 0.0;
            for (std::size_t i = best; i + 2 < laneCache.size() && run < 90.0;
                 i += 2) {
                const double ax = laneCache[i][0], ay = laneCache[i][1];
                const double bx = laneCache[i + 1][0], by = laneCache[i + 1][1];
                const double cx = laneCache[i + 2][0], cy = laneCache[i + 2][1];
                const double la = std::hypot(bx - ax, by - ay);
                const double lb = std::hypot(cx - bx, cy - by);
                const double lc = std::hypot(cx - ax, cy - ay);
                double radius = 1e6;
                const double area2 =
                    std::fabs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
                if (area2 > 1e-3 && la > 0.5 && lb > 0.5 && lc > 0.5)
                    radius = la * lb * lc / area2;
                segs.push_back(
                    {radius < 80.0 ? "curve" : "straight", radius, la + lb,
                     50.0});
                run += la + lb;
            }
            if (!segs.empty()) {
                // planSpeedsKmh already applies look-ahead braking into the
                // next segment's entry speed; entry 0 is the live target.
                const std::vector<double> plan =
                    sim::CruiseAi::planSpeedsKmh(segs, u, wet);
                cruise = plan.front() / 3.6;
            } else {
                cruise = 13.5; // degenerate lane: gentle default only
            }
        }
        // Stop envelopes use the same 3.4 m/s^2 braking curve (final metres
        // blend to a linear glide reaching exactly zero at the stop point).
        const auto stopCruise = [](double d) {
            const double braking =
                std::sqrt(2.0 * sim::CruiseAi::kBrakeMps2 * std::max(0.0, d - 3.0));
            return std::min(braking, std::max(0.0, (d - 2.5) * 0.8));
        };
        const std::string& pCls = br.playerClass();
        const bool isPaxVeh = (pCls == "coach" || pCls == "bus");
        if (isPaxVeh) {
            if (nextTermIdx >= 0 && nextTermIdx < br.terminalCount()) {
                double rx = 0.0, ry = 0.0;
                br.terminalStop(nextTermIdx, rx, ry);
                const double d = std::hypot(rx - px, ry - py);
                const double stopEnv =
                    std::max(18.0, sim::CruiseAi::brakingDistance(u, 0.0) + 4.0);
                if (d < stopEnv) cruise = std::min(cruise, stopCruise(d));
                if (d < 2.5) cruise = 0.0;
            }
        } else {
            const int target = (br.jobPhase() >= 2 && br.jobPhase() <= 3)
                                   ? wc.parkingZone
                                   : wc.depotZone;
            if (target >= 0 &&
                target < static_cast<int>(wc.zoneMid.size())) {
                const double zx = wc.zoneMid[static_cast<std::size_t>(target)][0];
                const double zy = wc.zoneMid[static_cast<std::size_t>(target)][1];
                const double d = std::hypot(zx - px, zy - py);
                const double stopEnv =
                    std::max(14.0, sim::CruiseAi::brakingDistance(u, 0.0) + 3.0);
                if (d < stopEnv) cruise = std::min(cruise, stopCruise(d));
                if (d < 2.5) cruise = 0.0;
            }
        }
        // Car-follow: bounded braking into the gap ahead (researched 3.4 m/s^2)
        // instead of the old ad-hoc (fwd-15)*0.45 rule.
        for (int i = 0; i < br.agentCount(); ++i) {
            double ax = 0.0, ay = 0.0, ayaw = 0.0;
            br.agentPose(i, ax, ay, ayaw);
            const double dx = ax - px, dy = ay - py;
            const double dist = std::hypot(dx, dy);
            if (dist < 30.0) {
                const double fwd = dx * std::cos(yaw) + dy * std::sin(yaw);
                const double lat = -dx * std::sin(yaw) + dy * std::cos(yaw);
                if (fwd > 2.0 && std::fabs(lat) < 2.6) {
                    const double gapMin = 8.0 + 1.2 * u; // standstill + time gap
                    const double room = std::max(0.0, fwd - gapMin);
                    const double safeV = std::sqrt(std::max(
                        0.0, br.agentSpeed(i) * br.agentSpeed(i) +
                                 2.0 * sim::CruiseAi::kBrakeMps2 * room));
                    cruise = std::min(cruise, safeV);
                }
            }
        }
        const double uErr = cruise - u;
        th = std::clamp(0.75 * uErr, 0.0, 1.0);
        brk = std::clamp(-1.35 * uErr, 0.0, 1.0);
    }
};

// ------------------------------------------------------------ game server
struct GameServer {
    std::mutex mtx;
    SimLoopBridge bridge;
    Autopilot ap;
    WorldCache wc;
    bool vehicleInitialized{false};
    bool terminalSession{false};
    double terminalInputAge{0.0};
    double departPulseTimer{0.0};
    std::string sourceWorldJson;
    bool sourceDraft{false};
    std::string sourceAttribution;
    std::string html3d;
    std::string threeJs;
    std::string vehicleName{"mercedes_tourismo"};
    // Per-vehicle sound identity (sound engine v3): engine voice profile id +
    // real cylinder count, cached at vehicle switch and served in /state.
    std::string audioVoice{"om470_i6"};
    int audioCyl{6};
    double manualTh{0.0}, manualBr{0.0}, manualSt{0.0};
    double brakeHoldTime{0.0};
    bool autopilotEnabled{true};
    double lastTh{0.0}, lastBr{0.0}, lastSt{0.0};
    // Engine Start/Stop Ignition: 0=OFF, 1=CRANKING, 2=RUNNING, 3=STOPPING
    int engineState{2};
    bool coachDriverOpening{false}, coachPassengerOpening{false};
    double ignTimer{0.0};
    double flareTimer{0.0};
    double starterOutTimer{0.0}; // starter whirr fade-out after the catch
    double stopEntryRpm{0.0};    // rpm at the moment of fuel cut (run-down curve)
    double synthRpm{600.0};
    std::string ignAudioEvent;
    int hornStyleOverride{-1}; // -1 = vehicle default, 0..5 = user-picked horn
    // Live Passenger Boarding & Alighting State Machine
    std::vector<int> termQueue{12, 9, 14};
    double termSpawnTimer{0.0};
    int paxOnboard{14};
    int paxToAlight{0};
    int paxBoardedThisStop{0};
    int activeTerm{-1};
    int lastServicedTerm{-1};
    int nextTargetTerm{0};
    double paxStepTimer{0.0};
    int totalPaxCarried{14};
    double paxRevenueEur{0.0};
    bool autoDoorOpened{false};
    bool paxEventBoarded{false};
    std::atomic<bool> running{true};

    struct CatalogueItem {
        const char* slug;
        const char* path;
        double price;
    };

    // Only manufactured/current garage assemblies belong in the live fleet.
    static constexpr CatalogueItem kRoster[] = {
        {"mercedes_tourismo", "vehicles/mercedes_tourismo.json", 38500.0},
    };

    struct DynItem {
        std::string slug;
        std::string path;
        double price = 28000.0;
    };

    // Manufacturing launch system: vehicles launched from the construction
    // arenas join the live roster here (data/vehicles/launches.json) so the
    // main menus can select them for testing and use.
    static std::vector<DynItem> launchedRoster() {
        std::vector<DynItem> out;
        const auto parsed = nlohmann::json::parse(
            readFileOr(rt::paths::resolveData("vehicles/launches.json"), "{}"),
            nullptr, false);
        if (!parsed.is_object() || !parsed.contains("launches") ||
            !parsed["launches"].is_array())
            return out;
        for (const auto& e : parsed["launches"]) {
            if (!e.is_object()) continue;
            DynItem d;
            d.slug = e.value("slug", "");
            if (d.slug.empty() || d.slug.find('/') != std::string::npos ||
                d.slug.find("..") != std::string::npos)
                continue;
            d.path = "vehicles/" + d.slug + ".json";
            d.price = e.value("price", 28000.0);
            out.push_back(std::move(d));
        }
        return out;
    }

    static std::vector<DynItem> roster() {
        std::vector<DynItem> out;
        for (const auto& it : kRoster) out.push_back({it.slug, it.path, it.price});
        for (auto& d : launchedRoster()) out.push_back(std::move(d));
        return out;
    }

    static bool isLaunched(const std::string& name) {
        for (const auto& d : launchedRoster())
            if (d.slug == name) return true;
        return false;
    }

    static bool currentVehicle(const std::string& name) {
        for (const auto& it : roster()) if (name == it.slug) return true;
        return false;
    }

    // Fleet catalogue (Phase 8 + Phase 9.4 casings/flavours): base price.
    static double vehiclePrice(const std::string& n) {
        for (const auto& it : roster()) {
            if (n == it.slug) return it.price;
        }
        return 28000.0;
    }

    static std::string defPath(const std::string& name) {
        for (const auto& it : roster()) {
            if (name == it.slug) return it.path;
        }
        return {};
    }

    std::string catalogueJson() {
        std::lock_guard<std::mutex> lock(mtx);
        std::ostringstream o;
        o << "{\"vehicles\":[";
        bool first = true;
        for (const auto& it : roster()) {
            rt::VehicleDef def;
            std::string err;
            if (!rt::loadVehicleDef(rt::paths::resolveData(it.path), def, err))
                continue;
            if (!first) o << ",";
            first = false;
            o << "{\"slug\":\"" << jsonEscape(it.slug)
              << "\",\"name\":\"" << jsonEscape(def.name)
              << "\",\"cls\":\"" << jsonEscape(def.vehicleClass)
              << "\",\"casing\":\"" << jsonEscape(def.rig.casing)
              << "\",\"axle\":\"" << jsonEscape(def.rig.axleLayout)
              << "\",\"cabin\":\"" << jsonEscape(def.rig.cabinFlavour)
              << "\",\"dash\":\"" << jsonEscape(def.rig.dashFlavour)
              << "\",\"seats\":" << def.rig.seats
              << ",\"mass\":" << def.params.mass
              << ",\"engine\":\"" << jsonEscape(def.rig.engineModel)
              << "\",\"engPos\":\"" << jsonEscape(def.rig.enginePosition)
              << "\",\"engCfg\":\"" << jsonEscape(def.rig.engineConfig)
              << "\",\"cyl\":" << def.rig.engineCylinders
              << ",\"disp\":" << def.rig.engineDisplacementL
              << ",\"chassis\":\"" << jsonEscape(def.rig.chassisType)
              << "\",\"susp\":\"" << jsonEscape(def.rig.suspensionType)
              << "\",\"horn\":\"" << jsonEscape(def.rig.hornStyle)
              << "\",\"engVoice\":\"" << jsonEscape(def.rig.engineVoice)
              << "\",\"brkVoice\":\"" << jsonEscape(def.rig.brakeVoice)
              << "\",\"gears\":" << def.params.drivetrain.gearRatios.size()
              << ",\"maxRpm\":" << def.params.drivetrain.maxRpm
              << ",\"price\":" << it.price
              << ",\"owned\":"
              << (bridge.careerOwnsVehicle(it.slug) ? "true" : "false")
              << "}";
        }
        o << "]}";
        return o.str();
    }

    void loadVehicle(const std::string& name) {
        if (!currentVehicle(name)) return;
        std::string err;
        const char* selectedWorld = std::getenv("AURA_WORLD");
        if (selectedWorld && *selectedWorld &&
            std::string(selectedWorld) != "nairobi" &&
            std::string(selectedWorld) != "none") {
            std::fprintf(stderr,"Retired world selection: omit AURA_WORLD for map-independent vehicle tools or use AURA_WORLD_FILE with a georeferenced source-city build.\n");
            std::exit(EXIT_FAILURE);
        }
        const char* file = std::getenv("AURA_WORLD_FILE");
        const bool sourceFileSelected = file && *file;
        // Old agents use unrelated car/truck physics and footprints. Do not
        // reintroduce them through an environment override or stale config.
        const int trafficCount = 0;
        if (const char* count = std::getenv("AURA_TRAFFIC_COUNT")) {
            if (std::string(count) != "0") {
                std::fprintf(stderr,"Legacy traffic is retired; AURA_TRAFFIC_COUNT must be 0.\n");
                std::exit(EXIT_FAILURE);
            }
        }
        if (terminalSession) {
            const char* envWorld = std::getenv("AURA_TERMINAL_WORLD");
            const char* envMapDir = std::getenv("AURA_NAIROBI_MAP_DIR");
            const std::filesystem::path nairobiPackDir =
                (envMapDir && *envMapDir)
                    ? std::filesystem::path(envMapDir)
                    : std::filesystem::path("data/generated/nairobi_upload_models_v1");

            if (!(envWorld && *envWorld) &&
                std::filesystem::exists(nairobiPackDir / "index.json")) {
                if (!bridge.loadSourceMap(
                        nairobiPackDir.string(),
                        rt::paths::resolveData(defPath(name)).string(),
                        true, 0, err)) {
                    vehicleInitialized = false;
                    std::fprintf(stderr, "Nairobi source map load failed (%s): %s\n",
                                 nairobiPackDir.string().c_str(), err.c_str());
                    return;
                }
            } else {
                std::filesystem::path termWorldPath =
                    (envWorld && *envWorld)
                        ? std::filesystem::path(envWorld)
                        : rt::paths::resolveData("scenes/cbd_terminal.json");
                if (!std::filesystem::exists(termWorldPath))
                    termWorldPath = rt::paths::resolveData("scenes/cbd_terminal.json");
                if (!bridge.loadWorld(termWorldPath,
                        rt::paths::resolveData(defPath(name)), 0, true, err)) {
                    vehicleInitialized = false;
                    std::fprintf(stderr, "CBD terminal load failed (%s): %s\n",
                                 termWorldPath.string().c_str(), err.c_str());
                    return;
                }
            }
            sourceWorldJson.clear();
            sourceDraft = false;
            sourceAttribution.clear();
        } else if (sourceFileSelected) {
            const std::string worldPath = file;
            const auto currentSource=nlohmann::json::parse(readFileOr(rt::paths::resolveData(worldPath).string(),"{}"),nullptr,false);
            if (!currentSource.is_object() || !currentSource.contains("geo") || !currentSource["geo"].is_object() ||
                !currentSource["geo"].contains("source") || !currentSource["geo"]["source"].is_object()) {
                std::fprintf(stderr,"Current city requires a georeferenced source-city build, not a legacy environment.\n");
                std::exit(EXIT_FAILURE);
            }
            if (!bridge.loadWorld(
                    rt::paths::resolveData(worldPath),
                    rt::paths::resolveData(defPath(name)), trafficCount, true, err)) {
                vehicleInitialized = false;
                std::fprintf(stderr, "loadWorld(%s) failed: %s\n", name.c_str(),
                             err.c_str());
                return;
            }
            sourceWorldJson = readFileOr(rt::paths::resolveData(worldPath).string(), "{}");
            sourceDraft = true;
            sourceAttribution = "Unreviewed local draft; inspect data provenance";
            const auto source=nlohmann::json::parse(sourceWorldJson,nullptr,false);
            if (source.is_object() && source.contains("geo") && source["geo"].is_object() &&
                source["geo"].contains("source") && source["geo"]["source"].is_object()) {
                const auto& metadata=source["geo"]["source"];
                if (metadata.contains("attribution") && metadata["attribution"].is_string())
                    sourceAttribution=metadata["attribution"].get<std::string>();
            }
        } else {
            if (!bridge.loadVehicleBench(rt::paths::resolveData(defPath(name)), err)) {
                vehicleInitialized = false;
                std::fprintf(stderr, "loadVehicleBench(%s) failed: %s\n",
                             name.c_str(), err.c_str());
                return;
            }
            sourceWorldJson.clear();
            sourceDraft = false;
            sourceAttribution.clear();
        }
        autopilotEnabled = false;
        vehicleInitialized = true;
        vehicleName = name;
        {
            // Cache the sound identity from the vehicle definition.
            rt::VehicleDef vdef;
            std::string verr;
            if (rt::loadVehicleDef(rt::paths::resolveData(defPath(name)), vdef,
                                   verr)) {
                audioVoice = vdef.rig.engineVoice.empty() ? "om470_i6"
                                                          : vdef.rig.engineVoice;
                audioCyl = std::max(2, vdef.rig.engineCylinders);
            }
        }
        bridge.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false,
                                 false); // retain the applied parking brake at spawn
        bridge.setGearMode(0); // explicit N at spawn, no implicit direction
        ap.laneCacheFor = -999;
        ap.indexedLaneCount = -1;
        autopilotEnabled = false;
        manualTh = manualBr = manualSt = 0.0;
        terminalInputAge = 0.0;
        departPulseTimer = 0.0;
        brakeHoldTime = 0.0;
        coachDriverOpening = coachPassengerOpening = false;
        engineState = 2; // RUNNING
        ignTimer = 0.0;
        flareTimer = 0.0;
        synthRpm = bridge.playerIdleRpm();
        hornStyleOverride = -1;
        const int tCnt = std::max(3, bridge.terminalCount());
        termQueue.assign(static_cast<std::size_t>(tCnt), 10);
        for (int i = 0; i < tCnt; ++i)
            termQueue[static_cast<std::size_t>(i)] = 8 + (i * 5) % 11;
        const std::string& pCls = bridge.playerClass();
        const int cap = std::max(1, bridge.seatCount());
        paxOnboard = (pCls == "coach" || pCls == "bus")
                         ? std::min(cap - 2, std::max(6, cap / 3))
                         : 0;
        paxToAlight = 0;
        paxBoardedThisStop = 0;
        activeTerm = -1;
        lastServicedTerm = -1;
        nextTargetTerm = 0;
        autoDoorOpened = false;
    }

    void load() {
        // Seed only the current manufactured garage vehicle.
        bridge.careerCredit(65000.0, "Fleet seed capital");
        (void)bridge.careerBuyVehicle("mercedes_tourismo", 0.0);
        loadVehicle(vehicleName);
        wc.zoneMid.clear();
        for (int z = 0; z < bridge.zoneCount(); ++z) {
            const std::vector<double> poly = bridge.zonePoly(z, 10.0);
            double mx = 0.0, my = 0.0;
            int n = 0;
            for (std::size_t i = 0; i + 1 < poly.size(); i += 2) {
                mx += poly[i];
                my += poly[i + 1];
                ++n;
            }
            if (n > 0) {
                mx /= n;
                my /= n;
            }
            wc.zoneMid.push_back({mx, my});
            const int t = bridge.zoneType(z);
            if (t == 0) wc.depotZone = z;
            if (t == 1 && wc.parkingZone < 0) wc.parkingZone = z;
        }
    }

    // One fixed 60 Hz sim tick (sim-thread only).
    void tick(double dt) {
        std::lock_guard<std::mutex> lock(mtx);
        // Terminal controls fail safe if the tab closes or input requests stop.
        if (terminalSession) {
            terminalInputAge += dt;
            if (terminalInputAge > 1.05) {
                manualTh = manualSt = 0.0;
                manualBr = 1.0;
                departPulseTimer = 0.0;
            }
        }
        // --- 1. Engine Start/Stop Ignition State Machine ---
        const double idleRpm = bridge.playerIdleRpm();
        if (engineState == 1) { // CRANKING: starter whirr + compression wobble
            ignTimer -= dt;
            synthRpm = world::EngineStartProfile::crankRpm(ignTimer);
            if (ignTimer <= 0.0) {
                engineState = 2; // RUNNING
                flareTimer = world::EngineStartProfile::kFlareS;
                starterOutTimer = 0.22;
                ignAudioEvent = "engine_start_catch";
            }
        } else if (engineState == 3) { // STOPPING: fuel cut -> run-down -> halt
            ignTimer -= dt;
            synthRpm = world::EngineStartProfile::runDownRpm(stopEntryRpm, ignTimer);
            if (ignTimer <= 0.0) {
                engineState = 0; // OFF (the curve is already flat at zero)
                ignAudioEvent = "engine_halt";
            }
        } else if (engineState == 0) { // OFF: residual spin-down only
            synthRpm = std::max(0.0, synthRpm - 120.0 * dt);
        } else { // RUNNING: catch flare = convex glide peak -> idle
            if (flareTimer > 0.0) flareTimer = std::max(0.0, flareTimer - dt);
            const double trueRpm = bridge.playerTrueRpm();
            const double targetRpm = world::EngineStartProfile::flareTargetRpm(
                trueRpm, flareTimer);
            synthRpm += (targetRpm - synthRpm) * std::min(1.0, 14.0 * dt);
            if (starterOutTimer > 0.0) {
                starterOutTimer -= dt;
                if (starterOutTimer <= 0.0) ignAudioEvent = "engine_starter_out";
            }
        }

        // --- 2. Live Passenger Terminal Queue & Boarding Workflow ---
        const std::string& pCls = bridge.playerClass();
        const bool isPaxVeh = (pCls == "coach" || pCls == "bus");
        const int tCnt = bridge.terminalCount();
        if (static_cast<int>(termQueue.size()) < tCnt)
            termQueue.resize(static_cast<std::size_t>(tCnt), 8);
        termSpawnTimer += dt;
        if (termSpawnTimer >= 9.0) {
            termSpawnTimer = 0.0;
            for (int t = 0; t < tCnt; ++t) {
                int& q = termQueue[static_cast<std::size_t>(t)];
                if (q < 18) ++q;
            }
        }
        double px = 0.0, py = 0.0, pyaw = 0.0;
        bridge.playerPose(px, py, pyaw);
        const double uNow = bridge.playerSpeed();
        int nearTerm = -1;
        double nearDist = 1e9;
        for (int t = 0; t < tCnt; ++t) {
            double rx = 0.0, ry = 0.0;
            bridge.terminalStop(t, rx, ry);
            const double d = std::hypot(rx - px, ry - py);
            if (d < nearDist) {
                nearDist = d;
                nearTerm = t;
            }
        }
        bool holdAutopilotForBoarding = false;
        const bool boardingLeft = false; // fixed right-side passenger entry on current LHD coach
        const auto boardingDoor = [&]() {
            return boardingLeft ? bridge.cockpit().doorLeft : bridge.cockpit().doorRight;
        };
        const auto setBoardingDoor = [&](double value) {
            bridge.setCockpitTargets(boardingLeft ? value : -1.0,
                                     boardingLeft ? -1.0 : value,
                                     -1, -1, -1, false, false, false);
        };
        if (isPaxVeh && nearTerm >= 0 && nearDist < 18.0) {
            // Reset serviced latch once we leave a terminal (> 34 m away)
            if (std::fabs(uNow) < 0.85 && nearTerm != lastServicedTerm) {
                if (activeTerm != nearTerm) {
                    activeTerm = nearTerm;
                    paxToAlight = std::min(paxOnboard, std::max(0, paxOnboard / 3));
                    paxBoardedThisStop = 0;
                    paxStepTimer = 0.45;
                }
                if (autopilotEnabled && boardingDoor() < 0.5 &&
                    !autoDoorOpened) {
                    setBoardingDoor(1.0);
                    autoDoorOpened = true;
                }
                const int cap = std::max(1, bridge.seatCount());
                int& qWait = termQueue[static_cast<std::size_t>(nearTerm)];
                const bool moreWork =
                    (paxToAlight > 0) ||
                    (qWait > 0 && paxOnboard < cap && paxBoardedThisStop < 14);
                if (moreWork) {
                    holdAutopilotForBoarding = true;
                    if (boardingDoor() > 0.55) {
                        paxStepTimer -= dt;
                        if (paxStepTimer <= 0.0) {
                            if (paxToAlight > 0) {
                                --paxToAlight;
                                paxOnboard = std::max(0, paxOnboard - 1);
                                paxStepTimer = 0.70;
                            } else if (qWait > 0 && paxOnboard < cap) {
                                --qWait;
                                ++paxOnboard;
                                ++paxBoardedThisStop;
                                ++totalPaxCarried;
                                const double fare =
                                    (pCls == "coach") ? 26.0 : 12.0;
                                paxRevenueEur += fare;
                                bridge.careerCredit(fare, "Passenger fare");
                                paxEventBoarded = true;
                                paxStepTimer = 0.82;
                            }
                        }
                    }
                } else {
                    lastServicedTerm = nearTerm;
                    activeTerm = -1;
                    if (tCnt > 0) nextTargetTerm = (nearTerm + 1) % tCnt;
                    if (autoDoorOpened && boardingDoor() > 0.2) {
                        setBoardingDoor(0.0);
                        autoDoorOpened = false;
                    }
                }
            }
        } else {
            activeTerm = -1;
            if (lastServicedTerm >= 0) {
                double lrx = 0.0, lry = 0.0;
                bridge.terminalStop(lastServicedTerm, lrx, lry);
                if (std::hypot(lrx - px, lry - py) > 36.0)
                    lastServicedTerm = -1;
            }
            if (autoDoorOpened && std::fabs(uNow) > 1.2) {
                setBoardingDoor(0.0);
                autoDoorOpened = false;
            }
        }

        // --- 3. Progressive Analog Controls / Autopilot ---
        double th = 0.0, brk = 0.0, steer = 0.0;
        if (!autopilotEnabled) {
            // A single authoritative actuator in the bridge owns response.
            // Browser and server transmit demand, not cascaded pedal ramps.
            th = std::clamp(manualTh, 0.0, 1.0);
            brk = std::clamp(manualBr, 0.0, 1.0);
            steer = std::clamp(manualSt, -1.0, 1.0);
            // Brake is always brake. Reverse is an explicit selector action;
            // holding S at a stop must never turn braking into reverse throttle.
            if (brk > 0.08) {
                th = 0.0;
                departPulseTimer = 0.0;
            } else if (departPulseTimer > 0.0) {
                departPulseTimer = std::max(0.0, departPulseTimer - dt);
                if (bridge.gearMode() != 1) {
                    departPulseTimer = 0.0;
                } else if (bridge.playerSpeed() < 2.5) {
                    th = std::max(th, 0.58);
                }
            }
        } else if (bridge.laneCount() == 0) {
            autopilotEnabled = false;
        } else if (bridge.isSourceMapActive()) {
            if (engineState == 0) {
                engineState = 1;
                ignTimer = 1.05;
                ignAudioEvent = "engine_crank";
            }
            if (!bridge.autopilotEnabled()) {
                bridge.setAutopilotEnabled(true);
            }
        } else {
            if (engineState == 0) {
                engineState = 1;
                ignTimer = 1.05;
                ignAudioEvent = "engine_crank";
            }
            if (bridge.gearMode() == -1 || bridge.gearMode() == 0)
                bridge.setGearMode(1);
            ap.drive(bridge, wc, nextTargetTerm, holdAutopilotForBoarding, th,
                     brk, steer);
        }
        // Engine OFF/CRANKING/STOPPING interlock: starter must catch before drive
        if (engineState != 2) {
            th = 0.0;
        }
        if (bridge.isSourceMapActive() && autopilotEnabled && engineState == 2) {
            bridge.stepFrame(dt);
            lastTh = bridge.smoothedThrottle();
            lastBr = bridge.smoothedBrake();
            lastSt = bridge.smoothedSteer();
        } else {
            if (bridge.autopilotEnabled()) {
                bridge.setAutopilotEnabled(false);
            }
            lastTh = th;
            lastBr = brk;
            lastSt = steer;
            bridge.setPlayerInputs(th, brk, steer);
            bridge.stepFrame(dt);
        }
    }

    // ---- /world -----------------------------------------------------------
    std::string worldJson() {
        std::lock_guard<std::mutex> lock(mtx);
        std::ostringstream o;
        o.precision(12);
        const auto parsedWorld = sourceWorldJson.empty()
            ? nlohmann::json::object()
            : nlohmann::json::parse(sourceWorldJson, nullptr, false);
        const nlohmann::json rawWorld =
            parsedWorld.is_object() ? parsedWorld : nlohmann::json::object();
        o << "{\"sourceDraft\":" << (sourceDraft ? "true" : "false")
          << ",\"scenario\":" << rawWorld.value("scenario", nlohmann::json::object()).dump()
          << ",\"presentation\":" << rawWorld.value("presentation", nlohmann::json::object()).dump()
          << ",\"sourceAttribution\":\"" << jsonEscape(sourceAttribution)
          << "\",\"trafficSide\":\"" << (bridge.leftHandTraffic() ? "left" : "right")
          << "\",\"vehicle\":\"" << jsonEscape(vehicleName)
          << "\",\"paint\":{\"r\":" << bridge.paintR()
          << ",\"g\":" << bridge.paintG()
          << ",\"b\":" << bridge.paintB() << "},\"lanes\":[";
        for (int l = 0; l < bridge.laneCount(); ++l) {
            const std::vector<double> poly = bridge.laneGeometry(l);
            if (l) o << ",";
            o << "{\"surface\":" << bridge.laneSurface(l)
              << ",\"w\":" << bridge.laneWidth(l)
              << ",\"n\":" << bridge.laneLanes(l)
              << ",\"t\":" << bridge.laneTone(l) << ",\"i\":" << l
              << ",\"pavementKey\":" << ([&]() {
                  const auto& lane=rawWorld.at("lanes").at(l);
                  if (!lane.contains("source") || !lane["source"].is_object() ||
                      !lane["source"].contains("wayId") || !lane["source"].contains("segment"))
                      return std::string("null");
                  const auto& src=lane["source"];
                  return nlohmann::json(std::to_string(src.value("wayId",0LL))+":"+
                      std::to_string(src.value("segment",0))).dump();
              }())
              << ",\"sourceNodes\":" << ([&]() {
                  const auto& lane=rawWorld.at("lanes").at(l);
                  if (!lane.contains("source") || !lane["source"].contains("nodeIds") ||
                      !lane["source"]["nodeIds"].is_array() || lane["source"]["nodeIds"].size()<2)
                      return std::string("[]");
                  const auto& nodes=lane["source"]["nodeIds"];
                  return nlohmann::json::array({nodes.front(),nodes.back()}).dump();
              }())
              << ",\"surfaceTagged\":" << ([&]() {
                  const auto& lane=rawWorld.at("lanes").at(l);
                  return lane.contains("source") && lane["source"].contains("tags") &&
                      lane["source"]["tags"].contains("surface");
              }() ? "true" : "false") << ",\"pts\":[";
            for (std::size_t i = 0; i + 3 < poly.size(); i += 4) {
                if (i) o << ",";
                o << "[" << poly[i] << "," << poly[i + 1] << ","
                  << poly[i + 2] << "," << poly[i + 3] << "]";
            }
            o << "]";
            if (bridge.hasLaneGround()) {
                o << ",\"ground\":[";
                for (std::size_t i = 0; i + 3 < poly.size(); i += 4) {
                    if (i) o << ",";
                    o << bridge.groundElevation(l, poly[i + 2]);
                }
                o << "]";
            }
            o << "}";
        }
        o << "],\"zones\":[";
        for (int z = 0; z < bridge.zoneCount(); ++z) {
            const std::vector<double> poly = bridge.zonePoly(z, 10.0);
            if (z) o << ",";
            o << "{\"type\":" << bridge.zoneType(z) << ",\"pts\":[";
            for (std::size_t i = 0; i + 1 < poly.size(); i += 2) {
                if (i) o << ",";
                o << "[" << poly[i] << "," << poly[i + 1] << "]";
            }
            o << "]}";
        }
        o << "],\"trees\":[";
        for (int t = 0; t < bridge.treeCount(); ++t) {
            double x = 0.0, y = 0.0;
            bridge.treePose(t, x, y);
            if (t) o << ",";
            o << "[" << x << "," << y << "," << bridge.treeKind(t) << "," << bridge.treeRadius(t) << "]";
        }
        o << "],\"rivers\":[";
        for (int r = 0; r < bridge.riverCount(); ++r) {
            const std::vector<double> poly = bridge.riverPoly(r);
            if (r) o << ",";
            o << "[";
            for (std::size_t i = 0; i < poly.size(); ++i) {
                if (i) o << ",";
                o << poly[i];
            }
            o << "]";
        }
        o << "],\"riverWidths\":[";
        for (int r = 0; r < bridge.riverCount(); ++r) {
            if (r) o << ",";
            o << bridge.riverWidth(r);
        }
        o << "],\"riverFlowSpeeds\":[";
        for (int r = 0; r < bridge.riverCount(); ++r) {
            if (r) o << ",";
            o << bridge.riverFlowSpeed(r);
        }
        o << "],\"speedHumps\":[";
        for (int i = 0; i < bridge.speedHumpCount(); ++i) {
            const auto* h = bridge.speedHump(i);
            const auto poly = bridge.speedHumpPoly(i);
            if (i) o << ",";
            o << "{\"lane\":" << h->lane << ",\"s\":" << h->s
              << ",\"length\":" << h->length << ",\"height\":" << h->height << ",\"pts\":[";
            for (std::size_t k = 0; k + 2 < poly.size(); k += 3) {
                if (k) o << ",";
                o << "[" << poly[k] << "," << poly[k+1] << "," << poly[k+2] << "]";
            }
            o << "]}";
        }
        o << "],\"bridges\":[";
        for (int b = 0; b < bridge.bridgeCount(); ++b) {
            const std::vector<double> deck = bridge.bridgePoly(b, 8.0);
            const std::vector<double> railL = bridge.bridgeRail(b, 0, 8.0);
            const std::vector<double> railR = bridge.bridgeRail(b, 1, 8.0);
            if (b) o << ",";
            int lane = -1; double s0 = 0, s1 = 0;
            bridge.bridgeWindow(b, lane, s0, s1);
            o << "{\"lane\":" << lane << ",\"s0\":" << s0 << ",\"s1\":" << s1 << ",\"deck\":[";
            for (std::size_t i = 0; i < deck.size(); ++i) {
                if (i) o << ",";
                o << deck[i];
            }
            o << "],\"railL\":[";
            for (std::size_t i = 0; i < railL.size(); ++i) {
                if (i) o << ",";
                o << railL[i];
            }
            o << "],\"railR\":[";
            for (std::size_t i = 0; i < railR.size(); ++i) {
                if (i) o << ",";
                o << railR[i];
            }
            o << "]}";
        }
        o << "],\"terminals\":[";
        for (int i = 0; i < bridge.terminalCount(); ++i) {
            double tx = 0.0, ty = 0.0;
            bridge.terminalPose(i, tx, ty);
            double rx = 0.0, ry = 0.0;
            bridge.terminalRoad(i, rx, ry);
            if (i) o << ",";
            o << "[" << tx << "," << ty << "," << bridge.terminalRadius(i)
              << "," << bridge.terminalYaw(i) << "," << rx << "," << ry
              << ",\"" << jsonEscape(bridge.terminalName(i)) << "\"]";
        }
        o << "],\"sites\":[";
        for (int i = 0; i < bridge.siteCount(); ++i) {
            double sx = 0.0, sy = 0.0, syaw = 0.0;
            bridge.sitePose(i, sx, sy, syaw);
            if (i) o << ",";
            o << "[" << sx << "," << sy << "," << syaw << ","
              << bridge.siteLength(i) << "]";
        }
        o << "],\"tls\":[";
        for (int i = 0; i < bridge.tlPostCount(); ++i) {
            double lx = 0.0, ly = 0.0, lyaw = 0.0;
            int lg = 0;
            bridge.tlPost(i, lx, ly, lyaw, lg);
            if (i) o << ",";
            o << "[" << lx << "," << ly << "," << lyaw << "," << lg << "]";
        }
        o << "],\"potholes\":[";
        for (int i = 0; i < bridge.potholeCount(); ++i) {
            double px4 = 0.0, py4 = 0.0;
            bridge.potholePose(i, px4, py4);
            if (i) o << ",";
            o << "[" << px4 << "," << py4 << "," << bridge.potholeRadius(i)
              << "," << bridge.potholeDepth(i) << "]";
        }
        o << "],\"roadWear\":[";
        for (int i = 0; i < bridge.wearCount(); ++i) {
            if (i) o << ",";
            o << "{\"lane\":" << bridge.wearLane(i) << ",\"s0\":" << bridge.wearS0(i)
              << ",\"s1\":" << bridge.wearS1(i) << ",\"severity\":" << bridge.wearSeverity(i) << "}";
        }
        o << "],\"tolls\":[";
        for (int i = 0; i < bridge.tollCount(); ++i) {
            double tx = 0.0, ty = 0.0, tyaw = 0.0;
            bridge.tollPose(i, tx, ty, tyaw);
            if (i) o << ",";
            o << "[" << tx << "," << ty << "," << tyaw << ",\""
              << jsonEscape(bridge.tollName(i)) << "\"," << bridge.tollRoadWidth(i) << "]";
        }
        o << "],\"flyovers\":[";
        for (int i = 0; i < bridge.flyoverCount(); ++i) {
            int fl = -1;
            double fs0 = 0.0, fs1 = 0.0, fh = 0.0;
            bridge.flyoverWindow(i, fl, fs0, fs1, fh);
            double fx = 0.0, fy = 0.0;
            bridge.flyoverCenter(i, fx, fy);
            const char* fstatus = bridge.flyoverStatus(i);
            bool rampIn = true, rampOut = true;
            bridge.flyoverRampFlags(i, rampIn, rampOut);
            if (i) o << ",";
            o << "[" << fl << "," << fx << "," << fy << "," << (fs1 - fs0)
              << "," << fh << "," << fs0 << "," << fs1 << ","
              << bridge.flyoverRamp(i) << ",\"" << jsonEscape(bridge.flyoverName(i)) << "\"";
            if (fstatus && fstatus[0] != '\0') {
                o << ",\"" << jsonEscape(fstatus) << "\",\""
                  << jsonEscape(bridge.flyoverMethod(i)) << "\",\""
                  << jsonEscape(bridge.flyoverConfidence(i)) << "\","
                  << (rampIn ? "true" : "false") << ","
                  << (rampOut ? "true" : "false");
            }
            o << "]";
        }
        o << "],\"terrainPatches\":[";
        for (int i = 0; i < bridge.terrainPatchCount(); ++i) {
            const auto* p = bridge.terrainPatch(i);
            if (i) o << ",";
            o << "[" << p->x << "," << p->y << "," << p->r << "," << static_cast<int>(p->surface) << "]";
        }
        o << "],\"mudpits\":[";
        for (int m = 0; m < bridge.mudCount(); ++m) {
            double mx2 = 0.0, my2 = 0.0;
            bridge.mudPose(m, mx2, my2);
            if (m) o << ",";
            o << "[" << mx2 << "," << my2 << "," << bridge.mudRadius(m)
              << "]";
        }
        o << "],\"fords\":[";
        for (int f = 0; f < bridge.fordCount(); ++f) {
            const std::vector<double> fp = bridge.fordPoly(f, 3.0);
            if (f) o << ",";
            o << "[";
            for (std::size_t k = 0; k < fp.size(); ++k) {
                if (k) o << ",";
                o << fp[k];
            }
            o << "]";
        }
        o << "],\"buildings\":[";
        for (int b2 = 0; b2 < bridge.buildingCount(); ++b2) {
            double bx = 0.0, by = 0.0, bw = 0.0, bh = 0.0;
            bridge.buildingPose(b2, bx, by);
            bridge.buildingDims(b2, bw, bh);
            if (b2) o << ",";
            o << "[" << bx << "," << by << "," << bw << "," << bh << ","
              << bridge.buildingFloors(b2) << "," << bridge.buildingKind(b2)
              << "]";
        }
        o << "],\"sourceBuildings\":[";
        bool firstSource=true;
        for (int i=0;i<bridge.buildingCount();++i) {
            const auto* b=bridge.sourceBuilding(i);
            if (!b) continue;
            if (!firstSource) o << ",";
            firstSource=false;
            o << "{\"index\":" << i << ",\"heightM\":" << b->heightM
              << ",\"floors\":" << b->floors
              << ",\"sourceId\":\"" << jsonEscape(b->sourceId)
              << "\",\"name\":\"" << jsonEscape(b->name)
              << "\",\"heightStatus\":\"" << jsonEscape(b->heightStatus)
              << "\",\"footprint\":[";
            for (std::size_t p=0;p<b->footprint.size();++p) {
                if(p) o << ",";
                o << "[" << b->footprint[p][0] << "," << b->footprint[p][1] << "]";
            }
            o << "]}";
        }
        o << "],\"lights\":[";
        for (int s = 0; s < bridge.streetlightCount(); ++s) {
            double x = 0.0, y = 0.0;
            bridge.streetlightPose(s, x, y);
            if (s) o << ",";
            o << "[" << x << "," << y << "]";
        }
        o << "],\"crossings\":[";
        for (int i = 0; i < bridge.crossingCount(); ++i) {
            int cl = -1; double cs0 = 0.0, cs1 = 0.0;
            bridge.crossingWindow(i, cl, cs0, cs1);
            if (i) o << ",";
            o << "{\"lane\":" << cl << ",\"s0\":" << cs0
              << ",\"s1\":" << cs1 << ",\"w\":" << bridge.crossingStripeWidth(i) << "}";
        }
        o << "],\"gasStations\":[";
        for (int i = 0; i < bridge.gasStationCount(); ++i) {
            double gx = 0.0, gy = 0.0;
            bridge.gasStationPose(i, gx, gy);
            if (i) o << ",";
            o << "{\"x\":" << gx << ",\"y\":" << gy
              << ",\"w\":" << bridge.gasStationW(i)
              << ",\"d\":" << bridge.gasStationD(i)
              << ",\"p\":" << bridge.gasStationPumps(i) << "}";
        }
        o << "],\"curves\":[";
        for (int i = 0; i < bridge.curveCount(); ++i) {
            int cl = -1; double cs = 0.0, crad = 0.0, cbank = 0.0, csev = 0.0;
            bridge.curveInfo(i, cl, cs, crad, cbank, csev);
            if (i) o << ",";
            o << "{\"lane\":" << cl << ",\"s\":" << cs
              << ",\"r\":" << crad << ",\"b\":" << cbank
              << ",\"v\":" << csev << "}";
        }
        o << "]";
        if (bridge.hasLaneGround()) {
            o << ",\"groundDatumM\":" << bridge.groundDatumM();
        }
        if (bridge.tunnelCount() > 0) {
            o << ",\"tunnels\":[";
            for (int i = 0; i < bridge.tunnelCount(); ++i) {
                const auto* tn = bridge.tunnel(i);
                if (!tn) continue;
                if (i) o << ",";
                o << "{\"wayId\":" << tn->wayId
                  << ",\"name\":\"" << jsonEscape(tn->name)
                  << "\",\"status\":\"" << jsonEscape(tn->status)
                  << "\",\"lanes\":[";
                for (std::size_t k = 0; k < tn->lanes.size(); ++k) {
                    if (k) o << ",";
                    o << tn->lanes[k];
                }
                o << "]}";
            }
            o << "]";
        }
        o << "}";
        return o.str();
    }

    // ---- /state -----------------------------------------------------------
    std::string stateJson() {
        std::lock_guard<std::mutex> lock(mtx);
        std::ostringstream o;
        double px = 0.0, py = 0.0, pyaw = 0.0;
        std::string riverJson, ambJson, terrainH, crossJson, gsJson, curveJson;
        double treeSway = 0.0;
        {
            std::ostringstream rv;
            for (int r = 0; r < bridge.riverCount(); ++r) {
                if (r) rv << ",";
                rv << "{\"d\":" << bridge.riverDepth(r)
                   << ",\"f\":" << bridge.riverFlood(r)
                   << ",\"v\":" << bridge.riverCurrentSpeed(r)
                   << ",\"s\":" << bridge.riverFlowNorm(r) << "}";
            }
            riverJson = rv.str();
            std::ostringstream ab;
            for (int i = 0; i < bridge.ambienceLayerCount(); ++i) {
                if (i) ab << ",";
                ab << bridge.ambienceLayer(i);
            }
            ambJson = ab.str();
            std::ostringstream tn;
            const std::vector<float>& th = bridge.terrainHeights();
            for (std::size_t i = 0; i < th.size(); ++i) {
                if (i) tn << ",";
                tn << th[i];
            }
            terrainH = tn.str();
            std::ostringstream cx;
            for (int i = 0; i < bridge.crossingCount(); ++i) {
                if (i) cx << ",";
                int lane = -1; double s0 = 0.0, s1 = 0.0;
                bridge.crossingWindow(i, lane, s0, s1);
                cx << "{\"l\":" << lane << ",\"s0\":" << s0
                   << ",\"s1\":" << s1
                   << ",\"w\":" << bridge.crossingStripeWidth(i) << "}";
            }
            crossJson = cx.str();
            std::ostringstream gs;
            for (int i = 0; i < bridge.gasStationCount(); ++i) {
                if (i) gs << ",";
                double x = 0.0, y = 0.0;
                bridge.gasStationPose(i, x, y);
                gs << "{\"x\":" << x << ",\"y\":" << y
                   << ",\"w\":" << bridge.gasStationW(i)
                   << ",\"d\":" << bridge.gasStationD(i)
                   << ",\"p\":" << bridge.gasStationPumps(i) << "}";
            }
            gsJson = gs.str();
            std::ostringstream cv;
            for (int i = 0; i < bridge.curveCount(); ++i) {
                if (i) cv << ",";
                int lane = -1; double s = 0.0, rad = 0.0, bank = 0.0, sev = 0.0;
                bridge.curveInfo(i, lane, s, rad, bank, sev);
                cv << "{\"l\":" << lane << ",\"s\":" << s
                   << ",\"r\":" << rad << ",\"b\":" << bank
                   << ",\"v\":" << sev << "}";
            }
            curveJson = cv.str();
            if (bridge.treeSwayCount() > 0) {
                static const auto s0 = std::chrono::steady_clock::now();
                const double simTime =
                    std::chrono::duration<double>(std::chrono::steady_clock::now() - s0).count();
                treeSway = bridge.treeSway(0, bridge.wind01(), simTime);
            }
        }
        bridge.playerPose(px, py, pyaw);
        const world::Dashboard& d = bridge.dashboard();
        const world::CockpitState& c = bridge.cockpit();
        const world::AudioMix& a = bridge.audioMix();
        const world::CameraRigState& cam = bridge.cameraRig();
        const double h = bridge.timeOfDayHours();
        double sky[3]{0, 0, 0}, sun[3]{0, 0, 0};
        bridge.skyColor(sky);
        bridge.sunColor(sun);
        const int hh = static_cast<int>(h);
        const int mm = static_cast<int>((h - hh) * 60.0);
        o << "{\"trafficSide\":\"" << (bridge.leftHandTraffic() ? "left" : "right")
          << "\",\"vehicle\":\"" << jsonEscape(vehicleName)
          << "\",\"player\":{\"x\":" << px << ",\"y\":" << py
          << ",\"yaw\":" << pyaw << ",\"u\":" << bridge.playerSpeed()
          << ",\"v\":" << bridge.playerLateralVel()
          << ",\"lane\":" << bridge.playerLane()
          << ",\"dirt\":" << bridge.bodyDirt()
          << ",\"steer\":" << bridge.playerSteerAngle()
          << ",\"wSpin\":" << bridge.playerWheelOmega()
          << ",\"wSpinF\":" << bridge.playerFrontOmega()
          << ",\"wRoll\":" << bridge.playerRollOmega()
          << ",\"stSt\":" << bridge.smoothedSteer()
          << ",\"ax\":" << bridge.playerAx()
          << ",\"ay\":" << bridge.playerAy()
          << ",\"yawRate\":" << bridge.playerYawRate()
          << ",\"wTorque\":" << bridge.playerWheelTorque()
          << ",\"fzF\":" << bridge.playerAxleLoadN(0)
          << ",\"fzR\":" << bridge.playerAxleLoadN(1)
          << ",\"slipF\":" << bridge.playerSlipRatio(0)
          << ",\"slipR\":" << bridge.playerSlipRatio(1)
          << ",\"wheelR\":" << bridge.playerWheelRadiusM()
          << ",\"wb\":" << bridge.playerWheelbaseM()
          << ",\"cgFront\":" << bridge.playerCgToFrontAxleM()
          << ",\"hcg\":" << bridge.playerCgHeightM()
          << ",\"jolt\":" << bridge.potholeJolt()
          << ",\"elevation\":" << bridge.playerElevation()
          << ",\"slope\":" << bridge.playerSlopeRad() << ",\"terrainRoll\":" << bridge.playerTerrainRollRad()
          << ",\"tirePressureScale\":" << bridge.playerTirePressureScale()
          << ",\"tirePressure\":[" << bridge.playerTirePressureKpa(0) << "," << bridge.playerTirePressureKpa(1) << "]"
          << ",\"tireDeflection\":[" << bridge.playerTireDeflectionM(0) << "," << bridge.playerTireDeflectionM(1) << "," << bridge.playerTireDeflectionM(2) << "," << bridge.playerTireDeflectionM(3) << "]"
          << ",\"tireBulge\":[" << bridge.playerTireBulgeFrac(0) << "," << bridge.playerTireBulgeFrac(1) << "," << bridge.playerTireBulgeFrac(2) << "," << bridge.playerTireBulgeFrac(3) << "]"
          << ",\"roadWheelHeight\":[" << bridge.playerRoadWheelHeight(0) << "," << bridge.playerRoadWheelHeight(1) << "," << bridge.playerRoadWheelHeight(2) << "," << bridge.playerRoadWheelHeight(3) << "]"
          << ",\"roadHeave\":" << bridge.playerRoadHeave()
          << ",\"roadPitch\":" << bridge.playerRoadPitch()
          << ",\"firingHz\":" << bridge.playerFiringHz()
          << ",\"engineLoad\":" << bridge.playerEngineLoad()
          << ",\"turboRpm\":" << bridge.playerTurboSpoolRpm()
          << ",\"backpressure\":" << bridge.playerExhaustBackpressure()
          << ",\"bump\":" << bridge.playerWheelBumpImpulse()
          << ",\"vehHits\":" << bridge.vehicleHits()
          << "},\"drive\":{\"mode\":" << bridge.gearMode()
          << ",\"manGear\":" << bridge.manualGear()
          << ",\"gearCount\":" << bridge.gearCount()
          << ",\"rev\":" << (bridge.playerReverse() ? "true" : "false")
          << ",\"retarder\":" << bridge.playerRetarder()
          << ",\"diffLock\":" << (bridge.playerDiffLock() ? "true" : "false")
          << ",\"maxRpm\":" << bridge.playerMaxRpm()
          << ",\"idleRpm\":" << bridge.playerIdleRpm()
          << ",\"engState\":" << engineState
          << ",\"hornIdx\":" << hornStyleOverride
          << "},\"body\":{\"hood\":" << bridge.bodyPart(0)
          << ",\"boot\":" << bridge.bodyPart(1)
          << ",\"fuelFlap\":" << bridge.bodyPart(2)
          << ",\"battery\":" << bridge.bodyPart(3)
          << ",\"derate\":" << bridge.bayDerate()
          << ",\"bay\":[" << bridge.bayCondition(0) << ","
          << bridge.bayCondition(1) << "," << bridge.bayCondition(2) << ","
          << bridge.bayCondition(3) << "," << bridge.bayCondition(4) << ","
          << bridge.bayCondition(5) << "]"
          << "},\"autopilot\":" << (autopilotEnabled ? "true" : "false")
          << ",\"sourceMapActive\":" << (bridge.isSourceMapActive() ? "true" : "false")
          << ",\"mapCell\":[" << bridge.sourceMapStreamer().currentCellX()
          << "," << bridge.sourceMapStreamer().currentCellY() << "]"
          << ",\"activeTileCount\":" << bridge.sourceMapStreamer().activeTileIds().size()
          << ",\"demand\":{\"th\":" << lastTh << ",\"br\":" << lastBr << ",\"st\":" << lastSt
          << "},\"input\":{\"th\":" << bridge.smoothedThrottle() << ",\"br\":" << bridge.smoothedBrake()
          << ",\"st\":" << bridge.smoothedSteer() << "},\"doors\":{\"dl\":" << c.doorLeft
          << ",\"dr\":" << c.doorRight << ",\"wl\":" << c.windowLeft
          << ",\"wr\":" << c.windowRight << "},\"class\":\""
          << jsonEscape(bridge.playerClass()) << "\",\"liv\":{\"i\":"
          << bridge.liveryIndex() << ",\"pattern\":\""
          << jsonEscape(bridge.liveryPattern()) << "\",\"cabin\":\""
          << jsonEscape(bridge.cabinFlavour()) << "\",\"plate\":\""
          << jsonEscape(bridge.paintPlate()) << "\",\"company\":\""
          << jsonEscape(bridge.paintCompany()) << "\",\"accent\":["
          << bridge.paintAccentR() << "," << bridge.paintAccentG() << ","
          << bridge.paintAccentB() << "],\"rgb\":["
          << bridge.paintR() << "," << bridge.paintG() << ","
          << bridge.paintB() << "],\"n\":[";
        for (int li = 0; li < bridge.liveryCount(); ++li) {
            if (li) o << ",";
            o << "{\"name\":\""
              << jsonEscape(bridge.liveryName(li)) << "\",\"price\":"
              << bridge.liveryPrice(li) << ",\"rgb\":["
              << bridge.liveryColorAt(li, 0) << "," << bridge.liveryColorAt(li, 1)
              << "," << bridge.liveryColorAt(li, 2) << "],\"pattern\":\""
              << jsonEscape(bridge.liveryPatternAt(li)) << "\",\"cabin\":\""
              << jsonEscape(bridge.liveryCabinAt(li)) << "\"}";
        }
        o << "]},\"dash\":{"
          << "\"speed\":" << d.speedKmh << ",\"rpm\":" << synthRpm
          << ",\"gear\":" << (engineState == 2 ? d.gear : 0)
          << ",\"fuel\":" << d.fuelFrac
          << ",\"lights\":" << (c.lightsOnEffective ? "true" : "false")
          << ",\"handbrake\":" << (d.handbrakeOn ? "true" : "false")
          << ",\"wiper\":" << d.wiper
          << ",\"warn\":"
          << ((d.engineWarning || d.serviceDue || d.blownFront ||
               d.blownRear)
                  ? "true"
                  : "false")
          << ",\"hoodOpen\":" << (d.hoodOpen ? "true" : "false")
          << ",\"garagePart\":" << d.garagePart
          << ",\"garageProgress\":" << d.garageProgress
          << ",\"upgrades\":" << bridge.jobUpgrades()
          << ",\"doorAjar\":" << (d.doorAjar ? "true" : "false")
          << ",\"shiftMode\":" << d.shiftMode
          << ",\"epbc\":" << (d.epbcActive ? "true" : "false")
          << ",\"epbcArmed\":" << (d.epbcArmed ? "true" : "false")
          << "},\"tod\":{\"h\":" << h << ",\"mm\":" << mm << ",\"phase\":\""
          << dayPhase(h) << "\",\"dark\":" << bridge.darkness01()
          << ",\"vis\":" << bridge.visibility01() << ",\"elev\":"
          << bridge.sunElevation() << ",\"dayLen\":"
          << bridge.dayLengthSeconds()
          << ",\"solar\":{\"model\":\""
          << (bridge.geographicSunEnabled() ? "noaa-fractional-year" : "stylized")
          << "\",\"valid\":" << (bridge.sunPosition().valid ? "true" : "false")
          << ",\"directionENU\":[" << bridge.sunPosition().east << ","
          << bridge.sunPosition().north << "," << bridge.sunPosition().up << "]"
          << ",\"altitudeDeg\":" << bridge.sunPosition().altitudeDeg
          << ",\"azimuthDeg\":" << bridge.sunPosition().azimuthDeg
          << ",\"localDate\":[" << bridge.sunPosition().year << ","
          << bridge.sunPosition().month << "," << bridge.sunPosition().day << "]"
          << ",\"utcOffsetHours\":" << bridge.sunUtcOffsetHours()
          << ",\"dateStatus\":\"authored-scenario-not-map-snapshot\"}"
          << ",\"sky\":[" << sky[0] << ","
          << sky[1] << "," << sky[2] << "],\"sun\":[" << sun[0] << ","
          << sun[1] << "," << sun[2] << "],\"ambE\":"
          << bridge.ambientEnergy()  << ",\"moon\":{\"model\":\"stylized-opposite-clock-arc\",\"elev\":" << bridge.moonElevation() << ",\"phase\":" << bridge.moonPhase() << ",\"ill\":" << bridge.moonIllum() << ",\"light\":" << bridge.moonlight01()<< "}},\"weather\":{\"rain\":"
          << bridge.rain01() << ",\"fog\":" << bridge.fog01()
          << ",\"rainManual\":" << (bridge.rainManual() ? "true" : "false")
          << ",\"regionalClimate\":" << (bridge.regionalClimateActive() ? "true" : "false")
          << ",\"temperatureC\":" << bridge.airTemperatureC()
          << ",\"wetness\":" << bridge.surfaceWetness01()
          << ",\"cloud\":\"" << bridge.cloudRegime() << "\",\"snow\":" << bridge.snow01() << ",\"snowAcc\":" << bridge.snowAccum01() << ",\"wind\":" << bridge.wind01() << "},\"surf\":{\"t\":" << bridge.surfaceType()
          << ",\"n\":\"" << surfaceName(bridge.surfaceType())
          << "\",\"mu\":" << bridge.surfaceMu() << "},\"river\":[" << riverJson << "]" << ",\"amb\":[" << ambJson << "]" << ",\"terrain\":{\"graded\":true,\"c\":" << bridge.terrainCols() << ",\"r\":" << bridge.terrainRows() << ",\"cell\":" << bridge.terrainCell() << ",\"x0\":" << bridge.terrainX0() << ",\"y0\":" << bridge.terrainY0() << ",\"h\":[" << terrainH << "]}" << ",\"cross\":[" << crossJson << "],\"gas\":[" << gsJson << "],\"curve\":[" << curveJson << "],\"treeSway\":" << treeSway << ",\"audio\":{\"cls\":\""
          << jsonEscape(bridge.playerClass()) << "\",\"voice\":\""
          << jsonEscape(audioVoice) << "\",\"cyl\":" << audioCyl
          << ",\"fire\":"
          << (engineState == 2 ? a.engine.firingHz
                               : (engineState == 1 ? 14.0 : 0.0))
          << ",\"load\":" << (engineState == 2 ? a.engine.load : 0.0)
          << ",\"brake\":" << a.brakeGain
          << ",\"turbo\":" << (engineState == 2 ? a.turboGain : 0.0)
          << ",\"intake\":" << (engineState == 2 ? a.intakeGain : 0.0)
          << ",\"clat\":" << (engineState == 2 ? a.clatterGain : 0.0)
          << ",\"gHz\":" << a.gearWhineHz
          << ",\"gG\":" << a.gearWhineGain << ",\"road\":" << a.road.gain
          << ",\"rough\":" << a.road.roughness << ",\"skid\":"
          << a.skidGain << ",\"wind\":" << a.windGain
          << ",\"wiper\":" << a.wiperHz << ",\"harm\":["
          << a.engine.harmonics[0] << "," << a.engine.harmonics[1] << ","
          << a.engine.harmonics[2] << "," << a.engine.harmonics[3] << ","
          << a.engine.harmonics[4] << "],\"events\":[";
        int evEmitted = 0;
        for (int e = 0; e < bridge.audioEventCount(); ++e) {
            if (evEmitted++) o << ",";
            o << "{\"n\":\"" << jsonEscape(bridge.audioEventName(e))
              << "\",\"i\":" << bridge.audioEventIntensity(e) << "}";
        }
        if (!ignAudioEvent.empty()) {
            if (evEmitted++) o << ",";
            o << "{\"n\":\"" << jsonEscape(ignAudioEvent) << "\",\"i\":0.9}";
            ignAudioEvent.clear();
        }
        if (paxEventBoarded) {
            if (evEmitted++) o << ",";
            o << "{\"n\":\"pax_fare_beep\",\"i\":0.75}";
            paxEventBoarded = false;
        }
        o << "]},\"cam\":{\"fov\":" << cam.fovAddDeg
          << ",\"shake\":" << cam.shake << ",\"sway\":" << cam.lateralSway
          << ",\"pitch\":" << cam.pitchBob << ",\"look\":"
          << cam.lookAheadYaw << "},\"job\":{\"phase\":"
          << bridge.jobPhase() << ",\"cargo\":" << bridge.jobCargoKg()
          << ",\"money\":" << bridge.jobMoneyEur()
          << ",\"fuel\":" << bridge.jobFuelFrac()
          << ",\"dist\":" << bridge.playerDistance()
          << "},\"car\":{\"bal\":" << bridge.careerBalance()
          << ",\"day\":" << bridge.careerDay()
          << ",\"pend\":" << (bridge.careerHasPending() ? "1" : "0")
          << ",\"veh\":\"" << jsonEscape(vehicleName) << "\"";
        o << ",\"offers\":[";
        for (int i = 0; i < bridge.careerOfferCount(); ++i) {
            if (i) o << ",";
            o << "{\"id\":" << bridge.careerOfferId(i)
              << ",\"c\":\"" << jsonEscape(bridge.careerOfferCargo(i))
              << "\",\"kg\":" << bridge.careerOfferMassKg(i)
              << ",\"val\":" << bridge.careerOfferValueEur(i)
              << ",\"d\":" << bridge.careerOfferDaysLeft(i) << "}";
        }
        o << "],\"drv\":[";
        for (int i = 0; i < bridge.driverCount(); ++i) {
            if (i) o << ",";
            o << "{\"n\":\"" << jsonEscape(bridge.driverName(i))
              << "\",\"sk\":" << bridge.driverSkill(i)
              << ",\"w\":" << bridge.driverWageEurPerDay(i)
              << ",\"h\":" << (bridge.driverHired(i) ? 1 : 0) << "}";
        }
        o << "],\"ownl\":[";
        for (int i = 0; i < bridge.liveryCount(); ++i) {
            const std::string key =
                vehicleName + "/" + std::to_string(i);
            const bool owned = bridge.careerOwnsLivery(key) ||
                               bridge.liveryPrice(i) <= 0.0;
            if (i) o << ",";
            o << "[\"" << jsonEscape(key) << "\"," << (owned ? 1 : 0)
              << "]";
        }
        o << "]";
        o << ",\"ownv\":[";
        {
            bool first = true;
            for (const auto& it : kRoster) {
                if (!bridge.careerOwnsVehicle(it.slug)) continue;
                if (!first) o << ",";
                o << "\"" << it.slug << "\"";
                first = false;
            }
        }
        o << "],\"ledger\":[";
        for (int i = 0; i < bridge.ledgerCount() && i < 10; ++i) {
            if (i) o << ",";
            o << "{\"l\":\"" << jsonEscape(bridge.ledgerLabel(i))
              << "\",\"a\":" << bridge.ledgerAmount(i)
              << ",\"b\":" << bridge.ledgerBalance(i) << "}";
        }
        o << "]}";
        o << ",\"tl\":[";
        for (int g = 0; g < bridge.tlGroupCount(); ++g)
            o << (g ? "," : "") << bridge.tlPhase(g);
        o << "]";
        if (bridge.isSourceMapActive()) {
            const auto& st = bridge.sourceMapStreamer();
            o << ",\"sigs\":[";
            const auto& sigs = st.activeSignalPoles();
            for (std::size_t si = 0; si < sigs.size(); ++si) {
                if (si) o << ",";
                o << "[" << sigs[si].x << "," << sigs[si].y << ","
                  << sigs[si].yaw << "," << sigs[si].group << "]";
            }
            o << "],\"signs\":[";
            const auto& rsigns = st.activeRoadSigns();
            for (std::size_t ri = 0; ri < rsigns.size(); ++ri) {
                if (ri) o << ",";
                const int kindCode = rsigns[ri].kind == "stop"       ? 1
                                     : rsigns[ri].kind == "give_way" ? 2
                                                                     : 3;
                o << "[" << rsigns[ri].x << "," << rsigns[ri].y << ","
                  << rsigns[ri].yaw << "," << kindCode << "]";
            }
            o << "],\"rw\":{\"tr\":" << st.enforcedTurnRestrictionCount()
              << ",\"trTotal\":" << st.totalTurnRestrictionCount()
              << ",\"bridges\":" << st.bridgesInWindow().size()
              << ",\"signals\":" << sigs.size() << "}";
        }
        o << ",\"auto\":"
          << (autopilotEnabled ? "true" : "false") << ",\"agents\":[";
        for (int i = 0; i < bridge.agentCount(); ++i) {
            double ax = 0.0, ay = 0.0, ayaw = 0.0;
            bridge.agentPose(i, ax, ay, ayaw);
            if (i) o << ",";
            o << "[" << ax << "," << ay << "," << ayaw << "," << bridge.agentElevation(i) << "," << bridge.agentSlopeRad(i) << "]";
        }
        o << "],\"peds\":[";
        for (int i = 0; i < bridge.pedCount(); ++i) {
            double px3 = 0.0, py3 = 0.0, pyaw = 0.0;
            bridge.pedPose(i, px3, py3, pyaw);
            if (i) o << ",";
            o << "[" << px3 << "," << py3 << "," << pyaw << ","
              << bridge.pedPhase(i) << "]";
        }
        o << "],\"pax\":{\"onboard\":" << paxOnboard
          << ",\"cap\":" << bridge.seatCount()
          << ",\"alight\":" << paxToAlight
          << ",\"boarded\":" << paxBoardedThisStop
          << ",\"activeTerm\":" << activeTerm
          << ",\"nextTerm\":" << nextTargetTerm
          << ",\"total\":" << totalPaxCarried
          << ",\"rev\":" << paxRevenueEur
          << ",\"q\":[";
        for (std::size_t ti = 0; ti < termQueue.size(); ++ti) {
            if (ti) o << ",";
            o << termQueue[ti];
        }
        o << "]},\"rig\":{\"title\":\""
          << jsonEscape(bridge.vehicleDisplayName())
          << "\",\"casing\":\"" << jsonEscape(bridge.shellCasing())
          << "\",\"axle\":\"" << jsonEscape(bridge.axleLayout())
          << "\",\"cabin\":\"" << jsonEscape(bridge.cabinFlavour())
          << "\",\"dash\":\"" << jsonEscape(bridge.dashFlavour())
          << "\",\"chassis\":\"" << jsonEscape(bridge.chassisType())
          << "\",\"susp\":\"" << jsonEscape(bridge.suspensionType())
          << "\",\"horn\":\"" << jsonEscape(bridge.hornStyle())
          << "\",\"engVoice\":\"" << jsonEscape(bridge.engineVoice())
          << "\",\"brkVoice\":\"" << jsonEscape(bridge.brakeVoice())
          << "\",\"engConfig\":\"" << jsonEscape(bridge.engineConfig())
          << "\",\"cyl\":" << bridge.engineCylinders()
          << ",\"len\":" << bridge.shellLength()
          << ",\"wid\":" << bridge.shellWidth() << ",\"hgt\":"
          << bridge.shellHeight() << ",\"engPos\":\""
          << jsonEscape(bridge.enginePosition()) << "\",\"engModel\":\""
          << jsonEscape(bridge.engineModel()) << "\",\"disp\":"
          << bridge.engineDisplacement() << ",\"seats\":"
          << bridge.seatCount() << ",\"fold\":" << bridge.mirrorFold()
          << ",\"crack\":" << bridge.windscreenCrack() << ",\"hold0\":"
          << bridge.holdOpen(0) << ",\"parts\":[";
        for (int i = 0; i < bridge.bodyPartCount(); ++i) {
            if (i) o << ",";
            o << "{\"k\":\"" << jsonEscape(bridge.bodyPartKind(i))
              << "\",\"n\":\"" << jsonEscape(bridge.bodyPartName(i))
              << "\",\"x\":" << bridge.bodyPartX(i) << ",\"y\":"
              << bridge.bodyPartY(i) << ",\"w\":" << bridge.bodyPartW(i)
              << ",\"h\":" << bridge.bodyPartH(i) << ",\"st\":"
              << bridge.bodyPartState(i)
              << ",\"brk\":" << (bridge.bodyPartBroken(i) ? "true" : "false")
              << "}";
        }
        o << "]}}";
        bridge.clearAudioEvents();
        return o.str();
    }
};

// ---------------------------------------------------------------------------
// Garage production line API (/manufacturing.json): run the deterministic
// factory pipeline for one fleet vehicle (default: the first production
// order, Mercedes-Benz Tourismo) and return the verification evidence from
// the real physics stack. Read-only; no live vehicle/career state changes.
// ---------------------------------------------------------------------------
std::string manufacturingJson(const std::string& vehicleId) {
    namespace mfg = aura::rt::manufacturing;
    std::ostringstream o;
    o << "{\"schema\":\"aurafleet.manufacturing.order/1\",\"vehicle\":\""
      << jsonEscape(vehicleId) << "\"";
    mfg::ReferenceData ref;
    std::string err;
    if (!mfg::loadReferenceData(
            aura::rt::paths::resolveData("manufacturing/reference_specs.json"),
            ref, err)) {
        o << ",\"error\":\"reference specs unavailable\"}";
        return o.str();
    }
    const mfg::ReferenceSpec* spec = mfg::findSpec(ref, vehicleId);
    if (spec == nullptr) {
        o << ",\"error\":\"no researched reference spec for this vehicle\"}";
        return o.str();
    }
    aura::rt::VehicleDef def;
    std::string defErr;
    if (!aura::rt::loadVehicleDef(
            aura::rt::paths::resolveData("vehicles/" + vehicleId + ".json"),
            def, defErr)) {
        o << ",\"error\":\"vehicle definition invalid\"}";
        return o.str();
    }
    mfg::ProductionOrder order(vehicleId, def, ref);
    o << ",\"model\":\"" << jsonEscape(spec->model) << "\",\"order\":"
      << spec->productionOrder << ",\"axleLayout\":\""
      << jsonEscape(spec->axleLayout) << "\",\"engine\":\""
      << jsonEscape(spec->engineModel) << "\",\"steps\":[";
    bool stopped = false;
    for (std::size_t i = 0; i < order.stepCount(); ++i) {
        const mfg::StepSpec& step = mfg::pipelinePlan()[i];
        if (i) o << ",";
        o << "{\"i\":" << i << ",\"id\":\"" << jsonEscape(step.id)
          << "\",\"kind\":\""
          << (step.kind == mfg::StepKind::Component
                  ? "component"
                  : (step.kind == mfg::StepKind::Assembly ? "assembly"
                                                          : "acceptance"))
          << "\",\"station\":\"" << jsonEscape(step.station)
          << "\",\"title\":\"" << jsonEscape(step.title)
          << "\",\"detail\":\"" << jsonEscape(step.detail) << "\"";
        if (!stopped && order.stepAvailable(i)) {
            const bool pass = order.runStep(i);
            const std::string& log = order.log().back().detail;
            o << ",\"pass\":" << (pass ? "true" : "false")
              << ",\"log\":\"" << jsonEscape(log) << "\"";
            if (!pass) stopped = true;
        } else {
            o << ",\"pass\":null";
        }
        o << "}";
    }
    o << "],\"reports\":{"
      << "\"dyno\":{\"peakTorqueNm\":" << order.dyno().peakTorqueNm
      << ",\"peakTorqueRpm\":" << order.dyno().peakTorqueRpm
      << ",\"peakPowerKw\":" << order.dyno().peakPowerKw
      << ",\"peakPowerRpm\":" << order.dyno().peakPowerRpm
      << ",\"firingHzIdle\":" << order.dyno().firingHzAtIdle
      << ",\"firingHzRated\":" << order.dyno().firingHzRated
      << ",\"pass\":" << (order.dyno().pass ? "true" : "false") << "}"
      << ",\"tyres\":{\"peakMuLong\":" << order.tireRig().peakMuLong
      << ",\"peakMuLat\":" << order.tireRig().peakMuLat
      << ",\"tyreDiameterM\":" << order.tireRig().tyreDiameterM
      << ",\"frontUtilPct\":" << order.tireRig().frontUtilPct
      << ",\"driveUtilPct\":" << order.tireRig().driveUtilPct
      << ",\"pass\":" << (order.tireRig().pass ? "true" : "false") << "}"
      << ",\"geometry\":{\"wheelbaseM\":" << order.geometry().wheelbaseM
      << ",\"turningCircleM\":" << order.geometry().turningCircleM
      << ",\"radiusErrPct\":" << order.geometry().radiusErrPct
      << ",\"pass\":" << (order.geometry().pass ? "true" : "false") << "}"
      << "},\"weighbridge\":{\"frontKg\":"
      << order.acceptance().weighbridge.frontKg
      << ",\"driveKg\":" << order.acceptance().weighbridge.driveKg
      << ",\"tagKg\":" << order.acceptance().weighbridge.tagKg
      << ",\"totalKg\":" << order.acceptance().weighbridge.totalKg
      << ",\"kenyaLegalPassengers\":"
      << order.acceptance().weighbridge.kenyaLegalPassengers << "}"
      << ",\"road\":{\"topSpeedKmh\":" << order.acceptance().road.topSpeedKmh
      << ",\"brakeDecelMs2\":" << order.acceptance().road.brakeDecelMs2
      << ",\"maxLateralG\":" << order.acceptance().road.maxLateralG
      << ",\"dashSpeedErrPct\":" << order.acceptance().road.dashSpeedErrPct
      << "},\"certified\":" << (order.certified() ? "true" : "false");
    if (order.certified())
        o << ",\"certificate\":\"" << jsonEscape(order.certificateId()) << "\"";
    o << "}";
    return o.str();
}

GameServer g;

void handle(int fd, const std::string& req) {
    std::string method = "GET";
    std::string route = "/";
    std::string query;
    std::string body;
    bool isChunked = false;
    {
        const std::size_t sp = req.find(' ');
        if (sp != std::string::npos) {
            method = req.substr(0, sp);
            const std::size_t sp2 = req.find(' ', sp + 1);
            if (sp2 != std::string::npos)
                route = req.substr(sp + 1, sp2 - sp - 1);
        }
        const std::size_t qpos = route.find('?');
        if (qpos != std::string::npos) {
            query = route.substr(qpos + 1);
            route.resize(qpos);
        }
        if (route.empty()) route = "/";
        const std::size_t sep = req.find("\r\n\r\n");
        if (sep != std::string::npos) {
            std::string lowerHdr = req.substr(0, sep);
            for (char& ch : lowerHdr)
                ch = static_cast<char>(std::tolower(static_cast<unsigned char>(ch)));
            isChunked = lowerHdr.find("transfer-encoding: chunked") != std::string::npos ||
                        lowerHdr.find("transfer-encoding:chunked") != std::string::npos;
            const std::string rawBody = req.substr(sep + 4);
            if (isChunked) {
                std::size_t pos = 0;
                while (pos < rawBody.size()) {
                    const std::size_t crlf = rawBody.find("\r\n", pos);
                    if (crlf == std::string::npos) break;
                    const std::size_t chunkLen = static_cast<std::size_t>(
                        std::strtoul(rawBody.c_str() + pos, nullptr, 16));
                    pos = crlf + 2;
                    if (chunkLen == 0 || pos + chunkLen > rawBody.size()) break;
                    body.append(rawBody, pos, chunkLen);
                    pos += chunkLen;
                    if (pos + 2 <= rawBody.size() && rawBody[pos] == '\r' && rawBody[pos + 1] == '\n')
                        pos += 2;
                }
            } else {
                body = rawBody;
            }
        }
    }
    if (method == "OPTIONS") {
        const std::string preflight =
            "HTTP/1.1 204 No Content\r\n"
            "Access-Control-Allow-Origin: *\r\n"
            "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
            "Access-Control-Allow-Headers: Content-Type\r\n"
            "Content-Length: 0\r\nConnection: close\r\n\r\n";
        (void)::write(fd, preflight.data(), preflight.size());
        return;
    }
    auto urlDecode = [](const std::string& s) -> std::string {
        std::string out;
        out.reserve(s.size());
        for (std::size_t i = 0; i < s.size(); ++i) {
            if (s[i] == '+') {
                out.push_back(' ');
            } else if (s[i] == '%' && i + 2 < s.size()) {
                char hex[3] = {s[i + 1], s[i + 2], 0};
                char* endp = nullptr;
                const unsigned long v = std::strtoul(hex, &endp, 16);
                if (endp == hex + 2) {
                    out.push_back(static_cast<char>(v));
                    i += 2;
                } else {
                    out.push_back(s[i]);
                }
            } else {
                out.push_back(s[i]);
            }
        }
        return out;
    };
    auto qParam = [&](const char* key) -> std::string {
        if (query.empty()) return {};
        const std::string prefix = std::string(key) + "=";
        std::size_t pos = 0;
        while (pos < query.size()) {
            const std::size_t amp = query.find('&', pos);
            const std::string seg = amp == std::string::npos
                                        ? query.substr(pos)
                                        : query.substr(pos, amp - pos);
            if (seg.rfind(prefix, 0) == 0)
                return urlDecode(seg.substr(prefix.size()));
            if (amp == std::string::npos) break;
            pos = amp + 1;
        }
        return {};
    };
    auto jFindVal = [&](const char* key) -> std::size_t {
        const std::string k = std::string("\"") + key + "\"";
        std::size_t p = body.find(k);
        if (p == std::string::npos) return std::string::npos;
        p += k.size();
        while (p < body.size() && (body[p] == ' ' || body[p] == '\t')) ++p;
        if (p >= body.size() || body[p] != ':') return std::string::npos;
        ++p;
        while (p < body.size() && (body[p] == ' ' || body[p] == '\t')) ++p;
        return p;
    };
    auto jStr = [&](const char* key) -> std::string {
        const std::size_t p = jFindVal(key);
        if (p != std::string::npos && p < body.size() && body[p] == '"') {
            const std::size_t q = body.find('"', p + 1);
            if (q != std::string::npos)
                return body.substr(p + 1, q - p - 1);
        }
        return qParam(key);
    };
    auto jNum = [&](const char* key, double& out) -> bool {
        const std::size_t p = jFindVal(key);
        if (p != std::string::npos) {
            out = std::strtod(body.c_str() + p, nullptr);
            return true;
        }
        const std::string qp = qParam(key);
        if (!qp.empty()) {
            char* endp = nullptr;
            const double v = std::strtod(qp.c_str(), &endp);
            if (endp != qp.c_str()) {
                out = v;
                return true;
            }
        }
        return false;
    };
    auto jBool = [&](const char* key) -> bool {
        const std::size_t p = jFindVal(key);
        if (p != std::string::npos)
            return body.compare(p, 4, "true") == 0;
        const std::string qp = qParam(key);
        return qp == "1" || qp == "true";
    };

    const char* selectedStart = std::getenv("AURA_START_VIEW");
    if (route == "/nakuru" || route == "/nakuru/" ||
        (route == "/" && selectedStart && std::string(selectedStart) == "nakuru")) route = "/nakuru-map/";
    if (route == "/eldoret" || route == "/eldoret/" ||
        (route == "/" && selectedStart && std::string(selectedStart) == "eldoret")) route = "/eldoret-map/";
    if (route == "/kisumu" || route == "/kisumu/" ||
        (route == "/" && selectedStart && std::string(selectedStart) == "kisumu")) route = "/kisumu-map/";
    if (route == "/kakamega" || route == "/kakamega/" ||
        (route == "/" && selectedStart && std::string(selectedStart) == "kakamega")) route = "/kakamega-map/";
    if (route == "/" && selectedStart && std::string(selectedStart) == "mombasa-map") route = "/mombasa-map/";
    if (route == "/" && selectedStart && std::string(selectedStart) == "bus-station") route = "/bus-station";
    const bool retiredPage = aura::source_policy::retiredPage(route);
    if (retiredPage || (route == "/" && aura::source_policy::retiredStart(selectedStart ? selectedStart : "")))
        route = "/nairobi-map/";
    std::string payload;
    const char* type = "application/json";
    if (route == "/" && selectedStart && std::string(selectedStart) == "intercity") route = "/intercity";
    if (aura::source_policy::retiredGeometry(route)) {
        payload = "{\"error\":\"Retired city geometry: full pinned upload is the only active Nairobi baseline\",\"canonicalView\":\"/nairobi-map/\",\"navigationReady\":false}";
    } else if (route == "/") {
        const char* startView = std::getenv("AURA_START_VIEW");
        const bool workshopStart = route == "/" && startView && std::string(startView) == "workshop";
        const bool atlasStart = route == "/" && startView && std::string(startView) == "atlas";
        const bool citiesStart = route == "/" && startView && std::string(startView) == "cities";
        const bool mombasaStart = route == "/" && startView && std::string(startView) == "mombasa";
        const bool nairobiCityStart = route == "/" && startView && std::string(startView) == "nairobi-city";
        const bool regionsStart = route == "/" && startView && std::string(startView) == "regions";
        const bool roadLabStart = route == "/" && startView && std::string(startView) == "road-lab";
        const bool corridorStart = route == "/" && startView && std::string(startView) == "south-corridor";
        const bool terrainLabStart = route == "/" && startView && std::string(startView) == "terrain-lab";
        const bool scaniaStart = route == "/" && startView && std::string(startView) == "scania";
        const bool manFactoryStart = route == "/" && startView && std::string(startView) == "man";
        const bool manCoachStart = route == "/" && startView && std::string(startView) == "man-coach";
        const bool scaniaCoachStart = route == "/" && startView && std::string(startView) == "scania-coach";
        const bool gleStart = route == "/" && startView && std::string(startView) == "gle";
        payload = gleStart ? readFileOr("tools/gle_manufacturing.html", "GLE assembly arena unavailable") :
            manFactoryStart ? readFileOr("tools/man_manufacturing.html", "MAN construction arena unavailable") : manCoachStart ? readFileOr("tools/man_coach.html", "MAN study unavailable") : scaniaCoachStart ? readFileOr("tools/scania_irizar.html", "Scania coach inspection unavailable") :
            scaniaStart ? readFileOr("tools/scania_manufacturing.html", "Scania workshop unavailable") :
            workshopStart ? readFileOr("tools/engineer_yard.html", "Workshop unavailable") :
            corridorStart ? readFileOr("tools/south_corridor.html", "Corridor scene missing") :
            terrainLabStart ? readFileOr("tools/terrain_lab.html", "Terrain studio missing") :
            roadLabStart ? readFileOr("tools/road_lab.html", "Road material studio missing") :
            regionsStart ? readFileOr("tools/regional_explorer.html", "Regional viewer missing") :
            (citiesStart || mombasaStart || nairobiCityStart) ? readFileOr("tools/city_network.html", "City viewer missing") :
            atlasStart ? readFileOr("tools/kenya_atlas.html", "Atlas viewer missing") :
            readFileOr("tools/web_preview3d.html", g.html3d);
        if (mombasaStart || nairobiCityStart) {
            const auto body = payload.find("<body>");
            if (body != std::string::npos) payload.replace(body, 6, nairobiCityStart ? "<body data-start-scene=\"nairobi\">" : "<body data-start-scene=\"mombasa\">");
        }
        type = "text/html; charset=utf-8";
    } else if (route == "/drive" || route == "/drive/" || route == "/bus-station") {
        payload = readFileOr("tools/cbd_terminal.html", "CBD terminal unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/cbd-terminal.js") {
        payload = readFileOr("tools/cbd_terminal.js", ""); type = "application/javascript";
    } else if (route == "/terminal/layout") {
        const char* envScene = std::getenv("AURA_TERMINAL_SCENE");
        if (envScene && *envScene) {
            payload = readFileOr(envScene, "{}");
        } else {
            const char* envMapDir = std::getenv("AURA_NAIROBI_MAP_DIR");
            const std::filesystem::path nairobiPackDir =
                (envMapDir && *envMapDir)
                    ? std::filesystem::path(envMapDir)
                    : std::filesystem::path("data/generated/nairobi_upload_models_v1");
            if (std::filesystem::exists(nairobiPackDir / "index.json")) {
                world::SourceMapStreamer tmpStreamer;
                std::string tmpErr;
                tmpStreamer.open(nairobiPackDir, true, tmpErr);
                const auto& st = tmpStreamer.stationSpec();
                const double ux = std::cos(st.uYaw), uy = std::sin(st.uYaw);
                const double vx = -uy, vy = ux;
                auto uvXy = [&](double u, double v) {
                    return std::pair<double, double>{
                        st.centerX + u * ux + v * vx,
                        st.centerY + u * uy + v * vy};
                };
                const auto [ovEx, ovEy] = uvXy(-62.0, -48.0);
                const auto [ovTx, ovTy] = uvXy(+4.0, +4.0);
                const auto [plEx, plEy] = uvXy(-6.5, +1.6);
                const auto [hlEx, hlEy] = uvXy(-4.0, +18.6);
                const auto [hlTx, hlTy] = uvXy(+2.0, +6.0);

                nlohmann::json j;
                j["mode"] = "source-map-stream";
                j["id"] = "nairobi-central-bus-station-live-map";
                j["name"] = "Nairobi · Central Bus Station (Temple Rd · Real County Map)";
                j["geolocated"] = true;
                j["mapPrefix"] = "/nairobi-map/";
                j["cellSizeM"] = tmpStreamer.cellSizeM();
                j["originLatLon"] = {
                    tmpStreamer.originLatLon()[0],
                    tmpStreamer.originLatLon()[1],
                };
                nlohmann::json jStation;
                jStation["parcelWayId"] = st.parcelWayId;
                jStation["loopWayId"] = st.loopWayId;
                jStation["accessWayId"] = st.accessWayId;
                jStation["center"] = {st.centerX, st.centerY};
                jStation["uYaw"] = st.uYaw;
                jStation["spawnBay"] = "B01";
                jStation["spawn"] = {
                    {"x", st.spawnX},
                    {"y", st.spawnY},
                    {"yaw", st.spawnYaw},
                    {"s", st.spawnS},
                };
                jStation["parcel"] = st.parcel;
                nlohmann::json jBays = nlohmann::json::array();
                for (const auto& b : st.bays) {
                    jBays.push_back({
                        {"id", b.id},
                        {"x", b.x},
                        {"y", b.y},
                        {"u", b.u},
                        {"v", b.v},
                        {"yaw", b.yaw},
                        {"occupied", b.occupied},
                    });
                }
                jStation["bays"] = std::move(jBays);
                nlohmann::json jSolids = nlohmann::json::array();
                for (const auto& s : st.solids) {
                    const bool isCoach = s.id.rfind("coach-", 0) == 0;
                    jSolids.push_back({
                        {"id", s.id},
                        {"kind", isCoach ? "parked-coach"
                                         : (s.id.rfind("wall-", 0) == 0
                                                ? "wall"
                                                : (s.id == "dispatch-kiosk"
                                                       ? "kiosk"
                                                       : "building"))},
                        {"name", s.name},
                        {"h", s.heightM},
                        {"yaw", st.uYaw},
                        {"footprint", s.footprint},
                    });
                }
                jStation["solids"] = std::move(jSolids);
                jStation["cameras"] = {
                    {"station", {{"eye", {ovEx, 62.0, -ovEy}}, {"target", {ovTx, 2.0, -ovTy}}, {"fov", 56}}},
                    {"platform", {{"eye", {plEx, 2.35, -plEy}}, {"target", {st.spawnX, 1.85, -st.spawnY}}, {"fov", 62}}},
                    {"hall", {{"eye", {hlEx, 3.10, -hlEy}}, {"target", {hlTx, 1.80, -hlTy}}, {"fov", 58}}},
                };
                j["station"] = std::move(jStation);
                payload = j.dump();
            } else {
                payload = readFileOr("data/scenes/cbd_terminal.json", "{}");
            }
        }
    } else if (route == "/terminal/start") {
        bool okInit = false;
        {
            std::lock_guard<std::mutex> lock(g.mtx);
            g.terminalSession = true;
            g.loadVehicle("mercedes_tourismo");
            if (g.vehicleInitialized) g.bridge.setTimeOfDay(9.0, 1e9);
            okInit = g.vehicleInitialized;
        }
        payload = okInit ? (jBool("state") ? g.stateJson() : "{\"ok\":true}")
                         : "{\"ok\":false,\"err\":\"Terminal physics failed to load\"}";
    } else if (route == "/terminal/dispatch") {
        const std::string preset = jStr("preset");
        const bool wantState = jBool("state");
        bool okDisp = false;
        std::string dispErr;
        {
            std::lock_guard<std::mutex> lock(g.mtx);
            g.terminalInputAge = 0.0;
            g.autopilotEnabled = false;
            g.departPulseTimer = 0.0;
            g.manualTh = g.manualBr = g.manualSt = 0.0;
            g.coachDriverOpening = g.coachPassengerOpening = false;
            if (!g.vehicleInitialized) {
                g.terminalSession = true;
                g.loadVehicle("mercedes_tourismo");
            }
            struct CorridorTarget {
                const char* id;
                double x;
                double y;
                double yaw;
                bool snap;
                bool elevated;
            };
            static constexpr std::array<CorridorTarget, 10> kTargets = {{
                {"bay_b01", 1287.70, -11.55, -1.0672, false, false},
                {"tom_mboya", 1114.2, -61.7, 2.0, true, false},
                {"kenyatta_ave", 60.8, 12.5, 0.5, true, false},
                {"uhuru_hwy", 12.5, 17.3, 2.1, true, false},
                {"university_way", 77.3, 686.8, 1.5, true, false},
                {"haile_selassie", 315.4, -710.3, 0.4, true, false},
                {"expressway", 301.207, -594.771, -1.11, true, true},
                {"westlands", -1284.6, 1991.2, 2.2, true, false},
                {"lusaka_rd", 1743.8, -1697.3, -1.4, true, false},
                {"kiambu_rd", 2741.3, 2919.4, 0.9, true, false},
            }};
            if (preset == "bay_b01") {
                g.terminalSession = true;
                g.loadVehicle(g.vehicleName);
                okDisp = g.vehicleInitialized;
                if (!okDisp) dispErr = "Bay B01 reload failed";
            } else if (!preset.empty()) {
                bool found = false;
                for (const auto& t : kTargets) {
                    if (preset == t.id) {
                        found = true;
                        okDisp = g.bridge.relocateToWorldPoint(
                            t.x, t.y, t.yaw, t.snap, dispErr, t.elevated);
                        break;
                    }
                }
                if (!found) dispErr = "Unknown corridor preset";
            } else {
                double tx = 0.0, ty = 0.0, tyaw = 0.0;
                if (jNum("x", tx) && jNum("y", ty)) {
                    (void)jNum("yaw", tyaw);
                    const bool snap = !jBool("exact");
                    const bool elev = jBool("elevated");
                    okDisp = g.bridge.relocateToWorldPoint(
                        tx, ty, tyaw, snap, dispErr, elev);
                } else {
                    dispErr = "Provide preset or x/y coordinates";
                }
            }
        }
        payload = okDisp
            ? (wantState ? g.stateJson() : "{\"ok\":true}")
            : ("{\"ok\":false,\"err\":\"" + jsonEscape(dispErr) + "\"}");
    } else if (route.rfind("/road-works/", 0) == 0) {
        const std::string modName = route.substr(12);
        const bool allowed =
            (modName == "source_road_works.mjs" ||
             modName == "source_city_materials.mjs" ||
             modName == "source_city_views.mjs" ||
             modName == "source_waterways.mjs" ||
             modName == "source_road_furniture.mjs" ||
             modName == "source_road_construction.mjs");
        payload = allowed ? readFileOr("tools/" + modName, "") : "";
        type = "application/javascript";
    } else if (route == "/regions" || route == "/regions/") {
        payload = readFileOr("tools/regional_explorer.html", "Regional viewer missing");
        type = "text/html; charset=utf-8";
    } else if (route == "/regions.js" || route == "/regional-core.js") {
        payload = readFileOr(route == "/regions.js" ? "tools/regional_explorer.js" : "tools/regional_core.js", "");
        type = "application/javascript";
    } else if (route == "/regions.css") {
        payload = readFileOr("tools/regional_explorer.css", "");
        type = "text/css; charset=utf-8";
    } else if (route == "/region-guide") {
        payload = readFileOr("docs/REGIONAL_EXPLORER.md", "Regional guide missing");
        type = "text/plain; charset=utf-8";
    } else if (route.rfind("/region-data/", 0) == 0) {
        const std::string name = route.substr(13);
        const bool safe = name.size() > 5 && name.size() < 100 &&
            name.substr(name.size()-5) == ".json" &&
            std::all_of(name.begin(), name.end()-5, [](unsigned char c) {
                return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-';
            });
        const char* configured = std::getenv("AURA_REGION_DIR");
        const std::string directory = configured && *configured ? configured : "data/generated/regions";
        payload = safe ? readFileOr(directory + "/" + name,
            "{\"error\":\"Regional data missing. Run acquire_counties.py --fetch and build_regional_explorer.py\"}") :
            "{\"error\":\"Invalid regional file name\"}";
    } else if (route == "/nairobi-map" || route.rfind("/nairobi-map/", 0) == 0 ||
               route == "/nakuru-map" || route.rfind("/nakuru-map/", 0) == 0 ||
               route == "/eldoret-map" || route.rfind("/eldoret-map/", 0) == 0 ||
               route == "/kisumu-map" || route.rfind("/kisumu-map/", 0) == 0 ||
               route == "/kakamega-map" || route.rfind("/kakamega-map/", 0) == 0 ||
               route == "/mombasa-map" || route.rfind("/mombasa-map/", 0) == 0) {
        const bool mombasaMap = route.rfind("/mombasa-map", 0) == 0;
        const bool kakamegaMap = route.rfind("/kakamega-map", 0) == 0;
        const bool kisumuMap = route.rfind("/kisumu-map", 0) == 0;
        const bool eldoretMap = route.rfind("/eldoret-map", 0) == 0;
        const bool nakuruMap = route.rfind("/nakuru-map", 0) == 0;
        const std::string mapPrefix = mombasaMap ? "/mombasa-map/" : kakamegaMap ? "/kakamega-map/" : kisumuMap ? "/kisumu-map/" : eldoretMap ? "/eldoret-map/" : nakuruMap ? "/nakuru-map/" : "/nairobi-map/";
        // Full pinned upload, streamed by cells; separate from the driving world.
        const std::string name = (route == mapPrefix || route + "/" == mapPrefix)
            ? "index.html" : route.substr(mapPrefix.size());
        const bool safeChars = !name.empty() && name.size() < 160 &&
            name.find("..") == std::string::npos && name.front() != '/' &&
            std::all_of(name.begin(), name.end(), [](unsigned char c) {
                return std::isalnum(c) || c == '-' || c == '_' || c == '.' || c == '/';
            });
        const auto extension = std::filesystem::path(name).extension().string();
        const auto parent = std::filesystem::path(name).parent_path().string();
        const bool safe = safeChars && (parent.empty() || parent == "tiles" || parent == "vendor") &&
            (extension == ".html" || extension == ".json" || extension == ".js" || extension == ".mjs");
        const char* configured = std::getenv(mombasaMap ? "AURA_MOMBASA_MAP_DIR" : kakamegaMap ? "AURA_KAKAMEGA_MAP_DIR" : kisumuMap ? "AURA_KISUMU_MAP_DIR" : eldoretMap ? "AURA_ELDORET_MAP_DIR" : nakuruMap ? "AURA_NAKURU_MAP_DIR" : "AURA_NAIROBI_MAP_DIR");
        const std::string directory = configured && *configured ? configured : mombasaMap ? "data/generated/mombasa_source_models_v1" : kakamegaMap ? "data/generated/kakamega_source_models_v1" : kisumuMap ? "data/generated/kisumu_source_models_v1" : eldoretMap ? "data/generated/eldoret_source_models_v1" : nakuruMap ? "data/generated/nakuru_source_models_v1" : "data/generated/nairobi_upload_models_v1";
        type = extension == ".html" ? "text/html; charset=utf-8" :
               extension == ".js" || extension == ".mjs" ? "application/javascript" : "application/json";
        payload = safe ? readFileOr(directory + "/" + name,
            extension == ".html" ? "<h1>Source-city map is not staged</h1><p>Build the pinned upload models. No substitute city loaded.</p><a href='/workshop'>Vehicle tools</a>" :
            "{\"error\":\"Source-city map asset unavailable\"}") : "{\"error\":\"Invalid map asset path\"}";
        if (safe && name == "index.html") {
            // Old staged packs receive the app-only route control too. Never
            // rewrite their source geometry, receipts or on-disk HTML.
            if (payload.find("/intercity-panel.js") == std::string::npos) {
                const auto endBody = payload.find("</body>");
                if (endBody != std::string::npos) payload.insert(endBody,
                    "<script src=\"/intercity-panel.js\" defer></script>");
            }
            if (retiredPage) {
                const auto body = payload.find("<header>");
                if (body != std::string::npos) payload.insert(body + 8,
                    "<p role='status'>Previous city scene retired. This full upload is the active Nairobi baseline. Full-map driving is not yet enabled.</p>");
            }
            const auto head = payload.find("<head>");
            if (head != std::string::npos) payload.insert(head + 6, "<base href=\"" + mapPrefix + "\">");
            const auto header = payload.find("<header>");
            if (header != std::string::npos) payload.insert(header + 8,
                "<nav style='margin-bottom:10px'><a href='/nairobi-map/'>Nairobi source map</a> · <a href='/nakuru-map/'>Nakuru source extract</a> · <a href='/eldoret-map/'>Eldoret source extract</a> · <a href='/kisumu-map/'>Kisumu source extract</a> · <a href='/kakamega-map/'>Kakamega source extract</a> · <a href='/mombasa-map/'>Mombasa source extract</a> · <a href='/workshop'>Vehicle tools · separate study</a> · <a href='/cities'>Other source cities</a></nav>");
        }
    } else if (route == "/city-data/index.json") {
        const char* configured = std::getenv("AURA_CITY_DIR");
        const std::string directory = configured && *configured ? configured : "data/generated/city_network";
        auto catalog = nlohmann::json::parse(readFileOr(directory + "/index.json", "{}"), nullptr, false);
        if (catalog.is_object() && catalog.contains("cities") && catalog["cities"].is_array())
            for (auto& city : catalog["cities"]) if (city.value("id", "") == "nairobi") {
                for (const char* key : {"inputSha256", "laneCount", "buildingCount", "componentSizes", "roadWayCount", "bounds", "mapDate"}) city.erase(key);
                city["manifest"] = "data/sources/nairobi_upload.json";
                city["sourceReceiptId"] = "nairobi-upload-xml";
                city["file"] = nullptr; city["status"] = "full-upload-canonical-view";
                city["canonicalView"] = "/nairobi-map/";
            }
        if (catalog.is_object() && catalog.contains("cities") && catalog["cities"].is_array())
            for (auto& city : catalog["cities"]) if (city.value("id", "") == "nakuru") {
                for (const char* key : {"inputSha256", "laneCount", "buildingCount", "componentSizes", "roadWayCount", "bounds", "mapDate"}) city.erase(key);
                city["manifest"] = "data/sources/nakuru_source_view.json";
                city["sourceReceiptId"] = "nakuru-bbbike-xml";
                city["file"] = nullptr; city["status"] = "pinned-extract-canonical-view";
                city["canonicalView"] = "/nakuru-map/";
                city["review"] = "Pinned Nakuru city-area extract, not all Nakuru County. Source-only 3D study; no routing readiness.";
            }
        if (catalog.is_object() && catalog.contains("cities") && catalog["cities"].is_array())
            for (auto& city : catalog["cities"]) if (city.value("id", "") == "eldoret") {
                for (const char* key : {"inputSha256", "laneCount", "buildingCount", "componentSizes", "roadWayCount", "bounds", "mapDate"}) city.erase(key);
                city["manifest"] = "data/sources/eldoret_source_view.json";
                city["sourceReceiptId"] = "eldoret-bbbike-xml";
                city["file"] = nullptr; city["status"] = "pinned-extract-canonical-view";
                city["canonicalView"] = "/eldoret-map/";
                city["review"] = "Whole pinned Eldoret city-area extract, not all Uasin Gishu County. Source-only 3D study; no routing readiness.";
            }
        if (catalog.is_object() && catalog.contains("cities") && catalog["cities"].is_array())
            for (auto& city : catalog["cities"]) if (city.value("id", "") == "kisumu") {
                for (const char* key : {"inputSha256", "laneCount", "buildingCount", "componentSizes", "roadWayCount", "bounds", "mapDate"}) city.erase(key);
                city["manifest"] = "data/sources/kisumu_source_view.json";
                city["sourceReceiptId"] = "kisumu-bbbike-xml";
                city["file"] = nullptr; city["status"] = "pinned-extract-canonical-view";
                city["canonicalView"] = "/kisumu-map/";
                city["review"] = "Whole pinned Kisumu city-area extract, not all Kisumu County. Source-only 3D study; no inferred shoreline or routing readiness.";
            }
        if (catalog.is_object() && catalog.contains("cities") && catalog["cities"].is_array())
            for (auto& city : catalog["cities"]) if (city.value("id", "") == "kakamega") {
                for (const char* key : {"inputSha256", "laneCount", "buildingCount", "componentSizes", "roadWayCount", "bounds", "mapDate"}) city.erase(key);
                city["manifest"] = "data/sources/kakamega_source_view.json";
                city["sourceReceiptId"] = "kakamega-bbbike-xml";
                city["file"] = nullptr; city["status"] = "pinned-extract-canonical-view";
                city["canonicalView"] = "/kakamega-map/";
                city["review"] = "Whole pinned Kakamega bounding-box extract, not a surveyed county boundary. Source-only 3D study; no routing readiness.";
            }
        if (catalog.is_object() && catalog.contains("cities") && catalog["cities"].is_array())
            for (auto& city : catalog["cities"]) if (city.value("id", "") == "mombasa") {
                city["sourceMapView"] = "/mombasa-map/";
                city["sourceViewManifest"] = "data/sources/mombasa_source_view.json";
                city["sourceViewReceiptId"] = "mombasa-mirror-xml";
            }
        payload = catalog.is_object() ? catalog.dump() : "{\"error\":\"Source city catalog unavailable\"}";
    } else if (route == "/cities" || route == "/cities/") {
        payload = readFileOr("tools/city_network.html", "City viewer missing");
        type = "text/html; charset=utf-8";
    } else if (route == "/cities.js" || route == "/city-core.js") {
        payload = readFileOr(route == "/cities.js" ? "tools/city_network.js" : "tools/city_network_core.js", "");
        type = "application/javascript";
    } else if (route == "/intercity" || route == "/intercity/") {
        payload = readFileOr("tools/intercity_view.html", "Intercity viewer missing"); type = "text/html; charset=utf-8";
    } else if (route == "/intercity.json") {
        payload = readFileOr("data/generated/intercity_review/review.json", "{\"error\":\"Run tools/build_intercity_network.py using verified source inputs\"}"); type = "application/json";
    } else if (route == "/intercity.js" || route == "/intercity-core.js" || route == "/intercity-panel.js") {
        payload = readFileOr(route == "/intercity.js" ? "tools/intercity_view.js" : route == "/intercity-core.js" ? "tools/intercity_view_core.js" : "tools/intercity_panel.js", ""); type = "application/javascript";
    } else if (route == "/intercity.css") {
        payload = readFileOr("tools/intercity_view.css", ""); type = "text/css; charset=utf-8";
    } else if (route == "/intercity-research") {
        payload = readFileOr("docs/research/intercity_all_city_routes.md", "Intercity research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/city-links" || route == "/city-links/") {
        payload = readFileOr("data/generated/city_links/review.html", "City-link audit missing: run tools/audit_city_links.py after preview preparation"); type = "text/html; charset=utf-8";
    } else if (route == "/city-links.json") {
        payload = readFileOr("data/generated/city_links/review.json", "{\"error\":\"Run tools/audit_city_links.py first\"}"); type = "application/json";
    } else if (route == "/city-links-research") {
        payload = readFileOr("docs/research/city_links_36.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-utilities.js") {
        payload = readFileOr("tools/mombasa_utilities.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-utilities.json") {
        payload = readFileOr("data/generated/mombasa-utilities.json", "{\"error\":\"Run tools/build_mombasa_utilities.py first\"}"); type = "application/json";
    } else if (route == "/mombasa-utilities-research") {
        payload = readFileOr("docs/research/mapped_utilities_37.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/nairobi-roadwork.js") {
        payload = readFileOr("tools/nairobi_roadwork.js", ""); type = "application/javascript";
    } else if (route == "/nairobi-roadwork.json") {
        payload = readFileOr("data/generated/nairobi-roadwork.json", "{\"error\":\"Run tools/build_nairobi_roadwork.py first\"}");
    } else if (route == "/nairobi-roadwork-research") {
        payload = readFileOr("docs/research/nairobi_roadwork_35.md", ""); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-roadwork.js") {
        payload = readFileOr("tools/mombasa_roadwork.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-roadwork.json") {
        payload = readFileOr("data/generated/mombasa-roadwork.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-roadwork-research") {
        payload = readFileOr("docs/research/mombasa_roadwork_34.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-links.js") {
        payload = readFileOr("tools/mombasa_links.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-links.json") {
        payload = readFileOr("data/generated/mombasa-links.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-links-research") {
        payload = readFileOr("docs/research/mombasa_links_33.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-loops.js") {
        payload = readFileOr("tools/mombasa_loops.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-loops.json") {
        payload = readFileOr("data/generated/mombasa-loops.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-loops-research") {
        payload = readFileOr("docs/research/mombasa_loops_31.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-neighborhoods.js") {
        payload = readFileOr("tools/mombasa_neighborhoods.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-neighborhoods.json") {
        payload = readFileOr("data/generated/mombasa-neighborhoods.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-neighborhoods-research") {
        payload = readFileOr("docs/research/mombasa_neighborhoods_30.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-connections.js") {
        payload = readFileOr("tools/mombasa_connections.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-connections.json") {
        payload = readFileOr("data/generated/mombasa-connections.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-connections-research") {
        payload = readFileOr("docs/research/mombasa_connections_29.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-local.js") {
        payload = readFileOr("tools/mombasa_local.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-local.json") {
        payload = readFileOr("data/generated/mombasa-local.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-local-research") {
        payload = readFileOr("docs/research/mombasa_local_28.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-island.js") {
        payload = readFileOr("tools/mombasa_island.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-island.json") {
        payload = readFileOr("data/generated/mombasa-island.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-island-research") {
        payload = readFileOr("docs/research/mombasa_island_27.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa-construction.js") {
        payload = readFileOr("tools/mombasa_construction.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-construction.json") {
        payload = readFileOr("data/generated/mombasa-construction.json", "{\"error\":\"Run tools/acquire_mombasa_draft.py first\"}");
    } else if (route == "/mombasa-construction-research") {
        payload = readFileOr("docs/research/mombasa_construction_26.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mombasa" || route == "/mombasa/" || route == "/nairobi" || route == "/nairobi/") {
        payload = readFileOr("tools/city_network.html", "City scene unavailable"); type = "text/html; charset=utf-8";
    } else if (route == "/skyline-study") {
        payload = readFileOr("tools/skyline_study.html", "Skyline study unavailable"); type = "text/html; charset=utf-8";
    } else if (route == "/skyline-study.js") {
        payload = readFileOr("tools/skyline_study.js", ""); type = "application/javascript";
    } else if (route == "/city-skyline.js") {
        payload = readFileOr("tools/city_skyline.js", ""); type = "application/javascript";
    } else if (route == "/skyline-research") {
        payload = readFileOr("docs/research/skyline_balance_40.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/nairobi-street-materials") {
        payload = readFileOr("tools/nairobi_street_materials.html", "Study unavailable"); type = "text/html; charset=utf-8";
    } else if (route == "/asphalt-wear.js") {
        payload = readFileOr("tools/asphalt_wear.js", ""); type = "application/javascript";
    } else if (route == "/nairobi-public-realm.js") {
        payload = readFileOr("tools/nairobi_public_realm.js", ""); type = "application/javascript";
    } else if (route == "/nairobi-public-realm.json") {
        payload = readFileOr("data/generated/nairobi-public-realm.json", "{}"); type = "application/json";
    } else if (route == "/nairobi-surface-research") {
        payload = readFileOr("docs/research/nairobi_public_realm.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/city-appearance.js") {
        payload = readFileOr("tools/city_appearance.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-scene.js") {
        payload = readFileOr("tools/mombasa_scene.js", ""); type = "application/javascript";
    } else if (route == "/mombasa-scene.css") {
        payload = readFileOr("tools/mombasa_scene.css", ""); type = "text/css; charset=utf-8";
    } else if (route == "/mombasa-scene-research") {
        payload = readFileOr("docs/research/mombasa_scene_38.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/cities.css") {
        payload = readFileOr("tools/city_network.css", "");
        type = "text/css; charset=utf-8";
    } else if (route == "/city-guide") {
        payload = readFileOr("docs/KENYA_CITY_CONSTRUCTION.md", "City guide missing");
        type = "text/plain; charset=utf-8";
    } else if (route.rfind("/city-data/", 0) == 0) {
        const std::string name = route.substr(11);
        const bool safe = name.size() > 5 && name.size() < 90 &&
            name.substr(name.size()-5) == ".json" &&
            std::all_of(name.begin(), name.end()-5, [](unsigned char c) {
                return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-';
            });
        const char* configured = std::getenv("AURA_CITY_DIR");
        const std::string directory = configured && *configured ? configured : "data/generated/city_network";
        payload = safe ? readFileOr(directory + "/" + name,
            "{\"error\":\"City data missing. Run acquisitions, then python3 tools/build_city_network.py\"}") :
            "{\"error\":\"Invalid city file name\"}";
    } else if (route == "/atlas" || route == "/atlas/") {
        payload = readFileOr("tools/kenya_atlas.html", "Atlas viewer missing");
        type = "text/html; charset=utf-8";
    } else if (route == "/atlas.js") {
        payload = readFileOr("tools/kenya_atlas.js", "");
        type = "application/javascript";
    } else if (route == "/atlas-core.js") {
        payload = readFileOr("tools/atlas_core.js", "");
        type = "application/javascript";
    } else if (route == "/atlas.css") {
        payload = readFileOr("tools/kenya_atlas.css", "");
        type = "text/css; charset=utf-8";
    } else if (route.rfind("/atlas-data/", 0) == 0) {
        const std::string name = route.substr(12);
        const bool safe = name.size() > 5 && name.size() < 90 &&
            name.substr(name.size()-5) == ".json" &&
            std::all_of(name.begin(), name.end()-5, [](unsigned char c) {
                return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-';
            });
        const char* configured = std::getenv("AURA_ATLAS_DIR");
        const std::string directory = configured && *configured ? configured : "data/generated/kenya_atlas";
        payload = safe ? readFileOr(directory + "/" + name,
            "{\"error\":\"Atlas data missing. Run python3 tools/build_kenya_atlas.py --fetch, then reload.\"}") :
            "{\"error\":\"Invalid atlas file name\"}";
    } else if (route == "/survey") {
        payload = readFileOr("tools/world_inspector.html", "World inspector missing");
        type = "text/html; charset=utf-8";
    } else if (route == "/survey-world") {
        std::lock_guard<std::mutex> lock(g.mtx);
        payload = g.sourceWorldJson;
    } else if (route == "/survey-fixture") {
        payload = readFileOr("tests/fixtures/osm_local.json", "{}");
    } else if (route == "/world-pipeline") {
        payload = readFileOr("docs/WORLD_PIPELINE.md", "Pipeline guide missing");
        type = "text/plain; charset=utf-8";
    } else if (route == "/2d") {
        payload = readFileOr("tools/web_preview3d.html", g.html3d);
        type = "text/html; charset=utf-8";
    } else if (route == "/terrain-lab" || route == "/terrain-lab/") {
        payload = readFileOr("tools/terrain_lab.html", "");
        type = "text/html; charset=utf-8";
    } else if (route == "/world-geometry.js" || route == "/tree-mesh.js") {
        payload = readFileOr(route == "/world-geometry.js" ? "tools/world_geometry.js" : "tools/tree_mesh.js", "");
        type = "application/javascript";
    } else if (route == "/terrain-nature.js") {
        payload = readFileOr("tools/terrain_nature.js", "");
        type = "application/javascript";
    } else if (route == "/natural-weather.js") {
        payload = readFileOr("tools/natural_weather.js", "");
        type = "application/javascript";
    } else if (route == "/ambient-life.js") {
        payload = readFileOr("tools/ambient_life.js", "");
        type = "application/javascript";
    } else if (route == "/south-corridor") {
        payload = readFileOr("tools/south_corridor.html", "");
        type = "text/html; charset=utf-8";
    } else if (route == "/ordered-roads.js") {
        payload = readFileOr("tools/ordered_roads.js", ""); type = "application/javascript";
    } else if (route == "/ordered-roads.json") {
        payload = readFileOr("data/generated/nairobi-ordered-roads.json", "{}"); type = "application/json";
    } else if (route == "/ordered-roads-research") {
        payload = readFileOr("docs/research/south_roundabouts_thika.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-side.js") {
        payload = readFileOr("tools/thika_side.js", ""); type = "application/javascript";
    } else if (route == "/thika-side.json") {
        payload = readFileOr("data/generated/nairobi-thika-side.json", "{}"); type = "application/json";
    } else if (route == "/park-finish.js") {
        payload = readFileOr("tools/park_finish.js", ""); type = "application/javascript";
    } else if (route == "/park-finish.json") {
        payload = readFileOr("data/sources/nairobi_park_finish.json", "{}"); type = "application/json";
    } else if (route == "/park-finish-research") {
        payload = readFileOr("docs/research/nairobi_park_finish.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/landmark-guide.js") {
        payload = readFileOr("tools/landmark_guide.js", ""); type = "application/javascript";
    } else if (route == "/landmark-guide.json") {
        payload = readFileOr("data/sources/southern_landmarks.json", "{}"); type = "application/json";
    } else if (route == "/landmark-guide-research") {
        payload = readFileOr("docs/research/southern_landmark_guide.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/southern-ecosystem.js") {
        payload = readFileOr("tools/southern_ecosystem.js", ""); type = "application/javascript";
    } else if (route == "/southern-ecosystem.json") {
        payload = readFileOr("data/sources/southern_ecosystem.json", "{}"); type = "application/json";
    } else if (route == "/southern-context.json") {
        payload = readFileOr("data/generated/nairobi-southern-ecosystem.json", "{}"); type = "application/json";
    } else if (route == "/southern-ecosystem-research") {
        payload = readFileOr("docs/research/southern_building_ecosystem.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-ecosystem.js") {
        payload = readFileOr("tools/thika_ecosystem.js", ""); type = "application/javascript";
    } else if (route == "/thika-ecosystem.json") {
        payload = readFileOr("data/sources/thika_ecosystem.json", "{}"); type = "application/json";
    } else if (route == "/thika-ecosystem-research") {
        payload = readFileOr("docs/research/thika_building_ecosystem.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mwiki-finishing.js") {
        payload = readFileOr("tools/mwiki_finishing.js", ""); type = "application/javascript";
    } else if (route == "/mwiki-finishing.json") {
        payload = readFileOr("data/sources/thika_mwiki_finishing.json", "{}"); type = "application/json";
    } else if (route == "/mwiki-ground-research") {
        payload = readFileOr("docs/research/mwiki_ground_details.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/mwiki-finishing-research") {
        payload = readFileOr("docs/research/mwiki_bulk_finishing.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-mwiki.js") {
        payload = readFileOr("tools/thika_mwiki.js", ""); type = "application/javascript";
    } else if (route == "/thika-mwiki.json") {
        payload = readFileOr("data/sources/thika_mwiki_expansion.json", "{}"); type = "application/json";
    } else if (route == "/mwiki-research") {
        payload = readFileOr("docs/research/kasarani_mwiki_construction.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-junctions.js") {
        payload = readFileOr("tools/thika_junctions.js", ""); type = "application/javascript";
    } else if (route == "/thika-junctions.json") {
        payload = readFileOr("data/sources/thika_junction_levels.json", "{}"); type = "application/json";
    } else if (route == "/thika-junction-research") {
        payload = readFileOr("docs/research/roysambu_allsops_levels.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-concepts.js") {
        payload = readFileOr("tools/thika_concepts.js", ""); type = "application/javascript";
    } else if (route == "/thika-concepts.json") {
        payload = readFileOr("data/sources/thika_concept_spaces.json", "{}"); type = "application/json";
    } else if (route == "/thika-concept-research") {
        payload = readFileOr("docs/research/thika_research_and_invention.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-enhancement.js") {
        payload = readFileOr("tools/thika_enhancement.js", ""); type = "application/javascript";
    } else if (route == "/thika-enhancement.json") {
        payload = readFileOr("data/sources/thika_enhancement_pilot.json", "{}"); type = "application/json";
    } else if (route == "/thika-enhancement-research") {
        payload = readFileOr("docs/research/thika_enhancement_pilot.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-accuracy-research") {
        payload = readFileOr("docs/research/thika_superhighway_exact_reconstruction.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/thika-research") {
        payload = readFileOr("docs/research/thika_side_construction.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/corridor-landscape.js") {
        payload = readFileOr("tools/corridor_landscape.js", ""); type = "application/javascript";
    } else if (route == "/landscape-research") {
        payload = readFileOr("docs/research/nairobi_landscape_and_weather.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/landscape-expansion.json") {
        payload = readFileOr("data/generated/nairobi-landscape-expansion.json", "{}"); type = "application/json";
    } else if (route == "/corridor-neighborhoods.js") {
        payload = readFileOr("tools/corridor_neighborhoods.js", "");
        type = "application/javascript; charset=utf-8";
    } else if (route == "/corridor-bulk.js") {
        payload = readFileOr("tools/corridor_bulk.js", "");
        type = "application/javascript";
    } else if (route == "/corridor-district.js") {
        payload = readFileOr("tools/corridor_district.js", "");
        type = "application/javascript";
    } else if (route == "/corridor-frontage.js") {
        payload = readFileOr("tools/corridor_frontage.js", "");
        type = "application/javascript";
    } else if (route == "/south-corridor.js") {
        payload = readFileOr("tools/south_corridor.js", "");
        type = "application/javascript";
    } else if (route == "/cbd-stages.json") {
        payload = readFileOr("data/generated/nairobi-cbd-stages.json", "{}");
        type = "application/json";
    } else if (route == "/south-corridor.json") {
        payload = readFileOr("data/generated/nairobi-south-corridor.json", "{}");
        type = "application/json";
    } else if (route == "/south-construction") {
        payload = readFileOr("tools/south_construction.html", "");
        type = "text/html; charset=utf-8";
    } else if (route == "/south-construction.js") {
        payload = readFileOr("tools/south_construction.js", "");
        type = "application/javascript";
    } else if (route == "/south-approaches.json") {
        payload = readFileOr("data/generated/nairobi-south-approaches.json", "{}");
        type = "application/json";
    } else if (route == "/south-construction.json") {
        payload = readFileOr("data/generated/nairobi-south-construction.json", "{}");
        type = "application/json";
    } else if (route == "/streetscape-lab") {
        payload = readFileOr("tools/streetscape_lab.html", "");
        type = "text/html; charset=utf-8";
    } else if (route == "/nairobi-west-research") {
        payload = readFileOr("docs/research/nairobi_west_hospital_and_streetscape.md", "");
        type = "text/plain; charset=utf-8";
    } else if (route == "/terrain-nature-guide") {
        payload = readFileOr("docs/research/terrain_grass_and_sky.md", "");
        type = "text/plain; charset=utf-8";
    } else if (route == "/road-lab" || route == "/road-lab/") {
        payload = readFileOr("tools/road_lab.html", "");
        type = "text/html; charset=utf-8";
    } else if (route == "/road-material-guide") {
        payload = readFileOr("docs/research/road_materials_and_access.md", "");
        type = "text/plain; charset=utf-8";
    } else if (route == "/road-surface.js") {
        payload = readFileOr("tools/road_surface.js", "");
        type = "application/javascript";
    } else if (route == "/solar-lighting.js") {
        payload = readFileOr("tools/solar_lighting.js", "");
        type = "application/javascript";
    } else if (route == "/city-lighting.js") {
        payload = readFileOr("tools/city_lighting.js", "");
        type = "application/javascript";
    } else if (route == "/architecture-studies") {
        payload = readFileOr("tools/architecture_studies.html", "Architecture studies unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/coastal-landmarks.js") {
        payload = readFileOr("tools/coastal_landmarks.js", ""); type = "application/javascript";
    } else if (route == "/coastal-landmarks-research") {
        payload = readFileOr("docs/research/mombasa_architecture_42.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/iconic-landmarks.js") {
        payload = readFileOr("tools/iconic_landmarks.js", ""); type = "application/javascript";
    } else if (route == "/iconic-landmarks-research") {
        payload = readFileOr("docs/research/iconic_landmarks_41.md", "Research unavailable"); type = "text/plain; charset=utf-8";
    } else if (route == "/landmark-studies.js") {
        payload = readFileOr("tools/landmark_studies.js", "");
        type = "application/javascript";
    } else if (route == "/architecture-research") {
        payload = readFileOr("docs/research/nairobi_architecture_materials.md", "Research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/scania" || route == "/scania-manufacturing") {
        payload = readFileOr("tools/scania_manufacturing.html", "Scania works unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/man" || route == "/man/" || route == "/man-manufacturing") {
        payload = readFileOr("tools/man_manufacturing.html", "MAN construction arena unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/gle" || route == "/gle/" || route == "/gle-construction" || route == "/gle-manufacturing") {
        payload = readFileOr("tools/gle_manufacturing.html", "GLE assembly arena unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/man-manufacturing.js" || route == "/man-factory-ui.js" || route == "/man-bench.js") {
        payload = readFileOr(route == "/man-manufacturing.js" ? "tools/man_manufacturing.js" : route == "/man-bench.js" ? "tools/man_bench.js" : "tools/man_factory_ui.js", "");
        type = "application/javascript";
    } else if (route == "/man-reconstruction-research") {
        payload = readFileOr("docs/research/man_reconstruction_17.md", "MAN reconstruction research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/man-research" || route == "/man-bench-research") {
        payload = readFileOr(route == "/man-bench-research" ? "docs/research/man_bench_16.md" : "docs/research/man_construction_15.md", "MAN construction research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/man-coach" || route == "/man-coach/") {
        payload = readFileOr("tools/man_coach.html", "MAN study unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/man-coach.js" || route == "/man-profile.js" || route == "/man-cabin.js") {
        payload = readFileOr(route == "/man-coach.js" ? "tools/man_coach.js" : route == "/man-cabin.js" ? "tools/man_cabin.js" : "tools/man_profile.js", "");
        type = "application/javascript";
    } else if (route == "/transit-scene.js" || route == "/passenger-flow.js" ||
               route == "/passenger-figures.js" || route == "/transit-sfx.js" ||
               route == "/rain-fx.js" || route == "/windscreen-water.js" ||
               route == "/cabin-acoustics.js" || route == "/cruise-ai.js") {
        payload = readFileOr(route == "/transit-scene.js" ? "tools/transit_scene.js"
                             : route == "/passenger-flow.js" ? "tools/passenger_flow.js"
                             : route == "/passenger-figures.js" ? "tools/passenger_figures.js"
                             : route == "/transit-sfx.js" ? "tools/transit_sfx.js"
                             : route == "/rain-fx.js" ? "tools/rain_fx.js"
                             : route == "/windscreen-water.js" ? "tools/windscreen_water.js"
                             : route == "/cabin-acoustics.js" ? "tools/cabin_acoustics.js"
                             : "tools/cruise_ai.js", "");
        type = "application/javascript";
    } else if (route == "/scania-coach") {
        payload = readFileOr("tools/scania_irizar.html", "Scania workshop unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/isuzu" || route == "/isuzu/" || route == "/isuzu-construction") {
        payload = readFileOr("tools/isuzu_construction.html", "Isuzu construction study unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/isuzu-construction.js") {
        payload = readFileOr("tools/isuzu_construction.js", "");
        type = "application/javascript";
    } else if (route == "/isuzu-research") {
        payload = readFileOr("docs/research/vertical_tread_start_dash_logos_isuzu.md", "Research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/isuzu-bus" || route == "/isuzu-bus/") {
        payload = readFileOr("tools/isuzu_bus.html", "Isuzu bus study unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/isuzu-bus.js") {
        payload = readFileOr("tools/isuzu_bus.js", "");
        type = "application/javascript";
    } else if (route == "/isuzu-bus-research") {
        payload = readFileOr("docs/research/isuzu_bus_study.md", "Research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/man-construction" || route == "/man-construction/") {
        payload = readFileOr("tools/man_construction.html", "MAN construction study unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/man-construction.js") {
        payload = readFileOr("tools/man_construction.js", "");
        type = "application/javascript";
    } else if (route == "/man-construction-research") {
        payload = readFileOr("docs/research/man_construction_study.md", "Research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/scania-profile.js") {
        payload = readFileOr("tools/scania_profile.js", "");
        type = "application/javascript";
    } else if (route == "/scania-body-finish.js") {
        payload = readFileOr("tools/scania_body_finish.js", "");
        type = "application/javascript";
    } else if (route == "/scania-components.js") {
        payload = readFileOr("tools/scania_components.js", "");
        type = "application/javascript";
    } else if (route == "/scania-manufacturing.js") {
        payload = readFileOr("tools/scania_manufacturing.js", "");
        type = "application/javascript";
    } else if (route == "/scania-research") {
        payload = readFileOr("docs/research/scania_irizar_manufacturing_03.md", "Research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/scania-human-head.js") {
        payload = readFileOr("assets/characters/driver/makehuman_head.js", "");
        type = "application/javascript";
    } else if (route == "/driver-assets/head-deep.jpg" || route == "/driver-assets/head-warm.jpg" ||
               route == "/driver-assets/head-light.jpg" || route == "/driver-assets/eyes-brown.jpg") {
        payload = readFileOr("assets/characters/driver/" + route.substr(15), "");
        type = "image/jpeg";
    } else if (route == "/driver-life.js") {
        payload = readFileOr("tools/driver_life.js", "");
        type = "application/javascript";
    } else if (route == "/scania-driver.js") {
        payload = readFileOr("tools/scania_driver.js", "");
        type = "application/javascript";
    } else if (route == "/touring-driver.js") {
        payload = readFileOr("tools/touring_driver.js", "");
        type = "application/javascript";
    } else if (route == "/scania-smart-controls.js") {
        payload = readFileOr("tools/scania_smart_controls.js", "");
        type = "application/javascript";
    } else if (route == "/scania-experience.js") {
        payload = readFileOr("tools/scania_experience.js", "");
        type = "application/javascript";
    } else if (route == "/scania-live-mirrors.js") {
        payload = readFileOr("tools/scania_live_mirrors.js", "");
        type = "application/javascript";
    } else if (route == "/scania-cockpit.js") {
        payload = readFileOr("tools/scania_cockpit.js", "");
        type = "application/javascript";
    } else if (route == "/scania-irizar.js") {
        payload = readFileOr("tools/scania_irizar.js", "");
        type = "application/javascript";
    } else if (route == "/workshop") {
        payload = readFileOr("tools/engineer_yard.html", "Workshop unavailable");
        type = "text/html; charset=utf-8";
    } else if (route == "/manufacturing.json") {
        std::string vehicleId = "mercedes_tourismo";
        const std::size_t vp = query.find("vehicle=");
        if (vp != std::string::npos) {
            const std::size_t vs = vp + 8;
            const std::size_t ve = query.find('&', vs);
            vehicleId = query.substr(
                vs, ve == std::string::npos ? std::string::npos : ve - vs);
        }
        payload = manufacturingJson(vehicleId);
        type = "application/json";
    } else if (route == "/bulk-parts.js") {
        payload = readFileOr("tools/bulk_parts.js", "");
        type = "application/javascript";
    } else if (route == "/bulk-lots.js") {
        payload = readFileOr("tools/bulk_lots.js", "");
        type = "application/javascript";
    } else if (route == "/bulk-lots-ui.js") {
        payload = readFileOr("tools/bulk_lots_ui.js", "");
        type = "application/javascript";
    } else if (route == "/bulk-parts-research") {
        payload = readFileOr("docs/research/bulk_vehicle_parts_and_seating.md", "Research unavailable");
        type = "text/plain; charset=utf-8";
    } else if (route == "/coach-drive.js") {
        payload = readFileOr("tools/coach_drive.js", "");
        type = "application/javascript";
    } else if (route == "/coach-systems.js") {
        payload = readFileOr("tools/coach_systems.js", "");
        type = "application/javascript";
    } else if (route == "/coach-media.js") {
        payload = readFileOr("tools/coach_media.js", "");
        type = "application/javascript";
    } else if (route == "/engineer-yard.js") {
        payload = readFileOr("tools/engineer_yard.js", "");
        type = "application/javascript";
    } else if (route == "/ui.js") {
        payload = readFileOr("tools/ui.js", "");
        type = "application/javascript";
    } else if (route == "/ui-bundle.js") {
        payload = readFileOr("tools/ui/dist/ui-bundle.js", "");
        type = "application/javascript";
    } else if (route == "/ui.css") {
        payload = readFileOr("tools/ui/ui.css", "");
        type = "text/css; charset=utf-8";
    } else if (route == "/line-fsm.js") {
        payload = readFileOr("tools/line_fsm.js", "");
        type = "application/javascript";
    } else if (route == "/reference-specs.json") {
        payload = readFileOr("data/manufacturing/reference_specs.json", "{}");
        type = "application/json";
    } else if (route == "/parts-completion-notes") {
        payload = readFileOr("docs/research/coach_parts_completion_03.md", "Reference notes missing");
        type = "text/plain; charset=utf-8";
    } else if (route == "/parts-reference-notes") {
        payload = readFileOr("docs/research/garage_sample_refinement_02.md", "Reference notes missing");
        type = "text/plain; charset=utf-8";
    } else if (route == "/step-specs.json") {
        payload = readFileOr("data/manufacturing/step_specs.json", "{}");
        type = "application/json";
    } else if (route == "/nairobi-streets") {
        payload = readFileOr("docs/NAIROBI_STREETS_AND_LIGHTING.md", "Street research missing");
        type = "text/plain; charset=utf-8";
    } else if (route == "/nairobi-detail.js") {
        payload = readFileOr("tools/nairobi_detail.js", "");
        type = "application/javascript";
    } else if (route == "/nairobi-engineering") {
        payload = readFileOr("docs/NAIROBI_ENGINEERING_BRIEF.md", "Engineering brief missing");
        type = "text/plain; charset=utf-8";
    } else if (route == "/source-building-mesh.js") {
        payload = readFileOr("tools/source_building_mesh.js", "");
        type = "application/javascript";
    } else if (route.rfind("/three.js", 0) == 0) {
        payload = g.threeJs;
        type = "application/javascript";
    } else if (route.rfind("/environment/", 0) == 0) {
        const std::string fname = route.substr(13);
        const bool safe = !fname.empty() && fname.find("..") == std::string::npos &&
                          fname.find('/') == std::string::npos &&
                          fname.size() > 4 && fname.substr(fname.size() - 4) == ".jpg";
        if (safe) payload = readFileOr("assets/environment/" + fname, "");
        if (!payload.empty()) type = "image/jpeg";
        else payload = "{\"err\":\"not found\"}";
    } else if (route.rfind("/blueprints/", 0) == 0) {
        std::string fname = route.substr(12);
        const std::size_t q = fname.find('?');
        if (q != std::string::npos) fname.resize(q);
        // Parts catalogue images may live one directory deep
        // (parts/<vehicle>/<file>); deeper nesting and traversal stay blocked.
        std::string rel;
        bool safe = !fname.empty() && fname.find("..") == std::string::npos;
        if (safe && fname.rfind("parts/", 0) == 0) {
            const std::size_t slash = fname.find('/', 6);
            if (slash != std::string::npos &&
                fname.find('/', slash + 1) == std::string::npos) {
                rel = "assets/reference_blueprints/" + fname;
                fname = fname.substr(slash + 1);
            } else {
                safe = false;
            }
        } else if (safe && fname.find('/') == std::string::npos) {
            rel = "assets/reference_blueprints/" + fname;
        } else {
            safe = false;
        }
        const bool jpg = fname.size() > 4 && fname.substr(fname.size() - 4) == ".jpg";
        const bool png = fname.size() > 4 && fname.substr(fname.size() - 4) == ".png";
        const bool webp = fname.size() > 5 && fname.substr(fname.size() - 5) == ".webp";
        if (safe && !rel.empty() && (jpg || png || webp)) {
            payload = readFileOr(rel, "");
            if (!payload.empty())
                type = png ? "image/png" : (webp ? "image/webp" : "image/jpeg");
        }
        if (payload.empty()) payload = "{\"err\":\"not found\"}";
    } else if (route == "/tour.json") {
        // Tour narration anchors: the SHA-verified southern landmark plan.
        // The client projects lat/lon through the world's geo frame.
        payload = readFileOr("data/sources/southern_landmarks.json", "{}");
        type = "application/json";
    } else if (route.rfind("/audio/tour/", 0) == 0) {
        std::string fname = route.substr(12);
        const std::size_t q = fname.find('?');
        if (q != std::string::npos) fname.resize(q);
        const bool mp3 = fname.size() > 4 && fname.substr(fname.size() - 4) == ".mp3";
        const bool safe = mp3 && fname.find('/') == std::string::npos &&
                          fname.find("..") == std::string::npos;
        if (safe) {
            payload = readFileOr("data/audio/tour/" + fname, "");
            if (!payload.empty()) type = "audio/mpeg";
        }
        if (payload.empty()) payload = "{\"err\":\"not found\"}";
    } else if (route == "/vehicle-color.js") {
        payload = readFileOr("tools/vehicle_color.js", "");
        type = "application/javascript";
    } else if (route == "/vehicle-parts.js") {
        payload = readFileOr("tools/vehicle_parts.js", "");
        type = "application/javascript";
    } else if (route == "/gle-benz.js") {
        payload = readFileOr("tools/gle_benz.js", "");
        type = "application/javascript";
    } else if (route == "/traffic-fleet.js") {
        payload = readFileOr("tools/traffic_fleet.js", "");
        type = "application/javascript";
    } else if (route.rfind("/cockpit", 0) == 0) {
        std::lock_guard<std::mutex> lock(g.mtx);
        double pressure = 1.0;
        if (jNum("tirePressureScale", pressure) && std::isfinite(pressure))
            g.bridge.setPlayerTirePressureScale(pressure);
        payload = "{\"ok\":true}";
    } else if (route.rfind("/input", 0) == 0) {
        const bool wantState = jBool("state");
        const bool autoDrive = jBool("autoDrive");
        const bool heartbeat = jBool("hb") || jBool("heartbeat");
        {
            std::lock_guard<std::mutex> lock(g.mtx);
            g.terminalInputAge = 0.0;
            jNum("th", g.manualTh);
            jNum("br", g.manualBr);
            jNum("st", g.manualSt);
            g.manualTh = std::isfinite(g.manualTh) ? std::clamp(g.manualTh, 0.0, 1.0) : 0.0;
            g.manualBr = std::isfinite(g.manualBr) ? std::clamp(g.manualBr, 0.0, 1.0) : 0.0;
            g.manualSt = std::isfinite(g.manualSt) ? std::clamp(g.manualSt, -1.0, 1.0) : 0.0;
            if (!heartbeat || g.manualTh > 0.02 || g.manualBr > 0.02 || std::fabs(g.manualSt) > 0.02)
                g.autopilotEnabled = false;
            if (autoDrive && g.manualTh > 0.05 && g.manualBr <= 0.05) {
                const auto& c = g.bridge.cockpit();
                const bool doorsOpen = g.coachDriverOpening || g.coachPassengerOpening ||
                                       c.doorLeft > 0.02 || c.doorRight > 0.02;
                if (!doorsOpen) {
                    if (g.engineState != 2) { g.engineState = 2; g.flareTimer = 0.0; }
                    if (c.handbrake)
                        g.bridge.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
                    if (g.bridge.gearMode() == 0 && std::fabs(g.bridge.playerSpeed()) < 0.25)
                        g.bridge.setGearMode(1);
                }
            }
        }
        payload = wantState ? g.stateJson() : "{\"ok\":true}";
    } else if (route.rfind("/launch", 0) == 0) {
        // Manufacturing launch system: clone the garage assembly template,
        // apply the study's identity and register it in the live roster so
        // the main menus can select it for testing and use.
        const std::string slug = jStr("slug");
        const std::string name = jStr("name");
        std::string slugS = slug;
        bool slugOk = !slugS.empty() && slugS.size() <= 40;
        for (char& c : slugS) {
            if (c >= 'A' && c <= 'Z') c = static_cast<char>(c - 'A' + 'a');
            const bool ok = (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ||
                            c == '_' || c == '-';
            if (!ok) { slugOk = false; break; }
        }
        if (!slugOk || name.empty() || name.size() > 80) {
            payload = "{\"ok\":false,\"err\":\"launch needs a simple slug (a-z0-9_-) and a display name\"}";
        } else {
            nlohmann::json def = nlohmann::json::parse(
                readFileOr(rt::paths::resolveData("vehicles/mercedes_tourismo.json"), "{}"),
                nullptr, false);
            if (!def.is_object() || !def.contains("body")) {
                payload = "{\"ok\":false,\"err\":\"template unreadable\"}";
            } else {
                def["name"] = name;
                const std::string cls = jStr("cls");
                if (!cls.empty()) def["class"] = cls;
                auto& rig = def["body"]["rig"];
                // The casing must stay one the 3D builder knows; keep the
                // study's identity in name/description instead.
                const std::string casing = jStr("casing");
                const std::string casingUse =
                    casing.empty() ? rig.value("casing", "mercedes_tourismo") : casing;
                rig["casing"] = casingUse;
                if (rig.contains("shell") && rig["shell"].is_object())
                    rig["shell"]["casing"] = casingUse;
                double num = 0;
                if (jNum("seats", num) && num >= 2 && num <= 80) rig["seats"] = static_cast<int>(num);
                if (jNum("mass", num) && num >= 3000 && num <= 40000) def["chassis"]["massKg"] = num;
                const std::string eng = jStr("engine");
                if (!eng.empty()) rig["engine"]["model"] = eng;
                const std::string engCfg = jStr("engCfg");
                if (!engCfg.empty()) rig["engine"]["configuration"] = engCfg;
                if (jNum("cyl", num) && num >= 2 && num <= 16) {
                    rig["engine"]["cylinders"] = static_cast<int>(num);
                    if (def.contains("audio")) def["audio"]["cylinders"] = static_cast<int>(num);
                }
                if (jNum("disp", num) && num >= 1.0 && num <= 20.0) rig["engine"]["displacementL"] = num;
                const std::string horn = jStr("horn");
                if (!horn.empty()) rig["hornStyle"] = horn;
                const std::string engVoice = jStr("engVoice");
                if (!engVoice.empty()) rig["engineVoice"] = engVoice;
                const std::filesystem::path abs =
                    rt::paths::resolveData("vehicles/" + slugS + ".json");
                std::error_code ec;
                std::filesystem::create_directories(abs.parent_path(), ec);
                std::ofstream ofs(abs);
                if (!ofs) {
                    payload = "{\"ok\":false,\"err\":\"could not write the launched def\"}";
                } else {
                    ofs << def.dump(1);
                    ofs.close();
                    // Self-check: only register defs the loader accepts.
                    rt::VehicleDef vtest;
                    std::string verr;
                    if (!rt::loadVehicleDef(abs, vtest, verr)) {
                        std::filesystem::remove(abs, ec);
                        payload = "{\"ok\":false,\"err\":\"launch rejected: " +
                                  jsonEscape(verr) + "\"}";
                    } else {
                    auto man = nlohmann::json::parse(
                        readFileOr(rt::paths::resolveData("vehicles/launches.json"), "{}"),
                        nullptr, false);
                    if (!man.is_object()) man = nlohmann::json::object();
                    if (!man.contains("launches") || !man["launches"].is_array())
                        man["launches"] = nlohmann::json::array();
                    bool present = false;
                    for (auto& e : man["launches"]) {
                        if (e.is_object() && e.value("slug", "") == slugS) {
                            e["price"] = 0.0;
                            present = true;
                        }
                    }
                    if (!present) man["launches"].push_back({{"slug", slugS}, {"price", 0.0}});
                    std::ofstream mofs(rt::paths::resolveData("vehicles/launches.json"));
                    mofs << man.dump(1);
                    payload = "{\"ok\":true,\"slug\":\"" + jsonEscape(slugS) +
                              "\",\"note\":\"launched into the main menus for testing\"}";
                    }
                }
            }
        }
    } else if (route.rfind("/vehicle", 0) == 0) {
        const bool preview = jBool("preview");
        const std::string name = jStr("name");
        if (!name.empty()) {
            std::lock_guard<std::mutex> lock(g.mtx);
            if (!GameServer::currentVehicle(name)) {
                payload = "{\"ok\":false,\"err\":\"retired or unknown vehicle; select a current garage assembly\"}";
            } else if (!preview && !g.bridge.careerOwnsVehicle(name) &&
                       !GameServer::isLaunched(name)) {
                // Launched manufacturing vehicles are test assets: selectable
                // without a career purchase.
                payload = "{\"ok\":false,\"err\":\"not owned\"}";
            } else {
                g.loadVehicle(name);
                g.bridge.setLivery(0);
                payload = "{\"ok\":true}";
            }
        }
        if (payload.empty()) payload = "{\"ok\":true}";
    } else if (route.rfind("/livery", 0) == 0) {
        const bool preview = jBool("preview");
        const bool wantState = jBool("state");
        double idxD = -1.0;
        if (jNum("i", idxD)) {
            const int i = static_cast<int>(idxD);
            std::lock_guard<std::mutex> lock(g.mtx);
            const std::string key =
                g.vehicleName + "/" + std::to_string(i);
            const bool freeOrOwned = g.bridge.careerOwnsLivery(key) ||
                                     g.bridge.liveryPrice(i) <= 0.0;
            if (!preview && !freeOrOwned) {
                payload = "{\"ok\":false,\"err\":\"buy first\"}";
            } else {
                g.bridge.setLivery(i);
            }
        }
        if (payload.empty()) payload = wantState ? g.stateJson() : "{\"ok\":true}";
    } else if (route.rfind("/catalogue", 0) == 0) {
        payload = g.catalogueJson();
    } else if (route.rfind("/career", 0) == 0) {
        const std::string op = jStr("op");
        std::lock_guard<std::mutex> lock(g.mtx);
        bool ok = false;
        const char* errTxt = "bad op";
        double numVal = 0.0;
        if (op == "accept") {
            if (jNum("id", numVal)) {
                ok = g.bridge.careerAcceptOffer(static_cast<int>(numVal));
                if (!ok) errTxt = "unknown offer";
            }
        } else if (op == "hire") {
            if (jNum("i", numVal)) {
                ok = g.bridge.careerHire(static_cast<int>(numVal));
                if (!ok) errTxt = "already hired";
            }
        } else if (op == "buyVehicle") {
            const std::string name = jStr("name");
            const double price = g.vehiclePrice(name);
            ok = !name.empty() &&
                 g.bridge.careerBuyVehicle(name, price);
            if (ok) {
                g.bridge.careerBuyLivery(name + "/0", 0.0);
            } else {
                errTxt = g.bridge.careerOwnsVehicle(name)
                             ? "already owned"
                             : "insufficient funds";
            }
        } else if (op == "buyLivery") {
            if (jNum("i", numVal)) {
                const int i = static_cast<int>(numVal);
                const std::string key =
                    g.vehicleName + "/" + std::to_string(i);
                ok = g.bridge.careerBuyLivery(
                    key, g.bridge.liveryPrice(i));
                if (!ok) errTxt = "insufficient funds";
            }
        }
        char buf[96];
        if (ok) {
            std::snprintf(buf, sizeof(buf), "{\"ok\":true,\"bal\":%.2f}",
                          g.bridge.careerBalance());
        } else {
            std::snprintf(buf, sizeof(buf),
                          "{\"ok\":false,\"err\":\"%s\"}", errTxt);
        }
        payload = buf;
    } else if (route.rfind("/action", 0) == 0) {
        std::string name = jStr("name");
        const bool wantState = jBool("state");
        {
            std::lock_guard<std::mutex> lock(g.mtx);
            g.terminalInputAge = 0.0;
            SimLoopBridge& br = g.bridge;
            if (name == "depart") {
                g.coachDriverOpening = false;
                g.coachPassengerOpening = false;
                br.setCockpitTargets(0.0, 0.0, -1, -1, -1, false, false, false);
                if (g.engineState != 2) {
                    g.engineState = 2;
                    g.flareTimer = 0.0;
                }
                if (br.cockpit().handbrake)
                    br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
                if (br.playerSpeed() >= -0.15)
                    br.setGearMode(1);
                g.autopilotEnabled = false;
                g.manualBr = 0.0;
                g.departPulseTimer = 2.6;
                name.clear();
            } else if (name == "handbrake_off") {
                if (br.cockpit().handbrake)
                    br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
                name.clear();
            } else if (name == "door_close_all") {
                g.coachDriverOpening = false;
                g.coachPassengerOpening = false;
                br.setCockpitTargets(0.0, 0.0, -1, -1, -1, false, false, false);
                name.clear();
            }
            // The Nairobi coach uses a single kerbside middle entry and an
            // independent driver door. Latch targets, not only animated door
            // fractions, inhibit gear/park release immediately on the request.
            if (g.vehicleName == "mercedes_tourismo") {
                const bool left = false; // current LHD driver door is always the left door
                const auto& c = br.cockpit();
                const bool driverOpen = g.coachDriverOpening || (left ? c.doorRight : c.doorLeft) > 0.01;
                const bool entryOpen = g.coachPassengerOpening || (left ? c.doorLeft : c.doorRight) > 0.01;
                auto deny = [&]() { name.clear(); payload = "{\"ok\":false,\"err\":\"Stop, select N and apply park for driver access; close both doors before driving\"}"; };
                if ((name == "handbrake" && c.handbrake) || name == "gear_d" || name == "gear_r" || name == "gear_up" || name == "gear_down" || name == "autopilot" || name == "autopilot_on") {
                    if (driverOpen || entryOpen) deny();
                }
                if (name == "door_l" || name == "door_r") {
                    const bool driver = (name == "door_r") == left;
                    bool& target = driver ? g.coachDriverOpening : g.coachPassengerOpening;
                    const bool opening = !target;
                    if (opening && (std::fabs(br.playerSpeed()) > 0.10 ||
                        (driver ? (!c.handbrake || br.gearMode() != 0) : (!c.handbrake && g.manualBr < 0.25)))) deny();
                    else {
                        target = opening;
                        const double value = opening ? 1.0 : 0.0;
                        br.setCockpitTargets(name == "door_l" ? value : -1, name == "door_r" ? value : -1, -1, -1, -1, false, false, false);
                        name.clear();
                    }
                }
            }
            if (name == "handbrake")
                br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
            if (name == "upgrade_brakes" || name == "upgrade_tyres" ||
                name == "upgrade_engine") {
                const int id = name == "upgrade_brakes" ? world::kUpgradeBrakes
                               : name == "upgrade_tyres" ? world::kUpgradeTyres
                                                         : world::kUpgradeEngine;
                if (!br.buyUpgrade(id)) {
                    name.clear();
                    payload =
                        "{\"ok\":false,\"err\":\"Upgrade needs the garage zone, "
                        "enough money and an empty slot\"}";
                }
            }
            if (name == "lights")
                br.setCockpitTargets(-1, -1, -1, -1, -1, false, true, false);
            if (name == "wiper")
                br.setCockpitTargets(-1, -1, -1, -1,
                                     (br.cockpit().wiper + 1) % 4, false,
                                     false, false);
            if (name == "wiper_auto")
                br.setCockpitTargets(-1, -1, -1, -1, -1, true, false, false);
            if (name == "door_l")
                br.setCockpitTargets(
                    (br.cockpit().doorLeft > 0.5) ? 0.0 : 1.0, -1, -1, -1, -1,
                    false, false, false);
            if (name == "door_r")
                br.setCockpitTargets(
                    -1, (br.cockpit().doorRight > 0.5) ? 0.0 : 1.0, -1, -1,
                    -1, false, false, false);
            if (name == "win_l")
                br.setCockpitTargets(
                    -1, -1, (br.cockpit().windowLeft > 0.5) ? 0.0 : 1.0, -1,
                    -1, false, false, false);
            if (name == "win_r")
                br.setCockpitTargets(
                    -1, -1, -1,
                    (br.cockpit().windowRight > 0.5) ? 0.0 : 1.0, -1, false,
                    false, false);
            if (name == "hood")
                br.setBodyTargets(-1, -1, -1, -1, true, false, false, false);
            if (name == "boot")
                br.setBodyTargets(-1, -1, -1, -1, false, true, false, false);
            if (name == "fuel_flap")
                br.setBodyTargets(-1, -1, -1, -1, false, false, true, false);
            if (name == "battery")
                br.setBodyTargets(-1, -1, -1, -1, false, false, false, true);
            if (name == "mirror") br.toggleMirrorFold();
            if (name == "hold")
                br.setHoldTarget(0, (br.holdOpen(0) > 0.5) ? 0.0 : 1.0);
            if (name == "autopilot" || name == "autopilot_on" || name == "autopilot_off") {
                if (br.laneCount() == 0) {
                    g.autopilotEnabled = false;
                    payload = "{\"ok\":false,\"err\":\"Autopilot requires an explicit georeferenced route; vehicle bench is map-independent\"}";
                } else {
                    g.autopilotEnabled = name == "autopilot_on" ? true
                                       : name == "autopilot_off" ? false
                                       : !g.autopilotEnabled;
                    if (g.autopilotEnabled) {
                        if (g.engineState != 2) { g.engineState = 2; g.flareTimer = 0.0; }
                        br.setGearMode(1);
                        if (br.cockpit().handbrake)
                            br.setCockpitTargets(-1, -1, -1, -1, -1, false, false,
                                                 true);
                    } else {
                        g.manualTh = g.manualBr = g.manualSt = 0.0;
                    }
                }
            }
            if ((name == "gear_r" && br.playerSpeed() > 0.10) ||
                (name == "gear_d" && br.playerSpeed() < -0.10)) {
                name.clear();payload="{\"ok\":false,\"err\":\"Stop before changing travel direction\"}";
            }
            if (name == "gear_r") {
                g.autopilotEnabled = false;
                br.setGearMode(-1);
            }
            if (name == "gear_n") {
                g.autopilotEnabled = false;
                br.setGearMode(0);
            }
            if (name == "gear_d") {
                g.autopilotEnabled = false;
                br.setGearMode(1);
            }
            if (name == "gear_up") {
                g.autopilotEnabled = false;
                br.shiftManualGear(1);
            }
            if (name == "gear_down") {
                g.autopilotEnabled = false;
                br.shiftManualGear(-1);
            }
            if (name == "retarder") {
                const double cur = br.playerRetarder();
                const double nxt = cur < 0.25 ? 0.5 : (cur < 0.75 ? 1.0 : 0.0);
                br.setDriveControls(br.playerReverse(), nxt,
                                    br.playerDiffLock());
            }
            if (name == "shift_program") {
                // PowerShift E -> C -> M -> E (GO 250-8 programs)
                br.setShiftMode((br.shiftMode() + 1) % 3);
            }
            if (name == "epbc_toggle") br.toggleEpbc();
            if (name == "tyre_pressure_up")
                br.setPlayerTirePressureScale(br.playerTirePressureScale() + 0.05);
            if (name == "tyre_pressure_down")
                br.setPlayerTirePressureScale(br.playerTirePressureScale() - 0.05);
            if (name == "diff_lock") {
                br.setDriveControls(br.playerReverse(), br.playerRetarder(),
                                    !br.playerDiffLock());
            }
            if (name == "engine_toggle" || name == "engine_start" ||
                name == "engine_stop") {
                const bool wantStart =
                    (name == "engine_start") ||
                    (name == "engine_toggle" &&
                     (g.engineState == 0 || g.engineState == 3));
                if (wantStart && g.engineState != 2 && g.engineState != 1) {
                    g.engineState = 1; // CRANKING
                    const std::string cfg = br.engineConfig();
                    g.ignTimer =
                        (cfg.find("biturbo") != std::string::npos) ? 0.85
                                                                   : 1.25;
                    g.ignAudioEvent = "engine_crank";
                } else if (!wantStart && g.engineState == 2) {
                    g.autopilotEnabled = false;
                    g.engineState = 3; // STOPPING
                    g.ignTimer = 0.55;
                    g.stopEntryRpm = g.synthRpm;
                    g.ignAudioEvent = "engine_stop";
                }
            }
            if (name == "horn_style") {
                g.hornStyleOverride = -1; // only the current garage horn exists
            }
        }
        if (payload.empty())
            payload = wantState ? g.stateJson() : "{\"ok\":true}";
    } else if (route.rfind("/env", 0) == 0) {
        const bool wantState = jBool("state");
        {
            std::lock_guard<std::mutex> lock(g.mtx);
            g.terminalInputAge = 0.0;
            const std::string climate = jStr("climate");
            if (climate == "off") g.bridge.disableRegionalClimate();
            else if (climate == "highlands" || climate == "coast" ||
                     climate == "drylands" || climate == "lake") {
                world::RegionalClimateConfig cfg;
                if (climate == "coast") { cfg.region = world::ClimateRegion::Coast; cfg.elevationM = 20; }
                if (climate == "drylands") { cfg.region = world::ClimateRegion::Drylands; cfg.elevationM = 600; }
                if (climate == "lake") { cfg.region = world::ClimateRegion::LakeBasin; cfg.elevationM = 1130; }
                g.bridge.setRegionalClimate(cfg);
            }
            std::string preset = jStr("preset");
            if (preset.empty()) preset = jStr("tod");
            double hr = -1.0, rainV = -1.0, dayLen = -1.0;
            if (preset == "morning" || preset == "dawn") { hr = 6.75; dayLen = 1e9; }
            else if (preset == "midday" || preset == "noon") { hr = 12.0; dayLen = 1e9; }
            else if (preset == "afternoon") { hr = 15.6; dayLen = 1e9; }
            else if (preset == "evening" || preset == "dusk") { hr = 18.15; dayLen = 1e9; }
            else if (preset == "night") { hr = 22.5; dayLen = 1e9; }
            else if (preset == "dynamic") { dayLen = 360.0; }
            if (!jNum("hour", hr)) (void)jNum("h", hr);
            (void)jNum("dayLen", dayLen);
            if (hr >= 0.0) g.bridge.setTimeOfDay(hr, dayLen);
            else if (dayLen > 0.0)
                g.bridge.setTimeOfDay(g.bridge.timeOfDayHours(), dayLen);
            if (jStr("rainMode") == "scenario") g.bridge.setScenarioRain();
            if (jNum("rain", rainV)) g.bridge.setWeatherRain(rainV);
            double fogV = 0.0;
            if (jNum("fog", fogV)) g.bridge.setWeatherFog(fogV);
        }
        payload = wantState ? g.stateJson() : "{\"ok\":true}";
    } else if (route == "/world") {
        payload = g.worldJson();
    } else if (route.rfind("/state", 0) == 0) {
        payload = g.stateJson();
    } else {
        payload = "{\"err\":\"no route\"}";
    }
    std::string resp = "HTTP/1.1 200 OK\r\nContent-Type: ";
    resp += type;
    resp += "\r\nContent-Length: ";
    resp += std::to_string(payload.size());
    resp += "\r\nCache-Control: no-store, no-cache, must-revalidate";
    resp += "\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n";
    resp += payload;
    const char* ptr = resp.data();
    std::size_t rem = resp.size();
    while (rem > 0) {
        const ssize_t w = ::write(fd, ptr, rem);
        if (w < 0) {
            if (errno == EINTR) continue;
            break;
        }
        if (w == 0) break;
        ptr += w;
        rem -= static_cast<std::size_t>(w);
    }
}

} // namespace

int main() {
    const char* portEnv = std::getenv("AURA_WEB_PORT");
    const int port = portEnv ? std::atoi(portEnv) : 8080;
    g.html3d = readFileOr("tools/web_preview3d.html",
                          "<html><body>tools/web_preview3d.html missing"
                          "</body></html>");

    g.threeJs = readFileOr("tools/web/three.min.js", "");
    if (g.threeJs.empty())
        std::fprintf(stderr, "WARNING: tools/web/three.min.js missing\n");
    g.load();
    if (!g.vehicleInitialized) {
        std::fprintf(stderr,"Vehicle host initialization failed; server was not started\n");
        return 1;
    }
    // Fixed-timestep sim thread: the game runs at real time regardless of
    // the client's poll rate.
    std::thread sim([] {
        using clock = std::chrono::steady_clock;
        auto next = clock::now();
        const std::chrono::duration<double> dt{1.0 / 60.0};
        while (g.running.load()) {
            g.tick(dt.count());
            next += std::chrono::duration_cast<
                std::chrono::steady_clock::duration>(dt);
            std::this_thread::sleep_until(next);
        }
    });
    std::signal(SIGPIPE, SIG_IGN);
    const int srv = ::socket(AF_INET, SOCK_STREAM, 0);
    int one = 1;
    setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_ANY);
    addr.sin_port = htons(static_cast<std::uint16_t>(port));
    if (::bind(srv, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) != 0) {
        std::perror("bind");
        return 1;
    }
    ::listen(srv, 128);
    std::printf("aura 3D game server on 0.0.0.0:%d\n", port);
    std::fflush(stdout);
    std::atomic<int> activeWorkers{0};
    auto serveClient = [&](int cfd) {
        timeval tv{};
        tv.tv_sec = 4;
        tv.tv_usec = 0;
        setsockopt(cfd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
        setsockopt(cfd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof(tv));
        std::string req;
        req.reserve(1024);
        char buf[4096];
        std::size_t headerEnd = std::string::npos;
        std::size_t contentLen = 0;
        bool chunked = false;
        while (req.size() < 65536) {
            const ssize_t n = ::read(cfd, buf, sizeof(buf));
            if (n < 0 && errno == EINTR) continue;
            if (n <= 0) break;
            req.append(buf, static_cast<std::size_t>(n));
            if (headerEnd == std::string::npos) {
                const std::size_t sep = req.find("\r\n\r\n");
                if (sep != std::string::npos) {
                    headerEnd = sep + 4;
                    std::string lower = req.substr(0, sep);
                    for (char& ch : lower)
                        ch = static_cast<char>(
                            std::tolower(static_cast<unsigned char>(ch)));
                    const std::size_t cl = lower.find("content-length:");
                    if (cl != std::string::npos)
                        contentLen = static_cast<std::size_t>(
                            std::strtoul(lower.c_str() + cl + 15, nullptr, 10));
                    chunked = lower.find("transfer-encoding: chunked") != std::string::npos ||
                              lower.find("transfer-encoding:chunked") != std::string::npos;
                }
            }
            if (headerEnd != std::string::npos) {
                if (chunked) {
                    const bool endChunk =
                        (req.size() >= headerEnd + 5 &&
                         req.compare(headerEnd, 5, "0\r\n\r\n") == 0) ||
                        req.find("\r\n0\r\n\r\n", headerEnd) != std::string::npos;
                    if (endChunk) break;
                } else if (req.size() >= headerEnd + contentLen) {
                    break;
                }
            }
        }
        if (!req.empty()) handle(cfd, req);
        ::shutdown(cfd, SHUT_WR);
        ::close(cfd);
    };
    for (;;) {
        const int fd = ::accept(srv, nullptr, nullptr);
        if (fd < 0) continue;
        if (activeWorkers.load() < 32) {
            activeWorkers.fetch_add(1);
            std::thread([&, fd] {
                serveClient(fd);
                activeWorkers.fetch_sub(1);
            }).detach();
        } else {
            serveClient(fd);
        }
    }
}
