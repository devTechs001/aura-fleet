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
