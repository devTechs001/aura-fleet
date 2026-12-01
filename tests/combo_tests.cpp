// Articulated-combination tests (Phase 3): fifth-wheel constraint physics,
// steady-state articulation vs the kinematic reference, off-tracking,
// emergent jackknife at the grip limit, reverse-gear behaviour including the
// reverse instability, and telemetry plumbing.
#include <cmath>
#include <cstdio>
#include <functional>

#include "aura/core/fixed_step.hpp"
#include "aura/core/math.hpp"
#include "aura/core/test.hpp"
#include "aura/sim/combo_vehicle.hpp"
#include "aura/sim/drivetrain.hpp"
#include "aura/sim/trailer_params.hpp"
#include "aura/sim/vehicle_sim.hpp"

using namespace aura;

namespace {

constexpr double kSimHz = 1000.0;
constexpr double kKmh = 1.0 / 3.6;

sim::CombinationParams comboParams() {
    sim::CombinationParams p;
    p.tractor = sim::defaultRigidTruck();
    p.trailer = sim::defaultSemitrailer();
    p.hitchCh = p.tractor.b; // kingpin over the rear axle line (typical 6x4)
    return p;
}

struct ComboResult {
    sim::CombinationState st;
};

ComboResult runCombo(const sim::CombinationParams& p, double duration,
                     const std::function<void(double, sim::CombinationInputs&,
                                              sim::CombinationState&)>& driver) {
    ComboResult out;
    out.st = sim::makeCombinationState(p);
    core::FixedStepClock clock(kSimHz);
    for (double t = 0.0; t < duration; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            sim::CombinationInputs in;
            driver(out.st.tractor.time, in, out.st);
            sim::stepCombination(p, out.st, in, dt);
        });
    }
    return out;
}

// Accelerate to uTarget then hold approximately (smooth P-controller).
auto cruiseTo(double uTargetMs, double holdThrottle) {
    return [uTargetMs, holdThrottle](double, sim::CombinationInputs& in,
                                     const sim::CombinationState& s) {
        in.tractor.throttle =
            s.tractor.u < uTargetMs
                ? std::clamp((uTargetMs - s.tractor.u) * 0.4, 0.0, 1.0)
                : holdThrottle;
    };
}

// Off-tracking: hitch path radius minus trailer-axle path radius (>= 0 in
// steady forward cornering; the trailer axle tracks INSIDE the hitch path).
double offTracking(const sim::CombinationState& s, const sim::CombinationParams& p) {
    const double ch = p.hitchCh;
    const double u = s.tractor.u;
    const double r = s.tractor.r;
    if (std::fabs(r) < 1e-4) {
        return 0.0;
    }
    const double vh = s.tractor.v - r * ch;
    const double ut = u * std::cos(s.beta) + vh * std::sin(s.beta);
    const double rT = r + s.betaRate;
    if (std::fabs(rT) < 1e-4 || (u * ut < 0.0)) {
        return 0.0;
    }
    const double rHitch = u / r;
    const double rAxle = ut / rT;
    return rHitch - rAxle;
}

} // namespace

// ----------------------------------------------------------------- reverse

AURA_TEST(drivetrain_reverse_engages_and_releases) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::DrivetrainState st;
    // Spin the wheels as if rolling forward so gear 1 is engaged first.
    sim::stepDrivetrain(p.drivetrain, st, 30.0, 30.0, 0.3, 0.0, false, 0.001);
    EXPECT_TRUE(st.gear >= 1);

    sim::stepDrivetrain(p.drivetrain, st, 0.0, 0.0, 0.4, 0.0, true, 0.001);
    EXPECT_TRUE(st.gear == -1);
    EXPECT_TRUE(st.wheelTorque < 0.0);          // pushes the vehicle backwards
    EXPECT_TRUE(st.rpm >= p.drivetrain.idleRpm); // |omega| based, engine above idle

    sim::stepDrivetrain(p.drivetrain, st, 0.0, 0.0, 0.4, 0.0, false, 0.001);
    EXPECT_TRUE(st.gear == 1); // leaving reverse re-engages first gear
}

// ------------------------------------------------------------------ combo

AURA_TEST(combo_straight_line_stability) {
    const sim::CombinationParams p = comboParams();
    const ComboResult r =
        runCombo(p, 40.0, cruiseTo(50.0 * kKmh, 0.15));
    EXPECT_NEAR(core::radToDeg(r.st.beta), 0.0, 1.0);
    EXPECT_TRUE(r.st.jackknifeEvents == 0);
    EXPECT_TRUE(std::fabs(r.st.hitchFy) < 3000.0);
    EXPECT_TRUE(r.st.tractor.u > 45.0 * kKmh && r.st.tractor.u < 58.0 * kKmh);
}

AURA_TEST(combo_steady_articulation_tracks_kinematics) {
    const sim::CombinationParams p = comboParams();
    // Light and moderate steady steering at 50 km/h (well inside the grip
    // limit). The dynamic articulation must track the kinematic reference
    // within +-30% (dynamic cornering adds a few percent of body slip).
    for (const double steer : {0.04, 0.06}) {
        const ComboResult r = runCombo(p, 45.0, [&](double t, sim::CombinationInputs& in,
                                                     const sim::CombinationState& s) {
            if (t < 18.0) {
                cruiseTo(50.0 * kKmh, 0.0)(t, in, s);
            } else {
                in.tractor.steer = steer;
                in.tractor.throttle = 0.35;
            }
        });
        const double beta = core::radToDeg(r.st.beta);
        const double kin =
            core::radToDeg(sim::steadyStateArticulation(r.st.tractor.u, r.st.tractor.r,
                                                        p.tractor.b, p.hitchCh,
                                                        p.trailer.hitchToAxleM));
        EXPECT_TRUE(beta < 0.0); // trailer trails to the right of a left turn
        EXPECT_NEAR(beta / kin, 1.0, 0.30);
        EXPECT_TRUE(r.st.jackknifeEvents == 0);
    }
}

AURA_TEST(combo_off_tracking_positive_and_scaled) {
    const sim::CombinationParams p = comboParams();
    auto corner = [&](double steer) {
        return runCombo(p, 45.0, [&](double t, sim::CombinationInputs& in,
                                     const sim::CombinationState& s) {
            if (t < 18.0) {
                cruiseTo(50.0 * kKmh, 0.0)(t, in, s);
            } else {
                in.tractor.steer = steer;
                in.tractor.throttle = 0.35;
            }
        });
    };
    const ComboResult light = corner(0.04);
    const ComboResult moderate = corner(0.06);
    const double offLight = offTracking(light.st, p);
    const double offModerate = offTracking(moderate.st, p);
    // The trailer axle cuts inside the hitch path; the cut grows with steer.
    EXPECT_TRUE(offLight > 0.05 && offLight < 0.8);
    EXPECT_TRUE(offModerate > offLight + 0.05);
    EXPECT_TRUE(offModerate < 1.2);
}

AURA_TEST(combo_jackknife_emerges_at_grip_limit) {
    const sim::CombinationParams p = comboParams();
    // 8.6 deg of steer at 50 km/h demands more lateral grip than the loaded
    // rear axle can supply: the combination spins and the articulation passes
    // the jackknife angle - an EMERGENT event, not a scripted one.
    const ComboResult r = runCombo(p, 35.0, [&](double t, sim::CombinationInputs& in,
                                                 const sim::CombinationState& s) {
        if (t < 18.0) {
            cruiseTo(50.0 * kKmh, 0.0)(t, in, s);
        } else {
            in.tractor.steer = 0.15;
            in.tractor.throttle = 0.35;
        }
    });
    EXPECT_TRUE(r.st.jackknifeEvents >= 1);
    EXPECT_TRUE(std::fabs(core::radToDeg(r.st.beta)) > 45.0);
}

AURA_TEST(combo_reverse_articulation_direction_and_growth) {
    const sim::CombinationParams p = comboParams();
    auto reverseRun = [&](double meters, double steer) {
        ComboResult out;
        out.st = sim::makeCombinationState(p);
        core::FixedStepClock clock(kSimHz);
        const double x0 = out.st.tractor.x;
        double backed = 0.0;
        for (double t = 0.0; t < 90.0 && backed < meters; t += 1.0 / 60.0) {
            clock.advance(1.0 / 60.0);
            clock.tick([&](double dt) {
                sim::CombinationInputs in;
                in.tractor.reverse = true;
                in.tractor.steer = steer;
                in.tractor.throttle = out.st.tractor.u < -2.0 ? 0.0 : 0.5;
                sim::stepCombination(p, out.st, in, dt);
            });
            backed = std::fabs(out.st.tractor.x - x0);
        }
        return out;
    };
    const ComboResult r3 = reverseRun(12.0, 0.03);
    EXPECT_TRUE(r3.st.tractor.drivetrain.gear == -1);
    EXPECT_TRUE(r3.st.tractor.u < 0.0);
    // Steering while reversing swings the trailer; articulation grows with
    // steer input and the sign is consistent (negative per convention).
    const double b3 = core::radToDeg(r3.st.beta);
    EXPECT_TRUE(b3 < -1.0 && b3 > -12.0);
    const ComboResult r6 = reverseRun(12.0, 0.06);
    EXPECT_TRUE(core::radToDeg(r6.st.beta) < b3 - 1.0);
}

AURA_TEST(combo_reverse_instability_grows_with_distance) {
    const sim::CombinationParams p = comboParams();
    auto reverseRun = [&](double meters) {
        ComboResult out;
        out.st = sim::makeCombinationState(p);
        core::FixedStepClock clock(kSimHz);
        const double x0 = out.st.tractor.x;
        double backed = 0.0;
        for (double t = 0.0; t < 90.0 && backed < meters; t += 1.0 / 60.0) {
            clock.advance(1.0 / 60.0);
            clock.tick([&](double dt) {
                sim::CombinationInputs in;
                in.tractor.reverse = true;
                in.tractor.steer = 0.03;
                in.tractor.throttle = out.st.tractor.u < -2.0 ? 0.0 : 0.5;
                sim::stepCombination(p, out.st, in, dt);
            });
            backed = std::fabs(out.st.tractor.x - x0);
        }
        return out;
    };
    const double b12 = std::fabs(core::radToDeg(reverseRun(12.0).st.beta));
    const double b24 = std::fabs(core::radToDeg(reverseRun(24.0).st.beta));
    // Kinematic (stable) reversing would articulate linearly with distance;
    // the real unstable pole grows exponentially: 2x the distance must more
    // than double the articulation.
    EXPECT_TRUE(b12 > 1.0);
    EXPECT_TRUE(b24 > 2.0 * b12);
}

AURA_TEST(combo_telemetry_capture_and_writer) {
    const sim::CombinationParams p = comboParams();
    const ComboResult r = runCombo(p, 25.0, [&](double t, sim::CombinationInputs& in,
                                                 const sim::CombinationState& s) {
        if (t < 15.0) {
            cruiseTo(50.0 * kKmh, 0.0)(t, in, s);
        } else {
            in.tractor.steer = 0.04;
            in.tractor.throttle = 0.35;
        }
    });
    sim::ComboTelemetryRow row;
    sim::captureComboTelemetry(r.st, row);
    EXPECT_NEAR(row.betaDeg, core::radToDeg(r.st.beta), 1e-9);
    EXPECT_NEAR(row.hitchFy, r.st.hitchFy, 1e-9);
    EXPECT_NEAR(row.u, r.st.tractor.u, 1e-9);
    sim::ComboCsvWriter csv("/tmp/combo_test_telemetry.csv");
    EXPECT_TRUE(csv.ok());
    csv.write(row);
}
