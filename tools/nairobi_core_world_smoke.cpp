// Minimal harness: load the compiled Nairobi core world through the project's
// own road-network loader and exercise build/sample/project.
#include "aura/world/road_network.hpp"

#include <cstdio>
#include <string>

int main(int argc, char** argv) {
    const char* path = argc > 1 ? argv[1]
        : "data/generated/nairobi_core4_world.json";
    aura::world::RoadNetwork net;
    std::string error;
    if (!aura::world::loadRoadNetwork(path, net, error)) {
        std::fprintf(stderr, "load failed: %s\n", error.c_str());
        return 1;
    }
    std::printf("lanes=%zu lights=%zu bridges=%zu side=%s\n",
                net.laneCount(), net.lights.size(), net.bridges.size(),
                net.trafficSide == aura::world::TrafficSide::Left ? "left" : "right");
    std::printf("spawn lane=%d s=%.1f (lane length %.1f m)\n",
                net.spawnLane, net.spawnS,
                net.lane(net.spawnLane).length);

    std::size_t withNext = 0, nextTotal = 0;
    for (const auto& lane : net.lanes) {
        if (!lane.next.empty()) ++withNext;
        nextTotal += lane.next.size();
    }
    std::printf("lanes with next=%zu next edges=%zu\n", withNext, nextTotal);

    const aura::world::LaneSample s =
        net.sampleLane(net.spawnLane, net.spawnS);
    std::printf("spawn sample x=%.1f y=%.1f heading=%.3f\n", s.x, s.y, s.heading);

    const aura::world::LaneProjection p =
        net.projectToLane(net.spawnLane, s.x + 1.0, s.y);
    std::printf("project lateral=%.2f distance=%.2f\n", p.lateral, p.distance);
    return 0;
}
