// Phase 7.8b tests: livery/skin system — data-driven skins (paint, accent,
// plate, company, price) parsed from the vehicle JSON, applied through the
// bridge (presentation-only).
#include <cmath>
#include <cstdio>
#include <fstream>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

static bool writeTemp(const char* body, std::string& path) {
    path = "/tmp/aura_livery_test.json";
    std::ofstream f(path);
    if (!f) return false;
    f << body;
    return true;
}

AURA_TEST(coach_liveries_parse_with_kenyan_plates) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/coach.json"), def, err));
    EXPECT_TRUE(def.liveries.size() == 3);
    EXPECT_TRUE(def.liveries[0].name == "Intercity Express");
    EXPECT_TRUE(def.liveries[0].plate == "KDD 521E");
    EXPECT_TRUE(def.liveries[0].company == "INTERCITY 0730 707 530");
    EXPECT_NEAR(def.liveries[0].price, 0.0, 1e-9);
    EXPECT_NEAR(def.liveries[1].price, 30000.0, 1e-9);
    EXPECT_TRUE(def.liveries[1].plate == "KDD 522F");
    EXPECT_TRUE(def.liveries[2].name == "Night Owl Sleeper");
    EXPECT_TRUE(def.liveries[2].rgb[0] == 30);
}

AURA_TEST(truck_roster_liveries_and_v8_flavour) {
    rt::VehicleDef scania;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/scania_r730.json"), scania, err));
    EXPECT_TRUE(scania.params.audio.cylinders == 8); // V8
    EXPECT_TRUE(scania.params.audio.turbo);
    EXPECT_TRUE(scania.liveries[0].name == "Blue & Gold Eagle");
    EXPECT_TRUE(scania.liveries[0].company == "EAGLE HAULAGE");
    EXPECT_TRUE(scania.liveries[0].price > 40000.0);
    // torque scaled ~+20% over the rigid truck
    rt::VehicleDef base;
    EXPECT_TRUE(rt::loadVehicleDef(
        rt::paths::resolveData("vehicles/rigid_truck.json"), base, err));
    EXPECT_TRUE(base.liveries[0].plate == "KDB 287C"); // Transpares Kenya
    double peakBase = 0.0, peakScan = 0.0;
    for (const auto& [r, q] : base.params.drivetrain.torqueCurve)
        peakBase = std::max(peakBase, q);
    for (const auto& [r, q] : scania.params.drivetrain.torqueCurve)
        peakScan = std::max(peakScan, q);
    EXPECT_TRUE(peakScan > peakBase * 1.1);
}

AURA_TEST(bridge_applies_livery_paint_plate_company) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 2, true, err));
    // Livery 0 is applied at load (Intercity Express).
    EXPECT_TRUE(br.liveryCount() == 3);
    EXPECT_TRUE(br.liveryIndex() == 0);
    EXPECT_TRUE(std::string(br.paintPlate()) == "KDD 521E");
    EXPECT_TRUE(std::string(br.paintCompany()) == "INTERCITY 0730 707 530");
    EXPECT_TRUE(br.paintR() == 240);
    EXPECT_TRUE(std::string(br.liveryName(2)) == "Night Owl Sleeper");
    EXPECT_NEAR(br.liveryPrice(2), 36000.0, 1e-9);
    // Switch to Night Owl: paint + branding follow (presentation-only).
    br.setLivery(2);
    EXPECT_TRUE(br.liveryIndex() == 2);
    EXPECT_TRUE(br.paintR() == 30 && br.paintB() == 48);
    EXPECT_TRUE(std::string(br.paintPlate()) == "KDD 523G");
    EXPECT_TRUE(std::string(br.paintCompany()) == "NIGHT OWL");
    EXPECT_TRUE(br.paintAccentR() == 240); // amber accent
    EXPECT_TRUE(std::string(br.body().style.paintName) ==
                "Night Owl Sleeper");
    // Out-of-range index is a no-op.
    br.setLivery(99);
    EXPECT_TRUE(br.liveryIndex() == 2);
}

AURA_TEST(tourismo_current_garage_finish_is_the_only_live_configuration) {
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(rt::loadVehicleDef(rt::paths::resolveData("vehicles/mercedes_tourismo.json"), def, err));
    // Factory paint range: Obsidian + Polar White + Silver Arrow Metallic.
    EXPECT_TRUE(def.liveries.size() == 3);
    EXPECT_TRUE(def.liveries[0].name == "AURA Obsidian");
    EXPECT_TRUE(def.liveries[1].name == "Mercedes Polar White");
    EXPECT_TRUE(def.liveries[2].name == "Silver Arrow Metallic");
    for (const auto& l : def.liveries) {
        EXPECT_TRUE(l.pattern == "solid");
        EXPECT_TRUE(l.price >= 0.0);
    }
    EXPECT_TRUE(def.rig.cabinFlavour == "obsidian_cognac");
    EXPECT_TRUE(def.rig.engineVoice == "garage_om470");
    EXPECT_TRUE(def.rig.hornStyle == "coach_dual_air");
    engine::SimLoopBridge br;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/four_biome_loop.json"),
                             rt::paths::resolveData("vehicles/mercedes_tourismo.json"), 0, true, err));
    EXPECT_TRUE(br.liveryCount() == 3);
    EXPECT_TRUE(br.liveryColorAt(0, 0) == 52);
    EXPECT_TRUE(br.liveryColorAt(-1, 0) == 0);
    const auto before = br.stateHash();
    br.setLivery(0);
    EXPECT_TRUE(br.paintR() == 52 && br.paintG() == 59 && br.paintB() == 67);
    EXPECT_TRUE(br.stateHash() == before);
}

AURA_TEST(bad_livery_data_rejected_and_default_synthesized) {
    std::string path;
    EXPECT_TRUE(writeTemp(
        R"({"name":"X","class":"truck","chassis":{},"wheels":{},
           "drivetrain":{},"body":{"liveries":[
           {"name":"Bad","rgb":[999,0,0]}]}})",
        path));
    rt::VehicleDef def;
    std::string err;
    EXPECT_TRUE(!rt::loadVehicleDef(path, def, err));
    EXPECT_TRUE(err.find("livery.rgb") != std::string::npos);
    // No liveries section -> one default synthesized from the paint
    // (embedded: the real rigid-truck def with body.liveries stripped).
    static const char* kNoLiveries = R"LIVERIES({"name":"Rigid Truck 19t","class":"truck","description":"GDD roster 'Rigid Truck': 4x2 rigid haulage truck, 10-speed automated gearbox, ~380 kW diesel. Parameter-for-parameter match of sim::defaultRigidTruck().","body":{"paint":{"name":"Fleet Orange","rgb":[232,161,58],"metallic":0.15,"roughness":0.55},"rig":{"shell":{"length":8.4,"width":2.5,"height":3.1},"engine":{"position":"front","model":"D2666OF","displacementL":12.1},"seats":3,"instruments":["speedo","tach","air1","air2","fuel","coolant"],"parts":[{"kind":"panel","name":"cargo_side_left","x":3.6,"y":1.26,"w":6.4,"h":0.6,"attach":"bolted","material":"painted"},{"kind":"panel","name":"cargo_side_right","x":3.6,"y":-1.26,"w":6.4,"h":0.6,"attach":"bolted","material":"painted"},{"kind":"panel","name":"rear_panel","x":0.2,"y":0.0,"w":0.4,"h":2.4,"attach":"welded","material":"painted"},{"kind":"door","name":"door_left","x":7.4,"y":1.25,"w":1.0,"h":1.8,"attach":"hinged_front","material":"painted"},{"kind":"door","name":"door_right","x":7.4,"y":-1.25,"w":1.0,"h":1.8,"attach":"hinged_front","material":"painted"},{"kind":"mirror","name":"mirror_left","x":8.0,"y":1.5,"w":0.36,"h":0.24,"attach":"arm","material":"plastic"},{"kind":"mirror","name":"mirror_right","x":8.0,"y":-1.5,"w":0.36,"h":0.24,"attach":"arm","material":"plastic"},{"kind":"hold","name":"side_locker","x":4.0,"y":-1.26,"w":1.6,"h":0.65,"attach":"latched","material":"alu_polished"},{"kind":"wheel","name":"wheel_front_left","x":7.0,"y":1.02,"w":0.3,"h":2.0,"attach":"bolted","material":"rubber"},{"kind":"wheel","name":"wheel_front_right","x":7.0,"y":-1.02,"w":0.3,"h":2.0,"attach":"bolted","material":"rubber"},{"kind":"wheel","name":"wheel_rear_left","x":2.2,"y":1.02,"w":0.6,"h":2.0,"attach":"bolted","material":"rubber"},{"kind":"wheel","name":"wheel_rear_right","x":2.2,"y":-1.02,"w":0.6,"h":2.0,"attach":"bolted","material":"rubber"},{"kind":"windscreen","name":"windscreen","x":8.2,"y":0.0,"w":0.1,"h":2.2,"attach":"bonded","material":"glass"},{"kind":"screen","name":"fleet_display","x":7.1,"y":-0.5,"w":0.25,"h":0.35,"attach":"bolted","material":"plastic"}]}},"audio":{"cylinders":6,"turbo":true,"exhaustNote":0.9},"chassis":{"massKg":19000.0,"yawInertiaKgM2":120000.0,"cgToFrontAxleM":3.2,"cgToRearAxleM":2.0,"cgHeightM":1.1,"trackWidthM":2.5},"wheels":{"radiusM":0.52,"inertiaKgM2":15.0,"brakeTorqueFrontNm":42000.0,"brakeTorqueRearNm":38000.0},"resistances":{"dragAreaCdA":7.0,"rollingResistance":0.006},"steering":{"maxAngleDeg":42.971835,"rateDegPerS":114.591559},"surface":{"mu":0.85},"safety":{"absSlipTarget":0.1,"absSlipBand":0.06,"tcSlipTarget":0.12,"tcSlipBand":0.06},"tires":{"front":{"stiffnessFactorBx":12.0,"shapeFactorCx":1.65,"curvatureFactorEx":-0.6,"peakMuLongitudinal":1.0,"stiffnessFactorBy":16.0,"shapeFactorCy":1.35,"curvatureFactorEy":-0.6,"peakMuLateral":0.85,"nominalLoadN":71760.0,"loadSensitivity":0.3},"rear":{"stiffnessFactorBx":12.0,"shapeFactorCx":1.65,"curvatureFactorEx":-0.6,"peakMuLongitudinal":1.0,"stiffnessFactorBy":16.0,"shapeFactorCy":1.35,"curvatureFactorEy":-0.6,"peakMuLateral":0.85,"nominalLoadN":114712.0,"loadSensitivity":0.3}},"thermal":{"front":{"ambientC":25.0,"optimalC":85.0,"windowC":45.0,"heatEfficiency":0.1,"thermalMassJPerK":110000.0,"coolingWPerK":260.0,"basePressureKPa":850.0,"baseTempC":25.0,"blowoutPressureKPa":1450.0,"blowoutTempC":230.0,"muMinAfterBlow":0.35},"rear":{"ambientC":25.0,"optimalC":85.0,"windowC":45.0,"heatEfficiency":0.1,"thermalMassJPerK":120000.0,"coolingWPerK":260.0,"basePressureKPa":850.0,"baseTempC":25.0,"blowoutPressureKPa":1450.0,"blowoutTempC":230.0,"muMinAfterBlow":0.35}},"drivetrain":{"idleRpm":600.0,"maxRpm":2300.0,"shiftUpRpm":1850.0,"shiftDownRpm":1150.0,"shiftTimeS":0.5,"engineBrakeNm":900.0,"reverseRatio":14.0,"finalDrive":3.55,"efficiency":0.92,"gearRatios":[13.8,9.6,7.0,5.1,3.7,2.7,2.0,1.5,1.13,0.86],"torqueCurve":[[600,1300],[800,1900],[1000,2300],[1200,2450],[1400,2450],[1600,2100],[1900,1900],[2100,1700],[2300,1100]]}})LIVERIES";
    EXPECT_TRUE(writeTemp(kNoLiveries, path));
    rt::VehicleDef def2;
    EXPECT_TRUE(rt::loadVehicleDef(path, def2, err));
    EXPECT_TRUE(def2.liveries.size() == 1);
    EXPECT_TRUE(def2.liveries[0].name == "Fleet Orange");
    EXPECT_TRUE(def2.liveries[0].rgb[0] == 232);
}

AURA_TEST(livery_pattern_and_cabin_flavour_override_without_polluting_state_hash) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 2, true, err));
    EXPECT_TRUE(std::string(br.cabinFlavour()) == "continental_teal");
    EXPECT_TRUE(std::string(br.liveryPattern()) == "touring_sweep");
    const std::uint64_t h0 = br.stateHash();

    // Switching livery updates active cabin interior & UV wrap pattern,
    // while keeping deterministic simulation stateHash completely unchanged.
    br.setLivery(1);
    EXPECT_TRUE(std::string(br.cabinFlavour()) == "executive_blue");
    EXPECT_TRUE(br.stateHash() == h0);

    br.setLivery(2);
    EXPECT_TRUE(std::string(br.cabinFlavour()) == "crimson_lounge");
    EXPECT_TRUE(std::string(br.liveryPattern()) == "crimson_night");
    EXPECT_TRUE(br.stateHash() == h0);

    // Verify Scania 880S L.VAD Super wrap is present on scania_r730.json.
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/scania_r730.json"), 2, true, err));
    EXPECT_TRUE(br.liveryCount() == 3);
    EXPECT_TRUE(std::string(br.liveryName(2)) == "880S L.VAD Super");
    EXPECT_TRUE(std::string(br.liveryPatternAt(2)) == "v_spear");
}

AURA_TEST(invalid_casing_cabin_dash_or_pattern_rejected) {
    std::string path, err;
    rt::VehicleDef def;

    EXPECT_TRUE(writeTemp(
        R"({"name":"BadCasing","class":"truck","body":{"rig":{"shell":{"casing":"spaceship"}}}})",
        path));
    EXPECT_TRUE(!rt::loadVehicleDef(path, def, err));
    EXPECT_TRUE(err.find("shell.casing") != std::string::npos);

    EXPECT_TRUE(writeTemp(
        R"({"name":"BadAxle","class":"truck","body":{"rig":{"shell":{"axleLayout":"10x10"}}}})",
        path));
    EXPECT_TRUE(!rt::loadVehicleDef(path, def, err));
    EXPECT_TRUE(err.find("shell.axleLayout") != std::string::npos);

    EXPECT_TRUE(writeTemp(
        R"({"name":"BadDash","class":"truck","body":{"rig":{"dashFlavour":"hologram"}}})",
        path));
    EXPECT_TRUE(!rt::loadVehicleDef(path, def, err));
    EXPECT_TRUE(err.find("rig.dashFlavour") != std::string::npos);

    EXPECT_TRUE(writeTemp(
        R"({"name":"BadPattern","class":"truck","body":{"liveries":[{"name":"Wrap","rgb":[20,30,40],"pattern":"polka_dots"}]}})",
        path));
    EXPECT_TRUE(!rt::loadVehicleDef(path, def, err));
    EXPECT_TRUE(err.find("livery.pattern") != std::string::npos);
}
