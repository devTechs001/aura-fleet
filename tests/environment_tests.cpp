// Phase 7.4 tests: the living environment — deterministic forest placement,
// trees never on the road, trunk collisions stop the truck, rivers flood the
// contact patch, bridges keep the lane dry, off-lane ground is grass.
#include <algorithm>
#include <cmath>
#include <vector>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/sim/vehicle_params.hpp"
#include "aura/world/environment.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/surfaces.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(environment_parses_and_generates_deterministically) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::EnvironmentWorld a, b;
    EXPECT_TRUE(world::loadEnvironment(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, a, err));
    EXPECT_TRUE(world::loadEnvironment(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, b, err));
    // Woodland plus opt-in, collision-backed riparian vegetation.
    EXPECT_TRUE(a.trees.size() > 86);
    // Deterministic: identical world on reload (no RNG).
    EXPECT_TRUE(a.trees.size() == b.trees.size());
    for (std::size_t i = 0; i < a.trees.size(); ++i) {
        EXPECT_NEAR(a.trees[i].x, b.trees[i].x, 1e-12);
        EXPECT_NEAR(a.trees[i].y, b.trees[i].y, 1e-12);
    }
    // Two rivers under the two bridges + two forded rivers (7.9d).
    EXPECT_NEAR(static_cast<double>(a.rivers.size()), 4.0, 1e-9);
    EXPECT_NEAR(a.rivers[0].width, 6.0, 1e-9);
}

AURA_TEST(forest_trees_never_block_the_road) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::EnvironmentWorld env;
    EXPECT_TRUE(world::loadEnvironment(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, env,
        err));
    for (const world::TreeObstacle& t : env.trees) {
        double bestD = 1e30;
        for (int l = 0; l < static_cast<int>(net.laneCount()); ++l) {
            const world::LaneProjection pr = net.projectToLane(l, t.x, t.y);
            bestD = std::min(bestD, pr.distance);
        }
        // minOffset 6 m minus jitter headroom: never inside the roadway.
        EXPECT_TRUE(bestD > 4.0);
    }
}

AURA_TEST(tree_collision_stops_and_pushes_out) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    world::RoadNetwork net;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::EnvironmentWorld env;
    EXPECT_TRUE(world::loadEnvironment(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, env,
        err));
    EXPECT_TRUE(!env.trees.empty());
    // Teleport the player a few meters behind a tree, aimed at it, and floor
    // the throttle until the trunk stops the truck.
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    // Distracted driver: follows lane 0 but steers into any tree within 25 m.
    double hits = 0;
    for (int f = 0; f < 60 * 90; ++f) {
        double x = 0, y = 0, yawNow = 0;
        br.playerPose(x, y, yawNow);
        const world::LaneProjection pj = net.projectToLane(0, x, y);
        const double lookahead = std::clamp(6.0 + 0.9 * br.playerSpeed(),
                                            8.0, 45.0);
        double navS = pj.s;
        const world::LaneSample aim = net.sampleLane(0, navS + lookahead);
        // Steer straight EXCEPT: aim at the nearest tree when within 25 m of
        // one (the driver is distracted by the scenery).
        double steerCmd = 0.0;
        for (const world::TreeObstacle& tr : env.trees) {
            const double dx = tr.x - x, dy = tr.y - y;
            if (dx * dx + dy * dy < 25.0 * 25.0) {
                const double tYaw = std::atan2(dy, dx);
                double a = tYaw - yawNow;
                while (a > M_PI) a -= 2.0 * M_PI;
                while (a < -M_PI) a += 2.0 * M_PI;
                steerCmd = std::clamp(a / 0.5, -1.0, 1.0);
                break;
            }
        }
        if (steerCmd == 0.0 && pj.distance > 0.5) {
            double alpha = aim.heading - yawNow +
                           std::atan(-0.55 * pj.distance /
                                     std::max(lookahead, 1.0));
            while (alpha > M_PI) alpha -= 2.0 * M_PI;
            while (alpha < -M_PI) alpha += 2.0 * M_PI;
            const double L = 5.2; // 19 t rigid: a + b
            steerCmd = std::clamp(
                std::atan2(2.0 * L * std::sin(alpha), lookahead) / 0.75,
                -1.0, 1.0);
        }
        br.setPlayerInputsRaw(f < 60 * 3 ? 0.0 : 1.0, 0.0, steerCmd);
        br.stepFrame(1.0 / 60.0);
        if (br.treeHits() > hits) hits = br.treeHits();
        if (hits >= 1.0 && br.playerSpeed() < 1.0) break;
    }
    EXPECT_TRUE(br.treeHits() >= 1);
    // After the hit the truck is OUTSIDE the trunk disc.
    double fx = 0, fy = 0, fyaw = 0;
    br.playerPose(fx, fy, fyaw);
    const world::TreeObstacle* near =
        world::treeAt(env, fx, fy, world::kPlayerCollisionRadius);
    EXPECT_TRUE(near == nullptr);
}

AURA_TEST(bridge_deck_crosses_the_creek_staying_dry) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    world::RoadNetwork net;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::EnvironmentWorld env;
    EXPECT_TRUE(world::loadEnvironment(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, env,
        err));
    // Geometry consistency: the Creek flow line crosses lane 0 INSIDE the
    // bridge span (the water is under the deck).
    const world::RiverPath& creek = env.rivers[0];
    const double cx = 0.5 * (creek.px[0] + creek.px[1]);
    const double cy = 0.5 * (creek.py[0] + creek.py[1]);
    EXPECT_TRUE(world::riverAt(creek, cx, cy));
    const world::LaneProjection crProj = net.projectToLane(0, cx, cy);
    EXPECT_TRUE(crProj.s > 700.0 && crProj.s < 780.0);
    // Drive lane 0 from spawn across the creek bridge.
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    const sim::VehicleParams p = sim::defaultRigidTruck();
    const double L = p.a + p.b;
    bool sawBridge = false;
    double waterOnDeck = 0.0;
    for (int f = 0; f < 60 * 75; ++f) {
        double x = 0, y = 0, yaw = 0;
        br.playerPose(x, y, yaw);
        const world::LaneProjection pj = net.projectToLane(0, x, y);
        const double lookahead =
            std::clamp(6.0 + 0.9 * br.playerSpeed(), 8.0, 45.0);
        const world::LaneSample aim = net.sampleLane(0, pj.s + lookahead);
        double alpha = aim.heading - yaw +
                       std::atan(-0.55 * pj.lateral /
                                 std::max(lookahead, 1.0));
        while (alpha > M_PI) alpha -= 2.0 * M_PI;
        while (alpha < -M_PI) alpha += 2.0 * M_PI;
        const double steer = std::clamp(
            std::atan2(2.0 * L * std::sin(alpha), lookahead) /
                p.maxSteerAngle,
            -1.0, 1.0);
        br.setPlayerInputsRaw(f < 60 * 3 ? 0.0 : 0.9, 0.0, steer);
        br.stepFrame(1.0 / 60.0);
        if (br.onBridge()) {
            sawBridge = true;
            if (br.waterContact()) waterOnDeck += 1.0 / 60.0;
        }
        // Stop once the Creek crossing is behind us: this simple
        // wrap-aiming controller overshoots the lane-0 seam, and the
        // (intentional) forded rivers now live out there — this test is
        // about the deck, not the seam.
        if (sawBridge && pj.s > 800.0) break;
    }
    EXPECT_TRUE(sawBridge);
    // The deck keeps the truck dry for the whole crossing.
    EXPECT_NEAR(waterOnDeck, 0.0, 1e-9);
    EXPECT_TRUE(br.waterEntries() == 0);
}

AURA_TEST(off_lane_ground_is_grass_with_field_roll) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    // Drive hard right, off the spawn lane, onto the grass — leave within
    // 1.5 s so the 2.5 s depot loading hold never completes (no load, no
    // rain hazard: pure dry grass).
    for (int f = 0; f < 60 * 20; ++f) {
        br.setPlayerInputsRaw(f < 60 * 1.5 ? 0.0 : 0.7, 0.0,
                           f < 60 * 1.5 ? 0.0 : -1.0);
        br.stepFrame(1.0 / 60.0);
    }
    EXPECT_TRUE(br.surfaceType() == static_cast<int>(world::SurfaceType::Grass));
    // Grass spec: mu 0.55, Crr 0.12 -> roll scale 12x asphalt.
    EXPECT_NEAR(br.surfaceMu(), 0.55, 1e-9);
    // Expose roll scale via the spec check on the table (bridge applies it).
    EXPECT_NEAR(world::surfaceSpec(world::SurfaceType::Grass).rollResist /
                    world::kAsphaltRollRef,
                12.0, 1e-9);
}

AURA_TEST(river_queries_and_tree_probes_pure_functions) {
    world::RiverPath r;
    r.width = 8.0;
    r.px = {0.0, 100.0};
    r.py = {0.0, 0.0};
    EXPECT_TRUE(world::riverAt(r, 50.0, 0.0));
    EXPECT_TRUE(world::riverAt(r, 50.0, 3.5));
    EXPECT_TRUE(!world::riverAt(r, 50.0, 6.0));
    EXPECT_NEAR(world::riverDistance(r, 50.0, 6.0), 6.0, 1e-9);
    world::EnvironmentWorld env;
    env.trees.push_back({10.0, 0.0, 0.45, 0});
    EXPECT_TRUE(world::treeAt(env, 10.0, 0.0, 1.9) != nullptr);
    EXPECT_TRUE(world::treeAt(env, 13.0, 0.0, 1.9) == nullptr); // 3 m away
}

AURA_TEST(weather_exposure_is_bounded_and_dries_gradually) {
    world::Weather a, b;
    a.rain01 = b.rain01 = 0.8;
    world::stepWeatherExposure(a, 18.0);
    for (int i = 0; i < 180; ++i) world::stepWeatherExposure(b, 0.1);
    EXPECT_NEAR(a.surfaceWetness01, b.surfaceWetness01, 1e-9);
    EXPECT_TRUE(a.surfaceWetness01 > 0.4 && a.surfaceWetness01 < 0.8);
    a.rain01 = 0;
    const double wet = a.surfaceWetness01;
    world::stepWeatherExposure(a, 10);
    EXPECT_TRUE(a.surfaceWetness01 < wet && a.surfaceWetness01 > wet * 0.9);
    world::stepWeatherExposure(a, -1);
    EXPECT_TRUE(a.surfaceWetness01 >= 0 && a.surfaceWetness01 <= 1);
    EXPECT_TRUE(std::string(world::cloudRegime(0)) == "cumulus");
    EXPECT_TRUE(std::string(world::cloudRegime(0.4)) == "stratocumulus");
    EXPECT_TRUE(std::string(world::cloudRegime(0.9)) == "nimbostratus");
}

AURA_TEST(riparian_trees_are_deterministic_collidable_and_clear_of_roads) {
    const auto path = rt::paths::resolveData("worlds/four_biome_loop.json");
    world::RoadNetwork net; world::EnvironmentWorld env; std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(path, net, err));
    EXPECT_TRUE(world::loadEnvironment(path, net, env, err));
    EXPECT_TRUE(env.trees.size() > 86);
    for (std::size_t i=86; i<env.trees.size(); ++i) {
        const auto& t=env.trees[i];
        EXPECT_TRUE(world::treeAt(env,t.x,t.y,0.1)!=nullptr);
        EXPECT_TRUE(world::buildingAt(env,t.x,t.y,2.0)==nullptr);
        for (const auto& r : env.rivers) EXPECT_FALSE(world::riverAt(r,t.x,t.y));
        for (std::size_t li=0;li<net.lanes.size();++li)
            EXPECT_TRUE(net.projectToLane(static_cast<int>(li),t.x,t.y).distance >= net.lanes[li].width*0.5+10.0);
    }
}
