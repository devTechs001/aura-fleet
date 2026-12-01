// Phase 7.8 tests: vehicle body rig — bus/coach first. Casing + parts at
// attachment points parsed from the vehicle JSON, mechanical state (holds,
// mirror fold), impact damage (mirror break, windscreen crack, panel dents),
// and the generic introspection getters the shell renders from.
#include <algorithm>
#include <cmath>

#include "aura/core/test.hpp"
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
        rt::paths::resolveData("worlds/four_biome_loop.json"),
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
}
