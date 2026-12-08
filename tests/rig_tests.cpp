// Phase 7.8 tests: vehicle body rig — bus/coach first. Casing + parts at
// attachment points parsed from the vehicle JSON, mechanical state (holds,
// mirror fold), impact damage (mirror break, windscreen crack, panel dents),
// and the generic introspection getters the shell renders from.
#include <algorithm>
#include <cmath>

#include "aura/core/test.hpp"
#include "aura/core/fixed_step.hpp"
#include "world_fixture.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/world/vehicle_rig.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(coach_rig_parses_bus_layout) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/coach.json"), def, err));
    const world::VehicleRig& rig = def.rig;
    EXPECT_NEAR(rig.length, 12.2, 1e-9);
    EXPECT_NEAR(rig.width, 2.55, 1e-9);
    EXPECT_TRUE(rig.enginePosition == "rear");
    EXPECT_TRUE(rig.engineModel == "D2676LOH");
    EXPECT_NEAR(rig.engineDisplacementL, 12.8, 1e-9);
    EXPECT_TRUE(rig.seats == 53);
    // Bus layout: 2 doors, 2 mirrors, 2 holds, 4 wheels, windscreen, screens.
    EXPECT_TRUE(rig.countKind(world::RigKind::Door) == 2);
    EXPECT_TRUE(rig.countKind(world::RigKind::Mirror) == 2);
    EXPECT_TRUE(rig.countKind(world::RigKind::Hold) == 2);
    EXPECT_TRUE(rig.countKind(world::RigKind::Wheel) == 4);
    EXPECT_TRUE(rig.countKind(world::RigKind::Windscreen) == 1);
    EXPECT_TRUE(rig.countKind(world::RigKind::Screen) == 2);
    EXPECT_TRUE(rig.countKind(world::RigKind::Panel) >= 3);
    // Dashboard cluster carries the dual air gauges a coach must have.
    bool air1 = false, air2 = false;
    for (const std::string& i : rig.instruments) {
        if (i == "air1") air1 = true;
        if (i == "air2") air2 = true;
    }
    EXPECT_TRUE(air1 && air2);
}

AURA_TEST(tourismo_m3_has_six_visual_wheels_at_published_axle_datums) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/mercedes_tourismo.json"), def, err));
    EXPECT_NEAR(def.rig.length, 13.115, 1e-9);
    EXPECT_TRUE(def.rig.countKind(world::RigKind::Wheel) == 6);
    int front = 0, drive = 0, tag = 0;
    for (const world::RigPart& p : def.rig.parts) {
        if (p.kind != world::RigKind::Wheel) continue;
        if (p.name.find("wheel_front_") == 0) { ++front; EXPECT_NEAR(p.x, 10.225, 1e-9); }
        else if (p.name.find("wheel_rear_") == 0) { ++drive; EXPECT_NEAR(p.x, 4.135, 1e-9); }
        else if (p.name.find("wheel_tag_") == 0) { ++tag; EXPECT_NEAR(p.x, 2.785, 1e-9); }
    }
    EXPECT_TRUE(front == 2 && drive == 2 && tag == 2);
}

AURA_TEST(rig_attachment_points_inside_shell) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/coach.json"), def, err));
    const world::VehicleRig& rig = def.rig;
    for (const world::RigPart& p : rig.parts) {
        // Anchor inside the casing footprint (mirrors protrude on arms,
        // surface-mounted sheets sit a hair proud of the half-width).
        const double over =
            (p.kind == world::RigKind::Mirror) ? 0.4 : 0.05;
        EXPECT_TRUE(p.x >= -over && p.x <= rig.length + over);
        EXPECT_TRUE(std::fabs(p.y) <= rig.width * 0.5 + over);
        EXPECT_TRUE(p.w >= 0.0 && p.h >= 0.0);
        // Doors sit flush on the sides (wheels are tucked inboard).
        if (p.kind == world::RigKind::Door)
            EXPECT_TRUE(std::fabs(std::fabs(p.y) - rig.width * 0.5) < 0.15);
    }
    // Windscreen is the forward-most glazing.
    double maxX = 0.0;
    for (const world::RigPart& p : rig.parts)
        if (p.kind == world::RigKind::Windscreen) maxX = std::max(maxX, p.x);
    EXPECT_TRUE(maxX > rig.length - 1.0);
}

AURA_TEST(holds_slew_to_latched_targets) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/coach.json"), def, err));
    world::VehicleRig rig = def.rig;
    world::RigCommands cmds;
    cmds.holdTarget[0] = 1.0;
    world::RigView v = world::stepRig(rig, cmds, 0.5); // 0.5 s
    EXPECT_NEAR(v.holdOpen[0], 0.45, 1e-9); // 0.9/s slew
    for (int i = 0; i < 5; ++i) v = world::stepRig(rig, cmds, 0.5);
    EXPECT_NEAR(v.holdOpen[0], 1.0, 1e-9);
    // Latch: no target change -> stays.
    v = world::stepRig(rig, world::RigCommands{}, 0.5);
    EXPECT_NEAR(v.holdOpen[0], 1.0, 1e-9);
}

AURA_TEST(mirror_fold_toggles_and_slews_as_a_set) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/coach.json"), def, err));
    world::VehicleRig rig = def.rig;
    world::RigCommands cmds;
    cmds.toggleMirrorFold = true;
    world::RigView v = world::stepRig(rig, cmds, 0.3);
    EXPECT_NEAR(v.mirrorFold, 0.24, 0.02); // 0.8/s slew from 0 -> 1
    EXPECT_NEAR(rig.mirrorFoldTarget, 1.0, 1e-9); // latched
    // All mirrors move together (single rocker switch).
    for (const world::RigPart& p : rig.parts)
        if (p.kind == world::RigKind::Mirror)
            EXPECT_NEAR(p.state, v.mirrorFold, 1e-9);
    for (int i = 0; i < 8; ++i)
        v = world::stepRig(rig, world::RigCommands{}, 0.3);
    EXPECT_NEAR(v.mirrorFold, 1.0, 1e-9);
    cmds.toggleMirrorFold = true;
    v = world::stepRig(rig, cmds, 0.3); // target back to 0
    EXPECT_TRUE(v.mirrorFold < 0.9);
}

AURA_TEST(impact_breaks_mirror_cracks_glass_dents_panels) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/coach.json"), def, err));
    world::VehicleRig rig = def.rig;
    const double s1 = world::rigImpact(rig, 10.0);
    EXPECT_TRUE(s1 > 0.5);
    int broken = 0;
    double crack = 0.0, dent = 0.0;
    for (const world::RigPart& p : rig.parts) {
        if (p.kind == world::RigKind::Mirror && p.broken) ++broken;
        if (p.kind == world::RigKind::Windscreen) crack = p.state;
        if (p.kind == world::RigKind::Panel) dent = std::max(dent, p.state);
    }
    EXPECT_TRUE(broken == 1); // one mirror per impact
    EXPECT_TRUE(crack > 0.2); // 0.35 * severity(10 m/s = 0.67)
    EXPECT_TRUE(dent > 0.05);
    (void)world::rigImpact(rig, 8.0);
    broken = 0;
    for (const world::RigPart& p : rig.parts)
        if (p.kind == world::RigKind::Mirror && p.broken) ++broken;
    EXPECT_TRUE(broken == 2); // second impact takes the other side
    // Crack caps at shatter.
    for (int i = 0; i < 10; ++i) (void)world::rigImpact(rig, 12.0);
    for (const world::RigPart& p : rig.parts)
        if (p.kind == world::RigKind::Windscreen)
            EXPECT_NEAR(p.state, 1.0, 1e-9);
    // Reset restores (wash & repair).
    world::rigReset(rig);
    for (const world::RigPart& p : rig.parts) {
        EXPECT_TRUE(!p.broken);
        if (p.kind == world::RigKind::Panel) EXPECT_NEAR(p.state, 0.0, 1e-9);
    }
}

AURA_TEST(bridge_introspection_matches_rig_and_renders) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        test::worldFixture("physics_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 2, true, err));
    EXPECT_TRUE(br.playerClass() == "coach");
    EXPECT_TRUE(std::string(br.enginePosition()) == "rear");
    EXPECT_TRUE(br.seatCount() == 53);
    EXPECT_TRUE(br.bodyPartCount() == 17); // coach rig size
    // Spot-check part 0 and kind-name mapping.
    EXPECT_TRUE(std::string(br.bodyPartKind(0)) == "panel");
    EXPECT_TRUE(std::string(br.bodyPartAttach(0)) == "welded");
    EXPECT_TRUE(std::string(br.bodyPartMaterial(0)) == "painted");
    // Drive with door hiss + hold open: introspection reflects state.
    br.setHoldTarget(0, 1.0);
    br.setPlayerInputsRaw(0.0, 0.0, 0.0);
    for (int f = 0; f < 90; ++f) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.holdOpen(0) > 0.9);
    int holdIdx = -1;
    for (int i = 0; i < br.bodyPartCount(); ++i)
        if (std::string(br.bodyPartKind(i)) == "hold") {
            holdIdx = i;
            break; // first hold = the one targeted (holdOpen(0))
        }
    EXPECT_TRUE(holdIdx >= 0);
    EXPECT_TRUE(br.bodyPartState(holdIdx) > 0.9);
}

AURA_TEST(truck_rig_front_engine_defaults_for_missing_rig) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/rigid_truck.json"), def, err));
    EXPECT_TRUE(def.rig.enginePosition == "front");
    EXPECT_TRUE(def.rig.countKind(world::RigKind::Wheel) == 4);
    EXPECT_TRUE(def.rig.countKind(world::RigKind::Door) == 2);
    // A definition without a rig section keeps struct defaults (empty parts).
    rt::VehicleDef bare;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/journey_midibus.json"), bare,
        err));
    EXPECT_TRUE(bare.rig.parts.empty());
    EXPECT_NEAR(bare.rig.length, 10.5, 1e-9);
    EXPECT_TRUE(bare.rig.casing == "safari_midibus");
    EXPECT_TRUE(bare.rig.cabinFlavour == "safari_shuttle");
    EXPECT_TRUE(bare.rig.dashFlavour == "modern_blue_mfd");
}

AURA_TEST(all_14_vehicle_casings_cabins_and_dashboards_load_cleanly) {
    struct Expected {
        const char* file;
        const char* cls;
        const char* casing;
        const char* axle;
        const char* cabin;
        const char* dash;
        const char* engPos;
        int minSeats;
    };
    static const Expected kAll[] = {
        {"vehicles/coach.json", "coach", "touring_coach", "6x2", "continental_teal", "coach_glass_cockpit", "rear", 53},
        {"vehicles/mercedes_tourismo.json", "coach", "mercedes_tourismo", "6x2", "obsidian_cognac", "assembled_coach_live", "rear", 55},
        {"vehicles/scania_touring.json", "coach", "scania_touring", "6x2", "executive_blue", "coach_glass_cockpit", "rear", 59},
        {"vehicles/speed_coach.json", "coach", "stealth_coach", "6x2", "vip_onyx", "coach_glass_cockpit", "rear", 48},
        {"vehicles/city_bus.json", "bus", "city_transit", "4x2", "urban_transit", "coach_glass_cockpit", "rear", 39},
        {"vehicles/isuzu_mv123.json", "bus", "isuzu_bus", "4x2", "safari_shuttle", "modern_blue_mfd", "front", 62},
        {"vehicles/journey_midibus.json", "bus", "safari_midibus", "4x2", "safari_shuttle", "modern_blue_mfd", "front", 29},
        {"vehicles/rigid_truck.json", "truck", "actros_mp4_giga", "4x2", "truck_ergonomic", "heavy_truck_midi", "front", 3},
        {"vehicles/actros_mp4.json", "truck", "actros_mp4_giga", "4x2", "truck_ergonomic", "heavy_truck_midi", "cab_over", 2},
        {"vehicles/scania_r730.json", "truck", "scania_s_nextgen", "4x2", "truck_ergonomic", "heavy_truck_midi", "cab_over", 3},
        {"vehicles/daf_xf.json", "truck", "daf_xf_space", "4x2", "truck_ergonomic", "heavy_truck_midi", "cab_over", 2},
        {"vehicles/renault_t.json", "truck", "renault_t_high", "4x2", "truck_ergonomic", "heavy_truck_midi", "cab_over", 3},
        {"vehicles/man_tgx.json", "truck", "man_tgx_euro6", "4x2", "truck_ergonomic", "heavy_truck_midi", "cab_over", 3},
        {"vehicles/sleeper_tractor.json", "truck", "sleeper_6x4", "6x4", "truck_ergonomic", "heavy_truck_midi", "cab_over", 2},
        {"vehicles/retro_classic.json", "truck", "retro_classic", "4x2", "luxury_wood_leather", "luxury_walnut_chrono", "front", 3},
        {"vehicles/crane_utility.json", "truck", "crane_mobile", "8x4", "crane_ecos", "crane_dual_ecos", "mid", 2},
        {"vehicles/luxury_cruiser.json", "car", "luxury_sedan", "4x2", "luxury_wood_leather", "modern_blue_mfd", "front", 5},
        {"vehicles/mercedes_amg_gt.json", "car", "sport_fastback", "4x2", "vip_onyx", "modern_blue_mfd", "front", 4},
        {"vehicles/isuzu_mux.json", "car", "suv_4x4", "4x2", "luxury_wood_leather", "modern_blue_mfd", "front", 7},
    };
    for (const auto& e : kAll) {
        rt::VehicleDef def;
        std::string err;
        EXPECT_TRUE(rt::loadVehicleDef(
            rt::paths::resolveData(e.file), def, err));
        EXPECT_TRUE(def.vehicleClass == e.cls);
        EXPECT_TRUE(def.rig.casing == e.casing);
        EXPECT_TRUE(def.rig.axleLayout == e.axle);
        EXPECT_TRUE(def.rig.cabinFlavour == e.cabin);
        EXPECT_TRUE(def.rig.dashFlavour == e.dash);
        EXPECT_TRUE(def.rig.enginePosition == e.engPos);
        EXPECT_TRUE(def.rig.seats == e.minSeats);
        EXPECT_TRUE(!def.liveries.empty());
        // Verify bridge loads and exposes casing, axle, cabin, and dash flavours.
        engine::SimLoopBridge br;
        EXPECT_TRUE(br.loadWorld(
            test::worldFixture("physics_loop.json"),
            rt::paths::resolveData(e.file), 1, true, err));
        EXPECT_TRUE(std::string(br.shellCasing()) == e.casing);
        EXPECT_TRUE(std::string(br.axleLayout()) == e.axle);
        EXPECT_TRUE(std::string(br.dashFlavour()) == e.dash);
        EXPECT_TRUE(std::string(br.enginePosition()) == e.engPos);
    }
    // Verify 8x4 mobile crane specifically carries 8 wheels in its rig.
    rt::VehicleDef crane;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/crane_utility.json"), crane, err));
    EXPECT_TRUE(crane.rig.countKind(world::RigKind::Wheel) == 8);
}

AURA_TEST(bridge_forward_and_reverse_wheel_roll_and_gear_modes) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        test::worldFixture("physics_loop.json"),
        rt::paths::resolveData("vehicles/mercedes_amg_gt.json"), 0, true, err));
    // Release handbrake and accelerate forward in Auto D.
    br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
    br.setGearMode(1);
    br.setPlayerInputsRaw(0.85, 0.0, 0.0);
    for (int f = 0; f < 90; ++f) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.playerSpeed() > 2.0);
    EXPECT_TRUE(br.playerRollOmega() > 4.0);
    EXPECT_TRUE(br.dashboard().gear >= 1);

    // Brake to a stop, shift into Reverse (-1), and accelerate backward.
    br.setPlayerInputsRaw(0.0, 1.0, 0.0);
    for (int f = 0; f < 120; ++f) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(std::fabs(br.playerSpeed()) < 0.2);

    br.setGearMode(-1);
    br.setPlayerInputsRaw(0.75, 0.0, 0.0);
    for (int f = 0; f < 90; ++f) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.dashboard().gear == -1);
    EXPECT_TRUE(br.playerSpeed() < -1.0);
    EXPECT_TRUE(br.playerRollOmega() < -2.0);
}


AURA_TEST(bridge_neutral_free_rev_with_park_holds_and_door_interlocks) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        test::worldFixture("physics_loop.json"),
        rt::paths::resolveData("vehicles/mercedes_tourismo.json"), 0, true, err));
    br.setGearMode(0);
    br.setPlayerInputsRaw(0.8, 0.0, 0.0);
    for (int f=0;f<180;++f) br.stepFrame(1.0/60.0);
    EXPECT_TRUE(br.dashboard().handbrakeOn);
    // Strong free-rev at 0.8 throttle, bounded by the fitted engine's
    // governor (the OM 470 coach runs a 1650 rpm cut at the plateau end).
    EXPECT_TRUE(br.playerTrueRpm() > 0.8 * br.playerMaxRpm());
    EXPECT_TRUE(br.playerTrueRpm()<=br.playerMaxRpm());
    EXPECT_NEAR(br.playerWheelTorque(),0.0,1e-9);
    EXPECT_NEAR(br.playerSpeed(),0.0,0.01);
    br.setCockpitTargets(1, -1, -1, -1, -1, false, false, false);
    for (int f=0;f<240;++f) br.stepFrame(1.0/60.0);
    EXPECT_NEAR(br.playerTrueRpm(),br.playerIdleRpm(),2.0);
    EXPECT_NEAR(br.playerSpeed(),0.0,0.01);
}


AURA_TEST(bridge_current_coach_brakes_stop_in_both_travel_directions) {
    for (const int mode : {1, -1}) {
        engine::SimLoopBridge br;
        std::string err;
        EXPECT_TRUE(br.loadWorld(
            test::worldFixture("physics_loop.json"),
            rt::paths::resolveData("vehicles/mercedes_tourismo.json"), 0, true, err));
        br.setGearMode(0);
        br.stepFrame(1.0/60.0);
        br.setCockpitTargets(-1, -1, -1, -1, -1, false, false, true);
        br.setGearMode(mode); // includes N -> R with no D detour
        br.setPlayerInputsRaw(0.7, 0.0, 0.0);
        for (int f=0;f<180;++f) br.stepFrame(1.0/60.0);
        EXPECT_TRUE(br.playerSpeed()*mode>1.0);
        br.setPlayerInputsRaw(0.0,1.0,0.0);
        for (int f=0;f<480;++f) br.stepFrame(1.0/60.0);
        EXPECT_TRUE(br.gearMode()==mode);
        EXPECT_NEAR(br.playerSpeed(),0.0,0.02);
        EXPECT_NEAR(br.playerRollOmega(),0.0,0.05);
        // Continuing to hold brake cannot launch the coach in either direction.
        for (int f=0;f<120;++f) br.stepFrame(1.0/60.0);
        EXPECT_NEAR(br.playerSpeed(),0.0,0.02);
    }
}

AURA_TEST(current_coach_parked_steering_cannot_spin_or_translate_body) {
    rt::VehicleDef def;std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(rt::paths::resolveData("vehicles/mercedes_tourismo.json"),def,err));
    for(const double demand : {-360.0,360.0}){
        auto s=sim::makeVehicleState(def.params);s.drivetrain.gear=0;
        sim::VehicleInputs in;in.steer=demand;
        for(int i=0;i<5000;++i)sim::stepVehicle(def.params,s,in,.001);
        EXPECT_NEAR(s.x,0.0,1e-10);EXPECT_NEAR(s.y,0.0,1e-10);
        EXPECT_NEAR(s.yaw,0.0,1e-10);EXPECT_NEAR(s.r,0.0,1e-10);
        EXPECT_NEAR(std::fabs(s.steerAngle),def.params.maxSteerAngle,1e-9);
    }
}

AURA_TEST(current_coach_contact_frame_turns_reverse_in_opposite_yaw_direction) {
    rt::VehicleDef def;std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(rt::paths::resolveData("vehicles/mercedes_tourismo.json"),def,err));
    for(const double direction : {-1.0,1.0}){
        auto s=sim::makeVehicleState(def.params);s.drivetrain.gear=0;s.u=direction*3.0;
        s.omega[0]=s.omega[1]=s.u/def.params.wheelRadius;
        sim::VehicleInputs in;in.steer=.45;
        for(int i=0;i<500;++i)sim::stepVehicle(def.params,s,in,.001);
        EXPECT_TRUE(s.r*direction>.005);
        EXPECT_TRUE(s.u*direction>2.0);
        EXPECT_TRUE(std::fabs(s.yaw)<.2);
    }
}

AURA_TEST(current_coach_acceleration_coast_and_brake_have_physical_bounds) {
    rt::VehicleDef def;std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(rt::paths::resolveData("vehicles/mercedes_tourismo.json"),def,err));
    for(const bool reverse : {false,true}){
        auto s=sim::makeVehicleState(def.params);sim::VehicleInputs in;in.reverse=reverse;in.throttle=.55;
        double maxAccel=0;
        for(int i=0;i<6000;++i){sim::stepVehicle(def.params,s,in,.001);maxAccel=std::max(maxAccel,std::fabs(s.ax));}
        const double launch=std::fabs(s.u);
        EXPECT_TRUE(launch>2.0&&launch<20.0);EXPECT_TRUE(maxAccel<6.0);
        in.throttle=0;
        for(int i=0;i<1000;++i)sim::stepVehicle(def.params,s,in,.001);
        EXPECT_TRUE(std::fabs(s.u)<launch);
        in.brake=1;
        for(int i=0;i<8000;++i)sim::stepVehicle(def.params,s,in,.001);
        EXPECT_NEAR(s.u,0.0,.02);EXPECT_NEAR(s.omega[0],0.0,.05);EXPECT_NEAR(s.omega[1],0.0,.05);
        for(int i=0;i<2000;++i)sim::stepVehicle(def.params,s,in,.001);
        EXPECT_NEAR(s.u,0.0,.02);
    }
}

AURA_TEST(current_coach_single_actuator_reaches_pedals_without_cascaded_delay) {
    rt::VehicleDef def;std::string err;
    const auto vehicle=rt::paths::resolveData("vehicles/mercedes_tourismo.json");
    EXPECT_TRUE(rt::loadVehicleDef(vehicle,def,err));
    const auto& feel=def.params.controls;
    EXPECT_NEAR(feel.throttleRateUp,3.0,1e-9);
    EXPECT_NEAR(feel.throttleRateDown,16.0,1e-9);
    EXPECT_NEAR(feel.brakeRateUp,12.0,1e-9);
    EXPECT_NEAR(feel.brakeRateDown,20.0,1e-9);
    engine::SimLoopBridge br;
    EXPECT_TRUE(br.loadWorld(test::worldFixture("physics_loop.json"),vehicle,0,true,err));
    // Match the bridge's existing per-frame 1 kHz quantization without adding
    // a second actuator or baking the former 8 units/s tune into the test.
    core::FixedStepClock clock(1000.0);double stepSeconds=0;
    clock.advance(1.0/60);clock.tick([&](double dt){stepSeconds+=dt;});
    EXPECT_TRUE(stepSeconds>0);
    br.setPlayerInputs(1,0,0);
    double elapsed=0;
    for(int i=0;i<22;++i){
        br.stepFrame(1.0/60);elapsed+=stepSeconds;
        EXPECT_NEAR(br.smoothedThrottle(),std::min(1.0,feel.throttleRateUp*elapsed),1e-9);
        if(i==7)EXPECT_TRUE(br.smoothedThrottle()<.5); // deliberate progressive pull-away
    }
    EXPECT_NEAR(br.smoothedThrottle(),1.0,1e-9);
    // Lifting and braking remain prompt; verify every step, not just the end.
    br.setPlayerInputs(0,1,0);elapsed=0;
    for(int i=0;i<6;++i){
        br.stepFrame(1.0/60);elapsed+=stepSeconds;
        EXPECT_NEAR(br.smoothedThrottle(),std::max(0.0,1.0-feel.throttleRateDown*elapsed),1e-9);
        EXPECT_NEAR(br.smoothedBrake(),std::min(1.0,feel.brakeRateUp*elapsed),1e-9);
    }
    EXPECT_NEAR(br.smoothedThrottle(),0.0,1e-9);
    EXPECT_NEAR(br.smoothedBrake(),1.0,1e-9);
}
