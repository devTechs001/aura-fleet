// Phase 7.3 tests: road surfaces (measured tables, weather coupling,
// dirt->mud transition), bridge rail containment, and the player surface
// feedback path through the bridge.
#include <algorithm>
#include <cmath>
#include <vector>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/sim/vehicle_params.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/surfaces.hpp"
#include "aura/world/traffic_ai.hpp"
#include "aura/world/weather.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

// ------------------------------------------------------------ surface data
AURA_TEST(surface_tables_match_research) {
    using world::SurfaceType;
    const world::SurfaceSpec& as = world::surfaceSpec(SurfaceType::Asphalt);
    const world::SurfaceSpec& gr = world::surfaceSpec(SurfaceType::Gravel);
    const world::SurfaceSpec& di = world::surfaceSpec(SurfaceType::Dirt);
    const world::SurfaceSpec& mu = world::surfaceSpec(SurfaceType::Mud);
    // hpwizard/preticebdt tables: asphalt Crr ~0.010, gravel 0.02-0.025,
    // dirt 0.05; peak friction gravel 0.60; wet mud 0.30-0.40.
    EXPECT_NEAR(as.rollResist, 0.010, 1e-9);
    EXPECT_NEAR(gr.mu, 0.60, 1e-9);
    EXPECT_TRUE(gr.rollResist > 0.02 && gr.rollResist < 0.025);
    EXPECT_NEAR(di.rollResist, 0.05, 1e-9);
    EXPECT_NEAR(mu.mu, 0.35, 1e-9);
    EXPECT_TRUE(mu.rollResist > di.rollResist);
}

AURA_TEST(dirt_transitions_to_mud_in_rain) {
    using world::SurfaceType;
    world::Lane lane;
    lane.surface = SurfaceType::Dirt;
    lane.mu = 0.60;
    lane.rollScaleDry = 5.0;
    lane.rollScaleWet = 8.0;
    lane.dustDry = 0.75;
    // Dry: dirt.
    world::SurfacePoint dry = world::effectiveSurface(lane, 0.0);
    EXPECT_TRUE(dry.type == SurfaceType::Dirt);
    EXPECT_NEAR(dry.mu, 0.60, 1e-9);
    EXPECT_NEAR(dry.rollScale, 5.0, 1e-9);
    EXPECT_TRUE(dry.dust > 0.6);
    // Full rain: mud, much lower friction, higher rolling resistance.
    world::SurfacePoint wet = world::effectiveSurface(lane, 0.65);
    EXPECT_TRUE(wet.type == SurfaceType::Mud);
    EXPECT_NEAR(wet.mu, 0.35, 1e-9);
    EXPECT_NEAR(wet.rollScale, 10.0, 1e-9);
    EXPECT_NEAR(wet.dust, 0.0, 1e-9);
    EXPECT_TRUE(wet.spray > 0.9);
    // Below the threshold: still dirt, friction blended toward wet-dirt.
    world::SurfacePoint damp = world::effectiveSurface(lane, 0.2);
    EXPECT_TRUE(damp.type == SurfaceType::Dirt);
    EXPECT_TRUE(damp.mu < dry.mu);
    EXPECT_TRUE(damp.mu > 0.4);
}

AURA_TEST(lane_surfaces_and_bridges_parse_from_world_json) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    using world::SurfaceType;
    EXPECT_TRUE(net.lane(2).surface == SurfaceType::Sett);   // city cobbles
    EXPECT_TRUE(net.lane(4).surface == SurfaceType::Dirt);   // village
    EXPECT_TRUE(net.lane(6).surface == SurfaceType::Gravel); // forest
    EXPECT_NEAR(net.lane(6).mu, 0.60, 1e-9); // table value replaced authored
    EXPECT_NEAR(net.lane(2).rollScaleDry, 1.5, 1e-9); // 0.015 / 0.010
    EXPECT_TRUE(net.lane(0).surface == SurfaceType::Asphalt);
    // Bridges: two spans with rails.
    EXPECT_NEAR(static_cast<double>(net.bridges.size()), 2.0, 1e-9);
    EXPECT_NEAR(net.bridges[0].s0, 700.0, 1e-9);
    EXPECT_NEAR(net.bridges[1].s1, 400.0, 1e-9);
    EXPECT_TRUE(net.bridges[1].lane == 4);
}

AURA_TEST(traffic_agent_picks_up_lane_surface) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::Weather w;
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    world::TrafficAgentState agent;
    agent.lane = 6; // forest: gravel
    agent.s = 100.0;
    const world::LaneSample sm = net.sampleLane(6, 100.0);
    st.x = sm.x;
    st.y = sm.y;
    st.yaw = sm.heading;
    std::vector<world::TrafficAgentView> views;
    views.push_back({agent.lane, agent.s, st.u, p.a + p.b});
    world::TrafficAiTuning tune;
    // A few steps on the gravel lane.
    for (int f = 0; f < 120; ++f) {
        world::stepTrafficAgent(net, w, tune, views, 0, p, st, agent, 0.0,
                                1.0 / 60.0);
    }
    EXPECT_NEAR(st.muAxle[0], 0.60, 0.05); // gravel dry mu
    EXPECT_TRUE(st.rollResistScale > 1.8); // 0.022/0.010 = 2.2
}

AURA_TEST(gravel_braking_stops_longer_than_asphalt) {
    auto stopDist = [](double muAxle, double rollScale) {
        sim::VehicleParams p = sim::defaultRigidTruck();
        sim::VehicleState st = sim::makeVehicleState(p);
        st.u = 60.0 / 3.6;
        st.omega[0] = st.u / p.wheelRadius; // rolling start (locked wheels
        st.omega[1] = st.u / p.wheelRadius; // from rest spike the thermal)
        st.muAxle[0] = muAxle;
        st.muAxle[1] = muAxle;
        st.rollResistScale = rollScale;
        const double x0 = st.x;
        // Step at the deterministic 1 kHz rate (coarse 60 Hz frames break
        // the ABS/thermal interplay — every real path substeps).
        for (int f = 0; f < 20000 && st.u > 0.05; ++f) {
            sim::VehicleInputs in;
            in.brake = 1.0;
            in.enableAbs = true;
            sim::stepVehicle(p, st, in, 1.0 / 1000.0);
        }
        return st.x - x0;
    };
    const double asphalt = stopDist(0.85, 1.0);
    const double gravel = stopDist(0.60, 2.2);
    EXPECT_TRUE(gravel > asphalt * 1.25);
    EXPECT_TRUE(gravel < asphalt * 2.5); // sanity: still a brake, not a wall
}

AURA_TEST(player_spawns_on_asphalt_surface_feedback) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    // Spawn: lane 0 (highway asphalt), dry weather.
    EXPECT_TRUE(br.playerLane() == 0);
    EXPECT_TRUE(br.surfaceType() ==
                static_cast<int>(world::SurfaceType::Asphalt));
    EXPECT_NEAR(br.surfaceMu(), 0.85, 1e-9);
    EXPECT_TRUE(br.surfaceDust() < 0.1);
    EXPECT_NEAR(br.surfaceSpray(), 0.0, 1e-9);
    EXPECT_TRUE(!br.onBridge());
    EXPECT_NEAR(static_cast<double>(br.bridgeCount()), 2.0, 1e-9);
    const std::vector<double> deck = br.bridgePoly(0);
    const std::vector<double> railL = br.bridgeRail(0, 0);
    const std::vector<double> railR = br.bridgeRail(0, 1);
    EXPECT_TRUE(deck.size() >= 6);
    EXPECT_TRUE(railL.size() == deck.size());
    EXPECT_TRUE(railL[1] != deck[1]); // rails offset from the deck
}

AURA_TEST(bridge_rail_contains_the_truck_and_counts_grazes) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    world::RoadNetwork net;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    const sim::VehicleParams p = sim::defaultRigidTruck();
    const double L = p.a + p.b;
    double navS = 50.0; // spawn arclength on lane 0
    bool sawBridge = false;
    double maxAbsLat = 0.0;
    for (int f = 0; f < 60 * 75; ++f) { // 75 s: reach the creek bridge (s 700)
        double x = 0, y = 0, yaw = 0;
        br.playerPose(x, y, yaw);
        const world::LaneProjection proj = net.projectToLane(0, x, y);
        // Pure-pursuit lane follower so the truck actually reaches the span.
        const double lookahead = std::clamp(6.0 + 0.9 * br.playerSpeed(),
                                            8.0, 45.0);
        const world::LaneSample aim = net.sampleLane(0, navS + lookahead);
        double alpha = aim.heading - yaw +
                       std::atan(-0.55 * proj.lateral /
                                 std::max(lookahead, 1.0));
        while (alpha > M_PI) alpha -= 2.0 * M_PI;
        while (alpha < -M_PI) alpha += 2.0 * M_PI;
        double steer = std::clamp(
            std::atan2(2.0 * L * std::sin(alpha), lookahead) /
                p.maxSteerAngle,
            -1.0, 1.0);
        // While on the span: shove the truck at the left rail.
        if (br.onBridge()) steer = 1.0;
        navS += std::max(br.playerSpeed(), 0.0) / 60.0;
        br.setPlayerInputsRaw(f < 60 * 4 ? 0.0 : 1.0, 0.0, steer);
        br.stepFrame(1.0 / 60.0);
        if (br.onBridge()) {
            sawBridge = true;
            br.playerPose(x, y, yaw);
            const world::LaneProjection pr = net.projectToLane(0, x, y);
            maxAbsLat = std::max(maxAbsLat, std::fabs(pr.lateral));
        }
    }
    EXPECT_TRUE(sawBridge);
    EXPECT_TRUE(br.railEvents() >= 1); // the truck pushed into the rails
    EXPECT_TRUE(br.railEvents() < 50); // edge-counted, not per-substep spam
    // Containment: clampLat = railOffset (2.75) - half truck width (1.25).
    EXPECT_TRUE(maxAbsLat <= 1.55);
}

AURA_TEST(surface_moisture_persists_after_rain_and_drives_player_grip) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/four_biome_loop.json"),
                             rt::paths::resolveData("vehicles/rigid_truck.json"),
                             0, true, err));
    const double dryMu = br.surfaceMu();
    br.setWeatherRain(1.0);
    for (int i = 0; i < 60 * 30; ++i) br.stepFrame(1.0 / 60.0);
    const double wetMu = br.surfaceMu();
    const double wetness = br.surfaceWetness01();
    EXPECT_TRUE(wetness > 0.8);
    EXPECT_TRUE(wetMu < dryMu);
    br.setWeatherRain(0.0);
    br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.surfaceWetness01() > 0.8);
    EXPECT_TRUE(br.surfaceMu() < dryMu - 0.1);
    EXPECT_TRUE(br.surfaceSpray() > 0.1);
    for (int i = 0; i < 60 * 10; ++i) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.surfaceWetness01() < wetness);
    EXPECT_TRUE(br.surfaceMu() > wetMu);
    EXPECT_TRUE(br.surfaceMu() < dryMu);
}

AURA_TEST(traffic_grip_uses_retained_moisture_not_instant_rain) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    world::Weather w;
    w.rain01 = 0.0;
    w.surfaceWetness01 = 0.8;
    const sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    world::TrafficAgentState agent;
    agent.lane = 0;
    agent.s = 100.0;
    const auto sm = net.sampleLane(0, agent.s);
    st.x = sm.x; st.y = sm.y; st.yaw = sm.heading;
    std::vector<world::TrafficAgentView> views{{0, agent.s, 0.0, p.a + p.b}};
    world::TrafficAiTuning tune;
    world::stepTrafficAgent(net, w, tune, views, 0, p, st, agent, 0.0, 0.001);
    EXPECT_NEAR(st.muAxle[0], world::effectiveSurface(net.lane(0), 0.8).mu, 1e-9);
    EXPECT_TRUE(st.muAxle[0] < net.lane(0).mu);
}
