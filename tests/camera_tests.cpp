// Phase 7.7 tests: camera rig (pure math from vehicle state) + the real
// sound events (pneumatic brake release, jake brake, bus/truck door hiss).
#include <algorithm>
#include <cmath>

#include "aura/core/test.hpp"
#include "world_fixture.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/sim/vehicle_params.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/camera_rig.hpp"
#include "aura/world/surfaces.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

// ------------------------------------------------------------ camera rig
AURA_TEST(camera_fov_widens_with_speed_and_caps) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    const world::CameraRigState slow = world::computeCameraRig(st, 0.2);
    EXPECT_NEAR(slow.fovAddDeg, 0.0, 1e-9);
    st.u = 28.0;
    const world::CameraRigState fast = world::computeCameraRig(st, 0.2);
    EXPECT_NEAR(fast.fovAddDeg, 12.0, 1e-9);
    st.u = 40.0; // beyond the cap speed: still 12 deg
    const world::CameraRigState capped = world::computeCameraRig(st, 0.2);
    EXPECT_NEAR(capped.fovAddDeg, 12.0, 1e-9);
    EXPECT_TRUE(capped.shake > slow.shake); // roughness x speed
}

AURA_TEST(camera_sway_and_lookahead_follow_g_and_velocity) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    st.u = 15.0;
    st.v = 1.5;  // sliding left
    st.ay = 4.5; // cornering force
    const world::CameraRigState rig = world::computeCameraRig(st, 0.1);
    // Lateral g leans the camera out of the turn (+ = left) — 4.5 m/s^2
    // pushes the sway to its 0.35 m cap.
    EXPECT_NEAR(rig.lateralSway, 0.35, 1e-9);
    // Head looks a fraction (0.45) toward the velocity direction:
    // atan2(1.5, 15) * 0.45 ~= 0.045 rad.
    EXPECT_NEAR(rig.lookAheadYaw, 0.045, 0.01);
    // Rolling sway follows the same sign.
    EXPECT_TRUE(rig.rollSway > 0.02);
    // Smooth values: brake dive at this state is zero (no longitudinal g).
    EXPECT_NEAR(rig.pitchBob, 0.0, 1e-12);
}

AURA_TEST(camera_pitch_bob_brake_dives_launch_lifts) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    st.ax = -5.0; // braking
    const world::CameraRigState braking = world::computeCameraRig(st, 0.0);
    EXPECT_NEAR(braking.pitchBob, 0.02, 1e-9); // nose dives (+0.02 cap value)
    st.ax = 2.5;                               // launch
    const world::CameraRigState launching =
        world::computeCameraRig(st, 0.0);
    EXPECT_NEAR(launching.pitchBob, -0.01, 1e-9);
    EXPECT_NEAR(launching.shake, 0.0, 1e-9); // smooth road, no slip
}

AURA_TEST(camera_shake_tracks_surface_roughness) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState st = sim::makeVehicleState(p);
    st.u = 20.0;
    const double asph = world::surfaceRoughness(world::SurfaceType::Asphalt);
    const double grav = world::surfaceRoughness(world::SurfaceType::Gravel);
    const world::CameraRigState smooth = world::computeCameraRig(st, asph);
    const world::CameraRigState rough = world::computeCameraRig(st, grav);
    EXPECT_TRUE(rough.shake > smooth.shake * 3.0);
    EXPECT_TRUE(rough.shake <= 1.0);
}

// -------------------------------------------------- real sound events
AURA_TEST(bridge_pneumatic_release_jake_brake_and_door_hiss) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        test::worldFixture("physics_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    EXPECT_TRUE(br.playerClass() == "truck");
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    bool sawRelease = false, sawJake = false, sawDoor = false;
    for (int f = 0; f < 60 * 40; ++f) {
        double th = 0.0, bk = 0.0;
        if (f >= 60 * 4 && f < 60 * 20) th = 1.0;       // rev up + shift
        if (f >= 60 * 20 && f < 60 * 23) bk = 0.6;      // real application
        // f >= 23 s: brake RELEASED (pneumatic hiss) + throttle off at revs
        // (jake brake engagement).
        if (f == 60 * 25) {
            br.setCockpitTargets(1.0, -1.0, -1.0, -1.0, -1, false, false,
                                 false); // door open (target edge)
        }
        br.setPlayerInputsRaw(th, bk, 0.0);
        br.stepFrame(1.0 / 60.0);
        for (int e = 0; e < br.audioEventCount(); ++e) {
            const std::string n = br.audioEventName(e);
            if (n == "air_brake_release") sawRelease = true;
            if (n == "jake_brake") sawJake = true;
            if (n == "door_air") sawDoor = true;
        }
        br.clearAudioEvents();
    }
    EXPECT_TRUE(sawRelease);
    EXPECT_TRUE(sawJake);
    EXPECT_TRUE(sawDoor);
}

AURA_TEST(coach_flavour_and_class_load_from_data) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/coach.json"), def, err));
    EXPECT_TRUE(def.vehicleClass == "coach");
    EXPECT_TRUE(def.params.audio.cylinders == 6);
    EXPECT_TRUE(def.params.audio.turbo);
    EXPECT_NEAR(def.params.audio.exhaustNote, 0.85, 1e-9);
}
