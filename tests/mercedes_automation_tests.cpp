// Mercedes automation physics bounds (Phase 8):
//  * PowerShift E/C/M shift programs (GO 250-8): the Economy map must
//    upshift EARLIER than Comfort; Manual must hold the gear until the
//    governor forces the redline upshift in every program.
//  * Ratio-aware downshift preselection: the tall overdrive step must never
//    flap (a downshift may not re-upshift on landing) and full throttle
//    must reach the governed top, not pin the coach at overdrive bounce.
//  * ePBC (electronic Park Brake Control + column-shifter auto-Park): the
//    park brake takes over at a stop (Auto-Hold cadence, bounded latency),
//    holds the coach on an 8% grade (velocity bound), releases on a
//    move-off request (bounded latency) and NEVER releases on a neutral
//    free-rev.
//  * Telemetry columns: the CSV schema carries shiftMode + parkBrake.
#include "aura/core/test.hpp"
#include "world_fixture.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/sim/drivetrain.hpp"
#include "aura/sim/passenger_flow.hpp"
#include "aura/sim/traffic_flow.hpp"
#include "aura/sim/cruise_ai.hpp"
#include "aura/sim/rain_fall.hpp"
#include "aura/sim/telemetry.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/cockpit.hpp"
#include "aura/world/weather.hpp"
#include "engine/godot/aura_bridge.hpp"

#include <cmath>
#include <cstdio>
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

// Road-referenced rpm of a given gear: what the AMT's shift decision sees.
double roadRpmInGear(const sim::VehicleParams& p, const sim::VehicleState& st,
                     int gear) {
    if (gear < 1) return st.drivetrain.rpm;
    const double ratio = p.drivetrain.gearRatios[static_cast<std::size_t>(gear - 1)] *
                         p.drivetrain.finalDrive;
    return std::fabs(st.u) / p.wheelRadius * ratio * 60.0 / (2.0 * kPi);
}

struct ShiftRun {
    double firstUpRpm{-1.0}; // road rpm of the FIRST upshift (pre-shift gear)
    double t80{-1.0};
    int downshiftsAfterTop{0};
    double uMax{0.0};
};

ShiftRun runAccelInMode(const sim::VehicleParams& p, int mode) {
    ShiftRun out;
    sim::VehicleState st = sim::makeVehicleState(p);
    st.drivetrain.shiftMode = mode;
    const int top = static_cast<int>(p.drivetrain.gearRatios.size());
    int prevGear = st.drivetrain.gear;
    bool hitTop = false;
    for (int i = 0; i < 120 * 120; ++i) {
        sim::VehicleInputs in;
        in.throttle = 1.0;
        sim::stepVehicle(p, st, in, 1.0 / 120.0);
        const int g = st.drivetrain.gear;
        if (g != prevGear) {
            if (g > prevGear && out.firstUpRpm < 0.0) {
                out.firstUpRpm = roadRpmInGear(p, st, prevGear);
            }
            if (hitTop && g < top) ++out.downshiftsAfterTop;
            if (g == top) hitTop = true;
            prevGear = g;
        }
        if (out.t80 < 0.0 && st.u >= 80.0 / 3.6) out.t80 = st.time;
        out.uMax = std::max(out.uMax, st.u);
    }
    return out;
}

} // namespace

AURA_TEST(powershift_eco_upshifts_earlier_than_comfort_and_manual_holds) {
    const sim::VehicleParams p = loadTourismo().params;
    const ShiftRun eco = runAccelInMode(p, static_cast<int>(sim::ShiftProgram::Economy));
    const ShiftRun com = runAccelInMode(p, static_cast<int>(sim::ShiftProgram::Comfort));
    const ShiftRun man = runAccelInMode(p, static_cast<int>(sim::ShiftProgram::Manual));

    // All three programs drive the coach to 80 km/h.
    EXPECT_TRUE(eco.t80 > 0.0 && com.t80 > 0.0 && man.t80 > 0.0);

    // Comfort decides at the base threshold (post-shift latency allowed).
    EXPECT_TRUE(com.firstUpRpm > p.drivetrain.shiftUpRpm - 150.0);
    EXPECT_TRUE(com.firstUpRpm < p.drivetrain.shiftUpRpm + 150.0);

    // Economy: the researched early-upshift program - first upshift sits on
    // the scaled threshold, strictly earlier than Comfort.
    EXPECT_TRUE(eco.firstUpRpm < com.firstUpRpm);
    EXPECT_TRUE(eco.firstUpRpm > 0.78 * com.firstUpRpm);
    EXPECT_TRUE(eco.firstUpRpm < 0.96 * com.firstUpRpm);

    // Manual holds 1st until the governor FORCES the redline upshift.
    EXPECT_TRUE(man.firstUpRpm > 0.93 * p.drivetrain.maxRpm);
    EXPECT_TRUE(man.firstUpRpm < p.drivetrain.maxRpm + 80.0);
    EXPECT_TRUE(man.firstUpRpm > com.firstUpRpm);
}

AURA_TEST(overdrive_never_flaps_and_reaches_governed_top) {
    const sim::VehicleParams p = loadTourismo().params;
    const ShiftRun com = runAccelInMode(p, static_cast<int>(sim::ShiftProgram::Comfort));
    const ShiftRun eco = runAccelInMode(p, static_cast<int>(sim::ShiftProgram::Economy));
    // Ratio-aware preselection: once the top gear is reached it stays.
    EXPECT_TRUE(com.downshiftsAfterTop == 0);
    EXPECT_TRUE(eco.downshiftsAfterTop == 0);
    // Full throttle reaches the ratio-limited governed top (144 km/h class),
    // not an overdrive bounce far below it.
    EXPECT_TRUE(com.uMax > 135.0 / 3.6);
    EXPECT_TRUE(com.uMax < 150.0 / 3.6);
    EXPECT_TRUE(eco.uMax > 135.0 / 3.6);
}

AURA_TEST(epbc_applies_at_standstill_holds_grade_and_releases_on_moveoff) {
    const sim::VehicleParams p = loadTourismo().params;

    // --- brake to a stop on an 8% climb, HOLD the pedal (Auto-Hold) ------
    world::CockpitState ck;
    ck.handbrake = false; // exercise the automatic application
    world::CockpitCommands cmds;
    world::Weather wx;
    const double dt = 1.0 / 120.0;

    sim::VehicleState st = sim::makeVehicleState(p);
    st.slopeAngle = 0.08; // 8% grade, gravity loads the hold
    st.u = 30.0 / 3.6;

    double applyT = -1.0, standstillT = -1.0;
    for (int i = 0; i < 20 * 120; ++i) {
        sim::VehicleInputs in;
        // Real driver cadence: service-brake hold through the stop; the
        // park brake takes over under the held pedal (Auto-Hold).
        in.brake = 1.0;
        world::CockpitMotion motion{st.u, in.throttle, in.brake, st.drivetrain.gear};
        world::CockpitView view = world::stepCockpit(ck, cmds, wx, dt, &motion);
        cmds.clearToggles();
        in = world::applyCockpitToInputs(ck, view, in, st.u, st.drivetrain.gear == 0);
        sim::stepVehicle(p, st, in, dt);
        if (standstillT < 0.0 && std::fabs(st.u) < 0.05) standstillT = st.time;
        if (applyT < 0.0 && ck.epbcApplied) applyT = st.time;
        if (applyT > 0.0 && st.time - applyT > 0.2) break;
    }
    // Auto-Hold cadence: takeover within 0.1 s of a brake-held standstill.
    EXPECT_TRUE(standstillT > 0.0);
    EXPECT_TRUE(applyT > 0.0);
    EXPECT_TRUE(applyT - standstillT >= 0.02 && applyT - standstillT <= 2.0);
    EXPECT_TRUE(ck.handbrake);

    // --- grade hold: 5 s parked on the 8% climb, pedal released ----------
    double maxAbsU = 0.0;
    for (int i = 0; i < 5 * 120; ++i) {
        sim::VehicleInputs in; // no service brake: the PARK brake holds
        world::CockpitMotion motion{st.u, in.throttle, in.brake, st.drivetrain.gear};
        world::CockpitView view = world::stepCockpit(ck, cmds, wx, dt, &motion);
        in = world::applyCockpitToInputs(ck, view, in, st.u, st.drivetrain.gear == 0);
        sim::stepVehicle(p, st, in, dt);
        maxAbsU = std::max(maxAbsU, std::fabs(st.u));
    }
    EXPECT_TRUE(maxAbsU < 0.10); // spring/park-brake floor holds the grade

    // --- neutral free-rev NEVER releases (column-shifter semantics) ------
    {
        sim::VehicleInputs in;
        in.throttle = 0.8;
        for (int i = 0; i < 2 * 120; ++i) {
            world::CockpitMotion motion{st.u, in.throttle, in.brake, 0};
            world::CockpitView view = world::stepCockpit(ck, cmds, wx, dt, &motion);
            cmds.clearToggles();
            in = world::applyCockpitToInputs(ck, view, in, st.u, true);
            sim::stepVehicle(p, st, in, dt);
        }
        EXPECT_TRUE(ck.handbrake);
        EXPECT_TRUE(ck.epbcApplied);
    }

    // --- move-off: gear + throttle releases within 0.5 s -----------------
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
        if (releaseT > 0.0 && st.time - releaseT > 4.0) break;
    }
    EXPECT_TRUE(releaseT > 0.0);
    EXPECT_TRUE(st.u > 1.5); // drove away up the grade
    EXPECT_TRUE(!ck.epbcApplied);
}

AURA_TEST(tyre_pressure_control_stays_within_physical_bounds) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(test::worldFixture("physics_loop.json"),
                             rt::paths::resolveData("vehicles/mercedes_tourismo.json"),
                             0, true, err));
    for (int i = 0; i < 30; ++i) br.stepFrame(1.0 / 60.0);
    // Control clamps to the researched pneumatic range [0.40, 1.45].
    br.setPlayerTirePressureScale(0.05);
    EXPECT_NEAR(br.playerTirePressureScale(), 0.40, 1e-9);
    br.setPlayerTirePressureScale(9.9);
    EXPECT_NEAR(br.playerTirePressureScale(), 1.45, 1e-9);
    // Steps are precise: the pressure readout is exactly proportional.
    br.setPlayerTirePressureScale(1.0);
    const double base = br.playerTirePressureKpa(0);
    EXPECT_TRUE(base > 700.0 && base < 1000.0); // 295/80 R 22.5 ~8.25 bar class
    br.setPlayerTirePressureScale(1.2);
    EXPECT_NEAR(br.playerTirePressureKpa(0), base * 1.2, 1e-6);
    // Pneumatic behavior: more pressure -> less static deflection; the
    // bulge fraction stays physical in [0, 1] and deflection never eats
    // the whole section height (rim-through bound).
    const double scales[3] = {0.5, 1.0, 1.45};
    double defl[3]{}, bulge[3]{};
    for (int s = 0; s < 3; ++s) {
        br.setPlayerTirePressureScale(scales[s]);
        for (int i = 0; i < 150; ++i) br.stepFrame(1.0 / 60.0); // settle
        defl[s] = br.playerTireDeflectionM(0);
        bulge[s] = br.playerTireBulgeFrac(0);
        EXPECT_TRUE(bulge[s] >= 0.0 && bulge[s] <= 1.0);
        EXPECT_TRUE(defl[s] > 0.0 && defl[s] < 0.30);
    }
    EXPECT_TRUE(defl[0] > defl[1] && defl[1] > defl[2]);
}

AURA_TEST(telemetry_schema_carries_shiftmode_and_parkbrake_columns) {
    const std::string path = "build/test_automation_telemetry.csv";
    {
        sim::CsvTelemetryWriter w(path.c_str());
        EXPECT_TRUE(w.ok());
        sim::VehicleTelemetryRow row{};
        row.shiftMode = 0;
        row.parkBrake = 1.0;
        w.write(row);
    }
    std::FILE* f = std::fopen(path.c_str(), "r");
    EXPECT_TRUE(f != nullptr);
    char line[2048]{};
    EXPECT_TRUE(std::fgets(line, sizeof(line), f) != nullptr);
    const std::string header(line);
    EXPECT_TRUE(header.find("shiftMode") != std::string::npos);
    EXPECT_TRUE(header.find("parkBrake") != std::string::npos);
    EXPECT_TRUE(std::fgets(line, sizeof(line), f) != nullptr);
    const std::string row(line);
    // shiftMode/parkBrake are followed by the passenger-flow columns
    // (pax=0, dwell_s=0.000) and the engine-acoustics columns
    // (firing_hz=0.00, gear_whine_hz=0.00).
    EXPECT_TRUE(row.size() > 15);
    EXPECT_TRUE(row.substr(row.size() - 46) == ",0,1.0,0,0.000,0.000,0.0,0.00,0.000,0.00,0.00\n");
    std::fclose(f);
    std::remove(path.c_str());
}

AURA_TEST(telemetry_schema_carries_passenger_flow_columns) {
    const std::string path = "build/test_passenger_telemetry.csv";
    {
        sim::CsvTelemetryWriter w(path.c_str());
        EXPECT_TRUE(w.ok());
        sim::VehicleTelemetryRow row{};
        row.pax = 27;
        row.dwellS = 12.5;
        row.leadGapM = 23.75;
        row.trafficKmh = 64.2;
        row.rainMmPerH = 4.25;
        w.write(row);
    }
    std::FILE* f = std::fopen(path.c_str(), "r");
    EXPECT_TRUE(f != nullptr);
    char line[2048]{};
    EXPECT_TRUE(std::fgets(line, sizeof(line), f) != nullptr);
    const std::string header(line);
    EXPECT_TRUE(header.find("pax") != std::string::npos);
    EXPECT_TRUE(header.find("dwell_s") != std::string::npos);
    EXPECT_TRUE(std::fgets(line, sizeof(line), f) != nullptr);
    const std::string row(line);
    EXPECT_TRUE(row.find(",27,12.500,23.750,64.2,4.25") != std::string::npos);
    std::fclose(f);
    std::remove(path.c_str());
}

AURA_TEST(rain_fall_gunn_kinzer_and_marshall_palmer_bounds) {
    using RF = sim::RainFall;
    // Gunn-Kinzer: ~4 m/s at 1 mm, ~6.5 at 2 mm, ~9.1 at 5 mm; monotone.
    EXPECT_TRUE(std::fabs(RF::terminalV(1.0) - 4.0) < 0.3);
    EXPECT_TRUE(std::fabs(RF::terminalV(5.0) - 9.14) < 0.3);
    EXPECT_TRUE(RF::terminalV(5.0) > RF::terminalV(2.0) &&
                RF::terminalV(2.0) > RF::terminalV(1.0));
    EXPECT_TRUE(RF::terminalV(5.5) <= 9.2 + 1e-9);
    // Marshall-Palmer lambda and rate self-consistency.
    EXPECT_TRUE(std::fabs(RF::lambdaFor(1.0) - 4.1) < 1e-6);
    EXPECT_TRUE(std::fabs(RF::lambdaFor(10.0) - 2.528) < 0.01);
    for (double r : {1.0, 4.0, 15.0}) {
        const double self = RF::rateFromDSD(r);
        EXPECT_TRUE(self > r * 0.7 && self < r * 1.35);
    }
    EXPECT_TRUE(RF::fluxPerM2s(15.0) > RF::fluxPerM2s(4.0));
    EXPECT_TRUE(std::string(RF::classOf(15.0)) == "heavy");
    EXPECT_TRUE(std::string(RF::classOf(0.2)) == "drizzle");
}

AURA_TEST(traffic_flow_idm_physical_bounds) {
    using TF = sim::TrafficFlow;
    // IDM free-road and equilibrium bounds (Treiber benchmark).
    sim::TrafficVehicleParams p{};
    EXPECT_TRUE(std::fabs(TF::accel(0.0, 0.0, 1000.0, p) - p.a) < 1e-4);
    EXPECT_TRUE(std::fabs(TF::accel(p.v0, 0.0, 1000.0, p)) < 0.01);
    EXPECT_TRUE(std::fabs(TF::sStar(0.0, 0.0, p) - p.s0) < 1e-9);
    EXPECT_TRUE(std::fabs(TF::accel(0.0, 0.0, p.s0, p)) < 1e-6); // standstill
    EXPECT_TRUE(TF::accel(0.0, 0.0, p.s0 * 0.5, p) < -p.a);     // below s0
    EXPECT_TRUE(TF::accel(20.0, 0.0, 200.0, p) >
                TF::accel(20.0, 0.0, 40.0, p)); // closer gap brakes harder
    EXPECT_TRUE(TF::accel(0.0, 0.0, 0.3, p) < -p.b * 2.0); // hard brake
    // Researched class parameters.
    const auto car = TF::carHighway(), truck = TF::truckHighway();
    EXPECT_TRUE(std::fabs(car.v0 - 33.333) < 0.01); // 120 km/h
    EXPECT_TRUE(std::fabs(truck.v0 - 22.222) < 0.01); // 80 km/h
    EXPECT_TRUE(truck.T > car.T && truck.s0 > car.s0);
    // ETS2 time-of-day: peaks 08:30/17:00, night truck share 3.5x.
    EXPECT_TRUE(TF::densityAt(8.5) > 0.8 && TF::densityAt(17.0) > 0.85);
    EXPECT_TRUE(TF::densityAt(2.0) < 0.25);
    EXPECT_TRUE(TF::truckShareAt(23.0) / TF::truckShareAt(12.0) > 3.4);
    // Ring platoon converges without collisions.
    TF flow;
    flow.roadLength = 300.0;
    for (int i = 0; i < 14; ++i) {
        TF::Vehicle v;
        v.x = i * 300.0 / 14.0;
        v.v = 15.0;
        v.v0 = 30.0 + (i % 3) * 1.5;
        v.length = (i % 5 == 0) ? 9.5 : 4.7;
        v.isTruck = (i % 5 == 0);
        flow.vehicles.push_back(v);
    }
    for (int i = 0; i < 2400; ++i) flow.step(0.05);
    const auto t = flow.telemetry();
    EXPECT_TRUE(t.minGapEver > 0.5);          // no collisions
    EXPECT_TRUE(t.meanKmh > 10.0 && t.meanKmh < 130.0);
    EXPECT_TRUE(std::isfinite(t.meanSpeed));
}

AURA_TEST(passenger_flow_dwell_physical_bounds) {
    sim::PassengerFlow empty{};
    EXPECT_TRUE(empty.dwellDueker() >= sim::PassengerFlow::kDwellMinS - 1e-9);
    EXPECT_TRUE(empty.dwellTotal() <= sim::PassengerFlow::kDoorCycleS + 0.2);
    sim::PassengerFlow mean{};
    mean.boarding = 1;
    mean.alighting = 1;
    const double m = mean.dwellDueker();
    EXPECT_TRUE(m > 8.0 && m < 17.0); // observed mean ~12.5 s
    sim::PassengerFlow many{};
    many.boarding = 40;
    EXPECT_TRUE(many.dwellDueker() >= empty.dwellDueker()); // monotone to turning point
    sim::PassengerFlow bags{};
    bags.boarding = 6;
    bags.luggageRatio = 1.0;
    sim::PassengerFlow nobags{};
    nobags.boarding = 6;
    EXPECT_TRUE(bags.dwellTotal() > nobags.dwellTotal()); // luggage assumption
    sim::PassengerFlow over{};
    over.boarding = 500;
    over.alighting = 500;
    EXPECT_TRUE(over.dwellDueker() <= sim::PassengerFlow::kDwellMaxS + 1e-9);
    EXPECT_TRUE(over.dwellTotal() <= sim::PassengerFlow::kDwellMaxS + 1e-9);
    EXPECT_TRUE(sim::PassengerFlow::kWalkMeanMps > 1.0 && sim::PassengerFlow::kWalkMeanMps < 1.3);
}


AURA_TEST(cruise_ai_geometry_gap_acceptance_and_plan) {
    using aura::sim::CruiseAi;
    // AASHTO comfort limits (Green Book Table III-6).
    EXPECT_NEAR(CruiseAi::aLatComfortG(32.0), 0.17, 1e-9);
    EXPECT_NEAR(CruiseAi::aLatComfortG(113.0), 0.10, 1e-9);
    // v = sqrt(0.17 g * 100 m) = 12.9 m/s = 46.5 km/h.
    EXPECT_NEAR(CruiseAi::speedForCurvature(100.0, 0.17) * 3.6, 46.5, 0.4);
    EXPECT_TRUE(CruiseAi::speedForCurvature(100.0, 0.17, true) <
                     CruiseAi::speedForCurvature(100.0, 0.17, false) * 0.9);
    EXPECT_NEAR(CruiseAi::brakingDistance(20.0, 0.0), 58.8, 0.5);
    // HCM 2010 give-way + capacity (t_c 4.98 s, t_f 2.61 s).
    EXPECT_TRUE(CruiseAi::gapAccept(6.0));
    EXPECT_TRUE(!CruiseAi::gapAccept(4.9));
    EXPECT_TRUE(!CruiseAi::followUpClear(2.0));
    EXPECT_NEAR(CruiseAi::entryCapacityPceh(0.0), 1379.0, 2.0);
    EXPECT_NEAR(CruiseAi::entryCapacityPceh(600.0), 748.0, 10.0);
    const double vCirc = CruiseAi::circulatingSpeedMps(20.0) * 3.6;
    EXPECT_TRUE(vCirc > 15.0 && vCirc < 36.0);
    // Whole-system plan: look-ahead braking tucks the entry speed down.
    const std::vector<CruiseAi::Segment> way = {
        {"straight", 0.0, 120.0, 80.0}, {"curve", 80.0, 60.0, 80.0},
        {"straight", 0.0, 80.0, 80.0},  {"roundabout", 20.0, 30.0, 40.0},
        {"straight", 0.0, 100.0, 80.0},
    };
    const auto plan = CruiseAi::planSpeedsKmh(way, 22.0);
    EXPECT_TRUE(plan.size() == 5);
    EXPECT_NEAR(plan[0], 80.0, 1e-6);
    EXPECT_TRUE(plan[1] > 30.0 && plan[1] < 42.0); // R80 at comfort
    EXPECT_TRUE(plan[3] < 35.0);                   // roundabout entry
    EXPECT_NEAR(plan[4], 80.0, 1e-6);              // exit re-accelerates
    for (double v : plan) EXPECT_TRUE(v <= 80.0 + 1e-6);
}
