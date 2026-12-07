// Phase 9 prep + Phase 8.1 feel tests: pedestrian generation/patrol
// determinism, terminal windows, bridge ped/terminal API, and the
// controls-smoothing contract (rate-limited pedals, speed-scaled steering).
#include <cmath>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/sim/gait.hpp"
#include "aura/world/pedestrians.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(terminals_load_from_world_json) {
    std::vector<world::Terminal> terms;
    std::string err;
    EXPECT_TRUE(world::loadTerminals(
        rt::paths::resolveData("worlds/four_biome_loop.json"), terms,
        err));
    EXPECT_TRUE(terms.size() == 3);
    EXPECT_TRUE(terms[0].lane == 4); // village terminal
    EXPECT_TRUE(terms[0].s1 > terms[0].s0);
    EXPECT_TRUE(terms[2].lane == 8); // east city stop
    EXPECT_TRUE(terms[0].name.size() > 0);
}

AURA_TEST(pedestrians_generate_on_sidewalk_deterministically) {
    world::RoadNetwork net;
    std::string nerr;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, nerr));
    std::vector<world::Terminal> terms;
    std::string terr;
    EXPECT_TRUE(world::loadTerminals(
        rt::paths::resolveData("worlds/four_biome_loop.json"), terms,
        terr));
    world::PedConfig cfg;
    std::vector<world::Pedestrian> a, b;
    world::generatePedestrians(net, terms, cfg, a);
    world::generatePedestrians(net, terms, cfg, b);
    EXPECT_TRUE(a.size() == terms.size() * 8); // perTerminal = 8
    // Deterministic: identical runs, identical humans.
    for (std::size_t i = 0; i < a.size(); ++i) {
        EXPECT_NEAR(a[i].x, b[i].x, 1e-12);
        EXPECT_NEAR(a[i].y, b[i].y, 1e-12);
        EXPECT_NEAR(a[i].speed, b[i].speed, 1e-12);
    }
    // Every pedestrian stands on the sidewalk line: right edge + offset,
    // inside their terminal window.
    for (std::size_t i = 0; i < a.size(); ++i) {
        const world::Pedestrian& p = a[i];
        const world::Terminal& t =
            terms[static_cast<std::size_t>(p.terminal)];
        const world::LaneProjection pr =
            net.projectToLane(t.lane, p.x, p.y);
        EXPECT_TRUE(pr.distance >= 0.0);
        const double edge = 0.5 * net.lanes[static_cast<std::size_t>(
                                                 t.lane)]
                                .width;
        EXPECT_NEAR(pr.distance, edge + cfg.sidewalkOffset, 0.6);
        EXPECT_TRUE(p.walkS >= 0.0 && p.walkS <= t.s1 - t.s0);
        EXPECT_TRUE(p.speed >= cfg.walkSpeedMin &&
                    p.speed <= cfg.walkSpeedMax);
    }
}

AURA_TEST(pedestrians_patrol_windows_and_pause) {
    world::RoadNetwork net;
    std::string nerr;
    EXPECT_TRUE(world::loadRoadNetwork(
        rt::paths::resolveData("worlds/four_biome_loop.json"), net, nerr));
    std::vector<world::Terminal> terms;
    std::string terr;
    EXPECT_TRUE(world::loadTerminals(
        rt::paths::resolveData("worlds/four_biome_loop.json"), terms,
        terr));
    world::PedConfig cfg;
    std::vector<world::Pedestrian> peds;
    world::generatePedestrians(net, terms, cfg, peds);
    const double dt = 1.0 / 60.0;
    double movedMax = 0.0;
    for (int f = 0; f < 60 * 30; ++f) { // 30 s of walking
        world::stepPedestrians(peds, terms, net, f * dt, dt);
        for (const world::Pedestrian& p : peds) {
            const world::Terminal& t =
                terms[static_cast<std::size_t>(p.terminal)];
            // Nobody leaves their terminal window (sidewalk pinned).
            EXPECT_TRUE(p.walkS >= -1e-6 && p.walkS <= t.s1 - t.s0 + 1e-6);
            movedMax = std::max(movedMax, std::fabs(p.walkS));
        }
    }
    // They actually walk (the crowd spreads out) and some paused at t=30.
    EXPECT_TRUE(movedMax > 5.0);
    int paused = 0;
    for (const world::Pedestrian& p : peds) paused += p.paused ? 1 : 0;
    EXPECT_TRUE(paused > 0);
    // Faces the walk direction: yaw matches heading + dir flip.
    const world::Pedestrian& p0 = peds[0];
    const world::LaneSample smp = net.sampleLane(
        terms[0].lane, terms[0].s0 + p0.walkS);
    const double expectYaw =
        smp.heading + (p0.dir < 0.0 ? M_PI : 0.0);
    EXPECT_NEAR(std::atan2(std::sin(p0.yaw - expectYaw),
                           std::cos(p0.yaw - expectYaw)),
                0.0, 1e-6);
}

AURA_TEST(bridge_serves_pedestrians_and_terminals) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 0, true, err));
    EXPECT_TRUE(br.terminalCount() == 3);
    EXPECT_TRUE(br.pedCount() == 24);
    for (int i = 0; i < br.pedCount(); ++i) {
        double x = 0, y = 0, yaw = 0;
        br.pedPose(i, x, y, yaw);
        EXPECT_TRUE(std::isfinite(x) && std::isfinite(y));
        EXPECT_TRUE(br.pedPhase(i) >= 0.0);
    }
    double tx = 0, ty = 0;
    br.terminalPose(1, tx, ty);
    EXPECT_TRUE(std::isfinite(tx) && std::isfinite(ty));
    EXPECT_NEAR(br.terminalRadius(0), 60.0, 1e-9); // (470-350)/2
}

AURA_TEST(controls_smooth_rate_limited_pedals_and_steering) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 0, true, err));
    br.setCockpitTargets(-1.0, -1.0, -1.0, -1.0, -1, false, false, true);
    const double dt = 1.0 / 60.0;
    // Slam full lock + full throttle: the smoothed state RAMPS, never jumps.
    double prevSt = 0.0, prevTh = 0.0;
    bool monotonic = true;
    for (int f = 0; f < 30; ++f) {
        br.setPlayerInputs(1.0, 0.0, 1.0);
        br.stepFrame(dt);
        const double st = br.smoothedSteer();
        const double th = br.smoothedThrottle();
        if (st < prevSt - 1e-9 || th < prevTh - 1e-9) monotonic = false;
        // Rate bound: at standstill the full-scale steer rate is 1.6/s,
        // throttle rise 2.6/s (per frame = 16 substeps of 1 ms).
        EXPECT_TRUE(st <= 1.6 * dt * 16.0 * (f + 1) + 1e-9);
        EXPECT_TRUE(th <= 2.6 * dt * 16.0 * (f + 1) + 1e-9);
        prevSt = st;
        prevTh = th;
    }
    EXPECT_TRUE(monotonic);
    EXPECT_NEAR(br.smoothedThrottle(), 1.0, 0.02); // spooled up
    // Release: return-to-center + pedal fall, still rate-limited.
    for (int f = 0; f < 60; ++f) {
        br.setPlayerInputs(0.0, 0.0, 0.0);
        br.stepFrame(dt);
    }
    EXPECT_NEAR(br.smoothedSteer(), 0.0, 1e-6);
    EXPECT_NEAR(br.smoothedThrottle(), 0.0, 1e-6);
}


AURA_TEST(human_gait_researched_cycle_and_speed_coupling) {
    using aura::sim::Gait;
    // Researched comfortable walk: stride 1.43 m at 1.4 m/s -> cadence 117 spm
    // (research band 115-120); cycle ~1.02 s (research ~1.1 s).
    EXPECT_NEAR(Gait::strideM(1.4), 1.43, 0.05);
    EXPECT_NEAR(Gait::cadenceSpm(1.4), 117.0, 4.0);
    EXPECT_NEAR(Gait::cycleS(1.4), 1.02, 0.12);
    // Cadence stays in the researched 90-120 spm band over 0.9-1.5 m/s and the
    // stride grows logarithmically (faster cadence rise, stride tapering).
    EXPECT_TRUE(Gait::cadenceSpm(0.9) >= 90.0 && Gait::cadenceSpm(0.9) <= 120.0);
    EXPECT_TRUE(Gait::cadenceSpm(1.5) <= 125.0);
    EXPECT_TRUE(Gait::strideM(1.8) > Gait::strideM(1.4));
    EXPECT_TRUE(Gait::strideM(1.8) - Gait::strideM(1.4) <
                     Gait::strideM(1.4) - Gait::strideM(0.9)); // log taper
    // Phase-rate coupling: one cycle advances exactly stride length (the
    // planted foot travels backward at v and never skates).
    const double v = 1.2, rate = Gait::phaseRateHz(v);
    EXPECT_NEAR(rate * Gait::strideM(v), v, 1e-9);
    // Sagittal joint arcs (degrees): hip +30 at heel strike -> -10 at terminal
    // stance; knee 5 contact / 18 loading / ~60 swing peak; ankle +10 DF at
    // heel rise, -20 PF at toe-off.
    EXPECT_NEAR(Gait::hipDeg(0.0), 30.0, 1e-6);
    EXPECT_NEAR(Gait::hipDeg(0.50), -10.0, 1e-6);
    EXPECT_NEAR(Gait::kneeDeg(0.0), 5.0, 1e-6);
    EXPECT_NEAR(Gait::kneeDeg(0.10), 18.0, 1e-6);
    EXPECT_TRUE(Gait::kneeSwingPeakDeg() > 55.0 && Gait::kneeSwingPeakDeg() < 65.0);
    EXPECT_NEAR(Gait::ankleDeg(0.45), 10.0, 1e-6);
    EXPECT_NEAR(Gait::ankleDeg(0.60), -20.0, 1e-6);
    // Stance/swing/double-support fractions.
    EXPECT_NEAR(Gait::kStanceFraction + Gait::kSwingFraction, 1.0, 1e-9);
    EXPECT_NEAR(Gait::kStanceFraction, 0.61, 1e-9);
    EXPECT_NEAR(Gait::kDoubleSupportFraction, 0.10, 1e-9);
}
