#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <nlohmann/json.hpp>

#include "aura/core/test.hpp"
#include "world_fixture.hpp"
#include "aura/rt/paths.hpp"
#include "aura/sim/road_suspension.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/environment.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(speed_hump_profile_is_smooth_and_bounds_contact) {
    world::SpeedHump h{4, 190.0, 3.66, 0.076};
    EXPECT_NEAR(world::speedHumpHeight(h, h.s), h.height, 1e-12);
    EXPECT_NEAR(world::speedHumpHeight(h, h.s-h.length/2), 0, 1e-12);
    EXPECT_NEAR(world::speedHumpHeight(h, h.s+h.length/2), 0, 1e-12);
    EXPECT_NEAR(world::speedHumpHeight(h, h.s-0.8), world::speedHumpHeight(h, h.s+0.8), 1e-12);
    EXPECT_LT(world::speedHumpHeight(h, h.s-h.length/2+0.001) / 0.001, 0.001);
    world::EnvironmentWorld env; env.speedHumps.push_back(h);
    EXPECT_NEAR(world::speedHumpAt(env, 4, 190, 0, 7), 0.076, 1e-12);
    EXPECT_NEAR(world::speedHumpAt(env, 5, 190, 0, 7), 0, 1e-12);
    EXPECT_NEAR(world::speedHumpAt(env, 4, 190, 3.36, 7), 0, 1e-12);
}

struct RoadResponse { double peakLoad{0}, peakHeave{0}, frontAt{-1}, rearAt{-1}, finalHeave{0}; };
static RoadResponse runHump(double speed) {
    world::SpeedHump h{0, 20.0, 3.66, 0.076};
    sim::RoadSuspension state;
    RoadResponse out;
    for (int k=0;k<static_cast<int>((20/speed + 6)*1000);++k) {
        const double t=k*0.001, front=speed*t;
        const std::array<double, 2> heights = {world::speedHumpHeight(h, front), world::speedHumpHeight(h, front-5.2)};
        if (heights[0]>0.01 && out.frontAt<0) out.frontAt=t;
        if (heights[1]>0.01 && out.rearAt<0) out.rearAt=t;
        sim::stepRoadSuspension(state, 19000, 3.2, 2.0, heights, 0.001);
        out.peakLoad=std::max(out.peakLoad, std::fabs(state.loadDelta[0]));
        out.peakHeave=std::max(out.peakHeave, std::fabs(state.heave));
        EXPECT_TRUE(std::isfinite(state.heave) && std::isfinite(state.pitch));
    }
    out.finalHeave=state.heave;
    return out;
}

AURA_TEST(speed_hump_suspension_responds_to_speed_and_axle_delay) {
    auto slow=runHump(3), fast=runHump(12);
    EXPECT_TRUE(slow.peakHeave > 0.001 && fast.peakHeave > 0.001);
    EXPECT_TRUE(fast.peakLoad > slow.peakLoad);
    EXPECT_NEAR(fast.rearAt-fast.frontAt, 5.2/12.0, 0.003);
    EXPECT_NEAR(slow.rearAt-slow.frontAt, 5.2/3.0, 0.003);
    EXPECT_NEAR(fast.finalHeave, 0, 1e-4);
    sim::VehicleParams p=sim::defaultRigidTruck();
    auto baseline=sim::makeVehicleState(p), perturbed=baseline;
    perturbed.roadLoadDelta[0]=10000;
    sim::stepVehicle(p,baseline,{},0.001); sim::stepVehicle(p,perturbed,{},0.001);
    EXPECT_NEAR(perturbed.lastFz[0]-baseline.lastFz[0],10000,1e-6);
}

AURA_TEST(authored_hump_render_samples_match_physics_profile) {
    engine::SimLoopBridge br; std::string err;
    auto path=test::worldFixture("physics_loop.json");
    EXPECT_TRUE(br.loadWorld(path, rt::paths::resolveData("vehicles/rigid_truck.json"), 0, true, err));
    EXPECT_TRUE(br.speedHumpCount()==2);
    for (int i=0;i<br.speedHumpCount();++i) {
        const auto* h=br.speedHump(i); auto poly=br.speedHumpPoly(i);
        EXPECT_TRUE(poly.size()==75);
        for (int k=0;k<=24;++k) {
            const double s=h->s-h->length/2+h->length*k/24;
            EXPECT_NEAR(poly[k*3+2],world::speedHumpHeight(*h,s),1e-12);
        }
    }
    EXPECT_NEAR(br.riverFlowSpeed(0), 0.65, 1e-12);
}

AURA_TEST(playable_vehicle_samples_hump_per_axle) {
    auto source=test::worldFixture("physics_loop.json");
    nlohmann::json j; {std::ifstream in(source); in >> j;}
    j["environment"]["speedHumps"] = {{{"lane",0},{"s",85.0},{"length",3.66},{"height",0.076}}};
    const auto temp=std::filesystem::temp_directory_path() /
        ("aura-hump-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".json");
    {std::ofstream out(temp); out << j;}
    engine::SimLoopBridge br; std::string err;
    const bool loaded=br.loadWorld(temp.string(), rt::paths::resolveData("vehicles/rigid_truck.json"), 0, true, err);
    std::filesystem::remove(temp);
    EXPECT_TRUE(loaded); if (!loaded) return;
    br.setCockpitTargets(-1,-1,-1,-1,-1,false,false,true);
    bool front=false, rear=false; double maxHeave=0;
    for (int f=0;f<60*18;++f) {
        br.setPlayerInputs(0.8,0,0); br.stepFrame(1.0/60.0);
        front |= br.playerRoadWheelHeight(0)>0.01;
        if (br.playerRoadWheelHeight(2)>0.01) { EXPECT_TRUE(front); rear=true; }
        maxHeave=std::max(maxHeave,std::fabs(br.playerRoadHeave()));
    }
    EXPECT_TRUE(front && rear && maxHeave>0.001);
}

AURA_TEST(river_flow_follows_polyline_and_drag_relaxes_relative_velocity) {
    world::RiverPath river; river.width=8; river.flowSpeed=0.6;
    river.px={0, 10, 10}; river.py={0, 0, 10};
    double cx=0, cy=0;
    EXPECT_TRUE(world::riverCurrentAt(river, 5, 1, cx, cy));
    EXPECT_NEAR(cx, 0.6, 1e-12); EXPECT_NEAR(cy, 0, 1e-12);
    EXPECT_TRUE(world::riverCurrentAt(river, 10, 8, cx, cy));
    EXPECT_NEAR(cx, 0, 1e-12); EXPECT_NEAR(cy, 0.6, 1e-12);
    EXPECT_FALSE(world::riverCurrentAt(river, 30, 30, cx, cy));
    double vx=2, vy=-1, vx2=vx, vy2=vy;
    world::applyRiverDrag(vx,vy,0,0.6,0.6,1);
    for (int i=0;i<100;++i) world::applyRiverDrag(vx2,vy2,0,0.6,0.6,0.01);
    EXPECT_NEAR(vx,vx2,1e-12); EXPECT_NEAR(vy,vy2,1e-12);
    EXPECT_TRUE(vx<2 && vy>-1 && vy<0.6);
    river.px={0,0}; river.py={0,0};
    EXPECT_FALSE(world::riverCurrentAt(river, 0,0,cx,cy));
}

AURA_TEST(playable_vehicle_is_pushed_by_authored_river_current) {
    auto source=test::worldFixture("physics_loop.json");
    nlohmann::json j; {std::ifstream in(source); in >> j;}
    // Depot starts on lane zero at station 50. Put a broad river around it,
    // with its authored flow perpendicular to the truck's heading.
    j["environment"]["rivers"] = {{{"name","test current"},{"width",40},
        {"flowSpeed",2.0},{"points",{{-450.0,-660.0},{-450.0,-540.0}}}}};
    j["environment"]["riparianSpacing"] = 0;
    const auto temp=std::filesystem::temp_directory_path() /
        ("aura-current-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".json");
    {std::ofstream out(temp); out << j;}
    engine::SimLoopBridge br; std::string err;
    const bool loaded=br.loadWorld(temp.string(), rt::paths::resolveData("vehicles/rigid_truck.json"),0,true,err);
    std::filesystem::remove(temp);
    EXPECT_TRUE(loaded); if (!loaded) return;
    double x0=0,y0=0,yaw=0; br.playerPose(x0,y0,yaw);
    for (int f=0;f<180;++f) br.stepFrame(1.0/60.0);
    double x1=0,y1=0; br.playerPose(x1,y1,yaw);
    EXPECT_TRUE(br.waterContact());
    EXPECT_TRUE(br.waterEntries()==1);
    EXPECT_TRUE(y1 > y0 + 0.001); // tire friction resists the current

}

AURA_TEST(speed_hump_loader_rejects_invalid_and_elevated_locations) {
    auto source=test::worldFixture("physics_loop.json");
    nlohmann::json j; {std::ifstream in(source); in >> j;}
    j["environment"]["speedHumps"] = {
        {{"lane",4},{"s",190},{"length",3.66},{"height",0.076}},
        {{"lane",4},{"s",350},{"length",3.66},{"height",0.076}}, // bridge
        {{"lane",10},{"s",700},{"length",3.66},{"height",0.076}}, // flyover
        {{"lane",4},{"s",0},{"length",3.66},{"height",0.076}}, // past start
        {{"lane",4},{"s",200},{"length",0.0},{"height",0.076}},
        {{"lane",99},{"s",200},{"length",3.66},{"height",0.076}}
    };
    const auto temp=std::filesystem::temp_directory_path() /
        ("aura-hump-validation-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".json");
    {std::ofstream out(temp); out << j;}
    world::RoadNetwork net; world::EnvironmentWorld env; std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(temp,net,err));
    const bool ok=world::loadEnvironment(temp,net,env,err);
    std::filesystem::remove(temp);
    EXPECT_TRUE(ok);
    EXPECT_TRUE(env.speedHumps.size()==1);
    if (!env.speedHumps.empty()) EXPECT_NEAR(env.speedHumps[0].s,190,1e-9);
}

AURA_TEST(pothole_is_a_smooth_radial_depression_not_a_lane_trigger) {
    world::EnvironmentWorld env;
    env.potholes.push_back({0, 20.0, 2.0, 0.12});
    EXPECT_NEAR(world::potholeHeightAt(env,0,20,0), -0.12, 1e-12);
    EXPECT_NEAR(world::potholeHeightAt(env,0,20,1), -0.06, 1e-12);
    EXPECT_NEAR(world::potholeHeightAt(env,0,21,0), -0.06, 1e-12);
    EXPECT_NEAR(world::potholeHeightAt(env,0,20,2.01), 0.0, 1e-12);
    EXPECT_NEAR(world::potholeHeightAt(env,1,20,0), 0.0, 1e-12);
    const double eps=1e-4;
    EXPECT_TRUE(std::fabs(world::potholeHeightAt(env,0,22-eps,0)/eps)<0.001);
    env.potholes.push_back({0,20.0,2.0,0.05});
    EXPECT_NEAR(world::potholeHeightAt(env,0,20,0), -0.12, 1e-12);
}

AURA_TEST(playable_potholes_drive_suspension_front_then_rear) {
    nlohmann::json j;
    {std::ifstream in(test::worldFixture("physics_loop.json")); in >> j;}
    j["environment"]["speedHumps"] = nlohmann::json::array();
    j["environment"]["potholes"] = {{{"lane",0},{"s",85.0},{"r",2.2},{"depth",0.12}}};
    const auto temp=std::filesystem::temp_directory_path() /
        ("aura-pothole-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".json");
    {std::ofstream out(temp); out << j;}
    engine::SimLoopBridge br; std::string err;
    const bool loaded=br.loadWorld(temp.string(), rt::paths::resolveData("vehicles/rigid_truck.json"),0,true,err);
    std::filesystem::remove(temp);
    EXPECT_TRUE(loaded); if (!loaded) return;
    br.setCockpitTargets(-1,-1,-1,-1,-1,false,false,true);
    bool front=false,rear=false; double maxHeave=0;
    for (int i=0;i<60*18;++i) {
        br.setPlayerInputs(0.8,0,0); br.stepFrame(1.0/60.0);
        front |= br.playerRoadWheelHeight(0)<-0.005;
        if (br.playerRoadWheelHeight(2)<-0.005) { EXPECT_TRUE(front); rear=true; }
        maxHeave=std::max(maxHeave,std::fabs(br.playerRoadHeave()));
    }
    EXPECT_TRUE(front && rear && maxHeave>0.001);
    EXPECT_TRUE(br.potholeHits()>=1 && br.potholeHits()<=2);
}

AURA_TEST(pothole_loader_rejects_unphysical_dimensions) {
    nlohmann::json j;
    {std::ifstream in(test::worldFixture("physics_loop.json")); in >> j;}
    const auto temp=std::filesystem::temp_directory_path() /
        ("aura-pothole-invalid-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".json");
    for (double radius : {-1.0,0.0,11.0}) {
        j["environment"]["potholes"]={{{"lane",0},{"s",85.0},{"r",radius},{"depth",0.12}}};
        {std::ofstream out(temp); out << j;}
        world::RoadNetwork net; world::EnvironmentWorld env; std::string err;
        EXPECT_TRUE(world::loadRoadNetwork(temp,net,err));
        EXPECT_FALSE(world::loadEnvironment(temp,net,env,err));
    }
    std::filesystem::remove(temp);
}

AURA_TEST(shared_road_alignment_matches_bridge_export_and_derivatives) {
    const auto path=test::worldFixture("alignment_loop.json");
    world::RoadNetwork net;world::EnvironmentWorld env;std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(path,net,err));
    EXPECT_TRUE(world::loadEnvironment(path,net,env,err));
    engine::SimLoopBridge br;
    EXPECT_TRUE(br.loadWorld(path,rt::paths::resolveData("vehicles/rigid_truck.json"),0,true,err));
    for(int lane=0;lane<static_cast<int>(net.laneCount());++lane){
        for(double station=1;station<net.lane(lane).length-1;station+=7.3){
            double slope=0;
            const double h=world::roadElevationAt(env,net,lane,station,&slope);
            EXPECT_NEAR(h,br.roadElevation(lane,station),1e-10);
            const double dz=(world::roadElevationAt(env,net,lane,station+1e-4)-
                             world::roadElevationAt(env,net,lane,station-1e-4))/2e-4;
            EXPECT_NEAR(std::tan(slope),dz,1e-5);
            EXPECT_TRUE(std::isfinite(h) && h>=0);
        }
    }
    for(int i=0;i<br.bridgeCount();++i){
        int lane=-1;double s0=0,s1=0;br.bridgeWindow(i,lane,s0,s1);
        const auto poly=br.bridgePoly(i,8);
        const auto endpoint=net.sampleLane(lane,s1);
        const auto left=br.bridgeRail(i,0),right=br.bridgeRail(i,1);
        EXPECT_TRUE(left.size()>=2 && right.size()>=2);
        EXPECT_TRUE(std::hypot(left[0]-right[0],left[1]-right[1])>=net.lane(lane).width);
        EXPECT_TRUE(poly.size()>=4);
        EXPECT_NEAR(poly[poly.size()-2],endpoint.x,1e-8);
        EXPECT_NEAR(poly.back(),endpoint.y,1e-8);
    }
}

AURA_TEST(closed_road_keeps_last_segment_length_and_corner) {
    world::RoadNetwork net;
    world::Lane lane; lane.id=0;lane.closed=true;
    lane.px={0,10,10,0,0};lane.py={0,0,10,10,0};
    net.lanes.push_back(lane);std::string err;
    EXPECT_TRUE(net.build(err));
    EXPECT_NEAR(net.lane(0).length,40,1e-10);
    const auto p=net.sampleLane(0,38);
    EXPECT_NEAR(p.x,0,1e-10);EXPECT_NEAR(p.y,2,1e-10);
    EXPECT_NEAR(net.projectToLane(0,0,2).s,38,1e-10);
}

AURA_TEST(terrain_contact_uses_rendered_triangle_not_bilinear_surface) {
    world::TerrainField t;t.cols=2;t.rows=2;t.cell=10;t.x0=t.y0=0;t.h={0,0,0,10};
    EXPECT_NEAR(t.contactHeightAt(2,2),0,1e-10);
    EXPECT_NEAR(t.contactHeightAt(8,8),6,1e-10);
    EXPECT_NEAR(t.contactHeightAt(10,10),10,1e-10);
    EXPECT_NEAR(t.contactHeightAt(-1,5),0,1e-10);
}

AURA_TEST(playable_vehicle_crosses_road_end_onto_shared_graded_terrain) {
    nlohmann::json j;
    {std::ifstream in(test::worldFixture("physics_loop.json"));in>>j;}
    j["lanes"]={{{"id",0},{"width",7},{"lanes",2},{"speedLimit",20},{"mu",0.85},
                 {"points",{{0,0},{3,1},{20,1}}},{"next",nlohmann::json::array()}}};
    j["spawn"]={{"lane",0},{"s",10}};
    j["zones"]=j["lights"]=j["bridges"]=nlohmann::json::array();
    j["environment"]={{"buildings",{{"perZone",0},{"roadsideStride",1000000}}}};
    j["terrain"]={{"cols",2},{"rows",2},{"cell",800},{"x0",-100},{"y0",-400},
                  {"heights",{{8,8},{24,24}}}};
    const auto temp=std::filesystem::temp_directory_path()/
        ("aura-terrain-contact-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".json");
    {std::ofstream out(temp);out<<j;}
    engine::SimLoopBridge br;std::string err;
    const auto vehicle=rt::paths::resolveData("vehicles/rigid_truck.json");
    bool loaded=br.loadWorld(temp.string(),vehicle,0,true,err);
    EXPECT_TRUE(loaded);if(!loaded){std::filesystem::remove(temp);return;}
    double x,y,yaw;br.playerPose(x,y,yaw);
    EXPECT_NEAR(x,3+10-std::sqrt(10.0),1e-6); // authored spawn station, not legacy s=50
    const auto geom=br.laneGeometry(0);bool corner=false;
    for(std::size_t i=0;i<geom.size();i+=4) if(std::fabs(geom[i]-3)<1e-9 && std::fabs(geom[i+1]-1)<1e-9) {
        corner=true;EXPECT_NEAR(geom[i+2],std::sqrt(10.0),1e-9);
    }
    EXPECT_TRUE(corner);
    br.setCockpitTargets(-1,-1,-1,-1,-1,false,false,true);
    world::TerrainField field;field.cols=br.terrainCols();field.rows=br.terrainRows();field.cell=br.terrainCell();
    field.x0=br.terrainX0();field.y0=br.terrainY0();field.h=br.terrainHeights();
    bool reachedHill=false,reachedCrossSlope=false;
    for(int i=0;i<60*45;++i) {
        br.setPlayerInputs(1,0,0);br.stepFrame(1.0/60);
        br.playerPose(x,y,yaw);
        if(x>30 && x<650) {
            EXPECT_NEAR(br.playerElevation(),field.contactHeightAt(x,y),0.01);
            if(br.playerElevation()>2) reachedHill=true;
            const double dx=std::cos(yaw),dy=std::sin(yaw),halfTrack=1.25;
            const double roll=std::atan2(
                field.contactHeightAt(x-dy*halfTrack,y+dx*halfTrack)-
                field.contactHeightAt(x+dy*halfTrack,y-dx*halfTrack),2.5);
            EXPECT_NEAR(br.playerTerrainRollRad(),roll,0.01);
            reachedCrossSlope |= std::fabs(br.playerTerrainRollRad())>0.001;
        }
    }
    EXPECT_TRUE(reachedHill && reachedCrossSlope);
    j["spawn"]["s"]=1000;{std::ofstream out(temp);out<<j;}
    EXPECT_FALSE(br.loadWorld(temp.string(),vehicle,0,true,err));
    std::filesystem::remove(temp);
}

AURA_TEST(dem_lane_ground_flyover_slope_and_provenance_guards) {
    nlohmann::json j;
    {std::ifstream in(test::worldFixture("physics_loop.json")); in >> j;}
    j["lanes"] = {{{"id", 0}, {"width", 7.5}, {"lanes", 2}, {"speedLimit", 22.0}, {"mu", 0.85},
                   {"points", {{0.0, 0.0}, {500.0, 0.0}}}, {"next", nlohmann::json::array()}}};
    j["spawn"] = {{"lane", 0}, {"s", 20.0}};
    j["zones"] = j["lights"] = j["bridges"] = nlohmann::json::array();
    j["environment"] = {
        {"groundDatumM", 1650.0},
        {"laneGround", {{{0.0, 1652.0}, {250.0, 1662.0}, {500.0, 1667.0}}}},
        {"flyovers", {{
            {"lane", 0}, {"s0", 200.0}, {"s1", 300.0},
            {"h", 8.0}, {"h0", 8.0}, {"h1", 8.5},
            {"rampLen", 160.0}, {"rampIn", true}, {"rampOut", true},
            {"name", "Uhuru Viaduct"}, {"status", "estimate"},
            {"method", "clearance from crossed road class"}, {"confidence", "medium"}
        }}},
        {"tunnels", {{
            {"wayId", 404}, {"name", "Waiyaki Underpass"},
            {"lanes", {0}}, {"status", "topology-only"}
        }}}
    };
    const auto temp = std::filesystem::temp_directory_path() /
        ("aura-dem-flyover-" + std::to_string(std::chrono::steady_clock::now().time_since_epoch().count()) + ".json");
    {std::ofstream out(temp); out << j;}
    world::RoadNetwork net; world::EnvironmentWorld env; std::string err;
    EXPECT_TRUE(world::loadRoadNetwork(temp.string(), net, err));
    EXPECT_TRUE(world::loadEnvironment(temp.string(), net, env, err));
    EXPECT_TRUE(env.laneGround.size() == 1u);
    EXPECT_TRUE(env.tunnels.size() == 1u);
    EXPECT_NEAR(world::flyoverRampLength(env.flyovers[0]), 160.0, 1e-9);
    // Ground-only before ramp (s = 20 m -> 2.0 + 20/250 * 10 = 2.8 m)
    EXPECT_NEAR(world::groundElevationAt(env, 0, 20.0), 2.8, 1e-9);
    EXPECT_NEAR(world::roadElevationAt(env, net, 0, 20.0), 2.8, 1e-9);
    // Mid-deck at s = 250 m: ground = 12.0 m, deck Hermite midpoint = 8.25 m -> 20.25 m
    EXPECT_NEAR(world::roadElevationAt(env, net, 0, 250.0), 20.25, 1e-9);
    // Combined slope matches central finite difference across ground + ramp + deck
    for (double s : {15.0, 90.0, 145.0, 225.0, 275.0, 340.0, 480.0}) {
        double slope = 0.0;
        const double h = world::roadElevationAt(env, net, 0, s, &slope);
        const double dz = (world::roadElevationAt(env, net, 0, s + 1e-4) -
                           world::roadElevationAt(env, net, 0, s - 1e-4)) / 2e-4;
        EXPECT_NEAR(std::tan(slope), dz, 1e-5);
        EXPECT_TRUE(std::isfinite(h) && h >= 2.0);
    }
    engine::SimLoopBridge br;
    EXPECT_TRUE(br.loadWorld(temp.string(), rt::paths::resolveData("vehicles/rigid_truck.json"), 0, true, err));
    EXPECT_TRUE(br.hasLaneGround());
    EXPECT_TRUE(br.tunnelCount() == 1);
    EXPECT_TRUE(std::string(br.flyoverStatus(0)) == "estimate");
    const auto geom = br.laneGeometry(0);
    EXPECT_TRUE(geom.size() >= 8u && geom.size() % 4u == 0u);
    for (std::size_t k = 0; k + 3 < geom.size(); k += 4) {
        EXPECT_NEAR(geom[k + 3], world::roadElevationAt(env, net, 0, geom[k + 2]), 1e-10);
    }

    // Provenance guard: 'measured' without 64-hex surveySourceSha256 must fail closed.
    j["environment"]["flyovers"][0]["status"] = "measured";
    {std::ofstream out(temp); out << j;}
    EXPECT_FALSE(world::loadEnvironment(temp.string(), net, env, err));

    // With valid 64-hex SHA-256, 'measured' loads cleanly.
    j["environment"]["flyovers"][0]["surveySourceSha256"] =
        "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    {std::ofstream out(temp); out << j;}
    EXPECT_TRUE(world::loadEnvironment(temp.string(), net, env, err));

    // Tunnel with fabricated status must fail closed.
    j["environment"]["tunnels"][0]["status"] = "cut-and-cover";
    {std::ofstream out(temp); out << j;}
    EXPECT_FALSE(world::loadEnvironment(temp.string(), net, env, err));
    std::filesystem::remove(temp);
}
