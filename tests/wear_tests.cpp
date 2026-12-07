// Wear & fade mechanics (Phase 8): tire tread wear, brake pad wear + disc
// fade, and engine wear derate. Physical-bound tests like the rest of the
// sim suite: fade must lengthen repeated stops, slip work must outrun
// rolling wear, stress must outrun cruise, and everything stays deterministic.
#include <cmath>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <functional>
#include <string>
#include <vector>

#include "aura/core/fixed_step.hpp"
#include "aura/core/math.hpp"
#include "aura/core/test.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/sim/wear_model.hpp"

using namespace aura;

namespace {

constexpr double kSimHz = 1000.0;
constexpr double kKmh = 1.0 / 3.6;

struct RunResult {
    sim::VehicleState st;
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
            if (driver) driver(out.st.time, in, out.st);
            sim::stepVehicle(p, out.st, in, dt);
        });
    }
    return out;
}

// Repeated 80 -> 0 km/h stops with re-acceleration between. Records the
// distance of each stop. Returns stop distances (meters).
std::vector<double> stopSequence(const sim::VehicleParams& p, int stops,
                                 sim::VehicleState* finalState) {
    std::vector<double> dists;
    const double vTarget = 80.0 * kKmh;
    enum class Phase { Accel, Brake, Rest };
    Phase phase = Phase::Accel;
    double x0 = 0.0, tPhase = 0.0;
    const double maxT = stops * 45.0;
    auto res = runSim(p, maxT, [&](double t, sim::VehicleInputs& in, sim::VehicleState& st) {
        (void)t;
        switch (phase) {
        case Phase::Accel:
            in.throttle = 1.0;
            if (st.u >= vTarget) {
                phase = Phase::Brake;
                x0 = st.x;
                tPhase = st.time;
            }
            break;
        case Phase::Brake:
            in.brake = 1.0;
            if (st.u <= 0.10) {
                dists.push_back(st.x - x0);
                phase = Phase::Rest;
                tPhase = st.time;
            }
            break;
        case Phase::Rest:
            in.brake = 0.4;
            if (st.time - tPhase > 6.0 && (int)dists.size() < stops) {
                phase = Phase::Accel;
            }
            break;
        }
    });
    if (finalState) *finalState = res.st;
    return dists;
}

} // namespace

// ------------------------------------------------------------- pure models

AURA_TEST(wear_view_functions_bounded_and_monotone) {
    sim::WearParams p;
    // Endpoints
    EXPECT_NEAR(sim::tireWearGrip(p, 0.0), 1.0, 1e-12);
    EXPECT_NEAR(sim::tireWearGrip(p, 1.0), p.tireGripAtWorn, 1e-12);
    EXPECT_NEAR(sim::padTorqueFactor(p, 0.0), 1.0, 1e-12);
    EXPECT_NEAR(sim::padTorqueFactor(p, 1.0), p.padTorqueAtWorn, 1e-12);
    EXPECT_NEAR(sim::brakeFadeFactor(p, p.ambientC), 1.0, 1e-12);
    EXPECT_NEAR(sim::brakeFadeFactor(p, p.fadeStartC), 1.0, 1e-12);
    EXPECT_NEAR(sim::brakeFadeFactor(p, p.fadeEndC), p.fadeMinFactor, 1e-12);
    EXPECT_NEAR(sim::brakeFadeFactor(p, 2000.0), p.fadeMinFactor, 1e-12);
    EXPECT_NEAR(sim::engineTorqueFactor(p, 0.0), 1.0, 1e-12);
    EXPECT_NEAR(sim::engineTorqueFactor(p, 1.0), p.engineTorqueAtWorn, 1e-12);
    // Monotone decreasing in wear / temperature, clamped outside [0,1]
    EXPECT_LT(sim::tireWearGrip(p, 0.5), sim::tireWearGrip(p, 0.2));
    EXPECT_LT(sim::brakeFadeFactor(p, 470.0), sim::brakeFadeFactor(p, 350.0));
    EXPECT_TRUE(sim::tireWearGrip(p, 2.0) >= p.tireGripAtWorn - 1e-12);
    EXPECT_TRUE(sim::padTorqueFactor(p, -1.0) <= 1.0 + 1e-12);
    for (double w = 0.0; w <= 1.0; w += 0.25) {
        EXPECT_TRUE(sim::tireWearGrip(p, w) <= 1.0 + 1e-12);
        EXPECT_TRUE(sim::tireWearGrip(p, w) >= p.tireGripAtWorn - 1e-12);
    }
}

AURA_TEST(wear_increments_are_energy_driven) {
    sim::WearParams p;
    // Slip work dominates; free rolling at zero speed wears nothing.
    const double slip = sim::tireWearStep(p, 100e3, 70e3, 70e3, 20.0, 1.0);
    const double roll = sim::tireWearStep(p, 0.0, 70e3, 70e3, 20.0, 1.0);
    const double idle = sim::tireWearStep(p, 0.0, 70e3, 70e3, 0.0, 1.0);
    EXPECT_TRUE(slip > roll);
    EXPECT_TRUE(roll > 0.0);
    EXPECT_NEAR(idle, 0.0, 1e-15);
    // 100 kW of slip for 1 s = 0.1 MJ -> 0.02 * 0.1 = 2% wear.
    EXPECT_NEAR(sim::tireWearStep(p, 100e3, 70e3, 70e3, 0.0, 1.0), 0.002, 1e-9);
    // Pad wear: 1 MJ of friction work -> padWearPerMJ.
    EXPECT_NEAR(sim::padWearStep(p, 1.0e6), p.padWearPerMJ, 1e-12);
    EXPECT_NEAR(sim::padWearStep(p, -5.0), 0.0, 1e-15);
    // Load scaling: double load -> double rolling wear.
    const double roll2 = sim::tireWearStep(p, 0.0, 140e3, 70e3, 20.0, 1.0);
    EXPECT_NEAR(roll2, 2.0 * roll, 1e-12);
}

AURA_TEST(wear_engine_stress_bounds) {
    // No throttle -> no wear. Governor-pinned full load is the worst case.
    EXPECT_NEAR(sim::engineStress(2200.0, 2300.0, 0.0), 0.0, 1e-12);
    EXPECT_NEAR(sim::engineStress(600.0, 2300.0, 0.0), 0.0, 1e-12);
    const double abuse = sim::engineStress(2280.0, 2300.0, 1.0);
    const double lugging = sim::engineStress(700.0, 2300.0, 1.0);
    const double cruise = sim::engineStress(1400.0, 2300.0, 0.3);
    EXPECT_TRUE(abuse > lugging);
    EXPECT_TRUE(lugging > cruise);
    EXPECT_TRUE(cruise > 0.0);
    for (double rpm = 500.0; rpm <= 2400.0; rpm += 100.0) {
        const double s = sim::engineStress(rpm, 2300.0, 1.0);
        EXPECT_TRUE(s >= 0.0 && s <= 1.0);
    }
    // Wear step scales with dt and rate; torque factor is bounded.
    sim::WearParams p;
    EXPECT_TRUE(sim::engineWearStep(p, 2280.0, 2300.0, 1.0, 60.0) >
                sim::engineWearStep(p, 1400.0, 2300.0, 0.3, 60.0));
    EXPECT_TRUE(sim::engineTorqueFactor(p, 0.5) < 1.0);
    EXPECT_TRUE(sim::engineTorqueFactor(p, 0.5) > p.engineTorqueAtWorn);
}

AURA_TEST(wear_disc_temperature_heats_and_cools) {
    sim::WearParams p;
    sim::WearAxleState st;
    st.brakeTempC = p.ambientC;
    // Sustained heavy braking (200 kW per axle) heats past the fade window.
    for (int i = 0; i < 100000; ++i) {
        sim::stepAxleWear(p, st, 0.0, 70e3, 70e3, 200e3, 20.0, 0.001);
    }
    EXPECT_TRUE(st.brakeTempC > p.fadeEndC);
    EXPECT_TRUE(sim::brakeFadeFactor(p, st.brakeTempC) <= p.fadeMinFactor + 1e-9);
    // Coasting cools back down but never below ambient.
    for (int i = 0; i < 300000; ++i) {
        sim::stepAxleWear(p, st, 0.0, 70e3, 70e3, 0.0, 20.0, 0.001);
    }
    EXPECT_TRUE(st.brakeTempC > p.ambientC - 1e-9);
    EXPECT_TRUE(st.brakeTempC < p.fadeStartC);
    // Pad wear accumulated while braking, tire wear from rolling only.
    EXPECT_TRUE(st.padWear > 0.0 && st.padWear < 1.0);
    EXPECT_TRUE(st.tireWear > 0.0 && st.tireWear < 1.0);
}

// ------------------------------------------------------------- end-to-end

AURA_TEST(wear_fade_lengthens_repeated_hard_stops) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    sim::VehicleState fin;
    const std::vector<double> stops = stopSequence(p, 5, &fin);
    EXPECT_TRUE(stops.size() == 5);
    if (stops.size() == 5) {
        // Repeated 80 km/h stops heat the discs into the fade window; faded
        // pads deliver less torque and the stops get longer.
        EXPECT_TRUE(fin.wear.axles[0].brakeTempC > p.wear.fadeStartC);
        EXPECT_TRUE(fin.wear.axles[1].brakeTempC > p.wear.fadeStartC);
        EXPECT_LT(sim::brakeFadeFactor(p.wear, fin.wear.axles[0].brakeTempC), 0.98);
        EXPECT_TRUE(stops[4] > stops[0] * 1.03);
    }
    // Wear accumulates and stays bounded.
    for (int i = 0; i < 2; ++i) {
        EXPECT_TRUE(fin.wear.axles[i].padWear > 0.0 && fin.wear.axles[i].padWear < 1.0);
        EXPECT_TRUE(fin.wear.axles[i].tireWear >= 0.0 && fin.wear.axles[i].tireWear < 1.0);
    }
}

AURA_TEST(wear_gentle_driving_does_not_fade) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    // Three gentle 40 km/h stops with long rests: discs stay in the window.
    std::vector<double> dists;
    enum class Phase { Accel, Brake, Rest };
    Phase phase = Phase::Accel;
    double x0 = 0.0, tPhase = 0.0;
    auto res = runSim(p, 150.0, [&](double, sim::VehicleInputs& in, sim::VehicleState& st) {
        switch (phase) {
        case Phase::Accel:
            in.throttle = 0.5;
            if (st.u >= 40.0 * kKmh) {
                phase = Phase::Brake;
                x0 = st.x;
            }
            break;
        case Phase::Brake:
            in.brake = 0.25;
            if (st.u <= 0.10) {
                dists.push_back(st.x - x0);
                phase = Phase::Rest;
                tPhase = st.time;
            }
            break;
        case Phase::Rest:
            in.brake = 0.3;
            if (st.time - tPhase > 25.0 && dists.size() < 3) phase = Phase::Accel;
            break;
        }
    });
    EXPECT_TRUE(res.st.wear.axles[0].brakeTempC < p.wear.fadeStartC);
    EXPECT_NEAR(sim::brakeFadeFactor(p.wear, res.st.wear.axles[0].brakeTempC), 1.0, 1e-9);
    EXPECT_TRUE(dists.size() == 3);
    if (dists.size() == 3) {
        EXPECT_TRUE(dists[2] < dists[0] * 1.03); // no fade growth
        EXPECT_TRUE(dists[2] > dists[0] * 0.97);
    }
}

AURA_TEST(wear_wheelspin_scrubs_rear_tread) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    p.muSurface = 0.35; // slippery launch
    auto res = runSim(p, 12.0, [&](double, sim::VehicleInputs& in, sim::VehicleState& st) {
        (void)st;
        in.throttle = 1.0;
        in.enableTc = false; // raw wheelspin
    });
    const double wearR = res.st.wear.axles[1].tireWear;
    const double wearF = res.st.wear.axles[0].tireWear;
    // Driven axle scrubs tread hard; free-rolling front only has the slow
    // rolling term. Slip work must dominate.
    EXPECT_TRUE(wearR > 5.0 * wearF);
    EXPECT_TRUE(wearR > 0.001);
    EXPECT_TRUE(wearR < 1.0);
    EXPECT_LT(sim::tireWearGrip(p.wear, wearR), 1.0);
}

AURA_TEST(wear_state_is_deterministic_and_hashed) {
    sim::VehicleParams p = sim::defaultRigidTruck();
    auto driver = [](double, sim::VehicleInputs& in, sim::VehicleState& st) {
        (void)st;
        in.throttle = st.time < 8.0 ? 1.0 : 0.0;
        in.brake = st.time >= 8.0 ? 0.8 : 0.0;
    };
    auto a = runSim(p, 12.0, driver);
    auto b = runSim(p, 12.0, driver);
    EXPECT_TRUE(sim::vehicleStateHash(a.st) == sim::vehicleStateHash(b.st));
    // Wear actually accumulated (so the hash above really covers it).
    EXPECT_TRUE(a.st.wear.axles[0].padWear > 0.0);
    EXPECT_TRUE(a.st.wear.axles[0].brakeTempC > p.wear.ambientC);
    // A different schedule must fingerprint differently.
    auto c = runSim(p, 12.0, [](double, sim::VehicleInputs& in, sim::VehicleState& st) {
        (void)st;
        in.throttle = 1.0;
    });
    EXPECT_TRUE(sim::vehicleStateHash(a.st) != sim::vehicleStateHash(c.st));
}

// ------------------------------------------------------------- JSON schema

AURA_TEST(wear_json_section_loads_and_validates) {
    const char* kJson = R"({
      "name": "Wear Test Coach",
      "class": "coach",
      "chassis": {"massKg": 18000, "cgToFrontAxleM": 4.0, "cgToRearAxleM": 2.0},
      "wheels": {"brakeTorqueFrontNm": 40000, "brakeTorqueRearNm": 40000},
      "tires": {
        "front": {"nominalLoadN": 72000},
        "rear": {"nominalLoadN": 105000}
      },
      "drivetrain": {
        "idleRpm": 600, "maxRpm": 2400, "finalDrive": 4.88,
        "gearRatios": [9.0, 6.5, 4.7, 3.4, 2.5, 1.85, 1.35, 1.0],
        "torqueCurve": [[600, 1100], [1500, 2050], [2400, 1000]]
      },
      "wear": {
        "tireGripAtWorn": 0.75,
        "padTorqueAtWorn": 0.65,
        "fadeStartC": 300,
        "fadeEndC": 580,
        "fadeMinFactor": 0.5,
        "engineTorqueAtWorn": 0.6
      }
    })";
    const std::filesystem::path dir = std::filesystem::temp_directory_path();
    const std::filesystem::path good = dir / "aura_wear_test_good.json";
    {
        std::ofstream f(good);
        f << kJson;
    }
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(good, def, err));
    EXPECT_NEAR(def.params.wear.tireGripAtWorn, 0.75, 1e-12);
    EXPECT_NEAR(def.params.wear.padTorqueAtWorn, 0.65, 1e-12);
    EXPECT_NEAR(def.params.wear.fadeStartC, 300.0, 1e-12);
    EXPECT_NEAR(def.params.wear.fadeEndC, 580.0, 1e-12);
    EXPECT_NEAR(def.params.wear.fadeMinFactor, 0.50, 1e-12);
    EXPECT_NEAR(def.params.wear.engineTorqueAtWorn, 0.60, 1e-12);
    // Untouched fields keep struct defaults.
    EXPECT_NEAR(def.params.wear.tireWearPerMJ, sim::WearParams{}.tireWearPerMJ, 1e-15);

    // Out-of-range values are rejected with the path in the error.
    const std::filesystem::path bad = dir / "aura_wear_test_bad.json";
    {
        std::ofstream f(bad);
        std::string s(kJson);
        const auto pos = s.find("\"tireGripAtWorn\": 0.75");
        s.replace(pos, std::strlen("\"tireGripAtWorn\": 0.75"),
                  "\"tireGripAtWorn\": 0.05");
        f << s;
    }
    rt::VehicleDef badDef;
    std::string badErr;
    EXPECT_FALSE(rt::loadVehicleDef(bad, badDef, badErr));
    EXPECT_TRUE(badErr.find("wear.") != std::string::npos);
    std::filesystem::remove(good);
    std::filesystem::remove(bad);
}
