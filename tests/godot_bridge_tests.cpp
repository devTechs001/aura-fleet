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
    for (int i = 0; i < bridge.agentCount(); ++i) {
        // Every agent drove at least a lap and behaved on the way.
        EXPECT_TRUE(bridge.agentDistance(i) > 0.85 * kLoopM);
        EXPECT_TRUE(bridge.agentLaneSwitches(i) >= 4);
        EXPECT_TRUE(bridge.agentRedViolations(i) == 0);
        EXPECT_LT(std::fabs(bridge.agentLateral(i)), 2.5);
        EXPECT_TRUE(bridge.agentSpeed(i) > 5.0);
        double x = 0, y = 0, yaw = 0;
        bridge.agentPose(i, x, y, yaw);
        // Poses live in the planar world near the loop (rough containment).
        EXPECT_TRUE(std::fabs(x) < 1100.0 && std::fabs(y) < 800.0);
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
