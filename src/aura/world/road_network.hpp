#pragma once

#include "aura/world/surfaces.hpp"
// Road network: a directed lane graph with per-lane surface mu, speed limits,
// biome tags and signalized stop lines (Phase 4, World Data & Traffic).
//
// Authoring is data-driven (data/worlds/*.json; schema-validated). The
// "editor (or DCC exporter)" from the roadmap is v1 = this JSON format plus
// validation; interactive editing belongs to the engine phase.
//
// Geometry: each lane is a polyline resampled to ~4 m stations with
// cumulative arclength. Closed circuits author `closed: true`; open lanes
// chain through `next` (the loop world uses chained open lanes so per-segment
// biomes/speed limits stay explicit). Coordinates are the planar simulation
// world: x forward-east, y lateral (+y turns left), yaw left-positive
// (heading = atan2(dy, dx)).
#include <filesystem>
#include <string>
#include <vector>

#include "aura/core/math.hpp"

namespace aura::world {

struct StopLine {
    double s{0};      // arclength along the lane [m]
    int group{0};     // traffic-light group controlling this stop line
};

// Side of the carriageway used by forward traffic. Lateral offsets use the
// lane's left-positive normal; direction is relative to the authored path.
enum class TrafficSide { Right, Left };

// Phase 9: per-lane visual tone for the shells (dark expressway asphalt,
// standard, rural/worn).
enum class LaneTone { Standard, Dark, Rural };

struct Lane {
    int id{-1};
    bool closed{false};           // closed circuit (last point joins first)
    double width{3.5};            // carriageway width [m]
    int lanes{2};                 // sub-lane count (city up to 8, forest 1)
    LaneTone tone{LaneTone::Standard}; // shell rendering tone
    double speedLimit{13.9};      // m/s
    double mu{0.85};              // dry surface friction of this lane
    // Phase 7.3 surface (default asphalt): resolved per-lane constants from
    // world JSON "surface" tags; effectiveSurface() blends them with rain.
    SurfaceType surface{SurfaceType::Asphalt};
    double rollScaleDry{1.0};  // roll multiplier relative to asphalt, dry
    double rollScaleWet{1.0};  // ... at full rain
    double dustDry{0.05};      // dust particle intensity when dry
    std::string biome;            // highway | city | village | forest | connector
    std::vector<double> px, py;   // authored polyline
    std::vector<StopLine> stops;
    std::vector<int> next;        // outgoing lanes at the end node

    // Resampled geometry (built by RoadNetwork::build).
    std::vector<double> sx, sy;   // station points
    std::vector<double> ss;       // cumulative arclength per station
    double length{0};
};

// Phase 7.3: bridge spans — road-graph elements with RAIL CONTAINMENT.
// The planar sim has no elevation; a span constrains lateral offset to the
// rails (with graze decel + an event) and exposes its deck polyline for the
// shell to render raised. Elevation strips come with the 3D chassis slice.
struct BridgeSpan {
    int lane{-1};
    double s0{0.0}, s1{0.0}; // arclength window on the lane
    std::string name;
    double railOffset{2.75}; // centerline -> rail [m]
};

// Outer travel lane center, assuming authored sub-lanes span the full width.
// Single-track roads follow the center, regardless of traffic side.
inline double travelLaneOffset(const Lane& lane, TrafficSide side, bool inner = false) {
    if (lane.lanes <= 1) return 0.0;
    const double laneWidth = lane.width / lane.lanes;
    double offset = std::max(0.0, 0.5 * (lane.width - laneWidth));
    if (inner && lane.lanes >= 4) offset = std::max(laneWidth * 0.5, offset - laneWidth);
    return side == TrafficSide::Left ? offset : -offset;
}

// Standalone surface point for a base type (off-road grass etc.) — builds
// the per-lane constants from the spec and blends with rain.
inline SurfacePoint surfaceFromType(SurfaceType t, double rain01) {
    Lane tmp;
    tmp.surface = t;
    applySurfaceToLane(t, tmp.mu, tmp.rollScaleDry, tmp.rollScaleWet,
                       tmp.dustDry);
    return effectiveSurface(tmp, rain01);
}

struct TrafficLightGroup {
    double cycleS{60.0};
    double greenS{25.0};
    double amberS{3.0};
    double offsetS{0.0}; // phase shift (group B uses half the cycle)

    enum class Phase { Green, Amber, Red };
    Phase phase(double t) const {
        const double tp = std::fmod(t + offsetS, cycleS);
        if (tp < greenS) return Phase::Green;
        if (tp < greenS + amberS) return Phase::Amber;
        return Phase::Red;
    }
};

struct LaneSample {
    double x{0}, y{0};
    double heading{0}; // yaw, left-positive (+ turns toward +y)
    double s{0};
};

struct LaneProjection {
    double s{0};
    double lateral{0}; // signed: positive = point is LEFT of the lane
    double heading{0};
    double distance{0}; // absolute distance to the centerline [m]
};

class RoadNetwork {
public:
    TrafficSide trafficSide{TrafficSide::Right}; // absent JSON: legacy behavior
    int spawnLane{0};
    double spawnS{50.0};
    std::vector<Lane> lanes;
    std::vector<TrafficLightGroup> lights;
    std::vector<BridgeSpan> bridges;

    // Resample polylines into stations; validates topology. Returns false +
    // error message on a broken graph (dangling next, bad stop groups...).
    bool build(std::string& error);
    std::size_t laneCount() const { return lanes.size(); }

    const Lane& lane(int id) const { return lanes[static_cast<std::size_t>(id)]; }

    // Point/heading at arclength s (wraps closed lanes; clamps open ones).
    LaneSample sampleLane(int laneId, double s) const;
    // Nearest-point projection of a world point onto a lane centerline.
    LaneProjection projectToLane(int laneId, double x, double y) const;
    // Traffic-light phase for a group (false when the group does not exist:
    // un-signalized stop lines default to always green).
    bool isGreen(int group, double t) const;
};

// Load + validate a world JSON (lanes, lights). Throws nothing; on failure
// returns false and fills `error`.
bool loadRoadNetwork(const std::filesystem::path& path, RoadNetwork& out,
                     std::string& error);

} // namespace aura::world
