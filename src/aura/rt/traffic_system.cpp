#include "aura/rt/traffic_system.hpp"

#include "aura/rt/scene.hpp"

namespace aura::rt {

void trafficSystem(Registry& reg, const world::RoadNetwork& network,
                   const world::Weather& weather,
                   const world::TrafficAiTuning& tune, double t, double dt) {
    // Gather agent entities in dense order (stable within a frame).
    std::vector<Entity> agents;
    reg.each<CVehicleState>([&](Entity e, CVehicleState&) {
        if (reg.has<CTrafficAgent>(e)) agents.push_back(e);
    });

    // Views for the car-following search (bookkept lane + progress).
    std::vector<world::TrafficAgentView> views;
    views.reserve(agents.size());
    for (Entity e : agents) {
        const CVehicleState& vs = reg.get<CVehicleState>(e);
        const CTrafficAgent& ta = reg.get<CTrafficAgent>(e);
        views.push_back({ta.agent.lane, ta.agent.s, vs.state.u,
                         ta.vehicleLength});
    }

    for (std::size_t i = 0; i < agents.size(); ++i) {
        const Entity e = agents[i];
        CVehicleParams& vp = reg.get<CVehicleParams>(e);
        CVehicleState& vs = reg.get<CVehicleState>(e);
        CVehicleInputs& vi = reg.get<CVehicleInputs>(e);
        CTrafficAgent& ta = reg.get<CTrafficAgent>(e);

        world::stepTrafficAgent(network, weather, tune, views,
                                static_cast<int>(i), vp.params, vs.state,
                                ta.agent, t, dt);
        // The AI consumed this step's inputs inside stepVehicle; keep the
        // last commanded values for telemetry (throttle/brake/steer are not
        // exposed back, so mirror them as "driven" marker).
        vi.inputs.enableAbs = true;
        vi.inputs.enableTc = true;
        if (reg.has<CTransform2D>(e)) {
            CTransform2D& tr = reg.get<CTransform2D>(e);
            tr.x = vs.state.x;
            tr.y = vs.state.y;
            tr.yaw = vs.state.yaw;
        }
    }
}

} // namespace aura::rt
