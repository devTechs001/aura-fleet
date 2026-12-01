#pragma once
// Data-driven vehicle definitions: JSON files under data/vehicles/ map onto
// sim::VehicleParams with schema validation. The GDD vehicle roster becomes
// parameter sets, not code - new trucks/buses are new files.
#include <filesystem>
#include <string>
#include <vector>

#include "aura/sim/vehicle_params.hpp"
#include "aura/world/vehicle_body.hpp"
#include "aura/world/vehicle_rig.hpp"

namespace aura::rt {

struct VehicleDef {
    std::string name;          // display name, required
    std::string vehicleClass;  // truck | coach | bus | car
    std::string description;   // free text
    sim::VehicleParams params; // fully populated (struct defaults for omitted fields)
    world::BodyStyle style;    // optional "body" section (paint/finish)
    world::VehicleRig rig;     // optional "body"."rig" section (Phase 7.8)
};

// Loads and validates one definition file. On failure returns false and fills
// `error` with the file name plus every validation problem found.
bool loadVehicleDef(const std::filesystem::path& path, VehicleDef& out, std::string& error);

// All *.json files in `dir` (sorted). Non-recursive.
std::vector<std::filesystem::path> findVehicleDefs(const std::filesystem::path& dir);

// One-line human summary for CLI listings.
std::string summarizeVehicleDef(const VehicleDef& def);

} // namespace aura::rt
