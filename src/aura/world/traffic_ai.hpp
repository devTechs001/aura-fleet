#pragma once
// Traffic AI v1: lane-following agents driving the proven planar vehicle
// model along the road network. Per step (fixed clock, deterministic):
//   * pure-pursuit steering toward the lane centerline (lookahead scales
//     with speed; handles lane chaining through the `next` graph)
//   * speed target = min(lane speed limit, car-following constraint,
//     red/amber-light stop constraint) with a comfort-braking gap rule
//   * surface mu (lane.mu x weather) applied through VehicleState::muAxle so
//     wet braking distances grow through the tire model, not hard-coded
// Nothing here knows about Jolt; agents run wherever scenes run.
#include <vector>

#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/weather.hpp"

namespace aura::world {

struct TrafficAgentState {
    int lane{0};        // current lane index (authoring id == index v1)
    double s{0};        // path progress on the current lane [m] (integrated +
                        // reprojected every reprojectS to bound drift)
    double lateral{0};  // last measured cross-track error [m] (+ = left)
    double reprojTimer{0};
    bool pastRedLine{false}; // inside "past a red stop line" state (edge count)
    int redViolations{0};   // crossed a stop line while the light was red
    int laneSwitches{0};
    bool initialized{false};
    // Carriageway sub-lane target (Phase 7.9c): + = left, 0 = centerline.
    // The bridge chooses the configured outer travel lane.
    double lateralTarget{0.0};
};

struct TrafficAgentView {
    int lane;
    double s;      // bookkept path progress
    double u;      // forward speed
    double length; // vehicle length (gap bookkeeping)
};

struct TrafficAiTuning {
    double headwayS{1.5};        // following time headway
    double minGapM{7.0};         // stopped gap (bumper to bumper)
    double comfortDecel{2.2};    // m/s^2 for gap/light speed shaping
    double lateralGain{0.55};    // steering damping from cross-track error
    double speedGain{0.35};      // throttle P gain per m/s of error
    double brakeGain{0.40};      // brake P gain per m/s of error
    double amberStopDecel{3.0};  // stop-for-amber decision threshold
};

// One fixed step for one agent. `views` holds ALL agents on the network
// (including this one at myIndex). Fills `in` for sim::stepVehicle.
void stepTrafficAgent(const RoadNetwork& net, const Weather& weather,
                      const TrafficAiTuning& tune,
                      const std::vector<TrafficAgentView>& views, int myIndex,
                      const sim::VehicleParams& p, sim::VehicleState& st,
                      TrafficAgentState& agent, double t, double dt);

} // namespace aura::world
