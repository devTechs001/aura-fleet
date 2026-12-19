#include "engine/godot/aura_bridge.hpp"

#include <algorithm>

#include "aura/core/fixed_step.hpp"
#include "aura/core/hash.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/world/pedestrians.hpp"

namespace aura::engine {
namespace {
constexpr int kSpawnLanes[8] = {0, 2, 4, 6, 10, 1, 3, 11};
} // namespace

bool SimLoopBridge::loadWorld(const std::string& worldJsonPath,
                              const std::string& vehicleDefPath,
                              int agentCount, bool withPlayer,
                              std::string& error) {
    if (agentCount < 0 || agentCount > 32) {
        error = "agentCount out of range (0..32)";
        return false;
    }
    world::DaylightConfig nextDaylight;
    if (!world::loadDaylightConfig(worldJsonPath, nextDaylight, error)) return false;
    if (!world::loadRoadNetwork(worldJsonPath, net_, error)) {
        return false;
    }
    if (net_.laneCount() == 0) {
        error = "world needs at least one drivable lane";
        return false;
    }
    rt::VehicleDef def;
    if (!rt::loadVehicleDef(vehicleDefPath, def, error)) {
        return false;
    }
    aiParams_ = def.params;
    playerParams_ = def.params;
    vehicleName_ = def.name;
    playerClass_ = def.vehicleClass;
    rig_ = def.rig;
    rigReset(rig_);
    rigCmds_ = world::RigCommands{};
    liveries_ = def.liveries;
    if (liveries_.empty()) {
        rt::Livery def0;
        def0.name = def.style.paintName;
        for (int i = 0; i < 3; ++i) def0.rgb[i] = def.style.paintRgb[i];
        liveries_.push_back(def0);
    }
    livery_ = 0;
    for (int i = 0; i < 3; ++i) {
        body_.style.paintRgb[i] = liveries_[0].rgb[i];
        accent_[i] = liveries_[0].accent[i];
    }
    body_.style.paintName = liveries_[0].name;
    liveryPattern_ = liveries_[0].pattern;
    activeCabinFlavour_ = liveries_[0].cabinFlavour;
    plate_ = liveries_[0].plate;
    company_ = liveries_[0].company;
    agents_.clear();
    agents_.resize(static_cast<std::size_t>(agentCount));
    for (std::size_t i = 0; i < agents_.size(); ++i) {
        BridgeAgent& a = agents_[i];
        a.st = sim::makeVehicleState(aiParams_);
        const int lane = kSpawnLanes[i % 8] % static_cast<int>(net_.laneCount());
        const double s = std::min(40.0 + 300.0 * static_cast<double>(i / 8),
                                  std::max(0.0, net_.lane(lane).length - 10.0));
        const world::Lane& ln = net_.lane(lane);
        const world::LaneSample sm = net_.sampleLane(lane, s);
        // Spawn in the outer travel lane, optionally one lane inward on wide roads.
        const double latInit = world::travelLaneOffset(
            ln, net_.trafficSide, withPlayer && (i % 2 == 1));
        a.st.x = sm.x - std::sin(sm.heading) * latInit;
        a.st.y = sm.y + std::cos(sm.heading) * latInit;
        a.st.yaw = sm.heading;
        a.agent.lane = lane;
        a.agent.s = s;
        a.agent.lateral = latInit;
        a.agent.lateralTarget = latInit;
        a.length = aiParams_.a + aiParams_.b;
    }
    withPlayer_ = withPlayer;
    if (withPlayer_) {
        player_ = sim::makeVehicleState(playerParams_);
        const world::LaneSample sm = net_.sampleLane(net_.spawnLane, net_.spawnS);
        const double playerLat = net_.trafficSide == world::TrafficSide::Left
            ? world::travelLaneOffset(net_.lane(net_.spawnLane), net_.trafficSide) : 0.0;
        player_.x = sm.x - std::sin(sm.heading) * playerLat;
        player_.y = sm.y + std::cos(sm.heading) * playerLat;
        player_.yaw = sm.heading;
        contactPrevInit_ = false; // fresh spawn: no swept motion to test
        cockpit_ = world::CockpitState{}; // parked: handbrake on, doors shut
        playerLane_ = net_.spawnLane;
        surface_ = world::effectiveSurface(net_.lane(playerLane_), weather_.surfaceWetness01);
        body_ = world::BodyState{};       // clean, shut, styled by the def
        body_.style = def.style;
        dash_ = world::computeDashboard(player_, cockpit_, cockpitView_);
        job_.decorateDashboard(dash_, bay_, body_);
        roadSuspension_ = {};
        roadWheelHeight_ = {};
        playerElevation_ = 0.0;
        playerSlopeRad_ = 0.0;
        playerTerrainRollRad_ = 0.0;
        jointContact_ = false;
        const double rw = std::max(0.28, playerParams_.wheelRadius);
        const double swH = 0.44 * rw;
        const double pRatio = std::clamp(tirePressureScale_, 0.40, 1.45);
        const double staticDef =
            std::clamp(0.085 * swH / std::pow(pRatio, 0.85), 0.004, 0.30 * swH);
        for (int w = 0; w < 4; ++w) {
            tireDeflectM_[w] = staticDef;
            tireBulge_[w] = std::clamp(staticDef / swH, 0.0, 1.0);
        }
        engineLoad01_ = 0.12;
        turboSpoolRpm_ = 16000.0;
        exhaustBackpressure_ = 0.0;
        wheelBumpImpulse_ = 0.0;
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
    // An accepted contract survives the vehicle switch (Phase 8).
    if (career_.hasPending()) {
        jobCfg_.cargoMassKg = career_.pendingMassKg();
        jobCfg_.cargoValueEur = career_.pendingValueEur();
        career_.clearPending();
    }
    job_.fuel_start(jobCfg_);
    // Environment (Phase 7.4): trees/forests/rivers — optional section.
    std::string envErr;
    if (!world::loadEnvironment(worldJsonPath, net_, env_, envErr)) {
        error = envErr;
        return false;
    }
    // Terrain heightfield (master plan 1.4): optional section; mountains and
    // hills; a graded copy is shared with kinematic contact and rendering.
    std::string terrErr;
    if (!world::loadTerrain(worldJsonPath, terrain_, terrErr)) {
        error = terrErr;
        return false;
    }
    world::gradeTerrain(net_, env_, terrain_);
    // Pedestrians + terminals (Phase 9 prep): optional world section.
    std::string termErr;
    if (!world::loadTerminals(worldJsonPath, terminals_, termErr)) {
        error = termErr;
        return false;
    }
    world::generatePedestrians(net_, terminals_, world::PedConfig{},
                               peds_);
    treeHits_ = 0;
    buildingHits_ = 0;
    vehicleHits_ = 0;
    vehicleHitCooldown_ = 0.0;
    waterContact_ = false;
    // The job wallet restarted — rebase the career mirror (career itself
    // persists across vehicle switches).
    prevJobMoney_ = 0.0;
    prevJobComplete_ = false;
    smTh_ = smBr_ = smSt_ = 0.0;
    rawTh_ = rawBr_ = rawSt_ = 0.0;
    gearMode_ = 1;
    manualGear_ = 1;
    playerInputs_ = sim::VehicleInputs{};
    potholeHits_ = 0;
    potholeContact_ = false;
    potholeJolt_ = 0.0;
    lastImpactVn_ = 0.0;
    mudEntries_ = 0;
    fordCrossings_ = 0;
    mudContact_ = false;
    prevMudEntries_ = false;
    prevFordCrossings_ = 0;
    waterEntries_ = 0;
    railEvents_ = 0;
    railContact_ = false;
    playerRiverFlow_ = 0.0;
    playerRiverDepth_ = 0.0;
    ambience_ = world::AmbienceState{};
    t_ = 0.0;
    todCfg_ = nextDaylight;
    sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
    weather_.darkness01 = sky_.darkness;
    sourceMapActive_ = false;
    autopilotEnabled_ = false;
    autopilotLane_ = -1;
    autopilotNextLane_ = -1;
    return true;
}

bool SimLoopBridge::loadVehicleBench(const std::string& vehicleDefPath,
                                     std::string& error) {
    rt::VehicleDef def;
    if (!rt::loadVehicleDef(vehicleDefPath, def, error)) {
        return false;
    }
    net_ = world::RoadNetwork{};
    net_.trafficSide = world::TrafficSide::Left;
    net_.spawnLane = -1;
    net_.spawnS = 0.0;
    agents_.clear();
    env_ = {};
    terrain_ = {};
    terminals_.clear();
    peds_.clear();

    aiParams_ = def.params;
    playerParams_ = def.params;
    vehicleName_ = def.name;
    playerClass_ = def.vehicleClass;
    rig_ = def.rig;
    rigReset(rig_);
    rigCmds_ = world::RigCommands{};
    liveries_ = def.liveries;
    if (liveries_.empty()) {
        rt::Livery def0;
        def0.name = def.style.paintName;
        for (int i = 0; i < 3; ++i) def0.rgb[i] = def.style.paintRgb[i];
        liveries_.push_back(def0);
    }
    livery_ = 0;
    withPlayer_ = true;
    player_ = sim::makeVehicleState(playerParams_);
    player_.x = 0.0;
    player_.y = 0.0;
    player_.yaw = 0.0;
    contactPrevInit_ = false;
    cockpit_ = world::CockpitState{};
    playerLane_ = -1;
    surface_ = world::applySnow(
        world::surfaceFromType(world::SurfaceType::Asphalt,
                               weather_.surfaceWetness01),
        weather_.snowAccum01);
    surface_.wetSheen = weather_.surfaceWetness01;
    body_ = world::BodyState{};
    body_.style = def.style;
    for (int i = 0; i < 3; ++i) {
        body_.style.paintRgb[i] = liveries_[0].rgb[i];
        accent_[i] = liveries_[0].accent[i];
    }
    body_.style.paintName = liveries_[0].name;
    liveryPattern_ = liveries_[0].pattern;
    activeCabinFlavour_ = liveries_[0].cabinFlavour;
    plate_ = liveries_[0].plate;
    company_ = liveries_[0].company;

    job_ = world::JobSystem{};
    jobCfg_ = world::JobConfig{};
    if (career_.hasPending()) {
        jobCfg_.cargoMassKg = career_.pendingMassKg();
        jobCfg_.cargoValueEur = career_.pendingValueEur();
        career_.clearPending();
    }
    job_.fuel_start(jobCfg_);
    dash_ = world::computeDashboard(player_, cockpit_, cockpitView_);
    job_.decorateDashboard(dash_, bay_, body_);
    roadSuspension_ = {};
    roadWheelHeight_ = {};
    playerElevation_ = 0.0;
    playerSlopeRad_ = 0.0;
    playerTerrainRollRad_ = 0.0;
    jointContact_ = false;
    const double rw = std::max(0.28, playerParams_.wheelRadius);
    const double swH = 0.44 * rw;
    const double pRatio = std::clamp(tirePressureScale_, 0.40, 1.45);
    const double staticDef =
        std::clamp(0.085 * swH / std::pow(pRatio, 0.85), 0.004, 0.30 * swH);
    for (int w = 0; w < 4; ++w) {
        tireDeflectM_[w] = staticDef;
        tireBulge_[w] = std::clamp(staticDef / swH, 0.0, 1.0);
    }
    engineLoad01_ = 0.12;
    turboSpoolRpm_ = 16000.0;
    exhaustBackpressure_ = 0.0;
    wheelBumpImpulse_ = 0.0;

    treeHits_ = 0;
    buildingHits_ = 0;
    vehicleHits_ = 0;
    vehicleHitCooldown_ = 0.0;
    waterContact_ = false;
    prevJobMoney_ = 0.0;
    prevJobComplete_ = false;
    smTh_ = smBr_ = smSt_ = 0.0;
    rawTh_ = rawBr_ = rawSt_ = 0.0;
    gearMode_ = 1;
    manualGear_ = 1;
    playerInputs_ = sim::VehicleInputs{};
    potholeHits_ = 0;
    potholeContact_ = false;
    potholeJolt_ = 0.0;
    lastImpactVn_ = 0.0;
    mudEntries_ = 0;
    fordCrossings_ = 0;
    mudContact_ = false;
    prevMudEntries_ = false;
    prevFordCrossings_ = 0;
    waterEntries_ = 0;
    railEvents_ = 0;
    railContact_ = false;
    playerRiverFlow_ = 0.0;
    playerRiverDepth_ = 0.0;
    ambience_ = world::AmbienceState{};
    t_ = 0.0;
    todCfg_ = world::DaylightConfig{};
    sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
    weather_.darkness01 = sky_.darkness;
    sourceMapActive_ = false;
    autopilotEnabled_ = false;
    autopilotLane_ = -1;
    autopilotNextLane_ = -1;
    return true;
}

bool SimLoopBridge::loadSourceMap(const std::string& packDir,
                                  const std::string& vehicleDefPath,
                                  bool enableCentralStation,
                                  int agentCount,
                                  std::string& error) {
    if (agentCount < 0 || agentCount > 32) {
        error = "agentCount out of range (0..32)";
        return false;
    }
    rt::VehicleDef def;
    if (!rt::loadVehicleDef(vehicleDefPath, def, error)) {
        return false;
    }
    if (!sourceStreamer_.open(packDir, enableCentralStation, error)) {
        return false;
    }

    const double initX = sourceStreamer_.hasCentralStation()
        ? sourceStreamer_.stationSpec().spawnX
        : 0.0;
    const double initY = sourceStreamer_.hasCentralStation()
        ? sourceStreamer_.stationSpec().spawnY
        : 0.0;

    world::RoadNetwork nextNet;
    world::EnvironmentWorld nextEnv;
    if (!sourceStreamer_.buildWindow(initX, initY, 1, nextNet, nextEnv, error)) {
        return false;
    }
    net_ = std::move(nextNet);
    env_ = std::move(nextEnv);
    terrain_ = {};
    sourceStreamer_.buildWindowTerminals(net_, terminals_);
    world::generatePedestrians(net_, terminals_, world::PedConfig{}, peds_);
    job_ = world::JobSystem{};
    jobCfg_ = world::JobConfig{};
    job_.fuel_start(jobCfg_);

    aiParams_ = def.params;
    playerParams_ = def.params;
    vehicleName_ = def.name;
    playerClass_ = def.vehicleClass;
    rig_ = def.rig;
    rigReset(rig_);
    rigCmds_ = world::RigCommands{};
    liveries_ = def.liveries;
    if (liveries_.empty()) {
        rt::Livery def0;
        def0.name = def.style.paintName;
        for (int i = 0; i < 3; ++i) def0.rgb[i] = def.style.paintRgb[i];
        liveries_.push_back(def0);
    }
    livery_ = 0;
    for (int i = 0; i < 3; ++i) {
        body_.style.paintRgb[i] = liveries_[0].rgb[i];
        accent_[i] = liveries_[0].accent[i];
    }
    body_.style.paintName = liveries_[0].name;
    liveryPattern_ = liveries_[0].pattern;
    activeCabinFlavour_ = liveries_[0].cabinFlavour;
    plate_ = liveries_[0].plate;
    company_ = liveries_[0].company;

    agents_.clear();
    agents_.resize(static_cast<std::size_t>(agentCount));
    for (std::size_t i = 0; i < agents_.size(); ++i) {
        BridgeAgent& a = agents_[i];
        a.st = sim::makeVehicleState(aiParams_);
        const int lane =
            static_cast<int>((i * 37 + 11) % net_.laneCount());
        const world::Lane& ln = net_.lane(lane);
        const double s = std::min(15.0, std::max(0.0, 0.35 * ln.length));
        const world::LaneSample sm = net_.sampleLane(lane, s);
        const double latInit =
            world::travelLaneOffset(ln, net_.trafficSide, false);
        a.st.x = sm.x - std::sin(sm.heading) * latInit;
        a.st.y = sm.y + std::cos(sm.heading) * latInit;
        a.st.yaw = sm.heading;
        a.agent.lane = lane;
        a.agent.s = s;
        a.agent.lateral = latInit;
        a.agent.lateralTarget = latInit;
        a.length = aiParams_.a + aiParams_.b;
    }

    withPlayer_ = true;
    player_ = sim::makeVehicleState(playerParams_);
    const world::LaneSample sm = net_.sampleLane(net_.spawnLane, net_.spawnS);
    const double playerLat =
        net_.trafficSide == world::TrafficSide::Left
            ? world::travelLaneOffset(net_.lane(net_.spawnLane), net_.trafficSide)
            : 0.0;
    player_.x = sm.x - std::sin(sm.heading) * playerLat;
    player_.y = sm.y + std::cos(sm.heading) * playerLat;
    player_.yaw = sm.heading;
    contactPrevInit_ = false;
    cockpit_ = world::CockpitState{}; // parked in Bay B01: handbrake engaged
    playerLane_ = net_.spawnLane;
    surface_ = world::effectiveSurface(net_.lane(playerLane_),
                                       weather_.surfaceWetness01);
    body_ = world::BodyState{};
    body_.style = def.style;
    dash_ = world::computeDashboard(player_, cockpit_, cockpitView_);
    job_.decorateDashboard(dash_, bay_, body_);
    roadSuspension_ = {};
    roadWheelHeight_ = {};
    playerElevation_ = 0.0;
    playerSlopeRad_ = 0.0;
    playerTerrainRollRad_ = 0.0;
    jointContact_ = false;

    const double rw = std::max(0.28, playerParams_.wheelRadius);
    const double swH = 0.44 * rw;
    const double pRatio = std::clamp(tirePressureScale_, 0.40, 1.45);
    const double staticDef =
        std::clamp(0.085 * swH / std::pow(pRatio, 0.85), 0.004, 0.30 * swH);
    for (int w = 0; w < 4; ++w) {
        tireDeflectM_[w] = staticDef;
        tireBulge_[w] = std::clamp(staticDef / swH, 0.0, 1.0);
    }

    engineLoad01_ = 0.12;
    turboSpoolRpm_ = 16000.0;
    exhaustBackpressure_ = 0.0;
    wheelBumpImpulse_ = 0.0;
    treeHits_ = 0;
    buildingHits_ = 0;
    vehicleHits_ = 0;
    vehicleHitCooldown_ = 0.0;
    waterContact_ = false;
    prevJobMoney_ = 0.0;
    prevJobComplete_ = false;
    smTh_ = smBr_ = smSt_ = 0.0;
    rawTh_ = rawBr_ = rawSt_ = 0.0;
    gearMode_ = 0; // Neutral while parked at Bay B01
    manualGear_ = 1;
    playerInputs_ = sim::VehicleInputs{};
    potholeHits_ = 0;
    potholeContact_ = false;
    potholeJolt_ = 0.0;
    lastImpactVn_ = 0.0;
    mudEntries_ = 0;
    fordCrossings_ = 0;
    mudContact_ = false;
    prevMudEntries_ = 0;
    prevFordCrossings_ = 0;
    waterEntries_ = 0;
    railEvents_ = 0;
    railContact_ = false;
    playerRiverFlow_ = 0.0;
    playerRiverDepth_ = 0.0;
    ambience_ = world::AmbienceState{};
    t_ = 0.0;

    // Equatorial Nairobi NOAA solar config (EAT UTC+3)
    todCfg_ = world::DaylightConfig{};
    todCfg_.solar.enabled = true;
    todCfg_.solar.latitudeDeg = sourceStreamer_.originLatLon()[0];
    todCfg_.solar.longitudeDeg = sourceStreamer_.originLatLon()[1];
    todCfg_.solar.utcOffsetHours = 3.0;
    tod_.hours = 9.5;
    sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
    weather_.darkness01 = sky_.darkness;

    sourceMapActive_ = true;
    autopilotEnabled_ = false;
    autopilotLane_ = playerLane_;
    autopilotNextLane_ = -1;
    return true;
}

bool SimLoopBridge::updateSourceMapWindow(std::string& error) {
    if (!sourceMapActive_ || !sourceStreamer_.isOpen()) return true;
    if (!sourceStreamer_.needsWindowUpdate(player_.x, player_.y)) return true;

    world::RoadNetwork nextNet;
    world::EnvironmentWorld nextEnv;
    if (!sourceStreamer_.buildWindow(player_.x, player_.y, 1, nextNet, nextEnv,
                                     error)) {
        return false;
    }
    net_ = std::move(nextNet);
    env_ = std::move(nextEnv);

    // Re-bind playerLane_ seamlessly onto the newly streamed window
    double bestScore = 1e30;
    int bestLane = 0;
    for (int l = 0; l < static_cast<int>(net_.laneCount()); ++l) {
        const auto& ln = net_.lane(l);
        if (!ln.px.empty() &&
            (std::fabs(player_.x - ln.px[0]) - ln.length > bestScore ||
             std::fabs(player_.y - ln.py[0]) - ln.length > bestScore)) {
            continue;
        }
        const auto pr = net_.projectToLane(l, player_.x, player_.y);
        const double alignPenalty =
            (1.0 - std::cos(pr.heading - player_.yaw)) * 8.0;
        const bool candElevated =
            world::flyoverElevationAt(env_, l, pr.s) > 0.6;
        const double elevPenalty =
            (playerElevation_ > 0.6) ? (candElevated ? 0.0 : 80.0)
                                     : (candElevated ? 80.0 : 0.0);
        const double score = pr.distance + alignPenalty + elevPenalty;
        if (score < bestScore) {
            bestScore = score;
            bestLane = l;
        }
    }
    playerLane_ = bestLane;
    autopilotLane_ = bestLane;
    autopilotNextLane_ = -1;
    sourceStreamer_.buildWindowTerminals(net_, terminals_);
    world::generatePedestrians(net_, terminals_, world::PedConfig{}, peds_);
    return true;
}

bool SimLoopBridge::relocateToWorldPoint(double targetX, double targetY,
                                         double fallbackYaw, bool snapToRoad,
                                         std::string& error,
                                         bool preferElevated) {
    if (!withPlayer_) {
        error = "relocateToWorldPoint requires an initialized player vehicle";
        return false;
    }
    if (!std::isfinite(targetX) || !std::isfinite(targetY) ||
        !std::isfinite(fallbackYaw)) {
        error = "relocateToWorldPoint received non-finite coordinates";
        return false;
    }

    if (sourceMapActive_ && sourceStreamer_.isOpen()) {
        const int gx = static_cast<int>(
            std::floor(targetX / sourceStreamer_.cellSizeM()));
        const int gy = static_cast<int>(
            std::floor(targetY / sourceStreamer_.cellSizeM()));
        if (!sourceStreamer_.hasActiveWindow() ||
            gx != sourceStreamer_.currentCellX() ||
            gy != sourceStreamer_.currentCellY() ||
            sourceStreamer_.needsWindowUpdate(targetX, targetY)) {
            world::RoadNetwork nextNet;
            world::EnvironmentWorld nextEnv;
            if (!sourceStreamer_.buildWindow(targetX, targetY, 1, nextNet,
                                             nextEnv, error)) {
                return false;
            }
            net_ = std::move(nextNet);
            env_ = std::move(nextEnv);
            sourceStreamer_.buildWindowTerminals(net_, terminals_);
            world::generatePedestrians(net_, terminals_, world::PedConfig{},
                                       peds_);
        }
    }

    int bestLane = -1;
    double bestS = 0.0;
    if (net_.laneCount() > 0) {
        double bestDist = 1e30;
        for (int l = 0; l < static_cast<int>(net_.laneCount()); ++l) {
            const auto& ln = net_.lane(l);
            if (ln.px.empty()) continue;
            if (snapToRoad && ln.length < 10.0) continue;
            if (std::fabs(targetX - ln.px[0]) - ln.length > bestDist ||
                std::fabs(targetY - ln.py[0]) - ln.length > bestDist) {
                continue;
            }
            const auto pr = net_.projectToLane(l, targetX, targetY);
            const bool isElev =
                world::flyoverElevationAt(env_, l, pr.s) > 0.6;
            const double effDist =
                pr.distance +
                (preferElevated ? (isElev ? 0.0 : 250.0)
                                : (isElev ? 120.0 : 0.0));
            if (effDist < bestDist) {
                bestDist = effDist;
                bestLane = l;
                bestS = pr.s;
            }
        }
        if (bestLane < 0) bestLane = 0;
    }

    player_ = sim::makeVehicleState(playerParams_);
    if (snapToRoad && bestLane >= 0) {
        const auto& ln = net_.lane(bestLane);
        const double s = std::clamp(bestS, 4.0, std::max(4.0, ln.length - 8.0));
        const auto sm = net_.sampleLane(bestLane, s);
        const double lat =
            net_.trafficSide == world::TrafficSide::Left
                ? world::travelLaneOffset(ln, net_.trafficSide)
                : 0.0;
        player_.x = sm.x - std::sin(sm.heading) * lat;
        player_.y = sm.y + std::cos(sm.heading) * lat;
        player_.yaw = sm.heading;
        playerLane_ = bestLane;
        playerElevation_ =
            world::roadElevationAt(env_, net_, bestLane, s, &playerSlopeRad_);
    } else {
        player_.x = targetX;
        player_.y = targetY;
        player_.yaw = fallbackYaw;
        playerLane_ = std::max(0, bestLane);
        playerElevation_ = 0.0;
        playerSlopeRad_ = 0.0;
    }

    playerTerrainRollRad_ = 0.0;
    contactPrevInit_ = false;
    cockpit_.handbrake = true;
    cockpit_.doorLeft = 0.0;
    cockpit_.doorRight = 0.0;
    cockpitCmds_ = {};
    gearMode_ = 0; // Neutral + Park at new corridor stop
    smTh_ = smBr_ = smSt_ = 0.0;
    rawTh_ = rawBr_ = rawSt_ = 0.0;
    playerInputs_ = sim::VehicleInputs{};
    autopilotEnabled_ = false;
    autopilotLane_ = playerLane_;
    autopilotNextLane_ = -1;
    if (playerLane_ >= 0 && playerLane_ < static_cast<int>(net_.laneCount())) {
        surface_ = world::effectiveSurface(net_.lane(playerLane_),
                                           weather_.surfaceWetness01);
    }
    dash_ = world::computeDashboard(player_, cockpit_, cockpitView_);
    job_.decorateDashboard(dash_, bay_, body_);
    return true;
}

void SimLoopBridge::departStation() {
    cockpitCmds_.doorLeftTarget = 0.0;
    cockpitCmds_.doorRightTarget = 0.0;
    if (cockpit_.handbrake) cockpitCmds_.toggleHandbrake = true;
    gearMode_ = 1; // Auto Drive (D)
    rawBr_ = 0.0;
}

void SimLoopBridge::setAutopilotEnabled(bool enabled) {
    autopilotEnabled_ = enabled;
    if (enabled) {
        departStation();
        autopilotLane_ = playerLane_;
        autopilotNextLane_ = -1;
    } else {
        rawTh_ = 0.0;
        rawBr_ = 0.0;
        rawSt_ = 0.0;
    }
}

void SimLoopBridge::stepNativeAutopilot(double /*frameDt*/) {
    if (!withPlayer_ || net_.laneCount() == 0) return;

    // Keep coach ready to roll when autopilot is engaged
    cockpitCmds_.doorLeftTarget = 0.0;
    cockpitCmds_.doorRightTarget = 0.0;
    if (cockpit_.handbrake) cockpitCmds_.toggleHandbrake = true;
    if (gearMode_ <= 0) gearMode_ = 1;

    auto wrapAngle = [](double a) {
        while (a > 3.14159265358979323846) a -= 6.28318530717958647692;
        while (a < -3.14159265358979323846) a += 6.28318530717958647692;
        return a;
    };

    if (autopilotLane_ < 0 ||
        autopilotLane_ >= static_cast<int>(net_.laneCount())) {
        autopilotLane_ = playerLane_;
    }
    if (autopilotLane_ < 0 ||
        autopilotLane_ >= static_cast<int>(net_.laneCount())) {
        return;
    }

    world::LaneProjection proj =
        net_.projectToLane(autopilotLane_, player_.x, player_.y);
    if (proj.distance > 18.0) {
        // Re-lock onto nearest forward-aligned lane
        double bestScore = 1e30;
        int bestL = autopilotLane_;
        for (int l = 0; l < static_cast<int>(net_.laneCount()); ++l) {
            const auto& cand = net_.lane(l);
            if (!cand.px.empty() &&
                (std::fabs(player_.x - cand.px[0]) - cand.length > 35.0 ||
                 std::fabs(player_.y - cand.py[0]) - cand.length > 35.0)) {
                continue;
            }
            const auto cpr = net_.projectToLane(l, player_.x, player_.y);
            const double score =
                cpr.distance + (1.0 - std::cos(cpr.heading - player_.yaw)) * 7.0;
            if (score < bestScore) {
                bestScore = score;
                bestL = l;
            }
        }
        autopilotLane_ = bestL;
        autopilotNextLane_ = -1;
        proj = net_.projectToLane(autopilotLane_, player_.x, player_.y);
    }

    auto chooseOutgoing = [&](int fromLane) -> int {
        const auto& cur = net_.lane(fromLane);
        if (cur.next.empty()) return -1;
        const auto endSm = net_.sampleLane(fromLane, cur.length);
        int bestCand = cur.next.front();
        double bestUtility = -1e9;
        for (std::size_t idx = 0; idx < cur.next.size(); ++idx) {
            const int cid = cur.next[idx];
            if (cid < 0 || cid >= static_cast<int>(net_.laneCount())) continue;
            const auto& cand = net_.lane(cid);
            const auto startSm = net_.sampleLane(cid, 0.0);
            const double turnCos =
                std::cos(wrapAngle(startSm.heading - endSm.heading));
            // Strongly avoid dead-end stubs; prefer main wide roads & smooth turns
            const double connectivityBonus = cand.next.empty() ? -3.0 : 1.0;
            const double widthBonus = std::min(1.2, cand.width * 0.08);
            const double variety =
                (((fromLane * 13 + static_cast<int>(idx) * 7 +
                   static_cast<int>(t_ / 18.0)) %
                  5) == 0)
                    ? 0.22
                    : 0.0;
            const double util =
                turnCos * 1.4 + connectivityBonus + widthBonus + variety;
            if (util > bestUtility) {
                bestUtility = util;
                bestCand = cid;
            }
        }
        return bestCand;
    };

    const world::Lane* curLane = &net_.lane(autopilotLane_);
    if (autopilotNextLane_ < 0 ||
        autopilotNextLane_ >= static_cast<int>(net_.laneCount())) {
        autopilotNextLane_ = chooseOutgoing(autopilotLane_);
    }
    if (!curLane->closed && curLane->length - proj.s < 6.5 &&
        autopilotNextLane_ >= 0) {
        autopilotLane_ = autopilotNextLane_;
        curLane = &net_.lane(autopilotLane_);
        autopilotNextLane_ = chooseOutgoing(autopilotLane_);
        proj = net_.projectToLane(autopilotLane_, player_.x, player_.y);
    }

    const double u = std::max(0.0, player_.u);
    const double lookAhead = std::clamp(8.5 + 0.85 * u, 8.5, 28.0);
    double targetS = proj.s + lookAhead;
    int sampleLaneId = autopilotLane_;
    if (!curLane->closed && targetS > curLane->length &&
        autopilotNextLane_ >= 0) {
        targetS -= curLane->length;
        sampleLaneId = autopilotNextLane_;
    }

    const world::Lane& tgtLane = net_.lane(sampleLaneId);
    const world::LaneSample sm = net_.sampleLane(sampleLaneId, targetS);
    const double latOff =
        net_.trafficSide == world::TrafficSide::Left
            ? world::travelLaneOffset(tgtLane, net_.trafficSide)
            : 0.0;
    const double aimX = sm.x - std::sin(sm.heading) * latOff;
    const double aimY = sm.y + std::cos(sm.heading) * latOff;
    const double aimHeading = std::atan2(aimY - player_.y, aimX - player_.x);
    const double headingErr = wrapAngle(aimHeading - player_.yaw);

    rawSt_ = std::clamp(1.45 * headingErr, -1.0, 1.0);

    // Corner-aware urban coach speed target
    double targetSpeed = std::min(curLane->speedLimit, 15.0);
    const double absErr = std::fabs(headingErr);
    if (absErr > 0.45) {
        targetSpeed = std::min(targetSpeed, 5.2);
    } else if (absErr > 0.22) {
        targetSpeed = std::min(targetSpeed, 8.5);
    }
    if (autopilotNextLane_ >= 0 && curLane->length - proj.s < 22.0) {
        const auto endSm = net_.sampleLane(autopilotLane_, curLane->length);
        const auto nextSm = net_.sampleLane(autopilotNextLane_, 0.0);
        if (std::fabs(wrapAngle(nextSm.heading - endSm.heading)) > 0.42) {
            targetSpeed = std::min(targetSpeed, 6.2);
        }
    }

    const double speedErr = targetSpeed - player_.u;
    if (speedErr > 0.25) {
        rawTh_ = std::clamp(0.28 + 0.16 * speedErr, 0.0, 0.82);
        rawBr_ = 0.0;
    } else if (speedErr < -0.8) {
        rawTh_ = 0.0;
        rawBr_ = std::clamp(-0.22 * speedErr, 0.0, 0.75);
    } else {
        rawTh_ = 0.10;
        rawBr_ = 0.0;
    }
}

void SimLoopBridge::stepFrame(double frameDt) {
    if (sourceMapActive_ && withPlayer_ &&
        sourceStreamer_.needsWindowUpdate(player_.x, player_.y)) {
        std::string streamErr;
        updateSourceMapWindow(streamErr);
    }
    if (autopilotEnabled_ && withPlayer_ && net_.laneCount() > 0) {
        stepNativeAutopilot(frameDt);
    }
    // Per-frame: advance the clock + compute the sky (drives darkness for
    // auto headlights, AI night speed, visibility; shell lighting rig).
    // The clock runs first so snow melt can use the daylight warmth.
    world::stepTimeOfDay(tod_, todCfg_, frameDt);
    if (weather_.regionalActive) {
        conditions_ = world::regionalConditions(climateCfg_, tod_.days, tod_.hours);
        if (!weather_.rainManual) weather_.rain01 = conditions_.rain01;
        if (!weather_.fogManual) weather_.fog01 = conditions_.fog01;
        if (!weather_.snowManual) weather_.snow01 = conditions_.snow01;
        if (!weather_.windManual) weather_.wind01 = conditions_.wind01;
    }
    sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
    weather_.darkness01 = sky_.darkness;
    world::stepWeatherExposure(weather_, frameDt, weather_.regionalActive
        ? std::clamp(conditions_.temperatureC / 25.0, 0.0, 1.0) : sky_.ambientEnergy);
    // River flood dynamics: rain raises water levels, dry weather drains them.
    world::stepRiverFlood(env_, weather_.rain01, frameDt);
    // Tree wind-sway: refresh per-tree sway phase/amplitude from the wind.
    world::stepTreeSway(env_, weather_.wind01, frameDt);
    // Per-frame: nearest lane under the player + the surface blended with
    // the current weather (cheap enough at 60 Hz; applied at 1 kHz below).
    if (withPlayer_ && net_.laneCount() > 0) {
        double bestD = 1e30;
        int bestLane = playerLane_;
        bool lockedOnElevated = false;
        if (playerLane_ >= 0 &&
            playerLane_ < static_cast<int>(net_.laneCount())) {
            const world::LaneProjection curPr =
                net_.projectToLane(playerLane_, player_.x, player_.y);
            if (playerElevation_ > 0.6 &&
                curPr.distance <= 0.5 * net_.lane(playerLane_).width + 2.2) {
                bestLane = playerLane_;
                bestD = curPr.distance;
                lockedOnElevated = true;
            } else if (playerElevation_ > 0.6 ||
                       world::flyoverElevationAt(env_, playerLane_, curPr.s) <=
                           1.2) {
                bestLane = playerLane_;
                bestD = curPr.distance;
            }
        }
        if (!lockedOnElevated) {
            for (int l = 0; l < static_cast<int>(net_.laneCount()); ++l) {
                const auto& cand = net_.lane(l);
                if (!cand.px.empty() &&
                    (std::fabs(player_.x - cand.px[0]) - cand.length > bestD ||
                     std::fabs(player_.y - cand.py[0]) - cand.length > bestD)) {
                    continue;
                }
                const world::LaneProjection pr =
                    net_.projectToLane(l, player_.x, player_.y);
                double effD = pr.distance;
                if (playerElevation_ <= 0.6 &&
                    world::flyoverElevationAt(env_, l, pr.s) > 1.2) {
                    effD += 60.0; // stay on ground underpass, don't snap to deck
                }
                if (effD < bestD) {
                    bestD = effD;
                    bestLane = l;
                }
            }
        }
        playerLane_ = bestLane;
        const world::Lane& lane = net_.lane(playerLane_);
        if (bestD > 0.5 * lane.width + 0.5) {
            // Off the road: grass ground (measured field Crr).
            const auto* patch = world::terrainPatchAt(env_, player_.x, player_.y);
            surface_ = world::surfaceFromType(patch ? patch->surface : world::SurfaceType::Grass,
                                              weather_.surfaceWetness01);
        } else {
            surface_ = world::effectiveSurface(lane, weather_.surfaceWetness01);
        }
        // Weather material factors for the shell's texture blending: snow
        // cover (grip + sinkage + white tint) and wet sheen.
        surface_ = world::applySnow(surface_, weather_.snowAccum01);
        surface_.wetSheen = weather_.surfaceWetness01;
    } else if (withPlayer_) {
        playerLane_ = -1;
        surface_ = world::applySnow(
            world::surfaceFromType(world::SurfaceType::Asphalt,
                                   weather_.surfaceWetness01),
            weather_.snowAccum01);
        surface_.wetSheen = weather_.surfaceWetness01;
    }
    // Pedestrians walk at frame rate (cheap, cosmetic gait).
    world::stepPedestrians(peds_, terminals_, net_, t_ + frameDt,
                           frameDt);
    potholeJolt_ *= std::exp(-6.0 * frameDt); // suspension jolt decays
    core::FixedStepClock clock(1000.0);
    for (double f = 0.0; f < frameDt; f += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            std::vector<world::TrafficAgentView> views;
            views.reserve(agents_.size() + 1);
            world::LaneProjection playerViewProj{};
            bool playerOnRoad = false;
            if (withPlayer_ && net_.laneCount() > 0) {
                playerViewProj = net_.projectToLane(playerLane_, player_.x,
                                                    player_.y);
                playerOnRoad =
                    std::fabs(playerViewProj.lateral) <=
                    0.5 * net_.lane(playerLane_).width + 1.2;
            }
            for (const BridgeAgent& a : agents_) {
                views.push_back({a.agent.lane, a.agent.s, a.st.u, a.length});
            }
            // AI traffic.
            for (std::size_t i = 0; i < agents_.size(); ++i) {
                BridgeAgent& a = agents_[i];
                const world::Lane& aLane = net_.lane(a.agent.lane);
                double laneTgt = world::travelLaneOffset(
                    aLane, net_.trafficSide, withPlayer_ && (i % 2 == 1));
                // Multi-lane cooperative overtake around a stopped/slow player
                // bus in the outer lane; on 2-lane roads, car-follow behind.
                std::vector<world::TrafficAgentView> localViews = views;
                if (playerOnRoad && a.agent.lane == playerLane_) {
                    const double ds = playerViewProj.s - a.agent.s;
                    const bool sameSubLane =
                        std::fabs(playerViewProj.lateral - a.agent.lateral) <
                        2.6;
                    if (aLane.lanes >= 4 && ds > 4.0 && ds < 48.0 &&
                        std::fabs(player_.u) < 4.0 &&
                        std::fabs(playerViewProj.lateral - laneTgt) < 2.4) {
                        laneTgt = world::travelLaneOffset(aLane, net_.trafficSide, true);
                    } else if (sameSubLane) {
                        localViews.push_back(
                            {playerLane_, playerViewProj.s,
                             std::max(0.0, player_.u),
                             std::max(5.0, rig_.length)});
                    }
                }
                const double maxStep = 1.25 * dt;
                a.agent.lateralTarget +=
                    std::clamp(laneTgt - a.agent.lateralTarget, -maxStep,
                               maxStep);
                world::stepTrafficAgent(net_, weather_, tune_, localViews,
                                        static_cast<int>(i), aiParams_, a.st,
                                        a.agent, t_, dt);
                a.distance += (a.st.u > 0.0 ? a.st.u : 0.0) * dt;
            }
            // Solid AI-vs-AI separation so traffic never overlaps at merges.
            for (std::size_t i = 0; i < agents_.size(); ++i) {
                for (std::size_t j = i + 1; j < agents_.size(); ++j) {
                    BridgeAgent& ai = agents_[i];
                    BridgeAgent& aj = agents_[j];
                    const double dxC = ai.st.x - aj.st.x;
                    const double dyC = ai.st.y - aj.st.y;
                    if (dxC * dxC + dyC * dyC > 256.0) continue;
                    const double cI = std::cos(ai.st.yaw), sI = std::sin(ai.st.yaw);
                    const double cJ = std::cos(aj.st.yaw), sJ = std::sin(aj.st.yaw);
                    const double spanI = std::max(0.0, ai.length - 2.4);
                    const double spanJ = std::max(0.0, aj.length - 2.4);
                    constexpr double kFrac3[3] = {-0.40, 0.0, 0.40};
                    constexpr double rA = 1.18;
                    for (double fi : kFrac3) {
                        const double xi = ai.st.x + cI * (fi * spanI);
                        const double yi = ai.st.y + sI * (fi * spanI);
                        for (double fj : kFrac3) {
                            const double xj = aj.st.x + cJ * (fj * spanJ);
                            const double yj = aj.st.y + sJ * (fj * spanJ);
                            double nx = xi - xj, ny = yi - yj;
                            const double d2 = nx * nx + ny * ny;
                            const double minD = 2.0 * rA;
                            if (d2 < minD * minD) {
                                const double d = std::max(std::sqrt(d2), 1e-5);
                                nx /= d; ny /= d;
                                const double pen = 0.5 * (minD - d);
                                ai.st.x += nx * pen; ai.st.y += ny * pen;
                                aj.st.x -= nx * pen; aj.st.y -= ny * pen;
                            }
                        }
                    }
                }
            }
            // Player: cockpit -> body -> interlocked inputs -> job/physics.
            if (withPlayer_) {
                // Controls smoothing (Phase 8.1): rate-limited pedals,
                // speed-scaled steering (slower lock at speed), return to
                // center on release. Raw targets persist across substeps.
                // Pedal slew limits are per-vehicle (Phase 9.7 ControlFeel):
                // a crisp Opticruise/TipMatic 2-pedal coach vs a progressive
                // EBS coach — the rates come from the vehicle's controls JSON.
                const sim::ControlFeel& feel = playerParams_.controls;
                const double uAbs = std::fabs(player_.u);
                const double dTh = rawTh_ - smTh_;
                smTh_ += std::clamp(dTh, -feel.throttleRateDown * dt,
                                    feel.throttleRateUp * dt);
                const double dBr = rawBr_ - smBr_;
                smBr_ += std::clamp(dBr, -feel.brakeRateDown * dt,
                                    feel.brakeRateUp * dt);
                const double steerRate =
                    1.6 * (1.0 - 0.62 * std::min(1.0, uAbs / 22.0));
                const double dSt = rawSt_ - smSt_;
                const double easedSt = dSt * (1.0 - std::exp(-10.0 * dt));
                smSt_ += std::clamp(easedSt, -steerRate * dt, steerRate * dt);
                if (std::fabs(rawSt_) < 0.0001 && std::fabs(smSt_) < 0.001)
                    smSt_ = 0.0; // kill the dither around center
                playerInputs_.throttle = smTh_;
                playerInputs_.brake = smBr_;
                playerInputs_.steer = smSt_;
                if (gearMode_ == -1) {
                    playerInputs_.reverse = true;
                } else if (gearMode_ == 0) {
                    playerInputs_.reverse = false;
                    player_.drivetrain.gear = 0;
                } else if (gearMode_ == 2) {
                    playerInputs_.reverse = false;
                    const int maxG = std::max(1, gearCount());
                    manualGear_ = std::clamp(manualGear_, 1, maxG);
                    if (!player_.drivetrain.shifting) {
                        player_.drivetrain.gear = manualGear_;
                        player_.drivetrain.decisionGuard = 1.0;
                    }
                } else {
                    if (player_.drivetrain.gear == 0)
                        player_.drivetrain.gear = 1;
                }
                // ePBC input context: raw driver request (before the brake
                // floor) plus the resolved gear - released inside stepCockpit.
                cockpitMotion_.speedMs = player_.u;
                cockpitMotion_.throttle = playerInputs_.throttle;
                cockpitMotion_.brake = playerInputs_.brake;
                cockpitMotion_.gear = player_.drivetrain.gear;
                cockpitView_ = world::stepCockpit(cockpit_, cockpitCmds_,
                                                  weather_, dt,
                                                  &cockpitMotion_);
                cockpitCmds_.clearToggles(); // targets latch, toggles are edges
                world::stepBody(body_, bodyCmds_, weather_, 0.0, dt);
                bodyCmds_.clearToggles(); // same latch/edge protocol
                // Surface under the truck (friction + rolling resistance).
                player_.muAxle[0] = surface_.mu;
                player_.muAxle[1] = surface_.mu;
                player_.rollResistScale = surface_.rollScale;
                // Contact flags are set at the end of the preceding fixed
                // step. Apply their grip BEFORE the vehicle tire step.
                if (mudContact_) {
                    player_.muAxle[0] = player_.muAxle[1] = world::kMudMu * (1.0 - 0.25 * weather_.surfaceWetness01);
                    player_.rollResistScale = world::kMudRollScale + 2.0 * weather_.surfaceWetness01;
                }
                if (waterContact_ && net_.laneCount() > 0) {
                    const auto wp = net_.projectToLane(playerLane_, player_.x, player_.y);
                    const bool ford = world::fordAt(env_, playerLane_, wp.s) != nullptr;
                    player_.muAxle[0] = player_.muAxle[1] = ford ? world::kFordMu : world::kWaterMu;
                    player_.rollResistScale = ford ? world::kFordRollScale : world::kWaterRollScale;
                }
                // 3D Road Elevation & Grade (Flyovers + River Bridges):
                // Climbing a flyover ramp introduces genuine gravity grade
                // load (m*g*sin(slopeAngle)), boosting engine torque demand,
                // turbocharger boost spool, and rear-axle weight transfer.
                wheelBumpImpulse_ *= std::exp(-12.0 * dt);
                bool nearJoint = false;
                if (net_.laneCount() > 0) {
                    const world::LaneProjection gProj =
                        net_.projectToLane(playerLane_, player_.x, player_.y);
                    const double laneHalfW =
                        0.5 * net_.lane(playerLane_).width + 2.2;
                    if (gProj.distance <= laneHalfW) {
                        double slopeRad = 0.0;
                        const double elev = world::roadElevationAt(env_, net_, playerLane_,
                            gProj.s, &slopeRad, &nearJoint);
                        playerElevation_ = elev;
                        playerSlopeRad_ = slopeRad;
                        playerTerrainRollRad_ = 0.0;
                    } else {
                        // Same triangle field as the shell, including graded verges.
                        playerElevation_ = terrain_.contactHeightAt(player_.x, player_.y);
                        const double dx=std::cos(player_.yaw),dy=std::sin(player_.yaw);
                        playerSlopeRad_ = std::atan2(
                            terrain_.contactHeightAt(player_.x+dx,player_.y+dy)-
                            terrain_.contactHeightAt(player_.x-dx,player_.y-dy),2.0);
                        const double halfTrack=playerParams_.trackWidth/2;
                        playerTerrainRollRad_ = std::atan2(
                            terrain_.contactHeightAt(player_.x-dy*halfTrack,player_.y+dx*halfTrack)-
                            terrain_.contactHeightAt(player_.x+dy*halfTrack,player_.y-dx*halfTrack),
                            playerParams_.trackWidth);
                    }
                }
                // Sample authored humps and radial pothole bowls at each tire location.
                // The planar bridge uses kinematic wheels and a two-axle
                // sprung-mass approximation, not the Jolt 6-DOF chassis.
                roadWheelHeight_.fill(0.0);
                double roadProfileSlope[2] = {0.0, 0.0};
                bool laneHasProfile = false;
                double potholeDepth = 0.0;
                for (const auto& h : env_.speedHumps) if (h.lane == playerLane_) laneHasProfile = true;
                for (const auto& h : env_.potholes) if (h.lane == playerLane_) laneHasProfile = true;
                for (const auto& w : env_.roadWear) if (w.lane == playerLane_) laneHasProfile = true;
                if (net_.laneCount() > 0 && laneHasProfile) {
                    const auto center = net_.projectToLane(playerLane_, player_.x, player_.y);
                    bool nearby = false;
                    for (const auto& h : env_.speedHumps) {
                        if (h.lane == playerLane_ && std::fabs(center.s - h.s) <
                            h.length * 0.5 + std::max(playerParams_.a, playerParams_.b) + 4.0) nearby = true;
                    }
                    for (const auto& h : env_.potholes) {
                        if (h.lane == playerLane_ && std::fabs(center.s - h.s) <
                            h.r + std::max(playerParams_.a, playerParams_.b) + 4.0) nearby = true;
                    }
                    for (const auto& w : env_.roadWear) {
                        const double margin = std::max(playerParams_.a, playerParams_.b) + 4.0;
                        if (w.lane == playerLane_ && center.s >= w.s0-margin && center.s <= w.s1+margin) nearby = true;
                    }
                    if (nearby) {
                        const double co = std::cos(player_.yaw), si = std::sin(player_.yaw);
                        const double laneWidth = net_.lane(playerLane_).width;
                        for (int ax = 0; ax < 2; ++ax) for (int side = 0; side < 2; ++side) {
                            const double along = ax == 0 ? playerParams_.a : -playerParams_.b;
                            const double across = (side == 0 ? 1.0 : -1.0) * playerParams_.trackWidth * 0.5;
                            const auto p = net_.projectToLane(playerLane_, player_.x + along*co - across*si,
                                                              player_.y + along*si + across*co);
                            auto sample = [&](double station) {
                                return world::speedHumpAt(env_, playerLane_, station, p.lateral, laneWidth) +
                                       (std::fabs(p.lateral) <= laneWidth * 0.5 ?
                                        world::potholeHeightAt(env_, playerLane_, station, p.lateral) +
                                        world::roadWearHeightAt(env_, playerLane_, station, p.lateral) : 0.0);
                            };
                            roadWheelHeight_[ax*2 + side] = sample(p.s);
                            if (std::fabs(p.lateral) <= laneWidth * 0.5)
                                potholeDepth = std::max(potholeDepth, -world::potholeHeightAt(
                                    env_, playerLane_, p.s, p.lateral));
                            roadProfileSlope[ax] += 0.5 * (sample(p.s + 0.02) - sample(p.s - 0.02)) / 0.04 *
                                             std::cos(player_.yaw - p.heading);
                        }
                    }
                }
                const std::array<double, 2> roadHeights = {
                    (roadWheelHeight_[0] + roadWheelHeight_[1]) * 0.5,
                    (roadWheelHeight_[2] + roadWheelHeight_[3]) * 0.5};
                sim::stepRoadSuspension(roadSuspension_, playerParams_.mass, playerParams_.a,
                                        playerParams_.b, roadHeights, dt);
                player_.roadLoadDelta[0] = roadSuspension_.loadDelta[0];
                player_.roadLoadDelta[1] = roadSuspension_.loadDelta[1];
                const double wheelbase = playerParams_.a + playerParams_.b;
                const double grade = (roadProfileSlope[0] * playerParams_.b + roadProfileSlope[1] * playerParams_.a) / wheelbase;
                player_.slopeAngle = playerSlopeRad_ + std::atan(grade);
                if (nearJoint && !jointContact_ && std::fabs(player_.u) > 1.5) {
                    const double jImp =
                        std::clamp(std::fabs(player_.u) / 26.0, 0.14, 0.58);
                    potholeJolt_ = std::min(2.2, potholeJolt_ + 0.35 * jImp);
                    wheelBumpImpulse_ =
                        std::min(1.5, wheelBumpImpulse_ + jImp);
                }
                jointContact_ = nearJoint;
                job_.step(net_, weather_, playerParams_, player_, cockpit_,
                          cockpitView_, body_, bay_, playerInputs_, dt);
                // --- Pneumatic tyre contact (Phase 10): per-corner radial
                // deflection from the dynamic vertical wheel load and the
                // inflation pressure: delta ~ Fz / (p * R) (radial stiffness
                // scales with pressure), clamped to the physical squash
                // limit; blowouts collapse the carcass. Sidewall bulge grows
                // with delta / sidewall height. The 3D renderer consumes
                // these for zero-penetration contact (rim stays circular).
                {
                    const double rw =
                        std::max(0.28, playerParams_.wheelRadius);
                    const double swH = 0.44 * rw; // sidewall section height
                    const double dMax = 0.42 * swH;
                    // Lateral (cornering) load transfer: ay > 0 loads LEFT.
                    const double dSide = std::clamp(
                        (player_.ay / 9.81) * (playerParams_.hcg /
                                               playerParams_.trackWidth),
                        -0.35, 0.35);
                    const double leftShare = std::clamp(0.5 + dSide, 0.15, 0.85);
                    // lastFz already includes longitudinal axle load transfer.
                    // Split each axle's load across its two contact patches.
                    const double axleFz[2] = {
                        std::max(200.0, player_.lastFz[0]),
                        std::max(200.0, player_.lastFz[1])};
                    const double jolt =
                        std::min(1.5, potholeJolt_ + wheelBumpImpulse_);
                    for (int ax3 = 0; ax3 < 2; ++ax3) {
                        const double sideL = leftShare;
                        const double sideR = 1.0 - leftShare;
                        const double cornerFz[2] = {axleFz[ax3] * sideL,
                                                    axleFz[ax3] * sideR};
                        const bool blown = player_.thermal[ax3].blown;
                        const double pEff =
                            std::max(80.0,
                                     player_.thermal[ax3].pressureKPa *
                                         std::clamp(tirePressureScale_,
                                                    0.40, 1.45)) *
                            1000.0; // kPa -> Pa
                        for (int sd = 0; sd < 2; ++sd) {
                            const int w = ax3 * 2 + sd;
                            if (blown) {
                                tireDeflectM_[w] = 0.85 * swH;
                                tireBulge_[w] = 1.0;
                            } else {
                                // Radial compression: delta = k * Fz/(p*R),
                                // k calibrated so a 30 kN corner load at
                                // 8.5 bar on a 0.5 m wheel deflects ~ 17 mm.
                                double defl =
                                    0.235 * cornerFz[sd] / (pEff * rw);
                                // Transient jounce burst from potholes,
                                // expansion joints and bump-stop events.
                                defl += 0.010 * jolt;
                                defl = std::clamp(defl, 0.002, dMax);
                                tireDeflectM_[w] = defl;
                                tireBulge_[w] = std::clamp(
                                    defl / swH + 0.035 * jolt, 0.0, 1.0);
                            }
                        }
                    }
                }
                // --- Node-based DSP audio graph parameters (Phase 10):
                // physics-driven modulation, instantaneous from the substep.
                {
                    const double rpm = player_.drivetrain.rpm;
                    const double rpmMax = std::max(
                        500.0, playerParams_.drivetrain.maxRpm);
                    const double thr = playerInputs_.throttle;
                    // Cylinder firing frequency: F = (RPM/60)*(cyl/2) —
                    // tracked exactly, no pitch-shift artifacts.
                    const int cyl = std::max(1, rig_.engineCylinders);
                    playerFiringHz_ =
                        (std::max(0.0, rpm) / 60.0) *
                        (static_cast<double>(cyl) * 0.5);
                    // Use the same gear-ratio-normalized crank load as the
                    // fallback mixer; do not let a low gear saturate the DSP.
                    const double transmittedLoad = world::computeAudioMix(
                        player_, cockpit_, playerParams_).engine.load;
                    const double loadTarget = player_.drivetrain.gear == 0
                        ? 0.20 * thr : transmittedLoad;
                    engineLoad01_ += (1.0 - std::exp(-10.0 * dt)) *
                                     (loadTarget - engineLoad01_);
                    // Turbocharger compressor shaft: spool-up lags throttle
                    // (exhaust energy), decays faster on lift (blow-off).
                    const double spoolTarget =
                        120000.0 *
                        std::clamp(rpm / (0.85 * rpmMax), 0.0, 1.0) *
                        thr * thr;
                    const double spoolRate =
                        (spoolTarget > turboSpoolRpm_) ? 1.8 : 3.2;
                    turboSpoolRpm_ +=
                        spoolRate * dt *
                        (spoolTarget - turboSpoolRpm_);
                    turboSpoolRpm_ =
                        std::clamp(turboSpoolRpm_, 0.0, 120000.0);
                    // Exhaust brake (Jake): closed throttle at speed slams
                    // the exhaust butterfly — backpressure pulses drive the
                    // comb-filter "BRAAAAP" resonance. Sustained while
                    // coasting, released with the throttle.
                    const double jakeTarget =
                        (thr < 0.05 && rpm > 0.55 * rpmMax &&
                         std::fabs(player_.u) > 3.0)
                            ? 1.0
                            : 0.0;
                    exhaustBackpressure_ +=
                        4.0 * dt * (jakeTarget - exhaustBackpressure_);
                }
                // Bridge rails: lateral containment while on a span (planar
                // v1 — graze scrub + inward bounce, event edge-counted).
                // The deck also carries the truck OVER the water (rivers
                // pass under spans) — but only within its lateral extent.
                const world::BridgeSpan* span = nullptr;
                double spanLateral = 0.0;
                if (net_.laneCount() > 0) {
                    const world::LaneProjection proj =
                        net_.projectToLane(playerLane_, player_.x, player_.y);
                    spanLateral = proj.lateral;
                    for (const world::BridgeSpan& b : net_.bridges) {
                        if (b.lane == playerLane_ && proj.s >= b.s0 &&
                            proj.s <= b.s1) {
                            span = &b;
                            break;
                        }
                    }
                    // Roadworks (9.2): rough surface + loose gravel.
                    if (world::siteAt(env_, playerLane_, proj.s) != nullptr) {
                        player_.muAxle[0] *= world::kSiteMuScale;
                        player_.muAxle[1] *= world::kSiteMuScale;
                        player_.rollResistScale += world::kSiteRollBump;
                    }
                    // Regional road wear (master plan 3.1): continuous
                    // degradation over a lane window — grip, rolling, roughness.
                    const world::RoadWear* wr =
                        world::wearAt(env_, playerLane_, proj.s);
                    if (wr != nullptr) {
                        player_.muAxle[0] *=
                            1.0 - world::kWearMuFactor * wr->severity;
                        player_.muAxle[1] *=
                            1.0 - world::kWearMuFactor * wr->severity;
                        player_.rollResistScale +=
                            world::kWearRollBump * wr->severity;
                    }
                    // Tire contact, not a centerline-only trigger. Physical heave,
                    // pitch and load transfer come from the suspension above;
                    // this event supplies sound/camera feedback, not a second kick.
                    if (potholeDepth > 0.001 && std::fabs(player_.u) > 0.2) {
                        if (!potholeContact_) {
                            ++potholeHits_;
                            potholeJolt_ = std::min(
                                2.5, potholeJolt_ + potholeDepth * std::min(8.4, std::fabs(player_.u) * 0.5));
                            audioEvents_.push_back(
                                {"pothole_thud",
                                 std::clamp(0.15 + potholeDepth * std::fabs(player_.u), 0.4,
                                            1.0)});
                            if (audioEvents_.size() > 32) {
                                audioEvents_.erase(
                                    audioEvents_.begin(),
                                    audioEvents_.begin() +
                                        static_cast<std::ptrdiff_t>(
                                            audioEvents_.size() - 32));
                            }
                        }
                        player_.muAxle[0] *= world::kPotholeMuScale;
                        player_.muAxle[1] *= world::kPotholeMuScale;
                        potholeContact_ = true;
                    } else {
                        potholeContact_ = false;
                    }
                    if (span != nullptr) {
                        const double halfW = 0.5 * playerParams_.trackWidth;
                        const double clampLat = span->railOffset - halfW;
                        const double excess =
                            proj.lateral -
                            std::clamp(proj.lateral, -clampLat, clampLat);
                        if (excess != 0.0) {
                            const world::LaneSample sm =
                                net_.sampleLane(playerLane_, proj.s);
                            const double nlx = -std::sin(sm.heading);
                            const double nly = std::cos(sm.heading);
                            player_.x -= excess * nlx;
                            player_.y -= excess * nly;
                            player_.v *= -0.3;  // small inward bounce
                            player_.r *= 0.5;
                            player_.u *= (1.0 - 1.0 * dt); // graze scrub
                            if (!railContact_) {
                                ++railEvents_;
                                railContact_ = true;
                            }
                        }
                    } else {
                        railContact_ = false;
                    }
                    // Flyover decks (3D infrastructure): Jersey parapet
                    // containment while elevated on a flyover (bridges are
                    // handled above). Same graze mechanics as bridge rails,
                    // so a truck cannot sail off the deck edge at the crest.
                    if (span == nullptr && playerElevation_ > 0.6) {
                        const double halfTruckW =
                            0.5 * std::clamp(rig_.width, 1.75, 3.0);
                        const double deckHalf =
                            0.5 * net_.lane(playerLane_).width + 1.0;
                        const double latLimit =
                            std::max(0.4, deckHalf - 0.45 - halfTruckW);
                        const double excessF =
                            proj.lateral -
                            std::clamp(proj.lateral, -latLimit, latLimit);
                        if (excessF != 0.0) {
                            const world::LaneSample smF =
                                net_.sampleLane(playerLane_, proj.s);
                            const double nlxF = -std::sin(smF.heading);
                            const double nlyF = std::cos(smF.heading);
                            player_.x -= excessF * nlxF;
                            player_.y -= excessF * nlyF;
                            player_.v *= -0.3;  // small inward bounce
                            player_.r *= 0.5;
                            player_.u *= (1.0 - 1.0 * dt); // graze scrub
                            if (!railContact_) {
                                ++railEvents_;
                                railContact_ = true;
                            }
                        }
                    }
                }
                // Swept obstacle contact (no tunneling): the whole step
                // displacement is tested against trunk discs and building
                // footprints; movement clamps at the time of impact and the
                // impulse applies there. Fast motion can never pass through
                // an object in one step. The discrete blocks below remain as
                // a spawn-overlap safety net.
                if (!contactPrevInit_) {
                    contactPrevX_ = player_.x;
                    contactPrevY_ = player_.y;
                    contactPrevInit_ = true;
                }
                {
                    const double sdx = player_.x - contactPrevX_;
                    const double sdy = player_.y - contactPrevY_;
                    // A jump this large is a teleport/reposition, not a
                    // drive: re-anchor instead of sweeping the whole map.
                    const bool teleported =
                        sdx * sdx + sdy * sdy > 2500.0;
                    if (!teleported) {
                        const world::ObstacleSweep sw = world::sweepObstaclesAt(
                            env_, contactPrevX_, contactPrevY_, sdx, sdy,
                            world::kPlayerCollisionRadius);
                        if (sw.hit && sw.toi < 1.0) {
                            const double bounce = sw.tree != nullptr
                                ? world::kTreeBounce
                                : world::kBuildingBounce;
                            player_.x = contactPrevX_ + sw.toi * sdx + sw.nx * 0.015;
                            player_.y = contactPrevY_ + sw.toi * sdy + sw.ny * 0.015;
                            const double cyS = std::cos(player_.yaw);
                            const double syS = std::sin(player_.yaw);
                            double wxS = player_.u * cyS - player_.v * syS;
                            double wyS = player_.u * syS + player_.v * cyS;
                            const double vnS = wxS * sw.nx + wyS * sw.ny;
                            if (vnS < 0.0) {
                                const double jS = (1.0 + bounce) * vnS;
                                const double rxS = wxS - jS * sw.nx;
                                const double ryS = wyS - jS * sw.ny;
                                player_.u = rxS * cyS + ryS * syS;
                                player_.v = -rxS * syS + ryS * cyS;
                                const double vtXS = rxS + jS * sw.nx;
                                const double vtYS = ryS + jS * sw.ny;
                                const double vtMagS =
                                    std::max(std::sqrt(vtXS * vtXS + vtYS * vtYS), 1e-6);
                                const double jtS =
                                    -world::kContactFrictionMu * std::fabs(jS);
                                const double jxS = jtS * vtXS / vtMagS;
                                const double jyS = jtS * vtYS / vtMagS;
                                const double levRS = sw.tree != nullptr
                                    ? sw.tree->trunkR + world::kPlayerCollisionRadius
                                    : world::kPlayerCollisionRadius;
                                player_.r += world::contactYawKick(
                                    sw.nx * levRS, sw.ny * levRS, jxS, jyS);
                                player_.r *= 0.55;
                                lastImpactVn_ = -vnS;
                                if (sw.tree != nullptr) ++treeHits_;
                                else ++buildingHits_;
                            }
                        }
                    }
                    contactPrevX_ = player_.x;
                    contactPrevY_ = player_.y;
                }
                // Environment (Phase 7.4): trees are hard obstacles, rivers
                // flood the contact patch. Player-only (AI stays on lanes).
                if (const world::TreeObstacle* hit = world::treeAt(
                        env_, player_.x, player_.y,
                        world::kPlayerCollisionRadius);
                    hit != nullptr) {
                    // Push out of the trunk disc, reflect the velocity
                    // component toward the trunk (restitution kTreeBounce).
                    double nx = player_.x - hit->x;
                    double ny = player_.y - hit->y;
                    const double nlen =
                        std::max(std::sqrt(nx * nx + ny * ny), 1e-6);
                    nx /= nlen;
                    ny /= nlen;
                    const double rr =
                        hit->trunkR + world::kPlayerCollisionRadius + 0.02;
                    player_.x = hit->x + nx * rr;
                    player_.y = hit->y + ny * rr;
                    const double cy = std::cos(player_.yaw);
                    const double sy = std::sin(player_.yaw);
                    const double wx = player_.u * cy - player_.v * sy;
                    const double wy = player_.u * sy + player_.v * cy;
                    const double vn = wx * nx + wy * ny;
                    if (vn < 0.0) {
                        const double j = (1.0 + world::kTreeBounce) * vn;
                        const double rx = wx - j * nx;
                        const double ry = wy - j * ny;
                        player_.u = rx * cy + ry * sy;
                        player_.v = -rx * sy + ry * cy;
                        // Contact refinement (9.3): the friction impulse
                        // AT the contact (lever = contact offset toward
                        // the trunk) scrubs the vehicle around — the
                        // normal impulse alone passes through the CG.
                        const double vtX = rx + j * nx; // pre-hit w/o normal
                        const double vtY = ry + j * ny;
                        const double vtMag =
                            std::max(std::sqrt(vtX * vtX + vtY * vtY),
                                     1e-6);
                        const double jt =
                            -world::kContactFrictionMu * std::fabs(j);
                        const double jx = jt * vtX / vtMag;
                        const double jy = jt * vtY / vtMag;
                        const double levR =
                            hit->trunkR + world::kPlayerCollisionRadius;
                        player_.r += world::contactYawKick(
                            nx * levR, ny * levR, jx, jy);
                        player_.r *= 0.55; // keep some spin (was 0.3 kill)
                        lastImpactVn_ = -vn;
                        ++treeHits_;
                    }
                }
                // Buildings: source polygon contact or legacy AABB; rendering uses
                // the same footprint. Planar discrete contact, not swept 3D.
                if (const world::Building* bld = world::buildingAt(
                        env_, player_.x, player_.y,
                        world::kPlayerCollisionRadius);
                    bld != nullptr) {
                    const auto contact=world::buildingContact(*bld,player_.x,player_.y,
                                                               world::kPlayerCollisionRadius);
                    const double nx=contact.nx,ny=contact.ny;
                    player_.x += nx*contact.penetration;
                    player_.y += ny*contact.penetration;
                    const double cy = std::cos(player_.yaw);
                    const double sy = std::sin(player_.yaw);
                    const double wx = player_.u * cy - player_.v * sy;
                    const double wy = player_.u * sy + player_.v * cy;
                    const double vn = wx * nx + wy * ny;
                    if (vn < 0.0) {
                        const double j =
                            (1.0 + world::kBuildingBounce) * vn;
                        const double rx = wx - j * nx;
                        const double ry = wy - j * ny;
                        player_.u = rx * cy + ry * sy;
                        player_.v = -rx * sy + ry * cy;
                        // Friction impulse at the contact face (9.3).
                        const double vtX = rx + j * nx;
                        const double vtY = ry + j * ny;
                        const double vtMag =
                            std::max(std::sqrt(vtX * vtX + vtY * vtY),
                                     1e-6);
                        const double jt =
                            -world::kContactFrictionMu * std::fabs(j);
                        const double jx = jt * vtX / vtMag;
                        const double jy = jt * vtY / vtMag;
                        const double levR =
                            world::kPlayerCollisionRadius;
                        player_.r += world::contactYawKick(
                            nx * levR, ny * levR, jx, jy);
                        player_.r *= 0.55;
                        lastImpactVn_ = -vn;
                        ++buildingHits_;
                    }
                }
                // Solid multi-disc OBB vehicle-to-vehicle contact physics:
                // neither the player nor AI traffic can pass through each
                // other; contacts exchange momentum, friction & yaw impulse.
                if (vehicleHitCooldown_ > 0.0) {
                    vehicleHitCooldown_ = std::max(0.0, vehicleHitCooldown_ - dt);
                }
                if (!agents_.empty()) {
                    const double pLen = std::max(4.4, rig_.length);
                    const double pWid = std::clamp(rig_.width, 1.75, 3.0);
                    const double rP = 0.46 * pWid;
                    const double spanP = std::max(0.0, pLen - 2.0 * rP);
                    const double mP = std::max(1000.0, playerParams_.mass);
                    const double mA = std::max(1000.0, aiParams_.mass);
                    const double wP = mA / (mP + mA);
                    const double wA = mP / (mP + mA);
                    constexpr double kFrac5[5] = {-0.46, -0.23, 0.0, 0.23, 0.46};
                    constexpr double kFracA[3] = {-0.40, 0.0, 0.40};
                    constexpr double rA = 1.18;
                    for (BridgeAgent& a : agents_) {
                        const double dxC = player_.x - a.st.x;
                        const double dyC = player_.y - a.st.y;
                        const double maxReach = 0.5 * pLen + 0.5 * a.length + 2.5;
                        if (dxC * dxC + dyC * dyC > maxReach * maxReach) continue;
                        // 3D grade separation: a vehicle on a flyover deck
                        // or bridge passes OVER ground traffic (and vice
                        // versa) — skip OBB contact across a vertical gap
                        // larger than 2.2 m (deck clearance h >= 5.5 m).
                        double agentElev = 0.0;
                        if (net_.laneCount() > 0) {
                            const world::LaneProjection prE =
                                net_.projectToLane(a.agent.lane, a.st.x,
                                                   a.st.y);
                            agentElev = world::roadElevationAt(env_, net_, a.agent.lane, prE.s);
                        }
                        if (std::fabs(playerElevation_ - agentElev) > 2.2) {
                            continue;
                        }
                        const double cP = std::cos(player_.yaw), sP = std::sin(player_.yaw);
                        const double cA = std::cos(a.st.yaw), sA = std::sin(a.st.yaw);
                        const double spanA = std::max(0.0, a.length - 2.0 * rA);
                        double bestPen = 0.0;
                        double bestNx = 1.0, bestNy = 0.0;
                        double hitOffPx = 0.0, hitOffPy = 0.0;
                        for (double fp : kFrac5) {
                            const double oxP = cP * (fp * spanP);
                            const double oyP = sP * (fp * spanP);
                            const double pxK = player_.x + oxP;
                            const double pyK = player_.y + oyP;
                            for (double fa : kFracA) {
                                const double axM = a.st.x + cA * (fa * spanA);
                                const double ayM = a.st.y + sA * (fa * spanA);
                                const double dx = pxK - axM;
                                const double dy = pyK - ayM;
                                const double d2 = dx * dx + dy * dy;
                                const double minD = rP + rA;
                                if (d2 < minD * minD) {
                                    const double d = std::max(std::sqrt(d2), 1e-5);
                                    const double pen = minD - d;
                                    if (pen > bestPen) {
                                        bestPen = pen;
                                        bestNx = dx / d;
                                        bestNy = dy / d;
                                        hitOffPx = oxP;
                                        hitOffPy = oyP;
                                    }
                                }
                            }
                        }
                        if (bestPen > 0.0) {
                            const double sep = bestPen + 0.015;
                            player_.x += bestNx * sep * wP;
                            player_.y += bestNy * sep * wP;
                            a.st.x -= bestNx * sep * wA;
                            a.st.y -= bestNy * sep * wA;
                            if (net_.laneCount() > 0) {
                                const world::LaneProjection prA =
                                    net_.projectToLane(a.agent.lane, a.st.x, a.st.y);
                                a.agent.s = prA.s;
                                a.agent.lateral = prA.lateral;
                            }
                            double vPx = player_.u * cP - player_.v * sP;
                            double vPy = player_.u * sP + player_.v * cP;
                            double vAx = a.st.u * cA - a.st.v * sA;
                            double vAy = a.st.u * sA + a.st.v * cA;
                            const double rvx = vPx - vAx;
                            const double rvy = vPy - vAy;
                            const double vn = rvx * bestNx + rvy * bestNy;
                            if (vn < 0.0) {
                                constexpr double kVehBounce = 0.22;
                                constexpr double kVehMu = 0.34;
                                const double jN = -(1.0 + kVehBounce) * vn;
                                const double tx = rvx - vn * bestNx;
                                const double ty = rvy - vn * bestNy;
                                const double tMag = std::max(std::hypot(tx, ty), 1e-6);
                                const double jT = -std::min(kVehMu * jN, tMag);
                                const double ix = jN * bestNx + jT * (tx / tMag);
                                const double iy = jN * bestNy + jT * (ty / tMag);
                                vPx += ix * wP;
                                vPy += iy * wP;
                                vAx -= ix * wA;
                                vAy -= iy * wA;
                                player_.u = vPx * cP + vPy * sP;
                                player_.v = -vPx * sP + vPy * cP;
                                a.st.u = std::max(0.0, vAx * cA + vAy * sA);
                                a.st.v = -vAx * sA + vAy * cA;
                                player_.r = std::clamp(
                                    player_.r + world::contactYawKick(
                                                    hitOffPx, hitOffPy, ix * wP,
                                                    iy * wP),
                                    -2.2, 2.2);
                                if (vehicleHitCooldown_ <= 0.0 && -vn > 0.35) {
                                    ++vehicleHits_;
                                    vehicleHitCooldown_ = 0.22;
                                    const double hitSpd = -vn;
                                    potholeJolt_ = std::min(
                                        2.8, potholeJolt_ + 0.22 * hitSpd);
                                    if (hitSpd > 3.0) {
                                        (void)world::rigImpact(rig_, hitSpd * 0.7);
                                    }
                                    audioEvents_.push_back(
                                        {"vehicle_hit",
                                         std::clamp(hitSpd / 10.0, 0.35, 1.0)});
                                }
                            }
                        }
                    }
                }
                // Mud pits (Phase 7.9d): heavy rolling, low grip, spray,
                // extra forward drag — off-road has consequences.
                if (world::mudAt(env_, player_.x, player_.y) != nullptr) {
                    player_.muAxle[0] =
                        world::kMudMu * (1.0 - 0.25 * weather_.surfaceWetness01);
                    player_.muAxle[1] = player_.muAxle[0];
                    player_.rollResistScale =
                        world::kMudRollScale + 2.0 * weather_.surfaceWetness01;
                    player_.u *= (1.0 - world::kMudDragPerS * dt);
                    if (!mudContact_) ++mudEntries_;
                    mudContact_ = true;
                } else {
                    mudContact_ = false;
                }
                const world::RiverPath* currentRiver = nullptr;
                bool inWater = false;
                const bool onDeck =
                    span != nullptr &&
                    std::fabs(spanLateral) <=
                        0.5 * net_.lane(playerLane_).width + 2.0;
                if (!onDeck) {
                    for (const world::RiverPath& r : env_.rivers) {
                        if (world::riverAt(r, player_.x, player_.y)) {
                            inWater = true;
                            currentRiver = &r;
                            break;
                        }
                    }
                }
                if (inWater) {
                    // Fords (7.9d): authored shallow crossings keep most of
                    // the grip — deep water floods the contact patch.
                    const bool ford =
                        net_.laneCount() > 0 && playerLane_ >= 0 &&
                        playerLane_ < static_cast<int>(net_.laneCount()) &&
                        world::fordAt(
                            env_, playerLane_,
                            net_.projectToLane(playerLane_, player_.x,
                                               player_.y)
                                .s) != nullptr;
                    if (ford) {
                        player_.muAxle[0] = world::kFordMu;
                        player_.muAxle[1] = world::kFordMu;
                        player_.rollResistScale = world::kFordRollScale;
                        if (!waterContact_) ++fordCrossings_; // entry edge
                    } else {
                        // Deep water: grip collapse + strong drag.
                        player_.muAxle[0] = world::kWaterMu;
                        player_.muAxle[1] = world::kWaterMu;
                        player_.rollResistScale = world::kWaterRollScale;
                        if (!waterContact_) ++waterEntries_;
                    }
                    // Drag tends toward downstream water velocity in world
                    // coordinates, scaled by the local depth (flowage
                    // physics: deeper, faster water pulls harder).
                    double cx = 0.0, cy = 0.0, rdepth = 0.0;
                    playerRiverFlow_ = 0.0;
                    playerRiverDepth_ = 0.0;
                    if (currentRiver && world::riverFlowAt(*currentRiver,
                                                           player_.x, player_.y,
                                                           &terrain_, cx, cy,
                                                           rdepth)) {
                        playerRiverDepth_ = rdepth;
                        playerRiverFlow_ =
                            std::clamp(std::hypot(cx, cy) / 2.0, 0.0, 1.0);
                        const double c = std::cos(player_.yaw),
                                      s = std::sin(player_.yaw);
                        double vx = c * player_.u - s * player_.v;
                        double vy = s * player_.u + c * player_.v;
                        const double depthScale =
                            ford ? 1.0
                                 : std::clamp(0.5 + 0.5 * rdepth, 0.5, 2.0);
                        world::applyRiverDrag(
                            vx, vy, cx, cy,
                            (ford ? world::kFordDragPerS
                                  : world::kWaterDragPerS) * depthScale,
                            dt);
                        player_.u = c * vx + s * vy;
                        player_.v = -s * vx + c * vy;
                    }
                    waterContact_ = true;
                } else {
                    waterContact_ = false;
                }
                playerDist_ += (player_.u > 0.0 ? player_.u : 0.0) * dt;
                dash_ = world::computeDashboard(player_, cockpit_,
                                                cockpitView_);
                job_.decorateDashboard(dash_, bay_, body_);
                // Audio one-shots (Phase 7.6): edges across this substep.
                const int shiftsNow = player_.drivetrain.shifts;
                if (shiftsNow != prevShifts_) {
                    audioEvents_.push_back({"gear_shift", 0.5});
                    prevShifts_ = shiftsNow;
                }
                const double absUNow = std::fabs(player_.u);
                if (prevAbsU_ >= 0.25 && absUNow < 0.25 && lastBrake_ > 0.5) {
                    audioEvents_.push_back({"air_brake_release", 0.8});
                }
                // Pneumatic brake RELEASE hiss: the driver lets go of a real
                // application (air dumps from the service line).
                if (prevBrake_ > 0.35 && lastBrake_ < 0.10) {
                    audioEvents_.push_back(
                        {"air_brake_release", 0.4 + 0.4 * prevBrake_});
                }
                prevBrake_ = lastBrake_;
                const double lastThrottle_ = playerInputs_.throttle;
                // Jake/engine brake rasp: throttle dropped at revs while
                // coasting (compression release engages).
                if (prevThrottle_ > 0.30 && lastThrottle_ < 0.05 &&
                    player_.drivetrain.rpm >
                        0.55 * playerParams_.drivetrain.maxRpm &&
                    std::fabs(player_.u) > 3.0) {
                    audioEvents_.push_back(
                        {"jake_brake",
                         std::clamp(player_.drivetrain.rpm /
                                        playerParams_.drivetrain.maxRpm,
                                    0.4, 1.0)});
                }
                // Turbo blow-off/flutter: boost dumped when the driver lifts
                // hard at boost (turbo flavours only, any road speed).
                if (playerParams_.audio.turbo && prevThrottle_ > 0.55 &&
                    lastThrottle_ < 0.12 &&
                    player_.drivetrain.rpm >
                        0.45 * playerParams_.drivetrain.maxRpm) {
                    audioEvents_.push_back({"turbo_flutter",
                                            std::clamp(prevThrottle_, 0.4,
                                                       1.0)});
                }
                prevThrottle_ = lastThrottle_;
                // Parking brake edges: ratchet clicks on apply, air dump on
                // release (Phase 9.7 handbrake mechanics).
                if (cockpit_.handbrake != prevHandbrake_) {
                    audioEvents_.push_back(
                        {cockpit_.handbrake ? "handbrake_ratchet"
                                            : "handbrake_release",
                         0.6});
                    prevHandbrake_ = cockpit_.handbrake;
                }
                // Air-powered door hiss (trucks, coaches, buses): fires on
                // the door-TARGET edge (the latch change), not per slew
                // substep — the state changes every substep while moving.
                const double tgtL = cockpitCmds_.doorLeftTarget;
                const double tgtR = cockpitCmds_.doorRightTarget;
                if ((tgtL >= 0.0 && tgtL != prevDoorL_) ||
                    (tgtR >= 0.0 && tgtR != prevDoorR_)) {
                    audioEvents_.push_back({"door_air", 0.5});
                }
                prevDoorL_ = tgtL;
                prevDoorR_ = tgtR;
                prevAbsU_ = absUNow;
                lastBrake_ = playerInputs_.brake;
                for (int ax2 = 0; ax2 < 2; ++ax2) {
                    if (player_.thermal[ax2].blown && !prevBlown_[ax2]) {
                        audioEvents_.push_back({"tire_blowout", 1.0});
                    }
                    prevBlown_[ax2] = player_.thermal[ax2].blown;
                }
                                if (treeHits_ != prevTreeHits_) {
                    (void)world::rigImpact(rig_, absUNow);
                    // Intensity from the NORMAL impact velocity (9.3) —
                    // grazing sideways is quiet, head-on is loud.
                    audioEvents_.push_back(
                        {"tree_impact",
                         std::clamp(lastImpactVn_ / 9.0, 0.4, 1.0)});
                    lastImpactVn_ = 0.0;
                    prevTreeHits_ = treeHits_;
                }
                                if (buildingHits_ != prevBuildingHits_) {
                    (void)world::rigImpact(rig_, absUNow);
                    audioEvents_.push_back(
                        {"building_hit",
                         std::clamp(lastImpactVn_ / 11.0, 0.4, 1.0)});
                    lastImpactVn_ = 0.0;
                    prevBuildingHits_ = buildingHits_;
                }
                if (mudEntries_ != prevMudEntries_) {
                    audioEvents_.push_back(
                        {"mud_splash", std::clamp(absUNow / 10.0, 0.3, 1.0)});
                    prevMudEntries_ = mudEntries_;
                }
                if (fordCrossings_ != prevFordCrossings_) {
                    audioEvents_.push_back(
                        {"ford_cross", std::clamp(absUNow / 8.0, 0.3, 1.0)});
                    prevFordCrossings_ = fordCrossings_;
                }
                if (railEvents_ != prevRailEvents_) {
                    (void)world::rigImpact(rig_, absUNow * 0.6);
                    audioEvents_.push_back({"rail_graze", 0.7});
                    prevRailEvents_ = railEvents_;
                }
                if (waterEntries_ != prevWaterEntries_) {
                    audioEvents_.push_back(
                        {"water_splash",
                         std::clamp(absUNow / 12.0, 0.4, 1.0)});
                    prevWaterEntries_ = waterEntries_;
                }
                if (audioEvents_.size() > 32) {
                    audioEvents_.erase(
                        audioEvents_.begin(),
                        audioEvents_.begin() + static_cast<std::ptrdiff_t>(
                                                   audioEvents_.size() - 32));
                }
            }
            if (withPlayer_) {
                rigView_ = world::stepRig(rig_, rigCmds_, dt);
                rigCmds_.clearToggles();
            }
            // Career mirror (Phase 8): day rollovers (wages/haulage/board
            // refresh) + every job-money delta lands in the career wallet.
            career_.update(t_ + dt);
            const double jm = job_.state().moneyEur;
            const double jd = jm - prevJobMoney_;
            if (jd > 1e-9) career_.credit(jd, "Delivery pay", t_ + dt);
            else if (jd < -1e-9)
                career_.charge(-jd, "Running costs", t_ + dt);
            prevJobMoney_ = jm;
            // Complete -> NeedsLoad cycle: install the accepted contract
            // for the next load.
            const bool completeNow =
                job_.state().phase == world::JobPhase::Complete;
            if (prevJobComplete_ && !completeNow && career_.hasPending()) {
                jobCfg_.cargoMassKg = career_.pendingMassKg();
                jobCfg_.cargoValueEur = career_.pendingValueEur();
                job_.setConfig(jobCfg_);
                career_.clearPending();
            }
            prevJobComplete_ = completeNow;
            t_ += dt;
        });
    }
    // One-shot inputs are consumed once per stepFrame() call (the shell sets
    // them at frame rate); every 1 kHz substep within the frame holds the
    // same command. Clearing inside the tick loop fed 59/60 substeps zero
    // throttle and the player truck crept at 0.09 m/s.
    // Environmental ambience (master plan 4): the layered world soundscape
    // from weather, speed, time-of-day and proximity. Computed once per
    // frame (the shell maps the layers onto audio nodes).
    {
        world::AmbienceInputs ai;
        ai.speed = std::fabs(player_.u);
        ai.rain01 = weather_.rain01;
        ai.snow01 = weather_.snow01;
        ai.snowAccum = weather_.snowAccum01;
        ai.wind01 = weather_.wind01;
        ai.darkness = sky_.darkness;
        world::riverSoundAt(env_, player_.x, player_.y, &terrain_, ai.riverDist, ai.riverFlow);
        ai.forestDist = world::nearestTreeDist(env_, player_.x, player_.y);
        ai.cityDist = world::nearestBuildingDist(env_, player_.x, player_.y);
        ai.marketDist = world::nearestMarketDist(env_, player_.x, player_.y);
        ambience_ = world::computeAmbience(ai);
    }
    // Publish height/grade for the final integrated pose, not a pre-step
    // sample. A faster launch must not expose stale contact at road ends.
    if (withPlayer_ && net_.laneCount()>0) {
        const auto pr=net_.projectToLane(playerLane_,player_.x,player_.y);
        if(pr.distance<=net_.lane(playerLane_).width*.5+2.2){
            playerElevation_=world::roadElevationAt(env_,net_,playerLane_,pr.s,&playerSlopeRad_);
            playerTerrainRollRad_=0.0;
        }else{
            playerElevation_=terrain_.contactHeightAt(player_.x,player_.y);
            const double dx=std::cos(player_.yaw),dy=std::sin(player_.yaw),half=playerParams_.trackWidth*.5;
            playerSlopeRad_=std::atan2(terrain_.contactHeightAt(player_.x+dx,player_.y+dy)-terrain_.contactHeightAt(player_.x-dx,player_.y-dy),2.0);
            playerTerrainRollRad_=std::atan2(terrain_.contactHeightAt(player_.x-dy*half,player_.y+dx*half)-terrain_.contactHeightAt(player_.x+dy*half,player_.y-dx*half),playerParams_.trackWidth);
        }
    } else if (withPlayer_) {
        playerElevation_ = 0.0;
        playerSlopeRad_ = 0.0;
        playerTerrainRollRad_ = 0.0;
    }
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

void SimLoopBridge::setPlayerInputsRaw(double throttle, double brake,
                                       double steer) {
    // Bypass the ramp: pin the smoothed state (rate deltas become 0).
    rawTh_ = std::clamp(throttle, 0.0, 1.0);
    rawBr_ = std::clamp(brake, 0.0, 1.0);
    rawSt_ = std::clamp(steer, -1.0, 1.0);
    smTh_ = rawTh_;
    smBr_ = rawBr_;
    smSt_ = rawSt_;
    setPlayerInputs(rawTh_, rawBr_, rawSt_);
}

void SimLoopBridge::setPlayerInputs(double throttle, double brake,
                                    double steer) {
    // Raw targets PERSIST across the frame's substeps (the shell refreshes
    // them every frame); the smoothed state chases them at fixed rates.
    rawTh_ = std::clamp(throttle, 0.0, 1.0);
    rawBr_ = std::clamp(brake, 0.0, 1.0);
    rawSt_ = std::clamp(steer, -1.0, 1.0);
    playerInputs_.throttle = rawTh_;
    playerInputs_.brake = rawBr_;
    playerInputs_.steer = rawSt_;
    playerInputs_.enableAbs = true;
    playerInputs_.enableTc = true;
}

void SimLoopBridge::setDriveControls(bool reverse, double retarder,
                                     bool diffLock) {
    playerInputs_.reverse = reverse;
    playerInputs_.retarder = std::clamp(retarder, 0.0, 1.0);
    playerInputs_.diffLock = diffLock;
    if (reverse) {
        gearMode_ = -1;
    } else if (gearMode_ == -1) {
        gearMode_ = 1;
    }
}

void SimLoopBridge::setGearMode(int mode) {
    gearMode_ = std::clamp(mode, -1, 2);
    if (gearMode_ == -1) {
        playerInputs_.reverse = true;
    } else {
        playerInputs_.reverse = false;
        if (gearMode_ == 2) {
            const int cur = player_.drivetrain.gear;
            manualGear_ = std::clamp(cur >= 1 ? cur : 1, 1,
                                     std::max(1, gearCount()));
        }
    }
}

void SimLoopBridge::setShiftMode(int mode) {
    if (mode < 0 || mode > 2) return;
    player_.drivetrain.shiftMode = mode;
}

int SimLoopBridge::shiftMode() const { return player_.drivetrain.shiftMode; }

void SimLoopBridge::toggleEpbc() {
    cockpit_.epbcAuto = !cockpit_.epbcAuto;
    if (!cockpit_.epbcAuto) cockpit_.epbcApplied = false; // manual ownership
}

void SimLoopBridge::shiftManualGear(int delta) {
    const int maxG = std::max(1, gearCount());
    if (gearMode_ != 2) {
        manualGear_ = std::clamp(
            player_.drivetrain.gear >= 1 ? player_.drivetrain.gear : 1, 1,
            maxG);
        gearMode_ = 2;
        playerInputs_.reverse = false;
    }
    const int nextG = std::clamp(manualGear_ + delta, 1, maxG);
    if (nextG != manualGear_) {
        manualGear_ = nextG;
        player_.drivetrain.gear = manualGear_;
        player_.drivetrain.shifting = true;
        player_.drivetrain.shiftTimer =
            std::min(0.25, playerParams_.drivetrain.shiftTime);
        ++player_.drivetrain.shifts;
    }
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
    world::AudioMix m =
        world::computeAudioMix(player_, cockpit_, playerParams_);
    // Road-noise layer from the surface under the truck (Phase 7.6).
    m.road = world::computeRoadNoise(
        surface_.type, std::fabs(player_.u), weather_.surfaceWetness01);
    return m;
}

world::CameraRigState SimLoopBridge::cameraRig() const {
    world::CameraRigState st =
        world::computeCameraRig(player_, surface_.roughness);
    st.shake = std::min(3.0, st.shake + potholeJolt_);
    return st;
}

int SimLoopBridge::audioEventCount() const {
    return static_cast<int>(audioEvents_.size());
}

const char* SimLoopBridge::audioEventName(int i) const {
    if (i < 0 || i >= static_cast<int>(audioEvents_.size())) return "";
    return audioEvents_[static_cast<std::size_t>(i)].name.c_str();
}

double SimLoopBridge::audioEventIntensity(int i) const {
    if (i < 0 || i >= static_cast<int>(audioEvents_.size())) return 0.0;
    return audioEvents_[static_cast<std::size_t>(i)].intensity;
}

void SimLoopBridge::clearAudioEvents() { audioEvents_.clear(); }

// --- body rig (Phase 7.8) --------------------------------------------------
const char* SimLoopBridge::instrumentName(int i) const {
    if (i < 0 || i >= static_cast<int>(rig_.instruments.size())) return "";
    return rig_.instruments[static_cast<std::size_t>(i)].c_str();
}

static const world::RigPart* rigPart(const world::VehicleRig& rig, int i) {
    if (i < 0 || i >= static_cast<int>(rig.parts.size())) return nullptr;
    return &rig.parts[static_cast<std::size_t>(i)];
}

const char* SimLoopBridge::bodyPartName(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->name.c_str() : "";
}

const char* SimLoopBridge::bodyPartKind(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? world::rigKindName(p->kind) : "";
}

const char* SimLoopBridge::bodyPartAttach(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->attach.c_str() : "";
}

const char* SimLoopBridge::bodyPartMaterial(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->material.c_str() : "";
}

double SimLoopBridge::bodyPartX(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->x : 0.0;
}

double SimLoopBridge::bodyPartY(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->y : 0.0;
}

double SimLoopBridge::bodyPartW(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->w : 0.0;
}

double SimLoopBridge::bodyPartH(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->h : 0.0;
}

double SimLoopBridge::bodyPartState(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->state : 0.0;
}

bool SimLoopBridge::bodyPartBroken(int i) const {
    const world::RigPart* p = rigPart(rig_, i);
    return p ? p->broken : false;
}

double SimLoopBridge::mirrorFold() const { return rigView_.mirrorFold; }

double SimLoopBridge::windscreenCrack() const {
    return rigView_.crackLevel;
}

double SimLoopBridge::holdOpen(int i) const {
    return (i >= 0 && i < 4) ? rigView_.holdOpen[i] : 0.0;
}

void SimLoopBridge::setHoldTarget(int i, double target) {
    if (i >= 0 && i < 4) rigCmds_.holdTarget[i] = std::clamp(target, 0.0, 1.0);
}

void SimLoopBridge::toggleMirrorFold() { rigCmds_.toggleMirrorFold = true; }

// --- buildings (Phase 7.9b) ------------------------------------------------
void SimLoopBridge::buildingPose(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(env_.buildings.size())) return;
    x = env_.buildings[static_cast<std::size_t>(i)].x;
    y = env_.buildings[static_cast<std::size_t>(i)].y;
}

void SimLoopBridge::buildingDims(int i, double& w, double& h) const {
    if (i < 0 || i >= static_cast<int>(env_.buildings.size())) return;
    w = env_.buildings[static_cast<std::size_t>(i)].w;
    h = env_.buildings[static_cast<std::size_t>(i)].h;
}

int SimLoopBridge::buildingFloors(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.buildings.size())) return 0;
    return env_.buildings[static_cast<std::size_t>(i)].floors;
}

// --- off-road terrain (Phase 7.9d) -----------------------------------------
void SimLoopBridge::mudPose(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(env_.mudPatches.size())) return;
    x = env_.mudPatches[static_cast<std::size_t>(i)].x;
    y = env_.mudPatches[static_cast<std::size_t>(i)].y;
}

double SimLoopBridge::mudRadius(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.mudPatches.size())) return 0.0;
    return env_.mudPatches[static_cast<std::size_t>(i)].r;
}

int SimLoopBridge::fordLane(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.fords.size())) return -1;
    return env_.fords[static_cast<std::size_t>(i)].lane;
}

double SimLoopBridge::fordS0(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.fords.size())) return 0.0;
    return env_.fords[static_cast<std::size_t>(i)].s0;
}

double SimLoopBridge::fordS1(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.fords.size())) return 0.0;
    return env_.fords[static_cast<std::size_t>(i)].s1;
}

std::vector<double> SimLoopBridge::fordPoly(int i, double stepM) const {
    std::vector<double> out;
    if (i < 0 || i >= static_cast<int>(env_.fords.size()) || stepM <= 0)
        return out;
    const world::Ford& f = env_.fords[static_cast<std::size_t>(i)];
    for (double s = f.s0; s <= f.s1 + 1e-9; s += stepM) {
        const world::LaneSample p = net_.sampleLane(f.lane, s);
        out.push_back(p.x);
        out.push_back(p.y);
    }
    return out;
}

int SimLoopBridge::buildingKind(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.buildings.size())) return -1;
    return env_.buildings[static_cast<std::size_t>(i)].kind;
}

// --- liveries (Phase 7.8b) -------------------------------------------------
const char* SimLoopBridge::liveryName(int i) const {
    if (i < 0 || i >= static_cast<int>(liveries_.size())) return "";
    return liveries_[static_cast<std::size_t>(i)].name.c_str();
}

double SimLoopBridge::liveryPrice(int i) const {
    if (i < 0 || i >= static_cast<int>(liveries_.size())) return 0.0;
    return liveries_[static_cast<std::size_t>(i)].price;
}

int SimLoopBridge::liveryColorAt(int i, int channel) const {
    if (i < 0 || i >= static_cast<int>(liveries_.size()) || channel < 0 || channel >= 3)
        return 0;
    return liveries_[static_cast<std::size_t>(i)].rgb[channel];
}

const char* SimLoopBridge::liveryPatternAt(int i) const {
    if (i < 0 || i >= static_cast<int>(liveries_.size())) return "stripe";
    return liveries_[static_cast<std::size_t>(i)].pattern.c_str();
}

const char* SimLoopBridge::liveryCabinAt(int i) const {
    if (i < 0 || i >= static_cast<int>(liveries_.size())) return "";
    const std::string& cf = liveries_[static_cast<std::size_t>(i)].cabinFlavour;
    return cf.empty() ? rig_.cabinFlavour.c_str() : cf.c_str();
}

void SimLoopBridge::setLivery(int i) {
    if (i < 0 || i >= static_cast<int>(liveries_.size())) return;
    const rt::Livery& l = liveries_[static_cast<std::size_t>(i)];
    livery_ = i;
    for (int k = 0; k < 3; ++k) {
        body_.style.paintRgb[k] = l.rgb[k];
        accent_[k] = l.accent[k];
    }
    body_.style.paintName = l.name;
    liveryPattern_ = l.pattern;
    activeCabinFlavour_ = l.cabinFlavour;
    plate_ = l.plate;
    company_ = l.company;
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
bool SimLoopBridge::buyUpgrade(int id) { return job_.buyUpgrade(id); }
std::uint32_t SimLoopBridge::jobUpgrades() const { return job_.state().upgrades; }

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

bool SimLoopBridge::onBridge() const {
    if (net_.laneCount() == 0) return false;
    const world::LaneProjection proj =
        net_.projectToLane(playerLane_, player_.x, player_.y);
    for (const world::BridgeSpan& b : net_.bridges) {
        if (b.lane == playerLane_ && proj.s >= b.s0 && proj.s <= b.s1) {
            return true;
        }
    }
    return false;
}

void SimLoopBridge::bridgeWindow(int i, int& lane, double& s0, double& s1) const {
    lane = -1; s0 = s1 = 0.0;
    if (i < 0 || i >= static_cast<int>(net_.bridges.size())) return;
    const auto& b = net_.bridges[static_cast<std::size_t>(i)];
    lane = b.lane; s0 = b.s0; s1 = b.s1;
}

std::vector<double> SimLoopBridge::bridgePoly(int bridge, double stepM) const {
    std::vector<double> out;
    if (bridge < 0 || bridge >= static_cast<int>(net_.bridges.size()) ||
        stepM <= 0) {
        return out;
    }
    const world::BridgeSpan& b = net_.bridges[static_cast<std::size_t>(bridge)];
    for (double s = b.s0; s < b.s1 + stepM; s += stepM) {
        const world::LaneSample p = net_.sampleLane(b.lane, std::min(s,b.s1));
        out.push_back(p.x);
        out.push_back(p.y);
    }
    return out;
}

std::vector<double> SimLoopBridge::bridgeRail(int bridge, int side,
                                              double stepM) const {
    std::vector<double> out;
    if (bridge < 0 || bridge >= static_cast<int>(net_.bridges.size()) ||
        stepM <= 0) {
        return out;
    }
    const world::BridgeSpan& b = net_.bridges[static_cast<std::size_t>(bridge)];
    const double off = (side == 0 ? 1.0 : -1.0) * b.railOffset;
    for (double s = b.s0; s < b.s1 + stepM; s += stepM) {
        const world::LaneSample p = net_.sampleLane(b.lane, std::min(s,b.s1));
        out.push_back(p.x - std::sin(p.heading) * off);
        out.push_back(p.y + std::cos(p.heading) * off);
    }
    return out;
}

void SimLoopBridge::skyColor(double out[3]) const {
    for (int i = 0; i < 3; ++i) out[i] = sky_.sky[i];
}

void SimLoopBridge::sunColor(double out[3]) const {
    for (int i = 0; i < 3; ++i) out[i] = sky_.sun[i];
}

void SimLoopBridge::ambientColor(double out[3]) const {
    for (int i = 0; i < 3; ++i) out[i] = sky_.ambient[i];
}

void SimLoopBridge::setHeadlightAuto(bool on) {
    cockpit_.lightsAuto = on;
}

void SimLoopBridge::streetlightPose(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(env_.streetlights.size())) return;
    const world::Streetlight& sl =
        env_.streetlights[static_cast<std::size_t>(i)];
    x = sl.x;
    y = sl.y;
}

void SimLoopBridge::treePose(int tree, double& x, double& y) const {
    if (tree < 0 || tree >= static_cast<int>(env_.trees.size())) return;
    const world::TreeObstacle& t = env_.trees[static_cast<std::size_t>(tree)];
    x = t.x;
    y = t.y;
}

int SimLoopBridge::treeKind(int tree) const {
    if (tree < 0 || tree >= static_cast<int>(env_.trees.size())) return -1;
    return env_.trees[static_cast<std::size_t>(tree)].kind;
}

double SimLoopBridge::treeRadius(int tree) const {
    if (tree < 0 || tree >= static_cast<int>(env_.trees.size())) return 0.0;
    return env_.trees[static_cast<std::size_t>(tree)].trunkR;
}

std::vector<double> SimLoopBridge::speedHumpPoly(int i) const {
    std::vector<double> result;
    const auto* h = speedHump(i);
    if (!h) return result;
    constexpr int segments = 24;
    for (int k = 0; k <= segments; ++k) {
        const double s = h->s - h->length * 0.5 + h->length * k / segments;
        const auto p = net_.sampleLane(h->lane, s);
        result.push_back(p.x); result.push_back(p.y);
        result.push_back(world::speedHumpHeight(*h, s));
    }
    return result;
}

double SimLoopBridge::riverFlowSpeed(int river) const {
    if (river < 0 || river >= static_cast<int>(env_.rivers.size())) return 0.0;
    return env_.rivers[static_cast<std::size_t>(river)].flowSpeed;
}

double SimLoopBridge::riverWidth(int river) const {
    if (river < 0 || river >= static_cast<int>(env_.rivers.size())) return 0.0;
    return env_.rivers[static_cast<std::size_t>(river)].width;
}

std::vector<double> SimLoopBridge::riverPoly(int river) const {
    std::vector<double> out;
    if (river < 0 || river >= static_cast<int>(env_.rivers.size())) {
        return out;
    }
    const world::RiverPath& r = env_.rivers[static_cast<std::size_t>(river)];
    out.reserve(r.px.size() * 2);
    for (std::size_t i = 0; i < r.px.size(); ++i) {
        out.push_back(r.px[i]);
        out.push_back(r.py[i]);
    }
    return out;
}

double SimLoopBridge::riverDepth(int river) const {
    if (river < 0 || river >= static_cast<int>(env_.rivers.size())) return 0.0;
    const world::RiverPath& r = env_.rivers[static_cast<std::size_t>(river)];
    return r.depth * (1.0 + 0.8 * r.flood01);
}

double SimLoopBridge::riverFlood(int river) const {
    if (river < 0 || river >= static_cast<int>(env_.rivers.size())) return 0.0;
    return env_.rivers[static_cast<std::size_t>(river)].flood01;
}

double SimLoopBridge::riverCurrentSpeed(int river) const {
    if (river < 0 || river >= riverCount()) return 0.0;
    const auto& r = env_.rivers[static_cast<std::size_t>(river)];
    const auto n = std::min(r.px.size(), r.py.size());
    for (std::size_t i=1; i<n; ++i) {
        if (std::hypot(r.px[i]-r.px[i-1],r.py[i]-r.py[i-1]) <= 1e-6) continue;
        return world::riverFlowSpeedAt(r,(r.px[i]+r.px[i-1])*0.5,
                                      (r.py[i]+r.py[i-1])*0.5,&terrain_);
    }
    return 0.0;
}

double SimLoopBridge::riverFlowNorm(int river) const {
    if (river < 0 || river >= static_cast<int>(env_.rivers.size())) return 0.0;
    return world::riverFlowNorm(env_.rivers[static_cast<std::size_t>(river)],
                                &terrain_);
}

int SimLoopBridge::wearLane(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.roadWear.size())) return -1;
    return env_.roadWear[static_cast<std::size_t>(i)].lane;
}

double SimLoopBridge::wearS0(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.roadWear.size())) return 0.0;
    return env_.roadWear[static_cast<std::size_t>(i)].s0;
}

double SimLoopBridge::wearS1(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.roadWear.size())) return 0.0;
    return env_.roadWear[static_cast<std::size_t>(i)].s1;
}

double SimLoopBridge::wearSeverity(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.roadWear.size())) return 0.0;
    return env_.roadWear[static_cast<std::size_t>(i)].severity;
}

std::vector<double> SimLoopBridge::wearPoly(int i, double stepM) const {
    std::vector<double> out;
    if (i < 0 || i >= static_cast<int>(env_.roadWear.size()) || stepM <= 0.0) {
        return out;
    }
    const world::RoadWear& w = env_.roadWear[static_cast<std::size_t>(i)];
    if (w.lane < 0 || w.lane >= static_cast<int>(net_.laneCount())) return out;
    for (double s = w.s0; s <= w.s1 + 1e-9; s += stepM) {
        const world::LaneSample p = net_.sampleLane(w.lane, s);
        out.push_back(p.x);
        out.push_back(p.y);
    }
    return out;
}

double SimLoopBridge::ambienceLayer(int i) const {
    switch (i) {
        case 0: return ambience_.wind;
        case 1: return ambience_.rain;
        case 2: return ambience_.river;
        case 3: return ambience_.forest;
        case 4: return ambience_.city;
        case 5: return ambience_.market;
        case 6: return ambience_.snow;
        default: return 0.0;
    }
}

int SimLoopBridge::laneSurface(int lane) const {
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount())) {
        return static_cast<int>(world::SurfaceType::Asphalt);
    }
    return static_cast<int>(net_.lane(lane).surface);
}

int SimLoopBridge::laneCount() const {
    return static_cast<int>(net_.laneCount());
}

double SimLoopBridge::laneLength(int lane) const {
    return lane >= 0 && lane < static_cast<int>(net_.laneCount()) ? net_.lane(lane).length : 0.0;
}

std::vector<double> SimLoopBridge::lanePoly(int lane, double stepM) const {
    std::vector<double> out;
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount()) || stepM <= 0) {
        return out;
    }
    const world::Lane& l = net_.lane(lane);
    out.reserve(static_cast<std::size_t>(l.length / stepM + 2) * 2);
    for (double s = 0.0; s < l.length; s += stepM) {
        const world::LaneSample p = net_.sampleLane(lane, s);
        out.push_back(p.x);
        out.push_back(p.y);
    }
    const world::LaneSample end = net_.sampleLane(lane, l.length);
    out.push_back(end.x);
    out.push_back(end.y);
    return out;
}

std::vector<double> SimLoopBridge::laneGeometry(int lane) const {
    std::vector<double> out;
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount())) return out;
    const auto& l = net_.lane(lane);
    for (std::size_t i = 0; i < l.ss.size(); ++i) {
        out.insert(out.end(), {l.sx[i], l.sy[i], l.ss[i],
            world::roadElevationAt(env_, net_, lane, l.ss[i])});
    }
    return out;
}

int SimLoopBridge::zoneCount() const {
    return static_cast<int>(job_.zones().size());
}

void SimLoopBridge::zoneForTest(int i, int& lane, double& s0, double& s1) const {
    lane = -1; s0 = 0.0; s1 = 0.0;
    const auto& zs = job_.zones();
    if (i < 0 || i >= static_cast<int>(zs.size())) return;
    lane = zs[static_cast<std::size_t>(i)].lane;
    s0 = zs[static_cast<std::size_t>(i)].s0;
    s1 = zs[static_cast<std::size_t>(i)].s1;
}

int SimLoopBridge::zoneType(int zone) const {
    const auto& zs = job_.zones();
    if (zone < 0 || zone >= static_cast<int>(zs.size())) return -1;
    return static_cast<int>(zs[static_cast<std::size_t>(zone)].type);
}

int SimLoopBridge::agentLane(int i) const {
    if (i < 0 || i >= static_cast<int>(agents_.size())) return -1;
    return agents_[static_cast<std::size_t>(i)].agent.lane;
}

double SimLoopBridge::laneWidth(int lane) const {
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount())) return 0.0;
    return net_.lane(lane).width;
}

double SimLoopBridge::laneTravelOffset(int lane) const {
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount())) return 0.0;
    return world::travelLaneOffset(net_.lane(lane), net_.trafficSide);
}

int SimLoopBridge::laneLanes(int lane) const {
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount())) return 0;
    return net_.lane(lane).lanes;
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
    if (todCfg_.solar.enabled) {
        // Preserve legacy replay hashes; geographic sessions also fingerprint
        // the astronomy configuration/calendar, even with no player present.
        vals.push_back(todCfg_.solar.latitudeDeg);
        vals.push_back(todCfg_.solar.longitudeDeg);
        vals.push_back(todCfg_.solar.utcOffsetHours);
        vals.push_back(todCfg_.solar.year);
        vals.push_back(todCfg_.solar.month);
        vals.push_back(todCfg_.solar.day);
        vals.push_back(tod_.days);
        vals.push_back(tod_.hours);
        vals.push_back(sky_.solar.valid ? 1.0 : 0.0);
        vals.push_back(sky_.solar.east);
        vals.push_back(sky_.solar.north);
        vals.push_back(sky_.solar.up);
    }
    if (withPlayer_) {
        vals.push_back(body_.open[0]);
        vals.push_back(body_.dirt);
        vals.push_back(bay_.minCondition());
        vals.push_back(static_cast<double>(railEvents_));
        vals.push_back(static_cast<double>(treeHits_));
        vals.push_back(static_cast<double>(waterEntries_));
        vals.push_back(tod_.hours);
        vals.push_back(sky_.darkness);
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

// --- traffic lights (9.2) ---------------------------------------------------
int SimLoopBridge::tlGroupCount() const {
    return static_cast<int>(net_.lights.size());
}

int SimLoopBridge::tlPhase(int g) const {
    if (g < 0 || g >= static_cast<int>(net_.lights.size())) return 0;
    const auto p = net_.lights[static_cast<std::size_t>(g)].phase(t_);
    return p == world::TrafficLightGroup::Phase::Green   ? 0
           : p == world::TrafficLightGroup::Phase::Amber ? 1
                                                         : 2;
}

void SimLoopBridge::tlPost(int i, double& x, double& y, double& yaw,
                           int& group) const {
    // One post per stop line (roadside, right of the carriageway).
    int n = 0;
    for (int li = 0; li < static_cast<int>(net_.laneCount()); ++li) {
        const world::Lane& ln = net_.lane(li);
        for (const world::StopLine& st : ln.stops) {
            if (n++ != i) continue;
            const world::LaneSample smp = net_.sampleLane(li, st.s);
            const double lat = -(0.5 * ln.width + 2.0);
            x = smp.x + lat * std::sin(smp.heading);
            y = smp.y - lat * std::cos(smp.heading);
            yaw = smp.heading;
            group = st.group;
            return;
        }
    }
}

int SimLoopBridge::tlPostLane(int i) const {
    int n = 0;
    for (int li = 0; li < static_cast<int>(net_.laneCount()); ++li) {
        for (const world::StopLine& st : net_.lane(li).stops) {
            if (n++ == i) return li;
        }
    }
    return -1;
}

int SimLoopBridge::tlPostCount() const {
    int n = 0;
    for (const world::Lane& ln : net_.lanes)
        n += static_cast<int>(ln.stops.size());
    return n;
}

// --- phase 9 infrastructure: potholes / tolls / flyovers / tones ------------
void SimLoopBridge::potholePose(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(env_.potholes.size())) return;
    const world::Pothole& p = env_.potholes[static_cast<std::size_t>(i)];
    const world::LaneSample smp = net_.sampleLane(p.lane, p.s);
    x = smp.x;
    y = smp.y;
}

double SimLoopBridge::potholeDepth(int i) const {
    if (i < 0 || i >= potholeCount()) return 0.0;
    return env_.potholes[static_cast<std::size_t>(i)].depth;
}

double SimLoopBridge::potholeRadius(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.potholes.size())) return 0.0;
    return env_.potholes[static_cast<std::size_t>(i)].r;
}

void SimLoopBridge::sitePose(int i, double& x, double& y,
                             double& yaw) const {
    if (i < 0 || i >= static_cast<int>(env_.sites.size())) return;
    const world::Site& st = env_.sites[static_cast<std::size_t>(i)];
    const world::LaneSample smp =
        net_.sampleLane(st.lane, 0.5 * (st.s0 + st.s1));
    x = smp.x;
    y = smp.y;
    yaw = smp.heading;
}

double SimLoopBridge::siteLength(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.sites.size())) return 0.0;
    const world::Site& st = env_.sites[static_cast<std::size_t>(i)];
    return st.s1 - st.s0;
}

const char* SimLoopBridge::siteName(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.sites.size())) return "";
    return env_.sites[static_cast<std::size_t>(i)].name.c_str();
}

void SimLoopBridge::crossingWindow(int i, int& lane, double& s0,
                                   double& s1) const {
    lane = -1; s0 = 0.0; s1 = 0.0;
    if (i < 0 || i >= static_cast<int>(env_.crossings.size())) return;
    const world::Crossing& c = env_.crossings[static_cast<std::size_t>(i)];
    lane = c.lane; s0 = c.s0; s1 = c.s1;
}

double SimLoopBridge::crossingStripeWidth(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.crossings.size())) return 0.0;
    return env_.crossings[static_cast<std::size_t>(i)].stripeWidth;
}

void SimLoopBridge::gasStationPose(int i, double& x, double& y) const {
    x = 0.0; y = 0.0;
    if (i < 0 || i >= static_cast<int>(env_.gasStations.size())) return;
    const world::GasStation& g = env_.gasStations[static_cast<std::size_t>(i)];
    x = g.x; y = g.y;
}

double SimLoopBridge::gasStationW(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.gasStations.size())) return 0.0;
    return env_.gasStations[static_cast<std::size_t>(i)].w;
}

double SimLoopBridge::gasStationD(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.gasStations.size())) return 0.0;
    return env_.gasStations[static_cast<std::size_t>(i)].d;
}

int SimLoopBridge::gasStationPumps(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.gasStations.size())) return 0;
    return env_.gasStations[static_cast<std::size_t>(i)].pumps;
}

const char* SimLoopBridge::gasStationName(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.gasStations.size())) return "";
    return env_.gasStations[static_cast<std::size_t>(i)].name.c_str();
}

void SimLoopBridge::curveInfo(int i, int& lane, double& s, double& radius,
                              double& bank, double& severity) const {
    lane = -1; s = 0.0; radius = 0.0; bank = 0.0; severity = 0.0;
    if (i < 0 || i >= static_cast<int>(env_.curves.size())) return;
    const world::CurveInfo& c = env_.curves[static_cast<std::size_t>(i)];
    lane = c.lane; s = c.s; radius = c.radius; bank = c.bank; severity = c.severity;
}

double SimLoopBridge::treeSway(int i, double wind01, double t) const {
    return world::treeSwayAngle(env_, i, wind01, t);
}

void SimLoopBridge::tollPose(int i, double& x, double& y,
                             double& yaw) const {
    if (i < 0 || i >= static_cast<int>(env_.tolls.size())) return;
    const world::Toll& t = env_.tolls[static_cast<std::size_t>(i)];
    const world::LaneSample smp = net_.sampleLane(t.lane, t.s);
    x = smp.x;
    y = smp.y;
    yaw = smp.heading;
}

double SimLoopBridge::tollRoadWidth(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.tolls.size())) return 0.0;
    const int lane = env_.tolls[static_cast<std::size_t>(i)].lane;
    if (lane < 0 || lane >= static_cast<int>(net_.lanes.size())) return 0.0;
    return net_.lanes[static_cast<std::size_t>(lane)].width;
}

const char* SimLoopBridge::tollName(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.tolls.size())) return "";
    return env_.tolls[static_cast<std::size_t>(i)].name.c_str();
}

void SimLoopBridge::flyoverWindow(int i, int& lane, double& s0, double& s1,
                                  double& h) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) return;
    const world::Flyover& f = env_.flyovers[static_cast<std::size_t>(i)];
    lane = f.lane;
    s0 = f.s0;
    s1 = f.s1;
    h = f.h;
}

void SimLoopBridge::flyoverCenter(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) return;
    const world::Flyover& f = env_.flyovers[static_cast<std::size_t>(i)];
    const world::LaneSample smp =
        net_.sampleLane(f.lane, 0.5 * (f.s0 + f.s1));
    x = smp.x;
    y = smp.y;
}

double SimLoopBridge::flyoverRamp(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) return 0.0;
    return world::flyoverRampLength(
        env_.flyovers[static_cast<std::size_t>(i)]);
}

const char* SimLoopBridge::flyoverName(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) return "";
    return env_.flyovers[static_cast<std::size_t>(i)].name.c_str();
}

const char* SimLoopBridge::flyoverStatus(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) return "";
    return env_.flyovers[static_cast<std::size_t>(i)].status.c_str();
}

const char* SimLoopBridge::flyoverMethod(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) return "";
    return env_.flyovers[static_cast<std::size_t>(i)].method.c_str();
}

const char* SimLoopBridge::flyoverConfidence(int i) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) return "";
    return env_.flyovers[static_cast<std::size_t>(i)].confidence.c_str();
}

void SimLoopBridge::flyoverRampFlags(int i, bool& rampIn, bool& rampOut) const {
    if (i < 0 || i >= static_cast<int>(env_.flyovers.size())) {
        rampIn = true;
        rampOut = true;
        return;
    }
    const auto& f = env_.flyovers[static_cast<std::size_t>(i)];
    rampIn = f.rampIn;
    rampOut = f.rampOut;
}

double SimLoopBridge::playerTireDeflectionM(int wheel) const {
    if (wheel < 0 || wheel >= 4) return 0.0;
    return tireDeflectM_[static_cast<std::size_t>(wheel)];
}

double SimLoopBridge::playerTireBulgeFrac(int wheel) const {
    if (wheel < 0 || wheel >= 4) return 0.0;
    return tireBulge_[static_cast<std::size_t>(wheel)];
}

double SimLoopBridge::playerTirePressureKpa(int axle) const {
    if (axle < 0 || axle >= 2) return 0.0;
    if (!withPlayer_) return 0.0;
    return player_.thermal[static_cast<std::size_t>(axle)].pressureKPa *
           std::clamp(tirePressureScale_, 0.40, 1.45);
}

void SimLoopBridge::setPlayerTirePressureScale(double scale) {
    if (std::isfinite(scale)) tirePressureScale_ = std::clamp(scale, 0.40, 1.45);
}

double SimLoopBridge::playerFiringHz() const { return playerFiringHz_; }

double SimLoopBridge::agentElevation(int i) const {
    if (i < 0 || i >= static_cast<int>(agents_.size())) return 0.0;
    const BridgeAgent& a = agents_[static_cast<std::size_t>(i)];
    if (net_.laneCount() <= 0) return 0.0;
    const world::LaneProjection pr =
        net_.projectToLane(a.agent.lane, a.st.x, a.st.y);
    return world::roadElevationAt(env_,net_,a.agent.lane,pr.s);
}

double SimLoopBridge::agentSlopeRad(int i) const {
    if (i < 0 || i >= static_cast<int>(agents_.size()) || net_.laneCount()<=0) return 0.0;
    const auto& a=agents_[static_cast<std::size_t>(i)];
    const auto p=net_.projectToLane(a.agent.lane,a.st.x,a.st.y);
    double slope=0.0;
    world::roadElevationAt(env_,net_,a.agent.lane,p.s,&slope);
    return slope;
}

double SimLoopBridge::terminalYaw(int i) const {
    if (i < 0 || i >= static_cast<int>(terminals_.size())) return 0.0;
    const world::Terminal& t =
        terminals_[static_cast<std::size_t>(i)];
    return net_.sampleLane(t.lane, 0.5 * (t.s0 + t.s1)).heading;
}

double SimLoopBridge::laneTone(int lane) const {
    if (lane < 0 || lane >= static_cast<int>(net_.laneCount()))
        return 0.0;
    return static_cast<double>(static_cast<int>(
        net_.lane(lane).tone));
}

// --- pedestrians + terminals (Phase 9 prep) ---------------------------------
void SimLoopBridge::pedPose(int i, double& x, double& y,
                            double& yaw) const {
    if (i < 0 || i >= static_cast<int>(peds_.size())) return;
    const world::Pedestrian& p = peds_[static_cast<std::size_t>(i)];
    x = p.x;
    y = p.y;
    yaw = p.yaw;
}

double SimLoopBridge::pedPhase(int i) const {
    if (i < 0 || i >= static_cast<int>(peds_.size())) return 0.0;
    return peds_[static_cast<std::size_t>(i)].phase;
}

void SimLoopBridge::terminalPose(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(terminals_.size())) return;
    const world::Terminal& t =
        terminals_[static_cast<std::size_t>(i)];
    const world::LaneSample smp =
        net_.sampleLane(t.lane, 0.5 * (t.s0 + t.s1));
    // Shelter and pedestrians share the traffic-side sidewalk; the crossing
    // remains on the carriageway (client uses terminalRoad).
    const world::Lane& ln = net_.lane(t.lane);
    const double sign = net_.trafficSide == world::TrafficSide::Left ? 1.0 : -1.0;
    const double lat = sign * (0.5 * ln.width + 3.0);
    x = smp.x - lat * std::sin(smp.heading);
    y = smp.y + lat * std::cos(smp.heading);
}

void SimLoopBridge::terminalRoad(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(terminals_.size())) return;
    const world::Terminal& t =
        terminals_[static_cast<std::size_t>(i)];
    const world::LaneSample smp =
        net_.sampleLane(t.lane, 0.5 * (t.s0 + t.s1));
    x = smp.x;
    y = smp.y;
}

void SimLoopBridge::terminalStop(int i, double& x, double& y) const {
    if (i < 0 || i >= static_cast<int>(terminals_.size())) return;
    const world::Terminal& t = terminals_[static_cast<std::size_t>(i)];
    const auto sm = net_.sampleLane(t.lane, 0.5 * (t.s0 + t.s1));
    const double lat = laneTravelOffset(t.lane);
    x = sm.x - std::sin(sm.heading) * lat;
    y = sm.y + std::cos(sm.heading) * lat;
}

double SimLoopBridge::terminalRadius(int i) const {
    if (i < 0 || i >= static_cast<int>(terminals_.size())) return 0.0;
    const world::Terminal& t =
        terminals_[static_cast<std::size_t>(i)];
    return 0.5 * (t.s1 - t.s0);
}

const char* SimLoopBridge::terminalName(int i) const {
    if (i < 0 || i >= static_cast<int>(terminals_.size())) return "";
    return terminals_[static_cast<std::size_t>(i)].name.c_str();
}

// --- career & fleet economy (Phase 8) ---------------------------------------
int SimLoopBridge::careerOfferId(int i) const {
    if (i < 0 || i >= careerOfferCount()) return 0;
    return career_.offers()[static_cast<std::size_t>(i)].id;
}

const char* SimLoopBridge::careerOfferCargo(int i) const {
    if (i < 0 || i >= careerOfferCount()) return "";
    return career_.offers()[static_cast<std::size_t>(i)].cargo.c_str();
}

double SimLoopBridge::careerOfferMassKg(int i) const {
    if (i < 0 || i >= careerOfferCount()) return 0.0;
    return career_.offers()[static_cast<std::size_t>(i)].massKg;
}

double SimLoopBridge::careerOfferValueEur(int i) const {
    if (i < 0 || i >= careerOfferCount()) return 0.0;
    return career_.offers()[static_cast<std::size_t>(i)].valueEur;
}

double SimLoopBridge::careerOfferDaysLeft(int i) const {
    if (i < 0 || i >= careerOfferCount()) return 0.0;
    const double left = career_.offers()[static_cast<std::size_t>(i)]
                            .expiresT -
                        t_;
    return std::max(0.0, left / career_.config().dayLengthS);
}

const char* SimLoopBridge::driverName(int i) const {
    if (i < 0 || i >= driverCount()) return "";
    return career_.roster()[static_cast<std::size_t>(i)].name.c_str();
}

double SimLoopBridge::driverSkill(int i) const {
    if (i < 0 || i >= driverCount()) return 0.0;
    return career_.roster()[static_cast<std::size_t>(i)].skill;
}

double SimLoopBridge::driverWageEurPerDay(int i) const {
    if (i < 0 || i >= driverCount()) return 0.0;
    return career_.roster()[static_cast<std::size_t>(i)].wageEurPerDay;
}

bool SimLoopBridge::driverHired(int i) const {
    if (i < 0 || i >= driverCount()) return false;
    return career_.roster()[static_cast<std::size_t>(i)].hired;
}

const char* SimLoopBridge::ledgerLabel(int i) const {
    if (i < 0 || i >= ledgerCount()) return "";
    return career_.ledger()[static_cast<std::size_t>(i)].label.c_str();
}

double SimLoopBridge::ledgerAmount(int i) const {
    if (i < 0 || i >= ledgerCount()) return 0.0;
    return career_.ledger()[static_cast<std::size_t>(i)].amount;
}

double SimLoopBridge::ledgerBalance(int i) const {
    if (i < 0 || i >= ledgerCount()) return 0.0;
    return career_.ledger()[static_cast<std::size_t>(i)].balance;
}

double SimLoopBridge::ledgerTime(int i) const {
    if (i < 0 || i >= ledgerCount()) return 0.0;
    return career_.ledger()[static_cast<std::size_t>(i)].t;
}

} // namespace aura::engine
