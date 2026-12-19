// Phase-6 vertical slice: Godot 4.6 GDExtension shim around SimLoopBridge v2
// (playable job loop + interactive cockpit + dashboard/audio/FFB signals).
// Thin by design: all logic lives in the engine-agnostic bridge (headless-
// tested); this class only adapts types and registers with ClassDB.
#include <godot_cpp/classes/node.hpp>
#include <godot_cpp/classes/project_settings.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/godot.hpp>
#include <godot_cpp/variant/array.hpp>
#include <godot_cpp/variant/dictionary.hpp>
#include <godot_cpp/variant/packed_string_array.hpp>
#include <godot_cpp/variant/packed_vector2_array.hpp>
#include <godot_cpp/variant/packed_vector3_array.hpp>
#include <godot_cpp/variant/utility_functions.hpp>
#include <godot_cpp/variant/variant.hpp>

#include "aura/world/surfaces.hpp"

#include "engine/godot/aura_bridge.hpp"

namespace godot {

class AuraSimLoop : public Node {
    GDCLASS(AuraSimLoop, Node)

private:
    aura::engine::SimLoopBridge bridge_;
    // No bundled demo world: the host must explicitly supply a source-city build.
    String worldPath;
    String vehicleDefPath = "res://data/vehicles/mercedes_tourismo.json";
    int agentCount = 0; // No legacy AI fleet in a source-city host.
    bool loaded = false;

    bool validIndex(int i) const {
        return i >= 0 && i < bridge_.agentCount();
    }

protected:
    static void _bind_methods() {
        // lifecycle
        ClassDB::bind_method(D_METHOD("set_world_path", "path"),
                             &AuraSimLoop::setWorldPath);
        ClassDB::bind_method(D_METHOD("set_vehicle_def_path", "path"),
                             &AuraSimLoop::setVehicleDefPath);
        ClassDB::bind_method(D_METHOD("load_world"), &AuraSimLoop::loadWorld);
        // world geometry (top-down rendering)
        ClassDB::bind_method(D_METHOD("get_lane_count"),
                             &AuraSimLoop::getLaneCount);
        ClassDB::bind_method(D_METHOD("get_lane_poly", "lane"),
                             &AuraSimLoop::getLanePoly);
        ClassDB::bind_method(D_METHOD("get_zone_count"),
                             &AuraSimLoop::getZoneCount);
        ClassDB::bind_method(D_METHOD("get_zone_type", "zone"),
                             &AuraSimLoop::getZoneType);
        ClassDB::bind_method(D_METHOD("get_zone_poly", "zone"),
                             &AuraSimLoop::getZonePoly);
        // road surfaces + bridges (Phase 7.3)
        ClassDB::bind_method(D_METHOD("get_lane_surface", "lane"),
                             &AuraSimLoop::getLaneSurface);
        ClassDB::bind_method(D_METHOD("get_player_lane"),
                             &AuraSimLoop::getPlayerLane);
        ClassDB::bind_method(D_METHOD("get_surface_type"),
                             &AuraSimLoop::getSurfaceType);
        ClassDB::bind_method(D_METHOD("get_surface_name"),
                             &AuraSimLoop::getSurfaceName);
        ClassDB::bind_method(D_METHOD("get_surface_mu"),
                             &AuraSimLoop::getSurfaceMu);
        ClassDB::bind_method(D_METHOD("get_surface_dust"),
                             &AuraSimLoop::getSurfaceDust);
        ClassDB::bind_method(D_METHOD("get_surface_spray"),
                             &AuraSimLoop::getSurfaceSpray);
        ClassDB::bind_method(D_METHOD("is_on_bridge"),
                             &AuraSimLoop::isOnBridge);
        ClassDB::bind_method(D_METHOD("get_rail_events"),
                             &AuraSimLoop::getRailEvents);
        ClassDB::bind_method(D_METHOD("get_bridge_count"),
                             &AuraSimLoop::getBridgeCount);
        ClassDB::bind_method(D_METHOD("get_bridge_poly", "bridge"),
                             &AuraSimLoop::getBridgePoly);
        ClassDB::bind_method(D_METHOD("get_bridge_rail", "bridge", "side"),
                             &AuraSimLoop::getBridgeRail);
        // environment (Phase 7.4): trees, rivers, water
        ClassDB::bind_method(D_METHOD("get_tree_count"),
                             &AuraSimLoop::getTreeCount);
        ClassDB::bind_method(D_METHOD("get_tree_pose", "tree"),
                             &AuraSimLoop::getTreePose);
        ClassDB::bind_method(D_METHOD("get_tree_kind", "tree"),
                             &AuraSimLoop::getTreeKind);
        ClassDB::bind_method(D_METHOD("get_river_count"),
                             &AuraSimLoop::getRiverCount);
        ClassDB::bind_method(D_METHOD("get_river_poly", "river"),
                             &AuraSimLoop::getRiverPoly);
        ClassDB::bind_method(D_METHOD("get_tree_hits"),
                             &AuraSimLoop::getTreeHits);
        ClassDB::bind_method(D_METHOD("is_in_water"),
                             &AuraSimLoop::isInWater);
        ClassDB::bind_method(D_METHOD("get_water_entries"),
                             &AuraSimLoop::getWaterEntries);
        // day/night (Phase 7.5)
        ClassDB::bind_method(D_METHOD("get_time_of_day"),
                             &AuraSimLoop::getTimeOfDay);
        ClassDB::bind_method(D_METHOD("get_darkness"),
                             &AuraSimLoop::getDarkness);
        ClassDB::bind_method(D_METHOD("get_sun_elevation"),
                             &AuraSimLoop::getSunElevation);
        ClassDB::bind_method(D_METHOD("get_visibility"),
                             &AuraSimLoop::getVisibility);
        ClassDB::bind_method(D_METHOD("get_sky_color"),
                             &AuraSimLoop::getSkyColor);
        ClassDB::bind_method(D_METHOD("get_sun_color"),
                             &AuraSimLoop::getSunColor);
        ClassDB::bind_method(D_METHOD("get_ambient_color"),
                             &AuraSimLoop::getAmbientColor);
        ClassDB::bind_method(D_METHOD("get_ambient_energy"),
                             &AuraSimLoop::getAmbientEnergy);
        ClassDB::bind_method(D_METHOD("set_headlight_auto", "on"),
                             &AuraSimLoop::setHeadlightAuto);
        ClassDB::bind_method(D_METHOD("is_headlight_auto"),
                             &AuraSimLoop::isHeadlightAuto);
        ClassDB::bind_method(D_METHOD("get_streetlight_count"),
                             &AuraSimLoop::getStreetlightCount);
        ClassDB::bind_method(D_METHOD("get_streetlight_pose", "index"),
                             &AuraSimLoop::getStreetlightPose);
        // buildings (Phase 7.9b)
        ClassDB::bind_method(D_METHOD("get_career_balance"),
                             &AuraSimLoop::getCareerBalance);
        ClassDB::bind_method(D_METHOD("get_career_day"),
                             &AuraSimLoop::getCareerDay);
        ClassDB::bind_method(D_METHOD("get_driver_count"),
                             &AuraSimLoop::getDriverCount);
        ClassDB::bind_method(D_METHOD("is_driver_hired", "index"),
                             &AuraSimLoop::isDriverHired);
        ClassDB::bind_method(D_METHOD("hire_driver", "index"),
                             &AuraSimLoop::hireDriver);
        ClassDB::bind_method(D_METHOD("get_mud_count"),
                             &AuraSimLoop::getMudCount);
        ClassDB::bind_method(D_METHOD("get_mud_pose", "index"),
                             &AuraSimLoop::getMudPose);
        ClassDB::bind_method(D_METHOD("get_mud_radius", "index"),
                             &AuraSimLoop::getMudRadius);
        ClassDB::bind_method(D_METHOD("get_lane_width", "lane"),
                             &AuraSimLoop::getLaneWidth);
        ClassDB::bind_method(D_METHOD("get_lane_lanes", "lane"),
                             &AuraSimLoop::getLaneLanes);
        ClassDB::bind_method(D_METHOD("get_building_count"),
                             &AuraSimLoop::getBuildingCount);
        ClassDB::bind_method(D_METHOD("get_building_pose", "index"),
                             &AuraSimLoop::getBuildingPose);
        ClassDB::bind_method(D_METHOD("get_building_dims", "index"),
                             &AuraSimLoop::getBuildingDims);
        ClassDB::bind_method(D_METHOD("get_building_kind", "index"),
                             &AuraSimLoop::getBuildingKind);
        ClassDB::bind_method(D_METHOD("get_building_floors", "index"),
                             &AuraSimLoop::getBuildingFloors);
        // audio flavours (Phase 7.6): layered mix + event one-shots
        ClassDB::bind_method(D_METHOD("get_audio_harmonic", "k"),
                             &AuraSimLoop::getAudioHarmonic);
        ClassDB::bind_method(D_METHOD("get_turbo_gain"),
                             &AuraSimLoop::getTurboGain);
        ClassDB::bind_method(D_METHOD("get_intake_gain"),
                             &AuraSimLoop::getIntakeGain);
        ClassDB::bind_method(D_METHOD("get_clatter_gain"),
                             &AuraSimLoop::getClatterGain);
        ClassDB::bind_method(D_METHOD("get_gear_whine_hz"),
                             &AuraSimLoop::getGearWhineHz);
        ClassDB::bind_method(D_METHOD("get_gear_whine_gain"),
                             &AuraSimLoop::getGearWhineGain);
        ClassDB::bind_method(D_METHOD("get_road_noise_gain"),
                             &AuraSimLoop::getRoadNoiseGain);
        ClassDB::bind_method(D_METHOD("get_road_noise_roughness"),
                             &AuraSimLoop::getRoadNoiseRoughness);
        ClassDB::bind_method(D_METHOD("get_audio_event_count"),
                             &AuraSimLoop::getAudioEventCount);
        ClassDB::bind_method(D_METHOD("get_audio_event_name", "index"),
                             &AuraSimLoop::getAudioEventName);
        ClassDB::bind_method(D_METHOD("get_audio_event_intensity", "index"),
                             &AuraSimLoop::getAudioEventIntensity);
        ClassDB::bind_method(D_METHOD("clear_audio_events"),
                             &AuraSimLoop::clearAudioEvents);
        // camera rig (Phase 7.7)
        ClassDB::bind_method(D_METHOD("get_camera_sway"),
                             &AuraSimLoop::getCameraSway);
        ClassDB::bind_method(D_METHOD("get_camera_fov_add"),
                             &AuraSimLoop::getCameraFovAdd);
        ClassDB::bind_method(D_METHOD("get_camera_lookahead_yaw"),
                             &AuraSimLoop::getCameraLookAheadYaw);
        ClassDB::bind_method(D_METHOD("get_camera_pitch_bob"),
                             &AuraSimLoop::getCameraPitchBob);
        ClassDB::bind_method(D_METHOD("get_camera_roll_sway"),
                             &AuraSimLoop::getCameraRollSway);
        ClassDB::bind_method(D_METHOD("get_camera_shake"),
                             &AuraSimLoop::getCameraShake);
        ClassDB::bind_method(D_METHOD("get_player_class"),
                             &AuraSimLoop::getPlayerClass);
        // body rig (Phase 7.8 + casing/cabin/dash flavours)
        ClassDB::bind_method(D_METHOD("get_vehicle_display_name"),
                             &AuraSimLoop::getVehicleDisplayName);
        ClassDB::bind_method(D_METHOD("get_shell_length"),
                             &AuraSimLoop::getShellLength);
        ClassDB::bind_method(D_METHOD("get_shell_width"),
                             &AuraSimLoop::getShellWidth);
        ClassDB::bind_method(D_METHOD("get_shell_height"),
                             &AuraSimLoop::getShellHeight);
        ClassDB::bind_method(D_METHOD("get_shell_casing"),
                             &AuraSimLoop::getShellCasing);
        ClassDB::bind_method(D_METHOD("get_axle_layout"),
                             &AuraSimLoop::getAxleLayout);
        ClassDB::bind_method(D_METHOD("get_cabin_flavour"),
                             &AuraSimLoop::getCabinFlavour);
        ClassDB::bind_method(D_METHOD("get_dash_flavour"),
                             &AuraSimLoop::getDashFlavour);
        ClassDB::bind_method(D_METHOD("get_livery_pattern"),
                             &AuraSimLoop::getLiveryPattern);
        ClassDB::bind_method(D_METHOD("get_engine_position"),
                             &AuraSimLoop::getEnginePosition);
        ClassDB::bind_method(D_METHOD("get_engine_model"),
                             &AuraSimLoop::getEngineModel);
        ClassDB::bind_method(D_METHOD("get_engine_config"),
                             &AuraSimLoop::getEngineConfig);
        ClassDB::bind_method(D_METHOD("get_chassis_type"),
                             &AuraSimLoop::getChassisType);
        ClassDB::bind_method(D_METHOD("get_suspension_type"),
                             &AuraSimLoop::getSuspensionType);
        ClassDB::bind_method(D_METHOD("set_drive_controls", "reverse",
                                      "retarder", "diff_lock"),
                             &AuraSimLoop::setDriveControls);
        ClassDB::bind_method(D_METHOD("set_gear_mode", "mode"),
                             &AuraSimLoop::setGearMode);
        ClassDB::bind_method(D_METHOD("shift_manual_gear", "delta"),
                             &AuraSimLoop::shiftManualGear);
        ClassDB::bind_method(D_METHOD("get_engine_displacement"),
                             &AuraSimLoop::getEngineDisplacement);
        ClassDB::bind_method(D_METHOD("get_seat_count"),
                             &AuraSimLoop::getSeatCount);
        ClassDB::bind_method(D_METHOD("get_instrument_count"),
                             &AuraSimLoop::getInstrumentCount);
        ClassDB::bind_method(D_METHOD("get_instrument_name", "index"),
                             &AuraSimLoop::getInstrumentName);
        ClassDB::bind_method(D_METHOD("get_body_part_count"),
                             &AuraSimLoop::getBodyPartCount);
        ClassDB::bind_method(D_METHOD("get_body_part_name", "index"),
                             &AuraSimLoop::getBodyPartName);
        ClassDB::bind_method(D_METHOD("get_body_part_kind", "index"),
                             &AuraSimLoop::getBodyPartKind);
        ClassDB::bind_method(D_METHOD("get_body_part_attach", "index"),
                             &AuraSimLoop::getBodyPartAttach);
        ClassDB::bind_method(D_METHOD("get_body_part_material", "index"),
                             &AuraSimLoop::getBodyPartMaterial);
        ClassDB::bind_method(D_METHOD("get_body_part_x", "index"),
                             &AuraSimLoop::getBodyPartX);
        ClassDB::bind_method(D_METHOD("get_body_part_y", "index"),
                             &AuraSimLoop::getBodyPartY);
        ClassDB::bind_method(D_METHOD("get_body_part_w", "index"),
                             &AuraSimLoop::getBodyPartW);
        ClassDB::bind_method(D_METHOD("get_body_part_h", "index"),
                             &AuraSimLoop::getBodyPartH);
        ClassDB::bind_method(D_METHOD("get_body_part_state", "index"),
                             &AuraSimLoop::getBodyPartState);
        ClassDB::bind_method(D_METHOD("get_body_part_broken", "index"),
                             &AuraSimLoop::getBodyPartBroken);
        ClassDB::bind_method(D_METHOD("get_mirror_fold"),
                             &AuraSimLoop::getMirrorFold);
        ClassDB::bind_method(D_METHOD("get_windscreen_crack"),
                             &AuraSimLoop::getWindscreenCrack);
        ClassDB::bind_method(D_METHOD("get_hold_open", "index"),
                             &AuraSimLoop::getHoldOpen);
        ClassDB::bind_method(D_METHOD("set_hold_target", "index", "target"),
                             &AuraSimLoop::setHoldTarget);
        ClassDB::bind_method(D_METHOD("toggle_mirror_fold"),
                             &AuraSimLoop::toggleMirrorFold);
        ClassDB::bind_method(D_METHOD("step_seconds", "dt"),
                             &AuraSimLoop::stepSeconds);
        // player
        ClassDB::bind_method(
            D_METHOD("set_player_inputs", "throttle", "brake", "steer"),
            &AuraSimLoop::setPlayerInputs);
        ClassDB::bind_method(D_METHOD("get_player_speed"),
                             &AuraSimLoop::getPlayerSpeed);
        ClassDB::bind_method(D_METHOD("get_player_position"),
                             &AuraSimLoop::getPlayerPosition);
        ClassDB::bind_method(D_METHOD("get_player_yaw"),
                             &AuraSimLoop::getPlayerYaw);
        // interactive cockpit (real mechanics)
        ClassDB::bind_method(
            D_METHOD("cockpit_door", "side", "open"), &AuraSimLoop::cockpitDoor);
        ClassDB::bind_method(
            D_METHOD("cockpit_window", "side", "open"),
            &AuraSimLoop::cockpitWindow);
        ClassDB::bind_method(D_METHOD("cockpit_wiper", "level"),
                             &AuraSimLoop::cockpitWiper);
        ClassDB::bind_method(D_METHOD("cockpit_wiper_auto"),
                             &AuraSimLoop::cockpitWiperAuto);
        ClassDB::bind_method(D_METHOD("cockpit_toggle_lights"),
                             &AuraSimLoop::cockpitToggleLights);
        ClassDB::bind_method(D_METHOD("cockpit_toggle_handbrake"),
                             &AuraSimLoop::cockpitToggleHandbrake);
        ClassDB::bind_method(D_METHOD("get_cockpit_door", "side"),
                             &AuraSimLoop::getCockpitDoor);
        ClassDB::bind_method(D_METHOD("get_cockpit_window", "side"),
                             &AuraSimLoop::getCockpitWindow);
        ClassDB::bind_method(D_METHOD("get_cockpit_wiper"),
                             &AuraSimLoop::getCockpitWiper);
        // vehicle body (Phase 7): real parts, dirt, paint
        ClassDB::bind_method(D_METHOD("body_part", "part", "open"),
                             &AuraSimLoop::bodyPart);
        ClassDB::bind_method(D_METHOD("body_toggle", "part"),
                             &AuraSimLoop::bodyToggle);
        ClassDB::bind_method(D_METHOD("get_body_part", "part"),
                             &AuraSimLoop::getBodyPart);
        ClassDB::bind_method(D_METHOD("get_body_dirt"),
                             &AuraSimLoop::getBodyDirt);
        ClassDB::bind_method(D_METHOD("get_paint_color"),
                             &AuraSimLoop::getPaintColor);
        ClassDB::bind_method(D_METHOD("get_paint_metallic"),
                             &AuraSimLoop::getPaintMetallic);
        ClassDB::bind_method(D_METHOD("get_paint_roughness"),
                             &AuraSimLoop::getPaintRoughness);
        // engine bay (Phase 7): conditions + mechanic session
        ClassDB::bind_method(D_METHOD("get_bay_condition", "part"),
                             &AuraSimLoop::getBayCondition);
        ClassDB::bind_method(D_METHOD("get_bay_derate"),
                             &AuraSimLoop::getBayDerate);
        ClassDB::bind_method(D_METHOD("get_garage_part"),
                             &AuraSimLoop::getGaragePart);
        ClassDB::bind_method(D_METHOD("get_garage_progress"),
                             &AuraSimLoop::getGarageProgress);
        ClassDB::bind_method(D_METHOD("get_garage_spent"),
                             &AuraSimLoop::getGarageSpent);
        // dashboard
        ClassDB::bind_method(D_METHOD("get_dash_speed"),
                             &AuraSimLoop::getDashSpeed);
        ClassDB::bind_method(D_METHOD("get_dash_rpm"), &AuraSimLoop::getDashRpm);
        ClassDB::bind_method(D_METHOD("get_dash_gear"),
                             &AuraSimLoop::getDashGear);
        ClassDB::bind_method(D_METHOD("get_dash_fuel"),
                             &AuraSimLoop::getDashFuel);
        ClassDB::bind_method(D_METHOD("get_dash_door_ajar"),
                             &AuraSimLoop::getDashDoorAjar);
        ClassDB::bind_method(D_METHOD("get_dash_lights"),
                             &AuraSimLoop::getDashLights);
        ClassDB::bind_method(D_METHOD("get_dash_handbrake"),
                             &AuraSimLoop::getDashHandbrake);
        ClassDB::bind_method(D_METHOD("get_dash_blown_front"),
                             &AuraSimLoop::getDashBlownFront);
        ClassDB::bind_method(D_METHOD("get_dash_blown_rear"),
                             &AuraSimLoop::getDashBlownRear);
        ClassDB::bind_method(D_METHOD("get_dash_engine_warning"),
                             &AuraSimLoop::getDashEngineWarning);
        // audio + FFB
        ClassDB::bind_method(D_METHOD("get_audio_firing_hz"),
                             &AuraSimLoop::getAudioFiringHz);
        ClassDB::bind_method(D_METHOD("get_audio_load"),
                             &AuraSimLoop::getAudioLoad);
        ClassDB::bind_method(D_METHOD("get_audio_skid"),
                             &AuraSimLoop::getAudioSkid);
        ClassDB::bind_method(D_METHOD("get_audio_wind"),
                             &AuraSimLoop::getAudioWind);
        ClassDB::bind_method(D_METHOD("get_audio_wiper_hz"),
                             &AuraSimLoop::getAudioWiperHz);
        ClassDB::bind_method(D_METHOD("get_ffb_torque"),
                             &AuraSimLoop::getFfbTorque);
        // job
        ClassDB::bind_method(D_METHOD("get_job_phase"),
                             &AuraSimLoop::getJobPhase);
        ClassDB::bind_method(D_METHOD("get_job_cargo_kg"),
                             &AuraSimLoop::getJobCargoKg);
        ClassDB::bind_method(D_METHOD("get_job_money"),
                             &AuraSimLoop::getJobMoney);
        ClassDB::bind_method(D_METHOD("get_job_fuel"),
                             &AuraSimLoop::getJobFuel);
        ClassDB::bind_method(D_METHOD("get_job_events"),
                             &AuraSimLoop::getJobEvents);
        // AI traffic
        ClassDB::bind_method(D_METHOD("get_agent_count"),
                             &AuraSimLoop::getAgentCount);
        ClassDB::bind_method(D_METHOD("get_agent_position", "index"),
                             &AuraSimLoop::getAgentPosition);
        ClassDB::bind_method(D_METHOD("get_agent_speed", "index"),
                             &AuraSimLoop::getAgentSpeed);
        ClassDB::bind_method(D_METHOD("get_agent_distance", "index"),
                             &AuraSimLoop::getAgentDistance);
        ClassDB::bind_method(D_METHOD("get_state_hash"),
                             &AuraSimLoop::getStateHash);
        // real source-map tile streaming & shared C++ coach departure/autopilot
        ClassDB::bind_method(
            D_METHOD("load_source_map", "pack_dir", "vehicle_path",
                     "enable_central_station", "agent_count"),
            &AuraSimLoop::loadSourceMap);
        ClassDB::bind_method(D_METHOD("is_source_map_active"),
                             &AuraSimLoop::isSourceMapActive);
        ClassDB::bind_method(D_METHOD("get_active_tile_ids"),
                             &AuraSimLoop::getActiveTileIds);
        ClassDB::bind_method(D_METHOD("get_current_cell_x"),
                             &AuraSimLoop::getCurrentCellX);
        ClassDB::bind_method(D_METHOD("get_current_cell_y"),
                             &AuraSimLoop::getCurrentCellY);
        ClassDB::bind_method(D_METHOD("get_tile_buildings", "tile_id"),
                             &AuraSimLoop::getTileBuildings);
        ClassDB::bind_method(D_METHOD("get_tile_roads", "tile_id"),
                             &AuraSimLoop::getTileRoads);
        ClassDB::bind_method(D_METHOD("get_tile_roadside_features", "tile_id"),
                             &AuraSimLoop::getTileRoadsideFeatures);
        ClassDB::bind_method(D_METHOD("get_elevated_bridges"),
                             &AuraSimLoop::getElevatedBridges);
        ClassDB::bind_method(D_METHOD("get_signal_poles"),
                             &AuraSimLoop::getSignalPoles);
        ClassDB::bind_method(D_METHOD("get_road_signs"),
                             &AuraSimLoop::getRoadSigns);
        ClassDB::bind_method(D_METHOD("get_road_works_stats"),
                             &AuraSimLoop::getRoadWorksStats);
        ClassDB::bind_method(D_METHOD("get_central_station_spec"),
                             &AuraSimLoop::getCentralStationSpec);
        ClassDB::bind_method(D_METHOD("depart_station"),
                             &AuraSimLoop::departStation);
        ClassDB::bind_method(D_METHOD("set_autopilot_enabled", "enabled"),
                             &AuraSimLoop::setAutopilotEnabled);
        ClassDB::bind_method(D_METHOD("is_autopilot_enabled"),
                             &AuraSimLoop::isAutopilotEnabled);
        ClassDB::bind_method(D_METHOD("get_gear_mode"),
                             &AuraSimLoop::getGearMode);
        ClassDB::bind_method(
            D_METHOD("relocate_to_world_point", "x", "y", "yaw", "snap_to_road"),
            &AuraSimLoop::relocateToWorldPoint);
        ClassDB::bind_method(
            D_METHOD("relocate_to_elevated_point", "x", "y", "yaw"),
            &AuraSimLoop::relocateToElevatedPoint);
        ClassDB::bind_method(D_METHOD("cycle_shift_program"),
                             &AuraSimLoop::cycleShiftProgram);
        ClassDB::bind_method(D_METHOD("get_shift_mode"),
                             &AuraSimLoop::getShiftMode);
        ClassDB::bind_method(D_METHOD("toggle_epbc"),
                             &AuraSimLoop::toggleEpbc);
        ClassDB::bind_method(D_METHOD("set_time_of_day", "hour", "day_len"),
                             &AuraSimLoop::setTimeOfDay);
        ClassDB::bind_method(D_METHOD("set_weather_rain", "rain"),
                             &AuraSimLoop::setWeatherRain);
        ClassDB::bind_method(D_METHOD("set_weather_fog", "fog"),
                             &AuraSimLoop::setWeatherFog);
        ClassDB::bind_method(D_METHOD("set_livery_index", "index"),
                             &AuraSimLoop::setLiveryIndex);
        ClassDB::bind_method(D_METHOD("get_player_attitude"),
                             &AuraSimLoop::getPlayerAttitude);
        ClassDB::bind_method(D_METHOD("get_player_wheel_motion"),
                             &AuraSimLoop::getPlayerWheelMotion);
    }

public:
    bool loadWorld() {
        if (worldPath.is_empty()) {
            loaded = false;
            UtilityFunctions::push_error("AuraSimLoop: set_world_path to a compiled source city before load_world.");
            return false;
        }
        const String gWorld = ProjectSettings::get_singleton()->globalize_path(
            worldPath);
        const String gDef = ProjectSettings::get_singleton()->globalize_path(
            vehicleDefPath);
        std::string err;
        loaded = bridge_.loadWorld(gWorld.utf8().get_data(),
                                   gDef.utf8().get_data(), agentCount, true,
                                   err);
        if (!loaded) {
            UtilityFunctions::push_error("AuraSimLoop: ", err.c_str());
        }
        return loaded;
    }

    void setWorldPath(const String& path) { worldPath = path; }
    void setVehicleDefPath(const String& path) { vehicleDefPath = path; }

    void stepSeconds(double dt) {
        if (loaded) bridge_.stepFrame(dt);
    }

    // --- world geometry -----------------------------------------------------
    int getLaneCount() const { return bridge_.laneCount(); }
    PackedVector2Array getLanePoly(int lane) const {
        const std::vector<double> p = bridge_.lanePoly(lane);
        PackedVector2Array arr;
        arr.resize(p.size() / 2);
        for (std::size_t i = 0; i + 1 < p.size(); i += 2) {
            arr.set(i / 2, Vector2(p[i], p[i + 1]));
        }
        return arr;
    }
    int getZoneCount() const { return bridge_.zoneCount(); }

    // --- road surfaces + bridges (Phase 7.3) ---------------------------------
    int getLaneSurface(int lane) const { return bridge_.laneSurface(lane); }
    int getPlayerLane() const { return bridge_.playerLane(); }
    int getSurfaceType() const { return bridge_.surfaceType(); }
    String getSurfaceName() const {
        return String(aura::world::surfaceName(
            static_cast<aura::world::SurfaceType>(bridge_.surfaceType())));
    }
    double getSurfaceMu() const { return bridge_.surfaceMu(); }
    double getSurfaceDust() const { return bridge_.surfaceDust(); }
    double getSurfaceSpray() const { return bridge_.surfaceSpray(); }
    bool isOnBridge() const { return bridge_.onBridge(); }
    int getRailEvents() const { return bridge_.railEvents(); }
    int getBridgeCount() const { return bridge_.bridgeCount(); }

    // --- environment (Phase 7.4) ---------------------------------------------
    int getTreeCount() const { return bridge_.treeCount(); }
    Vector2 getTreePose(int tree) const {
        double x = 0, y = 0;
        bridge_.treePose(tree, x, y);
        return Vector2(x, y);
    }
    int getTreeKind(int tree) const { return bridge_.treeKind(tree); }
    int getRiverCount() const { return bridge_.riverCount(); }
    PackedVector2Array getRiverPoly(int river) const {
        const std::vector<double> p = bridge_.riverPoly(river);
        PackedVector2Array arr;
        arr.resize(p.size() / 2);
        for (std::size_t i = 0; i + 1 < p.size(); i += 2) {
            arr.set(i / 2, Vector2(p[i], p[i + 1]));
        }
        return arr;
    }
    int getTreeHits() const { return bridge_.treeHits(); }
    bool isInWater() const { return bridge_.waterContact(); }
    int getWaterEntries() const { return bridge_.waterEntries(); }

    // --- day/night (Phase 7.5) ----------------------------------------------
    double getTimeOfDay() const { return bridge_.timeOfDayHours(); }
    double getDarkness() const { return bridge_.darkness01(); }
    double getSunElevation() const { return bridge_.sunElevation(); }
    double getVisibility() const { return bridge_.visibility01(); }
    Color getSkyColor() const {
        double c[3];
        bridge_.skyColor(c);
        return Color(c[0], c[1], c[2]);
    }
    Color getSunColor() const {
        double c[3];
        bridge_.sunColor(c);
        return Color(c[0], c[1], c[2]);
    }
    Color getAmbientColor() const {
        double c[3];
        bridge_.ambientColor(c);
        return Color(c[0], c[1], c[2]);
    }
    double getAmbientEnergy() const { return bridge_.ambientEnergy(); }
    void setHeadlightAuto(bool on) { bridge_.setHeadlightAuto(on); }
    bool isHeadlightAuto() const { return bridge_.headlightAuto(); }
    int getStreetlightCount() const { return bridge_.streetlightCount(); }
    double getCareerBalance() const { return bridge_.careerBalance(); }
    int getCareerDay() const { return bridge_.careerDay(); }
    int getDriverCount() const { return bridge_.driverCount(); }
    bool isDriverHired(int index) const {
        return bridge_.driverHired(index);
    }
    bool hireDriver(int index) { return bridge_.careerHire(index); }

    int getMudCount() const { return bridge_.mudCount(); }
    Vector2 getMudPose(int index) const {
        double x = 0, y = 0;
        bridge_.mudPose(index, x, y);
        return Vector2(x, y);
    }
    float getMudRadius(int index) const {
        return static_cast<float>(bridge_.mudRadius(index));
    }

    double getLaneWidth(int lane) const {
        return bridge_.laneWidth(lane);
    }
    int getLaneLanes(int lane) const {
        return bridge_.laneLanes(lane);
    }

    int getBuildingCount() const { return bridge_.buildingCount(); }
    Vector2 getBuildingPose(int index) const {
        double x = 0, y = 0;
        bridge_.buildingPose(index, x, y);
        return Vector2(x, y);
    }
    Vector2 getBuildingDims(int index) const {
        double w = 0, h = 0;
        bridge_.buildingDims(index, w, h);
        return Vector2(w, h);
    }
    int getBuildingKind(int index) const {
        return bridge_.buildingKind(index);
    }
    int getBuildingFloors(int index) const {
        return bridge_.buildingFloors(index);
    }

    Vector2 getStreetlightPose(int index) const {
        double x = 0, y = 0;
        bridge_.streetlightPose(index, x, y);
        return Vector2(x, y);
    }

    // --- audio flavours (Phase 7.6) ------------------------------------------
    double getAudioHarmonic(int k) const {
        const aura::world::AudioMix m = bridge_.audioMix();
        if (k < 0 || k >= 5) return 0.0;
        return m.engine.harmonics[k];
    }
    double getTurboGain() const { return bridge_.audioMix().turboGain; }
    double getIntakeGain() const { return bridge_.audioMix().intakeGain; }
    double getClatterGain() const { return bridge_.audioMix().clatterGain; }
    double getGearWhineHz() const { return bridge_.audioMix().gearWhineHz; }
    double getGearWhineGain() const {
        return bridge_.audioMix().gearWhineGain;
    }
    double getRoadNoiseGain() const { return bridge_.audioMix().road.gain; }
    double getRoadNoiseRoughness() const {
        return bridge_.audioMix().road.roughness;
    }
    int getAudioEventCount() const { return bridge_.audioEventCount(); }
    String getAudioEventName(int index) const {
        return String(bridge_.audioEventName(index));
    }
    double getAudioEventIntensity(int index) const {
        return bridge_.audioEventIntensity(index);
    }
    void clearAudioEvents() { bridge_.clearAudioEvents(); }

    // --- camera rig (Phase 7.7) ----------------------------------------------
    double getCameraSway() const { return bridge_.cameraRig().lateralSway; }
    double getCameraFovAdd() const {
        return bridge_.cameraRig().fovAddDeg;
    }
    double getCameraLookAheadYaw() const {
        return bridge_.cameraRig().lookAheadYaw;
    }
    double getCameraPitchBob() const {
        return bridge_.cameraRig().pitchBob;
    }
    double getCameraRollSway() const {
        return bridge_.cameraRig().rollSway;
    }
    double getCameraShake() const { return bridge_.cameraRig().shake; }
    String getPlayerClass() const {
        return String(bridge_.playerClass().c_str());
    }

    // --- body rig (Phase 7.8 + casing/cabin/dash flavours) -------------------
    String getVehicleDisplayName() const {
        return String(bridge_.vehicleDisplayName());
    }
    double getShellLength() const { return bridge_.shellLength(); }
    double getShellWidth() const { return bridge_.shellWidth(); }
    double getShellHeight() const { return bridge_.shellHeight(); }
    String getShellCasing() const { return String(bridge_.shellCasing()); }
    String getAxleLayout() const { return String(bridge_.axleLayout()); }
    String getCabinFlavour() const { return String(bridge_.cabinFlavour()); }
    String getDashFlavour() const { return String(bridge_.dashFlavour()); }
    String getLiveryPattern() const {
        return String(bridge_.liveryPattern());
    }
    String getEnginePosition() const {
        return String(bridge_.enginePosition());
    }
    String getEngineModel() const { return String(bridge_.engineModel()); }
    double getEngineDisplacement() const {
        return bridge_.engineDisplacement();
    }
    int getSeatCount() const { return bridge_.seatCount(); }
    int getInstrumentCount() const { return bridge_.instrumentCount(); }
    String getInstrumentName(int index) const {
        return String(bridge_.instrumentName(index));
    }
    int getBodyPartCount() const { return bridge_.bodyPartCount(); }
    String getBodyPartName(int index) const {
        return String(bridge_.bodyPartName(index));
    }
    String getBodyPartKind(int index) const {
        return String(bridge_.bodyPartKind(index));
    }
    String getBodyPartAttach(int index) const {
        return String(bridge_.bodyPartAttach(index));
    }
    String getBodyPartMaterial(int index) const {
        return String(bridge_.bodyPartMaterial(index));
    }
    double getBodyPartX(int index) const {
        return bridge_.bodyPartX(index);
    }
    double getBodyPartY(int index) const {
        return bridge_.bodyPartY(index);
    }
    double getBodyPartW(int index) const {
        return bridge_.bodyPartW(index);
    }
    double getBodyPartH(int index) const {
        return bridge_.bodyPartH(index);
    }
    double getBodyPartState(int index) const {
        return bridge_.bodyPartState(index);
    }
    bool getBodyPartBroken(int index) const {
        return bridge_.bodyPartBroken(index);
    }
    double getMirrorFold() const { return bridge_.mirrorFold(); }
    double getWindscreenCrack() const { return bridge_.windscreenCrack(); }
    double getHoldOpen(int index) const { return bridge_.holdOpen(index); }
    void setHoldTarget(int index, double target) {
        bridge_.setHoldTarget(index, target);
    }
    void toggleMirrorFold() { bridge_.toggleMirrorFold(); }
    PackedVector2Array getBridgePoly(int bridge) const {
        const std::vector<double> p = bridge_.bridgePoly(bridge);
        PackedVector2Array arr;
        arr.resize(p.size() / 2);
        for (std::size_t i = 0; i + 1 < p.size(); i += 2) {
            arr.set(i / 2, Vector2(p[i], p[i + 1]));
        }
        return arr;
    }
    PackedVector2Array getBridgeRail(int bridge, int side) const {
        const std::vector<double> p = bridge_.bridgeRail(bridge, side);
        PackedVector2Array arr;
        arr.resize(p.size() / 2);
        for (std::size_t i = 0; i + 1 < p.size(); i += 2) {
            arr.set(i / 2, Vector2(p[i], p[i + 1]));
        }
        return arr;
    }
    int getZoneType(int zone) const { return bridge_.zoneType(zone); }
    PackedVector2Array getZonePoly(int zone) const {
        const std::vector<double> p = bridge_.zonePoly(zone);
        PackedVector2Array arr;
        arr.resize(p.size() / 2);
        for (std::size_t i = 0; i + 1 < p.size(); i += 2) {
            arr.set(i / 2, Vector2(p[i], p[i + 1]));
        }
        return arr;
    }

    // --- player -------------------------------------------------------------
    void setPlayerInputs(double throttle, double brake, double steer) {
        bridge_.setPlayerInputs(throttle, brake, steer);
    }
    void setDriveControls(bool reverse, double retarder, bool diffLock) {
        bridge_.setDriveControls(reverse, retarder, diffLock);
    }
    void setGearMode(int mode) { bridge_.setGearMode(mode); }
    void shiftManualGear(int delta) { bridge_.shiftManualGear(delta); }
    String getEngineConfig() const {
        return String(bridge_.engineConfig());
    }
    String getChassisType() const {
        return String(bridge_.chassisType());
    }
    String getSuspensionType() const {
        return String(bridge_.suspensionType());
    }
    double getPlayerSpeed() const {
        return bridge_.hasPlayer() ? bridge_.playerSpeed() : 0.0;
    }
    Vector2 getPlayerPosition() const {
        double x = 0, y = 0, yaw = 0;
        if (bridge_.hasPlayer()) bridge_.playerPose(x, y, yaw);
        return Vector2(x, y);
    }
    double getPlayerYaw() const {
        double x = 0, y = 0, yaw = 0;
        if (bridge_.hasPlayer()) bridge_.playerPose(x, y, yaw);
        return yaw;
    }

    // --- interactive cockpit --------------------------------------------------
    void cockpitDoor(int side, double open) {
        if (side == 0) bridge_.setCockpitTargets(open, -1.0, -1.0, -1.0, -1,
                                                 false, false, false);
        else bridge_.setCockpitTargets(-1.0, open, -1.0, -1.0, -1, false,
                                       false, false);
    }
    void cockpitWindow(int side, double open) {
        if (side == 0) bridge_.setCockpitTargets(-1.0, -1.0, open, -1.0, -1,
                                                 false, false, false);
        else bridge_.setCockpitTargets(-1.0, -1.0, -1.0, open, -1, false,
                                       false, false);
    }
    void cockpitWiper(int level) {
        bridge_.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, level, false, false,
                                  false);
    }
    void cockpitWiperAuto() {
        bridge_.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, true, false,
                                  false);
    }
    void cockpitToggleLights() {
        bridge_.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, true,
                                  false);
    }
    void cockpitToggleHandbrake() {
        bridge_.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false,
                                  true);
    }
    double getCockpitDoor(int side) const {
        return side == 0 ? bridge_.cockpit().doorLeft
                         : bridge_.cockpit().doorRight;
    }
    double getCockpitWindow(int side) const {
        return side == 0 ? bridge_.cockpit().windowLeft
                         : bridge_.cockpit().windowRight;
    }
    int getCockpitWiper() const { return bridge_.cockpit().wiper; }

    // --- vehicle body (Phase 7) ----------------------------------------------
    static constexpr int kPartHood = 0;
    static constexpr int kPartBoot = 1;
    static constexpr int kPartFlap = 2;
    static constexpr int kPartBattery = 3;
    void bodyPart(int part, double open) {
        double t[4] = {-1.0, -1.0, -1.0, -1.0};
        if (part >= 0 && part < 4) t[part] = open;
        bridge_.setBodyTargets(t[0], t[1], t[2], t[3], false, false, false,
                               false);
    }
    void bodyToggle(int part) {
        bool t[4] = {false, false, false, false};
        if (part >= 0 && part < 4) t[part] = true;
        bridge_.setBodyTargets(-1.0, -1.0, -1.0, -1.0, t[0], t[1], t[2],
                               t[3]);
    }
    double getBodyPart(int part) const { return bridge_.bodyPart(part); }
    double getBodyDirt() const { return bridge_.bodyDirt(); }
    Color getPaintColor() const {
        return Color(bridge_.paintR() / 255.0, bridge_.paintG() / 255.0,
                     bridge_.paintB() / 255.0);
    }
    double getPaintMetallic() const { return bridge_.paintMetallic(); }
    double getPaintRoughness() const { return bridge_.paintRoughness(); }

    // --- engine bay (Phase 7) ------------------------------------------------
    double getBayCondition(int part) const {
        return bridge_.bayCondition(part);
    }
    double getBayDerate() const { return bridge_.bayDerate(); }
    int getGaragePart() const { return bridge_.garageSessionPart(); }
    double getGarageProgress() const {
        return bridge_.garageSessionProgress();
    }
    double getGarageSpent() const { return bridge_.garageSessionSpentEur(); }

    // --- dashboard --------------------------------------------------------------
    double getDashSpeed() const { return bridge_.dashboard().speedKmh; }
    double getDashRpm() const { return bridge_.dashboard().rpm; }
    int getDashGear() const { return bridge_.dashboard().gear; }
    double getDashFuel() const { return bridge_.dashboard().fuelFrac; }
    bool getDashDoorAjar() const { return bridge_.dashboard().doorAjar; }
    bool getDashLights() const { return bridge_.dashboard().lightsOn; }
    bool getDashHandbrake() const { return bridge_.dashboard().handbrakeOn; }
    bool getDashBlownFront() const { return bridge_.dashboard().blownFront; }
    bool getDashBlownRear() const { return bridge_.dashboard().blownRear; }
    bool getDashEngineWarning() const {
        return bridge_.dashboard().engineWarning;
    }

    // --- audio + FFB --------------------------------------------------------------
    double getAudioFiringHz() const { return bridge_.audioMix().engine.firingHz; }
    double getAudioLoad() const { return bridge_.audioMix().engine.load; }
    double getAudioSkid() const { return bridge_.audioMix().skidGain; }
    double getAudioWind() const { return bridge_.audioMix().windGain; }
    double getAudioWiperHz() const { return bridge_.audioMix().wiperHz; }
    double getFfbTorque() const { return bridge_.ffbTorque(); }

    // --- job ------------------------------------------------------------------------
    int getJobPhase() const { return bridge_.jobPhase(); }
    double getJobCargoKg() const { return bridge_.jobCargoKg(); }
    double getJobMoney() const { return bridge_.jobMoneyEur(); }
    double getJobFuel() const { return bridge_.jobFuelFrac(); }
    int getJobEvents() const { return bridge_.jobEvents(); }

    // --- AI traffic -------------------------------------------------------------------
    int getAgentCount() const { return bridge_.agentCount(); }
    Vector2 getAgentPosition(int index) const {
        double x = 0, y = 0, yaw = 0;
        if (validIndex(index)) bridge_.agentPose(index, x, y, yaw);
        return Vector2(x, y);
    }
    double getAgentSpeed(int index) const {
        return validIndex(index) ? bridge_.agentSpeed(index) : 0.0;
    }
    double getAgentDistance(int index) const {
        return validIndex(index) ? bridge_.agentDistance(index) : 0.0;
    }
    std::int64_t getStateHash() const {
        return static_cast<std::int64_t>(bridge_.stateHash());
    }

    // --- real source-map streaming & coach departure/autopilot ---------------
    bool loadSourceMap(const String& packDir, const String& vehPath,
                       bool enableCentralStation, int count) {
        const String gPack = ProjectSettings::get_singleton()->globalize_path(packDir);
        const String gVeh = ProjectSettings::get_singleton()->globalize_path(
            vehPath.is_empty() ? vehicleDefPath : vehPath);
        std::string err;
        loaded = bridge_.loadSourceMap(
            gPack.utf8().get_data(), gVeh.utf8().get_data(),
            enableCentralStation, count, err);
        if (!loaded) {
            UtilityFunctions::push_error("AuraSimLoop load_source_map: ", err.c_str());
        }
        return loaded;
    }

    bool isSourceMapActive() const { return bridge_.isSourceMapActive(); }

    PackedStringArray getActiveTileIds() const {
        PackedStringArray out;
        for (const auto& id : bridge_.sourceMapStreamer().activeTileIds()) {
            out.push_back(String::utf8(id.c_str()));
        }
        return out;
    }

    int getCurrentCellX() const {
        return bridge_.sourceMapStreamer().currentCellX();
    }

    int getCurrentCellY() const {
        return bridge_.sourceMapStreamer().currentCellY();
    }

    Array getTileBuildings(const String& tileId) const {
        Array list;
        const auto* td = bridge_.sourceMapStreamer().getTile(tileId.utf8().get_data());
        if (!td) return list;
        for (const auto& b : td->buildings) {
            Dictionary d;
            d["id"] = String::utf8(b.sourceId.c_str());
            d["name"] = String::utf8(b.name.c_str());
            d["h"] = b.heightM;
            d["floors"] = b.floors;
            PackedVector2Array pts;
            pts.resize(static_cast<std::int64_t>(b.footprint.size()));
            for (std::size_t k = 0; k < b.footprint.size(); ++k) {
                pts.set(static_cast<std::int64_t>(k),
                        Vector2(static_cast<real_t>(b.footprint[k][0]),
                                static_cast<real_t>(b.footprint[k][1])));
            }
            d["pts"] = pts;
            list.push_back(d);
        }
        return list;
    }

    Array getTileRoads(const String& tileId) const {
        Array list;
        const auto* td = bridge_.sourceMapStreamer().getTile(tileId.utf8().get_data());
        if (!td) return list;
        for (const auto& r : td->roads) {
            Dictionary d;
            d["id"] = String::utf8(r.sourceId.c_str());
            d["name"] = String::utf8(r.name.c_str());
            d["hw"] = String::utf8(r.highway.c_str());
            d["surf"] = String::utf8(r.surface.c_str());
            d["w"] = r.widthM;
            d["lanes"] = r.lanes;
            d["oneway"] = r.oneway;
            PackedVector2Array pts;
            pts.resize(static_cast<std::int64_t>(r.points.size()));
            for (std::size_t k = 0; k < r.points.size(); ++k) {
                pts.set(static_cast<std::int64_t>(k),
                        Vector2(static_cast<real_t>(r.points[k][0]),
                                static_cast<real_t>(r.points[k][1])));
            }
            d["pts"] = pts;
            PackedInt64Array nids;
            nids.resize(static_cast<std::int64_t>(r.nodeIds.size()));
            for (std::size_t k = 0; k < r.nodeIds.size(); ++k) {
                nids.set(static_cast<std::int64_t>(k), r.nodeIds[k]);
            }
            d["node_ids"] = nids;
            list.push_back(d);
        }
        return list;
    }

    Dictionary getTileRoadsideFeatures(const String& tileId) const {
        Dictionary out;
        Array drains;
        Array guardrails;
        const auto* td =
            bridge_.sourceMapStreamer().getTile(tileId.utf8().get_data());
        if (td) {
            for (const auto& line : td->drains) {
                PackedVector2Array pts;
                pts.resize(static_cast<std::int64_t>(line.size()));
                for (std::size_t k = 0; k < line.size(); ++k) {
                    pts.set(static_cast<std::int64_t>(k),
                            Vector2(static_cast<real_t>(line[k][0]),
                                    static_cast<real_t>(line[k][1])));
                }
                drains.push_back(pts);
            }
            for (const auto& line : td->guardrails) {
                PackedVector2Array pts;
                pts.resize(static_cast<std::int64_t>(line.size()));
                for (std::size_t k = 0; k < line.size(); ++k) {
                    pts.set(static_cast<std::int64_t>(k),
                            Vector2(static_cast<real_t>(line[k][0]),
                                    static_cast<real_t>(line[k][1])));
                }
                guardrails.push_back(pts);
            }
        }
        out["drains"] = drains;
        out["guardrails"] = guardrails;
        return out;
    }

    Array getElevatedBridges() const {
        Array list;
        for (const auto& br : bridge_.sourceMapStreamer().bridgesInWindow()) {
            Dictionary d;
            d["id"] = String::utf8(br.sourceId.c_str());
            d["name"] = String::utf8(br.name.c_str());
            d["w"] = br.widthM;
            d["lanes"] = br.lanes;
            d["oneway"] = br.oneway;
            d["ramp_in"] = br.rampIn;
            d["ramp_out"] = br.rampOut;
            d["deck_h"] = br.deckHeightM;
            PackedInt64Array nids;
            nids.resize(static_cast<std::int64_t>(br.nodeIds.size()));
            for (std::size_t k = 0; k < br.nodeIds.size(); ++k) {
                nids.set(static_cast<std::int64_t>(k), br.nodeIds[k]);
            }
            d["node_ids"] = nids;
            PackedVector3Array pts;
            pts.resize(static_cast<std::int64_t>(br.points.size()));
            for (std::size_t k = 0; k < br.points.size(); ++k) {
                pts.set(static_cast<std::int64_t>(k),
                        Vector3(static_cast<real_t>(br.points[k][0]),
                                static_cast<real_t>(br.points[k][2]),
                                static_cast<real_t>(-br.points[k][1])));
            }
            d["pts"] = pts;
            list.push_back(d);
        }
        return list;
    }

    Array getSignalPoles() const {
        Array list;
        for (const auto& sp : bridge_.sourceMapStreamer().activeSignalPoles()) {
            Dictionary d;
            d["id"] = String::utf8(sp.sourceId.c_str());
            d["x"] = sp.x;
            d["y"] = sp.y;
            d["yaw"] = sp.yaw;
            d["group"] = sp.group;
            d["phase"] = bridge_.tlPhase(sp.group);
            list.push_back(d);
        }
        return list;
    }

    Array getRoadSigns() const {
        Array list;
        for (const auto& rs : bridge_.sourceMapStreamer().activeRoadSigns()) {
            Dictionary d;
            d["id"] = String::utf8(rs.sourceId.c_str());
            d["kind"] = String::utf8(rs.kind.c_str());
            d["label"] = String::utf8(rs.label.c_str());
            d["x"] = rs.x;
            d["y"] = rs.y;
            d["yaw"] = rs.yaw;
            list.push_back(d);
        }
        return list;
    }

    Dictionary getRoadWorksStats() const {
        Dictionary out;
        const auto& st = bridge_.sourceMapStreamer();
        out["turn_restrictions_enforced"] = st.enforcedTurnRestrictionCount();
        out["turn_restrictions_total"] = st.totalTurnRestrictionCount();
        out["elevated_bridges"] =
            static_cast<int>(st.bridgesInWindow().size());
        out["signals"] = static_cast<int>(st.activeSignalPoles().size());
        return out;
    }

    Dictionary getCentralStationSpec() const {
        Dictionary out;
        const auto& st = bridge_.sourceMapStreamer().stationSpec();
        out["enabled"] = bridge_.sourceMapStreamer().hasCentralStation();
        out["parcel_way_id"] = String::utf8(st.parcelWayId.c_str());
        out["loop_way_id"] = String::utf8(st.loopWayId.c_str());
        out["access_way_id"] = String::utf8(st.accessWayId.c_str());
        out["center"] = Vector2(static_cast<real_t>(st.centerX),
                                static_cast<real_t>(st.centerY));
        out["u_yaw"] = st.uYaw;
        out["spawn"] = Vector3(static_cast<real_t>(st.spawnX),
                               static_cast<real_t>(st.spawnY),
                               static_cast<real_t>(st.spawnYaw));

        PackedVector2Array parcel;
        for (const auto& p : st.parcel) {
            parcel.push_back(
                Vector2(static_cast<real_t>(p[0]), static_cast<real_t>(p[1])));
        }
        out["parcel"] = parcel;

        Array bays;
        for (const auto& b : st.bays) {
            Dictionary bd;
            bd["id"] = String::utf8(b.id.c_str());
            bd["x"] = b.x;
            bd["y"] = b.y;
            bd["u"] = b.u;
            bd["v"] = b.v;
            bd["yaw"] = b.yaw;
            bd["occupied"] = b.occupied;
            bays.push_back(bd);
        }
        out["bays"] = bays;

        Array solids;
        for (const auto& s : st.solids) {
            Dictionary sd;
            sd["id"] = String::utf8(s.id.c_str());
            sd["name"] = String::utf8(s.name.c_str());
            sd["h"] = s.heightM;
            PackedVector2Array fp;
            for (const auto& p : s.footprint) {
                fp.push_back(Vector2(static_cast<real_t>(p[0]),
                                     static_cast<real_t>(p[1])));
            }
            sd["pts"] = fp;
            solids.push_back(sd);
        }
        out["solids"] = solids;
        return out;
    }

    void departStation() { bridge_.departStation(); }
    void setAutopilotEnabled(bool enabled) { bridge_.setAutopilotEnabled(enabled); }
    bool isAutopilotEnabled() const { return bridge_.autopilotEnabled(); }
    int getGearMode() const { return bridge_.gearMode(); }

    bool relocateToWorldPoint(double x, double y, double yaw, bool snapToRoad) {
        std::string err;
        const bool ok =
            bridge_.relocateToWorldPoint(x, y, yaw, snapToRoad, err, false);
        if (!ok) {
            UtilityFunctions::push_error("AuraSimLoop relocate: ", err.c_str());
        }
        return ok;
    }

    bool relocateToElevatedPoint(double x, double y, double yaw) {
        std::string err;
        const bool ok =
            bridge_.relocateToWorldPoint(x, y, yaw, true, err, true);
        if (!ok) {
            UtilityFunctions::push_error("AuraSimLoop relocate elevated: ",
                                         err.c_str());
        }
        return ok;
    }

    void cycleShiftProgram() {
        bridge_.setShiftMode((bridge_.shiftMode() + 1) % 3);
    }
    int getShiftMode() const { return bridge_.shiftMode(); }
    void toggleEpbc() { bridge_.toggleEpbc(); }
    void setTimeOfDay(double hour, double dayLen) {
        bridge_.setTimeOfDay(hour, dayLen);
    }
    void setWeatherRain(double rain) { bridge_.setWeatherRain(rain); }
    void setWeatherFog(double fog) { bridge_.setWeatherFog(fog); }
    void setLiveryIndex(int index) { bridge_.setLivery(index); }

    Vector3 getPlayerAttitude() const {
        return Vector3(static_cast<real_t>(bridge_.playerElevation()),
                       static_cast<real_t>(bridge_.playerSlopeRad()),
                       static_cast<real_t>(bridge_.playerTerrainRollRad()));
    }

    Vector2 getPlayerWheelMotion() const {
        return Vector2(static_cast<real_t>(bridge_.playerSteerAngle()),
                       static_cast<real_t>(bridge_.playerRollOmega()));
    }
};

} // namespace godot

extern "C" GDExtensionBool GDE_EXPORT aura_extension_init(
    GDExtensionInterfaceGetProcAddress p_get_proc_address,
    const GDExtensionClassLibraryPtr p_library,
    GDExtensionInitialization* r_initialization) {
    godot::GDExtensionBinding::InitObject init_obj(
        p_get_proc_address, p_library, r_initialization);
    init_obj.register_initializer(
        [](const godot::ModuleInitializationLevel p_level) {
            if (p_level == godot::MODULE_INITIALIZATION_LEVEL_SCENE) {
                godot::ClassDB::register_class<godot::AuraSimLoop>();
            }
        });
    return init_obj.init();
}
