// Phase-1 runtime tests: ECS-lite, event bus, replay schedules, data-driven
// vehicle definitions and scene assembly (including the bit-identical replay
// exit criterion).
#include <cmath>
#include <filesystem>
#include <fstream>
#include <map>
#include <string>
#include <vector>

#include "aura/core/test.hpp"
#include "aura/rt/ecs.hpp"
#include "aura/rt/events.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/replay.hpp"
#include "aura/rt/scene.hpp"
#include "aura/rt/vehicle_defs.hpp"

using namespace aura;

namespace {
namespace fs = std::filesystem;

fs::path tempDir() {
    const fs::path d = fs::temp_directory_path() / "aura_rt_tests";
    fs::create_directories(d);
    return d;
}
} // namespace

// ------------------------------------------------------------------- ECS

AURA_TEST(ecs_entity_lifecycle_and_recycling) {
    rt::Registry reg;
    const rt::Entity a = reg.create();
    const rt::Entity b = reg.create();
    const rt::Entity c = reg.create();
    EXPECT_TRUE(reg.alive(a));
    EXPECT_TRUE(reg.alive(b));
    EXPECT_TRUE(reg.alive(c));
    EXPECT_TRUE(a != b && b != c && a != c);

    reg.add<int>(a, 10);
    reg.add<int>(b, 20);
    EXPECT_NEAR(static_cast<double>(reg.count<int>()), 2.0, 1e-9);

    reg.destroy(b);
    EXPECT_FALSE(reg.alive(b));
    EXPECT_NEAR(static_cast<double>(reg.count<int>()), 1.0, 1e-9); // removed with entity

    const rt::Entity d = reg.create(); // recycles b's slot
    EXPECT_TRUE(reg.alive(d));
    EXPECT_FALSE(reg.alive(b)); // stale handle stays dead (generation bump)
    EXPECT_TRUE(!reg.has<int>(d));
    EXPECT_NEAR(static_cast<double>(reg.get<int>(a)), 10.0, 1e-9);

    reg.add<int>(d, 30);
    EXPECT_NEAR(static_cast<double>(reg.get<int>(d)), 30.0, 1e-9);
    EXPECT_NEAR(static_cast<double>(reg.count<int>()), 2.0, 1e-9);
}

AURA_TEST(ecs_component_storage_and_iteration) {
    rt::Registry reg;
    std::vector<rt::Entity> es;
    for (int i = 0; i < 5; ++i) {
        const rt::Entity e = reg.create();
        reg.add<double>(e, i * 1.5);
        es.push_back(e);
    }
    double sum = 0;
    int n = 0;
    reg.each<double>([&](rt::Entity, double& v) { sum += v; ++n; });
    EXPECT_NEAR(sum, 15.0, 1e-9);
    EXPECT_NEAR(static_cast<double>(n), 5.0, 1e-9);

    reg.get<double>(es[2]) = 100.0;
    EXPECT_NEAR(static_cast<double>(reg.get<double>(es[2])), 100.0, 1e-9);

    reg.destroy(es[0]);
    reg.destroy(es[4]);
    sum = 0;
    n = 0;
    reg.each<double>([&](rt::Entity, double& v) { sum += v; ++n; });
    EXPECT_NEAR(sum, 106.0, 1e-9); // 1.5 + 100 + 4.5
    EXPECT_NEAR(static_cast<double>(n), 3.0, 1e-9);
}

// ---------------------------------------------------------------- events

AURA_TEST(events_deferred_dispatch) {
    rt::EventBus bus;
    int hitA = 0, hitB = 0, payloadSum = 0;
    bus.subscribe<int>([&](const int& v) { ++hitA; payloadSum += v; });
    bus.subscribe<int>([&](const int&) { ++hitB; });
    bus.subscribe<std::string>([&](const std::string&) { ++hitA; });

    bus.publish(3);
    bus.publish(4);
    bus.publish<std::string>("x");
    EXPECT_NEAR(static_cast<double>(hitA), 0.0, 1e-9); // deferred until dispatch

    bus.dispatch<int>();
    EXPECT_NEAR(static_cast<double>(hitA), 2.0, 1e-9);
    EXPECT_NEAR(static_cast<double>(hitB), 2.0, 1e-9);
    EXPECT_NEAR(static_cast<double>(payloadSum), 7.0, 1e-9);

    bus.dispatch<std::string>();
    EXPECT_NEAR(static_cast<double>(hitA), 3.0, 1e-9);

    bus.dispatch<int>(); // queue was cleared
    EXPECT_NEAR(static_cast<double>(hitB), 2.0, 1e-9);
}

AURA_TEST(events_no_reentrant_dispatch) {
    rt::EventBus bus;
    int chained = 0;
    bus.subscribe<int>([&](const int& v) {
        ++chained;
        if (v < 3) bus.publish(v + 1); // published handler waits for next dispatch
    });
    bus.publish(1);
    bus.dispatch<int>();
    EXPECT_NEAR(static_cast<double>(chained), 1.0, 1e-9);
    bus.dispatch<int>();
    EXPECT_NEAR(static_cast<double>(chained), 2.0, 1e-9);
    bus.dispatch<int>();
    EXPECT_NEAR(static_cast<double>(chained), 3.0, 1e-9);
}

// ---------------------------------------------------------------- replay

AURA_TEST(replay_schedule_sampling_boundaries) {
    rt::ReplaySchedule s;
    s.defaults.throttle = 0.25;
    rt::InputSegment a;
    a.t0 = 0.0;
    a.t1 = 10.0;
    a.in.throttle = 1.0;
    rt::InputSegment b;
    b.t0 = 10.0;
    b.t1 = 20.0;
    b.in.throttle = 0.5;
    b.in.steer = 0.2;
    s.segments = {a, b};

    EXPECT_NEAR(s.sample(-1.0).throttle, 0.25, 1e-9); // before first -> defaults
    EXPECT_NEAR(s.sample(0.0).throttle, 1.0, 1e-9);
    EXPECT_NEAR(s.sample(9.999).throttle, 1.0, 1e-9);
    EXPECT_NEAR(s.sample(10.0).throttle, 0.5, 1e-9);
    EXPECT_NEAR(s.sample(10.0).steer, 0.2, 1e-9);
    EXPECT_NEAR(s.sample(25.0).throttle, 0.5, 1e-9); // holds last segment

    std::string err;
    EXPECT_TRUE(s.sortAndValidate(&err));
}

AURA_TEST(replay_recorder_roundtrip_via_file) {
    rt::InputRecorder rec;
    // 0..8 s full throttle, then 8..10 s full brake (1 kHz drive-loop ticks).
    for (double t = 0.0; t < 10.0; t += 0.001) {
        sim::VehicleInputs in;
        if (t < 8.0) {
            in.throttle = 1.0;
        } else {
            in.brake = 1.0;
        }
        rec.observe(t, in);
    }
    const rt::ReplaySchedule s = rec.finish();
    EXPECT_NEAR(static_cast<double>(s.segments.size()), 2.0, 1e-9);
    EXPECT_NEAR(s.endTime(), 10.0, 1e-3); // last loop tick (float-accumulated)

    const fs::path path = tempDir() / "replay_roundtrip.json";
    std::string err;
    EXPECT_TRUE(rt::saveSchedule(path, s, err));
    rt::ReplaySchedule loaded;
    EXPECT_TRUE(rt::loadSchedule(path, loaded, err));
    EXPECT_NEAR(static_cast<double>(loaded.segments.size()), 2.0, 1e-9);

    for (const double t : {0.5, 7.99, 8.5, 9.5}) {
        const sim::VehicleInputs x = s.sample(t);
        const sim::VehicleInputs y = loaded.sample(t);
        EXPECT_NEAR(x.throttle, y.throttle, 1e-9);
        EXPECT_NEAR(x.brake, y.brake, 1e-9);
        EXPECT_TRUE(x.enableAbs == y.enableAbs && x.enableTc == y.enableTc);
    }
}

// ------------------------------------------------- data-driven vehicle defs

AURA_TEST(vehicle_defs_match_builtin_presets) {
    std::string err;
    rt::VehicleDef truck;
    EXPECT_TRUE(rt::loadVehicleDef(rt::paths::resolveData("vehicles/rigid_truck.json"),
                                   truck, err));
    const sim::VehicleParams& a = truck.params;
    const sim::VehicleParams b = sim::defaultRigidTruck();
    EXPECT_NEAR(a.mass, b.mass, 1e-6);
    EXPECT_NEAR(a.Iz, b.Iz, 1e-6);
    EXPECT_NEAR(a.a, b.a, 1e-6);
    EXPECT_NEAR(a.b, b.b, 1e-6);
    EXPECT_NEAR(a.hcg, b.hcg, 1e-6);
    EXPECT_NEAR(a.trackWidth, b.trackWidth, 1e-6);
    EXPECT_NEAR(a.wheelRadius, b.wheelRadius, 1e-6);
    EXPECT_NEAR(a.wheelInertia, b.wheelInertia, 1e-6);
    EXPECT_NEAR(a.brakeTorqueFront, b.brakeTorqueFront, 1e-6);
    EXPECT_NEAR(a.brakeTorqueRear, b.brakeTorqueRear, 1e-6);
    EXPECT_NEAR(a.CdA, b.CdA, 1e-6);
    EXPECT_NEAR(a.rollResist, b.rollResist, 1e-6);
    EXPECT_NEAR(a.maxSteerAngle, b.maxSteerAngle, 1e-4); // deg round-trip
    EXPECT_NEAR(a.steerRate, b.steerRate, 1e-4);
    EXPECT_NEAR(a.muSurface, b.muSurface, 1e-6);
    EXPECT_NEAR(a.tires[0].Fz0, b.tires[0].Fz0, 1e-6);
    EXPECT_NEAR(a.tires[1].Fz0, b.tires[1].Fz0, 1e-6);
    EXPECT_NEAR(a.thermal[0].thermalMassJPerK, b.thermal[0].thermalMassJPerK, 1e-6);
    EXPECT_NEAR(a.thermal[1].thermalMassJPerK, b.thermal[1].thermalMassJPerK, 1e-6);
    EXPECT_NEAR(a.drivetrain.finalDrive, b.drivetrain.finalDrive, 1e-6);
    EXPECT_NEAR(a.drivetrain.efficiency, b.drivetrain.efficiency, 1e-6);
    EXPECT_TRUE(a.drivetrain.gearRatios.size() == b.drivetrain.gearRatios.size());
    for (std::size_t i = 0; i < b.drivetrain.gearRatios.size() && i < a.drivetrain.gearRatios.size(); ++i)
        EXPECT_NEAR(a.drivetrain.gearRatios[i], b.drivetrain.gearRatios[i], 1e-9);
    EXPECT_TRUE(a.drivetrain.torqueCurve.size() == b.drivetrain.torqueCurve.size());
    if (a.drivetrain.torqueCurve.size() == b.drivetrain.torqueCurve.size()) {
        for (std::size_t i = 0; i < b.drivetrain.torqueCurve.size(); ++i) {
            EXPECT_NEAR(a.drivetrain.torqueCurve[i].first, b.drivetrain.torqueCurve[i].first, 1e-6);
            EXPECT_NEAR(a.drivetrain.torqueCurve[i].second, b.drivetrain.torqueCurve[i].second, 1e-6);
        }
    }

    rt::VehicleDef coach;
    EXPECT_TRUE(rt::loadVehicleDef(rt::paths::resolveData("vehicles/coach.json"), coach, err));
    const sim::VehicleParams& c = coach.params;
    const sim::VehicleParams d = sim::defaultCoach();
    EXPECT_NEAR(c.mass, d.mass, 1e-6);
    EXPECT_NEAR(c.a, d.a, 1e-6);
    EXPECT_NEAR(c.maxSteerAngle, d.maxSteerAngle, 1e-4);
    EXPECT_NEAR(c.drivetrain.finalDrive, d.drivetrain.finalDrive, 1e-6);
    EXPECT_NEAR(c.drivetrain.maxRpm, d.drivetrain.maxRpm, 1e-6);
    EXPECT_NEAR(c.tires[1].Fz0, d.tires[1].Fz0, 1e-6);
    EXPECT_TRUE(c.drivetrain.torqueCurve.size() == d.drivetrain.torqueCurve.size());
}

AURA_TEST(vehicle_discovery_excludes_only_reserved_launch_manifest) {
    const fs::path dir = tempDir() / "vehicle_discovery";
    fs::remove_all(dir);
    fs::create_directories(dir / "nested");
    fs::copy_file(rt::paths::resolveData("vehicles/city_bus.json"), dir / "a_bus.json");
    { std::ofstream f(dir / "b_broken.json"); f << "{}"; }
    { std::ofstream f(dir / "launches.json"); f << R"({"launches":[{"slug":"a_bus"}]})"; }
    { std::ofstream f(dir / "notes.txt"); f << "not a vehicle"; }
    { std::ofstream f(dir / "nested" / "hidden.json"); f << "{}"; }
    const auto defs = rt::findVehicleDefs(dir);
    EXPECT_TRUE(defs.size() == 2);
    if (defs.size() == 2) {
        EXPECT_TRUE(defs[0].filename() == "a_bus.json");
        EXPECT_TRUE(defs[1].filename() == "b_broken.json");
        rt::VehicleDef def;
        std::string err;
        EXPECT_TRUE(rt::loadVehicleDef(defs[0], def, err));
        EXPECT_FALSE(rt::loadVehicleDef(defs[1], def, err));
        EXPECT_FALSE(rt::loadVehicleDef(dir / "launches.json", def, err));
    }
    fs::remove_all(dir);
}

AURA_TEST(vehicle_def_validation_rejects_bad_data) {
    const fs::path dir = tempDir();
    auto tryLoad = [&](const std::string& text, std::string& err) {
        static int counter = 0;
        const fs::path p = dir / ("bad_" + std::to_string(counter++) + ".json");
        {
            std::ofstream f(p);
            f << text;
        }
        rt::VehicleDef def;
        return rt::loadVehicleDef(p, def, err);
    };

    std::string err;
    // 1. missing required chassis mass
    EXPECT_FALSE(tryLoad(R"({"name":"Bad","class":"truck",
        "chassis":{"cgToFrontAxleM":3.2,"cgToRearAxleM":2.0},
        "wheels":{"brakeTorqueFrontNm":42000.0,"brakeTorqueRearNm":38000.0},
        "drivetrain":{"idleRpm":600.0,"maxRpm":2300.0,"finalDrive":3.55,
            "gearRatios":[13.8,9.6,7.0],"torqueCurve":[[600,1300],[1000,2300]]}})",
        err));
    EXPECT_TRUE(err.find("massKg") != std::string::npos);

    // 2. gear ratios ascending (must be descending)
    EXPECT_FALSE(tryLoad(R"({"name":"Bad","class":"truck",
        "chassis":{"massKg":19000.0,"cgToFrontAxleM":3.2,"cgToRearAxleM":2.0},
        "wheels":{"brakeTorqueFrontNm":42000.0,"brakeTorqueRearNm":38000.0},
        "drivetrain":{"idleRpm":600.0,"maxRpm":2300.0,"finalDrive":3.55,
            "gearRatios":[1.0,2.0,3.0],"torqueCurve":[[600,1300],[1000,2300]]}})",
        err));
    EXPECT_TRUE(err.find("descending") != std::string::npos);

    // 3. torque curve rpm descending (must be ascending)
    EXPECT_FALSE(tryLoad(R"({"name":"Bad","class":"truck",
        "chassis":{"massKg":19000.0,"cgToFrontAxleM":3.2,"cgToRearAxleM":2.0},
        "wheels":{"brakeTorqueFrontNm":42000.0,"brakeTorqueRearNm":38000.0},
        "drivetrain":{"idleRpm":600.0,"maxRpm":2300.0,"finalDrive":3.55,
            "gearRatios":[13.8,9.6,7.0],"torqueCurve":[[1000,2300],[600,1300]]}})",
        err));
    EXPECT_TRUE(err.find("ascending") != std::string::npos);

    // 4. surface mu out of range
    EXPECT_FALSE(tryLoad(R"({"name":"Bad","class":"truck","surface":{"mu":5.0},
        "chassis":{"massKg":19000.0,"cgToFrontAxleM":3.2,"cgToRearAxleM":2.0},
        "wheels":{"brakeTorqueFrontNm":42000.0,"brakeTorqueRearNm":38000.0},
        "drivetrain":{"idleRpm":600.0,"maxRpm":2300.0,"finalDrive":3.55,
            "gearRatios":[13.8,9.6,7.0],"torqueCurve":[[600,1300],[1000,2300]]}})",
        err));
    EXPECT_TRUE(err.find("outside range") != std::string::npos);

    // 5. invalid class
    EXPECT_FALSE(tryLoad(R"({"name":"Bad","class":"motorbike",
        "chassis":{"massKg":19000.0,"cgToFrontAxleM":3.2,"cgToRearAxleM":2.0},
        "wheels":{"brakeTorqueFrontNm":42000.0,"brakeTorqueRearNm":38000.0},
        "drivetrain":{"idleRpm":600.0,"maxRpm":2300.0,"finalDrive":3.55,
            "gearRatios":[13.8,9.6,7.0],"torqueCurve":[[600,1300],[1000,2300]]}})",
        err));
    EXPECT_TRUE(err.find("class:") != std::string::npos);

    // 6. broken JSON
    EXPECT_FALSE(tryLoad("{ definitely not json ", err));
    EXPECT_TRUE(err.find("invalid JSON") != std::string::npos);

    // 7. missing drivetrain section
    EXPECT_FALSE(tryLoad(R"({"name":"Bad","class":"truck",
        "chassis":{"massKg":19000.0,"cgToFrontAxleM":3.2,"cgToRearAxleM":2.0},
        "wheels":{"brakeTorqueFrontNm":42000.0,"brakeTorqueRearNm":38000.0}})",
        err));
    EXPECT_TRUE(err.find("drivetrain") != std::string::npos);
}

// ---------------------------------------------------------------- scenes

AURA_TEST(scene_spawn_and_drive_from_data) {
    rt::Scene scene;
    std::string err;
    EXPECT_TRUE(rt::loadScene(rt::paths::resolveData("scenes/two_vehicle_cruise.json"),
                              scene, err));
    EXPECT_NEAR(static_cast<double>(scene.vehicles.size()), 2.0, 1e-9);
    EXPECT_NEAR(scene.durationS, 20.0, 1e-9);
    EXPECT_TRUE(scene.drivers.count("Rigid 01"));
    EXPECT_TRUE(scene.drivers.count("Coach 01"));

    const rt::SceneRunResult r1 = rt::runScene(scene, scene.durationS);
    EXPECT_NEAR(static_cast<double>(r1.vehicles.size()), 2.0, 1e-9);
    for (const rt::SceneVehicleResult& v : r1.vehicles) {
        EXPECT_TRUE(v.distanceM > 100.0); // both vehicles covered real ground
        EXPECT_TRUE(v.finalSpeedKmh > 30.0);
        EXPECT_NEAR(static_cast<double>(v.blowoutEvents), 0.0, 1e-9);
        EXPECT_NEAR(v.simTime, 20.0, 1e-6);
    }

    // Scene runs are deterministic: same scene -> identical state hashes.
    const rt::SceneRunResult r2 = rt::runScene(scene, scene.durationS);
    EXPECT_TRUE(r1.vehicles[0].stateHash == r2.vehicles[0].stateHash);
    EXPECT_TRUE(r1.vehicles[1].stateHash == r2.vehicles[1].stateHash);
}

AURA_TEST(scene_replay_bit_identical) {
    rt::Scene scene;
    std::string err;
    EXPECT_TRUE(rt::loadScene(rt::paths::resolveData("scenes/two_vehicle_cruise.json"),
                              scene, err));

    // Run 1: scripted drive with recording.
    std::map<std::string, rt::InputRecorder> recorders;
    const rt::SceneRunResult live = rt::runScene(scene, scene.durationS, &recorders);
    EXPECT_NEAR(static_cast<double>(recorders.size()), 2.0, 1e-9); // one per vehicle
    for (const auto& [name, rec] : recorders)
        EXPECT_TRUE(rec.segmentCount() >= 2); // inputs actually captured

    // Fold recordings into schedules and persist them.
    std::map<std::string, rt::ReplaySchedule> replays;
    for (auto& [name, rec] : recorders) {
        rt::ReplaySchedule s = rec.finish();
        s.vehicleName = name;
        EXPECT_TRUE(s.segments.size() >= 1 && s.segments.size() <= 8);
        const fs::path path = tempDir() / ("scene_replay_" + rt::sanitizeFileName(name) + ".json");
        EXPECT_TRUE(rt::saveSchedule(path, s, err));
        rt::ReplaySchedule loaded;
        EXPECT_TRUE(rt::loadSchedule(path, loaded, err));
        replays[name] = loaded;
    }

    // Run 2: replayed schedules must reproduce the scripted run bit-for-bit.
    const rt::SceneRunResult replayed = rt::runScene(scene, scene.durationS, nullptr, &replays);
    EXPECT_NEAR(static_cast<double>(replayed.vehicles.size()),
                static_cast<double>(live.vehicles.size()), 1e-9);
    for (std::size_t i = 0; i < live.vehicles.size() && i < replayed.vehicles.size(); ++i) {
        EXPECT_TRUE(live.vehicles[i].stateHash == replayed.vehicles[i].stateHash);
    }
}

AURA_TEST(vehicle_system_publishes_blowout_events) {
    rt::Scene scene;
    std::string err;
    EXPECT_TRUE(rt::loadScene(rt::paths::resolveData("scenes/two_vehicle_cruise.json"),
                              scene, err));

    rt::Registry reg;
    rt::EventBus bus;
    EXPECT_TRUE(rt::buildSceneRegistry(scene, reg, bus, err));
    EXPECT_NEAR(static_cast<double>(reg.aliveCount()), 2.0, 1e-9);

    int events = 0;
    std::string who;
    int axle = -1;
    bus.subscribe<rt::BlowoutEvent>([&](const rt::BlowoutEvent& e) {
        ++events;
        who = e.vehicleName;
        axle = e.axle;
    });

    std::map<std::string, rt::ReplaySchedule> drivers = scene.drivers;
    double t = 0.0;
    bool injected = false;
    const double dt = 0.001;
    for (int i = 0; i < 12000; ++i) { // 12 s of sim
        rt::driverSystem(drivers, reg, t);
        if (!injected && t >= 5.0) {
            reg.each<rt::CVehicleState>([&](rt::Entity, rt::CVehicleState& vs) {
                if (!injected) {
                    vs.state.thermal[0].blown = true; // front tire pops
                    vs.state.blownSide[0] = 1;
                    injected = true;
                }
            });
        }
        rt::vehicleSystem(reg, bus, dt);
        t += dt;
    }
    bus.dispatch<rt::BlowoutEvent>();

    EXPECT_NEAR(static_cast<double>(events), 1.0, 1e-9); // exactly one transition event
    EXPECT_NEAR(static_cast<double>(axle), 0.0, 1e-9);
    EXPECT_TRUE(who == scene.vehicles[0].name);
    EXPECT_TRUE(reg.has<rt::CVehicleRuntime>(reg.create()) == false); // new entity has nothing
}
