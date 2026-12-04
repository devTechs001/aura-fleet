// Phase-4 tests: road network (projection/topology), traffic AI (lane
// following, car following, signal obedience) and the rain-braking bound.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <limits>

#include "aura/core/fixed_step.hpp"
#include "aura/core/math.hpp"
#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/sim/vehicle_params.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/traffic_ai.hpp"

using namespace aura;

namespace {

constexpr double kKmh = 1.0 / 3.6;

world::Lane makeStraightLane(int id, double length, double limit, double mu) {
    world::Lane lane;
    lane.id = id;
    lane.width = 3.6;
    lane.speedLimit = limit;
    lane.mu = mu;
    lane.px = {0.0, length};
    lane.py = {0.0, 0.0};
    return lane;
}

// Drive agents on a network with the fixed clock; returns per-agent states.
struct AgentRun {
    sim::VehicleState st;
    world::TrafficAgentState agent;
};

void spawnAgents(std::vector<AgentRun>& agents, const world::RoadNetwork& net,
                 const sim::VehicleParams& p,
                 const std::vector<std::pair<int, double>>& laneS) {
    for (const auto& [laneId, s0] : laneS) {
        AgentRun a;
        a.st = sim::makeVehicleState(p);
        const world::LaneSample sample = net.sampleLane(laneId, s0);
        a.st.x = sample.x;
        a.st.y = sample.y;
        a.st.yaw = sample.heading;
        a.agent.lane = laneId;
        a.agent.s = s0;
        agents.push_back(std::move(a));
    }
}

// One control+physics step for all agents (shared leader views).
void stepAgents(std::vector<AgentRun>& agents, const world::RoadNetwork& net,
                const world::Weather& weather, double t, double dt) {
    world::TrafficAiTuning tune;
    std::vector<world::TrafficAgentView> views;
    for (const AgentRun& a : agents) {
        views.push_back({a.agent.lane, a.agent.s, a.st.u, 11.0});
    }
    const sim::VehicleParams p = sim::defaultRigidTruck();
    for (std::size_t i = 0; i < agents.size(); ++i) {
        world::stepTrafficAgent(net, weather, tune, views, static_cast<int>(i),
                                p, agents[i].st, agents[i].agent, t, dt);
    }
}

} // namespace

// ------------------------------------------------------------ road network

AURA_TEST(lane_projection_and_sampling_roundtrip) {
    world::RoadNetwork net;
    net.lanes.push_back(makeStraightLane(0, 400.0, 13.9, 0.85));
    // Curved closed loop.
    world::Lane loop;
    loop.id = 1;
    loop.closed = true;
    loop.speedLimit = 13.9;
    loop.px = {0, 100, 150, 100, 0, -50, 0};  // last repeats first: closed
    loop.py = {0, 10, 60, 120, 130, 70, 0};
    net.lanes.push_back(loop);
    std::string err;
    EXPECT_TRUE(net.build(err));

    // Straight: sample then project back.
    for (double s : {0.0, 17.5, 200.0, 399.9}) {
        const world::LaneSample sm = net.sampleLane(0, s);
        const world::LaneProjection pr = net.projectToLane(0, sm.x, sm.y);
        EXPECT_NEAR(pr.s, s, 0.05);
        EXPECT_NEAR(pr.lateral, 0.0, 0.02);
        EXPECT_NEAR(pr.heading, 0.0, 1e-9);
    }
    // Off-center point: 3 m left (+y side) of the straight lane.
    const world::LaneProjection pr = net.projectToLane(0, 150.0, 3.0);
    EXPECT_NEAR(pr.s, 150.0, 0.05);
    EXPECT_NEAR(pr.lateral, 3.0, 0.05);
    // Closed loop: wrap sampling + roundtrip at the seam.
    const double L = net.lanes[1].length;
    EXPECT_TRUE(L > 400.0 && L < 650.0);
    for (double s : {0.0, L - 0.1, 123.4}) {
        const world::LaneSample sm = net.sampleLane(1, s);
        const world::LaneProjection pr2 = net.projectToLane(1, sm.x, sm.y);
        const double ds = std::fabs(pr2.s - std::fmod(s, L));
        EXPECT_TRUE(std::min(ds, L - ds) < 0.15);
    }
}

AURA_TEST(world_json_loads_and_validates) {
    world::RoadNetwork net;
    std::string err;
    const bool ok = world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err);
    EXPECT_TRUE(ok);
    if (!ok) std::printf("      (%s)\n", err.c_str());
    EXPECT_TRUE(net.lanes.size() == 12);
    EXPECT_TRUE(net.lights.size() == 2);
    // Loop perimeter: the 8 chained loop lanes total ~5.1 km.
    double perimeter = 0.0;
    int biomes = 0;
    for (int i = 0; i < 8; ++i) {
        perimeter += net.lanes[static_cast<std::size_t>(i)].length;
        const std::string& b = net.lanes[static_cast<std::size_t>(i)].biome;
        if (b == "highway" || b == "city" || b == "village" || b == "forest") {
            ++biomes;
        }
    }
    EXPECT_NEAR(perimeter, 5085.0, 60.0);
    EXPECT_TRUE(biomes == 4);
    // Signal groups alternate (offset half a cycle).
    EXPECT_NEAR(net.lights[1].offsetS, 25.0, 1e-9);
}

// ------------------------------------------------------------- traffic AI

AURA_TEST(traffic_ai_tracks_loop_stays_on_lanes) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    const sim::VehicleParams p = sim::defaultRigidTruck();
    std::vector<AgentRun> agents;
    spawnAgents(agents, net, p,
                {{0, 100.0}, {2, 100.0}, {4, 100.0}, {6, 100.0}});
    world::Weather weather;
    core::FixedStepClock clock(1000.0);
    double maxLateral = 0, latSum = 0;
    int latN = 0;
    double minGap = 1e30;
    for (double t = 0.0; t < 240.0; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) { stepAgents(agents, net, weather, t, dt); });
        if (t > 20.0) {
            for (const AgentRun& a : agents) {
                maxLateral = std::max(maxLateral, std::fabs(a.agent.lateral));
                latSum += std::fabs(a.agent.lateral);
                ++latN;
            }
            // Same-lane gap check.
            for (std::size_t i = 0; i < agents.size(); ++i) {
                for (std::size_t j = i + 1; j < agents.size(); ++j) {
                    if (agents[i].agent.lane != agents[j].agent.lane) continue;
                    const double ds = std::fabs(agents[i].agent.s -
                                                agents[j].agent.s);
                    minGap = std::min(minGap, std::max(0.0, ds - 11.0));
                }
            }
        }
    }
    // Everyone lapped: progress far exceeds one loop (5.1 km path length).
    for (const AgentRun& a : agents) {
        EXPECT_TRUE(a.agent.laneSwitches >= 2);
        EXPECT_TRUE(a.agent.redViolations == 0);
    }
    EXPECT_LT(latSum / latN, 0.8);        // mean |cross-track| < 0.8 m
    EXPECT_LT(maxLateral, 2.5);           // never strays out of the lane
    EXPECT_TRUE(minGap >= 2.0);           // no collisions
}

AURA_TEST(traffic_ai_stops_at_red_then_proceeds_on_green) {
    world::RoadNetwork net;
    net.lanes.push_back(makeStraightLane(0, 400.0, 13.9, 0.85));
    net.lanes[0].stops.push_back({300.0, 0});
    net.lights.push_back({60.0, 8.0, 2.0, 0.0}); // red from t=10 to t=58
    std::string err;
    EXPECT_TRUE(net.build(err));

    const sim::VehicleParams p = sim::defaultRigidTruck();
    std::vector<AgentRun> agents;
    spawnAgents(agents, net, p, {{0, 20.0}});
    world::Weather weather;
    core::FixedStepClock clock(1000.0);
    double sAtRed = -1, uAtRed = -1, sBefore = -1;
    bool crossedWhileRed = false;
    for (double t = 0.0; t < 80.0; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) { stepAgents(agents, net, weather, t, dt); });
        const double s = agents[0].agent.s;
        const double u = agents[0].st.u;
        const bool red = t >= 10.0 && t < 58.0;
        if (red && sAtRed < 0 && u < 0.3) {
            sAtRed = s; // first full stop while red
            uAtRed = u;
        }
        if (red && s > 300.5 && u > 1.0) crossedWhileRed = true;
        if (!red && sBefore < 0 && s > 300.5) sBefore = s; // released on green
    }
    // Stopped well before the line (target: 2 m), never crossed while red.
    EXPECT_TRUE(sAtRed > 285.0 && sAtRed < 300.4);
    EXPECT_LT(uAtRed, 0.3);
    EXPECT_FALSE(crossedWhileRed);
    // Green releases it past the line.
    EXPECT_TRUE(sBefore > 300.5 && sBefore < 340.0);
}

AURA_TEST(traffic_ai_car_follows_and_keeps_gap) {
    world::RoadNetwork net;
    // Long straight with a low limit so the follower catches the leader.
    net.lanes.push_back(makeStraightLane(0, 1200.0, 8.5, 0.85));
    std::string err;
    EXPECT_TRUE(net.build(err));
    const sim::VehicleParams p = sim::defaultRigidTruck();
    std::vector<AgentRun> agents;
    spawnAgents(agents, net, p, {{0, 60.0}, {0, 20.0}});
    agents[0].st.u = 2.0;  // leader still pulling away
    agents[1].st.u = 8.5;  // follower arrives fast, must shape the gap
    world::Weather weather;
    core::FixedStepClock clock(1000.0);
    double minGap = 1e30, finalGap = -1;
    for (double t = 0.0; t < 90.0; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) { stepAgents(agents, net, weather, t, dt); });
        const double ds = agents[0].agent.s - agents[1].agent.s; // leader ahead
        const double gap = ds - 11.0;
        minGap = std::min(minGap, gap);
        finalGap = gap;
    }
    // The follower caught up (gap shrank from 18 m) but never collided, and
    // settled near the desired headway gap (v*1.5 s ~ 12 m).
    EXPECT_TRUE(finalGap < 22.0);
    EXPECT_TRUE(minGap > 2.5);
    EXPECT_TRUE(finalGap > 5.0);
}

// ------------------------------------------------------- weather physics

AURA_TEST(rain_increases_braking_distance_through_tire_model) {
    const sim::VehicleParams p = sim::defaultRigidTruck();
    double stop[2] = {0, 0};
    for (int run = 0; run < 2; ++run) {
        const double rain = run == 0 ? 0.0 : 0.8;
        world::Weather weather;
        weather.rain01 = rain;
        sim::VehicleState s = sim::makeVehicleState(p);
        s.x = 0;
        s.u = 50.0 * kKmh;
        core::FixedStepClock clock(1000.0);
        double xBrake = -1;
        for (double t = 0.0; t < 15.0 && stop[run] < 1e-9; t += 1.0 / 60.0) {
            clock.advance(1.0 / 60.0);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                in.enableAbs = true;
                if (t < 1.0) {
                    in.throttle = s.u < 50.0 * kKmh ? 0.8 : 0.0;
                } else {
                    if (xBrake < 0) xBrake = s.x;
                    in.brake = 1.0;
                }
                s.muAxle[0] = 0.85 * weather.muMultiplier();
                s.muAxle[1] = s.muAxle[0];
                sim::stepVehicle(p, s, in, dt);
            });
            if (xBrake >= 0 && s.u < 0.3 * kKmh) stop[run] = s.x - xBrake;
        }
    }
    // Same truck, same brakes: rain only shifts surface mu (0.85 -> 0.62).
    EXPECT_TRUE(stop[0] > 10.0 && stop[0] < 25.0);
    EXPECT_TRUE(stop[1] > 1.12 * stop[0]);
}

AURA_TEST(traffic_side_config_and_lane_centers) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    EXPECT_TRUE(net.trafficSide == world::TrafficSide::Right);
    EXPECT_NEAR(world::travelLaneOffset(net.lane(0), net.trafficSide), -5.25, 1e-9);
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/kenya_training_loop.json"), net, err));
    EXPECT_TRUE(net.trafficSide == world::TrafficSide::Left);
    EXPECT_NEAR(world::travelLaneOffset(net.lane(0), net.trafficSide), 5.25, 1e-9);
    EXPECT_NEAR(world::travelLaneOffset(net.lane(0), net.trafficSide, true), 1.75, 1e-9);
    world::Lane single;
    single.lanes = 1; single.width = 4.0;
    EXPECT_NEAR(world::travelLaneOffset(single, world::TrafficSide::Left), 0.0, 1e-9);
    EXPECT_NEAR(world::travelLaneOffset(single, world::TrafficSide::Right), 0.0, 1e-9);
    // Loading a legacy world after a left-hand one restores the default.
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    EXPECT_TRUE(net.trafficSide == world::TrafficSide::Right);
}

AURA_TEST(traffic_side_rejects_unknown_value) {
    world::RoadNetwork net;
    std::string err;
    const auto fixture = rt::paths::resolveData("../tests/fixtures/invalid_traffic_side.json");
    EXPECT_FALSE(world::loadRoadNetwork(fixture, net, err));
    EXPECT_TRUE(err.find("trafficSide") != std::string::npos);
}


AURA_TEST(road_build_rejects_nonfinite_and_mismatched_geometry) {
    for (int bad = 0; bad < 8; ++bad) {
        world::RoadNetwork net;
        auto lane = makeStraightLane(0, 100, 13.9, 0.85);
        const double nan = std::numeric_limits<double>::quiet_NaN();
        if (bad == 0) lane.py.pop_back();
        if (bad == 1) lane.px[1] = nan;
        if (bad == 2) lane.width = nan;
        if (bad == 3) lane.mu = nan;
        if (bad == 4) lane.speedLimit = nan;
        if (bad == 5) lane.speedLimit = -1;
        if (bad == 6) lane.px[1] = 0;
        if (bad == 7) lane.px[1] = 1e100;
        net.lanes.push_back(lane);
        std::string err;
        EXPECT_FALSE(net.build(err));
        EXPECT_TRUE(!err.empty());
        EXPECT_TRUE(net.lanes[0].sx.empty());
    }
}

AURA_TEST(road_build_bounds_resampling_and_preserves_short_controls) {
    world::RoadNetwork net;
    net.lanes.push_back(makeStraightLane(0, 1000001, 13.9, 0.85));
    std::string err;
    EXPECT_FALSE(net.build(err));
    EXPECT_TRUE(net.lanes[0].sx.empty());
    net.lanes[0] = makeStraightLane(0, 0.14, 13.9, 0.85);
    EXPECT_TRUE(net.build(err));
    EXPECT_TRUE(err.empty());
    EXPECT_NEAR(net.lanes[0].length, 0.14, 1e-9);
}

AURA_TEST(road_build_rejects_invalid_signal_and_stop_parameters) {
    for (int bad = 0; bad < 5; ++bad) {
        world::RoadNetwork net;
        net.lanes.push_back(makeStraightLane(0, 100, 13.9, 0.85));
        net.lights.push_back({});
        if (bad == 0) net.lights[0].cycleS = 0;
        if (bad == 1) net.lights[0].greenS = 1000;
        if (bad == 2) net.lights[0].offsetS = std::numeric_limits<double>::infinity();
        if (bad == 3) net.lanes[0].stops.push_back({10, -1});
        if (bad == 4) net.lanes[0].stops.push_back({std::numeric_limits<double>::quiet_NaN(), 0});
        std::string err;
        EXPECT_FALSE(net.build(err));
        EXPECT_TRUE(!err.empty());
    }
}
