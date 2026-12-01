#pragma once
// ECS system bridging the world-layer traffic AI to scene entities: builds
// the agent views from CVehicleState/CTrafficAgent, lets the AI fill the
// inputs, and steps each vehicle with sim::stepVehicle (like vehicleSystem,
// but the driver is the road network instead of a replay schedule).
#include <string>

#include "aura/rt/ecs.hpp"
#include "aura/rt/events.hpp"
#include "aura/world/traffic_ai.hpp"

namespace aura::rt {

struct CTrafficAgent {
    world::TrafficAgentState agent;
    double vehicleLength{12.0}; // for car-following gap bookkeeping
};

// Steps every (CVehicleParams + CVehicleState + CVehicleInputs +
// CTrafficAgent) entity. Deterministic under the fixed clock.
void trafficSystem(Registry& reg, const world::RoadNetwork& network,
                   const world::Weather& weather,
                   const world::TrafficAiTuning& tune, double t, double dt);

} // namespace aura::rt
