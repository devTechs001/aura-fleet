#pragma once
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

struct Lane {
    int id{-1};
    bool closed{false};           // closed circuit (last point joins first)
    double width{3.5};            // lane width [m]
    double speedLimit{13.9};      // m/s
    double mu{0.85};              // surface friction of this lane
    std::string biome;            // highway | city | village | forest | connector
    std::vector<double> px, py;   // authored polyline
    std::vector<StopLine> stops;
    std::vector<int> next;        // outgoing lanes at the end node

    // Resampled geometry (built by RoadNetwork::build).
    std::vector<double> sx, sy;   // station points
    std::vector<double> ss;       // cumulative arclength per station
    double length{0};
};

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
    std::vector<Lane> lanes;
    std::vector<TrafficLightGroup> lights;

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
