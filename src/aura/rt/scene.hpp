#pragma once
// Scene assembly: spawn vehicle entities purely from data (JSON scene files),
// step them with systems on the fixed clock, and publish sim events.
//
//   vehicleSystem  - steps every vehicle's physics, syncs transforms,
//                    publishes BlowoutEvent on blown-tire transitions
//   driverSystem   - samples each vehicle's ReplaySchedule -> CVehicleInputs
//
// Phase-1 exit criterion: two vehicles instantiated purely from data files,
// with a scripted session replaying bit-identically.
#include <cstdint>
#include <filesystem>
#include <map>
#include <string>
#include <vector>

#include "aura/core/fixed_step.hpp"
#include "aura/core/log.hpp"
#include "aura/rt/ecs.hpp"
#include "aura/rt/events.hpp"
#include "aura/rt/replay.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/sim/telemetry.hpp"
#include "aura/sim/vehicle_sim.hpp"

namespace aura::rt {

struct VehicleSpawn {
    std::string name;
    std::string def; // resolved to an absolute path at load time
    double x{0.0};
    double y{0.0};
    double yawDeg{0.0};
};

struct Scene {
    std::string name;
    double durationS{20.0};
    std::vector<VehicleSpawn> vehicles;
    std::map<std::string, ReplaySchedule> drivers; // keyed by vehicle name
};

bool loadScene(const std::filesystem::path& path, Scene& out, std::string& error);

// ---------------------------------------------------------------- components

struct CName {
    std::string value;
};
struct CTransform2D {
    double x{0}, y{0}, yaw{0}; // yaw radians, kept in sync with CVehicleState
};
struct CVehicleParams {
    sim::VehicleParams params;
};
struct CVehicleState {
    sim::VehicleState state;
};
struct CVehicleInputs {
    sim::VehicleInputs inputs;
};
struct CVehicleRuntime {
    bool blownPrev[2]{false, false};
};

// ------------------------------------------------------------------- events

struct BlowoutEvent {
    Entity entity{kInvalidEntity};
    std::string vehicleName;
    int axle{-1}; // 0 front, 1 rear
    double simTime{0.0};
};

// ------------------------------------------------------------------- systems

bool buildSceneRegistry(const Scene& scene, Registry& reg, EventBus& events,
                        std::string& error);

// `drivers` maps vehicle name -> schedule (scene drivers, possibly overridden
// by replay files). Vehicles without an entry idle on default inputs.
void driverSystem(const std::map<std::string, ReplaySchedule>& drivers,
                  Registry& reg, double t);

void vehicleSystem(Registry& reg, EventBus& events, double dt);

// --------------------------------------------------------------------- runs

struct SceneVehicleResult {
    std::string name;
    double finalSpeedKmh{0};
    double distanceM{0};
    double simTime{0};
    int blowoutEvents{0};
    std::uint64_t stateHash{0};
};
struct SceneRunResult {
    std::vector<SceneVehicleResult> vehicles;
};

// Runs the scene on a 1 kHz fixed clock. Optional recorders capture inputs for
// replay verification; optional scheduleOverrides replace the scene's driver
// scripts (used to replay recorded schedules). csvPrefix != "" writes one
// telemetry CSV per vehicle: "<prefix>_<VehicleName>.csv".
SceneRunResult runScene(const Scene& scene, double durationS,
                        std::map<std::string, InputRecorder>* recorders = nullptr,
                        const std::map<std::string, ReplaySchedule>* scheduleOverrides = nullptr,
                        const std::string& csvPrefix = std::string());

// Filesystem-safe name fragment (used for CSV/replay file names).
std::string sanitizeFileName(const std::string& s);

} // namespace aura::rt
