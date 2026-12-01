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
