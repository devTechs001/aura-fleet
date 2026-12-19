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
#include <cmath>
#include <string>
#include <vector>

#include "aura/sim/vehicle_sim.hpp"
#include "aura/sim/road_suspension.hpp"
#include "aura/world/ambience.hpp"
#include "aura/world/audio_model.hpp"
#include "aura/world/camera_rig.hpp"
#include "aura/world/career.hpp"
#include "aura/world/pedestrians.hpp"
#include "aura/world/vehicle_rig.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "aura/world/cockpit.hpp"
#include "aura/world/daylight.hpp"
#include "aura/world/engine_bay.hpp"
#include "aura/world/environment.hpp"
#include "aura/world/ffb_model.hpp"
#include "aura/world/vehicle_body.hpp"
#include "aura/world/job_system.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/source_map_streamer.hpp"
#include "aura/world/traffic_ai.hpp"
#include "aura/world/weather.hpp"
#include "aura/world/regional_climate.hpp"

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
    // Map-independent vehicle bench: loads a real VehicleDef onto flat asphalt
    // at the origin with zero road network, buildings, terminals, or AI agents,
    // decoupling workshop/catalogue/inspection/telemetry from any city world.
    bool loadVehicleBench(const std::string& vehicleDefPath,
                          std::string& error);

    // Real source-map pack authority (e.g. data/generated/nairobi_upload_models_v1):
    // streams 2 km tiles, cross-tile OSM ways, 3D elevated bridges, source
    // buildings, and the Central Bus Station (way/125299163) directly in C++.
    bool loadSourceMap(const std::string& packDir,
                       const std::string& vehicleDefPath,
                       bool enableCentralStation,
                       int agentCount,
                       std::string& error);
    bool isSourceMapActive() const { return sourceMapActive_; }
    bool updateSourceMapWindow(std::string& error);
    const world::SourceMapStreamer& sourceMapStreamer() const {
        return sourceStreamer_;
    }

    // Shared coach departure, corridor relocation & left-hand multi-segment
    // autopilot (used identically by the native Godot app and browser preview).
    void departStation();
    void setAutopilotEnabled(bool enabled);
    bool autopilotEnabled() const { return autopilotEnabled_; }
    bool relocateToWorldPoint(double targetX, double targetY,
                              double fallbackYaw, bool snapToRoad,
                              std::string& error,
                              bool preferElevated = false);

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
    int agentLane(int i) const; // current lane index (vector order)
    int agentRedViolations(int i) const;

    // --- player -------------------------------------------------------------
    void setPlayerInputs(double throttle, double brake, double steer);
    // Test/shell escape hatch: set controls WITHOUT the smoothing ramp
    // (exact trajectories for collision/audio tests).
    void setPlayerInputsRaw(double throttle, double brake, double steer);
    double playerSpeed() const;
    double playerDistance() const;
    void playerPose(double& x, double& y, double& yaw) const;
    // Telemetry for 3D shells (Phase 7.9): road-wheel angle + rear wheel
    // angular velocity (wheel spin/roll animation).
    double playerSteerAngle() const { return player_.steerAngle; }
    double playerWheelOmega() const { return player_.omega[1]; }
    // Ground-truth rolling rate (rad/s): wheels roll with the GROUND,
    // not the clutch — launch no longer spins the tyres on the spot.
    double playerRollOmega() const {
        const double r = playerParams_.wheelRadius;
        return r > 0.05 ? player_.u / r : 0.0;
    }
    // Smoothed control state (tests + HUD).
    double smoothedThrottle() const { return smTh_; }
    double smoothedBrake() const { return smBr_; }
    double smoothedSteer() const { return smSt_; }
    // Drivetrain & chassis dynamics controls + telemetry.
    void setDriveControls(bool reverse, double retarder, bool diffLock);
    void setGearMode(int mode);   // -1=Reverse, 0=Neutral, 1=Auto D, 2=Manual M
    void setShiftMode(int mode);  // PowerShift program: 0 E, 1 C, 2 M
    int shiftMode() const;
    void toggleEpbc();            // ePBC auto park-brake on/off
    void shiftManualGear(int delta);
    int gearMode() const { return gearMode_; }
    int manualGear() const { return manualGear_; }
    int gearCount() const {
        return static_cast<int>(playerParams_.drivetrain.gearRatios.size());
    }
    bool playerReverse() const { return playerInputs_.reverse; }
    double playerRetarder() const { return playerInputs_.retarder; }
    bool playerDiffLock() const { return playerInputs_.diffLock; }
    double playerAx() const { return player_.ax; }
    double playerAy() const { return player_.ay; }
    double playerYawRate() const { return player_.r; }
    double playerWheelTorque() const { return player_.drivetrain.wheelTorque; }
    double playerFrontOmega() const { return player_.omega[0]; }
    double playerRearOmega() const { return player_.omega[1]; }
    double playerAxleLoadN(int axle) const {
        return (axle >= 0 && axle < 2) ? player_.lastFz[axle] : 0.0;
    }
    double playerSlipRatio(int axle) const {
        return (axle >= 0 && axle < 2) ? player_.lastKappa[axle] : 0.0;
    }
    double playerMaxRpm() const { return playerParams_.drivetrain.maxRpm; }
    double playerIdleRpm() const { return playerParams_.drivetrain.idleRpm; }
    double playerTrueRpm() const {
        return std::min(player_.drivetrain.rpm,
                        playerParams_.drivetrain.maxRpm * 1.04);
    }
    double playerLateralVel() const { return player_.v; }
    double playerMassKg() const { return playerParams_.mass; }
    double playerCgHeightM() const { return playerParams_.hcg; }
    double playerCgToFrontAxleM() const { return playerParams_.a; }
    double playerWheelRadiusM() const { return playerParams_.wheelRadius; }
    double playerWheelbaseM() const { return playerParams_.a + playerParams_.b; }
    double potholeJolt() const { return potholeJolt_; }

    // --- interactive cockpit (real mechanics) --------------------------------
    // Targets are applied at the next step; -1 = keep current.
    void setCockpitTargets(double doorL, double doorR, double winL, double winR,
                           int wiper, bool wiperAuto, bool toggleLights,
                           bool toggleHandbrake);
    const world::CockpitState& cockpit() const;
    const world::Dashboard& dashboard() const;

    // --- vehicle body (Phase 7): parts, dirt, paint --------------------------
    // Same protocol as the cockpit: targets latch (−1 = keep), toggles are
    // per-frame edges consumed by stepFrame().
    void setBodyTargets(double hood, double boot, double fuelFlap,
                        double batteryCover, bool toggleHood, bool toggleBoot,
                        bool toggleFuelFlap, bool toggleBatteryCover);
    const world::BodyState& body() const;
    double bodyPart(int part) const;      // 0..1 open fraction
    double bodyDirt() const;              // 0 clean .. 1 filthy
    int paintR() const;
    int paintG() const;
    int paintB() const;
    double paintMetallic() const;
    double paintRoughness() const;

    // --- engine bay (Phase 7): conditions, derate, mechanic session ---------
    double bayCondition(int part) const;  // 1 = new, 0 = failed
    double bayDerate() const;
    int garageSessionPart() const;
    double garageSessionProgress() const;
    double garageSessionSpentEur() const;

    // --- road surfaces + bridges (Phase 7.3) ---------------------------------
    // Lane the player is currently on (nearest-lane projection, per frame).
    int playerLane() const { return playerLane_; }
    // Surface under the player, blended with weather (dirt flips to mud).
    // type is static_cast<int>(world::SurfaceType).
    int surfaceType() const { return static_cast<int>(surface_.type); }
    double surfaceMu() const { return surface_.mu; }
    double surfaceDust() const { return surface_.dust; }
    double surfaceSpray() const { return surface_.spray; }
    bool onBridge() const;
    double rain01() const { return weather_.rain01; }
    double fog01() const { return weather_.fog01; }
    bool rainManual() const { return weather_.rainManual; }
    // Opt-in, authored regional weather. Selecting a region releases manual
    // overrides; subsequent manual rain/fog/snow/wind controls take precedence.
    void setRegionalClimate(const world::RegionalClimateConfig& cfg) {
        climateCfg_ = cfg;
        weather_.regionalActive = true;
        weather_.rainManual = weather_.fogManual = false;
        weather_.snowManual = weather_.windManual = false;
    }
    void disableRegionalClimate() { weather_.regionalActive = false; }
    bool regionalClimateActive() const { return weather_.regionalActive; }
    double airTemperatureC() const { return conditions_.temperatureC; }
    double surfaceWetness01() const { return weather_.surfaceWetness01; }
    const char* cloudRegime() const {
        return world::cloudRegime(weather_.rain01, weather_.snow01);
    }
    // Snow + wind (environment master plan 1.3/1.5).
    double snow01() const { return weather_.snow01; }
    double snowAccum01() const { return weather_.snowAccum01; }
    double wind01() const { return weather_.wind01; }
    void setWeatherSnow(double snow01) {
        if (!std::isfinite(snow01)) return;
        weather_.snow01 = std::clamp(snow01, 0.0, 1.0);
        weather_.snowManual = true;
        sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
        weather_.darkness01 = sky_.darkness;
    }
    void setScenarioSnow() { weather_.snowManual = false; }
    void setWind01(double wind01) {
        if (!std::isfinite(wind01)) return;
        weather_.wind01 = std::clamp(wind01, 0.0, 1.0);
        weather_.windManual = true;
    }
    int railEvents() const { return railEvents_; }

    // --- environment (Phase 7.4): trees, forests, rivers ---------------------
    int treeCount() const { return static_cast<int>(env_.trees.size()); }
    // World pose of tree `tree` (x, y) into the out params.
    void treePose(int tree, double& x, double& y) const;
    int terrainPatchCount() const { return static_cast<int>(env_.terrainPatches.size()); }
    const world::TerrainPatch* terrainPatch(int i) const {
        return i >= 0 && i < terrainPatchCount() ? &env_.terrainPatches[static_cast<std::size_t>(i)] : nullptr;
    }
    int treeKind(int tree) const;
    double treeRadius(int tree) const;
    int riverCount() const { return static_cast<int>(env_.rivers.size()); }
    // Flat [x0, y0, ...] flow polyline for river `river`.
    std::vector<double> riverPoly(int river) const;
    double riverWidth(int river) const;
    double riverFlowSpeed(int river) const;
    // Flowage state (master plan 1.2): depth, flood level and the
    // normalized current strength of river `river`.
    double riverDepth(int river) const;
    double riverFlood(int river) const;
    double riverFlowNorm(int river) const;
    double riverCurrentSpeed(int river) const;
    // Current under the player (0 when not in water): normalized strength
    // and local depth including flood rise.
    double playerRiverFlow01() const { return playerRiverFlow_; }
    double playerRiverDepth() const { return playerRiverDepth_; }
    // Regional road wear (master plan 3.1).
    int wearCount() const { return static_cast<int>(env_.roadWear.size()); }
    int wearLane(int i) const;
    double wearS0(int i) const;
    double wearS1(int i) const;
    double wearSeverity(int i) const;
    // Flat [x0, y0, ...] lane polyline across a wear zone window.
    std::vector<double> wearPoly(int i, double stepM = 8.0) const;
    int speedHumpCount() const { return static_cast<int>(env_.speedHumps.size()); }
    const world::SpeedHump* speedHump(int i) const {
        return i >= 0 && i < speedHumpCount() ? &env_.speedHumps[static_cast<std::size_t>(i)] : nullptr;
    }
    std::vector<double> speedHumpPoly(int i) const;
    double playerRoadWheelHeight(int corner) const {
        return corner >= 0 && corner < 4 ? roadWheelHeight_[static_cast<std::size_t>(corner)] : 0.0;
    }
    double playerRoadHeave() const { return roadSuspension_.heave; }
    double playerRoadPitch() const { return roadSuspension_.pitch; }
    int treeHits() const { return treeHits_; }
    bool waterContact() const { return waterContact_; }
    int waterEntries() const { return waterEntries_; }
    // Buildings (Phase 7.9b): city blocks + roadside structures.
    int buildingCount() const {
        return static_cast<int>(env_.buildings.size());
    }
    // Off-road terrain (Phase 7.9d).
    int mudCount() const {
        return static_cast<int>(env_.mudPatches.size());
    }
    void mudPose(int i, double& x, double& y) const;
    double mudRadius(int i) const;
    int fordCount() const { return static_cast<int>(env_.fords.size()); }
    int fordLane(int i) const;
    double fordS0(int i) const;
    double fordS1(int i) const;
    // Flat [x0, y0, ...] lane polyline across the ford window.
    std::vector<double> fordPoly(int i, double stepM = 3.0) const;
    int mudEntries() const { return mudEntries_; }
    int fordCrossings() const { return fordCrossings_; }
    void buildingPose(int i, double& x, double& y) const;
    void buildingDims(int i, double& w, double& h) const;
    int buildingFloors(int i) const;
    int buildingKind(int i) const;
    int buildingHits() const { return buildingHits_; }
    // Source prisms expose the exact collision ring and height to the shell.
    const world::Building* sourceBuilding(int i) const {
        if (i<0 || i>=buildingCount() || env_.buildings[i].footprint.empty()) return nullptr;
        return &env_.buildings[i];
    }

    // --- day/night (Phase 7.5) ----------------------------------------------
    double timeOfDayHours() const { return tod_.hours; }
    double timeOfDayDays() const { return tod_.days; }
    double darkness01() const { return sky_.darkness; }
    double sunElevation() const { return sky_.sunElevation; }
    bool geographicSunEnabled() const { return todCfg_.solar.enabled; }
    const world::SolarPosition& sunPosition() const { return sky_.solar; }
    double sunUtcOffsetHours() const { return todCfg_.solar.utcOffsetHours; }
    double visibility01() const { return sky_.visibility; }
    // Moon (master plan 1.5 / day-night): elevation, phase 0..1,
    // illuminated fraction and the soft night-light contribution.
    double moonElevation() const { return sky_.moonElevation; }
    double moonPhase() const { return sky_.moonPhase; }
    double moonIllum() const { return sky_.moonIllum; }
    double moonlight01() const { return sky_.moonlight01; }
    void moonColor(double out[3]) const {
        for (int i = 0; i < 3; ++i) out[i] = sky_.moon[i];
    }
    // Sky/sun/ambient RGB [0..1] into out[3] arrays (shell lighting rig).
    void skyColor(double out[3]) const;
    void sunColor(double out[3]) const;
    void ambientColor(double out[3]) const;
    double ambientEnergy() const { return sky_.ambientEnergy; }
    // Auto headlights on/off (default on; manual switch still overrides).
    void setHeadlightAuto(bool on);
    bool headlightAuto() const { return cockpit_.lightsAuto; }
    void setWeatherRain(double rain01) {
        if (!std::isfinite(rain01)) return;
        weather_.rain01 = std::clamp(rain01, 0.0, 1.0);
        weather_.rainManual = true;
        sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
        weather_.darkness01 = sky_.darkness;
    }
    // Resume the scripted delivery weather without resetting retained wetness.
    void setScenarioRain() { weather_.rainManual = false; }
    void setWeatherFog(double fog01) {
        if (!std::isfinite(fog01)) return;
        weather_.fog01 = std::clamp(fog01, 0.0, 1.0);
        weather_.fogManual = true;
        sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
        weather_.darkness01 = sky_.darkness;
    }
    void setTimeOfDay(double hours, double dayLengthS = -1.0) {
        if (!std::isfinite(hours)) return;
        tod_.hours = std::fmod(std::fmod(hours, 24.0) + 24.0, 24.0);
        if (std::isfinite(dayLengthS) && dayLengthS > 0.0 && dayLengthS <= 1e9)
            todCfg_.dayLengthS = dayLengthS;
        sky_ = world::computeSky(tod_, weather_.rain01, weather_.fog01, &todCfg_);
        weather_.darkness01 = sky_.darkness;
    }
    double dayLengthSeconds() const { return todCfg_.dayLengthS; }
    int streetlightCount() const {
        return static_cast<int>(env_.streetlights.size());
    }
    void streetlightPose(int i, double& x, double& y) const;
    int bridgeCount() const { return static_cast<int>(net_.bridges.size()); }
    void bridgeWindow(int i, int& lane, double& s0, double& s1) const;
    // static_cast<int>(world::SurfaceType) for a lane's base surface.
    int laneSurface(int lane) const;
    double laneWidth(int lane) const;
    bool leftHandTraffic() const { return net_.trafficSide == world::TrafficSide::Left; }
    double laneTravelOffset(int lane) const;
    int laneLanes(int lane) const; // sub-lane count (carriageway)
    // Flat [x0, y0, ...] deck polyline for bridge `bridge`.
    std::vector<double> bridgePoly(int bridge, double stepM = 8.0) const;
    // Flat rail polyline (side 0 = left, 1 = right).
    std::vector<double> bridgeRail(int bridge, int side,
                                   double stepM = 8.0) const;

    // --- environmental ambience (master plan 4) -----------------------------
    // Layered world soundscape gains 0..1, computed per frame from weather,
    // speed, time-of-day and proximity. Layer index: 0 wind, 1 rain,
    // 2 river, 3 forest, 4 city, 5 market, 6 snow.
    int ambienceLayerCount() const { return 7; }
    double ambienceLayer(int i) const;
    double ambienceTotal() const { return ambience_.total; }

    // --- terrain heightfield (master plan 1.4) ------------------------------
    bool hasTerrain() const { return terrain_.valid(); }
    int terrainCols() const { return terrain_.cols; }
    int terrainRows() const { return terrain_.rows; }
    double terrainCell() const { return terrain_.cell; }
    double terrainX0() const { return terrain_.x0; }
    double terrainY0() const { return terrain_.y0; }
    // Flat row-major elevation grid [m] for the shell mesh.
    std::vector<float> terrainHeights() const { return terrain_.h; }
    double terrainHeightAt(double x, double y) const {
        return terrain_.heightAt(x, y);
    }

    // --- audio + FFB ----------------------------------------------------------
    // Composed mix: engine/turbo/intake/clatter/gearWhine/skid/wind/wiper
    // from the player state + the road-noise layer from the surface under
    // the truck.
    world::AudioMix audioMix() const;
    double ffbTorque() const;

    // Audio event one-shots (Phase 7.6): short queue of gameplay sounds
    // (gear shifts, air brake, tree impact, rail graze, water entry,
    // blowout). Presentation-only (not in the state hash); the shell polls,
    // plays and clears.
    struct AudioEvent {
        std::string name;
        double intensity{1.0};
    };
    int audioEventCount() const;
    const char* audioEventName(int i) const;
    double audioEventIntensity(int i) const;
    void clearAudioEvents();

    // --- camera rig (Phase 7.7): sim-side camera state ------------------------
    // Composed from the player state + the surface roughness under it.
    world::CameraRigState cameraRig() const;
    // Vehicle class of the player ("truck" | "coach" | "bus" | "car") —
    // the shell picks cab models/sound sets from it.
    const std::string& playerClass() const { return playerClass_; }

    // --- body rig (Phase 7.8): casing + parts at attachment points ------------
    // Generic part introspection: the shell iterates parts and builds/poses
    // meshes from the body-frame anchors + live mechanical state.
    const char* vehicleDisplayName() const { return vehicleName_.c_str(); }
    double shellLength() const { return rig_.length; }
    double shellWidth() const { return rig_.width; }
    double shellHeight() const { return rig_.height; }
    const char* shellCasing() const { return rig_.casing.c_str(); }
    const char* axleLayout() const { return rig_.axleLayout.c_str(); }
    const char* cabinFlavour() const {
        return activeCabinFlavour_.empty() ? rig_.cabinFlavour.c_str()
                                           : activeCabinFlavour_.c_str();
    }
    const char* dashFlavour() const { return rig_.dashFlavour.c_str(); }
    const char* enginePosition() const { return rig_.enginePosition.c_str(); }
    const char* engineModel() const { return rig_.engineModel.c_str(); }
    const char* engineConfig() const { return rig_.engineConfig.c_str(); }
    int engineCylinders() const { return rig_.engineCylinders; }
    double engineDisplacement() const { return rig_.engineDisplacementL; }
    const char* chassisType() const { return rig_.chassisType.c_str(); }
    const char* suspensionType() const { return rig_.suspensionType.c_str(); }
    const char* hornStyle() const { return rig_.hornStyle.c_str(); }
    const char* engineVoice() const { return rig_.engineVoice.c_str(); }
    const char* brakeVoice() const { return rig_.brakeVoice.c_str(); }
    int vehicleHits() const { return vehicleHits_; }
    void careerCredit(double eur, const std::string& label) {
        if (eur > 0.0) career_.credit(eur, label, t_);
    }
    int seatCount() const { return rig_.seats; }
    int instrumentCount() const {
        return static_cast<int>(rig_.instruments.size());
    }
    const char* instrumentName(int i) const;
    int bodyPartCount() const { return static_cast<int>(rig_.parts.size()); }
    const char* bodyPartName(int i) const;
    const char* bodyPartKind(int i) const;
    const char* bodyPartAttach(int i) const;
    const char* bodyPartMaterial(int i) const;
    double bodyPartX(int i) const;
    double bodyPartY(int i) const;
    double bodyPartW(int i) const;
    double bodyPartH(int i) const;
    double bodyPartState(int i) const;
    bool bodyPartBroken(int i) const;
    double mirrorFold() const;
    double windscreenCrack() const;
    double holdOpen(int i) const;
    // Commands: hold targets latch (-1 keep); mirror fold toggles on call.
    void setHoldTarget(int i, double target);
    void toggleMirrorFold();
    // --- liveries (Phase 7.8b skin system, sim half) --------------------------
    // Skins are data (paint/accent/pattern/plate/company/price); setLivery
    // applies one to the paint. Presentation-only (never in the state hash).
    int liveryCount() const { return static_cast<int>(liveries_.size()); }
    const char* liveryName(int i) const;
    double liveryPrice(int i) const;
    int liveryColorAt(int i, int channel) const;
    const char* liveryPatternAt(int i) const;
    const char* liveryCabinAt(int i) const;
    void setLivery(int i);
    int liveryIndex() const { return livery_; }
    const char* liveryPattern() const { return liveryPattern_.c_str(); }
    const char* paintPlate() const { return plate_.c_str(); }
    const char* paintCompany() const { return company_.c_str(); }
    int paintAccentR() const { return accent_[0]; }
    int paintAccentG() const { return accent_[1]; }
    int paintAccentB() const { return accent_[2]; }

    // --- job ------------------------------------------------------------------
    int jobPhase() const;          // JobPhase as int
    double jobCargoKg() const;
    double jobMoneyEur() const;
    double jobFuelFrac() const;
    int jobEvents() const;
    // Garage upgrades (priced, garage-zone only): brakes / tyres / tune.
    bool buyUpgrade(int id);
    std::uint32_t jobUpgrades() const;

    // --- geometry exposure for shell rendering (Phase 6) ---
    int laneCount() const;
    // Flat [x0, y0, x1, y1, ...] centerline polyline for a lane.
    std::vector<double> lanePoly(int lane, double stepM = 25.0) const;
    // x, north, exact station, height; preserves every authored corner.
    std::vector<double> laneGeometry(int lane) const;
    double laneLength(int lane) const;
    int zoneCount() const;
    // static_cast<int>(world::ZoneType) for zone `zone`.
    int zoneType(int zone) const;
    // Flat centerline polyline for a service zone.
    std::vector<double> zonePoly(int zone, double stepM = 10.0) const;

    std::uint64_t stateHash() const;

private:
    world::RoadNetwork net_;
    world::Weather weather_;
    world::RegionalClimateConfig climateCfg_;
    world::RegionalConditions conditions_;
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
    world::CockpitMotion cockpitMotion_;
    world::BodyState body_;
    world::BodyCommands bodyCmds_;
    world::EngineBayState bay_;
    int playerLane_{0};
    world::SurfacePoint surface_{};
    int railEvents_{0};
    bool railContact_{false};
    world::EnvironmentWorld env_;
    int treeHits_{0};
    int buildingHits_{0};
    int vehicleHits_{0};
    double vehicleHitCooldown_{0.0};
    int mudEntries_{0};
    int fordCrossings_{0};
    bool mudContact_{false};
    int prevMudEntries_{0};
    int prevFordCrossings_{0};
    bool waterContact_{false};
    int waterEntries_{0};
    world::TimeOfDay tod_{};
    world::DaylightConfig todCfg_{};
    world::SkyState sky_{};
    world::TerrainField terrain_{};
    world::AmbienceState ambience_{};
    double playerRiverFlow_{0.0};
    double playerRiverDepth_{0.0};
    std::vector<AudioEvent> audioEvents_;
    int prevShifts_{0};
    double prevAbsU_{0.0};
    double lastBrake_{0.0};
    bool prevBlown_[2]{false, false};
    int prevTreeHits_{0};
    int prevBuildingHits_{0};
    int prevRailEvents_{0};
    int prevWaterEntries_{0};
    double prevBrake_{0.0};
    double prevThrottle_{0.0};
    double prevDoorL_{0.0};
    double prevDoorR_{0.0};
    bool prevHandbrake_{true}; // parked at spawn: handbrake pulled
    std::string vehicleName_;
    std::string playerClass_{"truck"};
    world::VehicleRig rig_{};
    world::RigCommands rigCmds_;
    world::RigView rigView_{};
    std::vector<rt::Livery> liveries_;
    int livery_{0};
    std::string liveryPattern_{"stripe"};
    std::string activeCabinFlavour_;
    std::string plate_;
    std::string company_;
    int accent_[3]{40, 44, 52};
    world::Dashboard dash_;
    world::JobSystem job_;
    world::JobConfig jobCfg_;
    double t_{0.0};

    // --- career & fleet economy (Phase 8) ----------------------------------
    // Career PERSISTS across loadWorld (vehicle switches keep the wallet,
    // roster, board and ownership). Job money mirrors into it every frame.
    world::Career career_;
    double prevJobMoney_{0.0};
    bool prevJobComplete_{false};

    // Controls smoothing (Phase 8.1): rate-limited pedals + steering.
    // Raw inputs arrive one-shot per frame; the smoothed state persists.
    double smTh_{0.0}, smBr_{0.0}, smSt_{0.0};
    double rawTh_{0.0}, rawBr_{0.0}, rawSt_{0.0}; // per-frame targets
    int gearMode_{1};   // -1=Reverse, 0=Neutral, 1=Auto D, 2=Manual M
    int manualGear_{1}; // 1..gearCount when gearMode_ == 2
    std::vector<world::Pedestrian> peds_;
    std::vector<world::Terminal> terminals_;
    int potholeHits_{0};
    bool potholeContact_{false};
    double potholeJolt_{0.0}; // decaying suspension jolt -> camera shake
    double lastImpactVn_{0.0}; // normal impact speed of the latest hit
    // Swept obstacle contact: previous settled position so each step's whole
    // displacement is tested (no tunneling through trunks/footprints).
    double contactPrevX_{0.0};
    double contactPrevY_{0.0};
    bool contactPrevInit_{false};
    sim::RoadSuspension roadSuspension_{};
    std::array<double, 4> roadWheelHeight_{};
    double playerElevation_{0.0};
    double playerSlopeRad_{0.0};
    double playerTerrainRollRad_{0.0};
    bool jointContact_{false};
    double tirePressureScale_{1.0};
    double tireDeflectM_[4]{0.018, 0.018, 0.018, 0.018};
    double tireBulge_[4]{0.08, 0.08, 0.08, 0.08};
    double engineLoad01_{0.12};
    double turboSpoolRpm_{18000.0};
    double exhaustBackpressure_{0.0};
    double wheelBumpImpulse_{0.0};
    double playerFiringHz_{0.0};

    world::SourceMapStreamer sourceStreamer_;
    bool sourceMapActive_{false};
    bool autopilotEnabled_{false};
    int autopilotLane_{-1};
    int autopilotNextLane_{-1};
    void stepNativeAutopilot(double frameDt);

public:
    SimLoopBridge() {
        // Starter fleet: a truck + a coach, each with its base livery.
        career_.grantVehicle("truck");
        career_.grantVehicle("coach");
        career_.grantLivery("truck/0");
        career_.grantLivery("coach/0");
    }

    // Wallet + clock.
    double careerBalance() const { return career_.balance(); }
    int careerDay() const { return career_.day(); }
    // Contract board.
    int careerOfferCount() const {
        return static_cast<int>(career_.offers().size());
    }
    int careerOfferId(int i) const;
    const char* careerOfferCargo(int i) const;
    double careerOfferMassKg(int i) const;
    double careerOfferValueEur(int i) const;
    double careerOfferDaysLeft(int i) const;
    bool careerAcceptOffer(int id) { return career_.acceptOffer(id); }
    bool careerHasPending() const { return career_.hasPending(); }
    // Drivers.
    int driverCount() const {
        return static_cast<int>(career_.roster().size());
    }
    const char* driverName(int i) const;
    double driverSkill(int i) const;
    double driverWageEurPerDay(int i) const;
    bool driverHired(int i) const;
    bool careerHire(int i) { return career_.hire(i); }
    // Ownership + purchases (prices come from the shell's tables).
    bool careerOwnsVehicle(const std::string& name) const {
        return career_.ownsVehicle(name);
    }
    bool careerBuyVehicle(const std::string& name, double price) {
        return career_.buyVehicle(name, price, t_);
    }
    bool careerOwnsLivery(const std::string& key) const {
        return career_.ownsLivery(key);
    }
    bool careerBuyLivery(const std::string& key, double price) {
        return career_.buyLivery(key, price, t_);
    }
    // Phase 9 infrastructure: potholes / tolls / flyovers / tones.
    int potholeCount() const {
        return static_cast<int>(env_.potholes.size());
    }
    void potholePose(int i, double& x, double& y) const;
    double potholeRadius(int i) const;
    double potholeDepth(int i) const;
    int potholeHits() const { return potholeHits_; }
    double playerElevation() const { return playerElevation_; }
    double playerSlopeRad() const { return playerSlopeRad_; }
    double playerTerrainRollRad() const { return playerTerrainRollRad_; }
    double agentElevation(int i) const;
    double agentSlopeRad(int i) const;

    // Pneumatic tyre deflection & pressure telemetry (0=FL, 1=FR, 2=RL, 3=RR).
    double playerWheelRadius() const { return playerParams_.wheelRadius; }
    double playerTireDeflectionM(int wheel) const;
    double playerTireBulgeFrac(int wheel) const;
    double playerTirePressureKpa(int axle) const;
    double playerNominalPressureKpa() const {
        return playerParams_.thermal[0].basePressureKPa;
    }
    void setPlayerTirePressureScale(double scale);
    double playerTirePressureScale() const { return tirePressureScale_; }

    // Node-based DSP Audio Graph physical parameters.
    double playerFiringHz() const;
    double playerEngineLoad() const { return engineLoad01_; }
    double playerTurboSpoolRpm() const { return turboSpoolRpm_; }
    double playerExhaustBackpressure() const { return exhaustBackpressure_; }
    double playerWheelBumpImpulse() const { return wheelBumpImpulse_; }
    double consumeWheelBumpImpulse() {
        const double v = wheelBumpImpulse_;
        wheelBumpImpulse_ = 0.0;
        return v;
    }

    int tollCount() const { return static_cast<int>(env_.tolls.size()); }
    void tollPose(int i, double& x, double& y, double& yaw) const;
    const char* tollName(int i) const;
    double tollRoadWidth(int i) const;
    int flyoverCount() const {
        return static_cast<int>(env_.flyovers.size());
    }
    void flyoverWindow(int i, int& lane, double& s0, double& s1,
                       double& h) const;
    double flyoverRamp(int i) const;
    const char* flyoverName(int i) const;
    const char* flyoverStatus(int i) const;
    const char* flyoverMethod(int i) const;
    const char* flyoverConfidence(int i) const;
    void flyoverRampFlags(int i, bool& rampIn, bool& rampOut) const;
    void flyoverCenter(int i, double& x, double& y) const;
    double terminalYaw(int i) const;
    void terminalRoad(int i, double& x, double& y) const;
    void terminalStop(int i, double& x, double& y) const;
    int siteCount() const { return static_cast<int>(env_.sites.size()); }
    void sitePose(int i, double& x, double& y, double& yaw) const;
    double siteLength(int i) const;
    const char* siteName(int i) const;
    // Crossings: pedestrian zebra crossings.
    int crossingCount() const { return static_cast<int>(env_.crossings.size()); }
    void crossingWindow(int i, int& lane, double& s0, double& s1) const;
    double crossingStripeWidth(int i) const;
    // Gas stations: roadside fuel stops.
    int gasStationCount() const {
        return static_cast<int>(env_.gasStations.size());
    }
    void gasStationPose(int i, double& x, double& y) const;
    double gasStationW(int i) const;
    double gasStationD(int i) const;
    int gasStationPumps(int i) const;
    const char* gasStationName(int i) const;
    // Curves: corner/curve bank cache.
    int curveCount() const { return static_cast<int>(env_.curves.size()); }
    void curveInfo(int i, int& lane, double& s, double& radius,
                   double& bank, double& severity) const;
    // Tree wind-sway: per-tree sway angle at time t.
    double treeSway(int i, double wind01, double t) const;
    int treeSwayCount() const {
        return static_cast<int>(env_.treeSwayPhase.size());
    }
    // Traffic lights: group count, phase (0 green 1 amber 2 red), posts.
    int tlGroupCount() const;
    int tlPhase(int g) const;
    int tlPostCount() const;
    void tlPost(int i, double& x, double& y, double& yaw, int& group) const;
    int tlPostLane(int i) const; // lane index of post i (tests)
    const world::EnvironmentWorld& envForTest() const { return env_; }
    const world::RoadNetwork& roadNetworkForTest() const { return net_; }
    void zoneForTest(int i, int& lane, double& s0, double& s1) const;
    double laneTone(int lane) const;
    double roadElevation(int lane, double station) const {
        return world::roadElevationAt(env_, net_, lane, station);
    } // LaneTone: 0 std, 1 dark, 2 rural
    double groundElevation(int lane, double station) const {
        return world::groundElevationAt(env_, lane, station);
    }
    bool hasLaneGround() const { return !env_.laneGround.empty(); }
    double groundDatumM() const { return env_.groundDatumM; }
    int tunnelCount() const { return static_cast<int>(env_.tunnels.size()); }
    const world::TunnelInfo* tunnel(int i) const {
        if (i < 0 || i >= static_cast<int>(env_.tunnels.size())) return nullptr;
        return &env_.tunnels[static_cast<std::size_t>(i)];
    }

    // Pedestrians + terminals (Phase 9 prep).
    int pedCount() const {
        return static_cast<int>(peds_.size());
    }
    void pedPose(int i, double& x, double& y, double& yaw) const;
    double pedPhase(int i) const;
    int terminalCount() const {
        return static_cast<int>(terminals_.size());
    }
    void terminalPose(int i, double& x, double& y) const;
    double terminalRadius(int i) const;
    const char* terminalName(int i) const;
    // Ledger (newest first).
    int ledgerCount() const {
        return static_cast<int>(career_.ledger().size());
    }
    const char* ledgerLabel(int i) const;
    double ledgerAmount(int i) const;
    double ledgerBalance(int i) const;
    double ledgerTime(int i) const;
};

} // namespace aura::engine
