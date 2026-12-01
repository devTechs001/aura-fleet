// Phase-2 tests: Jolt world services (raycasts, patch mu), grade physics
// (static load shift, gradeability, descent behavior) and the drivetrain
// hill-descent gear policy.
#include <cmath>
#include <vector>

#include "aura/core/math.hpp"
#include "aura/core/test.hpp"
#include "aura/sim/grade_scenario.hpp"
#include "aura/sim/jolt_backend.hpp"
#include "aura/sim/vehicle_sim.hpp"

using namespace aura;

namespace {
constexpr double kRayY = 500.0;
constexpr double kRayMax = 520.0;
} // namespace

// ------------------------------------------------------------ world queries

AURA_TEST(jolt_flat_ground_raycast) {
    sim::jolt::JoltEnv env;
    sim::jolt::World world(env);
    sim::jolt::PatchSpec flat;
    flat.x0 = 0;
    flat.y0 = 0;
    flat.x1 = 200;
    flat.y1 = 0;
    flat.mu = 0.9;
    world.addPatch(flat);
    world.build();

    const sim::jolt::GroundHit h = world.raycastDown(50.0, kRayY, 0.0, kRayMax);
    EXPECT_TRUE(h.hit);
    EXPECT_NEAR(500.0 - h.distance, 0.0, 0.02); // top surface at y=0
    EXPECT_NEAR(h.normalY, 1.0, 1e-5);
    EXPECT_NEAR(std::fabs(h.normalX), 0.0, 1e-5);
    EXPECT_NEAR(h.mu, 0.9, 1e-9);

    double gy = -1;
    EXPECT_TRUE(world.groundHeight(120.0, 3.0, kRayMax, gy));
    EXPECT_NEAR(gy, 0.0, 0.02);

    // Miss beyond the patch: no hit expected at x=250.
    const sim::jolt::GroundHit miss = world.raycastDown(250.0, kRayY, 0.0, kRayMax);
    EXPECT_FALSE(miss.hit);
}

AURA_TEST(jolt_grade_raycast_and_slope) {
    sim::jolt::JoltEnv env;
    sim::jolt::World world(env);
    // Climb: from x=0 (y=0) to x=100 (y=6): 6% grade.
    sim::jolt::PatchSpec climb;
    climb.x0 = 0;
    climb.y0 = 0;
    climb.x1 = 100;
    climb.y1 = 6;
    climb.mu = 0.85;
    world.addPatch(climb);
    world.build();

    const sim::jolt::GroundHit h = world.raycastDown(50.0, kRayY, 0.0, kRayMax);
    EXPECT_TRUE(h.hit);
    EXPECT_NEAR(500.0 - h.distance, 3.0, 0.05); // 6% * 50 m = 3 m
    const double slope = sim::jolt::slopeFromNormal(h.normalX, h.normalY);
    EXPECT_NEAR(slope, std::atan(0.06), 1e-4); // climbing = positive slope

    // Descent: normal tilts the other way.
    sim::jolt::PatchSpec down;
    down.x0 = 100;
    down.y0 = 6;
    down.x1 = 200;
    down.y1 = 0;
    down.mu = 0.85;
    world.addPatch(down);
    world.build();
    const sim::jolt::GroundHit hd = world.raycastDown(150.0, kRayY, 0.0, kRayMax);
    EXPECT_TRUE(hd.hit);
    const double slopeDown = sim::jolt::slopeFromNormal(hd.normalX, hd.normalY);
    EXPECT_NEAR(slopeDown, -std::atan(0.06), 1e-4);
}

AURA_TEST(jolt_patch_mu_lookup) {
    sim::jolt::JoltEnv env;
    sim::jolt::World world(env);
    sim::jolt::PatchSpec a;
    a.x0 = 0;
    a.x1 = 50;
    a.mu = 0.35; // gravel
    sim::jolt::PatchSpec b;
    b.x0 = 50;
    b.x1 = 120;
    b.mu = 0.85; // asphalt
    world.addPatch(a);
    world.addPatch(b);
    world.build();

    EXPECT_NEAR(world.raycastDown(25.0, kRayY, 0.0, kRayMax).mu, 0.35, 1e-9);
    EXPECT_NEAR(world.raycastDown(75.0, kRayY, 0.0, kRayMax).mu, 0.85, 1e-9);
}

// ------------------------------------------------------------- grade physics

AURA_TEST(grade_static_load_shifts_rearward_when_climbing) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState flat = sim::makeVehicleState(p);
    sim::VehicleState climb = sim::makeVehicleState(p);
    climb.slopeAngle = std::atan(0.06);

    // Speed-hold drivers: with ax ~ 0 on both runs the dynamic transfer term
    // vanishes and the comparison isolates the STATIC slope shift
    // (m*g*sin(theta)*hcg/L ≈ 2.4 kN per axle for 6%).
    const auto hold = [](const sim::VehicleState& st) {
        sim::VehicleInputs in;
        in.throttle = std::clamp(0.3 + (15.0 - st.u) * 0.2, 0.0, 1.0);
        return in;
    };
    for (int i = 0; i < 25000; ++i) { // 25 s to reach the ~54 km/h cruise
        const sim::VehicleInputs inF = hold(flat);
        const sim::VehicleInputs inC = hold(climb);
        sim::stepVehicle(p, flat, inF, 0.001);
        sim::stepVehicle(p, climb, inC, 0.001);
    }
    EXPECT_NEAR(flat.u, 15.0, 2.5); // both runs settled cruising (P-hold droop ok)
    EXPECT_NEAR(climb.u, 15.0, 2.5);
    // Climbing moves static load rearward: front axle lightens.
    EXPECT_TRUE(climb.lastFz[0] < flat.lastFz[0]);
    EXPECT_TRUE(climb.lastFz[1] > flat.lastFz[1]);
    const double shift = flat.lastFz[0] - climb.lastFz[0];
    EXPECT_TRUE(shift > 1000.0 && shift < 4000.0);
}

AURA_TEST(drivetrain_hill_mode_downshifts_while_coasting_downhill) {
    sim::DrivetrainParams dp;
    sim::DrivetrainState ds;
    ds.gear = 9; // tall gear
    // Road speed ~60 km/h: front-axle omega such that roadRpm(9th) = 1230.
    const double ratio9 = dp.gearRatios[8];
    const double omega = 1230.0 * core::kTwoPi / (60.0 * ratio9 * dp.finalDrive);
    const double slope = -std::atan(0.06); // descending
    // Coasting down the grade must climb down toward the braking band.
    int guard = 0;
    for (int i = 0; i < 5000 && ds.gear > 7; ++i) { // 10 s budget
        sim::stepDrivetrain(dp, ds, omega, omega, 0.0, slope, false, 0.002);
        if (!ds.shifting) ++guard;
    }
    EXPECT_TRUE(ds.gear <= 8); // left the tall gear
    // Powered (throttle) on the same grade must NOT hill-downshift.
    sim::DrivetrainState ds2;
    ds2.gear = 9;
    for (int i = 0; i < 2500; ++i) {
        sim::stepDrivetrain(dp, ds2, omega, omega, 0.8, slope, false, 0.002);
    }
    EXPECT_TRUE(ds2.gear >= 9); // upshifts or holds, never hill-downshifts
}

AURA_TEST(grade_climb_six_percent_under_full_power) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    const sim::GradeMetrics m =
        sim::runGradeScenario(p, sim::defaultGradeProfile(), sim::GradeDriveOptions{});
    EXPECT_TRUE(m.reachedCrest);
    EXPECT_TRUE(m.minClimbSpeedKmh > 15.0);      // never bogs down on the 6%
    EXPECT_TRUE(m.minClimbSpeedKmh < 100.0);     // and is a real truck about it
    EXPECT_TRUE(m.endX > sim::gradeSegmentStartX(sim::defaultGradeProfile(), 2) + 100.0);
}

AURA_TEST(grade_descent_engine_brake_holds_safe_terminal_speed) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    const sim::GradeMetrics m =
        sim::runGradeScenario(p, sim::defaultGradeProfile(), sim::GradeDriveOptions{});
    EXPECT_TRUE(m.reachedCrest);
    // No runaway: overspeed protection + hill-mode downshift keep it bounded.
    EXPECT_TRUE(m.maxSpeedAfterCrestKmh < 95.0);
    // Engine brake alone settles to a plausible truck descent speed.
    EXPECT_TRUE(m.descentTerminalKmh > 15.0);
    EXPECT_TRUE(m.descentTerminalKmh < 80.0);
}

AURA_TEST(grade_descent_retarder_slower_than_engine_brake_only) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.drivetrain.retarderMaxNm = 3200.0; // typical hydraulic retarder

    sim::GradeDriveOptions ebOnly{};
    const sim::GradeMetrics eb = sim::runGradeScenario(p, sim::defaultGradeProfile(), ebOnly);

    sim::GradeDriveOptions withRet{};
    withRet.retarderLevel = 1.0;
    const sim::GradeMetrics ret = sim::runGradeScenario(p, sim::defaultGradeProfile(), withRet);

    EXPECT_TRUE(eb.descentTerminalKmh > 0);
    EXPECT_TRUE(ret.descentTerminalKmh > 0);
    EXPECT_TRUE(ret.descentTerminalKmh < eb.descentTerminalKmh - 5.0);
    EXPECT_TRUE(ret.maxSpeedAfterCrestKmh <= eb.maxSpeedAfterCrestKmh + 1.0);
}
