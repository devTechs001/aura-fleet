// Physical bounds for the fine-tuned Mercedes bus (AURA Obsidian Tourismo):
// the sim def must sit inside the researched Mercedes-Benz technical data —
// GO 250-8 PowerShift endpoints, RO 440 axle ratio, OM 470 torque shape
// (95% at 800 rpm, plateau, 335 kW class), decompression brake, coach aero.
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/sim/drivetrain.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/core/test.hpp"

#include <cmath>
#include <string>

using namespace aura;

namespace {

rt::VehicleDef loadTourismo() {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/mercedes_tourismo.json"), def, err));
    EXPECT_TRUE(err.empty());
    return def;
}

constexpr double kPi = 3.14159265358979323846;

} // namespace

AURA_TEST(tourismo_gearbox_matches_go250_8) {
    // Published GO 250-8 PowerShift: 6.57 in 1st to 0.63 in 8th (8+1),
    // progressive spacing; RO 440 drive axle at 3.583:1.
    const auto& dt = loadTourismo().params.drivetrain;
    EXPECT_TRUE(dt.gearRatios.size() == 8);
    EXPECT_TRUE(dt.gearRatios.front() >= 6.4 && dt.gearRatios.front() <= 6.7);
    EXPECT_TRUE(dt.gearRatios.back() >= 0.60 && dt.gearRatios.back() <= 0.66);
    for (std::size_t i = 1; i < dt.gearRatios.size(); ++i) {
        const double step = dt.gearRatios[i - 1] / dt.gearRatios[i];
        EXPECT_TRUE(step >= 1.20 && step <= 1.80); // progressive, no jump
    }
    EXPECT_TRUE(dt.reverseRatio > 5.5 && dt.reverseRatio < 8.5);
    EXPECT_NEAR(dt.finalDrive, 3.583, 0.01);
    // Ratio-limited governed top speed sits in the published coach class.
    const double vTopKmh = dt.maxRpm * 2.0 * kPi / 60.0 /
                           (dt.gearRatios.back() * dt.finalDrive) * 0.5218 * 3.6;
    EXPECT_TRUE(vTopKmh >= 130.0 && vTopKmh <= 145.0);
    // Economy cruise: 100 km/h in top gear sits in the OM 470 efficiency band.
    const double cruiseRpm = (100.0 / 3.6) / 0.5218 * dt.gearRatios.back() *
                             dt.finalDrive * 60.0 / (2.0 * kPi);
    EXPECT_TRUE(cruiseRpm >= 1000.0 && cruiseRpm <= 1300.0);
    // Shift strategy stays inside the power/torque plateaus.
    EXPECT_TRUE(dt.shiftUpRpm >= 1400.0 && dt.shiftUpRpm <= 1650.0);
    EXPECT_TRUE(dt.shiftDownRpm >= 950.0 && dt.shiftDownRpm <= 1150.0);
}

AURA_TEST(tourismo_torque_curve_matches_om470_shape) {
    // OM 470 Euro VI-E coach rating: 2200 Nm at 1100 rpm, 335 kW at 1600.
    // 95% of peak torque already at 800 rpm; plateau 950-1450; broad power.
    const auto& curve = loadTourismo().params.drivetrain.torqueCurve;
    double peakT = 0, peakP = 0;
    for (const auto& knot : curve) {
        peakT = std::max(peakT, knot.second);
        peakP = std::max(peakP, knot.second * knot.first * kPi / 30.0 / 1000.0);
    }
    EXPECT_NEAR(peakT, 2200.0, 2200.0 * 0.01);
    EXPECT_TRUE(peakP >= 325.0 && peakP <= 345.0);
    // Sample the piecewise curve the way the sim does.
    EXPECT_TRUE(sim::sampleTorqueCurve(loadTourismo().params.drivetrain, 800.0) >=
                0.95 * peakT);
    for (double rpm = 950.0; rpm <= 1450.0; rpm += 25.0) {
        EXPECT_TRUE(sim::sampleTorqueCurve(loadTourismo().params.drivetrain, rpm) >=
                    0.99 * peakT);
    }
    // Torque falls away past rated speed; no runaway power at the governor.
    EXPECT_TRUE(sim::sampleTorqueCurve(loadTourismo().params.drivetrain,
                                       loadTourismo().params.drivetrain.maxRpm) <
                0.95 * peakT);
}

AURA_TEST(tourismo_brake_and_aero_within_coach_class) {
    const auto& p = loadTourismo().params;
    // OM 470 three-stage decompression brake: up to 340 kW. The constant
    // model carries it as torque at max rpm.
    const double brakeKw = p.drivetrain.engineBrakeNm * p.drivetrain.maxRpm *
                           kPi / 30.0 / 1000.0;
    EXPECT_TRUE(brakeKw >= 300.0 && brakeKw <= 380.0);
    // Coach aerodynamics: Cd ~0.6-0.7 over the 2.55 x 3.68 m face.
    EXPECT_TRUE(p.CdA >= 5.5 && p.CdA <= 6.5);
    // Published circle pin (manufacturing convention 2*W/tan(delta)).
    const double circle = 2.0 * (p.a + p.b) / std::tan(p.maxSteerAngle);
    EXPECT_NEAR(circle, 21.428, 21.428 * 0.02);
    // 295/80 R 22.5 rolling radius.
    EXPECT_TRUE(p.wheelRadius > 0.51 && p.wheelRadius < 0.53);
}

AURA_TEST(tourismo_steady_turn_follows_steer_geometry) {
    // Dynamic bound: drive the sim at full steer and confirm the yaw
    // response settles on the bicycle-geometry circle.
    rt::VehicleDef def = loadTourismo();
    sim::VehicleParams p = def.params;
    sim::VehicleState st = sim::makeVehicleState(p);
    // Rolling start at 20 km/h.
    st.u = 20.0 / 3.6;
    double radius = 0;
    for (int i = 0; i < 2400; ++i) {
        sim::VehicleInputs in;
        in.throttle = st.u < 20.0 / 3.6 ? 0.25 : 0.06;
        in.brake = 0;
        in.steer = 1.0;
        sim::stepVehicle(p, st, in, 1.0 / 120.0);
        if (i == 2399) {
            EXPECT_TRUE(std::fabs(st.r) > 0.05);
            radius = st.u / std::fabs(st.r);
        }
    }
    const double circle = 2.0 * radius;
    EXPECT_TRUE(std::fabs(circle - 21.428) <= 21.428 * 0.08);
    // No side-slip runaway in a slow steady turn.
    EXPECT_TRUE(std::fabs(st.v) <= 1.2);
}
