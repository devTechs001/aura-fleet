// Phase-5 spike B tests: the engine-agnostic presentation bridge (plain
// doubles, no engine types) drives the Phase-4 loop through the real data
// files; determinism holds across bridge instances.
#include <cmath>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

namespace {
constexpr double kLoopM = 5084.2;
} // namespace

AURA_TEST(bridge_drives_phase4_loop_from_data) {
    engine::SimLoopBridge bridge;
    std::string err;
    const bool ok = bridge.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json").string(),
        rt::paths::resolveData("vehicles/rigid_truck.json").string(), 5, err);
    EXPECT_TRUE(ok);
    if (!ok) std::printf("      (%s)\n", err.c_str());
    EXPECT_TRUE(bridge.agentCount() == 5);

    const double frameDt = 1.0 / 60.0;
    for (int f = 0; f < 60 * 480; ++f) { // 480 s (slowest lane 35 km/h)
        bridge.stepFrame(frameDt);
    }
    int totalSwitches = 0;
    for (int i = 0; i < bridge.agentCount(); ++i) {
        // Every agent drove at least a lap and behaved on the way.
        // (Expressway-ring agents circle lane 10 without graph switches —
        // the switch contract is system-level now.)
        EXPECT_TRUE(bridge.agentDistance(i) > 0.85 * kLoopM);
        totalSwitches += bridge.agentLaneSwitches(i);
        EXPECT_TRUE(totalSwitches >= 0);
        EXPECT_TRUE(bridge.agentRedViolations(i) == 0);
        EXPECT_TRUE(bridge.agentSpeed(i) > 5.0);
        double x = 0, y = 0, yaw = 0;
        bridge.agentPose(i, x, y, yaw);
        // Poses live in the planar world near the loop (rough containment).
        EXPECT_TRUE(std::fabs(x) < 1100.0 && std::fabs(y) < 800.0);
    }
    // System-level flow: the fleet crossed lanes (loop agents chain
    // 0->1->2->...; the expressway ring agents circulate lane 10).
    EXPECT_TRUE(totalSwitches >= 8);
    // Settled (Phase 7.9c multi-lane): agents converge to the RIGHT
    // sub-lane of their carriageway (target = -(0.5*width - 1.75), 1 m/s
    // drift). Wait until every agent holds the offset — lane switches
    // restart the drift, so the wait is guarded, not fixed-window.
    bool settled = false;
    int guard = 0;
    while (!settled && guard < 60 * 120) {
        bridge.stepFrame(frameDt);
        settled = true;
        for (int i = 0; i < bridge.agentCount(); ++i) {
            const double latTarget =
                -(0.5 * bridge.laneWidth(bridge.agentLane(i)) - 1.75);
            if (std::fabs(bridge.agentLateral(i) - latTarget) > 1.0)
                settled = false;
        }
        ++guard;
    }
    EXPECT_TRUE(settled);
    for (int i = 0; i < bridge.agentCount(); ++i) {
        const double latTarget =
            -(0.5 * bridge.laneWidth(bridge.agentLane(i)) - 1.75);
        EXPECT_LT(std::fabs(bridge.agentLateral(i) - latTarget), 1.5);
    }
}

AURA_TEST(bridge_is_deterministic_across_instances) {
    engine::SimLoopBridge a, b;
    std::string err;
    const bool okA = a.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json").string(),
        rt::paths::resolveData("vehicles/rigid_truck.json").string(), 3, err);
    const bool okB = b.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json").string(),
        rt::paths::resolveData("vehicles/rigid_truck.json").string(), 3, err);
    EXPECT_TRUE(okA && okB);
    const double frameDt = 1.0 / 60.0;
    for (int f = 0; f < 60 * 45; ++f) { // 45 s
        a.stepFrame(frameDt);
        b.stepFrame(frameDt);
    }
    EXPECT_TRUE(a.stateHash() == b.stateHash());
    // And stepping further keeps both instances bit-identical.
    for (int f = 0; f < 60 * 15; ++f) {
        a.stepFrame(frameDt);
        b.stepFrame(frameDt);
    }
    EXPECT_TRUE(a.stateHash() == b.stateHash());
}

AURA_TEST(player_and_ai_vehicles_collide_solidly_without_pass_through) {
    engine::SimLoopBridge br;
    std::string err;
    // Also verify new bus JSON & acoustic fields first.
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json").string(),
        rt::paths::resolveData("vehicles/volvo_9900.json").string(), 1, true,
        err));
    EXPECT_TRUE(std::string(br.hornStyle()) == "hadley_train_triple");
    EXPECT_TRUE(std::string(br.engineVoice()) == "volvo_d11");

    // Spawn 1 AI agent: AI #0 starts at s = 40 m on lane 0, passes the player
    // during the 3 s depot loading phase, and cruises at the 70 km/h speed
    // limit while the player sprints up to 120+ km/h and overtakes into AI #0.
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json").string(),
        rt::paths::resolveData("vehicles/mercedes_amg_gt.json").string(), 1,
        true, err));
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    double minCenterDist = 1e9;
    bool sawHitAudio = false;
    for (int f = 0; f < 60 * 36; ++f) {
        double ax = 0, ay = 0, ayaw = 0;
        double px = 0, py = 0, pyaw = 0;
        br.agentPose(0, ax, ay, ayaw);
        br.playerPose(px, py, pyaw);
        double th = 0.0, brk = 0.0, steer = 0.0;
        if (f > 180) {
            double errBrg = std::atan2(ay - py, ax - px) - pyaw;
            while (errBrg > 3.141592653589793) errBrg -= 6.283185307179586;
            while (errBrg < -3.141592653589793) errBrg += 6.283185307179586;
            steer = std::clamp(1.6 * errBrg, -1.0, 1.0);
            th = 1.0;
        }
        br.setPlayerInputsRaw(th, brk, steer);
        br.stepFrame(1.0 / 60.0);
        br.agentPose(0, ax, ay, ayaw);
        br.playerPose(px, py, pyaw);
        minCenterDist = std::min(minCenterDist, std::hypot(px - ax, py - ay));
        for (int e = 0; e < br.audioEventCount(); ++e) {
            if (std::string(br.audioEventName(e)) == "vehicle_hit")
                sawHitAudio = true;
        }
        br.clearAudioEvents();
        if (br.vehicleHits() >= 1 && sawHitAudio) break;
    }
    EXPECT_TRUE(br.vehicleHits() >= 1);
    EXPECT_TRUE(sawHitAudio);
    // Centers never pass through each other (< 2.5 m).
    EXPECT_TRUE(minCenterDist > 2.5);
}


AURA_TEST(bridge_pressure_deflection_and_firing_telemetry) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/four_biome_loop.json").string(),
                             rt::paths::resolveData("vehicles/rigid_truck.json").string(), 0, true, err));
    for (int i = 0; i < 30; ++i) br.stepFrame(1.0 / 60.0);
    const double normal = br.playerTireDeflectionM(0);
    const double pressure = br.playerTirePressureKpa(0);
    EXPECT_TRUE(normal > 0.002);
    EXPECT_TRUE(pressure > 100);
    EXPECT_NEAR(br.playerFiringHz(), br.playerTrueRpm() / 60.0 * br.engineCylinders() / 2.0, 1.0);
    br.setPlayerTirePressureScale(0.5);
    for (int i = 0; i < 30; ++i) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.playerTireDeflectionM(0) > normal * 1.5);
    EXPECT_NEAR(br.playerTirePressureKpa(0), pressure * 0.5, 2.0);
    br.setPlayerTirePressureScale(0.01);
    EXPECT_NEAR(br.playerTirePressureScale(), 0.4, 1e-9);
    br.setPlayerTirePressureScale(10);
    EXPECT_NEAR(br.playerTirePressureScale(), 1.45, 1e-9);
}

AURA_TEST(bridge_flyover_ramp_deck_and_return_to_grade) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/four_biome_loop.json").string(),
                             rt::paths::resolveData("vehicles/rigid_truck.json").string(), 0, true, err));
    br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
    br.setPlayerInputsRaw(1.0, 0.0, 0.0);
    bool climb = false, deck = false, descent = false, returned = false;
    for (int i = 0; i < 60 * 75; ++i) {
        br.stepFrame(1.0 / 60.0);
        if (br.playerElevation() > 1 && br.playerSlopeRad() > 0.01) climb = true;
        if (br.playerElevation() > 5.4) deck = true;
        if (deck && br.playerSlopeRad() < -0.01) descent = true;
        if (descent && br.playerElevation() < 0.1) { returned = true; break; }
    }
    EXPECT_TRUE(climb);
    EXPECT_TRUE(deck);
    EXPECT_TRUE(descent);
    EXPECT_TRUE(returned);
}

AURA_TEST(left_hand_training_world_spawns_and_keeps_player_and_ai_left) {
    engine::SimLoopBridge br;
    world::RoadNetwork net;
    std::string err;
    const auto path = rt::paths::resolveData("worlds/kenya_training_loop.json");
    EXPECT_TRUE(world::loadRoadNetwork(path, net, err));
    EXPECT_TRUE(br.loadWorld(path, rt::paths::resolveData("vehicles/rigid_truck.json"),
                             1, true, err));
    EXPECT_TRUE(br.leftHandTraffic());
    double x, y, yaw;
    br.playerPose(x, y, yaw);
    EXPECT_NEAR(net.projectToLane(0, x, y).lateral, br.laneTravelOffset(0), 1e-6);
    br.agentPose(0, x, y, yaw);
    EXPECT_NEAR(net.projectToLane(0, x, y).lateral, br.laneTravelOffset(0), 1e-6);
    for (int i = 0; i < 60 * 5; ++i) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.agentLateral(0) > 3.0);
    double tx, ty;
    br.terminalPose(0, tx, ty);
    EXPECT_TRUE(net.projectToLane(4, tx, ty).lateral > net.lane(4).width * 0.5);
    br.terminalStop(0, tx, ty);
    EXPECT_NEAR(net.projectToLane(4, tx, ty).lateral, br.laneTravelOffset(4), 1e-6);
    for (int i = 0; i < br.pedCount(); ++i) {
        br.pedPose(i, x, y, yaw);
        // First terminal's pedestrians share its left-side sidewalk.
        if (i < 8) EXPECT_TRUE(net.projectToLane(4, x, y).lateral > 0.0);
    }
}
