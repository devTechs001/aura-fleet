#include "engine/godot/aura_bridge.hpp"

#include "aura/core/fixed_step.hpp"
#include "aura/core/hash.hpp"
#include "aura/rt/vehicle_defs.hpp"

namespace aura::engine {
namespace {
// Spawn layout: agents distributed over the loop lanes (index % 4 -> lane,
// spaced 300 m apart on that lane's arclength).
constexpr int kSpawnLanes[4] = {0, 2, 4, 6};
} // namespace

bool SimLoopBridge::loadWorld(const std::string& worldJsonPath,
                              const std::string& vehicleDefPath,
                              int agentCount, std::string& error) {
    if (agentCount < 1 || agentCount > 32) {
        error = "agentCount out of range (1..32)";
        return false;
    }
    if (!world::loadRoadNetwork(worldJsonPath, net_, error)) {
        return false;
    }
    rt::VehicleDef def;
    if (!rt::loadVehicleDef(vehicleDefPath, def, error)) {
        return false;
    }
    params_ = def.params;
    agents_.clear();
    agents_.resize(static_cast<std::size_t>(agentCount));
    for (std::size_t i = 0; i < agents_.size(); ++i) {
        BridgeAgent& a = agents_[i];
        a.st = sim::makeVehicleState(params_);
        const int lane = kSpawnLanes[i % 4];
        const double s = 40.0 + 300.0 * static_cast<double>(i / 4);
        const world::LaneSample sm = net_.sampleLane(lane, s);
        a.st.x = sm.x;
        a.st.y = sm.y;
        a.st.yaw = sm.heading;
        a.agent.lane = lane;
        a.agent.s = s;
        a.length = params_.a + params_.b;
    }
    t_ = 0.0;
    return true;
}

void SimLoopBridge::stepFrame(double frameDt) {
    core::FixedStepClock clock(1000.0);
    for (double f = 0.0; f < frameDt; f += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            std::vector<world::TrafficAgentView> views;
            views.reserve(agents_.size());
            for (const BridgeAgent& a : agents_) {
                views.push_back({a.agent.lane, a.agent.s, a.st.u, a.length});
            }
            for (std::size_t i = 0; i < agents_.size(); ++i) {
                BridgeAgent& a = agents_[i];
                world::stepTrafficAgent(net_, weather_, tune_, views,
                                        static_cast<int>(i), params_, a.st,
                                        a.agent, t_, dt);
                a.distance += (a.st.u > 0.0 ? a.st.u : 0.0) * dt;
            }
            t_ += dt;
        });
    }
}

void SimLoopBridge::agentPose(int i, double& x, double& y, double& yaw) const {
    const BridgeAgent& a = agents_[static_cast<std::size_t>(i)];
    x = a.st.x;
    y = a.st.y;
    yaw = a.st.yaw;
}

double SimLoopBridge::agentSpeed(int i) const {
    return agents_[static_cast<std::size_t>(i)].st.u;
}

double SimLoopBridge::agentDistance(int i) const {
    return agents_[static_cast<std::size_t>(i)].distance;
}

double SimLoopBridge::agentLateral(int i) const {
    return agents_[static_cast<std::size_t>(i)].agent.lateral;
}

int SimLoopBridge::agentLaneSwitches(int i) const {
    return agents_[static_cast<std::size_t>(i)].agent.laneSwitches;
}

int SimLoopBridge::agentRedViolations(int i) const {
    return agents_[static_cast<std::size_t>(i)].agent.redViolations;
}

std::uint64_t SimLoopBridge::stateHash() const {
    std::vector<double> vals;
    vals.reserve(agents_.size() * 8 + 1);
    vals.push_back(t_);
    for (const BridgeAgent& a : agents_) {
        vals.push_back(a.st.x);
        vals.push_back(a.st.y);
        vals.push_back(a.st.yaw);
        vals.push_back(a.st.u);
        vals.push_back(a.agent.s);
        vals.push_back(static_cast<double>(a.agent.lane));
    }
    return core::hashDoubles(vals);
}

} // namespace aura::engine
