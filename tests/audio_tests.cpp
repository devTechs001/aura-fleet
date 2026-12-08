// Phase 7.6 tests: audio flavours — layered engine model (cylinder-aware
// firing, harmonics, turbo/intake/clatter, gear whine), road noise per
// surface, event one-shot queue, flavour parsing from vehicle JSON.
#include <algorithm>
#include <cmath>

#include "aura/core/test.hpp"
#include "world_fixture.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/sim/telemetry.hpp"
#include "aura/sim/vehicle_params.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/audio_model.hpp"
#include "aura/world/engine_start.hpp"
#include "aura/world/cockpit.hpp"
#include "aura/world/surfaces.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(firing_hz_follows_cylinder_count) {
    sim::VehicleParams p6 = sim::defaultRigidTruck(); // 6-cyl default
    sim::VehicleParams p8 = sim::defaultRigidTruck();
    p8.audio.cylinders = 8;
    sim::VehicleState st = sim::makeVehicleState(p6);
    st.drivetrain.rpm = 1200.0;
    st.drivetrain.gear = 1;
    const world::AudioMix m6 =
        world::computeAudioMix(st, world::CockpitState{}, p6);
    const world::AudioMix m8 =
        world::computeAudioMix(st, world::CockpitState{}, p8);
    EXPECT_NEAR(m6.engine.firingHz, 1200.0 / 60.0 * 3.0, 1e-9);
    EXPECT_NEAR(m8.engine.firingHz, 1200.0 / 60.0 * 4.0, 1e-9);
    // Governor clamp still applies (audio never over-revs).
    sim::VehicleState spinning = sim::makeVehicleState(p6);
    spinning.drivetrain.rpm = 9000.0; // wheelspin
    spinning.drivetrain.gear = 1;
    const world::AudioMix ms =
        world::computeAudioMix(spinning, world::CockpitState{}, p6);
    EXPECT_NEAR(ms.engine.firingHz, p6.drivetrain.maxRpm / 60.0 * 3.0, 1e-9);
}

// Research anchors (docs/research/engine_firing_frequency.md §2): the exact
// 4-stroke firing rate f = rpm/60 * cyl/2 must land on the measured bands.
AURA_TEST(firing_rate_anchors_land_on_measured_bands) {
    struct Anchor {
        double rpm;
        int cyl;
        double hz;
    };
    const Anchor anchors[] = {
        {600.0, 6, 30.0},   // idle, 3rd order
        {700.0, 6, 35.0},   // idle resonance band
        {900.0, 6, 45.0},   // 3rd order band
        {1100.0, 6, 55.0},  // 3rd order band
        {1200.0, 6, 60.0},
        {1500.0, 6, 75.0},
        {1800.0, 6, 90.0},  // accel band
        {1500.0, 5, 62.5},  // Scania DC09 i5 firing
        {750.0, 6, 37.5},   // MAN D2676 idle
    };
    for (const Anchor& a : anchors) {
        sim::VehicleParams p = sim::defaultRigidTruck();
        p.audio.cylinders = a.cyl;
        sim::VehicleState st = sim::makeVehicleState(p);
        st.drivetrain.rpm = a.rpm;
        st.drivetrain.gear = 1;
        const world::AudioMix m =
            world::computeAudioMix(st, world::CockpitState{}, p);
        EXPECT_NEAR(m.engine.firingHz, a.hz, 1e-9);
    }
    // Double firing (6th order on an i6) at 1300 rpm -> the 130 Hz band.
    EXPECT_NEAR(1300.0 / 60.0 * 6.0, 130.0, 1e-9);
    // The fixed resonance bands the order lines excite.
    EXPECT_NEAR(world::kEngineResonanceBands[0], 35.0, 1e-9);
    EXPECT_NEAR(world::kEngineResonanceBands[1], 45.0, 1e-9);
    EXPECT_NEAR(world::kEngineResonanceBands[2], 55.0, 1e-9);
    EXPECT_NEAR(world::kEngineResonanceBands[3], 80.0, 1e-9);
    EXPECT_NEAR(world::kEngineResonanceBands[4], 118.0, 1e-9);
    EXPECT_NEAR(world::kEngineResonanceBands[5], 130.0, 1e-9);
}

// Idle boom / Jake rapping / gear-mesh rattle gates (research ledger §2/§4).
AURA_TEST(idle_resonance_jake_and_shift_rattle_gates) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    // Idle 620 rpm light load: firing meets the 35 Hz band -> resonance on.
    sim::VehicleState id = sim::makeVehicleState(p);
    id.drivetrain.rpm = 620.0;
    id.drivetrain.gear = 1;
    id.u = 0.0;
    const world::AudioMix mi =
        world::computeAudioMix(id, world::CockpitState{}, p);
    EXPECT_TRUE(mi.engine.idleResonanceGain > 0.6);
    // Overrun at 1500 rpm while rolling: compression-release rapping on.
    sim::VehicleState ov = sim::makeVehicleState(p);
    ov.drivetrain.rpm = 1500.0;
    ov.drivetrain.gear = 4;
    ov.u = 15.0;
    const world::AudioMix mo =
        world::computeAudioMix(ov, world::CockpitState{}, p);
    EXPECT_TRUE(mo.engine.jakeRapGain > 0.4);
    EXPECT_TRUE(mo.engine.idleResonanceGain < 0.1);
    // Same rpm on torque: the rapping disappears (load kills it).
    ov.drivetrain.wheelTorque = 200000.0;
    const world::AudioMix ml =
        world::computeAudioMix(ov, world::CockpitState{}, p);
    EXPECT_TRUE(ml.engine.jakeRapGain < 0.1);
    // Shift rattle: only with the clutch open (shifting / neutral).
    EXPECT_TRUE(mo.shiftRattle < 0.05);
    ov.drivetrain.shifting = true;
    const world::AudioMix ms =
        world::computeAudioMix(ov, world::CockpitState{}, p);
    EXPECT_TRUE(ms.shiftRattle > 0.3);
}

// Per-gear whine: GMF = teeth * rpm / 60, distinct pitch in every gear.
AURA_TEST(gear_whine_pitch_is_exact_and_distinct_per_gear) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    double prev = 0.0;
    for (int g = 1; g <= 8; ++g) {
        sim::VehicleState st = sim::makeVehicleState(p);
        st.drivetrain.gear = g;
        st.drivetrain.rpm = 1500.0;
        const double ratio = p.drivetrain.gearRatios[g - 1];
        st.omega[1] = st.drivetrain.rpm * (2.0 * 3.14159265358979323846 / 60.0) /
                      (ratio * p.drivetrain.finalDrive);
        st.u = st.omega[1] * p.wheelRadius;
        const world::AudioMix m =
            world::computeAudioMix(st, world::CockpitState{}, p);
        EXPECT_NEAR(m.gearWhineHz,
                    1500.0 / 60.0 * world::kMeshTeethPerGear[g - 1], 0.5);
        EXPECT_TRUE(m.gearWhineHz > prev); // distinct, rising pitch
        prev = m.gearWhineHz;
    }
}

// Telemetry columns carry the exact physics (firing + per-gear whine Hz).
AURA_TEST(telemetry_firing_and_whine_columns_follow_formula) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.audio.cylinders = 6;
    sim::VehicleState st = sim::makeVehicleState(p);
    st.drivetrain.rpm = 1500.0;
    st.drivetrain.gear = 3;
    sim::VehicleTelemetryRow row{};
    sim::captureVehicleTelemetry(st, row, &p);
    EXPECT_NEAR(row.firingHz, 75.0, 1e-9); // 1500 rpm i6 -> 75 Hz
    EXPECT_NEAR(row.gearWhineHz,
                1500.0 / 60.0 * world::kMeshTeethPerGear[2], 1e-9);
}

// Ignition/shutdown rpm timeline (research ledger
// docs/research/engine_ignition_shutdown_sound.md §4): no steps, no negative
// rpm, exact endpoints - the smoothness contract behind "not sudden".
AURA_TEST(engine_start_profile_is_smooth_and_bounded) {
    using P = world::EngineStartProfile;
    // Crank: starter speed with a compression wobble that fades into the
    // catch (C0 join), bounded at every point of the window.
    EXPECT_NEAR(P::crankRpm(0.0), 190.0, 1e-9);
    for (double t = 0.0; t <= 1.3; t += 0.01) {
        const double r = P::crankRpm(t);
        EXPECT_TRUE(r >= 150.0 && r <= 230.0);
    }
    // Run-down: exactly entry rpm at the fuel cut, exactly 0 rpm with no
    // residual at the halt, never negative, never a crack-scale step.
    EXPECT_NEAR(P::runDownRpm(600.0, P::kStopS), 600.0, 18.0); // wobble bound
    EXPECT_NEAR(P::runDownRpm(600.0, 0.0), 0.0, 1e-9);
    double prev = -1e9;
    for (double t = 0.0; t <= P::kStopS; t += 0.002) {
        const double r = P::runDownRpm(600.0, t);
        EXPECT_TRUE(r >= 0.0);
        if (prev > -1e8) EXPECT_TRUE(std::fabs(r - prev) < 25.0);
        prev = r;
    }
    // Any entry rpm: endpoint exactness and non-negativity hold.
    for (double entry : {120.0, 400.0, 900.0, 1800.0}) {
        EXPECT_NEAR(P::runDownRpm(entry, 0.0), 0.0, 1e-9);
        EXPECT_TRUE(P::runDownRpm(entry, P::kStopS) >= 0.0);
    }
    // Catch flare: +420 rpm convex hump, exact base at both ends.
    EXPECT_NEAR(P::flareTargetRpm(600.0, P::kFlareS), 600.0, 1e-6);
    EXPECT_NEAR(P::flareTargetRpm(600.0, 0.0), 600.0, 1e-6);
    EXPECT_NEAR(P::flareTargetRpm(600.0, P::kFlareS * 0.5), 1020.0, 1e-6);
}

AURA_TEST(engine_layers_track_load_rpm_and_flavour) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.audio.turbo = true;
    sim::VehicleState st = sim::makeVehicleState(p);
    st.drivetrain.rpm = 1900.0;
    st.drivetrain.gear = 5;
    st.drivetrain.wheelTorque = 150000.0; // heavy load
    const world::AudioMix loaded =
        world::computeAudioMix(st, world::CockpitState{}, p);
    EXPECT_TRUE(loaded.engine.load > 0.4);
    // Turbo spool: load x revs.
    EXPECT_TRUE(loaded.turboGain > 0.4);
    // Intake + clatter present, bounded.
    EXPECT_TRUE(loaded.intakeGain > 0.2);
    EXPECT_TRUE(loaded.clatterGain > 0.15);
    EXPECT_TRUE(loaded.clatterGain <= 0.31);
    // Harmonic bank: fundamental loudest, monotonically decaying.
    for (int k = 1; k < 5; ++k) {
        EXPECT_TRUE(loaded.engine.harmonics[k] <
                    loaded.engine.harmonics[k - 1]);
    }
    // No turbo in the flavour -> no turbo layer.
    sim::VehicleParams pNA = sim::defaultRigidTruck();
    pNA.audio.turbo = false;
    const world::AudioMix na =
        world::computeAudioMix(st, world::CockpitState{}, pNA);
    EXPECT_NEAR(na.turboGain, 0.0, 1e-12);
}

AURA_TEST(gear_whine_tracks_wheel_speed_and_stops_at_standstill) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    st.drivetrain.gear = 3;
    st.drivetrain.rpm = 1500.0;
    const double ratio = p.drivetrain.gearRatios[2];
    // Rolling in 3rd at ~8 m/s.
    st.u = 8.0;
    st.omega[1] = st.u / p.wheelRadius;
    const world::AudioMix moving =
        world::computeAudioMix(st, world::CockpitState{}, p);
    EXPECT_TRUE(moving.gearWhineGain > 0.0);
    EXPECT_NEAR(moving.gearWhineHz,
                std::fabs(st.omega[1]) * ratio * p.drivetrain.finalDrive *
                    world::kMeshTeethPerGear[2] / (2.0 * 3.14159265358979323846),
                1.0);
    // Standing still: no whine (mesh silent).
    st.u = 0.0;
    st.omega[1] = 0.0;
    const world::AudioMix still =
        world::computeAudioMix(st, world::CockpitState{}, p);
    EXPECT_NEAR(still.gearWhineGain, 0.0, 1e-12);
}

AURA_TEST(road_noise_differs_per_surface_and_rain) {
    // Sett rumbles harder than asphalt.
    const world::RoadNoise asphalt =
        world::computeRoadNoise(world::SurfaceType::Asphalt, 15.0, 0.0);
    const world::RoadNoise sett =
        world::computeRoadNoise(world::SurfaceType::Sett, 15.0, 0.0);
    const world::RoadNoise gravel =
        world::computeRoadNoise(world::SurfaceType::Gravel, 15.0, 0.0);
    EXPECT_TRUE(sett.roughness > asphalt.roughness);
    EXPECT_TRUE(gravel.roughness > sett.roughness);
    EXPECT_TRUE(gravel.gain > asphalt.gain);
    // Rain hiss on smooth roads only.
    const world::RoadNoise wetAsphalt =
        world::computeRoadNoise(world::SurfaceType::Asphalt, 15.0, 0.8);
    const world::RoadNoise wetGravel =
        world::computeRoadNoise(world::SurfaceType::Gravel, 15.0, 0.8);
    EXPECT_TRUE(wetAsphalt.gain > asphalt.gain);
    EXPECT_NEAR(wetGravel.gain, gravel.gain, 1e-12);
    // Standstill: silent.
    const world::RoadNoise stopped =
        world::computeRoadNoise(world::SurfaceType::Sett, 0.0, 0.0);
    EXPECT_NEAR(stopped.gain, 0.0, 1e-12);
}

AURA_TEST(bridge_events_fire_and_clear) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        test::worldFixture("physics_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    bool sawShift = false;
    bool sawAirBrake = false;
    for (int f = 0; f < 60 * 30; ++f) {
        // Wait out the loading hold, accelerate hard, then brake to a stop:
        // gear_shift events on the way up, air_brake_release at the stop.
        double th = 0.0, bk = 0.0;
        if (f >= 60 * 4 && f < 60 * 22) {
            th = 1.0;
        }
        if (f >= 60 * 22 && f < 60 * 26) {
            bk = 1.0;
        }
        br.setPlayerInputsRaw(th, bk, 0.0);
        br.stepFrame(1.0 / 60.0);
        for (int e = 0; e < br.audioEventCount(); ++e) {
            const std::string n = br.audioEventName(e);
            if (n == "gear_shift") sawShift = true;
            if (n == "air_brake_release") sawAirBrake = true;
        }
        br.clearAudioEvents();
    }
    EXPECT_TRUE(sawShift);
    EXPECT_TRUE(sawAirBrake);
    EXPECT_TRUE(br.audioEventCount() == 0);
}

AURA_TEST(flavour_parses_from_vehicle_json) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/rigid_truck.json"), def, err));
    EXPECT_TRUE(def.params.audio.cylinders == 6);
    EXPECT_TRUE(def.params.audio.turbo);
    EXPECT_NEAR(def.params.audio.exhaustNote, 0.9, 1e-9);
}


AURA_TEST(engine_audio_load_is_gear_invariant_and_not_overrun) {
    const auto p = sim::defaultRigidTruck();
    auto st = sim::makeVehicleState(p);
    double peak = 0.0;
    for (const auto& knot : p.drivetrain.torqueCurve) peak = std::max(peak, knot.second);
    for (int gear : {1, 3, 6}) {
        st.drivetrain.gear = gear;
        st.drivetrain.wheelTorque = 0.35 * peak * p.drivetrain.gearRatios[gear - 1] * p.drivetrain.finalDrive * p.drivetrain.efficiency;
        EXPECT_NEAR(world::computeAudioMix(st, {}, p).engine.load, 0.35, 1e-8);
        st.drivetrain.wheelTorque = -st.drivetrain.wheelTorque;
        EXPECT_NEAR(world::computeAudioMix(st, {}, p).engine.load, 0.0, 1e-9);
    }
    st.drivetrain.gear = -1;
    st.drivetrain.wheelTorque = -0.4 * peak * p.drivetrain.reverseRatio * p.drivetrain.finalDrive * p.drivetrain.efficiency;
    EXPECT_NEAR(world::computeAudioMix(st, {}, p).engine.load, 0.4, 1e-8);
    st.u = 10.0;st.omega[1] = 20.0;st.drivetrain.gear = 0;
    EXPECT_NEAR(world::computeAudioMix(st, {}, p).engine.load, 0.0, 1e-9);
    EXPECT_NEAR(world::computeAudioMix(st, {}, p).gearWhineGain, 0.0, 1e-9);
    st.drivetrain.gear = 2;st.drivetrain.shifting = true;
    EXPECT_NEAR(world::computeAudioMix(st, {}, p).gearWhineGain, 0.0, 1e-9);
}

AURA_TEST(reverse_audio_only_squeals_while_slowing_and_has_wind) {
    const auto p = sim::defaultRigidTruck();auto st = sim::makeVehicleState(p);
    world::CockpitState cockpit;cockpit.windowLeft = 1.0;
    st.u = -12.0;st.ax = -4.0;
    EXPECT_NEAR(world::computeAudioMix(st, cockpit, p).brakeGain, 0.0, 1e-9);
    st.ax = 4.0;
    EXPECT_TRUE(world::computeAudioMix(st, cockpit, p).brakeGain > 0.0);
    EXPECT_TRUE(world::computeAudioMix(st, cockpit, p).windGain > 0.0);
}
