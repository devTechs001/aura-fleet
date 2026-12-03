// Phase 7.9b tests: buildings — deterministic city clusters at service
// zones + roadside strategic structures, hard clearance rules (road
// corridor, water, overlaps), circle-vs-AABB collision via the bridge.
#include <cmath>
#include <filesystem>
#include <fstream>
#include <nlohmann/json.hpp>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/environment.hpp"
#include "aura/world/job_system.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

namespace {

world::EnvironmentWorld loadWithBuildings(const char* worldRel) {
    world::RoadNetwork net;
    std::string err;
    (void)world::loadRoadNetwork(rt::paths::resolveData(worldRel), net, err);
    std::vector<world::Zone> zones;
    std::string zerr;
    (void)world::JobSystem::loadZones(
        rt::paths::resolveData(worldRel), zones, zerr);
    world::EnvironmentWorld env;
    (void)world::loadEnvironment(
        rt::paths::resolveData(worldRel), net, env, err);
    return env;
}

} // namespace

AURA_TEST(buildings_generate_deterministically_near_zones_and_roads) {
    const world::EnvironmentWorld a = loadWithBuildings(
        "worlds/four_biome_loop.json");
    const world::EnvironmentWorld b = loadWithBuildings(
        "worlds/four_biome_loop.json");
    // Deterministic: identical placement across loads.
    EXPECT_TRUE(a.buildings.size() == b.buildings.size());
    EXPECT_TRUE(a.buildings.size() > 28); // zones + roadside (edge-clear)
    double sum = 0.0;
    for (const world::Building& bl : a.buildings)
        sum += bl.x + bl.y + bl.w + bl.h;
    double sum2 = 0.0;
    for (const world::Building& bl : b.buildings)
        sum2 += bl.x + bl.y + bl.w + bl.h;
    EXPECT_NEAR(sum, sum2, 1e-9);
}

AURA_TEST(buildings_clear_the_road_corridor_water_and_each_other) {
    world::RoadNetwork net;
    std::string err;
    (void)world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err);
    const world::EnvironmentWorld env = loadWithBuildings(
        "worlds/four_biome_loop.json");
    for (const world::Building& bl : env.buildings) {
        // Road corridor: nearest lane keeps 10 m.
        for (std::size_t li = 0; li < net.lanes.size(); ++li) {
            const world::LaneProjection p =
                net.projectToLane(static_cast<int>(li), bl.x, bl.y);
            if (p.distance >= 0.0)
                EXPECT_TRUE(p.distance >= 14.99);
        }
        // Not in water.
        for (const world::RiverPath& rv : env.rivers) {
            const double d = world::riverDistance(rv, bl.x, bl.y);
            if (d >= 0.0)
                EXPECT_TRUE(d >= 0.5 * rv.width);
        }
        // Valid footprints.
        EXPECT_TRUE(bl.w > 3.0 && bl.h > 3.0);
        EXPECT_TRUE(bl.floors >= 1 && bl.floors <= 12);
    }
    // Pairwise: no overlapping collision discs.
    for (std::size_t i = 0; i < env.buildings.size(); ++i) {
        for (std::size_t j = i + 1; j < env.buildings.size(); ++j) {
            const world::Building& a = env.buildings[i];
            const world::Building& b = env.buildings[j];
            const double dx = a.x - b.x, dy = a.y - b.y;
            const double rr = 0.5 * std::sqrt(a.w * a.w + a.h * a.h) +
                              0.5 * std::sqrt(b.w * b.w + b.h * b.h);
            EXPECT_TRUE(dx * dx + dy * dy >= rr * rr * 0.98);
        }
    }
}

AURA_TEST(building_probe_circle_vs_aabb) {
    world::EnvironmentWorld env;
    world::Building b;
    b.x = 100.0;
    b.y = 0.0;
    b.w = 20.0; // x: 90..110
    b.h = 10.0; // y: -5..+5
    env.buildings.push_back(b);
    // Centre inside.
    EXPECT_TRUE(world::buildingAt(env, 100.0, 0.0, 1.9) != nullptr);
    // Just outside the grown AABB: clear.
    EXPECT_TRUE(world::buildingAt(env, 100.0, 8.5, 1.9) == nullptr);
    // Within the vehicle radius of the wall (5 + 1.9): hit.
    EXPECT_TRUE(world::buildingAt(env, 100.0, 6.5, 1.9) != nullptr);
    // Corner approach: (111, 6.2) is 1.56 m from the corner (110, 5).
    EXPECT_TRUE(world::buildingAt(env, 111.0, 6.2, 1.9) != nullptr);
    EXPECT_TRUE(world::buildingAt(env, 113.5, 6.5, 1.9) == nullptr);
    // Empty world: clear.
    EXPECT_TRUE(world::buildingAt(world::EnvironmentWorld{}, 100.0, 0.0, 5.0)
                == nullptr);
}

AURA_TEST(bridge_blocks_the_truck_with_a_building) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 2, true, err));
    EXPECT_TRUE(br.buildingCount() > 0);
    EXPECT_TRUE(br.buildingKind(0) >= 0);
    EXPECT_TRUE(br.buildingFloors(0) >= 1);
    double bx = 0.0, by = 0.0, bw = 0.0, bh = 0.0;
    br.buildingPose(0, bx, by);
    br.buildingDims(0, bw, bh);
    EXPECT_TRUE(bw > 3.0 && bh > 3.0);
    // Spot-check kinds present: city (0), warehouse (1) and shed (2)
    // at minimum from the depot cluster + roadside pass.
    bool kinds[5] = {false, false, false, false, false};
    for (int i = 0; i < br.buildingCount(); ++i) {
        const int k = br.buildingKind(i);
        if (k >= 0 && k < 5) kinds[k] = true;
    }
    EXPECT_TRUE(kinds[0] && kinds[1] && kinds[2]);
}

AURA_TEST(buildings_generated_after_rivers_and_clear_full_footprints) {
    const auto path = rt::paths::resolveData("worlds/four_biome_loop.json");
    world::RoadNetwork net;
    world::EnvironmentWorld env;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(path, net, err));
    EXPECT_TRUE(world::loadEnvironment(path, net, env, err));
    EXPECT_TRUE(!env.buildings.empty() && !env.rivers.empty());
    for (const auto& b : env.buildings) {
        const double radius = 0.5 * std::hypot(b.w, b.h);
        for (const auto& river : env.rivers) {
            const double d = world::riverDistance(river, b.x, b.y);
            if (d >= 0) EXPECT_TRUE(d + 1e-8 >= river.width * 0.5 + radius);
        }
        for (std::size_t li = 0; li < net.lanes.size(); ++li) {
            const auto p = net.projectToLane(static_cast<int>(li), b.x, b.y);
            if (p.distance >= 0) EXPECT_TRUE(p.distance + 1e-8 >=
                std::max(15.0, net.lanes[li].width * 0.5 + 9.0) + radius);
        }
    }
    for (const auto& t : env.tolls) {
        const auto& lane = net.lanes[static_cast<std::size_t>(t.lane)];
        for (double s = std::max(0.0, t.s - 25); s <= std::min(lane.length, t.s + 25); s += 2) {
            const auto p = net.sampleLane(t.lane, s);
            EXPECT_TRUE(world::buildingAt(env, p.x, p.y, lane.width * 0.5) == nullptr);
        }
    }
}

AURA_TEST(bridge_exposes_environment_widths) {
    engine::SimLoopBridge br;
    world::RoadNetwork net;
    world::EnvironmentWorld env;
    std::string err;
    const auto path = rt::paths::resolveData("worlds/four_biome_loop.json");
    EXPECT_TRUE(br.loadWorld(path, rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    EXPECT_TRUE(world::loadRoadNetwork(path, net, err));
    EXPECT_TRUE(world::loadEnvironment(path, net, env, err));
    EXPECT_TRUE(br.riverCount() == static_cast<int>(env.rivers.size()));
    EXPECT_TRUE(br.tollCount() == static_cast<int>(env.tolls.size()));
    for (int i = 0; i < br.riverCount(); ++i)
        EXPECT_NEAR(br.riverWidth(i), env.rivers[static_cast<std::size_t>(i)].width, 1e-9);
    for (int i = 0; i < br.tollCount(); ++i)
        EXPECT_NEAR(br.tollRoadWidth(i), net.lanes[static_cast<std::size_t>(env.tolls[static_cast<std::size_t>(i)].lane)].width, 1e-9);
    EXPECT_NEAR(br.riverWidth(-1), 0.0, 1e-9);
    EXPECT_NEAR(br.tollRoadWidth(-1), 0.0, 1e-9);
}

// Regression: place an authored river across a previously generated building.
// Loading must reject that candidate, not generate before reading the river.
AURA_TEST(load_environment_rejects_building_candidate_on_authored_river) {
    const auto path = rt::paths::resolveData("worlds/four_biome_loop.json");
    world::RoadNetwork net;
    world::EnvironmentWorld original, modified;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(path, net, err));
    EXPECT_TRUE(world::loadEnvironment(path, net, original, err));
    EXPECT_TRUE(!original.buildings.empty());
    if (original.buildings.empty()) return;
    const auto b = original.buildings.front();
    std::ifstream input(path);
    nlohmann::json j; input >> j;
    j["environment"]["rivers"].push_back({{"name", "clearance regression"},
        {"width", 30.0}, {"points", {{b.x - 100.0, b.y}, {b.x + 100.0, b.y}}}});
    const auto temp = std::filesystem::temp_directory_path() / "aura-building-river-regression.json";
    { std::ofstream output(temp); output << j; }
    const bool ok = world::loadEnvironment(temp.string(), net, modified, err);
    std::filesystem::remove(temp);
    EXPECT_TRUE(ok);
    for (const auto& candidate : modified.buildings)
        EXPECT_TRUE(std::hypot(candidate.x - b.x, candidate.y - b.y) > 0.01);
}
