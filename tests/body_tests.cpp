// Phase 7 slice-1 tests: real body mechanics (hood/boot/flap/cover), dirt
// cycle, engine-bay wear/derate, garage mechanic sessions, paint from data.
#include <algorithm>
#include <cmath>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/world/engine_bay.hpp"
#include "aura/world/job_system.hpp"
#include "aura/world/vehicle_body.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

namespace {

world::Weather dryWeather() { return world::Weather{}; }

} // namespace

// ------------------------------------------------------------- body parts
AURA_TEST(body_hood_slews_slow_boot_faster) {
    world::BodyState b{};
    world::BodyCommands c;
    c.targets[static_cast<int>(world::BodyPart::Hood)] = 1.0;
    c.targets[static_cast<int>(world::BodyPart::Boot)] = 1.0;
    for (int f = 0; f < 60; ++f) { // 1 s
        world::stepBody(b, c, dryWeather(), 0.0, 1.0 / 60.0);
    }
    // Hood (0.25/s) is at ~25%, boot (0.40/s) at ~40% after one second.
    EXPECT_NEAR(b.open[static_cast<int>(world::BodyPart::Hood)], 0.25, 0.02);
    EXPECT_NEAR(b.open[static_cast<int>(world::BodyPart::Boot)], 0.40, 0.02);
    for (int f = 0; f < 60 * 5; ++f) { // fully open eventually
        world::stepBody(b, c, dryWeather(), 0.0, 1.0 / 60.0);
    }
    EXPECT_NEAR(b.open[static_cast<int>(world::BodyPart::Hood)], 1.0, 1e-9);
}

AURA_TEST(body_toggle_is_edge_consumed_and_latch_holds) {
    world::BodyState b{};
    world::BodyCommands c;
    c.toggles[static_cast<int>(world::BodyPart::FuelFlap)] = true;
    const world::Weather w = dryWeather();
    world::stepBody(b, c, w, 0.0, 1.0 / 60.0);
    EXPECT_NEAR(b.open[static_cast<int>(world::BodyPart::FuelFlap)], 1.0, 1e-9);
    c.clearToggles();
    world::stepBody(b, c, w, 0.0, 1.0 / 60.0);
    // No target set -> stays open (latched), toggle consumed (no re-flip).
    EXPECT_NEAR(b.open[static_cast<int>(world::BodyPart::FuelFlap)], 1.0, 1e-9);
}

AURA_TEST(body_hood_open_adds_drag_dirt_adds_more) {
    world::BodyState closed{};
    world::BodyState hoodUp{};
    hoodUp.open[static_cast<int>(world::BodyPart::Hood)] = 1.0;
    world::BodyState filthy{};
    filthy.dirt = 1.0;
    EXPECT_NEAR(world::computeBodyDragFactor(closed), 1.0, 1e-9);
    EXPECT_TRUE(world::computeBodyDragFactor(hoodUp) > 1.8);
    EXPECT_TRUE(world::computeBodyDragFactor(filthy) > 1.25);
    // Hood + dirt stack.
    world::BodyState both = hoodUp;
    both.dirt = 1.0;
    EXPECT_TRUE(world::computeBodyDragFactor(both) > 2.0);
}

AURA_TEST(body_dirt_accumulates_while_driving_wet_faster) {
    world::BodyState dry{}, wet{};
    world::Weather rain{};
    rain.rain01 = 0.65;
    const double dist = 5000.0; // 5 km
    world::stepBody(dry, world::BodyCommands{}, dryWeather(), dist, 0.016);
    world::stepBody(wet, world::BodyCommands{}, rain, dist, 0.016);
    EXPECT_TRUE(dry.dirt > 0.01);
    EXPECT_TRUE(wet.dirt > dry.dirt * 2.0); // mud beats dust
}

// ------------------------------------------------------------ engine bay
AURA_TEST(bay_wears_from_km_and_dust_then_derates) {
    world::EngineBayState bay{};
    world::BayStress s;
    s.distanceM = 250000.0; // a lot of km in one step: accelerated wear
    s.rpm = 2000.0;
    s.dust = 0.8; // filthy environment
    world::stepEngineBay(bay, s, world::BayWearRates{}, 0.016);
    EXPECT_TRUE(bay.condition[static_cast<int>(world::BayPart::AirFilter)] <
                bay.condition[static_cast<int>(world::BayPart::BrakeFluid)]);
    EXPECT_TRUE(bay.minCondition() < 0.6);
    // Derate is engaged and bounded.
    const double derate = world::computeBayDerate(bay);
    EXPECT_TRUE(derate > 0.0);
    EXPECT_TRUE(derate <= 0.15 + 1e-9);
    // Repair restores.
    const int worst = bay.worstPart();
    double prog = 0.0;
    int guard = 0;
    while (!world::stepBayRepair(prog, worst, 1.0) && guard++ < 100) {}
    EXPECT_NEAR(prog, 1.0, 1e-9);
}

AURA_TEST(garage_session_needs_hood_repairs_worst_first_and_charges) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    std::vector<world::Zone> zones;
    EXPECT_TRUE(world::JobSystem::loadZones(
        rt::paths::resolveData("worlds/four_biome_loop.json"), zones, err));
    world::JobSystem job;
    job.setZones(zones);
    world::JobConfig cfg;
    job.fuel_start(cfg);

    // Spawn the truck standing in the garage zone (lane 2, s 620..680).
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    const world::LaneSample gm = net.sampleLane(2, 450.0);
    st.x = gm.x;
    st.y = gm.y;
    st.yaw = gm.heading;

    world::BodyState body{};
    world::EngineBayState bay{};
    bay.condition[static_cast<int>(world::BayPart::Oil)] = 0.30;
    bay.condition[static_cast<int>(world::BayPart::AirFilter)] = 0.20;

    world::Weather weather = dryWeather();
    double moneyBefore = job.state().moneyEur;
    // Hood CLOSED: no session.
    {
        world::CockpitState cockpit{};
        world::CockpitView view{};
        sim::VehicleInputs in;
        for (int f = 0; f < 120; ++f) {
            job.step(net, weather, p, st, cockpit, view, body, bay, in,
                     1.0 / 60.0);
        }
    }
    EXPECT_TRUE(job.sessionPart() < 0); // nothing without an open hood
    // Hood OPEN: the mechanic gets to work, worst (air filter 0.20) first.
    body.open[static_cast<int>(world::BodyPart::Hood)] = 1.0;
    {
        world::CockpitState cockpit{};
        world::CockpitView view{};
        sim::VehicleInputs in;
        for (int f = 0; f < 60 * 12; ++f) { // 12 s: filter (3 s) + oil (4 s)
            job.step(net, weather, p, st, cockpit, view, body, bay, in,
                     1.0 / 60.0);
        }
    }
    EXPECT_NEAR(bay.condition[static_cast<int>(world::BayPart::AirFilter)],
                1.0, 1e-9);
    EXPECT_NEAR(bay.condition[static_cast<int>(world::BayPart::Oil)], 1.0,
                1e-9);
    EXPECT_TRUE(job.sessionPart() < 0); // bay healthy -> session over
    EXPECT_TRUE(job.state().moneyEur < moneyBefore); // parts were charged
}

AURA_TEST(wash_cleans_body_dirt_and_recharges) {
    world::RoadNetwork net;
    std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, err));
    std::vector<world::Zone> zones;
    EXPECT_TRUE(world::JobSystem::loadZones(
        rt::paths::resolveData("worlds/four_biome_loop.json"), zones, err));
    world::JobSystem job;
    job.setZones(zones);
    world::JobConfig cfg;
    job.fuel_start(cfg);
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    const world::LaneSample wm = net.sampleLane(2, 230.0); // wash lane2 200-260
    st.x = wm.x;
    st.y = wm.y;
    st.yaw = wm.heading;
    world::BodyState body{};
    body.dirt = 0.8;
    world::EngineBayState bay{};
    world::Weather weather = dryWeather();
    world::CockpitState cockpit{};
    world::CockpitView view{};
    sim::VehicleInputs in;
    const double before = job.state().moneyEur;
    for (int f = 0; f < 60; ++f) {
        job.step(net, weather, p, st, cockpit, view, body, bay, in,
                 1.0 / 60.0);
    }
    EXPECT_NEAR(body.dirt, 0.0, 1e-9);
    EXPECT_TRUE(job.state().moneyEur < before); // the wash was priced
}

AURA_TEST(paint_style_loads_from_vehicle_json) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/rigid_truck.json"), def, err));
    EXPECT_NEAR(def.style.paintRgb[0], 232.0, 1e-9);
    EXPECT_NEAR(def.style.paintRgb[1], 161.0, 1e-9);
    EXPECT_NEAR(def.style.paintRgb[2], 58.0, 1e-9);
    EXPECT_NEAR(def.style.metallic, 0.15, 1e-9);
}

AURA_TEST(bridge_body_bay_and_paint_exposed) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    // Toggle the hood via the shell protocol (edge-consumed).
    br.setBodyTargets(-1.0, -1.0, -1.0, -1.0, true, false, false, false);
    for (int f = 0; f < 60 * 6; ++f) {
        br.setPlayerInputsRaw(0.0, 0.0, 0.0);
        br.stepFrame(1.0 / 60.0);
    }
    EXPECT_NEAR(br.bodyPart(static_cast<int>(world::BodyPart::Hood)), 1.0,
                1e-6);
    EXPECT_TRUE(br.paintR() == 232 && br.paintG() == 161 && br.paintB() == 58);
    EXPECT_NEAR(br.bodyDirt(), 0.0, 1e-6); // standing still -> no dirt
    EXPECT_NEAR(br.bayCondition(static_cast<int>(world::BayPart::Oil)), 1.0,
                1e-6);
    EXPECT_NEAR(br.bayDerate(), 0.0, 1e-9);
}
