#pragma once
// Phase 9 prep: HUMANS — pedestrians walking terminal sidewalks at authored
// bus terminals / stops. Deterministic placement + movement (j01 jitter,
// no RNG): each pedestrian patrols their terminal window on the sidewalk
// line (lane edge + offset), pauses on a per-pedestrian schedule, and
// faces their walk direction. The shell renders the figures; the next
// slice adds boarding AI (passengers queueing for the player's bus).
#include <string>
#include <vector>

#include "aura/world/road_network.hpp"

namespace aura::world {

struct Terminal {
    int lane{-1};
    double s0{0.0}, s1{0.0}; // window on the lane
    std::string name;
};

struct Pedestrian {
    double x{0.0}, y{0.0};
    double yaw{0.0};
    double walkS{0.0};        // arclength position inside the window
    double dir{1.0};          // +1 forward along s, -1 back
    double sidewalkLat{0.0};  // pinned lateral offset (from generation)
    double speed{1.3};        // m/s cruise (per-pedestrian)
    double phase{0.0};        // gait phase for the client (leg swing)
    int terminal{-1};
    bool paused{false};
};

struct PedConfig {
    int perTerminal{8};
    double sidewalkOffset{2.5};  // beyond the lane edge (traffic side)
    double walkSpeedMin{0.8};
    double walkSpeedMax{1.7};
    double pausePeriodS{14.0};   // per-pedestrian pause cycle
    double pauseLengthS{4.0};    // pause duration
};

// Load the "terminals" array from the world JSON environment section.
// Missing section is not an error (empty list).
bool loadTerminals(const std::filesystem::path& path,
                   std::vector<Terminal>& out, std::string& error);

// Deterministic generation: perTerminal pedestrians per terminal spread
// across the window on the sidewalk line (traffic-side edge + offset).
void generatePedestrians(const RoadNetwork& net,
                         const std::vector<Terminal>& terminals,
                         const PedConfig& cfg,
                         std::vector<Pedestrian>& out);

// One step: patrol the window (turn around at the ends), pause on the
// schedule, advance the gait phase, face the walk direction.
void stepPedestrians(std::vector<Pedestrian>& peds,
                     const std::vector<Terminal>& terminals,
                     const RoadNetwork& net, double t, double dt);

} // namespace aura::world
