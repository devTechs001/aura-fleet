// Minimal harness: load the compiled Nairobi core world through the project's
// own road-network and environment loaders, then exercise the vertical profile.
#include "aura/world/environment.hpp"
#include "aura/world/road_network.hpp"

#include <algorithm>
#include <cmath>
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

    aura::world::EnvironmentWorld env;
    if (!aura::world::loadEnvironment(path, net, env, error)) {
        std::fprintf(stderr, "environment load failed: %s\n", error.c_str());
        return 1;
    }
    std::printf("flyovers=%zu sites=%zu trees=%zu rivers=%zu groundLanes=%zu tunnels=%zu\n",
                env.flyovers.size(), env.sites.size(), env.trees.size(),
                env.rivers.size(), env.laneGround.size(), env.tunnels.size());
    if (!env.flyovers.empty()) {
        const aura::world::Flyover& f = env.flyovers.front();
        const double ramp = aura::world::flyoverRampLength(f);
        std::printf("first flyover lane=%d h=%.1f s0=%.1f s1=%.1f "
                    "rampIn=%d rampOut=%d name=%s\n",
                    f.lane, f.h, f.s0, f.s1, f.rampIn ? 1 : 0,
                    f.rampOut ? 1 : 0, f.name.c_str());
        for (double at : {f.s0 - ramp, f.s0 - 0.5 * ramp, f.s0,
                          0.5 * (f.s0 + f.s1), f.s1,
                          f.s1 + 0.5 * ramp, f.s1 + ramp}) {
            double slope = 0.0;
            bool joint = false;
            const double h = aura::world::roadElevationAt(env, net, f.lane, at,
                                                         &slope, &joint);
            std::printf("  s=%.1f height=%.3f grade=%.4f joint=%d\n",
                        at, h, std::tan(slope), joint ? 1 : 0);
        }
    }

    // A deck split across several source lanes must not step at the joins.
    int discontinuities = 0;
    for (const auto& f : env.flyovers) {
        const auto& lane = net.lane(f.lane);
        for (int nxt : lane.next) {
            const auto it = std::find_if(
                env.flyovers.begin(), env.flyovers.end(),
                [&](const aura::world::Flyover& other) {
                    return other.lane == nxt;
                });
            if (it == env.flyovers.end()) continue;
            const double end = aura::world::roadElevationAt(
                env, net, f.lane, f.s1);
            const double start = aura::world::roadElevationAt(
                env, net, nxt, it->s0);
            if (std::fabs(end - start) > 0.01) {
                if (discontinuities < 5) {
                    std::printf("  deck step lane %d->%d: %.3f -> %.3f\n",
                                f.lane, nxt, end, start);
                }
                ++discontinuities;
            }
        }
    }
    std::printf("internal deck steps > 1 cm: %d\n", discontinuities);
    return discontinuities == 0 ? 0 : 2;
}
