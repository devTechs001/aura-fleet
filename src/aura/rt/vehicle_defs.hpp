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

// A purchasable skin (Phase 7.8b skin system, sim half): paint + accent
// colors, wrap pattern, optional cabin interior override, license plate,
// operator/company branding and garage price.
struct Livery {
    std::string name;            // required, <= 24 chars
    int rgb[3]{232, 161, 58};    // base paint
    int accent[3]{40, 44, 52};   // stripes / skirt / roof band
    std::string pattern{"stripe"}; // wrap graphic style
    std::string cabinFlavour;    // optional per-livery cabin override
    std::string plate;           // e.g. "KDB 287C" (Kenyan format), <= 12
    std::string company;         // operator branding text, <= 28
    double price{0.0};           // EUR; 0 = owned by default
};

struct VehicleDef {
    std::string name;          // display name, required
    std::string vehicleClass;  // truck | coach | bus | car
    std::string description;   // free text
    sim::VehicleParams params; // fully populated (struct defaults for omitted fields)
    world::BodyStyle style;    // optional "body" section (paint/finish)
    world::VehicleRig rig;     // optional "body"."rig" section (Phase 7.8)
    std::vector<Livery> liveries; // optional "body"."liveries" (default: from paint)
};

// Loads and validates one definition file. On failure returns false and fills
// `error` with the file name plus every validation problem found.
bool loadVehicleDef(const std::filesystem::path& path, VehicleDef& out, std::string& error);

// All *.json files in `dir` (sorted). Non-recursive.
std::vector<std::filesystem::path> findVehicleDefs(const std::filesystem::path& dir);

// One-line human summary for CLI listings.
std::string summarizeVehicleDef(const VehicleDef& def);

} // namespace aura::rt
