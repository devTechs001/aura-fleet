#pragma once
// Deterministic input schedules - the interchange format for scripted drives,
// recorded replays and per-vehicle driver scripts in scenes.
//
// A schedule is piecewise-constant: sorted, non-overlapping segments
// [t0, t1) each carrying a full VehicleInputs snapshot. Sampling before the
// first segment (or on an empty schedule) yields `defaults`; after the last
// segment it holds the last segment (cruise-to-end semantics).
//
// JSON format (see data/scenes for examples):
//   { "vehicle": "...", "defaults": {...}, "segments": [ {"t0":0,"t1":10,
//     "throttle":1,"brake":0,"steer":0,"enableAbs":true,"enableTc":true} ] }
#include <cstdint>
#include <filesystem>
#include <string>
#include <vector>

#include "aura/sim/vehicle_sim.hpp"

namespace aura::rt {

struct InputSegment {
    double t0{0.0};
    double t1{0.0};
    sim::VehicleInputs in{};
};

struct ReplaySchedule {
    std::string vehicleName;
    std::vector<InputSegment> segments;
    sim::VehicleInputs defaults{};

    sim::VehicleInputs sample(double t) const;
    double endTime() const;

    // Sorts by t0, verifies t1 >= t0 and no overlaps. Returns false and fills
    // *error on inconsistency.
    bool sortAndValidate(std::string* error = nullptr);
};

// Parse a schedule from JSON text. `fillToEnd > 0` extends the last segment
// to that time when the author omitted t1 (scene-driver convenience).
bool parseScheduleJsonText(const std::string& text, ReplaySchedule& out,
                           std::string& error, double fillToEnd = 0.0);

bool saveSchedule(const std::filesystem::path& path, const ReplaySchedule& s,
                  std::string& error);
bool loadSchedule(const std::filesystem::path& path, ReplaySchedule& out,
                  std::string& error);

// Observes inputs each sim step and folds them into a compact schedule:
// consecutive identical observations extend the current segment.
class InputRecorder {
public:
    void observe(double t, const sim::VehicleInputs& in);
    ReplaySchedule finish() const;
    std::size_t segmentCount() const { return segments_.size(); }

private:
    std::vector<InputSegment> segments_;
    double lastT_{0.0};
    bool any_{false};
};

} // namespace aura::rt
