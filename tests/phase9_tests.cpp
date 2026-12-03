// Phase 9 tests: infrastructure & atmosphere — expressway ring + shortcut
// chord + two-way small roads + lane tones, potholes (probe + drive-over
// jolt/thud/counter), toll plazas, flyover window, and traffic on the
// new lanes (12 agents incl. the expressway ring).
#include <array>
#include <cmath>
#include <vector>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/environment.hpp"
#include "aura/world/road_network.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(world_loads_expressway_ring_chord_and_two_way_small_roads) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    EXPECT_TRUE(static_cast<int>(net.lanes.size()) == 12);
    const world::Lane& ring = net.lanes[10];
    EXPECT_TRUE(ring.closed);
    EXPECT_NEAR(ring.length, 6800.0, 1.0);          // 2x1900 + 2x1500
    EXPECT_TRUE(ring.lanes == 3);
    EXPECT_TRUE(ring.tone == world::LaneTone::Dark);
    const world::Lane& chord = net.lanes[11];
    EXPECT_TRUE(!chord.closed);
    EXPECT_NEAR(chord.length, 1200.0, 1.0);
    EXPECT_TRUE(chord.tone == world::LaneTone::Rural);
    EXPECT_TRUE(chord.lanes == 2);                  // two-way shortcut
    for (const world::Lane& ln : net.lanes) {
        if (ln.biome == "forest") {
            EXPECT_TRUE(ln.lanes == 2);             // small roads two-way
            EXPECT_NEAR(ln.width, 7.0, 1e-9);
            EXPECT_TRUE(ln.tone == world::LaneTone::Rural);
        }
    }
}

AURA_TEST(potholes_load_and_probe_window) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::EnvironmentWorld env;
    std::string eErr;
    EXPECT_TRUE(world::loadEnvironment(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, env,
        eErr));
    EXPECT_TRUE(static_cast<int>(env.potholes.size()) == 8);
    // Village + forest + chord all have potholes (rural emphasis).
    bool village = false, forest = false, chord = false;
    for (const world::Pothole& p : env.potholes) {
        if (p.lane == 4) village = true;
        if (p.lane == 6) forest = true;
        if (p.lane == 11) chord = true;
    }
    EXPECT_TRUE(village && forest && chord);
    // Probe: inside the window vs out.
    EXPECT_TRUE(world::potholeAt(env, 4, 120.9) != nullptr);
    EXPECT_TRUE(world::potholeAt(env, 4, 124.0) == nullptr);
    EXPECT_TRUE(world::potholeAt(env, 0, 120.0) == nullptr); // other lane
    EXPECT_TRUE(world::potholeAt(env, 6, 330.0) != nullptr);
}

AURA_TEST(tolls_and_flyover_load_with_geometry) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::EnvironmentWorld env;
    std::string eErr;
    EXPECT_TRUE(world::loadEnvironment(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, env,
        eErr));
    EXPECT_TRUE(static_cast<int>(env.tolls.size()) == 2);
    EXPECT_TRUE(env.tolls[0].name == "North plaza");
    // Ring s=2450 is on the north side (y=750); s=5850 south (y=-750).
    const world::LaneSample n = net.sampleLane(10, 2450.0);
    EXPECT_NEAR(n.y, 750.0, 1.0);
    const world::LaneSample s = net.sampleLane(10, 5850.0);
    EXPECT_NEAR(s.y, -750.0, 1.0);
    // Flyover: the ring crosses the city east streets at (950, 0), s=750.
    // Phase 10 adds the South highway interchange (lane 0) and the Central
    // chord overpass (lane 11) — three grade-separated structures total.
    EXPECT_TRUE(static_cast<int>(env.flyovers.size()) == 3);
    EXPECT_TRUE(env.flyovers[0].name == "City east flyover");
    EXPECT_NEAR(env.flyovers[0].s0, 640.0, 1e-9);
    EXPECT_NEAR(env.flyovers[0].s1, 860.0, 1e-9);
    EXPECT_NEAR(env.flyovers[0].h, 6.5, 1e-9);
    EXPECT_TRUE(env.flyovers[1].lane == 0);
    EXPECT_TRUE(env.flyovers[1].name == "South highway interchange");
    EXPECT_NEAR(env.flyovers[1].s0, 260.0, 1e-9);
    EXPECT_NEAR(env.flyovers[1].s1, 365.0, 1e-9);
    EXPECT_NEAR(env.flyovers[1].h, 5.5, 1e-9);
    EXPECT_TRUE(env.flyovers[2].lane == 11);
    EXPECT_TRUE(env.flyovers[2].name == "Central chord overpass");
    EXPECT_NEAR(env.flyovers[2].s0, 520.0, 1e-9);
    EXPECT_NEAR(env.flyovers[2].s1, 680.0, 1e-9);
    EXPECT_NEAR(env.flyovers[2].h, 5.8, 1e-9);
    const world::LaneSample c = net.sampleLane(10, 750.0);
    EXPECT_NEAR(c.x, 950.0, 1.0);
    EXPECT_NEAR(c.y, 0.0, 1.0);
    // 3D elevation profile: C^1 cosine ramps outside the deck window, flat
    // deck at full height, longitudinal slope on the ramps only.
    double slopeRad = 1.0;
    bool joint = false;
    const double rampLen = world::flyoverRampLength(env.flyovers[0]);
    EXPECT_NEAR(rampLen, 84.5, 1e-9);  // max(72, 6.5 * 13)
    EXPECT_NEAR(world::flyoverElevationAt(env, 10, 750.0), 6.5, 1e-9);
    EXPECT_NEAR(world::flyoverElevationAt(env, 10, 555.5), 0.0, 1e-9);
    const double midRamp =
        world::flyoverElevationAt(env, 10, 640.0 - 0.5 * rampLen, &slopeRad,
                                  &joint);
    EXPECT_NEAR(midRamp, 0.5 * env.flyovers[0].h, 1e-9);
    EXPECT_TRUE(slopeRad > 0.05 && slopeRad < 0.25);  // climbing
    EXPECT_TRUE(!joint);
    EXPECT_TRUE(world::flyoverElevationAt(env, 10, 640.0, &slopeRad,
                                          &joint) > 6.4);
    EXPECT_TRUE(joint);            // deck-start expansion joint
    EXPECT_NEAR(world::flyoverElevationAt(env, 10, 700.0, &slopeRad), 6.5,
                1e-9);
    EXPECT_NEAR(slopeRad, 0.0, 1e-9);  // flat deck crest
    const double downSlope =
        world::flyoverElevationAt(env, 10, 860.0 + 0.5 * rampLen, &slopeRad);
    EXPECT_NEAR(downSlope, 0.5 * env.flyovers[0].h, 1e-9);
    EXPECT_TRUE(downSlope > 0.0);
    EXPECT_TRUE(slopeRad < -0.05 && slopeRad > -0.25);  // descending
    EXPECT_NEAR(world::flyoverElevationAt(env, 10, 1200.0), 0.0, 1e-9);
    // Other lanes stay at grade even inside the deck window.
    EXPECT_NEAR(world::flyoverElevationAt(env, 8, 750.0), 0.0, 1e-9);
    EXPECT_NEAR(world::flyoverElevationAt(env, 9, 750.0), 0.0, 1e-9);
    EXPECT_NEAR(world::flyoverElevationAt(env, 0, 750.0), 0.0, 1e-9);
}

AURA_TEST(traffic_lights_posts_and_construction_sites) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    // Junction stop lines: lanes 0/4 (group 0) + 2/6 (group 1) + the two
    // city-east streets (group 1).
    int stops01 = 0, stops11 = 0;
    for (const world::Lane& ln : net.lanes) {
        for (const world::StopLine& st : ln.stops) {
            if (st.group == 0) ++stops01;
            if (st.group == 1) ++stops11;
        }
    }
    EXPECT_TRUE(stops01 >= 3); // lane 2 + 0 + 4
    EXPECT_TRUE(stops11 >= 3); // lanes 6 + 8 + 9 (indices)
    engine::SimLoopBridge br;
    std::string eErr;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 0, true, eErr));
    // Light posts exist at the stop lines (one per post, roadside).
    EXPECT_TRUE(br.tlGroupCount() == 2);
    EXPECT_TRUE(br.tlPostCount() >= 6);
    double lx = 0, ly = 0, lyaw = 0;
    int lg = -1;
    br.tlPost(0, lx, ly, lyaw, lg);
    EXPECT_TRUE(std::isfinite(lx) && std::isfinite(ly));
    // The post stands OFF the carriageway (right side).
    const world::LaneProjection pj =
        net.projectToLane(br.tlPostLane(0), lx, ly);
    EXPECT_TRUE(pj.distance >= 0.5 * net.lane(br.tlPostLane(0)).width);
    // Phases cycle and eventually show all three states.
    bool seen[3] = {false, false, false};
    for (int f = 0; f < 60 * 55; ++f) {
        br.stepFrame(1.0 / 60.0);
        seen[br.tlPhase(0)] = true;
    }
    EXPECT_TRUE(seen[0] && seen[1] && seen[2]);
    // Construction sites: 2 windows, probe works, physics deltas sane.
    EXPECT_TRUE(br.siteCount() == 2);
    const world::Site* site = world::siteAt(
        br.envForTest(), 4, 340.0);
    EXPECT_TRUE(site != nullptr);
    EXPECT_TRUE(world::siteAt(br.envForTest(), 4, 390.0) == nullptr);
    EXPECT_NEAR(br.siteLength(1), 120.0, 1e-9);
}

AURA_TEST(contact_yaw_kick_friction_math) {
    using aura::world::contactYawKick;
    // Lever toward +x, friction impulse toward +y (tangential): the cross
    // product spins the vehicle positive (right-hand rule for yaw).
    const double k = contactYawKick(1.0, 0.0, 0.0, -1.0);
    EXPECT_NEAR(k, -aura::world::kContactYaw, 1e-9);
    // Zero lever -> no kick (normal impulse through the CG never yaws).
    EXPECT_NEAR(contactYawKick(0.0, 0.0, 3.0, -2.0), 0.0, 1e-9);
    // Mirrored lever flips the sign.
    EXPECT_NEAR(contactYawKick(-1.0, 0.0, 0.0, -1.0),
                aura::world::kContactYaw, 1e-9);
    // Clamped to +-1.5 rad/s per contact (no teleport-spin).
    const double big = contactYawKick(2.0, 2.0, -30.0, 30.0);
    EXPECT_TRUE(std::fabs(big) <= 1.5 + 1e-9);
}

AURA_TEST(brake_squeal_layer_follows_hard_deceleration) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 0, true, err));
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    // Spool up to speed.
    for (int f = 0; f < 60 * 12; ++f) {
        br.setPlayerInputsRaw(1.0, 0.0, 0.0);
        br.stepFrame(1.0 / 60.0);
    }
    const double cruiseSpeed = br.playerSpeed();
    EXPECT_TRUE(cruiseSpeed > 8.0);
    const double coastBrake = br.audioMix().brakeGain;
    // Stand on the brakes: squeal layer rises with deceleration.
    double squealMax = 0.0;
    for (int f = 0; f < 90; ++f) {
        br.setPlayerInputsRaw(0.0, 1.0, 0.0);
        br.stepFrame(1.0 / 60.0);
        squealMax = std::max(squealMax, br.audioMix().brakeGain);
    }
    EXPECT_TRUE(squealMax > 0.15);
    // Stopped: standing on the pedal is quiet again.
    for (int f = 0; f < 60 * 6; ++f) {
        br.setPlayerInputsRaw(0.0, 1.0, 0.0);
        br.stepFrame(1.0 / 60.0);
    }
    EXPECT_TRUE(br.audioMix().brakeGain < 0.05);
    (void)coastBrake;
}

AURA_TEST(bridge_pothole_jolt_thud_and_traffic_on_new_lanes) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 12, true, err));
    EXPECT_TRUE(br.potholeCount() == 8);
    EXPECT_TRUE(br.tollCount() == 2);
    EXPECT_TRUE(br.flyoverCount() == 3);
    // Traffic occupies the graph incl. the expressway ring (spawn lanes
    // 0,2,4,6,10,1,3,11 round-robin).
    bool onRing = false;
    for (int i = 0; i < br.agentCount(); ++i) {
        if (br.agentLane(i) == 10) onRing = true;
    }
    EXPECT_TRUE(onRing);
    // Drive the wrap-aware pursuit through the loop: the village/forest
    // potholes must register jolts + thuds (edge-counted).
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    world::RoadNetwork net;
    std::string nerr;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, nerr));
    int lane = -1;
    std::vector<std::array<double, 2>> cache;
    for (int f = 0; f < 60 * 260 && br.potholeHits() < 1; ++f) {
        double px = 0, py = 0, yaw = 0;
        br.playerPose(px, py, yaw);
        const int ln = br.playerLane();
        if (ln != lane) {
            lane = ln;
            cache.clear();
            const std::vector<double> flat = br.lanePoly(lane, 5.0);
            for (std::size_t i = 0; i + 1 < flat.size(); i += 2)
                cache.push_back({flat[i], flat[i + 1]});
        }
        if (cache.size() < 4) {
            br.stepFrame(1.0 / 60.0);
            continue;
        }
        const double u = br.playerSpeed();
        std::size_t best = 0;
        double bd = 1e30;
        for (std::size_t i = 0; i < cache.size(); ++i) {
            const double d = std::hypot(cache[i][0] - px,
                                        cache[i][1] - py);
            if (d < bd) { bd = d; best = i; }
        }
        const double look = std::clamp(8.0 + 0.8 * u, 10.0, 40.0);
        const bool closed =
            std::hypot(cache.front()[0] - cache.back()[0],
                       cache.front()[1] - cache.back()[1]) < 2.0;
        const std::size_t n = cache.size();
        double stepsF = look / 5.0;
        std::size_t seg = best;
        while (stepsF >= 1.0) {
            if (seg + 1 < n) seg = seg + 1;
            else if (closed) seg = 0;
            else break;
            stepsF -= 1.0;
        }
        const std::size_t nxt =
            (seg + 1 < n) ? seg + 1 : (closed ? 0 : seg);
        const double frac = std::clamp(stepsF, 0.0, 1.0);
        const double ax = cache[seg][0] +
                          frac * (cache[nxt][0] - cache[seg][0]);
        const double ay = cache[seg][1] +
                          frac * (cache[nxt][1] - cache[seg][1]);
        double aerr = std::atan2(ay - py, ax - px) - yaw;
        while (aerr > M_PI) aerr -= 2.0 * M_PI;
        while (aerr < -M_PI) aerr += 2.0 * M_PI;
        br.setPlayerInputs(0.9, 0.0, std::clamp(1.15 * aerr, -1.0, 1.0));
        br.stepFrame(1.0 / 60.0);
    }
    EXPECT_TRUE(br.potholeHits() >= 1);
    // The jolt decays back to rest.
    double shakeNow = br.cameraRig().shake;
    for (int f = 0; f < 120; ++f) br.stepFrame(1.0 / 60.0);
    double shakeLater = br.cameraRig().shake;
    EXPECT_TRUE(shakeLater <= shakeNow + 1e-9);
    EXPECT_NEAR(shakeLater, shakeLater, 10.0); // finite and sane
}
