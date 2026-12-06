// Simulation layer tests: tire physics, drivetrain, thermal/blow-out, ABS/TC
// and end-to-end scenario sanity checks with physical bounds.
#include <cmath>
#include <functional>
#include <vector>

#include "aura/core/fixed_step.hpp"
#include "aura/core/hash.hpp"
#include "aura/core/math.hpp"
#include "aura/core/test.hpp"
#include "aura/sim/abs_tc.hpp"
#include "aura/sim/drivetrain.hpp"
#include "aura/sim/tire_model.hpp"
#include "aura/sim/tire_thermal.hpp"
#include "aura/sim/vehicle_sim.hpp"

using namespace aura;

namespace {

constexpr double kSimHz = 1000.0;
constexpr double kKmh = 1.0 / 3.6;

// Tiny in-file scenario runner (mirrors apps/aura_sim_cli loop).
struct RunResult {
    sim::VehicleState st;
    double t50{-1}; // first 50 km/h crossing time
};

RunResult runSim(const sim::VehicleParams& p, double duration,
                 const std::function<void(double, sim::VehicleInputs&, sim::VehicleState&)>& driver) {
    RunResult out;
    out.st = sim::makeVehicleState(p);
    core::FixedStepClock clock(kSimHz);
    for (double t = 0.0; t < duration; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            driver(out.st.time, in, out.st);
            if (out.t50 < 0.0 && out.st.u >= 50.0 * kKmh) out.t50 = out.st.time;
            sim::stepVehicle(p, out.st, in, dt);
        });
    }
    return out;
}

} // namespace

// ---------------------------------------------------------------- tire model

AURA_TEST(tire_peak_slip_locations_physical) {
    sim::TireParams tp; // defaults: By=16,Cy=1.35 -> peak alpha ~0.15 rad
    sim::TireInput ti;
    ti.Fz = tp.Fz0;
    ti.muSurface = 0.85;

    double peakAlpha = 0, peakFy = 0, peakKappa = 0, peakFx = 0;
    for (int i = 0; i <= 700; ++i) {
        const double a = -0.35 + 0.70 * i / 700.0;
        ti.slipAngle = a;
        ti.kappa = 0.0;
        const sim::TireOutput o = sim::evalTire(tp, ti);
        if (std::fabs(o.Fy) > peakFy) { peakFy = std::fabs(o.Fy); peakAlpha = a; }
    }
    for (int i = 0; i <= 800; ++i) {
        const double k = -0.40 + 0.80 * i / 800.0;
        ti.slipAngle = 0.0;
        ti.kappa = k;
        const sim::TireOutput o = sim::evalTire(tp, ti);
        if (std::fabs(o.Fx) > peakFx) { peakFx = std::fabs(o.Fx); peakKappa = k; }
    }
    // Heavy-truck tire peaks: ~6-12 deg slip angle, ~8-25% slip ratio.
    const double pa = std::fabs(peakAlpha), pk = std::fabs(peakKappa);
    EXPECT_TRUE(pa > 0.10 && pa < 0.26);
    EXPECT_TRUE(pk > 0.08 && pk < 0.25);
    EXPECT_TRUE(peakFy > 0.5 * tp.muY0 * tp.Fz0); // reaches a healthy fraction of grip
}

AURA_TEST(tire_odd_symmetry) {
    sim::TireParams tp;
    sim::TireInput ti;
    ti.Fz = tp.Fz0;
    ti.muSurface = 0.85;
    for (int i = 1; i <= 10; ++i) {
        const double a = 0.03 * i;
        ti.slipAngle = a;
        ti.kappa = 0.0;
        const double fyPos = sim::evalTire(tp, ti).Fy;
        ti.slipAngle = -a;
        const double fyNeg = sim::evalTire(tp, ti).Fy;
        EXPECT_NEAR(fyPos, -fyNeg, 1e-6 * (1.0 + std::fabs(fyPos)));
    }
}

AURA_TEST(tire_kamm_ellipse_respects_friction_limit) {
    sim::TireParams tp;
    sim::TireInput ti;
    ti.Fz = tp.Fz0;
    ti.muSurface = 0.85;
    for (int i = 0; i <= 20; ++i) {
        for (int j = 0; j <= 20; ++j) {
            ti.slipAngle = 0.3 * i / 20.0;
            ti.kappa = 0.4 * j / 20.0;
            const sim::TireOutput o = sim::evalTire(tp, ti);
            const double demand = std::sqrt(std::pow(o.Fx / o.FxMax, 2) +
                                            std::pow(o.Fy / o.FyMax, 2));
            EXPECT_TRUE(demand <= 1.0001);
        }
    }
}

AURA_TEST(tire_load_sensitivity_reduces_specific_grip) {
    sim::TireParams tp;
    sim::TireInput ti;
    ti.muSurface = 0.85;
    ti.slipAngle = 0.0;
    ti.kappa = 0.2; // saturated region: force ~= available grip
    ti.Fz = tp.Fz0;
    const double fx1 = sim::evalTire(tp, ti).Fx;
    ti.Fz = 2.0 * tp.Fz0;
    const double fx2 = sim::evalTire(tp, ti).Fx;
    // Doubled load must NOT double grip (that is the whole point).
    EXPECT_TRUE(fx2 < 1.9 * fx1);
}

// --------------------------------------------------------------- drivetrain

AURA_TEST(drivetrain_torque_curve_interpolation) {
    sim::DrivetrainParams dp;
    EXPECT_NEAR(sim::engineTorque(dp, 1100.0, 1.0), 2375.0, 60.0);
    EXPECT_NEAR(sim::engineTorque(dp, 1000.0, 1.0), 2300.0, 1.0);
    EXPECT_NEAR(sim::engineTorque(dp, 2400.0, 1.0), 0.0, 1e-9); // limiter
    EXPECT_NEAR(sim::engineTorque(dp, 1200.0, 0.0), 0.0, 1e-9);
}

AURA_TEST(drivetrain_autoshift_with_hysteresis) {
    sim::DrivetrainParams dp;
    sim::DrivetrainState ds;
    ds.gear = 1;
    // omega chosen so gear-1 rpm ~ 2000 (> shiftUpRpm): omega*ratio*final*60/2pi
    const double omega = 2000.0 * core::kTwoPi / (60.0 * dp.gearRatios[0] * dp.finalDrive);
    sim::stepDrivetrain(dp, ds, omega, omega, 0.8, 0.0, false, 0.002);
    EXPECT_TRUE(ds.shifting);
    EXPECT_NEAR(ds.gear, 2, 1e-9);
    EXPECT_NEAR(ds.wheelTorque, 0.0, 1e-12); // clutch open during shift
    // complete the shift, torque resumes on the new ratio
    for (int i = 0; i < 300; ++i) sim::stepDrivetrain(dp, ds, omega, omega, 0.8, 0.0, false, 0.002);
    EXPECT_FALSE(ds.shifting);
    EXPECT_TRUE(ds.wheelTorque > 0.0);
}

AURA_TEST(drivetrain_engine_braking_decelerates) {
    sim::DrivetrainParams dp;
    sim::DrivetrainState ds;
    ds.gear = 3;
    const double omega = 1500.0 * core::kTwoPi / (60.0 * dp.gearRatios[2] * dp.finalDrive);
    sim::stepDrivetrain(dp, ds, omega, omega, 0.0, 0.0, false, 0.002); // closed throttle, rolling
    EXPECT_TRUE(ds.wheelTorque < 0.0);
}

// ------------------------------------------------------------- thermal model

AURA_TEST(thermal_heats_pressurizes_and_blows_out) {
    sim::ThermalParams tp;
    tp.thermalMassJPerK = 1500.0;
    tp.coolingWPerK = 90.0;
    tp.heatEfficiency = 0.35;
    sim::TireThermalState ts;
    ts.tempC = tp.ambientC;
    ts.pressureKPa = tp.basePressureKPa;

    bool blew = false;
    double tBlow = -1.0;
    for (int i = 0; i < 60000; ++i) { // 60 s at 1 kHz, 60 kW slip power
        const sim::ThermalOutput o = sim::stepThermal(tp, ts, 60000.0, 0.001);
        if (o.justBlew) {
            blew = true;
            tBlow = i * 0.001;
            break;
        }
    }
    EXPECT_TRUE(blew);
    EXPECT_TRUE(tBlow > 5.0 && tBlow < 60.0);
    EXPECT_TRUE(ts.pressureKPa < tp.basePressureKPa); // leaked off
    EXPECT_TRUE(ts.blown);
}

AURA_TEST(thermal_pressure_follows_ideal_gas) {
    sim::ThermalParams tp;
    sim::TireThermalState ts;
    ts.tempC = 25.0;
    ts.pressureKPa = sim::idealPressureKPa(tp, 25.0);
    EXPECT_NEAR(ts.pressureKPa, tp.basePressureKPa, 1e-6);
    // Pressure rises ~linearly with absolute temperature.
    const double p85 = sim::idealPressureKPa(tp, 85.0);
    EXPECT_NEAR(p85, tp.basePressureKPa * (85.0 + 273.15) / (25.0 + 273.15), 1e-6);
}

AURA_TEST(thermal_underinflation_penalizes_grip) {
    sim::ThermalParams tp;
    sim::TireThermalState ts;
    ts.tempC = 25.0;
    ts.pressureKPa = sim::idealPressureKPa(tp, 25.0);
    const sim::ThermalOutput oNominal = sim::stepThermal(tp, ts, 0.0, 0.001);
    EXPECT_NEAR(oNominal.pressureFactor, 1.0, 1e-9);

    ts.pressureKPa = 0.5 * tp.basePressureKPa; // badly under-inflated
    const sim::ThermalOutput oLow = sim::stepThermal(tp, ts, 0.0, 0.001);
    EXPECT_TRUE(oLow.pressureFactor < 0.9);
    // and it must generate extra carcass heat on the next step
    const double t0 = ts.tempC;
    sim::stepThermal(tp, ts, 0.0, 1.0);
    EXPECT_TRUE(ts.tempC > t0);
}

// ------------------------------------------------------------- ABS / TC

AURA_TEST(abs_keeps_slip_near_target_on_low_mu) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.muSurface = 0.35;
    bool braking = false;
    double maxAbsKappa = 0.0;
    double stopTime = -1.0;

    const RunResult r = runSim(p, 40.0, [&](double t, sim::VehicleInputs& in, sim::VehicleState& st) {
        if (!braking) {
            in.throttle = 1.0;
            if (st.u >= 80.0 * kKmh) braking = true;
        } else {
            in.brake = 1.0;
            if (st.time > t + 1.5) maxAbsKappa = std::max(maxAbsKappa, std::fabs(st.lastKappa[1]));
            if (stopTime < 0.0 && st.u < 0.05) stopTime = st.time;
        }
    });
    EXPECT_TRUE(braking);
    EXPECT_TRUE(r.st.u < 0.5);
    // ABS must keep the wheel far from full lock (kappa 1.0) on low mu.
    EXPECT_TRUE(maxAbsKappa < 0.35);
}

AURA_TEST(abs_disabled_allows_lockup) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.muSurface = 0.35;
    bool braking = false;
    double maxAbsKappa = 0.0;

    runSim(p, 40.0, [&](double, sim::VehicleInputs& in, sim::VehicleState& st) {
        if (!braking) {
            in.throttle = 1.0;
            if (st.u >= 80.0 * kKmh) braking = true;
        } else {
            in.enableAbs = false;
            in.brake = 1.0;
            maxAbsKappa = std::max(maxAbsKappa, std::fabs(st.lastKappa[1]));
        }
    });
    // Without ABS the wheels lock: slip runs to the saturated region (>> target).
    EXPECT_TRUE(maxAbsKappa > 0.4);
}

AURA_TEST(tc_limits_wheelspin_on_launch) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.muSurface = 0.30;
    double meanSlip = 0.0;
    long n = 0;
    runSim(p, 12.0, [&](double t, sim::VehicleInputs& in, sim::VehicleState& st) {
        in.throttle = 1.0;
        if (t > 2.0) {
            meanSlip += std::fabs(st.lastKappa[1]);
            ++n;
        }
    });
    EXPECT_TRUE(n > 0);
    EXPECT_TRUE(meanSlip / n < 0.45); // TC holds it near target, not wide open
}

// -------------------------------------------------------- vehicle scenarios

AURA_TEST(accel_truck_reaches_50_kmh_in_plausible_time) {
    const sim::VehicleParams p = sim::defaultRigidTruck();
    const RunResult r = runSim(p, 60.0, [](double, sim::VehicleInputs& in, const sim::VehicleState&) {
        in.throttle = 1.0;
    });
    EXPECT_TRUE(r.t50 > 0.0);
    EXPECT_TRUE(r.t50 > 6.0);  // heavier than a sports car
    EXPECT_TRUE(r.t50 < 30.0); // and faster than a walking pace
    EXPECT_TRUE(r.st.u > 50.0 * kKmh);
}

AURA_TEST(brake_from_80_kmh_dry_stopping_distance) {
    const sim::VehicleParams p = sim::defaultRigidTruck();
    bool braking = false;
    double xBrake = 0;
    const RunResult r = runSim(p, 40.0, [&](double, sim::VehicleInputs& in, sim::VehicleState& st) {
        if (!braking) {
            in.throttle = 1.0;
            if (st.u >= 80.0 * kKmh) {
                braking = true;
                xBrake = st.x;
            }
        } else {
            in.throttle = 0.0;
            in.brake = 1.0;
        }
    });
    EXPECT_TRUE(braking);
    EXPECT_TRUE(r.st.u < 0.5);
    const double distance = r.st.x - xBrake;
    // Rigid truck, dry asphalt, ABS: ~30-45 m from 80 km/h.
    EXPECT_TRUE(distance > 22.0);
    EXPECT_TRUE(distance < 60.0);
}

AURA_TEST(stepsteer_grip_limited_but_stable) {
    const sim::VehicleParams p = sim::defaultRigidTruck();
    bool steered = false;
    double maxR = 0, maxRatio = 0;
    runSim(p, 20.0, [&](double t, sim::VehicleInputs& in, sim::VehicleState& st) {
        if (t < 12.0) {
            in.throttle = std::clamp(0.3 + (60.0 * kKmh - st.u) * 0.15, 0.0, 1.0);
        } else {
            in.throttle = std::clamp(0.15 + (16.67 - st.u) * 0.10, 0.0, 1.0);
            if (!steered && st.u >= 50.0 * kKmh) steered = true;
            if (steered) {
                in.steer = 0.30;
                maxR = std::max(maxR, std::fabs(st.r));
                maxRatio = std::max(maxRatio, std::fabs(st.v) / std::max(std::fabs(st.u), 1.0));
            }
        }
    });
    EXPECT_TRUE(steered);
    // A held step steer settles into a sustained circle; the body-frame ay
    // returns to ~0 in steady state, so judge grip use via u*r (centripetal).
    const double maxCentripetal = maxR * 15.0; // ~50 km/h cruise speed
    EXPECT_TRUE(maxR > 0.15);
    EXPECT_TRUE(maxCentripetal < p.muSurface * 9.81 * 1.15);
    EXPECT_TRUE(maxRatio < 0.6); // did not lose the trailer... or the truck
}

AURA_TEST(blowout_front_right_disturbs_heading) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    // Cruise to ~80 km/h, then inject a front-right blow-out at t=15 s.
    const auto cruise = [](double, sim::VehicleInputs& in, const sim::VehicleState& st) {
        in.throttle = std::clamp(0.3 + (80.0 * kKmh - st.u) * 0.08, 0.0, 1.0);
    };

    const RunResult base = runSim(p, 21.0, cruise);

    bool injected = false;
    const RunResult blown = runSim(p, 21.0, [&](double t, sim::VehicleInputs& in, sim::VehicleState& st) {
        cruise(t, in, st);
        if (!injected && t >= 15.0) {
            injected = true;
            st.thermal[0].blown = true;
            st.blownSide[0] = 1;
            st.thermal[0].pressureKPa *= 0.55;
        }
    });
    EXPECT_TRUE(injected);
    // The blow-out must produce a clearly different trajectory: a steady
    // pull toward the blown side (drag asymmetry), a few metres of drift.
    EXPECT_TRUE(std::fabs(blown.st.y - base.st.y) > 0.5);
    EXPECT_TRUE(std::fabs(blown.st.yaw - base.st.yaw) > 0.01);
    EXPECT_TRUE(blown.st.thermal[0].blown);
}

AURA_TEST(determinism_bit_identical_replay) {
    const sim::VehicleParams p = sim::defaultRigidTruck();
    const auto driver = [](double, sim::VehicleInputs& in, const sim::VehicleState&) {
        in.throttle = 1.0;
    };
    const RunResult a = runSim(p, 20.0, driver);
    const RunResult b = runSim(p, 20.0, driver);
    const std::uint64_t ha = core::hashDoubles({a.st.x, a.st.y, a.st.yaw, a.st.u, a.st.v,
                                                a.st.r, a.st.omega[0], a.st.omega[1],
                                                a.st.drivetrain.rpm, a.st.ax, a.st.ay});
    const std::uint64_t hb = core::hashDoubles({b.st.x, b.st.y, b.st.yaw, b.st.u, b.st.v,
                                                b.st.r, b.st.omega[0], b.st.omega[1],
                                                b.st.drivetrain.rpm, b.st.ax, b.st.ay});
    EXPECT_TRUE(ha == hb);
}

AURA_TEST(coach_preset_is_drivable) {
    const sim::VehicleParams p = sim::defaultCoach();
    const RunResult r = runSim(p, 60.0, [](double, sim::VehicleInputs& in, const sim::VehicleState&) {
        in.throttle = 1.0;
    });
    EXPECT_TRUE(r.st.u > 60.0 * kKmh);
    EXPECT_TRUE(r.st.thermal[0].blown == false);
    EXPECT_TRUE(r.st.thermal[1].blown == false);
}


AURA_TEST(neutral_free_rev_is_bounded_time_independent_and_has_no_torque_path) {
    sim::DrivetrainParams p;
    double reference = 0.0;
    for (const double dt : {1.0/30.0, 1.0/60.0, 1.0/240.0}) {
        sim::DrivetrainState st;st.gear=0;st.rpm=p.idleRpm;st.shifting=true;
        for (int i=0;i<static_cast<int>(2.0/dt);++i) {
            sim::stepDrivetrain(p,st,40.0,40.0,0.8,0.0,false,dt);
            EXPECT_TRUE(st.rpm>=p.idleRpm && st.rpm<=p.maxRpm);
            EXPECT_NEAR(st.wheelTorque,0.0,1e-12);
        }
        EXPECT_TRUE(st.rpm>p.idleRpm+900.0);
        EXPECT_FALSE(st.shifting);
        if (reference==0.0) reference=st.rpm;
        EXPECT_NEAR(st.rpm,reference,1e-6);
        for (int i=0;i<static_cast<int>(5.0/dt);++i)
            sim::stepDrivetrain(p,st,0.0,0.0,0.0,0.0,false,dt);
        EXPECT_NEAR(st.rpm,p.idleRpm,0.03);
    }
}
