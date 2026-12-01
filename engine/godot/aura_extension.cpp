// Presentation-gate spike B: Godot 4.6 GDExtension shim around SimLoopBridge.
// Thin by design: properties/methods mirror the pure-double bridge API into
// godot-cpp types. All logic lives in the engine-agnostic bridge (tested
// headless by the normal suite).
#include <godot_cpp/classes/node.hpp>
#include <godot_cpp/classes/project_settings.hpp>
#include <godot_cpp/godot.hpp>
#include <godot_cpp/classes/ref.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/variant/utility_functions.hpp>
#include <godot_cpp/variant/variant.hpp>

#include "engine/godot/aura_bridge.hpp"

namespace godot {

class AuraSimLoop : public Node {
    GDCLASS(AuraSimLoop, Node)

private:
    aura::engine::SimLoopBridge bridge_;
    String worldPath = "res://data/worlds/four_biome_loop.json";
    String vehicleDefPath = "res://data/vehicles/rigid_truck.json";
    int agentCount = 5;
    bool loaded = false;

protected:
    static void _bind_methods() {
        ClassDB::bind_method(D_METHOD("load_world"), &AuraSimLoop::loadWorld);
        ClassDB::bind_method(D_METHOD("step_seconds", "dt"),
                             &AuraSimLoop::stepSeconds);
        ClassDB::bind_method(D_METHOD("get_sim_time"),
                             &AuraSimLoop::getSimTime);
        ClassDB::bind_method(D_METHOD("get_agent_count"),
                             &AuraSimLoop::getAgentCount);
        ClassDB::bind_method(D_METHOD("get_agent_speed", "index"),
                             &AuraSimLoop::getAgentSpeed);
        ClassDB::bind_method(D_METHOD("get_agent_distance", "index"),
                             &AuraSimLoop::getAgentDistance);
        ClassDB::bind_method(D_METHOD("get_agent_position", "index"),
                             &AuraSimLoop::getAgentPosition);
        ClassDB::bind_method(D_METHOD("get_agent_red_violations", "index"),
                             &AuraSimLoop::getAgentRedViolations);
        ClassDB::bind_method(D_METHOD("get_state_hash"),
                             &AuraSimLoop::getStateHash);
        ClassDB::bind_method(D_METHOD("set_world_path", "path"),
                             &AuraSimLoop::setWorldPath);
        ClassDB::bind_method(D_METHOD("get_world_path"),
                             &AuraSimLoop::getWorldPath);
        ClassDB::bind_method(D_METHOD("set_vehicle_def_path", "path"),
                             &AuraSimLoop::setVehicleDefPath);
        ClassDB::bind_method(D_METHOD("get_vehicle_def_path"),
                             &AuraSimLoop::getVehicleDefPath);
        ClassDB::bind_method(D_METHOD("set_agent_count", "count"),
                             &AuraSimLoop::setAgentCount);
        ClassDB::bind_method(D_METHOD("get_agent_count"),
                             &AuraSimLoop::getAgentCountProp);
        ADD_PROPERTY(PropertyInfo(Variant::STRING, "world_path"),
                     "set_world_path", "get_world_path");
        ADD_PROPERTY(PropertyInfo(Variant::STRING, "vehicle_def_path"),
                     "set_vehicle_def_path", "get_vehicle_def_path");
        ADD_PROPERTY(PropertyInfo(Variant::INT, "agent_count"),
                     "set_agent_count", "get_agent_count");
    }

public:
    bool loadWorld() {
        String globalWorld = ProjectSettings::get_singleton()->globalize_path(
            worldPath);
        String globalDef = ProjectSettings::get_singleton()->globalize_path(
            vehicleDefPath);
        std::string err;
        loaded = bridge_.loadWorld(
            globalWorld.utf8().get_data(), globalDef.utf8().get_data(),
            agentCount, err);
        if (!loaded) {
            UtilityFunctions::push_error("AuraSimLoop: ", err.c_str());
        }
        return loaded;
    }

    void stepSeconds(double dt) {
        if (loaded) bridge_.stepFrame(dt);
    }

    double getSimTime() const { return bridge_.simTime(); }
    int getAgentCount() const { return bridge_.agentCount(); }
    double getAgentSpeed(int index) const {
        return index >= 0 && index < bridge_.agentCount()
                   ? bridge_.agentSpeed(index)
                   : 0.0;
    }
    double getAgentDistance(int index) const {
        return index >= 0 && index < bridge_.agentCount()
                   ? bridge_.agentDistance(index)
                   : 0.0;
    }
    Vector2 getAgentPosition(int index) const {
        double x = 0, y = 0, yaw = 0;
        if (index >= 0 && index < bridge_.agentCount()) {
            bridge_.agentPose(index, x, y, yaw);
        }
        return Vector2(x, y);
    }
    int getAgentRedViolations(int index) const {
        return index >= 0 && index < bridge_.agentCount()
                   ? bridge_.agentRedViolations(index)
                   : 0;
    }
    std::int64_t getStateHash() const {
        return static_cast<std::int64_t>(bridge_.stateHash());
    }

    void setWorldPath(const String& p) { worldPath = p; }
    String getWorldPath() const { return worldPath; }
    void setVehicleDefPath(const String& p) { vehicleDefPath = p; }
    String getVehicleDefPath() const { return vehicleDefPath; }
    void setAgentCount(int n) { agentCount = n; }
    int getAgentCountProp() const { return agentCount; }
};

} // namespace godot

extern "C" GDExtensionBool GDE_EXPORT aura_extension_init(
    GDExtensionInterfaceGetProcAddress p_get_proc_address,
    const GDExtensionClassLibraryPtr p_library,
    GDExtensionInitialization* r_initialization) {
    godot::GDExtensionBinding::InitObject init_obj(p_get_proc_address, p_library,
                                            r_initialization);
    init_obj.register_initializer(
        [](const godot::ModuleInitializationLevel p_level) {
            if (p_level == godot::MODULE_INITIALIZATION_LEVEL_SCENE) {
                godot::ClassDB::register_class<godot::AuraSimLoop>();
            }
        });
    return init_obj.init();
}
