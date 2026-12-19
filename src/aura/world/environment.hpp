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
#include "aura/world/terrain.hpp"
#include "aura/world/polygon.hpp"

namespace aura::world {

struct EnvironmentWorld;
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
    double flowSpeed{0.5};          // approximate downstream speed [m/s]
    std::vector<double> px, py;     // flow polyline
    // Flowage physics (environment master plan §1.2): mean depth and bed
    // slope drive a Manning-style velocity scaling; flood01 is the
    // rain-driven water-level rise (0 = normal, 1 = flooded).
    double depth{1.5};              // mean depth [m]
    double bedSlope{0.002};         // authored bed slope [m/m] (0 = terrain)
    double flood01{0.0};            // dynamic flood level 0..1
};

struct Streetlight {
    double x{0.0}, y{0.0};
    int lane{-1};
    double s{0.0}; // arclength on the lane (for shell grouping)
};

// Phase 7.9b: BUILDINGS — city blocks near service zones + strategic
// roadside structures (warehouses/sheds), placed deterministically with
// hard clearance rules (never in the road corridor, never in water,
// never overlapping). Legacy AABBs or imported simple polygon footprints.
// Kinds: 0 block, 1 warehouse, 2 shed/workshop, 3 tower, 4 mall, 5 shops,
// 6 skyscraper (city-center high-rise), 7 market (marketplace + stalls).
enum BuildingKind : int {
    BuildingBlock = 0,
    BuildingWarehouse = 1,
    BuildingShed = 2,
    BuildingTower = 3,
    BuildingMall = 4,
    BuildingShops = 5,
    BuildingSkyscraper = 6,
    BuildingMarket = 7,
};

struct Building {
    double x{0.0}, y{0.0}; // centre
    double w{12.0}, h{9.0}; // footprint extents [m] (x / y)
    int floors{2};          // shell extrusion height ~ floors * 3.2 m
    int kind{0};            // see BuildingKind
    Polygon2 footprint;    // source-shaped simple ring, world metres; empty = legacy AABB
    double heightM{0.0};    // source/inferred prism height; 0 = legacy floors*3.2
    std::string sourceId, name, heightStatus;
};

// Phase 7.9d: OFF-ROAD TERRAIN — mud pits (heavy drag, low grip, spray)
// and fords (authored shallow river crossings on a lane).
struct MudPatch {
    double x{0.0}, y{0.0};
    double r{8.0}; // disc radius [m]
};

// Optional authored off-road contact patches. Roads take precedence.
struct TerrainPatch {
    double x{0.0}, y{0.0}, r{10.0};
    SurfaceType surface{SurfaceType::Sand};
};

struct Ford {
    int lane{-1};
    double s0{0.0}, s1{0.0}; // lane arclength window (shallow water zone)
};

// Phase 9 infrastructure: potholes (rural ride quality), toll plazas and
// flyovers (visual grade separation; the deck rises above the road below).
struct Pothole {
    int lane{-1};
    double s{0.0};      // arclength position on the lane
    double r{2.0};      // bowl radius [m], centered on lane
    double depth{0.12}; // maximum bowl depth [m]
};

// Regional road wear / tears (environment master plan §3.1): a continuous
// degradation zone along a lane — rutting, cracking, raveling. Distinct
// from potholes (radial depressions) and construction sites (gravel dip):
// wear lowers grip and rolling smoothness over the whole window and gives
// the shell its cracked/rutted texture factor.
struct RoadWear {
    int lane{-1};
    double s0{0.0}, s1{0.0}; // arclength window on the lane
    double severity{0.5};    // 0 = pristine .. 1 = badly rutted/cracked
};

// Raised sinusoidal speed hump: center station, length along road, height.
struct SpeedHump {
    int lane{-1};
    double s{0}, length{3.66}, height{0.076};
};

// C1 half-cosine bump; zero height and grade at both ends.
double speedHumpHeight(const SpeedHump& hump, double station);
double speedHumpAt(const EnvironmentWorld& env, int lane, double station,
                   double lateral, double laneWidth);

struct Toll {
    int lane{-1};
    double s{0.0};
    std::string name;
};

struct Flyover {
    int lane{-1};
    double s0{0.0}, s1{0.0}; // elevated deck window on the lane
    double h{6.5};           // nominal deck height above grade
    // Optional start/end deck heights. When unset (-1) both fall back to h.
    // A deck split across several source lanes uses these to stay continuous
    // across joins while still sloping where the estimate changes.
    double h0{-1.0}, h1{-1.0};
    double rampLen{-1.0};    // optional explicit ramp length [m] (>0 overrides default)
    // A deck split across several source lanes continues flat at internal
    // lane boundaries; only the outer ends get approach/exit ramps.
    bool rampIn{true}, rampOut{true};
    std::string name;
    std::string status;      // provenance label ("estimate", etc.)
    std::string method;      // derivation summary
    std::string confidence;  // "low" | "medium" | "high"
};

struct LaneGroundProfile {
    std::vector<double> s;   // monotonic station [m]
    std::vector<double> z;   // ground height [m]
};

struct TunnelInfo {
    int wayId{-1};
    std::string name;
    std::vector<int> lanes;
    std::string status{"topology-only"};
    std::string method;
};

struct Site {
    int lane{-1};
    double s0{0.0}, s1{0.0}; // active works window on the lane
    std::string name;
};

// Pedestrian crossing (zebra): a lane window painted with longitudinal
// stripes. The sim does not simulate pedestrians crossing here — the stripe
// geometry drives the shell rendering and the AI yields when the crossing is
// occupied (pedestrians module handles occupancy). This is the authored
// crossing location; the peds system tags occupancy per frame.
struct Crossing {
    int lane{-1};
    double s0{0.0}, s1{0.0}; // arclength window on the lane
    double stripeWidth{0.5}; // longitudinal stripe thickness [m]
    double stripeGap{0.45};  // gap between stripes [m]
};

// Petrol / fuel station: a roadside structure with pump bays. The sim
// exposes its location and a "fuel available" flag; the career system
// consumes fuel at the pump when the vehicle stops in the bay.
struct GasStation {
    double x{0.0}, y{0.0};      // centre
    double w{18.0}, d{14.0};   // footprint extents [m] (x / y)
    int pumps{4};               // number of pump bays
    std::string name;
};

// Corner / curve characterization: the road network already carries the
// polyline geometry; this caches per-lane curve radius and superelevation
// (banking) so the shell and physics can apply lateral grip loss on tight
// curves and render banked corners. Computed deterministically from the
// resampled lane stations at build time.
struct CurveInfo {
    int lane{-1};
    double s{0.0};       // arclength at the curve center
    double radius{1e9};  // signed curvature radius [m] (+ left turn)
    double bank{0.0};    // superelevation angle [rad] (+ left bank)
    double severity{0.0}; // 0 = gentle, 1 = hairpin
};

struct EnvironmentWorld {
    std::vector<TreeObstacle> trees;
    std::vector<RiverPath> rivers;
    std::vector<Streetlight> streetlights; // on sett/city lanes, 45 m grid
    std::vector<Building> buildings;       // cities + roadside (7.9b)
    std::vector<TerrainPatch> terrainPatches; // sand / rock off-road areas
    std::vector<MudPatch> mudPatches;      // off-road mud (7.9d)
    std::vector<Ford> fords;               // shallow crossings (7.9d)
    std::vector<SpeedHump> speedHumps;      // raised, sampled per axle
    std::vector<Pothole> potholes;         // rural ride quality (9)
    std::vector<RoadWear> roadWear;        // regional wear/tears (master plan)
    std::vector<Toll> tolls;               // toll plazas (9)
    std::vector<Flyover> flyovers;         // grade separations (9)
    std::vector<Site> sites;               // roadworks (9.2)
    std::vector<Crossing> crossings;       // pedestrian zebra crossings
    std::vector<GasStation> gasStations;   // fuel stations
    std::vector<CurveInfo> curves;         // corner/curve bank cache
    std::vector<LaneGroundProfile> laneGround; // optional per-lane DEM ground [[s, z], ...]
    double groundDatumM{0.0};              // datum offset subtracted from laneGround z
    std::vector<TunnelInfo> tunnels;       // topology-only tunnel records

    // Tree wind-sway: per-tree phase offset and resonant sway amplitude.
    // Updated by stepTreeSway from the current wind field so the shell can
    // animate crown sway without re-running the forest generator.
    std::vector<double> treeSwayPhase;     // deterministic per-tree phase [rad]
    std::vector<double> treeSwayAmp;       // resonant sway amplitude [rad]
};

// Building knobs (world JSON "environment"."buildings" may override).
struct BuildingConfig {
    int perZone{11};         // city blocks clustered around each service zone
    double zoneRadius{40.0}; // cluster spread around the zone midpoint
    double roadsideStride{220.0}; // metres between roadside structures
    double maxRadius{1200.0}; // buildings must sit within this radius of the
                              // world origin (safety bound; raise for large maps)
};

// Collision probe: circle vs source polygon or legacy rectangular footprint,
// nullptr when clear. This is planar ground contact, not full 3D collision.
// Same contact geometry used by the bridge's response and buildingAt query.
PolygonContact buildingContact(const Building& b, double x, double y, double radius);
const Building* buildingAt(const EnvironmentWorld& env, double x, double y,
                           double vehicleRadius);

// Swept obstacle probe (no tunneling): earliest contact of the player
// collision circle travelling from (x,y) by (dx,dy) against trunk discs and
// building footprints. Fast motion cannot pass through an object in one
// step. Deterministic pure query; the bridge clamps movement at `toi`.
struct ObstacleSweep {
    bool hit{false};
    double toi{1.0};
    double nx{0}, ny{0};
    double penetration{0};
    const TreeObstacle* tree{nullptr};
    const Building* building{nullptr};
};
ObstacleSweep sweepObstaclesAt(const EnvironmentWorld& env, double x, double y,
                               double dx, double dy, double vehicleRadius);

// Mud probe: disc test, nullptr when clear.
const TerrainPatch* terrainPatchAt(const EnvironmentWorld& env, double x, double y);

const MudPatch* mudAt(const EnvironmentWorld& env, double x, double y);

// Ford probe: true when (lane, s) is inside an authored ford window.
const Ford* fordAt(const EnvironmentWorld& env, int lane, double s);

// Pothole probe: nearest pothole within its radius window, else nullptr.
// Smooth radial depression; lateral is measured from the lane center [m].
double potholeHeightAt(const EnvironmentWorld& env, int lane, double s, double lateral);

const Pothole* potholeAt(const EnvironmentWorld& env, int lane, double s);

// Roadworks probe: inside an active works window, else nullptr.
const Site* siteAt(const EnvironmentWorld& env, int lane, double s);

// Regional wear probe: nearest wear zone covering (lane, s), else nullptr.
// Provisional, deterministic centimeter-scale roughness, smoothly faded at ends.
double roadWearHeightAt(const EnvironmentWorld& env, int lane, double s, double lateral);

const RoadWear* wearAt(const EnvironmentWorld& env, int lane, double s);

// Crossing probe: true when (lane, s) is inside an authored crossing window.
const Crossing* crossingAt(const EnvironmentWorld& env, int lane, double s);

// Gas-station probe: nearest station whose footprint grown by the vehicle
// radius contains the point, else nullptr.
const GasStation* gasStationAt(const EnvironmentWorld& env, double x, double y,
                               double vehicleRadius);

// Curve probe: the curve whose s-window contains (lane, s), else nullptr.
const CurveInfo* curveAt(const EnvironmentWorld& env, int lane, double s);

// Tree wind-sway: update per-tree sway phase/amplitude from the wind field.
// The amplitude scales with wind strength and the tree's resonant frequency
// (taller/slimmer trees sway more). Deterministic: same wind -> same sway.
void stepTreeSway(EnvironmentWorld& env, double wind01, double dt);

// Sway angle [rad] for tree i at time t — sinusoidal with the tree's phase
// and resonant amplitude, modulated by current wind. Returns 0 for trees
// beyond the vector (safe fallback).
double treeSwayAngle(const EnvironmentWorld& env, int i, double wind01,
                     double t);

// Effective deck height at the start/end of a flyover's deck window.
inline double flyoverStartHeight(const Flyover& f) {
    return f.h0 >= 0.0 ? f.h0 : f.h;
}
inline double flyoverEndHeight(const Flyover& f) {
    return f.h1 >= 0.0 ? f.h1 : f.h;
}

// Civil-engineering approach/exit ramp length for a flyover [m].
inline double flyoverRampLength(const Flyover& f) {
    if (f.rampLen > 0.0) return f.rampLen;
    return std::max(72.0, std::max(flyoverStartHeight(f),
                                   flyoverEndHeight(f)) * 13.0);
}

// Sampled DEM ground height [m] (minus env.groundDatumM) and longitudinal
// ground grade angle [rad] on a lane; returns 0 when no ground profile exists.
double groundElevationAt(const EnvironmentWorld& env, int lane, double station,
                         double* outSlopeRad = nullptr);

// Smooth C^1 vertical profile (height [m] above datum) and longitudinal grade
// angle [rad] (>0 climbing, <0 descending) across flyover approach ramps and
// elevated box-girder viaduct decks. Sets *outExpansionJoint true within 0.85 m
// of deck expansion joints (s0, s1, and 55 m pier spans).
// Shared vertical road alignment for player, traffic, collisions and export.
double roadElevationAt(const EnvironmentWorld& env, const RoadNetwork& net,
                       int lane, double station, double* slopeRad = nullptr,
                       bool* expansionJoint = nullptr);

double flyoverElevationAt(const EnvironmentWorld& env, int lane, double s,
                          double* outSlopeRad = nullptr,
                          bool* outExpansionJoint = nullptr);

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

// Closest non-degenerate segment tangent * authored speed (x/y m/s).
// Returns false outside the river or for a degenerate polyline.
bool riverCurrentAt(const RiverPath& r, double x, double y, double& vx, double& vy);

// Relax velocity towards the current (linear drag approximation, not buoyancy).
void applyRiverDrag(double& vx, double& vy, double currentX, double currentY,
                    double ratePerSecond, double dt);

// True when the point is in the water (within width/2 of the flow line).
bool riverAt(const RiverPath& r, double x, double y);

// Flowage physics (environment master plan 1.2): effective current at a
// point. Direction is the nearest segment tangent; magnitude is the
// authored flow speed scaled by a Manning-style depth/slope factor
// V = V0 * (h/h0)^(2/3) * sqrt(S/0.002), clamped.
// V0 is the game reference speed at a 0.2% grade, not a measured discharge. When terrain is supplied and
// the river has no authored bed slope, S is the terrain slope along the
// river polyline. depthM is the local depth including flood rise.
bool riverFlowAt(const RiverPath& r, double x, double y,
                 const TerrainField* terrain, double& vx, double& vy,
                 double& depthM);

// Flow speed magnitude [m/s] at a point (0 outside the river).
double riverFlowSpeedAt(const RiverPath& r, double x, double y,
                        const TerrainField* terrain);

// Deterministic flood dynamics: rain raises every river's flood level,
// dry weather drains it. Approximate, not hydrological.
void stepRiverFlood(EnvironmentWorld& env, double rain01, double dt);

// Normalized current strength 0..1 for audio/shell (speed / 2 m/s).
double riverFlowNorm(const RiverPath& r, const TerrainField* terrain);

// Nearest bank and that river's current, never a distant river's maximum.
void riverSoundAt(const EnvironmentWorld& env, double x, double y,
                  const TerrainField* terrain, double& bankDist, double& flow01);

// Proximity helpers (ambience inputs; environment master plan section 4):
// distance to the nearest environment feature from a world point, or 1e9.
double nearestRiverDist(const EnvironmentWorld& env, double x, double y);
double nearestTreeDist(const EnvironmentWorld& env, double x, double y);
double nearestBuildingDist(const EnvironmentWorld& env, double x, double y);
double nearestMarketDist(const EnvironmentWorld& env, double x, double y);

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
constexpr double kWaterDragPerS = 0.6;    // velocity relaxation toward current [1/s]
constexpr double kTreeBounce = -0.10;     // velocity retention on trunk hit
constexpr double kBuildingBounce = -0.25; // harder wall retention on hit

// Phase 7.9d off-road constants.
constexpr double kMudMu = 0.35;      // mud contact grip (dry baseline)
constexpr double kMudRollScale = 6.0;
constexpr double kMudDragPerS = 0.25;
constexpr double kFordMu = 0.70;     // shallow water keeps most grip
constexpr double kFordRollScale = 3.0;
constexpr double kFordDragPerS = 0.20;

// Pothole hit: brief grip dip + suspension jolt (shake) + thud event.
constexpr double kPotholeMuScale = 0.82;

// Regional road wear (master plan 3.1): continuous degradation over a
// lane window — grip loss, rolling bump, roughness (noise + shake).
constexpr double kWearMuFactor = 0.25;   // mu multiplier loss at severity 1
constexpr double kWearRollBump = 1.0;    // roll scale addition at severity 1
constexpr double kWearRoughness = 0.9;   // road-noise/shake character at 1

// Roadworks: rough surface + loose gravel grip dip (9.2).
constexpr double kSiteMuScale = 0.80;
constexpr double kSiteRollBump = 2.5;

// Contact refinement (9.3): the NORMAL impulse passes through a
// disc-like vehicle CG (no torque); the friction impulse AT the contact
// point is what scrubs the vehicle around. Returns the yaw-rate delta
// from cross(lever, impulse)/Iz (Iz folded into kContactYaw).
constexpr double kContactFrictionMu = 0.42;
constexpr double kContactYaw = 0.30; // 1/izFactor lumped
inline double contactYawKick(double rPx, double rPy, double jx,
                             double jy) {
    return std::clamp(kContactYaw * (rPx * jy - rPy * jx), -1.5, 1.5);
}

} // namespace aura::world
