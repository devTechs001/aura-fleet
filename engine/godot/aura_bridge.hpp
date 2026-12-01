#pragma once
// Presentation-bridge v2 (Phase 6 vertical slice): the playable job loop.
//
// One player vehicle (driven by shell inputs through the interactive cockpit)
// plus AI traffic on the Phase-4 road network. The bridge owns the delivery
// job (load -> route -> hazards -> park -> pay) and exposes everything a
// shell needs per frame: poses, dashboard gauges, audio mix, FFB torque.
//
// Still engine-agnostic (plain doubles + std) so the whole slice is
// headless-testable; the Godot shim stays a thin adapter.
#include <cstdint>
#include <string>
#include <vector>

#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/audio_model.hpp"
#include "aura/world/cockpit.hpp"
#include "aura/world/ffb_model.hpp"
#include "aura/world/job_system.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/traffic_ai.hpp"
#include "aura/world/weather.hpp"

namespace aura::engine {

struct BridgeAgent {
    sim::VehicleState st;
    world::TrafficAgentState agent;
    double distance{0.0};
    double length{12.0};
};

class SimLoopBridge {
public:
    // Load world + vehicle def; `agentCount` AI vehicles; player mode adds
    // the driveable player truck spawned at the depot (index = agentCount).
    bool loadWorld(const std::string& worldJsonPath,
                   const std::string& vehicleDefPath, int agentCount,
                   bool withPlayer, std::string& error);
    // Convenience overload for AI-only use (Phase-4 style).
    bool loadWorld(const std::string& worldJsonPath,
                   const std::string& vehicleDefPath, int agentCount,
                   std::string& error) {
        return loadWorld(worldJsonPath, vehicleDefPath, agentCount, false,
                         error);
    }

    // Advance one presentation frame (fixed 1 kHz inside 60 Hz frames).
    void stepFrame(double frameDt);

    int agentCount() const { return static_cast<int>(agents_.size()); }
    bool hasPlayer() const { return withPlayer_; }

    // --- AI agents ----------------------------------------------------------
    void agentPose(int i, double& x, double& y, double& yaw) const;
    double agentSpeed(int i) const;
    double agentDistance(int i) const;
    double agentLateral(int i) const;
    int agentLaneSwitches(int i) const;
    int agentRedViolations(int i) const;

    // --- player -------------------------------------------------------------
    void setPlayerInputs(double throttle, double brake, double steer);
    double playerSpeed() const;
    double playerDistance() const;
    void playerPose(double& x, double& y, double& yaw) const;

    // --- interactive cockpit (real mechanics) --------------------------------
    // Targets are applied at the next step; -1 = keep current.
    void setCockpitTargets(double doorL, double doorR, double winL, double winR,
                           int wiper, bool wiperAuto, bool toggleLights,
                           bool toggleHandbrake);
    const world::CockpitState& cockpit() const;
    const world::Dashboard& dashboard() const;

    // --- audio + FFB ----------------------------------------------------------
    world::AudioMix audioMix() const;
    double ffbTorque() const;

    // --- job ------------------------------------------------------------------
    int jobPhase() const;          // JobPhase as int
    double jobCargoKg() const;
    double jobMoneyEur() const;
    double jobFuelFrac() const;
    int jobEvents() const;

    // --- geometry exposure for shell rendering (Phase 6) ---
    int laneCount() const;
    // Flat [x0, y0, x1, y1, ...] centerline polyline for a lane.
    std::vector<double> lanePoly(int lane, double stepM = 25.0) const;
    int zoneCount() const;
    // static_cast<int>(world::ZoneType) for zone `zone`.
    int zoneType(int zone) const;
    // Flat centerline polyline for a service zone.
    std::vector<double> zonePoly(int zone, double stepM = 10.0) const;

    std::uint64_t stateHash() const;

private:
    world::RoadNetwork net_;
    world::Weather weather_;
    world::TrafficAiTuning tune_;
    sim::VehicleParams aiParams_;
    sim::VehicleParams playerParams_; // carries the cargo mass when loaded
    std::vector<BridgeAgent> agents_;
    bool withPlayer_{false};
    sim::VehicleState player_;
    sim::VehicleInputs playerInputs_;
    double playerDist_{0.0};
    world::CockpitState cockpit_;
    world::CockpitCommands cockpitCmds_;
    world::CockpitView cockpitView_;
    world::Dashboard dash_;
    world::JobSystem job_;
    world::JobConfig jobCfg_;
    double t_{0.0};
};

} // namespace aura::engine
