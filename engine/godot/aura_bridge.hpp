#pragma once
// Presentation-gate spike B: engine-agnostic bridge between a presentation
// shell (Godot GDExtension here, UE5 component in spike A) and AuraSim.
//
// This core is DELIBERATELY free of engine types (plain doubles + std) so it
// is headless-testable in the normal test suite; the engine-specific shim
// (aura_extension.cpp) is a thin property/method adapter. The bridge runs
// the Phase-4 loop: data-driven road network + traffic AI on the planar
// vehicle model, fixed 1 kHz sim inside 60 Hz frames.
#include <cstdint>
#include <string>
#include <vector>

#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/traffic_ai.hpp"
#include "aura/world/weather.hpp"

namespace aura::engine {

struct BridgeAgent {
    sim::VehicleState st;
    world::TrafficAgentState agent;
    double distance{0.0};
    double length{12.0}; // vehicle length for gap bookkeeping
};

class SimLoopBridge {
public:
    // Load the world JSON + vehicle definition and spawn `agentCount`
    // vehicles spread over the loop lanes (deterministic layout).
    bool loadWorld(const std::string& worldJsonPath,
                   const std::string& vehicleDefPath, int agentCount,
                   std::string& error);

    // Advance one presentation frame (the bridge steps the fixed 1 kHz
    // clock internally; frames are 60 Hz in the shell).
    void stepFrame(double frameDt);

    double simTime() const { return t_; }
    int agentCount() const { return static_cast<int>(agents_.size()); }

    void agentPose(int i, double& x, double& y, double& yaw) const;
    double agentSpeed(int i) const;      // m/s
    double agentDistance(int i) const;   // metres travelled
    double agentLateral(int i) const;    // cross-track error [m]
    int agentLaneSwitches(int i) const;
    int agentRedViolations(int i) const;

    // Determinism probe: stable hash over all agent states.
    std::uint64_t stateHash() const;

private:
    world::RoadNetwork net_;
    world::Weather weather_;
    world::TrafficAiTuning tune_;
    sim::VehicleParams params_;
    std::vector<BridgeAgent> agents_;
    double t_{0.0};
};

} // namespace aura::engine
