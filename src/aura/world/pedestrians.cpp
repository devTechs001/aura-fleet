#include "aura/world/pedestrians.hpp"

#include <nlohmann/json.hpp>

#include <algorithm>
#include <cmath>
#include <fstream>

#include "aura/core/hash.hpp"

namespace aura::world {

namespace {
using json = nlohmann::json;

// Deterministic jitter in [0, 1] — same formula as the environment
// generator (irrational steps, no RNG).
double j01(double i, double salt) {
    return 0.5 + 0.5 * std::sin(i * 2.399963 + salt * 1.618034);
}
} // namespace

bool loadTerminals(const std::filesystem::path& path,
                   std::vector<Terminal>& out, std::string& error) {
    out.clear();
    std::ifstream f(path);
    if (!f) {
        error = "cannot open " + path.string();
        return false;
    }
    json j = json::parse(f, nullptr, false);
    if (j.is_discarded()) {
        error = "invalid world JSON";
        return false;
    }
    if (!j.contains("environment") || !j.at("environment").is_object())
        return true; // optional
    const json& env = j.at("environment");
    if (!env.contains("terminals") || !env.at("terminals").is_array())
        return true;
    try {
        for (const json& tj : env.at("terminals")) {
            Terminal t;
            t.lane = tj.value("lane", -1);
            t.s0 = tj.value("s0", 0.0);
            t.s1 = tj.value("s1", 0.0);
            t.name = tj.value("name", std::string("terminal"));
            if (t.lane >= 0 && t.s1 > t.s0) out.push_back(t);
        }
    } catch (const std::exception& e) {
        error = std::string("terminals JSON error: ") + e.what();
        return false;
    }
    return true;
}

namespace {
double sidewalkLateral(const Lane& lane, double offsetM) {
    // Right side of the carriageway (left-positive convention): edge minus
    // the offset puts the crowd OFF the road.
    return -(0.5 * lane.width + offsetM);
}
} // namespace

void generatePedestrians(const RoadNetwork& net,
                         const std::vector<Terminal>& terminals,
                         const PedConfig& cfg,
                         std::vector<Pedestrian>& out) {
    out.clear();
    for (std::size_t ti = 0; ti < terminals.size(); ++ti) {
        const Terminal& t = terminals[ti];
        if (t.lane < 0 ||
            t.lane >= static_cast<int>(net.lanes.size()))
            continue;
        const Lane& lane = net.lanes[static_cast<std::size_t>(t.lane)];
        const double lat = sidewalkLateral(lane, cfg.sidewalkOffset);
        const double win = t.s1 - t.s0;
        for (int i = 0; i < cfg.perTerminal; ++i) {
            const double j1 = j01(static_cast<double>(i),
                                        ti * 3.7 + 1.0);
            const double j2 = j01(static_cast<double>(i),
                                        ti * 5.1 + 11.0);
            const double j3 = j01(static_cast<double>(i),
                                        ti * 7.3 + 23.0);
            Pedestrian p;
            p.terminal = static_cast<int>(ti);
            p.sidewalkLat = lat;
            p.walkS = win * ((static_cast<double>(i) + j1) /
                             static_cast<double>(cfg.perTerminal));
            p.dir = (j3 < 0.5) ? 1.0 : -1.0;
            p.speed = cfg.walkSpeedMin +
                      (cfg.walkSpeedMax - cfg.walkSpeedMin) * j2;
            p.paused = j3 < 0.2;
            const LaneSample smp =
                net.sampleLane(t.lane, t.s0 + p.walkS);
            // lateral is LEFT-positive: right side = heading normal
            // rotated -90 deg -> (sin h, -cos h).
            p.x = smp.x + lat * std::sin(smp.heading);
            p.y = smp.y - lat * std::cos(smp.heading);
            p.yaw = smp.heading + (p.dir < 0.0 ? M_PI : 0.0);
            out.push_back(p);
        }
    }
}

void stepPedestrians(std::vector<Pedestrian>& peds,
                     const std::vector<Terminal>& terminals,
                     const RoadNetwork& net, double t, double dt) {
    if (dt <= 0.0) return;
    for (Pedestrian& p : peds) {
        if (p.terminal < 0 ||
            p.terminal >= static_cast<int>(terminals.size()))
            continue;
        const Terminal& tm =
            terminals[static_cast<std::size_t>(p.terminal)];
        // Deterministic pause schedule: a pause window inside every cycle,
        // offset per pedestrian by their (stable) id hash.
        const double id = std::fmod(
            std::fabs(p.walkS * 7.0 + p.speed * 31.0), 97.0);
        const double cyc = std::fmod(t + id, 14.0);
        const bool pauseNow = cyc < 4.0;
        const double win = tm.s1 - tm.s0;
        if (!pauseNow) {
            p.walkS += p.dir * p.speed * dt;
            if (p.walkS > win) { // bounce at the far end
                p.walkS = std::max(0.0, 2.0 * win - p.walkS);
                p.dir = -1.0;
            }
            if (p.walkS < 0.0) { // bounce at the near end
                p.walkS = std::min(win, -p.walkS);
                p.dir = 1.0;
            }
        }
        p.paused = pauseNow;
        p.phase = std::fmod(t * p.speed * 2.4, 2.0 * M_PI);
        const double s = std::clamp(tm.s0 + p.walkS, tm.s0, tm.s1);
        const LaneSample smp = net.sampleLane(tm.lane, s);
        p.x = smp.x + p.sidewalkLat * std::sin(smp.heading);
        p.y = smp.y - p.sidewalkLat * std::cos(smp.heading);
        p.yaw = smp.heading + (p.dir < 0.0 ? M_PI : 0.0);
    }
}

} // namespace aura::world
