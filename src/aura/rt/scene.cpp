#include "aura/rt/scene.hpp"

#include <cctype>
#include <cmath>
#include <fstream>
#include <sstream>

#include <nlohmann/json.hpp>

#include "aura/rt/paths.hpp"

namespace aura::rt {
namespace {

using json = nlohmann::json;

bool readTextFile(const std::filesystem::path& path, std::string& out, std::string& error) {
    std::ifstream f(path);
    if (!f) {
        error = "cannot open " + path.string();
        return false;
    }
    std::stringstream ss;
    ss << f.rdbuf();
    out = ss.str();
    return true;
}

// Resolve a vehicle definition reference: absolute path, relative to the scene
// file, relative to the data root, or a bare file in data/vehicles.
std::filesystem::path resolveDefPath(const std::filesystem::path& sceneDir,
                                     const std::string& def, bool& found) {
    const std::filesystem::path rel(def);
    std::error_code ec;
    std::filesystem::path candidates[4] = {
        rel.is_absolute() ? rel : std::filesystem::path(),
        sceneDir / rel,
        paths::resolveData(def),
        paths::resolveData(std::string("vehicles") / rel.filename()),
    };
    for (const auto& cand : candidates) {
        if (cand.empty()) continue;
        if (std::filesystem::exists(cand, ec)) {
            found = true;
            return cand;
        }
    }
    found = false;
    return rel;
}

} // namespace

bool loadScene(const std::filesystem::path& path, Scene& out, std::string& error) {
    std::string text;
    if (!readTextFile(path, text, error)) return false;

    json j;
    try {
        j = json::parse(text);
    } catch (const std::exception& e) {
        error = path.filename().string() + ": invalid JSON (" + e.what() + ")";
        return false;
    }
    if (!j.is_object()) {
        error = path.filename().string() + ": root must be an object";
        return false;
    }

    try {
        Scene scene;
        scene.name = j.value("name", path.stem().string());
        if (j.contains("durationS")) {
            if (!j.at("durationS").is_number()) {
                error = "durationS: must be a number";
                return false;
            }
            scene.durationS = j.at("durationS").get<double>();
        }
        if (!(scene.durationS > 0.0 && scene.durationS <= 3600.0)) {
            error = "durationS: must be in (0, 3600]";
            return false;
        }

        if (!j.contains("vehicles") || !j.at("vehicles").is_array() ||
            j.at("vehicles").empty()) {
            error = "vehicles: missing required non-empty array";
            return false;
        }
        const std::filesystem::path sceneDir = path.parent_path();
        for (const json& el : j.at("vehicles")) {
            if (!el.is_object()) {
                error = "vehicles: entries must be objects";
                return false;
            }
            VehicleSpawn spawn;
            spawn.name = el.value("name", "");
            spawn.def = el.value("def", "");
            if (spawn.name.empty()) {
                error = "vehicles: entry with empty name";
                return false;
            }
            for (const VehicleSpawn& existing : scene.vehicles) {
                if (existing.name == spawn.name) {
                    error = "vehicles: duplicate name '" + spawn.name + "'";
                    return false;
                }
            }
            if (spawn.def.empty()) {
                error = "vehicles[" + spawn.name + "]: 'def' is required";
                return false;
            }
            if (el.contains("x")) spawn.x = el.at("x").get<double>();
            if (el.contains("y")) spawn.y = el.at("y").get<double>();
            if (el.contains("yawDeg")) spawn.yawDeg = el.at("yawDeg").get<double>();
            bool found = false;
            const std::filesystem::path resolved = resolveDefPath(sceneDir, spawn.def, found);
            if (!found) {
                error = "vehicles[" + spawn.name + "]: definition not found: " + spawn.def;
                return false;
            }
            spawn.def = resolved.string();
            scene.vehicles.push_back(std::move(spawn));
        }

        if (j.contains("drivers")) {
            if (!j.at("drivers").is_object()) {
                error = "drivers: must be an object keyed by vehicle name";
                return false;
            }
            for (auto it = j.at("drivers").begin(); it != j.at("drivers").end(); ++it) {
                const std::string& key = it.key();
                bool nameOk = false;
                for (const VehicleSpawn& spawn : scene.vehicles)
                    if (spawn.name == key) nameOk = true;
                if (!nameOk) {
                    error = "drivers: unknown vehicle name '" + key + "'";
                    return false;
                }
                ReplaySchedule sched;
                std::string parseErr;
                if (!parseScheduleJsonText(it.value().dump(), sched, parseErr,
                                           scene.durationS)) {
                    error = "drivers[" + key + "]: " + parseErr;
                    return false;
                }
                sched.vehicleName = key;
                scene.drivers[key] = std::move(sched);
            }
        }

        out = std::move(scene);
        return true;
    } catch (const std::exception& e) {
        error = path.filename().string() + ": parse error (" + std::string(e.what()) + ")";
        return false;
    }
}

bool buildSceneRegistry(const Scene& scene, Registry& reg, EventBus& /*events*/,
                        std::string& error) {
    for (const VehicleSpawn& spawn : scene.vehicles) {
        VehicleDef def;
        std::string defErr;
        if (!loadVehicleDef(spawn.def, def, defErr)) {
            error = "vehicle '" + spawn.name + "': " + defErr;
            return false;
        }
        const Entity e = reg.create();
        reg.add<CName>(e, CName{spawn.name});
        reg.add<CTransform2D>(
            e, CTransform2D{spawn.x, spawn.y, core::degToRad(spawn.yawDeg)});
        reg.add<CVehicleParams>(e, CVehicleParams{def.params});
        CVehicleState vs;
        vs.state = sim::makeVehicleState(def.params);
        vs.state.x = spawn.x;
        vs.state.y = spawn.y;
        vs.state.yaw = core::degToRad(spawn.yawDeg);
        reg.add<CVehicleState>(e, std::move(vs));
        reg.add<CVehicleInputs>(e, CVehicleInputs{});
        reg.add<CVehicleRuntime>(e, CVehicleRuntime{});
    }
    return true;
}

void driverSystem(const std::map<std::string, ReplaySchedule>& drivers,
                  Registry& reg, double t) {
    reg.each<CVehicleInputs>([&](Entity e, CVehicleInputs& ci) {
        const auto it = drivers.find(reg.get<CName>(e).value);
        ci.inputs = it != drivers.end() ? it->second.sample(t) : sim::VehicleInputs{};
    });
}

void vehicleSystem(Registry& reg, EventBus& events, double dt) {
    reg.each<CVehicleState>([&](Entity e, CVehicleState& vs) {
        const auto& params = reg.get<CVehicleParams>(e).params;
        auto& inputs = reg.get<CVehicleInputs>(e).inputs;
        sim::stepVehicle(params, vs.state, inputs, dt);

        CTransform2D& tr = reg.get<CTransform2D>(e);
        tr.x = vs.state.x;
        tr.y = vs.state.y;
        tr.yaw = vs.state.yaw;

        CVehicleRuntime& runtime = reg.get<CVehicleRuntime>(e);
        for (int i = 0; i < 2; ++i) {
            const bool blown = vs.state.thermal[i].blown;
            if (blown && !runtime.blownPrev[i]) {
                BlowoutEvent ev;
                ev.entity = e;
                ev.vehicleName = reg.get<CName>(e).value;
                ev.axle = i;
                ev.simTime = vs.state.time;
                events.publish(ev);
            }
            runtime.blownPrev[i] = blown;
        }
    });
}

std::string sanitizeFileName(const std::string& s) {
    std::string out;
    for (const char ch : s) {
        const unsigned char c = static_cast<unsigned char>(ch);
        out.push_back(std::isalnum(c) ? ch : '_');
    }
    return out.empty() ? "vehicle" : out;
}

SceneRunResult runScene(const Scene& scene, double durationS,
                        std::map<std::string, InputRecorder>* recorders,
                        const std::map<std::string, ReplaySchedule>* scheduleOverrides,
                        const std::string& csvPrefix) {
    SceneRunResult result;
    std::string err;
    Registry reg;
    EventBus bus;
    if (!buildSceneRegistry(scene, reg, bus, err)) {
        LOG_ERROR("scene build failed: %s", err.c_str());
        return result;
    }

    std::map<std::string, ReplaySchedule> drivers = scene.drivers;
    if (scheduleOverrides) {
        for (const auto& [k, v] : *scheduleOverrides) drivers[k] = v;
    }
    for (const VehicleSpawn& spawn : scene.vehicles) {
        if (!drivers.count(spawn.name))
            LOG_WARN("vehicle '%s' has no driver script; default inputs", spawn.name.c_str());
    }

    // Telemetry writers (optional).
    std::map<std::string, std::unique_ptr<sim::CsvTelemetryWriter>> csvs;
    if (!csvPrefix.empty()) {
        for (const VehicleSpawn& spawn : scene.vehicles) {
            const std::filesystem::path p =
                csvPrefix + "_" + sanitizeFileName(spawn.name) + ".csv";
            if (p.has_parent_path())
                std::filesystem::create_directories(p.parent_path());
            auto writer = std::make_unique<sim::CsvTelemetryWriter>(p.string().c_str());
            if (writer->ok()) {
                csvs[spawn.name] = std::move(writer);
            } else {
                LOG_WARN("cannot open telemetry file %s", p.string().c_str());
            }
        }
    }

    // Spawn positions for the distance metric.
    std::map<std::string, std::pair<double, double>> spawnPos;
    for (const VehicleSpawn& spawn : scene.vehicles)
        spawnPos[spawn.name] = {spawn.x, spawn.y};

    core::FixedStepClock clock(1000.0);
    const double frameDt = 1.0 / 60.0;
    double simTime = 0.0;
    std::uint64_t steps = 0;

    for (double t = 0.0; t < durationS; t += frameDt) {
        clock.advance(frameDt);
        clock.tick([&](double dt) {
            driverSystem(drivers, reg, simTime);
            vehicleSystem(reg, bus, dt);
            if (recorders) {
                // Auto-populate one recorder per vehicle so callers pass an
                // empty map; a missing key must never silently skip recording
                // (that would make replay verification vacuous).
                reg.each<CVehicleInputs>([&](Entity e, CVehicleInputs& ci) {
                    (*recorders)[reg.get<CName>(e).value].observe(simTime, ci.inputs);
                });
            }
            if ((steps % 5) == 0) {
                reg.each<CVehicleState>([&](Entity e, CVehicleState& vs) {
                    auto it = csvs.find(reg.get<CName>(e).value);
                    if (it != csvs.end()) {
                        sim::VehicleTelemetryRow row;
                        sim::captureVehicleTelemetry(vs.state, row);
                        it->second->write(row);
                    }
                });
            }
            simTime += dt;
            ++steps;
        });
    }

    bus.dispatch<BlowoutEvent>();

    reg.each<CVehicleState>([&](Entity e, CVehicleState& vs) {
        const CName& nm = reg.get<CName>(e);
        SceneVehicleResult r;
        r.name = nm.value;
        r.finalSpeedKmh = vs.state.u * 3.6;
        const auto it = spawnPos.find(nm.value);
        if (it != spawnPos.end()) {
            const double dx = vs.state.x - it->second.first;
            const double dy = vs.state.y - it->second.second;
            r.distanceM = std::sqrt(dx * dx + dy * dy);
        }
        r.simTime = vs.state.time;
        r.blowoutEvents = vs.state.blowoutEvents;
        r.stateHash = sim::vehicleStateHash(vs.state);
        result.vehicles.push_back(r);
    });
    return result;
}

} // namespace aura::rt
