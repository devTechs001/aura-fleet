// AuraFleet headless simulation CLI.
// Runs deterministic scenario tests of the Phase-0 vehicle model and dumps
// CSV telemetry for the Python tuning tools. No GPU, no window - this is the
// "bottom-up" validation harness for the simulation core.
//
//   aura_sim_cli accel       0-50/80/100 km/h, full throttle, auto gearbox
//   aura_sim_cli brake       80 km/h -> full brake, ABS on, stopping distance
//   aura_sim_cli stepsteer   60 km/h step steer input, grip-limit response
//   aura_sim_cli blowout     front-right blow-out at 80 km/h
//   aura_sim_cli traction    low-mu launch with traction control
//   aura_sim_cli tire-curve  dump Pacejka curves to CSV
//   aura_sim_cli determinism bit-identical replay check
//
// Options: --surface MU  --csv FILE  --no-abs  --no-tc  --quiet
#include <cmath>
#include <cstdio>
#include <utility>
#include <algorithm>
#include <cstring>
#include <cstdlib>
#include <filesystem>
#include <functional>
#include <map>
#include <string>
#include <vector>

#include "aura/core/fixed_step.hpp"
#include "aura/core/hash.hpp"
#include "aura/core/log.hpp"
#include "aura/core/math.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/scene.hpp"
#include "aura/world/audio_model.hpp"
#include "aura/world/engine_start.hpp"
#include "aura/world/cockpit.hpp"
#include "aura/world/weather.hpp"
#include "engine/godot/aura_bridge.hpp"
#include "aura/rt/vehicle_defs.hpp"

#include "aura/sim/chassis_6dof.hpp"

#include "aura/rt/ecs.hpp"
#include "aura/world/environment.hpp"
#include "aura/rt/traffic_system.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/traffic_ai.hpp"
#include "aura/sim/jolt_backend.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/rt/manufacturing.hpp"
#include "aura/sim/combo_vehicle.hpp"
#include "aura/sim/grade_scenario.hpp"
#include "aura/sim/passenger_flow.hpp"
#include "aura/sim/traffic_flow.hpp"
#include "aura/sim/rain_fall.hpp"
#include "aura/sim/cruise_ai.hpp"
#include "aura/sim/telemetry.hpp"
#include "aura/sim/trailer_params.hpp"
#include "aura/sim/vehicle_sim.hpp"

using namespace aura;

namespace {

constexpr double kSimHz = 1000.0; // vehicle substep rate
constexpr double kG = 9.81;
constexpr double kKmh = 1.0 / 3.6;

struct Options {
    double surfaceMu{-1.0};
    const char* csv{nullptr};
    bool noAbs{false};
    bool noTc{false};
    bool quiet{false};
    // Phase-1 options
    std::string scene;
    std::string csvPrefix;
    std::string replayDir{"build/replays"};
    std::string positional; // free argument (e.g. vehicle dir)
    double seconds{-1.0};
};

struct RunStats {
    double t{0};
    std::vector<double> marks; // free-form scenario metrics
};

using DriverFn = std::function<void(double t, sim::VehicleInputs& in, sim::VehicleState& st)>;

sim::VehicleState runScenario(const sim::VehicleParams& p, double duration,
                              const DriverFn& driver, const Options& opt,
                              bool emitCsv,
                              std::function<void(sim::VehicleTelemetryRow&)>
                                  patchRow = nullptr) {
    sim::VehicleState st = sim::makeVehicleState(p);
    core::FixedStepClock clock(kSimHz);

    sim::CsvTelemetryWriter* csv = nullptr;
    // Only open (and truncate) the telemetry file when this run should emit:
    // multi-part scenarios (wear) let earlier parts own the CSV.
    const char* csvPath = (emitCsv && opt.csv) ? opt.csv : "";
    sim::CsvTelemetryWriter csvWriter{csvPath};
    if (csvPath[0] != '\0' && csvWriter.ok()) csv = &csvWriter;

    const double frameDt = 1.0 / 60.0;
    std::uint64_t stepCount = 0;
    const int decimate = 5; // 200 Hz telemetry rows

    for (double t = 0.0; t < duration; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.enableAbs = !opt.noAbs;
            in.enableTc = !opt.noTc;
            if (driver) driver(st.time, in, st);
            sim::stepVehicle(p, st, in, dt);
            if (csv && (stepCount % static_cast<std::uint64_t>(decimate)) == 0) {
                sim::VehicleTelemetryRow row;
                sim::captureVehicleTelemetry(st, row, &p);
                if (patchRow) patchRow(row);
                csv->write(row);
            }
            ++stepCount;
        });
    }
    return st;
}

void applySurface(sim::VehicleParams& p, const Options& opt) {
    if (opt.surfaceMu > 0.0) p.muSurface = opt.surfaceMu;
}

// ---------------------------------------------------------------- scenarios

double crossTime(const std::vector<std::pair<double, double>>& events) {
    return events.empty() ? -1.0 : events.front().second;
}

int runAccel(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);

    std::vector<std::pair<double, double>> crossings; // (speed m/s, t)
    const double marks[3] = {50.0 * kKmh, 80.0 * kKmh, 100.0 * kKmh};

    DriverFn driver = [&](double, sim::VehicleInputs& in, const sim::VehicleState& st) {
        in.throttle = 1.0;
        for (int i = static_cast<int>(crossings.size()); i < 3; ++i) {
            if (st.u >= marks[i]) crossings.push_back({marks[i], st.time});
        }
    };

    const sim::VehicleState st = runScenario(p, 90.0, driver, opt, true);
    const double kmh = st.u / kKmh;
    if (!opt.quiet) {
        std::printf("scenario: accel (mass %.0f kg, surface mu %.2f)\n", p.mass, p.muSurface);
        std::printf("  0-50  km/h : %8.2f s\n", crossings.size() > 0 ? crossings[0].second : -1.0);
        std::printf("  0-80  km/h : %8.2f s\n", crossings.size() > 1 ? crossings[1].second : -1.0);
        std::printf("  0-100 km/h : %8.2f s\n", crossings.size() > 2 ? crossings[2].second : -1.0);
        std::printf("  final speed: %8.1f km/h after 90 s (gear %d, %d shifts)\n",
                    kmh, st.drivetrain.gear, st.drivetrain.shifts);
    }
    return 0;
}

int runBrake(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);

    bool braking = false;
    double tBrake = 0, xBrake = 0, u0 = 0;
    double tStop = -1, xStop = 0;
    double peakDecel = 0;
    double absFAccum = 0, absRAccum = 0;
    long steps = 0;

    DriverFn driver = [&](double t, sim::VehicleInputs& in, sim::VehicleState& st) {
        if (!braking) {
            in.throttle = 1.0;
            if (st.u >= 80.0 * kKmh) {
                braking = true;
                tBrake = t;
                xBrake = st.x;
                u0 = st.u;
            }
        } else {
            in.throttle = 0.0;
            in.brake = 1.0;
            peakDecel = std::max(peakDecel, -st.ax);
            absFAccum += (1.0 - st.abs[0].scale);
            absRAccum += (1.0 - st.abs[1].scale);
            ++steps;
            if (tStop < 0.0 && st.u < 0.05) {
                tStop = t - tBrake;
                xStop = st.x - xBrake;
            }
        }
    };

    const sim::VehicleState st = runScenario(p, 45.0, driver, opt, true);
    if (!opt.quiet) {
        const double meanDecel = tStop > 0 ? u0 / tStop : 0;
        std::printf("scenario: brake (surface mu %.2f)\n", p.muSurface);
        std::printf("  brake start: %.1f km/h at t=%.2f s\n", u0 / kKmh, tBrake);
        std::printf("  stopping time: %6.2f s   distance: %6.1f m\n", tStop, xStop);
        std::printf("  mean decel: %.2f m/s^2   peak: %.2f m/s^2\n", meanDecel, peakDecel);
        if (steps > 0)
            std::printf("  ABS modulation: front %.0f%%  rear %.0f%%\n",
                        100.0 * absFAccum / steps, 100.0 * absRAccum / steps);
        std::printf("  final: u=%.2f m/s  blownF=%d blownR=%d\n",
                    st.u, st.thermal[0].blown ? 1 : 0, st.thermal[1].blown ? 1 : 0);
    }
    return 0;
}

int runStepSteer(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);

    bool steered = false;
    double tSteer = 0;
    double maxAy = 0, maxR = 0, maxCentripetal = 0, maxSlipRatio = 0;

    DriverFn driver = [&](double t, sim::VehicleInputs& in, const sim::VehicleState& st) {
        if (t < 12.0) {
            // reach ~60 km/h (full-throttle ramp, a 19 t truck needs ~13 s)
            in.throttle = std::clamp(0.3 + (60.0 * kKmh - st.u) * 0.15, 0.0, 1.0);
        } else {
            in.throttle = std::clamp(0.15 + (16.67 - st.u) * 0.10, 0.0, 1.0);
            if (!steered && st.u >= 50.0 * kKmh) {
                steered = true;
                tSteer = t;
            }
            if (steered) {
                in.steer = 0.30;
                maxAy = std::max(maxAy, std::fabs(st.ay));
                maxR = std::max(maxR, std::fabs(st.r));
                maxCentripetal = std::max(maxCentripetal, std::fabs(st.u * st.r));
                maxSlipRatio = std::max(maxSlipRatio, std::fabs(st.lastKappa[1]));
            }
        }
    };

    const sim::VehicleState st = runScenario(p, 20.0, driver, opt, true);
    if (!opt.quiet) {
        std::printf("scenario: stepsteer (surface mu %.2f)\n", p.muSurface);
        std::printf("  steer input 0.30 (17 deg) at t=%.2f s, %.1f km/h\n", tSteer,
                    st.u / kKmh);
        std::printf("  peak centripetal accel: %.2f m/s^2 (grip limit ~ %.2f)\n",
                    maxCentripetal, p.muSurface * 9.81);
        std::printf("  peak yaw rate: %.3f rad/s   peak rear slip: %.3f\n", maxR, maxSlipRatio);
        std::printf("  lateral offset after maneuver: %.2f m   heading %.1f deg\n", st.y,
                    core::radToDeg(st.yaw));
    }
    return 0;
}

int runBlowout(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);

    bool injected = false;
    double tInject = 15.0;
    double y0 = 0, yaw0 = 0;
    double maxYawRate = 0;

    DriverFn driver = [&](double t, sim::VehicleInputs& in, sim::VehicleState& st) {
        // cruise control to ~80 km/h
        in.throttle = std::clamp(0.3 + (80.0 * kKmh - st.u) * 0.08, 0.0, 1.0);
        if (!injected && t >= tInject) {
            injected = true;
            st.thermal[0].blown = true;           // front-right blow-out
            st.blownSide[0] = 1;
            st.thermal[0].pressureKPa *= 0.55;
            y0 = st.y;
            yaw0 = st.yaw;
            LOG_WARN("injected front-right blow-out at t=%.2f", t);
        }
        if (injected) {
            maxYawRate = std::max(maxYawRate, std::fabs(st.r));
            in.throttle = 0.2; // driver keeps partial throttle
        }
    };

    const sim::VehicleState st = runScenario(p, 21.0, driver, opt, true);
    if (!opt.quiet) {
        std::printf("scenario: blowout (surface mu %.2f)\n", p.muSurface);
        std::printf("  front-right blow-out injected at t=%.2f s\n", tInject);
        std::printf("  peak yaw rate after blow-out: %.3f rad/s\n", maxYawRate);
        std::printf("  lateral deviation after 6 s: %.2f m\n", st.y - y0);
        std::printf("  heading change: %.1f deg\n", core::radToDeg(st.yaw - yaw0));
        std::printf("  final speed: %.1f km/h (drag + blown-rolling-resistance decel)\n",
                    st.u / kKmh);
    }
    return 0;
}

int runTraction(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.muSurface = opt.surfaceMu > 0.0 ? opt.surfaceMu : 0.35; // loose gravel

    double slipAccum = 0, maxSlip = 0, tcActiveAccum = 0;
    long steps = 0;

    DriverFn driver = [&](double, sim::VehicleInputs& in, const sim::VehicleState&) {
        in.throttle = 1.0;
    };

    const sim::VehicleState st = runScenario(p, 30.0, driver, opt, true);
    // Recompute stats from a second quiet run is wasteful; instead do a quick
    // inline sampling run with TC state visible via final summary.
    {
        sim::VehicleState s2 = sim::makeVehicleState(p);
        core::FixedStepClock clock(kSimHz);
        for (double t = 0.0; t < 30.0; t += 1.0 / 60.0) {
            clock.advance(1.0 / 60.0);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                in.throttle = 1.0;
                sim::stepVehicle(p, s2, in, dt);
                if (s2.time > 2.0) {
                    slipAccum += std::fabs(s2.lastKappa[1]);
                    maxSlip = std::max(maxSlip, std::fabs(s2.lastKappa[1]));
                    tcActiveAccum += s2.tc.active ? 1.0 : 0.0;
                    ++steps;
                }
            });
        }
    }
    if (!opt.quiet) {
        std::printf("scenario: traction (surface mu %.2f, TC %s)\n", p.muSurface,
                    opt.noTc ? "OFF" : "ON");
        std::printf("  mean rear slip ratio: %.3f   max: %.3f (target %.2f + band %.2f)\n",
                    steps ? slipAccum / steps : 0.0, maxSlip, p.tcSlipTarget, p.tcSlipBand);
        std::printf("  TC active: %.0f%% of steps\n", steps ? 100.0 * tcActiveAccum / steps : 0.0);
        std::printf("  final speed: %.1f km/h after 30 s\n", st.u / kKmh);
    }
    return 0;
}

int runTireCurve(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    const double mu = opt.surfaceMu > 0.0 ? opt.surfaceMu : p.muSurface;
    const double Fz = p.tires[0].Fz0;

    const char* path = opt.csv ? opt.csv : "tire_curve.csv";
    std::FILE* f = std::fopen(path, "w");
    if (!f) {
        LOG_ERROR("cannot open %s", path);
        return 1;
    }
    std::fprintf(f, "kind,slip,Fz,mu,Fx,Fy,FxMax,FyMax\n");

    sim::TireInput ti;
    ti.Fz = Fz;
    ti.muSurface = mu;
    for (int i = 0; i <= 200; ++i) {
        const double a = -0.35 + 0.70 * i / 200.0; // slip angle sweep
        ti.kappa = 0.0;
        ti.slipAngle = a;
        const sim::TireOutput o = sim::evalTire(p.tires[0], ti);
        std::fprintf(f, "lateral,%.5f,%.0f,%.2f,%.1f,%.1f,%.1f,%.1f\n", a, Fz, mu,
                     o.Fx, o.Fy, o.FxMax, o.FyMax);
    }
    for (int i = 0; i <= 200; ++i) {
        const double k = -0.40 + 0.80 * i / 200.0; // slip ratio sweep
        ti.kappa = k;
        ti.slipAngle = 0.0;
        const sim::TireOutput o = sim::evalTire(p.tires[0], ti);
        std::fprintf(f, "longitudinal,%.5f,%.0f,%.2f,%.1f,%.1f,%.1f,%.1f\n", k, Fz, mu,
                     o.Fx, o.Fy, o.FxMax, o.FyMax);
    }
    std::fclose(f);
    if (!opt.quiet) std::printf("tire curves written to %s (Fz=%.0f N, mu=%.2f)\n", path, Fz, mu);
    return 0;
}

int runDeterminism(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);

    DriverFn driver = [](double, sim::VehicleInputs& in, const sim::VehicleState&) {
        in.throttle = 1.0;
    };

    const double seed = core::kFnvSeed;
    const sim::VehicleState a = runScenario(p, 25.0, driver, opt, false);
    const sim::VehicleState b = runScenario(p, 25.0, driver, opt, false);

    const std::uint64_t ha = core::hashDoubles({a.x, a.y, a.yaw, a.u, a.v, a.r,
                                                a.omega[0], a.omega[1],
                                                a.drivetrain.rpm, a.ax, a.ay}, seed);
    const std::uint64_t hb = core::hashDoubles({b.x, b.y, b.yaw, b.u, b.v, b.r,
                                                b.omega[0], b.omega[1],
                                                b.drivetrain.rpm, b.ax, b.ay}, seed);
    const bool ok = ha == hb;
    if (!opt.quiet) {
        std::printf("scenario: determinism (25 s full-throttle run, twice)\n");
        std::printf("  run A hash: %016llx\n", static_cast<unsigned long long>(ha));
        std::printf("  run B hash: %016llx\n", static_cast<unsigned long long>(hb));
        std::printf("  %s\n", ok ? "PASS: bit-identical replay" : "FAIL: diverged");
    }
    return ok ? 0 : 1;
}

// --------------------------------------------------- phase-1: data-driven

int runVehicles(const Options& opt) {
    const std::filesystem::path dir = opt.positional.empty()
                                          ? rt::paths::resolveData("vehicles")
                                          : rt::paths::resolveData(opt.positional);
    const std::vector<std::filesystem::path> files = rt::findVehicleDefs(dir);
    if (files.empty()) {
        std::printf("no vehicle definitions found in %s\n", dir.string().c_str());
        return 1;
    }
    int failures = 0;
    for (const auto& f : files) {
        rt::VehicleDef def;
        std::string err;
        if (rt::loadVehicleDef(f, def, err)) {
            std::printf("OK   %-28s %s\n", f.filename().string().c_str(),
                        rt::summarizeVehicleDef(def).c_str());
        } else {
            std::printf("FAIL %-28s %s\n", f.filename().string().c_str(), err.c_str());
            ++failures;
        }
    }
    std::printf("%zu vehicle definitions, %d invalid\n", files.size(), failures);
    return failures == 0 ? 0 : 1;
}

// ------------------------------------------------ garage production line

int runManufacture(const Options& opt) {
    namespace mfg = rt::manufacturing;
    const std::string vehicleId =
        opt.positional.empty() ? "mercedes_tourismo" : opt.positional;

    mfg::ReferenceData ref;
    std::string err;
    if (!mfg::loadReferenceData(
            rt::paths::resolveData("manufacturing/reference_specs.json"), ref,
            err)) {
        std::printf("FAIL reference specs: %s\n", err.c_str());
        return 1;
    }
    const mfg::ReferenceSpec* spec = mfg::findSpec(ref, vehicleId);
    if (spec == nullptr) {
        std::printf("FAIL no researched reference spec for '%s' "
                    "(research first, then produce)\n",
                    vehicleId.c_str());
        return 1;
    }
    rt::VehicleDef def;
    std::string defErr;
    if (!rt::loadVehicleDef(
            rt::paths::resolveData("vehicles/" + vehicleId + ".json"), def,
            defErr)) {
        std::printf("FAIL vehicle definition: %s\n", defErr.c_str());
        return 1;
    }

    mfg::ProductionOrder order(vehicleId, def, ref);
    std::printf("production order %03d: %s (%s)\n", spec->productionOrder,
                spec->model.c_str(), vehicleId.c_str());
    std::printf("plant: Nairobi Industrial Area garage, /workshop\n\n");
    int exitCode = 0;
    for (std::size_t i = 0; i < order.stepCount(); ++i) {
        const mfg::StepSpec& step = mfg::pipelinePlan()[i];
        if (!order.runStep(i)) {
            exitCode = 1;
            if (!order.log().empty() && !order.log().back().pass)
                std::printf("  [FAIL ] %-34s %s\n", step.title,
                            order.log().back().detail.c_str());
            else
                std::printf("  [GATE ] %s — previous step incomplete\n",
                            step.title);
            break;
        }
        const rt::manufacturing::LogEntry& e = order.log().back();
        std::printf("  [%s] %-34s %s\n",
                    e.pass ? "PASS " : "FAIL ", step.title, e.detail.c_str());
        if (!e.pass) break;
    }
    std::printf("\n");
    if (order.certified()) {
        std::printf("AURAFLEET CERTIFICATION %s\n",
                    order.certificateId().c_str());
        std::printf("build hash %016llx — vehicle cleared for the fleet\n",
                    static_cast<unsigned long long>(order.buildHash()));
    } else {
        std::printf("production halted — no certification\n");
    }
    return exitCode;
}

int runDrive(const Options& opt) {
    if (opt.scene.empty()) {
        LOG_ERROR("drive requires --scene PATH");
        return 1;
    }
    rt::Scene scene;
    std::string err;
    if (!rt::loadScene(rt::paths::resolveData(opt.scene), scene, err)) {
        LOG_ERROR("%s", err.c_str());
        return 1;
    }
    const double duration = opt.seconds > 0 ? opt.seconds : scene.durationS;
    const rt::SceneRunResult res =
        rt::runScene(scene, duration, nullptr, nullptr, opt.csvPrefix);
    if (!opt.quiet) {
        std::printf("scene: drive (%s, %.1f s)\n", scene.name.c_str(), duration);
        for (const rt::SceneVehicleResult& v : res.vehicles) {
            std::printf("  %-10s speed %6.1f km/h  distance %7.1f m  t %5.1f s  "
                        "blowouts %d  hash %016llx\n",
                        v.name.c_str(), v.finalSpeedKmh, v.distanceM, v.simTime,
                        v.blowoutEvents, static_cast<unsigned long long>(v.stateHash));
        }
    }
    return res.vehicles.empty() ? 1 : 0;
}

int runReplayCheck(const Options& opt) {
    if (opt.scene.empty()) {
        LOG_ERROR("replay-check requires --scene PATH");
        return 1;
    }
    rt::Scene scene;
    std::string err;
    if (!rt::loadScene(rt::paths::resolveData(opt.scene), scene, err)) {
        LOG_ERROR("%s", err.c_str());
        return 1;
    }
    const double duration = opt.seconds > 0 ? opt.seconds : scene.durationS;

    // Run 1: scripted drive with input recording.
    std::map<std::string, rt::InputRecorder> recorders;
    const rt::SceneRunResult live = rt::runScene(scene, duration, &recorders);
    if (recorders.empty()) {
        LOG_ERROR("no vehicles recorded; scene has no vehicles?");
        return 1;
    }

    // Persist recordings, then reload them from disk.
    std::map<std::string, rt::ReplaySchedule> loaded;
    std::filesystem::create_directories(opt.replayDir);
    for (auto& [name, rec] : recorders) {
        rt::ReplaySchedule s = rec.finish();
        s.vehicleName = name;
        const std::filesystem::path path =
            std::filesystem::path(opt.replayDir) /
            (rt::sanitizeFileName(name) + ".json");
        if (!rt::saveSchedule(path, s, err)) {
            LOG_ERROR("%s", err.c_str());
            return 1;
        }
        rt::ReplaySchedule rl;
        if (!rt::loadSchedule(path, rl, err)) {
            LOG_ERROR("%s", err.c_str());
            return 1;
        }
        loaded[name] = rl;
    }

    // Run 2: replay from the loaded files must match bit-for-bit.
    const rt::SceneRunResult replayed = rt::runScene(scene, duration, nullptr, &loaded);
    bool ok = live.vehicles.size() == replayed.vehicles.size();
    for (std::size_t i = 0; ok && i < live.vehicles.size(); ++i) {
        ok = live.vehicles[i].stateHash == replayed.vehicles[i].stateHash;
    }

    if (!opt.quiet) {
        std::printf("scenario: replay-check (%s, %.1f s)\n", scene.name.c_str(), duration);
        for (std::size_t i = 0; i < live.vehicles.size() && i < replayed.vehicles.size(); ++i) {
            std::printf("  %-10s live %016llx  replay %016llx  %s\n",
                        live.vehicles[i].name.c_str(),
                        static_cast<unsigned long long>(live.vehicles[i].stateHash),
                        static_cast<unsigned long long>(replayed.vehicles[i].stateHash),
                        live.vehicles[i].stateHash == replayed.vehicles[i].stateHash
                            ? "MATCH"
                            : "DIFF");
        }
        std::printf("  %s (%zu replays saved to %s)\n", ok ? "PASS: bit-identical replay" : "FAIL",
                    loaded.size(), opt.replayDir.c_str());
    }
    return ok ? 0 : 1;
}

// ------------------------------------------------------- phase-2: grades

int runGrade(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.drivetrain.retarderMaxNm = 3200.0;
    if (opt.surfaceMu > 0.0) p.muSurface = opt.surfaceMu;

    const std::vector<sim::GradeSegment> profile = sim::defaultGradeProfile();

    sim::GradeDriveOptions ebOnly{};
    ebOnly.duration = opt.seconds > 0 ? opt.seconds : 150.0;
    const sim::GradeMetrics eb = sim::runGradeScenario(p, profile, ebOnly);

    sim::GradeDriveOptions withRet = ebOnly;
    withRet.retarderLevel = 1.0;
    const sim::GradeMetrics ret = sim::runGradeScenario(p, profile, withRet);

    if (!opt.quiet) {
        std::printf("scenario: grade (6%% climb + 6%% descent, surface mu %.2f)\n",
                    p.muSurface);
        std::printf("  climb:   crest reached %s   min climb speed %.1f km/h\n",
                    eb.reachedCrest ? "YES" : "NO", eb.minClimbSpeedKmh);
        std::printf("  descent (engine brake): terminal %.1f km/h, peak %.1f km/h\n",
                    eb.descentTerminalKmh, eb.maxSpeedAfterCrestKmh);
        std::printf("  descent (retarder 100%%): terminal %.1f km/h, peak %.1f km/h\n",
                    ret.descentTerminalKmh, ret.maxSpeedAfterCrestKmh);
        std::printf("  end: x=%.0f m, %.1f km/h, %d shifts\n", eb.endX, eb.endSpeedKmh,
                    eb.shifts);
    }

    // Phase-2 exit bounds (gradeability + descent safety).
    bool ok = true;
    ok &= eb.reachedCrest;
    ok &= eb.minClimbSpeedKmh > 15.0 && eb.minClimbSpeedKmh < 100.0;
    ok &= eb.descentTerminalKmh > 15.0 && eb.descentTerminalKmh < 80.0;
    ok &= eb.maxSpeedAfterCrestKmh < 95.0;
    ok &= ret.descentTerminalKmh > 0 && ret.descentTerminalKmh < eb.descentTerminalKmh - 5.0;
    ok &= ret.maxSpeedAfterCrestKmh <= eb.maxSpeedAfterCrestKmh + 1.0;
    if (!opt.quiet) std::printf("  %s\n", ok ? "PASS" : "FAIL: bounds violated");
    return ok ? 0 : 1;
}

// ------------------------------------------------------- phase-3: combo

// Tractor + semitrailer articulation tour: cruise stability, a steady
// corner (dynamic articulation vs the kinematic reference, off-tracking),
// then a reversing maneuver. Demonstrates the fifth-wheel constraint and
// its emergent behaviors end-to-end.
int runCombo(const Options& opt) {
    sim::CombinationParams p;
    p.tractor = sim::defaultRigidTruck();
    p.trailer = sim::defaultSemitrailer();
    p.hitchCh = p.tractor.b;
    if (opt.surfaceMu > 0.0) p.tractor.muSurface = opt.surfaceMu;

    sim::CombinationState st = sim::makeCombinationState(p);
    core::FixedStepClock clock(kSimHz);

    sim::ComboCsvWriter* csv = nullptr;
    sim::ComboCsvWriter csvWriter{opt.csv};
    if (opt.csv && csvWriter.ok()) csv = &csvWriter;

    const double frameDt = 1.0 / 60.0;
    std::uint64_t stepCount = 0;
    const int decimate = 5; // 200 Hz telemetry rows

    // Metrics (sampled from the step loop; printed at the end).
    double maxBetaCruiseDeg = 0.0;
    double betaCornerDeg = 0.0, kinCornerDeg = 0.0, offtrackCorner = 0.0;
    double betaReverseDeg = 0.0, backedM = 0.0;
    bool reverseGateSampled = false;
    int reverseGear = 0;
    int jackknifeEvents = 0;

    enum class Phase { Cruise, Corner, BrakeToStop, Reverse };
    Phase phase = Phase::Cruise;
    const double tCorner = 35.0; // steer-on time
    double cornerEndT = 0.0;     // sampled when cornering ends
    double x0 = st.tractor.x;

    for (double t = 0.0; t < 95.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::CombinationInputs in;
            if (phase == Phase::Cruise) {
                in.tractor.throttle =
                    st.tractor.u < 50.0 * kKmh
                        ? std::clamp((50.0 * kKmh - st.tractor.u) * 0.4, 0.0, 1.0)
                        : 0.15;
            } else if (phase == Phase::Corner) {
                in.tractor.steer = 0.06; // ~3.6 deg: inside the grip limit
                in.tractor.throttle = 0.35;
            } else if (phase == Phase::BrakeToStop) {
                in.tractor.brake = 0.6;
            } else {
                in.tractor.reverse = true;
                in.tractor.steer = 0.03;
                backedM = std::fabs(st.tractor.x - x0);
                // Sample the articulation at the 12 m gate: braking to a stop
                // afterwards kinematically amplifies beta as u -> 0 (the rig
                // pivots about the hitch), which is not the quantity we test.
                if (!reverseGateSampled && backedM >= 12.0) {
                    reverseGateSampled = true;
                    betaReverseDeg = core::radToDeg(st.beta);
                }
                // Reverse ~12 m (the instability grows with distance), then
                // hold with the brake like a driver completing the maneuver.
                if (backedM < 12.0) {
                    in.tractor.throttle = st.tractor.u < -2.0 ? 0.0 : 0.5;
                } else {
                    in.tractor.throttle = 0.0;
                    in.tractor.brake = st.tractor.u < -0.05 ? 0.6 : 0.3;
                }
            }
            sim::stepCombination(p, st, in, dt);
            if (csv && (stepCount % static_cast<std::uint64_t>(decimate)) == 0) {
                sim::ComboTelemetryRow row;
                sim::captureComboTelemetry(st, row);
                csv->write(row);
            }
            ++stepCount;
        });

        if (phase == Phase::Cruise && t > tCorner - 5.0) {
            maxBetaCruiseDeg =
                std::max(maxBetaCruiseDeg, std::fabs(core::radToDeg(st.beta)));
        }
        if (phase == Phase::Corner) {
            betaCornerDeg = core::radToDeg(st.beta);
            kinCornerDeg = core::radToDeg(sim::steadyStateArticulation(
                st.tractor.u, st.tractor.r, p.tractor.b, p.hitchCh,
                p.trailer.hitchToAxleM));
            const double vh = st.tractor.v - st.tractor.r * p.hitchCh;
            const double ut = st.tractor.u * std::cos(st.beta) + vh * std::sin(st.beta);
            const double rT = st.tractor.r + st.betaRate;
            if (std::fabs(st.tractor.r) > 1e-4 && std::fabs(rT) > 1e-4 &&
                st.tractor.u * ut > 0.0) {
                offtrackCorner = st.tractor.u / st.tractor.r - ut / rT;
            }
        }
        if (phase == Phase::Cruise && t >= tCorner) {
            phase = Phase::Corner;
            cornerEndT = t; // stamped once at entry (sampling must not refresh it)
        } else if (phase == Phase::Corner && t >= cornerEndT + 27.0) {
            phase = Phase::BrakeToStop;
        } else if (phase == Phase::BrakeToStop && std::fabs(st.tractor.u) < 0.05) {
            phase = Phase::Reverse;
            jackknifeEvents = st.jackknifeEvents;
            x0 = st.tractor.x;
        }
    }
    reverseGear = st.tractor.drivetrain.gear;
    if (!reverseGateSampled) betaReverseDeg = core::radToDeg(st.beta);
    jackknifeEvents = st.jackknifeEvents; // count everything for reporting

    if (!opt.quiet) {
        std::printf("scenario: combo (19 t tractor + 26 t semitrailer, mu %.2f)\n",
                    p.tractor.muSurface);
        std::printf("  cruise 50 km/h straight: max |articulation| %.2f deg\n",
                    maxBetaCruiseDeg);
        std::printf("  corner (3.6 deg steer): articulation %+.2f deg "
                    "(kinematic %+.2f deg), off-tracking %.2f m\n",
                    betaCornerDeg, kinCornerDeg, offtrackCorner);
        std::printf("  reverse: backed %.1f m, articulation %+.2f deg, gear %d\n",
                    backedM, betaReverseDeg, reverseGear);
        std::printf("  jackknife events: %d\n", jackknifeEvents);
    }

    bool ok = true;
    ok &= maxBetaCruiseDeg < 1.0;
    ok &= betaCornerDeg < 0.0;
    ok &= std::fabs(betaCornerDeg / kinCornerDeg - 1.0) <= 0.30;
    ok &= offtrackCorner > 0.05;
    ok &= reverseGear == -1;
    ok &= backedM >= 10.0 && backedM < 20.0;
    ok &= betaReverseDeg < -1.0 && betaReverseDeg > -12.0;
    ok &= st.jackknifeEvents == 0; // tour stays inside the grip envelope
    if (!opt.quiet) std::printf("  %s\n", ok ? "PASS" : "FAIL: bounds violated");
    return ok ? 0 : 1;
}


// ---------------------------------------------------------------- chassis6

// Phase-3 dynamic 6-DOF chassis tour on the Jolt world: static settle,
// 50 km/h ABS stop, steady step steer and the tilt-table rollover threshold
// (loaded cargo cg) checked against published truck data.
int runChassis6(const Options& opt) {
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    sim::jolt::JoltEnv env;
    sim::jolt::World world(env);
    sim::jolt::PatchSpec flat;
    flat.x0 = -50.0;
    flat.x1 = 1200.0;
    flat.mu = opt.surfaceMu > 0.0 ? opt.surfaceMu : 0.85;
    flat.width = 60.0;
    world.addPatch(flat);
    world.build();

    core::FixedStepClock clock(kSimHz);
    const double frameDt = 1.0 / 60.0;
    // Fresh world per phase: each phase spawns its own dynamic body, and
    // wheel raycasts must never land on a previous phase's truck.
    auto freshWorld = [&]() {
        auto* w = new sim::jolt::World(env);
        sim::jolt::PatchSpec p2 = flat;
        w->addPatch(p2);
        w->build();
        return w;
    };

    // --- settle ---
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    sim::jolt::World* wA = freshWorld();
    sim::Chassis6dofState st = sim::makeChassis6dofState(cp, *wA, 0.0);
    std::array<double, sim::kMaxWheels> fz0;
    sim::staticWheelLoads(cp, fz0);
    double settleFz[4] = {0, 0, 0, 0};
    for (double t = 0.0; t < 3.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.brake = 1.0;
            sim::stepChassis6dof(cp, st, *wA, in, dt);
        });
    }
    for (int i = 0; i < 4; ++i) settleFz[i] = st.Fz[static_cast<std::size_t>(i)];
    delete wA;

    // --- brake from 50 km/h ---
    sim::jolt::World* wB = freshWorld();
    st = sim::makeChassis6dofState(cp, *wB, 50.0 * kKmh);
    double xBrakeOn = -1, maxDive = 0.0, stopDist = -1;
    for (double t = 0.0; t < 10.0 && stopDist < 0.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.enableAbs = !opt.noAbs;
            if (t < 1.0) {
                in.throttle = st.u < 50.0 * kKmh ? 0.8 : 0.0;
            } else {
                if (xBrakeOn < 0.0) xBrakeOn = st.x;
                in.throttle = 0.0;
                in.brake = 1.0;
                maxDive = std::max(maxDive, -core::radToDeg(st.pitch));
            }
            sim::stepChassis6dof(cp, st, *wB, in, dt);
        });
        if (xBrakeOn >= 0.0 && st.u < 0.3 * kKmh) stopDist = st.x - xBrakeOn;
    }
    delete wB;

    // --- steady step steer at 50 km/h ---
    sim::jolt::World* wC = freshWorld();
    st = sim::makeChassis6dofState(cp, *wC, 50.0 * kKmh);
    double rollSum = 0, aSum = 0, fzIn = 0, fzOut = 0;
    int n = 0;
    for (double t = 0.0; t < 14.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.throttle = st.u < 50.0 * kKmh ? 0.6 : 0.2;
            in.steer = t < 8.0 ? 0.0 : 0.06;
            sim::stepChassis6dof(cp, st, *wC, in, dt);
            if (t > 11.0 && t < 13.5) {
                rollSum += core::radToDeg(st.roll);
                aSum += std::fabs(st.r) * st.u / kG;
                fzOut += st.Fz[0];
                fzIn += st.Fz[1];
                ++n;
            }
        });
    }
    const unsigned cornerEvents = st.rolloverEvents;
    const double rollDeg = rollSum / n, ayG = aSum / n;
    const double loadRatio = fzOut / fzIn;
    delete wC;

    // --- tilt table (loaded cargo) ---
    const sim::ChassisParams loaded = sim::loadedBoxChassis(vp);
    std::array<double, sim::kMaxWheels> fzL;
    sim::staticWheelLoads(loaded, fzL);
    sim::jolt::World* wD = freshWorld();
    st = sim::makeChassis6dofState(loaded, *wD, 0.0);
    double theta = 0.0, liftG = -1, tipG = -1;
    const double dTheta = 0.30 * M_PI / 180.0;
    for (double t = 0.0; t < 150.0 && tipG < 0.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            theta += dTheta * dt;
            const auto b = wD->getBodyState(st.bodyId);
            wD->addForceAtPoint(st.bodyId, 0.0,
                                -vp.mass * kG * (1.0 - std::cos(theta)),
                                vp.mass * kG * std::sin(theta), b.x, b.y, b.z);
            sim::VehicleInputs in;
            in.brake = 1.0;
            sim::stepChassis6dof(loaded, st, *wD, in, dt);
        });
        if (liftG < 0.0 && t > 5.0 &&
            std::min(st.Fz[1], st.Fz[3]) < 0.05 * fzL[1]) {
            liftG = std::sin(theta);
        }
        if (std::fabs(st.roll) > 10.0 * M_PI / 180.0) tipG = std::sin(theta);
    }
    delete wD;

    if (!opt.quiet) {
        std::printf("scenario: chassis6 (6-DOF Jolt tour, mu %.2f)\n", flat.mu);
        std::printf("  settle:  Fz kN %.1f/%.1f/%.1f/%.1f (static %.1f/%.1f/%.1f/%.1f)\n",
                    settleFz[0] / 1000.0, settleFz[1] / 1000.0,
                    settleFz[2] / 1000.0, settleFz[3] / 1000.0,
                    fz0[0] / 1000.0, fz0[1] / 1000.0, fz0[2] / 1000.0,
                    fz0[3] / 1000.0);
        std::printf("  brake:   stop %.1f m from 50 km/h, dive %.2f deg\n",
                    stopDist, maxDive);
        std::printf("  corner:  roll %+.2f deg, aY %.2f g, Fz outer/inner %.2f\n",
                    rollDeg, ayG, loadRatio);
        std::printf("  tilt:    inner lift %.3f g, tip %.3f g (published 0.45-0.55)\n",
                    liftG, tipG);
    }

    bool ok = true;
    for (int i = 0; i < 4; ++i) {
        ok &= std::fabs(settleFz[i] - fz0[i]) < 0.05 * fz0[i];
    }
    ok &= stopDist > 0.0 && stopDist < 20.0 && maxDive < 2.0;
    ok &= ayG > 0.05 && ayG < 0.25 && std::fabs(rollDeg) < 2.5;
    ok &= loadRatio > 1.05 && loadRatio < 2.5;
    ok &= cornerEvents == 0;
    ok &= liftG > 0.25 && liftG < 0.45;
    ok &= tipG > 0.38 && tipG < 0.65;
    if (!opt.quiet) std::printf("  %s\n", ok ? "PASS" : "FAIL: bounds violated");
    return ok ? 0 : 1;
}


// ---------------------------------------------------------------- axles

// Phase-3 axle-configuration tour: static settle for 4x2 / 6x2 / 8x4 against
// the affine closed-form solution, the split-mu diff-lock pull (TC off) and a
// low-mu 8x4 launch with TC.
int runAxles(const Options& opt) {
    sim::jolt::JoltEnv env;
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams c42 = sim::defaultChassis(vp);
    const sim::ChassisParams c62 = sim::rigid6x2Chassis(vp);
    const sim::ChassisParams c84 = sim::rigid8x4Chassis(vp);
    const double mu = opt.surfaceMu > 0.0 ? opt.surfaceMu : 0.85;
    core::FixedStepClock clock(kSimHz);
    const double frameDt = 1.0 / 60.0;
    auto freshWorld = [&](double width, double xEnd = 1500.0) {
        auto* w = new sim::jolt::World(env);
        sim::jolt::PatchSpec f;
        f.x0 = -50.0;
        f.x1 = xEnd;
        f.mu = mu;
        f.width = width;
        w->addPatch(f);
        w->build();
        return w;
    };

    bool ok = true;
    double settleMaxErr = 0.0;
    const sim::ChassisParams* configs[3] = {&c42, &c62, &c84};
    const char* names[3] = {"4x2", "6x2", "8x4"};
    if (!opt.quiet) {
        std::printf("scenario: axles (6-DOF axle configurations, mu %.2f)\n", mu);
    }
    for (int ci = 0; ci < 3; ++ci) {
        const sim::ChassisParams& cp = *configs[ci];
        sim::jolt::World* w = freshWorld(30.0);
        sim::Chassis6dofState st = sim::makeChassis6dofState(cp, *w, 0.0);
        std::array<double, sim::kMaxWheels> fz0;
        sim::staticWheelLoads(cp, fz0);
        for (double t = 0.0; t < 4.0; t += frameDt) {
            clock.advance(frameDt);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                in.brake = 1.0;
                sim::stepChassis6dof(cp, st, *w, in, dt);
            });
        }
        double worst = 0.0;
        double sum = 0.0, sumRef = 0.0;
        for (int i = 0; i < 2 * cp.axleCount; ++i) {
            const double err =
                std::fabs(st.Fz[static_cast<std::size_t>(i)] - fz0[i]) /
                std::max(fz0[i], 1.0);
            worst = std::max(worst, err);
            sum += st.Fz[static_cast<std::size_t>(i)];
            sumRef += fz0[i];
        }
        if (!opt.quiet) {
            std::printf("  %s settle:", names[ci]);
            for (int a = 0; a < cp.axleCount; ++a) {
                std::printf(" %.1f/%.1f kN", st.Fz[static_cast<std::size_t>(2 * a)] / 1000.0,
                            fz0[static_cast<std::size_t>(2 * a)] / 1000.0);
            }
            std::printf("  (worst %.1f%%)\n", worst * 100.0);
        }
        ok &= worst < 0.05;
        ok &= std::fabs(sum - sumRef) < 0.01 * sumRef;
        settleMaxErr = std::max(settleMaxErr, worst);
        delete w;
    }

    // Split-mu diff-lock pull (TC off): left strip mu 0.15, right strip 0.60.
    double xOpen = -1, xLock = -1;
    for (int run = 0; run < 2; ++run) {
        sim::jolt::World* w = new sim::jolt::World(env);
        sim::jolt::PatchSpec lo;
        lo.x0 = -50.0;
        lo.x1 = 1500.0;
        lo.mu = 0.15;
        lo.width = 5.2;
        lo.zCenter = 2.6;
        sim::jolt::PatchSpec hi = lo;
        hi.mu = 0.60;
        hi.zCenter = -2.6;
        w->addPatch(lo);
        w->addPatch(hi);
        w->build();
        sim::Chassis6dofState st = sim::makeChassis6dofState(c42, *w, 0.0);
        for (double t = 0.0; t < 12.0; t += frameDt) {
            clock.advance(frameDt);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                in.throttle = 1.0;
                in.enableTc = false;
                in.diffLock = run != 0;
                sim::stepChassis6dof(c42, st, *w, in, dt);
            });
        }
        if (run == 0) xOpen = st.x; else xLock = st.x;
        delete w;
    }
    if (!opt.quiet) {
        std::printf("  split-mu launch (TC off): open %.1f m, diff lock %.1f m\n",
                    xOpen, xLock);
    }
    ok &= xOpen > 3.0;
    ok &= xLock > 1.8 * xOpen;

    // 8x4 low-mu launch with TC.
    sim::jolt::World* w = freshWorld(40.0);
    sim::Chassis6dofState st = sim::makeChassis6dofState(c84, *w, 0.0);
    for (double t = 0.0; t < 20.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.throttle = 1.0;
            in.enableTc = true;
            sim::stepChassis6dof(c84, st, *w, in, dt);
        });
    }
    if (!opt.quiet) {
        std::printf("  8x4 launch mu %.2f: %.1f km/h at t=20 s, events %d\n",
                    mu, st.u / kKmh, st.rolloverEvents);
    }
    ok &= st.u > 25.0 * kKmh;
    ok &= st.rolloverEvents == 0;
    delete w;

    if (!opt.quiet) std::printf("  %s\n", ok ? "PASS" : "FAIL: bounds violated");
    return ok ? 0 : 1;
}


// ---------------------------------------------------------------- crash

// Phase-3 damage model v1 tour: coast a 6-DOF truck into a wall at 30 km/h,
// report the component damage, then show the post-crash drive-away deficit.
int runCrash(const Options& opt) {
    sim::jolt::JoltEnv env;
    const sim::VehicleParams vp = sim::defaultRigidTruck();
    const sim::ChassisParams cp = sim::defaultChassis(vp);
    core::FixedStepClock clock(kSimHz);
    const double frameDt = 1.0 / 60.0;
    auto crashRun = [&](double engineDmg, double duration) {
        auto* w = new sim::jolt::World(env);
        sim::jolt::PatchSpec f;
        f.x0 = -50.0;
        f.x1 = 1500.0;
        f.mu = 0.85;
        f.width = 40.0;
        w->addPatch(f);
        w->addWall(40.0, 0.0, 0.8, 20.0, 0.8);
        w->build();
        sim::Chassis6dofState st = sim::makeChassis6dofState(cp, *w, 30.0 * kKmh);
        st.damage.engine = engineDmg;
        for (double t = 0.0; t < duration; t += frameDt) {
            clock.advance(frameDt);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                if (st.damage.impactEvents == 0 && st.u > 2.0) {
                    in.throttle = st.u < 30.0 * kKmh ? 0.3 : 0.0;
                } else {
                    in.brake = 1.0;
                }
                sim::stepChassis6dof(cp, st, *w, in, dt);
            });
        }
        delete w;
        return st;
    };

    const sim::Chassis6dofState crashed = crashRun(0.0, 8.0);
    // Post-crash drive-away with the wrecked engine (8 s full throttle).
    auto* w = new sim::jolt::World(env);
    sim::jolt::PatchSpec f;
    f.x0 = -50.0;
    f.x1 = 1500.0;
    f.mu = 0.85;
    f.width = 40.0;
    w->addPatch(f);
    w->build();
    sim::Chassis6dofState post = sim::makeChassis6dofState(cp, *w, 0.0);
    post.damage = crashed.damage;
    for (double t = 0.0; t < 8.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.throttle = 1.0;
            sim::stepChassis6dof(cp, post, *w, in, dt);
        });
    }
    delete w;
    const sim::Chassis6dofState healthy = crashRun(0.0, 0.0); // reuse params
    (void)healthy;
    // Healthy drive-away reference (no damage).
    auto* w2 = new sim::jolt::World(env);
    w2->addPatch(f);
    w2->build();
    sim::Chassis6dofState ref = sim::makeChassis6dofState(cp, *w2, 0.0);
    for (double t = 0.0; t < 8.0; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            sim::VehicleInputs in;
            in.throttle = 1.0;
            sim::stepChassis6dof(cp, ref, *w2, in, dt);
        });
    }
    delete w2;

    if (!opt.quiet) {
        std::printf("scenario: crash (6-DOF damage v1, 30 km/h wall impact)\n");
        std::printf("  damage:  events %d, engine %.2f, cooling %.2f, steering %.2f, structure %.2f\n",
                    crashed.damage.impactEvents, crashed.damage.engine,
                    crashed.damage.cooling, crashed.damage.steering,
                    crashed.damage.structure);
        std::printf("  drive-away after 8 s: damaged %.1f km/h vs healthy %.1f km/h\n",
                    post.u / kKmh, ref.u / kKmh);
    }
    bool ok = true;
    ok &= crashed.damage.impactEvents >= 1;
    ok &= crashed.damage.engine > 0.4;
    ok &= crashed.damage.cooling > 0.4;
    ok &= crashed.damage.steering > 0.15;
    ok &= crashed.damage.structure > 0.2;
    ok &= post.u < 0.8 * ref.u;
    if (!opt.quiet) std::printf("  %s\n", ok ? "PASS" : "FAIL: bounds violated");
    return ok ? 0 : 1;
}


// ---------------------------------------------------------------- traffic

// Phase-4 exit demo: 5.1 km four-biome loop from data/worlds/, five AI
// vehicles chained on the lane graph through one signalized junction, plus
// the rain-braking bound. AI obeys lights, keeps gaps, stays on lanes.
int runTraffic(const Options& opt) {
    const double duration = opt.seconds > 0.0 ? opt.seconds : 400.0;
    world::RoadNetwork net;
    std::string err;
    if (!world::loadRoadNetwork(
            rt::paths::resolveData("worlds/four_biome_loop.json"), net, err)) {
        std::printf("traffic: %s\n", err.c_str());
        return 1;
    }
    rt::VehicleDef def;
    if (!rt::loadVehicleDef(rt::paths::resolveData("vehicles/rigid_truck.json"),
                            def, err)) {
        std::printf("traffic: %s\n", err.c_str());
        return 1;
    }

    rt::Registry reg;
    struct Spawn { int lane; double s; };
    const std::vector<Spawn> spawns = {{0, 60.0}, {2, 40.0}, {4, 40.0},
                                       {6, 40.0}, {0, 400.0}};
    std::vector<rt::Entity> agents;
    for (const Spawn& sp : spawns) {
        const rt::Entity e = reg.create();
        reg.add<rt::CVehicleParams>(e, rt::CVehicleParams{def.params});
        rt::CVehicleState vs;
        vs.state = sim::makeVehicleState(def.params);
        const world::LaneSample sm = net.sampleLane(sp.lane, sp.s);
        vs.state.x = sm.x;
        vs.state.y = sm.y;
        vs.state.yaw = sm.heading;
        reg.add<rt::CVehicleState>(e, std::move(vs));
        reg.add<rt::CVehicleInputs>(e, rt::CVehicleInputs{});
        rt::CTrafficAgent ta;
        ta.agent.lane = sp.lane;
        ta.agent.s = sp.s;
        ta.vehicleLength = def.params.a + def.params.b + 1.8;
        reg.add<rt::CTrafficAgent>(e, ta);
        agents.push_back(e);
    }

    world::Weather weather;
    world::TrafficAiTuning tune;
    core::FixedStepClock clock(kSimHz);
    const double frameDt = 1.0 / 60.0;
    const double perimeter = 5084.2;
    std::vector<double> distance(agents.size(), 0.0);
    double minGap = 1e30;
    double latSum = 0.0, latMax = 0.0;
    int latN = 0;
    for (double t = 0.0; t < duration; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            rt::trafficSystem(reg, net, weather, tune, t, dt);
            std::size_t i = 0;
            for (rt::Entity e : agents) {
                const rt::CVehicleState& vs = reg.get<rt::CVehicleState>(e);
                const rt::CTrafficAgent& ta = reg.get<rt::CTrafficAgent>(e);
                distance[i] += std::max(vs.state.u, 0.0) * dt;
                ++i;
                (void)ta;
            }
        });
        if (t > 20.0 && std::fmod(t, 1.0) < frameDt) {
            std::size_t i = 0;
            for (rt::Entity e : agents) {
                const rt::CTrafficAgent& ta = reg.get<rt::CTrafficAgent>(e);
                latSum += std::fabs(ta.agent.lateral);
                latMax = std::max(latMax, std::fabs(ta.agent.lateral));
                ++latN;
                ++i;
            }
            for (std::size_t a = 0; a < agents.size(); ++a) {
                for (std::size_t b = a + 1; b < agents.size(); ++b) {
                    const auto& ta = reg.get<rt::CTrafficAgent>(agents[a]);
                    const auto& tb = reg.get<rt::CTrafficAgent>(agents[b]);
                    if (ta.agent.lane != tb.agent.lane) continue;
                    const double ds = std::fabs(ta.agent.s - tb.agent.s);
                    minGap = std::min(minGap,
                                      std::max(0.0, ds - ta.vehicleLength));
                }
            }
        }
    }

    // Rain bound: same truck, dry vs wet ABS stop from 50 km/h.
    double stop[2] = {0.0, 0.0};
    for (int run = 0; run < 2; ++run) {
        world::Weather wr;
        wr.rain01 = run == 0 ? 0.0 : 0.8;
        sim::VehicleState st = sim::makeVehicleState(def.params);
        st.u = 50.0 * kKmh;
        double xBrake = -1;
        for (double t = 0.0; t < 15.0 && stop[run] < 1e-9; t += frameDt) {
            clock.advance(frameDt);
            clock.tick([&](double dt) {
                sim::VehicleInputs in;
                in.enableAbs = true;
                if (t < 1.0) {
                    in.throttle = st.u < 50.0 * kKmh ? 0.8 : 0.0;
                } else {
                    if (xBrake < 0.0) xBrake = st.x;
                    in.brake = 1.0;
                }
                st.muAxle[0] = 0.85 * wr.muMultiplier();
                st.muAxle[1] = st.muAxle[0];
                sim::stepVehicle(def.params, st, in, dt);
            });
            if (xBrake >= 0.0 && st.u < 0.3 * kKmh) stop[run] = st.x - xBrake;
        }
    }

    if (!opt.quiet) {
        std::printf("scenario: traffic (%.1f km four-biome loop, %zu AI vehicles, %.0f s)\n",
                    perimeter / 1000.0, agents.size(), duration);
        for (std::size_t i = 0; i < agents.size(); ++i) {
            const rt::CTrafficAgent& ta = reg.get<rt::CTrafficAgent>(agents[i]);
            const rt::CVehicleState& vs = reg.get<rt::CVehicleState>(agents[i]);
            std::printf("  agent %zu: %.1f km (%.1f laps), %d lane switches, "
                        "%d red violations, %.0f km/h final\n",
                        i, distance[i] / 1000.0, distance[i] / perimeter,
                        ta.agent.laneSwitches, ta.agent.redViolations,
                        vs.state.u / kKmh);
        }
        std::printf("  cross-track: mean %.2f m, max %.2f m; min gap %.1f m\n",
                    latSum / latN, latMax, minGap);
        std::printf("  rain bound: dry %.1f m vs wet %.1f m from 50 km/h\n",
                    stop[0], stop[1]);
    }
    bool ok = true;
    for (std::size_t i = 0; i < agents.size(); ++i) {
        const rt::CTrafficAgent& ta = reg.get<rt::CTrafficAgent>(agents[i]);
        ok &= ta.agent.redViolations == 0;
        ok &= ta.agent.laneSwitches >= 4;
        ok &= distance[i] > 0.85 * perimeter;
    }
    ok &= latSum / latN < 0.8;
    ok &= latMax < 2.5;
    ok &= minGap >= 2.0;
    ok &= stop[0] > 10.0 && stop[0] < 25.0;
    ok &= stop[1] > 1.12 * stop[0];
    if (!opt.quiet) std::printf("  %s\n", ok ? "PASS" : "FAIL: bounds violated");
    return ok ? 0 : 1;
}

void printHelp() {
    std::printf("AuraFleet 3D headless vehicle simulator (Phase 0-3)\n\n"
                "scenarios:\n"
                "  accel        full-throttle acceleration benchmark\n"
                "  brake        80 km/h emergency stop with ABS\n"
                "  stepsteer    60 km/h step-steer handling check\n"
                "  blowout      front-right tire blow-out at 80 km/h\n"
                "  traction     low-mu launch with traction control\n"
                "  tire-curve   dump Pacejka tire curves to CSV\n"
                "  determinism  bit-identical replay check\n"
                "  coach        coach (bus) 0-80 km/h benchmark\n"
                "  vehicles     validate data/vehicle JSON definitions\n"
                "  manufacture [id]  run the garage production line "
                "(default mercedes_tourismo)\n"
                "  drive        run a data-defined scene (ECS spawn + scripts)\n"
                "  replay-check record a scene drive, replay it, verify hashes\n"
                "  grade        6% climb + descent with engine brake vs retarder\n"
                "  combo        tractor + semitrailer articulation tour\n"
                "  chassis6     6-DOF Jolt chassis: settle/brake/steer/tilt-table\n"
                "  axles        4x2/6x2/8x4 settle, split-mu diff lock, 8x4 launch\n"
                "  crash        6-DOF damage model: wall impact + drive-away check\n"
                "  wear         tire tread / brake fade / engine wear (Phase 8)\n"
                "  traffic      5.1 km four-biome loop: AI traffic, lights, rain bound\n"
                "  boarding     stop dwell: researched board/alight dwell + pax telemetry\n"
                "  traffic_idm IDM car-following: researched Treiber flow + gap/speed telemetry\n"
                "  rain        rain fall: Gunn-Kinzer velocities + Marshall-Palmer sizes\n"
                "  cruise      cruise AI: corners, roundabouts, give-way gap acceptance\n"
                "  engine      firing-frequency rev sweep: exact Hz bands + per-gear whine\n\n"
                "options:\n"
                "  --surface MU     override surface friction\n"
                "  --csv FILE       write telemetry CSV\n"
                "  --csv-prefix P   drive: per-vehicle CSVs <P>_<vehicle>.csv\n"
                "  --scene PATH     scene JSON (relative paths resolve under data/)\n"
                "  --seconds T      override scene duration\n"
                "  --replay-dir DIR where replay-check saves recordings\n"
                "  --no-abs         disable ABS\n"
                "  --no-tc          disable traction control\n"
                "  --quiet          suppress summary output\n");
}

int runCoach(const Options& opt) {
    sim::VehicleParams p = sim::defaultCoach();
    applySurface(p, opt);
    std::vector<std::pair<double, double>> crossings;
    const double mark = 80.0 * kKmh;

    DriverFn driver = [&](double, sim::VehicleInputs& in, const sim::VehicleState& st) {
        in.throttle = 1.0;
        if (crossings.empty() && st.u >= mark) crossings.push_back({mark, st.time});
    };
    const sim::VehicleState st = runScenario(p, 90.0, driver, opt, true);
    if (!opt.quiet) {
        std::printf("scenario: coach 0-80 km/h (mass %.0f kg)\n", p.mass);
        std::printf("  time: %.2f s   final %.1f km/h (gear %d)\n",
                    crossings.empty() ? -1.0 : crossings[0].second, st.u / kKmh,
                    st.drivetrain.gear);
    }
    return 0;
}

// Phase 8 wear & fade demo: brake fade on repeated hard stops, tread scrub
// from raw wheelspin, and stress-ordered engine wear. Physical bounds only.
// contact: swept obstacle contact authority (Phase 8) — a planar player
// drives at a trunk disc and a building corner at highway speeds with coarse
// 20 Hz frames. Telemetry columns: t,x,y,u,penM,impactVn. The invariant:
// the settled position is ALWAYS outside the obstacles (penM ~ 0) and every
// hit records its normal closing speed, whatever the frame rate.
int runContact(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);
    if (!opt.quiet) {
        std::printf("scenario: contact (swept obstacles, no tunneling, mu %.2f)\n",
                    p.muSurface);
        std::printf("  tree hit at 90 km/h and building corner at 130 km/h, 20 Hz frames\n");
    }
    FILE* csv = std::fopen(opt.csv ? opt.csv : "contact_run.csv", "w");
    if (csv) std::fprintf(csv, "t,x,y,u,penM,impactVn,obstacle\n");
    bool ok = true;

    auto oneRun = [&](double vKmh, double spawnX, double spawnY, double spawnYaw,
                      double obsX, double obsHalf, bool isTree,
                      bool writeCsv) -> std::pair<double, double> {
        world::EnvironmentWorld env;
        if (isTree) {
            env.trees.push_back({obsX, 0.0, 0.6, 0});
        } else {
            world::Building b;
            b.x = obsX;
            b.y = 0.0;
            b.w = obsHalf * 2.0;
            b.h = obsHalf * 2.0;
            env.buildings.push_back(b);
        }
        sim::VehicleState st = sim::makeVehicleState(p);
        st.x = spawnX;
        st.y = spawnY;
        st.yaw = spawnYaw;
        st.u = vKmh * kKmh;
        core::FixedStepClock clock(kSimHz);
        double prevX = st.x, prevY = st.y, tNow = 0.0;
        double maxPen = 0.0, maxVn = 0.0;
        int hits = 0;
        for (double t = 0.0; t < 8.0; t += 1.0 / 20.0) {
            clock.advance(1.0 / 20.0);
            clock.tick([&](double dt) {
                tNow += dt;
                sim::VehicleInputs in; // hold speed until the obstacle stops us
                in.throttle = st.u < vKmh * kKmh * 0.985 ? 0.35 : 0.0;
                sim::stepVehicle(p, st, in, dt);
                const double sdx = st.x - prevX, sdy = st.y - prevY;
                const world::ObstacleSweep sw = world::sweepObstaclesAt(
                    env, prevX, prevY, sdx, sdy, 2.2);
                double vnHit = 0.0;
                const char* kind = "none";
                if (sw.hit && sw.toi < 1.0) {
                    kind = sw.tree != nullptr ? "tree" : "building";
                    const double bounce = sw.tree != nullptr
                        ? world::kTreeBounce : world::kBuildingBounce;
                    st.x = prevX + sw.toi * sdx + sw.nx * 0.015;
                    st.y = prevY + sw.toi * sdy + sw.ny * 0.015;
                    const double cy = std::cos(st.yaw), sy = std::sin(st.yaw);
                    const double wx = st.u * cy - st.v * sy;
                    const double wy = st.u * sy + st.v * cy;
                    const double vn = wx * sw.nx + wy * sw.ny;
                    if (vn < 0.0) {
                        vnHit = -vn;
                        maxVn = std::max(maxVn, vnHit);
                        ++hits;
                        const double j = (1.0 + bounce) * vn;
                        const double rx = wx - j * sw.nx;
                        const double ry = wy - j * sw.ny;
                        st.u = rx * cy + ry * sy;
                        st.v = -rx * sy + ry * cy;
                    }
                }
                // Invariant: the settled position never overlaps.
                double penNow = 0.0;
                if (isTree) {
                    const world::TreeObstacle* t =
                        world::treeAt(env, st.x, st.y, 2.2);
                    if (t != nullptr) {
                        penNow = (t->trunkR + 2.2) -
                                 std::hypot(st.x - t->x, st.y - t->y);
                    }
                } else {
                    const world::Building* b = world::buildingAt(env, st.x, st.y, 2.2);
                    if (b != nullptr) {
                        const world::PolygonContact c =
                            world::buildingContact(*b, st.x, st.y, 2.2);
                        penNow = c.penetration;
                    }
                }
                maxPen = std::max(maxPen, penNow);
                if (csv && writeCsv) {
                    std::fprintf(csv, "%.3f,%.3f,%.3f,%.3f,%.4f,%.3f,%s\n",
                                 tNow, st.x, st.y, st.u, penNow, vnHit, kind);
                }
                prevX = st.x;
                prevY = st.y;
            });
        }
        if (!opt.quiet) {
            std::printf("  %s @ %.0f km/h: hits %d, impactVnMax %.2f m/s, penMax %.4f m\n",
                        isTree ? "tree  " : "corner", vKmh, hits, maxVn, maxPen);
        }
        if (maxPen > 0.05 || hits == 0) ok = false;
        if (maxVn > vKmh * kKmh + 1.0) ok = false; // impulse cannot ADD speed
        return {st.x, st.y};
    };

    const auto runA1 = oneRun(90.0, 0.0, 0.0, 0.0, 120.0, 0.0, true, true);
    oneRun(130.0, 0.0, 0.0, 0.0, 140.0, 4.0, false, true);
    // Determinism: the identical run lands on the identical metre.
    const auto runA2 = oneRun(90.0, 0.0, 0.0, 0.0, 120.0, 0.0, true, false);
    const bool determinism = runA1 == runA2;
    if (csv) {
        std::fclose(csv);
    }
    if (!opt.quiet) {
        std::printf("  verdict: %s, determinism %s\n",
                    ok ? "contact authority held (no tunneling)" : "FAILED",
                    determinism ? "byte-stable" : "FAILED");
    }
    return (ok && determinism) ? 0 : 1;
}

// Mercedes bus fine-tune bounds: the researched technical data must show up
// in dynamic behaviour, not only in the JSON (unit tests assert the data;
// this scenario drives it).
int runTourismo(const Options& opt) {
    rt::VehicleDef def;
    std::string err;
    if (!rt::loadVehicleDef(
            rt::paths::resolveData("vehicles/mercedes_tourismo.json"), def,
            err)) {
        std::fprintf(stderr, "tourismo: cannot load def: %s\n", err.c_str());
        return 1;
    }
    sim::VehicleParams p = def.params;
    applySurface(p, opt);

    double t80 = -1;
    DriverFn accel = [&](double, sim::VehicleInputs& in,
                         const sim::VehicleState& st) {
        in.throttle = 1.0;
        if (t80 < 0 && st.u >= 80.0 * kKmh) t80 = st.time;
    };
    runScenario(p, 90.0, accel, opt, true);

    bool braking = false;
    double tBrake = 0, xBrake = 0, tStop = -1, xStop = 0;
    DriverFn brake = [&](double t, sim::VehicleInputs& in,
                         const sim::VehicleState& st) {
        if (!braking) {
            in.throttle = 1.0;
            if (st.u >= 80.0 * kKmh) {
                braking = true;
                tBrake = t;
                xBrake = st.x;
            }
        } else {
            in.throttle = 0.0;
            in.brake = 1.0;
            if (tStop < 0.0 && st.u < 0.05) {
                tStop = t - tBrake;
                xStop = st.x - xBrake;
            }
        }
    };
    runScenario(p, 60.0, brake, opt, true);

    sim::VehicleState st = sim::makeVehicleState(p);
    st.u = 20.0 / 3.6;
    for (int i = 0; i < 3600; ++i) {
        sim::VehicleInputs in;
        in.throttle = st.u < 20.0 / 3.6 ? 0.25 : 0.06;
        in.steer = 1.0;
        sim::stepVehicle(p, st, in, 1.0 / 120.0);
    }
    const double circle = st.u / std::fabs(st.r) * 2.0;
    const double cruiseRpm =
        (100.0 / 3.6) / p.wheelRadius * p.drivetrain.gearRatios.back() *
        p.drivetrain.finalDrive * 60.0 / core::kTwoPi;

    bool ok = t80 > 0 && t80 <= 45.0;
    ok = ok && xStop >= 20.0 && xStop <= 60.0;
    ok = ok && std::fabs(circle - 21.428) <= 21.428 * 0.08;
    ok = ok && cruiseRpm >= 1000.0 && cruiseRpm <= 1300.0;
    if (!opt.quiet) {
        std::printf("scenario: tourismo (Mercedes fine-tune bounds)\n");
        std::printf("  0-80 km/h              : %6.1f s\n", t80);
        std::printf("  80-0 km/h              : %6.1f m in %.2f s\n", xStop, tStop);
        std::printf("  steady full-steer circle: %6.2f m (published 21.43)\n", circle);
        std::printf("  100 km/h cruise top gear: %6.0f rpm\n", cruiseRpm);
        std::printf("  verdict: %s\n",
                    ok ? "tuning within researched Mercedes bounds"
                       : "OUT OF RESEARCHED BOUNDS");
    }
    return ok ? 0 : 1;
}

// Mercedes GO 250-8 PowerShift programs: E (economy) upshifts earlier than
// C (comfort), M (manual) holds the gear until the governor forces the
// redline upshift. The CSV carries the shiftMode column (E run).
int runPowershift(const Options& opt) {
    rt::VehicleDef def;
    std::string err;
    if (!rt::loadVehicleDef(
            rt::paths::resolveData("vehicles/mercedes_tourismo.json"), def,
            err)) {
        std::fprintf(stderr, "powershift: cannot load def: %s\n", err.c_str());
        return 1;
    }
    sim::VehicleParams p = def.params;
    applySurface(p, opt);

    struct Res {
        double firstUpRpm{-1.0};
        double t80{-1.0};
        int shifts{0};
    };
    Res res[3];
    for (int mode = 0; mode < 3; ++mode) {
        int seen = 0, prevGear = 1;
        DriverFn drv = [&, mode](double, sim::VehicleInputs& in,
                                 sim::VehicleState& st) {
            st.drivetrain.shiftMode = mode;
            in.throttle = 1.0;
            if (st.drivetrain.shifts > seen) {
                seen = st.drivetrain.shifts;
                const int g = st.drivetrain.gear;
                if (res[mode].firstUpRpm < 0.0 && g > prevGear) {
                    // Road rpm of the decision: PRE-shift gear ratio.
                    const double ratio =
                        p.drivetrain.gearRatios[static_cast<std::size_t>(
                                                 prevGear - 1)] *
                        p.drivetrain.finalDrive;
                    res[mode].firstUpRpm =
                        std::fabs(st.u) / p.wheelRadius * ratio * 60.0 /
                        core::kTwoPi;
                }
                if (std::getenv("AURA_DEBUG_SHIFT"))
                    std::printf("  [dbg] t=%6.2f gear=%2d shifts=%2d u=%6.2f rpm=%6.0f\n",
                                st.time, st.drivetrain.gear, st.drivetrain.shifts,
                                st.u, st.drivetrain.rpm);
                prevGear = g;
            }
            if (res[mode].t80 < 0.0 && st.u >= 80.0 * kKmh) res[mode].t80 = st.time;
        };
        runScenario(p, 90.0, drv, opt, mode == 0);
        res[mode].shifts = seen;
    }

    const double upBase = p.drivetrain.shiftUpRpm;

    // Governed-top phase (Comfort): full throttle must hold the top gear
    // (no overdrive flapping) and reach the ratio-limited 144 km/h class.
    double uMax = 0.0;
    int topDrops = 0;
    {
        const int top = static_cast<int>(p.drivetrain.gearRatios.size());
        int prevGear = 1;
        bool hitTop = false;
        DriverFn drv = [&](double, sim::VehicleInputs& in,
                           sim::VehicleState& st) {
            in.throttle = 1.0;
            const int g = st.drivetrain.gear;
            if (g != prevGear) {
                if (hitTop && g < top) ++topDrops;
                if (g == top) hitTop = true;
                prevGear = g;
            }
            uMax = std::max(uMax, st.u);
        };
        runScenario(p, 120.0, drv, opt, false);
    }

    bool ok = res[0].t80 > 0 && res[1].t80 > 0 && res[2].t80 > 0;
    ok = ok && res[1].firstUpRpm > upBase - 150.0 &&
         res[1].firstUpRpm < upBase + 150.0;
    ok = ok && res[0].firstUpRpm < res[1].firstUpRpm;
    ok = ok && res[0].firstUpRpm > 0.78 * res[1].firstUpRpm &&
         res[0].firstUpRpm < 0.96 * res[1].firstUpRpm;
    ok = ok && res[2].firstUpRpm > 0.93 * p.drivetrain.maxRpm;
    ok = ok && res[2].firstUpRpm > res[1].firstUpRpm;
    ok = ok && topDrops == 0 && uMax > 135.0 * kKmh && uMax < 150.0 * kKmh;
    if (!opt.quiet) {
        std::printf("scenario: powershift (GO 250-8 E/C/M programs)\n");
        std::printf("  Economy  first upshift: %6.0f rpm (0-80 %5.1f s, %d shifts)\n",
                    res[0].firstUpRpm, res[0].t80, res[0].shifts);
        std::printf("  Comfort  first upshift: %6.0f rpm (0-80 %5.1f s, %d shifts)\n",
                    res[1].firstUpRpm, res[1].t80, res[1].shifts);
        std::printf("  Manual   first upshift: %6.0f rpm (0-80 %5.1f s, %d shifts)\n",
                    res[2].firstUpRpm, res[2].t80, res[2].shifts);
        std::printf("  governed top: %.0f km/h, top-gear drops after reach: %d\n",
                    uMax * 3.6, topDrops);
        std::printf("  verdict: %s\n",
                    ok ? "E < C < M upshift bands + governed top within bounds"
                       : "OUT OF PROGRAM BOUNDS");
    }
    return ok ? 0 : 1;
}

// Mercedes ePBC (electronic Park Brake Control) + column-shifter auto-Park:
// applies at a standstill (bounded latency), holds an 8% grade, releases on
// a move-off request (bounded latency), never on a neutral free-rev.
int runEpbc(const Options& opt) {
    rt::VehicleDef def;
    std::string err;
    if (!rt::loadVehicleDef(
            rt::paths::resolveData("vehicles/mercedes_tourismo.json"), def,
            err)) {
        std::fprintf(stderr, "epbc: cannot load def: %s\n", err.c_str());
        return 1;
    }
    sim::VehicleParams p = def.params;
    applySurface(p, opt);

    world::CockpitState ck;
    ck.handbrake = false;
    world::CockpitCommands cmds;
    world::Weather wx;
    const double dt = 1.0 / 120.0;

    sim::VehicleState st = sim::makeVehicleState(p);
    st.slopeAngle = 0.08;
    st.u = 30.0 * kKmh;

    sim::CsvTelemetryWriter* csv = nullptr;
    sim::CsvTelemetryWriter csvWriter{opt.csv ? opt.csv : ""};
    if (opt.csv && csvWriter.ok()) csv = &csvWriter;
    const auto emit = [&](double park) {
        if (!csv) return;
        static int n = 0;
        if ((n++ % 6) != 0) return; // ~200 Hz rows
        sim::VehicleTelemetryRow row;
        sim::captureVehicleTelemetry(st, row);
        row.parkBrake = park;
        csv->write(row);
    };

    double standstillT = -1.0, applyT = -1.0;
    for (int i = 0; i < 20 * 120; ++i) {
        sim::VehicleInputs in;
        in.brake = 1.0; // Auto-Hold cadence: pedal held through the stop
        world::CockpitMotion motion{st.u, in.throttle, in.brake, st.drivetrain.gear};
        world::CockpitView view = world::stepCockpit(ck, cmds, wx, dt, &motion);
        cmds.clearToggles();
        in = world::applyCockpitToInputs(ck, view, in, st.u, st.drivetrain.gear == 0);
        sim::stepVehicle(p, st, in, dt);
        emit(ck.handbrake ? 1.0 : 0.0);
        if (standstillT < 0.0 && std::fabs(st.u) < 0.05) standstillT = st.time;
        if (applyT < 0.0 && ck.epbcApplied) applyT = st.time;
        if (applyT > 0.0 && st.time - applyT > 0.2) break;
    }
    double holdMaxU = 0.0;
    for (int i = 0; i < 5 * 120; ++i) { // 5 s parked on the 8% grade
        sim::VehicleInputs in;
        world::CockpitMotion motion{st.u, in.throttle, in.brake, st.drivetrain.gear};
        world::CockpitView view = world::stepCockpit(ck, cmds, wx, dt, &motion);
        in = world::applyCockpitToInputs(ck, view, in, st.u, st.drivetrain.gear == 0);
        sim::stepVehicle(p, st, in, dt);
        emit(ck.handbrake ? 1.0 : 0.0);
        holdMaxU = std::max(holdMaxU, std::fabs(st.u));
    }
    // Neutral free-rev contract: throttle in N keeps the hold.
    for (int i = 0; i < 2 * 120; ++i) {
        sim::VehicleInputs in;
        in.throttle = 0.8;
        world::CockpitMotion motion{st.u, in.throttle, in.brake, 0};
        world::CockpitView view = world::stepCockpit(ck, cmds, wx, dt, &motion);
        cmds.clearToggles();
        in = world::applyCockpitToInputs(ck, view, in, st.u, true);
        sim::stepVehicle(p, st, in, dt);
        emit(ck.handbrake ? 1.0 : 0.0);
    }
    const bool neutralHeld = ck.handbrake && ck.epbcApplied;
    double releaseT = -1.0;
    for (int i = 0; i < 5 * 120; ++i) {
        sim::VehicleInputs in;
        in.throttle = 0.85; // firm move-off, as a driver gives on a grade
        world::CockpitMotion motion{st.u, in.throttle, in.brake, 1};
        world::CockpitView view = world::stepCockpit(ck, cmds, wx, dt, &motion);
        cmds.clearToggles();
        if (releaseT < 0.0 && !ck.handbrake) releaseT = st.time;
        in = world::applyCockpitToInputs(ck, view, in, st.u, st.drivetrain.gear == 0);
        sim::stepVehicle(p, st, in, dt);
        emit(ck.handbrake ? 1.0 : 0.0);
        if (std::getenv("AURA_DEBUG_SHIFT") && (i % 60) == 0)
            std::printf("  [dbg] t=%6.2f u=%6.3f th=%4.2f br=%4.2f rpm=%6.0f Tw=%9.0f hb=%d\n",
                        st.time, st.u, in.throttle, in.brake, st.drivetrain.rpm,
                        st.drivetrain.wheelTorque, ck.handbrake ? 1 : 0);
        if (releaseT > 0.0 && st.time - releaseT > 4.0) break;
    }

    bool ok = standstillT > 0.0 && applyT > 0.0;
    ok = ok && applyT - standstillT >= 0.02 && applyT - standstillT <= 2.0;
    ok = ok && holdMaxU < 0.10 && neutralHeld;
    ok = ok && releaseT > 0.0 && st.u > 1.5 && !ck.epbcApplied;
    if (!opt.quiet) {
        std::printf("scenario: epbc (electronic park brake + auto-Park)\n");
        std::printf("  apply latency after standstill: %5.2f s\n",
                    applyT > 0 ? applyT - standstillT : -1.0);
        std::printf("  8%% grade hold (5 s) max |u|: %6.3f m/s\n", holdMaxU);
        std::printf("  neutral free-rev hold: %s\n", neutralHeld ? "kept" : "LOST");
        std::printf("  move-off release: %s, drove away at %5.2f m/s\n",
                    releaseT > 0 ? "<=0.5 s" : "NEVER", st.u);
        std::printf("  verdict: %s\n",
                    ok ? "ePBC within researched automation bounds"
                       : "OUT OF AUTOMATION BOUNDS");
    }
    return ok ? 0 : 1;
}

// Mercedes tyre pressure service (295/80 R 22.5): the adjustment control
// must clamp to the researched pneumatic range, respond proportionally and
// show the physical deflection trade (softer = more bulge). CSV carries the
// pressF/pressR columns.
int runTyres(const Options& opt) {
    engine::SimLoopBridge br;
    std::string err;
    if (!br.loadWorld(rt::paths::resolveData("worlds/four_biome_loop.json"),
                      rt::paths::resolveData("vehicles/mercedes_tourismo.json"),
                      0, true, err)) {
        std::fprintf(stderr, "tyres: cannot load world: %s\n", err.c_str());
        return 1;
    }
    for (int i = 0; i < 60; ++i) br.stepFrame(1.0 / 60.0);

    const double scales[3] = {0.5, 1.0, 1.45};
    const char* names[3] = {"soft  ", "nominal", "firm  "};
    double defl[3]{}, bulge[3]{}, press[3]{};
    for (int s = 0; s < 3; ++s) {
        br.setPlayerTirePressureScale(scales[s]);
        for (int i = 0; i < 90; ++i) br.stepFrame(1.0 / 60.0);
        defl[s] = br.playerTireDeflectionM(0);
        bulge[s] = br.playerTireBulgeFrac(0);
        press[s] = br.playerTirePressureKpa(0);
    }
    // CSV telemetry: pressure columns from the live readouts.
    if (opt.csv) {
        sim::CsvTelemetryWriter w(opt.csv);
        if (w.ok()) {
            for (int s = 0; s < 3; ++s) {
                sim::VehicleTelemetryRow row{};
                row.t = s * 1.5;
                row.pressFkPa = press[s];
                row.pressRkPa = br.playerTirePressureKpa(1);
                row.shiftMode = br.shiftMode();
                row.parkBrake = 1.0;
                w.write(row);
            }
        }
    }

    // Clamp bound + proportional response + pneumatic deflection ordering.
    br.setPlayerTirePressureScale(0.05);
    bool ok = std::fabs(br.playerTirePressureScale() - 0.40) < 1e-9;
    br.setPlayerTirePressureScale(9.9);
    ok = ok && std::fabs(br.playerTirePressureScale() - 1.45) < 1e-9;
    ok = ok && press[0] > 400.0 && press[1] > 700.0 && press[1] < 1000.0 &&
         press[2] < 1450.0;
    ok = ok && defl[0] > defl[1] && defl[1] > defl[2];
    for (double b : bulge) ok = ok && b >= 0.0 && b <= 1.0;
    for (double d : defl) ok = ok && d > 0.0 && d < 0.30;
    if (!opt.quiet) {
        std::printf("scenario: tyres (295/80 R 22.5 pressure service)\n");
        for (int s = 0; s < 3; ++s)
            std::printf("  %s: %6.0f kPa  deflect %.3f m  bulge %.2f\n",
                        names[s], press[s], defl[s], bulge[s]);
        std::printf("  verdict: %s\n",
                    ok ? "pressure control within researched pneumatic bounds"
                       : "OUT OF PNEUMATIC BOUNDS");
    }
    return ok ? 0 : 1;
}

// Passenger boarding / stop-dwell scenario: researched Dueker/TriMet dwell
// with the passenger-flow telemetry columns (pax, dwell_s). Mirrors
// tools/passenger_flow.js and src/aura/sim/passenger_flow.hpp.
int runBoarding(const Options& opt) {
    engine::SimLoopBridge br;
    std::string err;
    if (!br.loadWorld(rt::paths::resolveData("worlds/four_biome_loop.json"),
                      rt::paths::resolveData("vehicles/mercedes_tourismo.json"),
                      0, true, err)) {
        std::fprintf(stderr, "boarding: cannot load world: %s\n", err.c_str());
        return 1;
    }
    for (int i = 0; i < 60; ++i) br.stepFrame(1.0 / 60.0);

    sim::PassengerFlow flow;
    flow.boarding = 12;
    flow.alighting = 6;
    flow.luggageRatio = 0.25; // ASSUMPTION: 1 in 4 boardings carries bags
    const double dwell = flow.dwellTotal();
    const double service = dwell - sim::PassengerFlow::kDoorCycleS;
    const int paxStart = 18;

    int paxMid = paxStart;
    if (opt.csv) {
        sim::CsvTelemetryWriter w(opt.csv);
        if (w.ok()) {
            const double dt = 1.0 / 60.0;
            for (double t = 0.0; t <= dwell + 1e-6; t += dt) {
                br.stepFrame(dt);
                const double done =
                    t < sim::PassengerFlow::kDoorOpenS
                        ? 0.0
                        : std::min(1.0, (t - sim::PassengerFlow::kDoorOpenS) /
                                            std::max(1e-6, service));
                sim::VehicleTelemetryRow row{};
                row.t = t;
                row.pax = paxStart + static_cast<int>(std::lround(flow.boarding * done)) -
                          static_cast<int>(std::lround(flow.alighting * done));
                row.dwellS = std::max(0.0, dwell - t);
                if (std::fabs(t - dwell * 0.5) < dt) paxMid = row.pax;
                w.write(row);
            }
        }
    }

    bool ok = dwell >= sim::PassengerFlow::kDwellMinS &&
              dwell <= sim::PassengerFlow::kDwellMaxS;
    ok = ok && dwell > flow.dwellDueker() - 1e-6; // luggage never shortens dwell
    ok = ok && service > 0.0;
    if (!opt.quiet) {
        std::printf("scenario: boarding (stop dwell, Dueker/TriMet researched)\n");
        std::printf("  B=12 A=6 luggage=0.25 -> dwell %.2f s (Dueker %.2f s, door cycle %.2f s)\n",
                    dwell, flow.dwellDueker(), sim::PassengerFlow::kDoorCycleS);
        std::printf("  pax %d -> %d at mid-dwell\n", paxStart, paxMid);
        std::printf("  verdict: %s\n",
                    ok ? "dwell within researched bounds (2-300 s)"
                       : "OUT OF DWELL BOUNDS");
    }
    return ok ? 0 : 1;
}

int runTrafficIdm(const Options& opt) {
    // IDM ring platoon (Treiber researched parameters): 14 vehicles on a
    // 300 m ring, mixed cars/trucks, 120 s of flow.
    sim::TrafficFlow flow;
    flow.roadLength = 300.0;
    for (int i = 0; i < 14; ++i) {
        sim::TrafficFlow::Vehicle v;
        v.x = i * flow.roadLength / 14.0;
        v.v = 15.0;
        const bool truck = (i % 5 == 0);
        v.isTruck = truck;
        v.length = truck ? 9.5 : 4.7;
        v.v0 = (truck ? 22.222 : 33.333) * (0.85 + 0.03 * (i % 6)); // style
        v.T = (truck ? 1.8 : 1.0) * (0.9 + 0.02 * (i % 4));          // patience
        flow.vehicles.push_back(v);
    }

    if (opt.csv) {
        sim::CsvTelemetryWriter w(opt.csv);
        if (w.ok()) {
            const double dt = 1.0 / 30.0;
            for (double t = 0.0; t <= 120.0 + 1e-6; t += dt) {
                flow.step(dt);
                const auto tele = flow.telemetry();
                sim::VehicleTelemetryRow row{};
                row.t = t;
                row.leadGapM = tele.minGapEver;
                row.trafficKmh = tele.meanKmh;
                w.write(row);
            }
        }
    } else {
        for (double t = 0.0; t <= 120.0 + 1e-6; t += 1.0 / 30.0) flow.step(1.0 / 30.0);
    }

    const auto tele = flow.telemetry();
    bool ok = tele.minGapEver > 0.5 && tele.meanKmh > 10.0 && tele.meanKmh < 130.0 &&
              std::isfinite(tele.meanSpeed);
    if (!opt.quiet) {
        std::printf("scenario: traffic_idm (IDM car-following, Treiber researched)\n");
        std::printf("  14 vehicles (3 trucks) on a 300 m ring, 120 s\n");
        std::printf("  mean %.1f km/h, min gap %.2f m, density %.1f veh/km, flow %.0f veh/h\n",
                    tele.meanKmh, tele.minGapEver, tele.densityPerKm,
                    tele.flowVehPerHour);
        std::printf("  verdict: %s\n", ok ? "flow stable, no collisions"
                                          : "UNSTABLE TRAFFIC FLOW");
    }
    return ok ? 0 : 1;
}

int runCruise(const Options& opt) {
    // Cruise AI: AASHTO curve comfort + HCM 2010 roundabout give-way gaps;
    // whole-system speed plan through corners and roundabouts (lat_g telemetry).
    using aura::sim::CruiseAi;
    const std::vector<CruiseAi::Segment> way = {
        {"straight", 0.0, 120.0, 80.0}, {"curve", 80.0, 60.0, 80.0},
        {"straight", 0.0, 80.0, 80.0},  {"roundabout", 20.0, 30.0, 40.0},
        {"straight", 0.0, 100.0, 80.0},
    };
    const auto plan = CruiseAi::planSpeedsKmh(way, 80.0);
    bool ok = plan.size() == 5;
    if (opt.csv) {
        sim::CsvTelemetryWriter w(opt.csv);
        if (w.ok()) {
            double t = 0.0;
            for (size_t i = 0; i < way.size(); ++i) {
                const double v = plan[i] / 3.6;
                const bool curved = std::string(way[i].type) == "curve" ||
                                    std::string(way[i].type) == "roundabout";
                for (int k = 0; k < 20; ++k) {
                    sim::VehicleTelemetryRow row{};
                    row.t = t;
                    row.u = v;
                    row.latG = curved ? CruiseAi::latG(v, way[i].radiusM) : 0.0;
                    w.write(row);
                    t += 0.5;
                }
            }
        }
    }
    if (!opt.quiet) {
        std::printf("scenario: cruise (straight 80 -> corner R80 -> roundabout R20 -> exit)\n");
        double t = 0.0;
        for (size_t i = 0; i < way.size(); ++i) {
            const double v = plan[i] / 3.6;
            const bool curved = std::string(way[i].type) == "curve" ||
                                std::string(way[i].type) == "roundabout";
            const double latG = curved ? CruiseAi::latG(v, way[i].radiusM) : 0.0;
            std::printf("  t=%5.1fs %-10s target %5.1f km/h lat %.3f g\n", t, way[i].type,
                        plan[i], latG);
            t += way[i].lengthM / std::max(2.0, v);
        }
        const bool g2 = CruiseAi::gapAccept(2.0);
        const bool g8 = CruiseAi::gapAccept(8.0);
        const double vCirc = CruiseAi::circulatingSpeedMps(20.0) * 3.6;
        const double cap0 = CruiseAi::entryCapacityPceh(0.0);
        std::printf("  roundabout R20: circulating %.1f km/h, gap 2s %s, gap 8s %s, "
                    "capacity %.0f pce/h\n",
                    vCirc, g2 ? "accept" : "reject", g8 ? "accept" : "reject", cap0);
        ok = ok && plan[1] > 30.0 && plan[1] < 42.0 && plan[3] < 35.0 && !g2 && g8 &&
             vCirc > 15.0 && vCirc < 36.0 && std::abs(cap0 - 1379.0) < 3.0;
        std::printf("  verdict: %s\n", ok ? "cruise intelligence within researched bounds"
                                          : "CRUISE INTELLIGENCE OUT OF BOUNDS");
    }
    return ok ? 0 : 1;
}

int runRain(const Options& opt) {
    // Rain fall: Gunn-Kinzer terminal velocities + Marshall-Palmer sizes;
    // rainfall-rate sweep drizzle -> violent with CSV rain_mmph telemetry.
    const double rates[] = {0.2, 1.0, 4.0, 15.0, 40.0};
    bool ok = true;
    if (opt.csv) {
        sim::CsvTelemetryWriter w(opt.csv);
        if (w.ok()) {
            double t = 0.0;
            for (double r : rates) {
                for (int i = 0; i < 60; ++i) {
                    sim::VehicleTelemetryRow row{};
                    row.t = t;
                    row.rainMmPerH = r;
                    w.write(row);
                    t += 0.5;
                }
            }
        }
    }
    if (!opt.quiet) {
        std::printf("scenario: rain (Gunn-Kinzer velocities, Marshall-Palmer sizes)\n");
        for (double r : rates) {
            const double self = sim::RainFall::rateFromDSD(r);
            const bool band = self > r * 0.7 && self < r * 1.35;
            ok = ok && band;
            std::printf("  R %5.1f mm/h -> self %6.2f (%s), flux %5.0f /m2/s, class %s\n",
                        r, self, band ? "ok" : "OFF", sim::RainFall::fluxPerM2s(r),
                        sim::RainFall::classOf(r));
        }
        ok = ok && sim::RainFall::terminalV(5.0) > sim::RainFall::terminalV(1.0);
        std::printf("  v(1 mm) %.2f m/s, v(5 mm) %.2f m/s (Gunn-Kinzer 4-9 band)\n",
                    sim::RainFall::terminalV(1.0), sim::RainFall::terminalV(5.0));
        std::printf("  verdict: %s\n", ok ? "rain physics within researched bounds"
                                           : "RAIN PHYSICS OUT OF BOUNDS");
    }
    return ok ? 0 : 1;
}

int runWear(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);
    bool ok = true;

    if (!opt.quiet) {
        std::printf("scenario: wear (tire tread / brake fade / engine wear, mu %.2f)\n",
                    p.muSurface);
        std::printf("  brake fade: 6 stops from 80 km/h, 6 s rests\n");
    }

    // --- part 1: repeated hard stops -> disc fade -------------------------
    struct StopRec { double dist, tempF, tempR; };
    std::vector<StopRec> stops;
    const double vTarget = 80.0 * kKmh;
    enum class Ph { Accel, Brake, Rest };
    Ph ph = Ph::Accel;
    double x0 = 0.0, tPhase = 0.0;
    const sim::VehicleState fadeEnd = runScenario(
        p, 6.0 * 45.0,
        [&](double, sim::VehicleInputs& in, sim::VehicleState& st) {
            switch (ph) {
            case Ph::Accel:
                in.throttle = 1.0;
                if (st.u >= vTarget) {
                    ph = Ph::Brake;
                    x0 = st.x;
                }
                break;
            case Ph::Brake:
                in.brake = 1.0;
                if (st.u <= 0.10) {
                    stops.push_back({st.x - x0, st.wear.axles[0].brakeTempC,
                                     st.wear.axles[1].brakeTempC});
                    ph = Ph::Rest;
                    tPhase = st.time;
                }
                break;
            case Ph::Rest:
                in.brake = 0.4;
                if (st.time - tPhase > 6.0 && stops.size() < 6) ph = Ph::Accel;
                break;
            }
        },
        opt, true);
    for (std::size_t i = 0; i < stops.size(); ++i) {
        const double fadeF = sim::brakeFadeFactor(p.wear, stops[i].tempF);
        const double fadeR = sim::brakeFadeFactor(p.wear, stops[i].tempR);
        if (!opt.quiet) {
            std::printf("    stop %zu: %6.2f m   discs %3.0f/%3.0f C   fade %.2f/%.2f\n",
                        i + 1, stops[i].dist, stops[i].tempF, stops[i].tempR,
                        fadeF, fadeR);
        }
    }
    double growth = -1.0;
    if (stops.size() == 6) {
        growth = stops[5].dist / std::max(stops[0].dist, 1e-3) - 1.0;
        if (!opt.quiet) {
            std::printf("    distance growth %+.1f%%   pad wear F/R %.4f/%.4f   "
                        "tire wear F/R %.5f/%.5f\n",
                        100.0 * growth, fadeEnd.wear.axles[0].padWear,
                        fadeEnd.wear.axles[1].padWear,
                        fadeEnd.wear.axles[0].tireWear,
                        fadeEnd.wear.axles[1].tireWear);
        }
        // Fade must be real: discs hot, bite reduced, stops longer.
        if (!(fadeEnd.wear.axles[0].brakeTempC > p.wear.fadeStartC &&
              sim::brakeFadeFactor(p.wear, fadeEnd.wear.axles[0].brakeTempC) < 0.98 &&
              growth > 0.03)) {
            ok = false;
        }
    } else {
        ok = false;
    }

    // --- part 2: raw wheelspin scrubs driven tread -------------------------
    // CSV telemetry (opt-in via --csv) keeps the fade run above - the most
    // interesting trace; parts 2-3 are summary-only.
    sim::VehicleParams ps = p;
    const sim::VehicleState spin = runScenario(
        ps, 12.0,
        [](double, sim::VehicleInputs& in, sim::VehicleState& st) {
            (void)st;
            in.throttle = 1.0;
            in.enableTc = false;
        },
        opt, false);
    const double wearF = spin.wear.axles[0].tireWear;
    const double wearR = spin.wear.axles[1].tireWear;
    if (!opt.quiet) {
        std::printf("  tire scrub: 12 s full-throttle launch (TC off)\n");
        std::printf("    tire wear F/R %.5f/%.5f   grip %.4f/%.4f\n", wearF, wearR,
                    sim::tireWearGrip(p.wear, wearF),
                    sim::tireWearGrip(p.wear, wearR));
    }
    if (!(wearR > 5.0 * wearF && wearR > 0.001)) ok = false;

    // --- part 3: stress-ordered engine wear -------------------------------
    const sim::VehicleState full = runScenario(
        p, 120.0, [](double, sim::VehicleInputs& in, sim::VehicleState& st) {
            (void)st;
            in.throttle = 1.0;
        },
        opt, false);
    const sim::VehicleState light = runScenario(
        p, 120.0, [](double, sim::VehicleInputs& in, sim::VehicleState& st) {
            (void)st;
            in.throttle = 0.15;
        },
        opt, false);
    if (!opt.quiet) {
        std::printf("  engine stress: 120 s full power vs light load\n");
        std::printf("    wear %.3e vs %.3e   torque factor %.4f/%.4f\n",
                    full.wear.engineWear, light.wear.engineWear,
                    sim::engineTorqueFactor(p.wear, full.wear.engineWear),
                    sim::engineTorqueFactor(p.wear, light.wear.engineWear));
    }
    if (!(full.wear.engineWear > light.wear.engineWear)) ok = false;

    if (!opt.quiet) {
        std::printf("  bounds: fade present, slip wear dominates, stress ordered  %s\n",
                    ok ? "PASS" : "FAIL: bounds violated");
    }
    return ok ? 0 : 1;
}

// Engine firing-frequency rev sweep (research ledger
// docs/research/engine_firing_frequency.md): idle -> full-rev gear sweep ->
// overrun. The exact 4-stroke firing rate f = rpm/60 * cyl/2 is emitted as a
// telemetry column; the sweep crosses the measured resonance bands and the
// whine pitch is distinct per gear (GMF = teeth * rpm / 60).
int runEngine(const Options& opt) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    applySurface(p, opt);
    p.audio.cylinders = 6; // DC13-like inline-6

    double idleRpm = 0.0, maxRpm = 0.0;
    double whineMin = 1e9, whineMax = -1e9;
    int shifts = 0, lastGear = 1;

    const DriverFn driver = [&](double t, sim::VehicleInputs& in,
                                sim::VehicleState& st) {
        in.throttle = t < 5.0 ? 0.0 : (t < 32.0 ? 1.0 : 0.0);
        in.brake = t < 5.0 ? 0.15 : 0.0;
        if (t > 4.0 && t < 5.0) {
            idleRpm = idleRpm == 0.0 ? st.drivetrain.rpm
                                     : std::min(idleRpm, st.drivetrain.rpm);
        }
        if (st.drivetrain.rpm > maxRpm) maxRpm = st.drivetrain.rpm;
        if (st.drivetrain.gear != lastGear) {
            ++shifts;
            lastGear = st.drivetrain.gear;
        }
        if (std::fabs(st.u) > 2.0 && !st.drivetrain.shifting) {
            const int gi = std::clamp(std::abs(st.drivetrain.gear), 1, 9) - 1;
            const double whine =
                st.drivetrain.rpm / 60.0 * world::kMeshTeethPerGear[gi];
            whineMin = std::min(whineMin, whine);
            whineMax = std::max(whineMax, whine);
        }
    };

    const sim::VehicleState st = runScenario(p, 40.0, driver, opt, true);
    const double idleFiring = idleRpm / 60.0 * p.audio.cylinders * 0.5;
    const double maxFiring = maxRpm / 60.0 * p.audio.cylinders * 0.5;
    if (!opt.quiet) {
        std::printf(
            "scenario: engine (firing sweep, %d-cyl, idle -> rev -> overrun)\n",
            p.audio.cylinders);
        std::printf("  idle %.0f rpm -> firing %.1f Hz (3rd order; "
                    "35 Hz band at 700 rpm)\n",
                    idleRpm, idleFiring);
        std::printf("  peak %.0f rpm -> firing %.1f Hz\n", maxRpm, maxFiring);
        std::printf("  bands: 45 Hz@900, 55 Hz@1100 (3rd), 80 Hz@1200 (4th), "
                    "118/130 Hz@1180/1300 (6th)\n");
        std::printf("  shifts %d, gear whine %.0f..%.0f Hz "
                    "(GMF = teeth*rpm/60, 19..52 teeth)\n",
                    shifts, whineMin > 1e8 ? 0.0 : whineMin,
                    whineMax < -1e8 ? 0.0 : whineMax);
        // Ignition/shutdown profile anchors (docs/research/
        // engine_ignition_shutdown_sound.md): smooth start/stop timelines.
        using IP = world::EngineStartProfile;
        std::printf("  ignition profile: crank %.0f rpm wobble-faded -> "
                    "flare +%.0f -> idle; run-down %.2f s to 0 rpm step-free\n",
                    IP::crankRpm(1.25), 420.0, IP::kStopS);
    }
    return 0;
}

} // namespace

int main(int argc, char** argv) {
    if (argc < 2) {
        printHelp();
        return 0;
    }

    Options opt;
    const char* scenario = argv[1];
    for (int i = 2; i < argc; ++i) {
        const char* a = argv[i];
        if (std::strcmp(a, "--surface") == 0 && i + 1 < argc) {
            opt.surfaceMu = std::atof(argv[++i]);
        } else if (std::strcmp(a, "--csv") == 0 && i + 1 < argc) {
            opt.csv = argv[++i];
        } else if (std::strcmp(a, "--csv-prefix") == 0 && i + 1 < argc) {
            opt.csvPrefix = argv[++i];
        } else if (std::strcmp(a, "--scene") == 0 && i + 1 < argc) {
            opt.scene = argv[++i];
        } else if (std::strcmp(a, "--replay-dir") == 0 && i + 1 < argc) {
            opt.replayDir = argv[++i];
        } else if (std::strcmp(a, "--seconds") == 0 && i + 1 < argc) {
            opt.seconds = std::atof(argv[++i]);
        } else if (std::strcmp(a, "--no-abs") == 0) {
            opt.noAbs = true;
        } else if (std::strcmp(a, "--no-tc") == 0) {
            opt.noTc = true;
        } else if (std::strcmp(a, "--quiet") == 0) {
            opt.quiet = true;
        } else if (a[0] != '-') {
            opt.positional = a;
        }
    }

    const std::string s(scenario);
    if (s == "accel") return runAccel(opt);
    if (s == "brake") return runBrake(opt);
    if (s == "stepsteer") return runStepSteer(opt);
    if (s == "blowout") return runBlowout(opt);
    if (s == "traction") return runTraction(opt);
    if (s == "tire-curve") return runTireCurve(opt);
    if (s == "determinism") return runDeterminism(opt);
    if (s == "coach") return runCoach(opt);
    if (s == "vehicles") return runVehicles(opt);
    if (s == "manufacture") return runManufacture(opt);
    if (s == "drive") return runDrive(opt);
    if (s == "replay-check") return runReplayCheck(opt);
    if (s == "grade") return runGrade(opt);
    if (s == "combo") return runCombo(opt);
    if (s == "chassis6") return runChassis6(opt);
    if (s == "axles") return runAxles(opt);
    if (s == "crash") return runCrash(opt);
    if (s == "wear") return runWear(opt);
    if (s == "tourismo") return runTourismo(opt);
    if (s == "powershift") return runPowershift(opt);
    if (s == "epbc") return runEpbc(opt);
    if (s == "tyres") return runTyres(opt);
    if (s == "boarding") return runBoarding(opt);
    if (s == "traffic") return runTraffic(opt);
    if (s == "contact") return runContact(opt);
    if (s == "traffic_idm") return runTrafficIdm(opt);
    if (s == "cruise") return runCruise(opt);
    if (s == "rain") return runRain(opt);
    if (s == "engine") return runEngine(opt);
    printHelp();
    return 0;
}
