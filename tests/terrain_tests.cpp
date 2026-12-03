// Phase 7.9d tests: off-road terrain — mud pits (probe + bridge drive-in:
// surface flips to mud physics, entries edge-counted, one-shot fires) and
// fords (window probe + river/lane crossing audit is authoring-side).
#include <cmath>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/environment.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(mud_probe_disc_membership) {
    world::EnvironmentWorld env;
    world::MudPatch m;
    m.x = 50.0;
    m.y = -580.0;
    m.r = 8.0;
    env.mudPatches.push_back(m);
    EXPECT_TRUE(world::mudAt(env, 50.0, -580.0) != nullptr);
    EXPECT_TRUE(world::mudAt(env, 56.0, -576.0) != nullptr); // 7.2 m in
    EXPECT_TRUE(world::mudAt(env, 60.0, -580.0) == nullptr); // 10 m out
    EXPECT_TRUE(world::mudAt(world::EnvironmentWorld{}, 50.0, -580.0)
                == nullptr);
}

AURA_TEST(ford_probe_window_membership) {
    world::EnvironmentWorld env;
    world::Ford f;
    f.lane = 1;
    f.s0 = 185.0;
    f.s1 = 215.0;
    env.fords.push_back(f);
    EXPECT_TRUE(world::fordAt(env, 1, 200.0) != nullptr);
    EXPECT_TRUE(world::fordAt(env, 1, 184.9) == nullptr);
    EXPECT_TRUE(world::fordAt(env, 1, 215.1) == nullptr);
    EXPECT_TRUE(world::fordAt(env, 5, 200.0) == nullptr); // other lane
}

AURA_TEST(world_authors_two_fords_and_six_mud_pits) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 2, true, err));
    EXPECT_TRUE(br.fordCount() == 2);
    EXPECT_TRUE(br.mudCount() == 6);
    EXPECT_TRUE(br.fordLane(0) == 1);
    EXPECT_TRUE(br.fordLane(1) == 5);
    // Ford polylines sample the lane window (SE connector ford ~30 m).
    const std::vector<double> fp = br.fordPoly(0, 3.0);
    EXPECT_TRUE(fp.size() >= 20); // 30 m / 3 m -> >= 11 points -> >= 22 flat
    // Fords sit on lanes that actually exist with valid windows.
    EXPECT_TRUE(br.fordS0(0) < br.fordS1(0));
}

AURA_TEST(bridge_drives_into_mud_and_counts_entry) {
    engine::SimLoopBridge br;
    std::string err;
    // Zero agents: the point is the mud entry, not the car-following.
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 0, true, err));
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    // Pit 0 sits at (60, -580) r8 — 20 m left of the highway. Drive east,
    // then steer toward the pit until the entry registers.
    const double frameDt = 1.0 / 60.0;
    bool sawMudEvent = false;
    for (int f = 0; f < 60 * 90 && br.mudEntries() == 0; ++f) {
        double px = 0.0, py = 0.0, yaw = 0.0;
        br.playerPose(px, py, yaw);
        // Pure pursuit toward the pit centre (world deltas, +steer = left,
        // the same convention the lane-following controller uses).
        const double bearing =
            std::atan2(-587.0 - py, 60.0 - px); // pit near edge
        double err = bearing - yaw;
        while (err > M_PI) err -= 2.0 * M_PI;
        while (err < -M_PI) err += 2.0 * M_PI;
        const double steer = std::clamp(2.0 * err, -0.5, 0.5);
        br.setPlayerInputsRaw(f < 60 * 3 ? 0.0 : 1.0, 0.0, steer);
        br.stepFrame(frameDt);
        for (int e = 0; e < br.audioEventCount(); ++e) {
            if (std::string(br.audioEventName(e)) == "mud_splash")
                sawMudEvent = true;
        }
        br.clearAudioEvents();
    }
    EXPECT_TRUE(br.mudEntries() >= 1);
    EXPECT_TRUE(sawMudEvent);
    // Mud drags: the coach is slower than its on-lane cruise once muddy
    // (weak assertion: still moving forward but the entry happened).
    EXPECT_TRUE(br.playerSpeed() > 0.0);
}

AURA_TEST(authored_offroad_patches_have_real_surface_response) {
    world::RoadNetwork net;
    std::string err;
    const auto path = rt::paths::resolveData("worlds/four_biome_loop.json");
    EXPECT_TRUE(world::loadRoadNetwork(path, net, err));
    world::EnvironmentWorld env;
    EXPECT_TRUE(world::loadEnvironment(path, net, env, err));
    EXPECT_TRUE(env.terrainPatches.size() == 2);
    const auto* sand = world::terrainPatchAt(env, -320, -490);
    const auto* rock = world::terrainPatchAt(env, -710, 100);
    EXPECT_TRUE(sand && sand->surface == world::SurfaceType::Sand);
    EXPECT_TRUE(rock && rock->surface == world::SurfaceType::Rock);
    EXPECT_TRUE(world::terrainPatchAt(env, -320, -400) == nullptr);
    const auto drySand = world::surfaceFromType(world::SurfaceType::Sand, 0.0);
    const auto wetRock = world::surfaceFromType(world::SurfaceType::Rock, 1.0);
    EXPECT_TRUE(drySand.rollScale > 1.0 && drySand.mu < 0.6);
    EXPECT_TRUE(wetRock.roughness > drySand.roughness && wetRock.mu < 0.65);
}

AURA_TEST(bridge_player_reaches_authored_sand_surface) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/four_biome_loop.json"),
                             rt::paths::resolveData("vehicles/rigid_truck.json"), 0, true, err));
    br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
    bool found = false;
    bool turn = false;
    for (int frame = 0; frame < 60 * 100; ++frame) {
        double x = 0, y = 0, yaw = 0;
        br.playerPose(x, y, yaw);
        if (x > -340) turn = true;
        double bearing = std::atan2((turn ? -490.0 : -600.0) - y, (turn ? -320.0 : -250.0) - x) - yaw;
        while (bearing > M_PI) bearing -= 2 * M_PI;
        while (bearing < -M_PI) bearing += 2 * M_PI;
        br.setPlayerInputsRaw(0.65, turn && br.playerSpeed() > 8 ? 0.25 : 0, std::clamp(bearing * 1.8, -0.65, 0.65));
        br.stepFrame(1.0 / 60.0);
        if (br.surfaceType() == static_cast<int>(world::SurfaceType::Sand)) {
            EXPECT_TRUE(br.surfaceMu() < 0.6);
            found = true;
            break;
        }
    }
    if (!found) { double x=0,y=0,yaw=0; br.playerPose(x,y,yaw); std::printf("      sand debug x=%.2f y=%.2f yaw=%.2f speed=%.2f surface=%d hits=%d\n", x,y,yaw,br.playerSpeed(),br.surfaceType(),br.buildingHits()); }
    EXPECT_TRUE(found);
}
