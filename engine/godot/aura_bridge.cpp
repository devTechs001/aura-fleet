#include "engine/godot/aura_bridge.hpp"

#include <algorithm>

#include "aura/core/fixed_step.hpp"
#include "aura/core/hash.hpp"
#include "aura/rt/vehicle_defs.hpp"

namespace aura::engine {
namespace {
constexpr int kSpawnLanes[4] = {0, 2, 4, 6};
constexpr double kDepotLaneS = 50.0;
} // namespace

bool SimLoopBridge::loadWorld(const std::string& worldJsonPath,
                              const std::string& vehicleDefPath,
                              int agentCount, bool withPlayer,
                              std::string& error) {
    if (agentCount < 0 || agentCount > 32) {
        error = "agentCount out of range (0..32)";
        return false;
    }
    if (!world::loadRoadNetwork(worldJsonPath, net_, error)) {
        return false;
    }
    rt::VehicleDef def;
    if (!rt::loadVehicleDef(vehicleDefPath, def, error)) {
        return false;
    }
    aiParams_ = def.params;
    playerParams_ = def.params;
    agents_.clear();
    agents_.resize(static_cast<std::size_t>(agentCount));
    for (std::size_t i = 0; i < agents_.size(); ++i) {
        BridgeAgent& a = agents_[i];
        a.st = sim::makeVehicleState(aiParams_);
        const int lane = kSpawnLanes[i % 4];
        const double s = 40.0 + 300.0 * static_cast<double>(i / 4);
        const world::LaneSample sm = net_.sampleLane(lane, s);
        a.st.x = sm.x;
        a.st.y = sm.y;
        a.st.yaw = sm.heading;
        a.agent.lane = lane;
        a.agent.s = s;
        a.length = aiParams_.a + aiParams_.b;
    }
    withPlayer_ = withPlayer;
    if (withPlayer_) {
        player_ = sim::makeVehicleState(playerParams_);
        const world::LaneSample sm = net_.sampleLane(0, kDepotLaneS);
        player_.x = sm.x;
        player_.y = sm.y;
        player_.yaw = sm.heading;
        cockpit_ = world::CockpitState{}; // parked: handbrake on, doors shut
        body_ = world::BodyState{};       // clean, shut, styled by the def
        body_.style = def.style;
        dash_ = world::computeDashboard(player_, cockpit_, cockpitView_);
        job_.decorateDashboard(dash_, bay_, body_);
    }
    // Job zones come from the same world file.
    std::string zoneErr;
    std::vector<world::Zone> zones;
    if (!world::JobSystem::loadZones(worldJsonPath, zones, zoneErr)) {
        error = zoneErr;
        return false;
    }
    job_ = world::JobSystem{};
    job_.setZones(std::move(zones));
    jobCfg_ = world::JobConfig{};
    job_.fuel_start(jobCfg_);
    t_ = 0.0;
    return true;
}

void SimLoopBridge::stepFrame(double frameDt) {
    core::FixedStepClock clock(1000.0);
    for (double f = 0.0; f < frameDt; f += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            std::vector<world::TrafficAgentView> views;
            views.reserve(agents_.size() + 1);
            for (const BridgeAgent& a : agents_) {
                views.push_back({a.agent.lane, a.agent.s, a.st.u, a.length});
            }
            // AI traffic.
            for (std::size_t i = 0; i < agents_.size(); ++i) {
                BridgeAgent& a = agents_[i];
                world::stepTrafficAgent(net_, weather_, tune_, views,
                                        static_cast<int>(i), aiParams_, a.st,
                                        a.agent, t_, dt);
                a.distance += (a.st.u > 0.0 ? a.st.u : 0.0) * dt;
            }
            // Player: cockpit -> body -> interlocked inputs -> job/physics.
            if (withPlayer_) {
                cockpitView_ = world::stepCockpit(cockpit_, cockpitCmds_,
                                                  weather_, dt);
                cockpitCmds_.clearToggles(); // targets latch, toggles are edges
                world::stepBody(body_, bodyCmds_, weather_, 0.0, dt);
                bodyCmds_.clearToggles(); // same latch/edge protocol
                job_.step(net_, weather_, playerParams_, player_, cockpit_,
                          cockpitView_, body_, bay_, playerInputs_, dt);
                playerDist_ += (player_.u > 0.0 ? player_.u : 0.0) * dt;
                dash_ = world::computeDashboard(player_, cockpit_,
                                                cockpitView_);
                job_.decorateDashboard(dash_, bay_, body_);
            }
            t_ += dt;
        });
    }
    // One-shot inputs are consumed once per stepFrame() call (the shell sets
    // them at frame rate); every 1 kHz substep within the frame holds the
    // same command. Clearing inside the tick loop fed 59/60 substeps zero
    // throttle and the player truck crept at 0.09 m/s.
    playerInputs_ = sim::VehicleInputs{};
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

void SimLoopBridge::setPlayerInputs(double throttle, double brake,
                                    double steer) {
    playerInputs_.throttle = std::clamp(throttle, 0.0, 1.0);
    playerInputs_.brake = std::clamp(brake, 0.0, 1.0);
    playerInputs_.steer = std::clamp(steer, -1.0, 1.0);
    playerInputs_.enableAbs = true;
    playerInputs_.enableTc = true;
}

double SimLoopBridge::playerSpeed() const { return player_.u; }
double SimLoopBridge::playerDistance() const { return playerDist_; }
void SimLoopBridge::playerPose(double& x, double& y, double& yaw) const {
    x = player_.x;
    y = player_.y;
    yaw = player_.yaw;
}

void SimLoopBridge::setCockpitTargets(double doorL, double doorR, double winL,
                                      double winR, int wiper, bool wiperAuto,
                                      bool toggleLights, bool toggleHandbrake) {
    cockpitCmds_.doorLeftTarget = doorL;
    cockpitCmds_.doorRightTarget = doorR;
    cockpitCmds_.windowLeftTarget = winL;
    cockpitCmds_.windowRightTarget = winR;
    cockpitCmds_.wiperTarget = wiper;
    cockpitCmds_.wiperAuto = wiperAuto;
    cockpitCmds_.toggleLights = toggleLights;
    cockpitCmds_.toggleHandbrake = toggleHandbrake;
}

const world::CockpitState& SimLoopBridge::cockpit() const { return cockpit_; }
const world::Dashboard& SimLoopBridge::dashboard() const { return dash_; }
world::AudioMix SimLoopBridge::audioMix() const {
    return world::computeAudioMix(player_, cockpit_, playerParams_);
}
double SimLoopBridge::ffbTorque() const {
    return world::computeFfb(player_).torqueNm;
}

int SimLoopBridge::jobPhase() const {
    return static_cast<int>(job_.state().phase);
}
double SimLoopBridge::jobCargoKg() const { return job_.state().cargoKg; }
double SimLoopBridge::jobMoneyEur() const { return job_.state().moneyEur; }
double SimLoopBridge::jobFuelFrac() const { return dash_.fuelFrac; }
int SimLoopBridge::jobEvents() const { return job_.state().events; }

void SimLoopBridge::setBodyTargets(double hood, double boot, double fuelFlap,
                                   double batteryCover, bool toggleHood,
                                   bool toggleBoot, bool toggleFuelFlap,
                                   bool toggleBatteryCover) {
    bodyCmds_.targets[static_cast<int>(world::BodyPart::Hood)] = hood;
    bodyCmds_.targets[static_cast<int>(world::BodyPart::Boot)] = boot;
    bodyCmds_.targets[static_cast<int>(world::BodyPart::FuelFlap)] = fuelFlap;
    bodyCmds_.targets[static_cast<int>(world::BodyPart::BatteryCover)] =
        batteryCover;
    bodyCmds_.toggles[static_cast<int>(world::BodyPart::Hood)] = toggleHood;
    bodyCmds_.toggles[static_cast<int>(world::BodyPart::Boot)] = toggleBoot;
    bodyCmds_.toggles[static_cast<int>(world::BodyPart::FuelFlap)] =
        toggleFuelFlap;
    bodyCmds_.toggles[static_cast<int>(world::BodyPart::BatteryCover)] =
        toggleBatteryCover;
}

const world::BodyState& SimLoopBridge::body() const { return body_; }

double SimLoopBridge::bodyPart(int part) const {
    if (part < 0 || part >= world::kBodyPartCount) return 0.0;
    return body_.open[part];
}

double SimLoopBridge::bodyDirt() const { return body_.dirt; }

int SimLoopBridge::paintR() const { return body_.style.paintRgb[0]; }
int SimLoopBridge::paintG() const { return body_.style.paintRgb[1]; }
int SimLoopBridge::paintB() const { return body_.style.paintRgb[2]; }
double SimLoopBridge::paintMetallic() const { return body_.style.metallic; }
double SimLoopBridge::paintRoughness() const {
    return body_.style.roughness;
}

double SimLoopBridge::bayCondition(int part) const {
    if (part < 0 || part >= world::kBayPartCount) return 1.0;
    return bay_.condition[part];
}

double SimLoopBridge::bayDerate() const { return world::computeBayDerate(bay_); }

int SimLoopBridge::garageSessionPart() const { return job_.sessionPart(); }
double SimLoopBridge::garageSessionProgress() const {
    return job_.sessionProgress();
}
double SimLoopBridge::garageSessionSpentEur() const {
    return job_.sessionSpentEur();
}

int SimLoopBridge::laneCount() const {
    return static_cast<int>(net_.laneCount());
}

std::vector<double> SimLoopBridge::lanePoly(int lane, double stepM) const {
    std::vector<double> out;
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount()) || stepM <= 0) {
        return out;
    }
    const world::Lane& l = net_.lane(lane);
    out.reserve(static_cast<std::size_t>(l.length / stepM + 2) * 2);
    for (double s = 0.0; s <= l.length; s += stepM) {
        const world::LaneSample p = net_.sampleLane(lane, s);
        out.push_back(p.x);
        out.push_back(p.y);
    }
    return out;
}

int SimLoopBridge::zoneCount() const {
    return static_cast<int>(job_.zones().size());
}

int SimLoopBridge::zoneType(int zone) const {
    const auto& zs = job_.zones();
    if (zone < 0 || zone >= static_cast<int>(zs.size())) return -1;
    return static_cast<int>(zs[static_cast<std::size_t>(zone)].type);
}

std::vector<double> SimLoopBridge::zonePoly(int zone, double stepM) const {
    std::vector<double> out;
    const auto& zs = job_.zones();
    if (zone < 0 || zone >= static_cast<int>(zs.size()) || stepM <= 0) {
        return out;
    }
    const world::Zone& z = zs[static_cast<std::size_t>(zone)];
    const double mid = 0.5 * (z.s0 + z.s1);
    const double half = std::max(0.5 * (z.s1 - z.s0), 1.0);
    for (double s = mid - half; s <= mid + half; s += stepM) {
        const world::LaneSample p = net_.sampleLane(z.lane, s);
        out.push_back(p.x);
        out.push_back(p.y);
    }
    return out;
}

std::uint64_t SimLoopBridge::stateHash() const {
    std::vector<double> vals;
    vals.reserve((agents_.size() + 2) * 8 + 4);
    vals.push_back(t_);
    if (withPlayer_) {
        vals.push_back(body_.open[0]);
        vals.push_back(body_.dirt);
        vals.push_back(bay_.minCondition());
    }
    for (const BridgeAgent& a : agents_) {
        vals.push_back(a.st.x);
        vals.push_back(a.st.y);
        vals.push_back(a.st.yaw);
        vals.push_back(a.st.u);
        vals.push_back(a.agent.s);
        vals.push_back(static_cast<double>(a.agent.lane));
    }
    if (withPlayer_) {
        vals.push_back(player_.x);
        vals.push_back(player_.y);
        vals.push_back(player_.yaw);
        vals.push_back(player_.u);
        vals.push_back(player_.drivetrain.rpm);
        vals.push_back(job_.state().fuelL);
        vals.push_back(job_.state().moneyEur);
        vals.push_back(static_cast<double>(job_.state().phase));
    }
    return core::hashDoubles(vals);
}

} // namespace aura::engine
