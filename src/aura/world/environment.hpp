#pragma once
// Phase 7.4: the LIVING ENVIRONMENT — trees/forests (collision obstacles),
// rivers (water), placed from world JSON deterministically (no RNG: the
// forest generator spaces trees with an irrational golden-ratio step and a
// sinusoidal lateral jitter, so the same JSON always yields the same world).
//
// Sim-side mechanics (headless-tested):
//   * trees: trunk discs — a truck that drives into one is pushed out of
//     the disc and its velocity is scrubbed (planar v1 hard obstacle;
//     component damage arrives with the 6-DOF slice)
//   * rivers: width polylines — driving INTO one floods the contact patch
//     (grip collapse + strong water drag + edge-counted entries); the road
//     bridges keep the lane dry because the rivers pass UNDER them
//   * grass: off-lane ground is SurfaceType::Grass (field rolling
//     resistance from the measured table) — the bridge adapter applies it
#include <string>
#include <vector>

#include "aura/world/road_network.hpp"

namespace aura::world {

struct Zone; // job_system.hpp (city clusters anchor to service zones)

struct TreeObstacle {
    double x{0.0}, y{0.0};
    double trunkR{0.45}; // collision disc radius [m]
    int kind{0};         // 0 broadleaf, 1 conifer, 2 rock (shell rendering)
};

struct ForestSpec {
    int lane{-1};
    double s0{0.0}, s1{0.0};
    int side{1};         // +1 left of travel, -1 right
    int count{10};
    double minOffset{7.0};  // centerline distance [m] (never on the road)
    double maxOffset{20.0};
    double spread{8.0};     // longitudinal jitter amplitude [m]
    int kind{0};
};

struct RiverPath {
    std::string name;
    double width{8.0};              // flow width [m]
    std::vector<double> px, py;     // flow polyline
};

struct Streetlight {
    double x{0.0}, y{0.0};
    int lane{-1};
    double s{0.0}; // arclength on the lane (for shell grouping)
};

// Phase 7.9b: BUILDINGS — city blocks near service zones + strategic
// roadside structures (warehouses/sheds), placed deterministically with
// hard clearance rules (never in the road corridor, never in water,
// never overlapping). Axis-aligned footprints for honest collision.
struct Building {
    double x{0.0}, y{0.0}; // centre
    double w{12.0}, h{9.0}; // footprint extents [m] (x / y)
    int floors{2};          // shell extrusion height ~ floors * 3.2 m
    int kind{0};            // 0 block, 1 warehouse, 2 shed/workshop, 3 tower
};

struct EnvironmentWorld {
    std::vector<TreeObstacle> trees;
    std::vector<RiverPath> rivers;
    std::vector<Streetlight> streetlights; // on sett/city lanes, 45 m grid
    std::vector<Building> buildings;       // cities + roadside (7.9b)
};

// Building knobs (world JSON "environment"."buildings" may override).
struct BuildingConfig {
    int perZone{7};          // city blocks clustered around each service zone
    double zoneRadius{30.0}; // cluster spread around the zone midpoint
    double roadsideStride{220.0}; // metres between roadside structures
};

// Collision probe: circle vs the building footprints (grown by the vehicle
// radius), nullptr when clear.
const Building* buildingAt(const EnvironmentWorld& env, double x, double y,
                           double vehicleRadius);

// Deterministic placement (city clusters at zones + roadside structures).
// Public for headless tests; loadEnvironment calls it with the JSON knobs.
void generateBuildings(const RoadNetwork& net,
                       const std::vector<Zone>& zones,
                       const BuildingConfig& cfg,
                       EnvironmentWorld& out);

// Parse "environment" (forests + explicit trees + rivers) from a world JSON
// and generate the forest trees along the network lanes. Deterministic.
bool loadEnvironment(const std::filesystem::path& path,
                     const RoadNetwork& net, EnvironmentWorld& out,
                     std::string& error);

// Distance from a point to a river polyline (segment-wise), < 0 = none.
double riverDistance(const RiverPath& r, double x, double y);

// True when the point is in the water (within width/2 of the flow line).
bool riverAt(const RiverPath& r, double x, double y);

// Collision probe: returns a tree the point is inside (trunk disc grown by
// the vehicle radius), nullptr otherwise.
const TreeObstacle* treeAt(const EnvironmentWorld& env, double x, double y,
                           double vehicleRadius);

// Player collision proxy radius for trunk discs (planar center-point
// collisions; the 3D chassis slice gets per-wheel contact).
constexpr double kPlayerCollisionRadius = 1.9;

// Phase 7.4 constants: water contact physics (applied by the bridge).
constexpr double kWaterMu = 0.25;         // flooded contact patch grip
constexpr double kWaterRollScale = 20.0;  // deep-water drag via roll scale
constexpr double kWaterDragPerS = 0.6;    // extra u decay at full submersion
constexpr double kTreeBounce = -0.10;     // velocity retention on trunk hit
constexpr double kBuildingBounce = -0.25; // harder wall retention on hit

} // namespace aura::world
