#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/environment.hpp"
#include "engine/godot/aura_bridge.hpp"
#include <algorithm>
#include <chrono>
#include <fstream>
#include <nlohmann/json.hpp>

using namespace aura;
namespace {
const world::Polygon2 ring{{0,0},{10,0},{10,4},{4,4},{4,10},{0,10}};
world::Building building() {
    world::Building b;b.x=5;b.y=5;b.w=10;b.h=10;b.footprint=ring;return b;
}
}

AURA_TEST(source_polygon_validation_simple_concave_and_invalid) {
    EXPECT_TRUE(world::validPolygon2(ring));
    EXPECT_NEAR(world::polygonArea2(ring),128,1e-12);
    EXPECT_FALSE(world::validPolygon2({{0,0},{10,10},{0,10},{10,0}}));
    EXPECT_FALSE(world::validPolygon2({{0,0},{10,0},{5,0},{5,10},{0,10}}));
    EXPECT_FALSE(world::validPolygon2({{0,0},{10,0},{10,0},{0,10}}));
    EXPECT_FALSE(world::validPolygon2({{0,0},{1,0},{2,0}}));
    EXPECT_FALSE(world::validPolygon2({{0,0},{1,0}}));
}

AURA_TEST(source_building_concavity_is_not_a_solid_bounding_box) {
    auto b=building();
    EXPECT_FALSE(world::buildingContact(b,8,8,1).hit); // free L-shaped cut-out
    auto c=world::buildingContact(b,4.5,7,1);
    EXPECT_TRUE(c.hit);
    EXPECT_NEAR(c.nx,1,1e-12);EXPECT_NEAR(c.ny,0,1e-12);
    EXPECT_NEAR(c.penetration,0.5,1e-12);
    auto inside=world::buildingContact(b,3.5,7,1);
    EXPECT_TRUE(inside.hit);
    EXPECT_NEAR(inside.nx,1,1e-12);
    EXPECT_NEAR(inside.penetration,1.5,1e-12);
    EXPECT_FALSE(world::buildingContact(b,3.5+inside.nx*(inside.penetration+1e-6),7,1).hit);
    world::EnvironmentWorld env;env.buildings.push_back(b);
    EXPECT_TRUE(world::buildingAt(env,8,8,1)==nullptr);
    EXPECT_TRUE(world::buildingAt(env,3.5,7,1)!=nullptr);
}

AURA_TEST(source_polygon_contact_winding_boundary_and_corner) {
    auto reversed=ring;std::reverse(reversed.begin(),reversed.end());
    const auto a=world::circlePolygonContact(ring,3.5,7,1);
    const auto b=world::circlePolygonContact(reversed,3.5,7,1);
    EXPECT_TRUE(a.hit&&b.hit);EXPECT_NEAR(a.nx,b.nx,1e-12);
    EXPECT_NEAR(a.penetration,b.penetration,1e-12);
    const auto edge=world::circlePolygonContact(ring,0,5,1);
    EXPECT_TRUE(edge.hit);EXPECT_NEAR(edge.nx,-1,1e-12);EXPECT_NEAR(edge.ny,0,1e-12);
    const auto corner=world::circlePolygonContact(ring,10.5,-0.5,1);
    EXPECT_TRUE(corner.hit);EXPECT_NEAR(corner.nx,std::sqrt(0.5),1e-12);
    EXPECT_NEAR(corner.ny,-std::sqrt(0.5),1e-12);
    EXPECT_FALSE(world::circlePolygonContact(ring,0,0,-1).hit);
}

AURA_TEST(source_buildings_load_exact_ring_and_expose_same_shell_geometry) {
    engine::SimLoopBridge br;std::string error;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("../tests/fixtures/source_buildings.json"),
                             rt::paths::resolveData("vehicles/coach.json"),0,true,error));
    EXPECT_TRUE(br.buildingCount()==1);
    const auto* b=br.sourceBuilding(0);
    EXPECT_TRUE(b!=nullptr);
    if(b) {
        EXPECT_TRUE(b->footprint==ring);
        EXPECT_NEAR(b->heightM,12.8,1e-12);
        EXPECT_TRUE(b->sourceId=="synthetic/concave");
        EXPECT_TRUE(b->heightStatus=="synthetic-test-height");
    }
    EXPECT_TRUE(br.sourceBuilding(-1)==nullptr);
    EXPECT_TRUE(br.sourceBuilding(1)==nullptr);
}

AURA_TEST(source_building_loader_rejects_bad_rings_heights_and_identity) {
    std::ifstream input(rt::paths::resolveData("../tests/fixtures/source_buildings.json"));
    nlohmann::json original;input>>original;
    const auto path=std::filesystem::temp_directory_path()/
        ("aura-source-invalid-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".json");
    for(int variant=0;variant<5;++variant) {
        auto j=original;
        auto& item=j["environment"]["sourceBuildings"][0];
        if(variant==0) item["footprint"]={{0,0},{10,10},{0,10},{10,0}};
        if(variant==1) item["heightM"]=-2;
        if(variant==2) item.erase("heightStatus");
        if(variant==3) item["sourceId"]="";
        if(variant==4) {auto copy=item;j["environment"]["sourceBuildings"].push_back(copy);}
        {std::ofstream out(path);out<<j;}
        world::RoadNetwork net;world::EnvironmentWorld env;std::string error;
        EXPECT_TRUE(world::loadRoadNetwork(path,net,error));
        EXPECT_FALSE(world::loadEnvironment(path,net,env,error));
        EXPECT_FALSE(error.empty());
    }
    std::filesystem::remove(path);
}

// The terminal is an explicitly authored, isolated world; no OSM source identity
// is attached to its coach-sized footprints or local circulation lane.
AURA_TEST(cbd_terminal_spawn_clearance_and_authored_collision_layout) {
    const auto path=rt::paths::resolveData("scenes/cbd_terminal.json");
    std::ifstream input(path);nlohmann::json j;input>>j;
    EXPECT_FALSE(j.contains("geo"));
    EXPECT_FALSE(j["navigationReady"].get<bool>());
    EXPECT_FALSE(j["scene"]["geolocated"].get<bool>());
    EXPECT_TRUE(j["scene"]["bays"].size()==12);
    EXPECT_TRUE(j["scene"]["spawnBay"]=="B01");
    world::RoadNetwork net;world::EnvironmentWorld env;std::string error;
    EXPECT_TRUE(world::loadRoadNetwork(path,net,error));
    EXPECT_TRUE(world::loadEnvironment(path,net,env,error));
    EXPECT_TRUE(env.buildings.size()==j["scene"]["solids"].size());
    // Empty B01 and its forward pull-away corridor clear a coach envelope.
    for(double x=-72;x<-48;x+=1.0)
        EXPECT_TRUE(world::buildingAt(env,x,-27,1.4)==nullptr);
    EXPECT_TRUE(world::buildingAt(env,-39,-27,1.4)!=nullptr); // B02 coach
    EXPECT_TRUE(world::buildingAt(env,0,60,1.4)!=nullptr); // ticket hall
    EXPECT_TRUE(world::buildingAt(env,119,0,1.4)!=nullptr); // boundary
    engine::SimLoopBridge br;
    EXPECT_TRUE(br.loadWorld(path,rt::paths::resolveData("vehicles/mercedes_tourismo.json"),0,true,error));
    double x=0,y=0,yaw=0;br.playerPose(x,y,yaw);
    EXPECT_NEAR(x,-65,1e-9);EXPECT_NEAR(y,-27,1e-9);EXPECT_NEAR(yaw,0,1e-9);
    // GameServer applies explicit neutral after loading every vehicle.
    br.setGearMode(0);
    EXPECT_TRUE(br.cockpit().handbrake);EXPECT_TRUE(br.gearMode()==0);
    EXPECT_TRUE(br.agentCount()==0);
}

AURA_TEST(source_map_streamer_synthetic_multitile_and_window_hot_swap) {
    const auto tmpDir = std::filesystem::temp_directory_path() / "aura_source_streamer_test";
    std::filesystem::remove_all(tmpDir);
    std::filesystem::create_directories(tmpDir / "tiles");

    // 2x2 synthetic tiles exercising cross-tile road stitching + junction splitting + bridge
    {
        std::ofstream f(tmpDir / "index.json");
        f << R"({
            "city": "nairobi",
            "cellSizeM": 2000.0,
            "sourceFrameOriginLatLon": [-1.286389, 36.817223],
            "tiles": [
                {"id": "x0_y-1", "grid": [0, -1], "file": "tiles/x0_y-1.json"},
                {"id": "x0_y0",  "grid": [0,  0], "file": "tiles/x0_y0.json"},
                {"id": "x1_y0",  "grid": [1,  0], "file": "tiles/x1_y0.json"}
            ]
        })";
    }
    // Tile x0_y-1 has center (1000, -1000); local coords = world - (1000, -1000)
    {
        std::ofstream f(tmpDir / "tiles/x0_y-1.json");
        f << R"({
            "id": "x0_y-1",
            "grid": [0, -1],
            "buildings": [
                {"sourceId": "way/9001", "name": "Temple Block", "heightM": 24.0, "floors": 7,
                 "footprint": [[360.0, 910.0], [385.0, 910.0], [385.0, 935.0], [360.0, 935.0]]}
            ],
            "roads": [
                {"sourceId": "way/693744690", "highway": "service", "surface": "asphalt", "widthM": 8.4,
                 "startNodeIndex": 0, "endNodeIndex": 1, "nodeIds": [101, 102],
                 "points": [[286.5, 927.5], [253.93, 1000.27]]},
                {"sourceId": "way/693744690", "highway": "service", "surface": "asphalt", "widthM": 8.4,
                 "startNodeIndex": 2, "endNodeIndex": 3, "nodeIds": [103, 104],
                 "points": [[280.17, 997.88], [310.80, 942.27]]},
                {"sourceId": "way/693744691", "highway": "service", "surface": "asphalt", "widthM": 9.0,
                 "startNodeIndex": 0, "endNodeIndex": 2, "nodeIds": [201, 104, 202],
                 "points": [[363.67, 956.36], [310.80, 942.27], [280.85, 902.26]]},
                {"sourceId": "way/500", "name": "Temple Road", "highway": "secondary", "surface": "asphalt", "widthM": 11.0,
                 "startNodeIndex": 0, "endNodeIndex": 2, "nodeIds": [301, 201, 302],
                 "points": [[330.0, 900.0], [363.67, 956.36], [999.0, 1000.0]]}
            ],
            "details": [{"kind": "tree", "points": [[350.0, 905.0]]}]
        })";
    }
    // Tile x0_y0 has center (1000, 1000); local coords = world - (1000, 1000)
    {
        std::ofstream f(tmpDir / "tiles/x0_y0.json");
        f << R"({
            "id": "x0_y0",
            "grid": [0, 0],
            "buildings": [],
            "roads": [
                {"sourceId": "way/693744690", "highway": "service", "surface": "asphalt", "widthM": 8.4,
                 "startNodeIndex": 1, "endNodeIndex": 2, "nodeIds": [102, 103],
                 "points": [[253.93, -999.73], [280.17, -1002.12]]}
            ],
            "details": []
        })";
    }
    // Tile x1_y0 has center (3000, 1000)
    {
        std::ofstream f(tmpDir / "tiles/x1_y0.json");
        f << R"({
            "id": "x1_y0",
            "grid": [1, 0],
            "buildings": [],
            "roads": [
                {"sourceId": "way/500", "name": "Temple Road East", "highway": "secondary", "surface": "asphalt", "widthM": 11.0,
                 "startNodeIndex": 2, "endNodeIndex": 3, "nodeIds": [302, 303],
                 "points": [[-1001.0, -1000.0], [200.0, -800.0]]}
            ],
            "details": []
        })";
    }
    {
        std::ofstream f(tmpDir / "source_road_works.json");
        f << R"({
            "laneTags": {"way/500": [2, 0]},
            "elevatedBridges": [{
                "sourceId": "way/777",
                "name": "Test Viaduct",
                "highway": "trunk",
                "surface": "asphalt",
                "widthM": 10.5,
                "lanes": 2,
                "oneway": true,
                "effectiveDeckHeightM": 6.2,
                "rampLenM": 20.0,
                "anchorXY": [1500.0, -20.0],
                "nodeIds": [801, 802],
                "localPoints": [[0.0, 0.0, 0.0], [40.0, 0.0, 6.2], [90.0, 0.0, 0.0]]
            }, {
                "sourceId": "way/778",
                "name": "Cross-Tile Expressway Span",
                "highway": "motorway",
                "surface": "asphalt",
                "widthM": 11.0,
                "lanes": 2,
                "oneway": true,
                "effectiveDeckHeightM": 9.8,
                "hStartM": 9.8,
                "hEndM": 9.8,
                "rampIn": false,
                "rampOut": false,
                "rampLenM": 25.0,
                "anchorXY": [-500.0, 150.0],
                "nodeIds": [901, 902],
                "localPoints": [[0.0, 0.0, 9.8], [1600.0, 0.0, 9.8], [3300.0, 0.0, 9.8]]
            }],
            "turnRestrictions": [{
                "sourceId": "relation/9901",
                "fromWayId": "way/500",
                "viaNodeId": 201,
                "toWayId": "way/693744691",
                "restriction": "no_left_turn"
            }]
        })";
    }
    // Synthetic source_road_furniture.json with a signalized node near (1363.67, -43.64)
    {
        constexpr double kEarth = 6371008.8;
        constexpr double kRadToDeg = 180.0 / 3.14159265358979323846;
        const double lat0 = -1.286389, lon0 = 36.817223;
        const double cosLat0 = std::cos(lat0 / kRadToDeg);
        const double sigLat = lat0 + (-43.64 / kEarth) * kRadToDeg;
        const double sigLon = lon0 + (1363.67 / (kEarth * cosLat0)) * kRadToDeg;
        std::ofstream f(tmpDir / "source_road_furniture.json");
        f << "{\"records\":[{\"sourceId\":\"node/201\",\"anchorNodeId\":201,"
          << "\"kind\":\"traffic_signals\",\"latLon\":[" << sigLat << ","
          << sigLon << "]}]}";
    }

    engine::SimLoopBridge br;
    std::string error;
    EXPECT_TRUE(br.loadSourceMap(tmpDir.string(),
                                 rt::paths::resolveData("vehicles/mercedes_tourismo.json"),
                                 true, 0, error));
    EXPECT_TRUE(br.isSourceMapActive());
    EXPECT_TRUE(br.flyoverCount() == 2);
    EXPECT_TRUE(br.sourceMapStreamer().totalTurnRestrictionCount() == 1);
    EXPECT_TRUE(br.sourceMapStreamer().enforcedTurnRestrictionCount() >= 1);
    EXPECT_TRUE(br.sourceMapStreamer().activeSignalPoles().size() == 1);
    EXPECT_TRUE(br.tlGroupCount() == 2);
    EXPECT_TRUE(!br.envForTest().crossings.empty());
    EXPECT_TRUE(br.sourceMapStreamer().stationSpec().bays.size() == 12);

    double x0 = 0.0, y0 = 0.0, yaw0 = 0.0;
    br.playerPose(x0, y0, yaw0);
    EXPECT_NEAR(x0, 1287.438, 1.5);
    EXPECT_NEAR(y0, -11.697, 1.5);

    // Engage native C++ autopilot and verify smooth pull-away across junction
    br.setAutopilotEnabled(true);
    EXPECT_TRUE(br.autopilotEnabled());
    for (int i = 0; i < 240; ++i) {
        br.stepFrame(1.0 / 60.0);
    }
    double x1 = 0.0, y1 = 0.0, yaw1 = 0.0;
    br.playerPose(x1, y1, yaw1);
    EXPECT_TRUE(std::hypot(x1 - x0, y1 - y0) > 6.0);

    // Relocate across tile boundary into x1_y0: way/778 starts at x=-500 (outside
    // x1_y0's minX=-80), proving multi-tile viaduct bbox retention + elevated snap!
    EXPECT_TRUE(br.relocateToWorldPoint(2350.0, 150.0, 0.0, true, error, true));
    EXPECT_TRUE(!br.autopilotEnabled());
    EXPECT_TRUE(br.cockpit().handbrake);
    EXPECT_TRUE(br.gearMode() == 0);
    EXPECT_TRUE(br.sourceMapStreamer().currentCellX() == 1);
    EXPECT_TRUE(br.sourceMapStreamer().currentCellY() == 0);
    EXPECT_NEAR(br.playerElevation(), 9.8, 0.25);

    std::filesystem::remove_all(tmpDir);
}

AURA_TEST(nairobi_real_map_pack_bus_station_and_autopilot_streaming) {
    const std::filesystem::path packDir("data/generated/nairobi_upload_models_v1");
    if (!std::filesystem::exists(packDir / "index.json")) return; // optional gitignored pack in clean CI

    engine::SimLoopBridge br;
    std::string error;
    EXPECT_TRUE(br.loadSourceMap(packDir.string(),
                                 rt::paths::resolveData("vehicles/mercedes_tourismo.json"),
                                 true, 0, error));
    EXPECT_TRUE(br.isSourceMapActive());
    EXPECT_TRUE(br.laneCount() > 5000);
    EXPECT_TRUE(br.envForTest().buildings.size() > 8000);
    EXPECT_TRUE(br.flyoverCount() >= 20);
    EXPECT_TRUE(br.terminalCount() >= 4);
    EXPECT_TRUE(br.sourceMapStreamer().totalTurnRestrictionCount() == 197);
    EXPECT_TRUE(br.sourceMapStreamer().enforcedTurnRestrictionCount() >= 12);
    EXPECT_TRUE(br.sourceMapStreamer().activeSignalPoles().size() >= 6);
    EXPECT_TRUE(br.tlGroupCount() >= 4);
    EXPECT_TRUE(!br.envForTest().crossings.empty());

    double x = 0.0, y = 0.0, yaw = 0.0;
    br.playerPose(x, y, yaw);
    // Bay B01 sits inside Central Bus Station parcel way/125299163 on stitched way/693744690
    EXPECT_NEAR(x, 1287.438, 0.35);
    EXPECT_NEAR(y, -11.697, 0.35);
    EXPECT_TRUE(br.playerLane() >= 0);

    // Verify 40 m forward departure path out of Bay B01 has zero building/coach collision
    const double ca = std::cos(yaw), sa = std::sin(yaw);
    for (double d = 0.0; d <= 40.0; d += 2.0) {
        EXPECT_TRUE(world::buildingAt(br.envForTest(), x + ca * d, y + sa * d, 1.35) == nullptr);
    }

    // Engage native C++ autopilot and drive 8 seconds out onto way/693744691 / Temple Rd
    br.setAutopilotEnabled(true);
    for (int i = 0; i < 480; ++i) {
        br.stepFrame(1.0 / 60.0);
    }
    double x2 = 0.0, y2 = 0.0, yaw2 = 0.0;
    br.playerPose(x2, y2, yaw2);
    EXPECT_TRUE(std::hypot(x2 - x, y2 - y) > 25.0);

    // Elevated viaduct vs ground carriageway separation on Nairobi Expressway / Haile Selassie
    EXPECT_TRUE(br.relocateToWorldPoint(301.207, -594.771, -1.11, true, error, true));
    EXPECT_TRUE(br.playerElevation() > 8.5);
    EXPECT_TRUE(br.relocateToWorldPoint(315.4, -710.3, 0.4, true, error, false));
    EXPECT_TRUE(br.playerElevation() < 0.5);

    // Multi-cell county corridor dispatch: Westlands [-1, 0] -> Kiambu Rd [1, 1]
    EXPECT_TRUE(br.relocateToWorldPoint(-1284.6, 1991.2, 2.2, true, error));
    EXPECT_TRUE(br.sourceMapStreamer().currentCellX() == -1);
    EXPECT_TRUE(br.sourceMapStreamer().currentCellY() == 0);
    double wx = 0.0, wy = 0.0, wyaw = 0.0;
    br.playerPose(wx, wy, wyaw);
    EXPECT_TRUE(std::hypot(wx - (-1284.6), wy - 1991.2) < 35.0);

    EXPECT_TRUE(br.relocateToWorldPoint(2741.3, 2919.4, 0.9, true, error));
    EXPECT_TRUE(br.sourceMapStreamer().currentCellX() == 1);
    EXPECT_TRUE(br.sourceMapStreamer().currentCellY() == 1);
}
