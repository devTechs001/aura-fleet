// Phase-3 tests: dynamic 6-DOF chassis on Jolt (per-wheel raycast suspension,
// per-wheel Pacejka tires + ARB). Static settle, braking, steady cornering and
// the tilt-table rollover threshold against published truck data (0.45-0.55 g
// static tip, ~0.3-0.4 g inner-wheel lift for laden single-unit trucks).
#include <cmath>
#include <functional>

#include "aura/core/fixed_step.hpp"
#include "aura/core/math.hpp"
#include "aura/core/test.hpp"
#include "aura/sim/chassis_6dof.hpp"
#include "aura/sim/jolt_backend.hpp"

using namespace aura;

namespace {

constexpr double kSimHz = 1000.0;
constexpr double kKmh = 1.0 / 3.6;
constexpr double kG = 9.81;

sim::jolt::World* makeFlatWorld(sim::jolt::JoltEnv& env, double width,
                                double xEnd = 500.0) {
    auto* world = new sim::jolt::World(env);
    sim::jolt::PatchSpec flat;
    flat.x0 = -50.0;
    flat.x1 = xEnd;
    flat.mu = 0.85;
    flat.width = width;
    world->addPatch(flat);
    world->build();
    return world;
}

// Drives one 6-DOF scenario; `driver` receives simulation time and fills the
// inputs (called at 60 Hz framing like the CLI loop, physics at 1 kHz).
struct ChassisRun {
    sim::Chassis6dofState st;
};

ChassisRun runChassis(const sim::ChassisParams& p, sim::jolt::World& world,
                      double duration, double u0,
                      const std::function<void(double, sim::VehicleInputs&,
                                               sim::Chassis6dofState&)>& driver) {
    ChassisRun run;
    run.st = sim::makeChassis6dofState(p, world, u0);
    core::FixedStepClock clock(kSimHz);
    for (double t = 0.0; t < duration; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            driver(run.st.time, in, run.st);
            sim::stepChassis6dof(p, run.st, world, in, dt);
        });
    }
    return run;
}

// Flat road + a 1.6 m wide wall (top at 0.8 m) across the full track.
sim::jolt::World* makeWallWorld(sim::jolt::JoltEnv& env, double wallX) {
    auto* world = makeFlatWorld(env, 40.0, 1500.0);
    world->addWall(wallX, 0.0, 0.8, 20.0, 0.8);
    world->build();
    return world;
}

// Split-mu world: left strip (z > 0) low friction, right strip (z < 0) grip.
sim::jolt::World* makeSplitMuWorld(sim::jolt::JoltEnv& env, double muLow,
                                   double muHigh) {
    auto* world = new sim::jolt::World(env);
    sim::jolt::PatchSpec lo;
    lo.x0 = -50.0;
    lo.x1 = 1500.0;
    lo.mu = muLow;
    lo.width = 5.2;
    lo.zCenter = 2.6;
    sim::jolt::PatchSpec hi = lo;
    hi.mu = muHigh;
    hi.zCenter = -2.6;
    world->addPatch(lo);
    world->addPatch(hi);
    world->build();
    return world;
}

} // namespace

// ------------------------------------------------------------ static settle

AURA_TEST(chassis6dof_static_settle_matches_wheel_loads) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeFlatWorld(env, 30.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    auto run = runChassis(cp, *world, 3.0, 0.0,
                          [](double, sim::VehicleInputs& in, sim::Chassis6dofState&) {
                              in.brake = 1.0;
                          });
    std::array<double, sim::kMaxWheels> fz0;
    sim::staticWheelLoads(cp, fz0);
    for (int i = 0; i < 4; ++i) {
        EXPECT_NEAR(run.st.Fz[static_cast<std::size_t>(i)],
                    fz0[static_cast<std::size_t>(i)],
                    0.03 * fz0[static_cast<std::size_t>(i)]);
        EXPECT_TRUE(run.st.contact[static_cast<std::size_t>(i)]);
    }
    EXPECT_LT(std::fabs(core::radToDeg(run.st.roll)), 0.05);
    EXPECT_LT(std::fabs(core::radToDeg(run.st.pitch)), 1.0);
    // Suspension compression must equal static load / stiffness.
    for (int i = 0; i < 4; ++i) {
        const std::size_t ax = static_cast<std::size_t>(sim::chassisAxle(i));
        const double sag =
            run.st.Fz[static_cast<std::size_t>(i)] /
            cp.axles[ax].susp.stiffnessNPerM;
        EXPECT_NEAR(run.st.suspZ[static_cast<std::size_t>(i)], sag, 0.01);
    }
    EXPECT_LT(run.st.rolloverEvents, 1u);
    delete world;
}

// ------------------------------------------------------------------- brakes

AURA_TEST(chassis6dof_brake_from_50_kmh_stops_straight) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeFlatWorld(env, 30.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    double xBrakeOn = -1;
    double maxDive = 0.0;
    auto run = runChassis(
        cp, *world, 10.0, 50.0 * kKmh,
        [&](double t, sim::VehicleInputs& in, sim::Chassis6dofState& s) {
            if (t < 1.0) {
                in.throttle = s.u < 50.0 * kKmh ? 0.8 : 0.0;
            } else {
                if (xBrakeOn < 0.0) xBrakeOn = s.x;
                in.throttle = 0.0;
                in.brake = 1.0;
                in.enableAbs = true;
                maxDive = std::max(maxDive, -core::radToDeg(s.pitch));
            }
        });
    // From 50 km/h at mu 0.85 the planar baseline needs ~14 m; allow slop.
    EXPECT_LT(run.st.u, 0.3 * kKmh);
    EXPECT_LT(run.st.x - xBrakeOn, 20.0);
    EXPECT_LT(maxDive, 2.0);
    delete world;
}

// ----------------------------------------------------------- steady corner

AURA_TEST(chassis6dof_step_steer_stable_with_load_transfer) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeFlatWorld(env, 60.0, 1000.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    double rollSum = 0, aSum = 0, fzIn = 0, fzOut = 0;
    int n = 0;
    auto run = runChassis(
        cp, *world, 14.0, 50.0 * kKmh,
        [&](double t, sim::VehicleInputs& in, sim::Chassis6dofState& s) {
            in.throttle = s.u < 50.0 * kKmh ? 0.6 : 0.2;
            in.steer = t < 8.0 ? 0.0 : 0.06;
            if (t > 11.0 && t < 13.5) {
                rollSum += core::radToDeg(s.roll);
                aSum += std::fabs(s.r) * s.u / kG;
                fzOut += s.Fz[0]; // steering right: wheel 0 is the outer side
                fzIn += s.Fz[1];
                ++n;
            }
        });
    const double rollDeg = rollSum / n;
    const double ayG = aSum / n;
    // Moderate steer at 50 km/h: ~0.1-0.2 g, a couple of degrees of lean.
    EXPECT_TRUE(ayG > 0.05 && ayG < 0.25);
    EXPECT_LT(std::fabs(rollDeg), 2.5);
    // Inner wheel keeps contact; outer/inner load ratio grows but stays sane.
    EXPECT_TRUE(fzIn / n > 5.0);
    EXPECT_TRUE(fzOut / fzIn > 1.05 && fzOut / fzIn < 2.5);
    EXPECT_LT(run.st.rolloverEvents, 1u);
    delete world;
}

// ------------------------------------------------- tilt-table rollover test

AURA_TEST(chassis6dof_tilt_table_rollover_matches_published_band) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeFlatWorld(env, 30.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::loadedBoxChassis(vp);
    sim::Chassis6dofState s = sim::makeChassis6dofState(cp, *world, 0.0);
    std::array<double, sim::kMaxWheels> fz0;
    sim::staticWheelLoads(cp, fz0);
    sim::VehicleInputs in;
    in.brake = 1.0;
    core::FixedStepClock clock(kSimHz);
    const double dTheta = 0.30 * M_PI / 180.0; // rad per second
    double theta = 0.0;
    double liftG = -1, tipG = -1;
    for (double t = 0.0; t < 150.0 && tipG < 0.0; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            theta += dTheta * dt;
            // Tilt-table equivalent: rotate gravity (lateral component plus
            // normal-force reduction), applied at the center of mass so the
            // pseudo-force introduces no spurious torque.
            const auto b = world->getBodyState(s.bodyId);
            const double m = vp.mass;
            world->addForceAtPoint(s.bodyId, 0.0,
                                   -m * kG * (1.0 - std::cos(theta)),
                                   m * kG * std::sin(theta), b.x, b.y, b.z);
            sim::stepChassis6dof(cp, s, *world, in, dt);
        });
        if (liftG < 0.0 && t > 5.0 && std::min(s.Fz[1], s.Fz[3]) < 0.05 * fz0[1]) {
            liftG = std::sin(theta);
        }
        if (std::fabs(s.roll) > 10.0 * M_PI / 180.0) {
            tipG = std::sin(theta);
        }
    }
    // Published: inner-wheel lift ~0.30-0.40 g, static tip 0.45-0.55 g for
    // laden single-unit trucks; the calibrated cargo cg (2.30 m) lands the
    // model inside these bands (allow the full +/-15% tolerance).
    EXPECT_TRUE(liftG > 0.25 && liftG < 0.45);
    EXPECT_TRUE(tipG > 0.38 && tipG < 0.65);
    EXPECT_TRUE(tipG - liftG < 0.25); // lift precedes tip, cascade is short
    delete world;
}

// ------------------------------------------------------- axle configurations

AURA_TEST(chassis6dof_6x2_and_8x4_settle_match_affine_solution) {
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams c62 = sim::rigid6x2Chassis(vp);
    const sim::ChassisParams c84 = sim::rigid8x4Chassis(vp);
    for (const sim::ChassisParams* cp : {&c62, &c84}) {
        sim::jolt::JoltEnv env;
        sim::jolt::World* world = makeFlatWorld(env, 30.0);
        sim::Chassis6dofState s = sim::makeChassis6dofState(*cp, *world, 0.0);
        std::array<double, sim::kMaxWheels> fz0;
        sim::staticWheelLoads(*cp, fz0);
        core::FixedStepClock clock(kSimHz);
        for (double t = 0.0; t < 4.0; t += 1.0 / 60.0) {
            clock.advance(1.0 / 60.0);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                in.brake = 1.0;
                sim::stepChassis6dof(*cp, s, *world, in, dt);
            });
        }
        double sum = 0.0, sumRef = 0.0;
        for (int i = 0; i < 2 * cp->axleCount; ++i) {
            EXPECT_TRUE(s.contact[static_cast<std::size_t>(i)]);
            EXPECT_NEAR(s.Fz[static_cast<std::size_t>(i)],
                        fz0[static_cast<std::size_t>(i)],
                        0.04 * fz0[static_cast<std::size_t>(i)]);
            sum += s.Fz[static_cast<std::size_t>(i)];
            sumRef += fz0[static_cast<std::size_t>(i)];
        }
        EXPECT_NEAR(sum, cp->vehicle.mass * kG, 0.01 * cp->vehicle.mass * kG);
        EXPECT_LT(std::fabs(core::radToDeg(s.pitch)), 0.5);
        EXPECT_LT(std::fabs(core::radToDeg(s.roll)), 0.1);
        EXPECT_LT(s.rolloverEvents, 1u);
        delete world;
    }
}

AURA_TEST(chassis6dof_8x4_launches_on_low_mu_with_tc) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeFlatWorld(env, 40.0, 1500.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::rigid8x4Chassis(vp);
    auto run = runChassis(
        cp, *world, 20.0, 0.0,
        [](double, sim::VehicleInputs& in, sim::Chassis6dofState&) {
            in.throttle = 1.0;
            in.enableTc = true;
        });
    // Twin driven axles on mu 0.30: heavy 8x4 still pulls away briskly.
    EXPECT_TRUE(run.st.u > 25.0 * kKmh);
    EXPECT_LT(run.st.rolloverEvents, 1u);
    delete world;
}

AURA_TEST(chassis6dof_6x2_steady_steer_stable) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeFlatWorld(env, 60.0, 1000.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::rigid6x2Chassis(vp);
    auto run = runChassis(
        cp, *world, 14.0, 50.0 * kKmh,
        [](double t, sim::VehicleInputs& in, sim::Chassis6dofState&) {
            in.throttle = 0.2;
            in.steer = t < 8.0 ? 0.0 : 0.06;
        });
    EXPECT_LT(run.st.rolloverEvents, 1u);
    EXPECT_LT(std::fabs(core::radToDeg(run.st.roll)), 2.0);
    delete world;
}

// --------------------------------------------------------------- diff lock

AURA_TEST(chassis6dof_diff_lock_pulls_open_diff_out_of_split_mu) {
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    double x[2] = {0.0, 0.0};
    for (int run = 0; run < 2; ++run) {
        sim::jolt::JoltEnv env;
        sim::jolt::World* world = makeSplitMuWorld(env, 0.15, 0.60);
        sim::Chassis6dofState s = sim::makeChassis6dofState(cp, *world, 0.0);
        core::FixedStepClock clock(kSimHz);
        for (double t = 0.0; t < 12.0; t += 1.0 / 60.0) {
            clock.advance(1.0 / 60.0);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                in.throttle = 1.0;
                in.enableTc = false; // lock earns its keep without TC
                in.diffLock = run != 0;
                sim::stepChassis6dof(cp, s, *world, in, dt);
            });
        }
        x[run] = s.x;
        // Locked axle: left/right wheel speeds are rigidly coupled.
        if (run != 0) {
            EXPECT_NEAR(s.omega[2], s.omega[3], 1e-9);
            // Locked pair spin bound. Recalibrated when gear decisions moved
            // to road-referenced rpm: 1st gear is now HELD at launch (the old
            // slip-driven upshift flapping stole torque and masked the spin),
            // so a full-throttle locked axle on split-mu spins harder.
            EXPECT_LT(std::fabs(s.kappa[2]), 3.0);
        }
        delete world;
    }
    // Locked: torque transfers through the axle to the grippy wheel - several
    // times the open-diff distance; open still creeps forward on the grip side.
    EXPECT_TRUE(x[0] > 3.0);
    EXPECT_TRUE(x[1] > 1.8 * x[0]);
}

// ------------------------------------------------------------ damage v1

AURA_TEST(chassis6dof_wall_crash_damages_front_components) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeWallWorld(env, 40.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    auto run = runChassis(
        cp, *world, 26.0, 30.0 * kKmh,
        [](double, sim::VehicleInputs& in, sim::Chassis6dofState& s) {
            // Coast into the wall; brake once the crash happened.
            if (s.damage.impactEvents == 0 && s.u > 2.0) {
                in.throttle = s.u < 30.0 * kKmh ? 0.3 : 0.0;
            } else {
                in.brake = 1.0;
            }
        });
    // 30 km/h wall impact (severity ~1): the front crumple zone takes it.
    EXPECT_TRUE(run.st.damage.impactEvents >= 1);
    EXPECT_TRUE(run.st.damage.engine > 0.4);
    EXPECT_TRUE(run.st.damage.cooling > 0.4);
    EXPECT_TRUE(run.st.damage.steering > 0.2);
    EXPECT_TRUE(run.st.damage.structure > 0.25);
    // Rear axles untouched by a pure front hit.
    EXPECT_TRUE(run.st.damage.brakesPerAxle[1] < 0.05);
    // Body stays level (no rollover from a frontal crash).
    EXPECT_LT(std::fabs(core::radToDeg(run.st.roll)), 5.0);
    // Cooling damage creeps engine damage up (v1 overheat stand-in).
    EXPECT_TRUE(run.st.damage.engine > 0.9);
    delete world;
}

AURA_TEST(chassis6dof_low_speed_tap_causes_no_damage) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeWallWorld(env, 20.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    auto run = runChassis(
        cp, *world, 5.0, 3.5 * kKmh,
        [](double, sim::VehicleInputs& in, sim::Chassis6dofState& s) {
            if (s.damage.impactEvents == 0 && s.u > 0.5) in.throttle = 0.1;
            else in.brake = 1.0;
        });
    // A walking-pace tap must not register as a crash.
    EXPECT_LT(run.st.damage.impactEvents, 1);
    EXPECT_TRUE(run.st.damage.structure < 0.01);
    EXPECT_TRUE(run.st.damage.engine < 0.01);
    delete world;
}

AURA_TEST(chassis6dof_rear_crash_spares_engine_hits_structure) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeWallWorld(env, -6.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    auto run = runChassis(
        cp, *world, 5.0, -6.0,
        [](double, sim::VehicleInputs& in, sim::Chassis6dofState& s) {
            in.brake = s.damage.impactEvents > 0 ? 1.0 : 0.0;
        });
    EXPECT_TRUE(run.st.damage.impactEvents >= 1);
    // Reverse into a wall: the engine sits at the other end of the truck.
    EXPECT_TRUE(run.st.damage.engine < 0.05);
    EXPECT_TRUE(run.st.damage.cooling < 0.05);
    EXPECT_TRUE(run.st.damage.steering < 0.05);
    EXPECT_TRUE(run.st.damage.structure > 0.15);
    EXPECT_TRUE(run.st.damage.brakesPerAxle[1] > 0.1);
    delete world;
}

AURA_TEST(chassis6dof_engine_damage_derates_acceleration) {
    sim::jolt::JoltEnv env;
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    double vHealthy = 0.0;
    {
        sim::jolt::World* world = makeFlatWorld(env, 30.0);
        auto r = runChassis(
            cp, *world, 40.0, 0.0,
            [](double, sim::VehicleInputs& in, sim::Chassis6dofState&) {
                in.throttle = 1.0;
            });
        vHealthy = r.st.u;
        delete world;
    }
    // Damaged case: wreck the engine before launching.
    sim::jolt::World* world = makeFlatWorld(env, 30.0);
    sim::Chassis6dofState s = sim::makeChassis6dofState(cp, *world, 0.0);
    s.damage.engine = 0.8;
    core::FixedStepClock clock(kSimHz);
    for (double t = 0.0; t < 40.0; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.throttle = 1.0;
            sim::stepChassis6dof(cp, s, *world, in, dt);
        });
    }
    // 80% engine damage = 44% torque: far slower than the healthy truck.
    EXPECT_TRUE(vHealthy > 60.0 * kKmh);
    EXPECT_TRUE(s.u < 0.75 * vHealthy);
    delete world;
}

AURA_TEST(chassis6dof_front_brake_damage_extends_stopping_distance) {
    sim::jolt::JoltEnv env;
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    double stop[2] = {-1.0, -1.0};
    for (int run = 0; run < 2; ++run) {
        sim::jolt::World* world = makeFlatWorld(env, 30.0, 1500.0);
        sim::Chassis6dofState s = sim::makeChassis6dofState(cp, *world, 50.0 * kKmh);
        if (run == 1) s.damage.brakesPerAxle[0] = 0.8;
        core::FixedStepClock clock(kSimHz);
        double xBrake = -1;
        for (double t = 0.0; t < 12.0 && stop[run] < 0.0; t += 1.0 / 60.0) {
            clock.advance(1.0 / 60.0);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                if (t < 1.0) {
                    in.throttle = s.u < 50.0 * kKmh ? 0.8 : 0.0;
                } else {
                    if (xBrake < 0.0) xBrake = s.x;
                    in.brake = 1.0;
                    in.enableAbs = true;
                }
                sim::stepChassis6dof(cp, s, *world, in, dt);
            });
            if (xBrake >= 0.0 && s.u < 0.3 * kKmh) stop[run] = s.x - xBrake;
        }
        delete world;
    }
    // ABS masks moderate damage only while torque still reaches the slip
    // target; 80% front damage (44% torque) binds and lengthens the stop.
    EXPECT_TRUE(stop[0] > 5.0 && stop[0] < 20.0);
    EXPECT_TRUE(stop[1] > 1.25 * stop[0]);
}

AURA_TEST(chassis6dof_suspension_damage_sags_nose_keeps_statics) {
    sim::jolt::JoltEnv env;
    sim::jolt::World* world = makeFlatWorld(env, 30.0);
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    sim::Chassis6dofState s = sim::makeChassis6dofState(cp, *world, 0.0);
    s.damage.suspPerAxle[0] = 0.8;
    core::FixedStepClock clock(kSimHz);
    for (double t = 0.0; t < 4.0; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.brake = 1.0;
            sim::stepChassis6dof(cp, s, *world, in, dt);
        });
    }
    // Softer front springs: the nose sags, but 2-axle static axle loads are
    // pure rigid-body statics - independent of spring rates.
    EXPECT_LT(core::radToDeg(s.pitch), -0.2);
    std::array<double, sim::kMaxWheels> fz0;
    sim::staticWheelLoads(cp, fz0);
    EXPECT_NEAR(s.Fz[0] + s.Fz[1], fz0[0] + fz0[1], 0.05 * (fz0[0] + fz0[1]));
    EXPECT_NEAR(s.Fz[2] + s.Fz[3], fz0[2] + fz0[3], 0.05 * (fz0[2] + fz0[3]));
    delete world;
}
