// Phase 7.9 (tooling): 3D WEB GAME CLIENT SERVER — drives the real
// SimLoopBridge on a fixed-timestep sim thread (60 Hz, wall-clock) and
// serves the Three.js game client:
//   GET  /        -> tools/web_preview3d.html (3D game)
//   GET  /2d      -> tools/web_preview.html (top-down fallback)
//   GET  /world   -> static world JSON
//   GET  /state   -> latest snapshot (steer/wheel/doors/brake telemetry)
//   POST /input   -> {th,br,st} manual drive (autopilot resumes after 4 s)
//   POST /action  -> {"name":...} cockpit/body/rig/one-shot actions
//   POST /vehicle -> {"name":"truck"|"coach"|"midibus"|"tractor"}
// Autopilot: pure-pursuit lane following with zone stops.
#include <arpa/inet.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

#include "aura/rt/paths.hpp"
#include "aura/world/audio_model.hpp"
#include "engine/godot/aura_bridge.hpp"

namespace rt = aura::rt;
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
        } else {
            out += c;
        }
    }
    return out;
}

std::string readFileOr(const std::string& path, const std::string& fallback) {
    std::ifstream f(path);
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
    }
    return "asphalt";
}

const char* dayPhase(double h) {
    if (h >= 7.0 && h < 17.0) return "DAY";
    if (h >= 17.0 && h < 19.0) return "DUSK";
    if (h >= 5.0 && h < 7.0) return "DAWN";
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
    double laneCacheFor{-999};
    std::vector<std::array<double, 2>> laneCache;

    void drive(SimLoopBridge& br, const WorldCache& wc, double& th,
               double& brk, double& steer) {
        const int lane = br.playerLane();
        if (lane != laneCacheFor) {
            const std::vector<double> flat = br.lanePoly(lane, 5.0);
            laneCache.clear();
            for (std::size_t i = 0; i + 1 < flat.size(); i += 2)
                laneCache.push_back({flat[i], flat[i + 1]});
            laneCacheFor = lane;
        }
        if (laneCache.size() < 4) {
            th = brk = steer = 0.0;
            return;
        }
        double px = 0.0, py = 0.0, yaw = 0.0;
        br.playerPose(px, py, yaw);
        const double u = br.playerSpeed();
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
        // Aim point: walk look/5 segments forward from the nearest point.
        // Closed-loop lanes WRAP (no seam snap at s = 1000 -> 0); open
        // connectors clamp to the last point. Interpolate inside the
        // segment so the aim slides smoothly at corner geometry.
        const double look = std::clamp(8.0 + 0.8 * u, 10.0, 40.0);
        const bool closed =
            std::hypot(laneCache.front()[0] - laneCache.back()[0],
                       laneCache.front()[1] - laneCache.back()[1]) < 2.0;
        const std::size_t n = laneCache.size();
        double stepsF = look / 5.0;
        std::size_t seg = best;
        while (stepsF >= 1.0) {
            if (seg + 1 < n) {
                seg = seg + 1;
            } else if (closed) {
                seg = 0;
            } else {
                break; // open lane: clamp at the end
            }
            stepsF -= 1.0;
        }
        const std::size_t nxt =
            (seg + 1 < n) ? seg + 1 : (closed ? 0 : seg);
        const double frac = std::clamp(stepsF, 0.0, 1.0);
        const double aimX = laneCache[seg][0] +
                            frac * (laneCache[nxt][0] - laneCache[seg][0]);
        const double aimY = laneCache[seg][1] +
                            frac * (laneCache[nxt][1] - laneCache[seg][1]);
        const double aimHeading = std::atan2(aimY - py, aimX - px);
        const double err = wrapAngle(aimHeading - yaw);
        steer = std::clamp(1.15 * err, -1.0, 1.0); // sim smooths the rate
        const int target = (br.jobPhase() >= 2 && br.jobPhase() <= 3)
                               ? wc.parkingZone
                               : wc.depotZone;
        double cruise = 11.0;
        if (target >= 0 &&
            target < static_cast<int>(wc.zoneMid.size())) {
            const double zx = wc.zoneMid[static_cast<std::size_t>(target)][0];
            const double zy = wc.zoneMid[static_cast<std::size_t>(target)][1];
            const double d = std::sqrt((zx - px) * (zx - px) +
                                       (zy - py) * (zy - py));
            const double stopEnv = std::max(14.0, u * u / (2.0 * 4.5));
            if (d < stopEnv) cruise = std::clamp(d * 0.35, 0.0, 2.0);
            if (d < 4.0) cruise = 0.0;
        }
        const double uErr = cruise - u;
        th = std::clamp(0.8 * uErr, 0.0, 1.0);
        brk = std::clamp(-1.6 * uErr, 0.0, 1.0);
    }
};

// ------------------------------------------------------------ game server
struct GameServer {
    std::mutex mtx;
    SimLoopBridge bridge;
    Autopilot ap;
    WorldCache wc;
    std::string html3d;
    std::string html2d;
    std::string threeJs;
    std::string vehicleName{"coach"};
    double manualTh{0.0}, manualBr{0.0}, manualSt{0.0};
    double manualTimer{0.0};
    double lastTh{0.0}, lastBr{0.0}, lastSt{0.0};
    std::atomic<bool> running{true};

    // Fleet catalogue (Phase 8): base price per vehicle class.
    static double vehiclePrice(const std::string& n) {
        if (n == "scania") return 45000.0;
        if (n == "renault") return 26000.0;
        if (n == "man") return 21000.0;
        if (n == "tractor") return 24000.0;
        if (n == "midibus") return 18000.0;
        if (n == "coach") return 36000.0;
        return 28000.0; // rigid truck
    }

    static const char* defPath(const std::string& name) {
        if (name == "coach")
            return "vehicles/coach.json";
        if (name == "midibus")
            return "vehicles/journey_midibus.json";
        if (name == "tractor")
            return "vehicles/sleeper_tractor.json";
        if (name == "scania")
            return "vehicles/scania_r730.json";
        if (name == "renault")
            return "vehicles/renault_t.json";
        if (name == "man")
            return "vehicles/man_tgx.json";
        return "vehicles/rigid_truck.json";
    }

    void loadVehicle(const std::string& name) {
        std::string err;
        if (!bridge.loadWorld(
                rt::paths::resolveData("worlds/four_biome_loop.json"),
                rt::paths::resolveData(defPath(name)), 12, true, err)) {
            std::fprintf(stderr, "loadWorld(%s) failed: %s\n", name.c_str(),
                         err.c_str());
            return;
        }
        vehicleName = name;
        bridge.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false,
                                 true); // release the parking brake
        ap.laneCacheFor = -999;
        manualTimer = 0.0;
    }

    void load() {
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
        loadVehicle(vehicleName);
    }

    // One fixed 60 Hz sim tick (sim-thread only).
    void tick(double dt) {
        std::lock_guard<std::mutex> lock(mtx);
        double th = 0.0, brk = 0.0, steer = 0.0;
        if (manualTimer > 0.0) {
            manualTimer -= dt;
            th = manualTh;
            brk = manualBr;
            steer = manualSt;
        } else {
            ap.drive(bridge, wc, th, brk, steer);
        }
        lastTh = th;
        lastBr = brk;
        lastSt = steer;
        bridge.setPlayerInputs(th, brk, steer);
        bridge.stepFrame(dt);
    }

    // ---- /world -----------------------------------------------------------
    std::string worldJson() {
        std::lock_guard<std::mutex> lock(mtx);
        std::ostringstream o;
        o << "{\"vehicle\":\"" << jsonEscape(vehicleName)
          << "\",\"paint\":{\"r\":" << bridge.paintR()
          << ",\"g\":" << bridge.paintG()
          << ",\"b\":" << bridge.paintB() << "},\"lanes\":[";
        for (int l = 0; l < bridge.laneCount(); ++l) {
            const std::vector<double> poly = bridge.lanePoly(l, 6.0);
            if (l) o << ",";
            o << "{\"surface\":" << bridge.laneSurface(l)
              << ",\"w\":" << bridge.laneWidth(l)
              << ",\"n\":" << bridge.laneLanes(l)
              << ",\"t\":" << bridge.laneTone(l) << ",\"i\":" << l
              << ",\"pts\":[";
            for (std::size_t i = 0; i + 1 < poly.size(); i += 2) {
                if (i) o << ",";
                o << "[" << poly[i] << "," << poly[i + 1] << "]";
            }
            o << "]}";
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
            o << "[" << x << "," << y << "," << bridge.treeKind(t) << "]";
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
        o << "],\"bridges\":[";
        for (int b = 0; b < bridge.bridgeCount(); ++b) {
            const std::vector<double> deck = bridge.bridgePoly(b, 8.0);
            const std::vector<double> railL = bridge.bridgeRail(b, 0, 8.0);
            const std::vector<double> railR = bridge.bridgeRail(b, 1, 8.0);
            if (b) o << ",";
            o << "{\"deck\":[";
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
              << "]";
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
              << "]";
        }
        o << "],\"tolls\":[";
        for (int i = 0; i < bridge.tollCount(); ++i) {
            double tx = 0.0, ty = 0.0, tyaw = 0.0;
            bridge.tollPose(i, tx, ty, tyaw);
            if (i) o << ",";
            o << "[" << tx << "," << ty << "," << tyaw << ",\""
              << jsonEscape(bridge.tollName(i)) << "\"]";
        }
        o << "],\"flyovers\":[";
        for (int i = 0; i < bridge.flyoverCount(); ++i) {
            int fl = -1;
            double fs0 = 0.0, fs1 = 0.0, fh = 0.0;
            bridge.flyoverWindow(i, fl, fs0, fs1, fh);
            double fx = 0.0, fy = 0.0;
            bridge.flyoverCenter(i, fx, fy);
            if (i) o << ",";
            o << "[" << fl << "," << fx << "," << fy << "," << (fs1 - fs0)
              << "," << fh << "]";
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
        o << "],\"lights\":[";
        for (int s = 0; s < bridge.streetlightCount(); ++s) {
            double x = 0.0, y = 0.0;
            bridge.streetlightPose(s, x, y);
            if (s) o << ",";
            o << "[" << x << "," << y << "]";
        }
        o << "]}";
        return o.str();
    }

    // ---- /state -----------------------------------------------------------
    std::string stateJson() {
        std::lock_guard<std::mutex> lock(mtx);
        std::ostringstream o;
        double px = 0.0, py = 0.0, pyaw = 0.0;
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
        o << "{\"vehicle\":\"" << jsonEscape(vehicleName)
          << "\",\"player\":{\"x\":" << px << ",\"y\":" << py
          << ",\"yaw\":" << pyaw << ",\"u\":" << bridge.playerSpeed()
          << ",\"lane\":" << bridge.playerLane()
          << ",\"dirt\":" << bridge.bodyDirt()
          << ",\"steer\":" << bridge.playerSteerAngle()
          << ",\"wSpin\":" << bridge.playerWheelOmega()
          << ",\"wRoll\":" << bridge.playerRollOmega()
          << ",\"stSt\":" << bridge.smoothedSteer()
          << "},\"input\":{\"th\":" << lastTh << ",\"br\":" << lastBr
          << ",\"st\":" << lastSt << "},\"doors\":{\"dl\":" << c.doorLeft
          << ",\"dr\":" << c.doorRight << ",\"wl\":" << c.windowLeft
          << ",\"wr\":" << c.windowRight << "},\"class\":\""
          << jsonEscape(bridge.playerClass()) << "\",\"liv\":{\"i\":"
          << bridge.liveryIndex() << ",\"plate\":\""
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
              << bridge.liveryPrice(li) << "}";
        }
        o << "]},\"dash\":{"
          << "\"speed\":" << d.speedKmh << ",\"rpm\":" << d.rpm
          << ",\"gear\":" << d.gear << ",\"fuel\":" << d.fuelFrac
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
          << ",\"doorAjar\":" << (d.doorAjar ? "true" : "false")
          << "},\"tod\":{\"h\":" << h << ",\"mm\":" << mm << ",\"phase\":\""
          << dayPhase(h) << "\",\"dark\":" << bridge.darkness01()
          << ",\"vis\":" << bridge.visibility01() << ",\"elev\":"
          << bridge.sunElevation() << ",\"sky\":[" << sky[0] << ","
          << sky[1] << "," << sky[2] << "],\"sun\":[" << sun[0] << ","
          << sun[1] << "," << sun[2] << "],\"ambE\":"
          << bridge.ambientEnergy() << "},\"weather\":{\"rain\":"
          << bridge.rain01() << "},\"surf\":{\"t\":" << bridge.surfaceType()
          << ",\"n\":\"" << surfaceName(bridge.surfaceType())
          << "\",\"mu\":" << bridge.surfaceMu() << "},\"audio\":{\"cls\":\""
          << jsonEscape(bridge.playerClass()) << "\",\"fire\":"
          << a.engine.firingHz << ",\"load\":" << a.engine.load
          << ",\"brake\":" << a.brakeGain
          << ",\"turbo\":" << a.turboGain << ",\"intake\":" << a.intakeGain
          << ",\"clat\":" << a.clatterGain << ",\"gHz\":" << a.gearWhineHz
          << ",\"gG\":" << a.gearWhineGain << ",\"road\":" << a.road.gain
          << ",\"rough\":" << a.road.roughness << ",\"skid\":"
          << a.skidGain << ",\"wind\":" << a.windGain
          << ",\"wiper\":" << a.wiperHz << ",\"harm\":["
          << a.engine.harmonics[0] << "," << a.engine.harmonics[1] << ","
          << a.engine.harmonics[2] << "," << a.engine.harmonics[3] << ","
          << a.engine.harmonics[4] << "],\"events\":[";
        for (int e = 0; e < bridge.audioEventCount(); ++e) {
            if (e) o << ",";
            o << "{\"n\":\"" << jsonEscape(bridge.audioEventName(e))
              << "\",\"i\":" << bridge.audioEventIntensity(e) << "}";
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
            if (i) o << ",";
            o << "[\"" << jsonEscape(key) << "\","
              << (bridge.careerOwnsLivery(key) ? 1 : 0) << "]";
        }
        o << "]";
        o << ",\"ownv\":[";
        {
            const char* kVehicles[] = {"truck",   "coach",  "midibus",
                                       "tractor", "scania", "renault",
                                       "man"};
            bool first = true;
            for (const char* v : kVehicles) {
                if (!bridge.careerOwnsVehicle(v)) continue;
                if (!first) o << ",";
                o << "\"" << v << "\"";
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
        o << ",\"auto\":"
          << ((manualTimer <= 0.0) ? "true" : "false") << ",\"agents\":[";
        for (int i = 0; i < bridge.agentCount(); ++i) {
            double ax = 0.0, ay = 0.0, ayaw = 0.0;
            bridge.agentPose(i, ax, ay, ayaw);
            if (i) o << ",";
            o << "[" << ax << "," << ay << "," << ayaw << "]";
        }
        o << "],\"peds\":[";
        for (int i = 0; i < bridge.pedCount(); ++i) {
            double px3 = 0.0, py3 = 0.0, pyaw = 0.0;
            bridge.pedPose(i, px3, py3, pyaw);
            if (i) o << ",";
            o << "[" << px3 << "," << py3 << "," << pyaw << ","
              << bridge.pedPhase(i) << "]";
        }
        o << "],\"rig\":{\"len\":" << bridge.shellLength()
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

GameServer g;

void handle(int fd, const std::string& req) {
    std::string route = "/";
    std::string body;
    {
        const std::size_t sp = req.find(' ');
        if (sp != std::string::npos) {
            const std::size_t sp2 = req.find(' ', sp + 1);
            if (sp2 != std::string::npos)
                route = req.substr(sp + 1, sp2 - sp - 1);
        }
        const std::size_t sep = req.find("\r\n\r\n");
        if (sep != std::string::npos) body = req.substr(sep + 4);
    }
    std::string payload;
    const char* type = "application/json";
    if (route == "/" || route.rfind("/index", 0) == 0) {
        payload = g.html3d;
        type = "text/html; charset=utf-8";
    } else if (route.rfind("/2d", 0) == 0) {
        payload = g.html2d;
        type = "text/html; charset=utf-8";
    } else if (route.rfind("/three.js", 0) == 0) {
        payload = g.threeJs;
        type = "application/javascript";
    } else if (route.rfind("/input", 0) == 0) {
        auto grab = [&](const char* key, double& v) {
            const std::string k = std::string("\"") + key + "\":";
            const std::size_t p = body.find(k);
            if (p != std::string::npos)
                v = std::strtod(body.c_str() + p + k.size(), nullptr);
        };
        grab("th", g.manualTh);
        grab("br", g.manualBr);
        grab("st", g.manualSt);
        g.manualTimer = 4.0;
        payload = "{\"ok\":true}";
    } else if (route.rfind("/vehicle", 0) == 0) {
        const std::size_t p = body.find("\"name\":\"");
        if (p != std::string::npos) {
            const std::size_t q = body.find('"', p + 8);
            if (q != std::string::npos) {
                const std::string name = body.substr(p + 8, q - p - 8);
                std::lock_guard<std::mutex> lock(g.mtx);
                if (!g.bridge.careerOwnsVehicle(name)) {
                    payload = "{\"ok\":false,\"err\":\"not owned\"}";
                } else {
                    g.loadVehicle(name);
                    payload = "{\"ok\":true}";
                }
            }
        }
        if (payload.empty()) payload = "{\"ok\":true}";
    } else if (route.rfind("/livery", 0) == 0) {
        const std::size_t p = body.find("\"i\":");
        if (p != std::string::npos) {
            const int i = std::atoi(body.c_str() + p + 4);
            std::lock_guard<std::mutex> lock(g.mtx);
            const std::string key =
                g.vehicleName + "/" + std::to_string(i);
            if (!g.bridge.careerOwnsLivery(key)) {
                payload = "{\"ok\":false,\"err\":\"buy first\"}";
            } else {
                g.bridge.setLivery(i);
                payload = "{\"ok\":true}";
            }
        }
        if (payload.empty()) payload = "{\"ok\":true}";
    } else if (route.rfind("/career", 0) == 0) {
        auto grabStr = [&](const char* key) {
            const std::string k = std::string("\"") + key + "\":\"";
            const std::size_t p = body.find(k);
            if (p == std::string::npos) return std::string();
            const std::size_t q = body.find('"', p + k.size());
            if (q == std::string::npos) return std::string();
            return body.substr(p + k.size(), q - p - k.size());
        };
        const std::string op = grabStr("op");
        std::lock_guard<std::mutex> lock(g.mtx);
        bool ok = false;
        const char* errTxt = "bad op";
        if (op == "accept") {
            const std::size_t p = body.find("\"id\":");
            if (p != std::string::npos) {
                const int id = std::atoi(body.c_str() + p + 5);
                ok = g.bridge.careerAcceptOffer(id);
                if (!ok) errTxt = "unknown offer";
            }
        } else if (op == "hire") {
            const std::size_t p = body.find("\"i\":");
            if (p != std::string::npos) {
                const int i = std::atoi(body.c_str() + p + 4);
                ok = g.bridge.careerHire(i);
                if (!ok) errTxt = "already hired";
            }
        } else if (op == "buyVehicle") {
            const std::string name = grabStr("name");
            const double price = g.vehiclePrice(name);
            ok = !name.empty() &&
                 g.bridge.careerBuyVehicle(name, price);
            if (!ok) {
                errTxt = g.bridge.careerOwnsVehicle(name)
                             ? "already owned"
                             : "insufficient funds";
            }
        } else if (op == "buyLivery") {
            const std::size_t p = body.find("\"i\":");
            if (p != std::string::npos) {
                const int i = std::atoi(body.c_str() + p + 4);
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
        const std::size_t p = body.find("\"name\":\"");
        std::string name;
        if (p != std::string::npos) {
            const std::size_t q = body.find('"', p + 8);
            if (q != std::string::npos) name = body.substr(p + 8, q - p - 8);
        }
        {
            std::lock_guard<std::mutex> lock(g.mtx);
            SimLoopBridge& br = g.bridge;
            if (name == "handbrake")
                br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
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
        }
        payload = "{\"ok\":true}";
    } else if (route.rfind("/world", 0) == 0) {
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
    resp += "\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n";
    resp += payload;
    const ssize_t unused = write(fd, resp.data(), resp.size());
    (void)unused;
}

} // namespace

int main() {
    const char* portEnv = std::getenv("AURA_WEB_PORT");
    const int port = portEnv ? std::atoi(portEnv) : 8080;
    g.html3d = readFileOr("tools/web_preview3d.html",
                          "<html><body>tools/web_preview3d.html missing"
                          "</body></html>");
    g.html2d = readFileOr("tools/web_preview.html",
                          "<html><body>tools/web_preview.html missing"
                          "</body></html>");
    g.threeJs = readFileOr("tools/web/three.min.js", "");
    if (g.threeJs.empty())
        std::fprintf(stderr, "WARNING: tools/web/three.min.js missing\n");
    g.load();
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
    ::listen(srv, 32);
    std::printf("aura 3D game server on 0.0.0.0:%d\n", port);
    std::fflush(stdout);
    for (;;) {
        const int fd = ::accept(srv, nullptr, nullptr);
        if (fd < 0) continue;
        char buf[8192];
        const ssize_t n = ::read(fd, buf, sizeof(buf) - 1);
        if (n > 0) {
            buf[n] = '\0';
            handle(fd, buf);
        }
        ::close(fd);
    }
}
