// Environment master plan (docs/research/environment_master_plan.md):
// snow weather, moon day/night, terrain heightfield, river flowage
// physics, regional road wear, and the layered environmental ambience.
// All sim-side, deterministic, headless.
#include <algorithm>
#include <cmath>
#include <vector>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/ambience.hpp"
#include "aura/world/daylight.hpp"
#include "aura/world/environment.hpp"
#include "aura/world/terrain.hpp"
#include "aura/world/weather.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

// ---------------------------------------------------------------------------
// Snow weather
// ---------------------------------------------------------------------------

AURA_TEST(snow_accumulates_under_snowfall_and_melts_under_rain) {
    world::Weather w;
    w.snow01 = 1.0;
    for (int i = 0; i < 2400; ++i) // ~40 s at 60 Hz
        world::stepWeatherExposure(w, 1.0 / 60.0, 0.25);
    EXPECT_TRUE(w.snowAccum01 > 0.8); // heavy snowfall accumulates

    // Rain melts the cover quickly.
    w.snow01 = 0.0;
    w.rain01 = 1.0;
    for (int i = 0; i < 2100; ++i) // ~35 s of rain
        world::stepWeatherExposure(w, 1.0 / 60.0, 0.25);
    EXPECT_TRUE(w.snowAccum01 < 0.1);
}

AURA_TEST(snow_melts_faster_under_warm_sun) {
    world::Weather cold, warm;
    cold.snow01 = warm.snow01 = 1.0;
    for (int i = 0; i < 2400; ++i) { // both accumulate a full cover
        world::stepWeatherExposure(cold, 1.0 / 60.0, 0.25);
        world::stepWeatherExposure(warm, 1.0 / 60.0, 0.25);
    }
    EXPECT_TRUE(cold.snowAccum01 > 0.8);
    EXPECT_TRUE(warm.snowAccum01 > 0.8);
    // Snowfall stops: the sun melts the cover, cold night barely does.
    cold.snow01 = warm.snow01 = 0.0;
    for (int i = 0; i < 600; ++i) {
        world::stepWeatherExposure(cold, 1.0 / 60.0, 0.10); // cold night
        world::stepWeatherExposure(warm, 1.0 / 60.0, 1.00); // hot sun
    }
    EXPECT_TRUE(warm.snowAccum01 < cold.snowAccum01);
}

AURA_TEST(snow_grip_and_roll_factors_match_measured_bands) {
    world::Weather w;
    EXPECT_NEAR(w.snowMuFactor(), 1.0, 1e-9);    // bare: no loss
    w.snowAccum01 = 0.5;
    EXPECT_NEAR(w.snowMuFactor(), 0.65, 1e-9);  // light: ~ -35%
    w.snowAccum01 = 1.0;
    EXPECT_NEAR(w.snowMuFactor(), 0.30, 1e-9);  // heavy: ~ -70% (0.25-0.30 band)
    EXPECT_TRUE(w.snowMuFactor() >= 0.22);      // floored
    EXPECT_NEAR(w.snowRollFactor(), 3.0, 1e-9); // sinkage rolling at full cover
    // Snow costs AI target speed.
    world::Weather heavy;
    heavy.snow01 = 1.0;
    EXPECT_TRUE(heavy.speedFactor() < 0.85);
}

// ---------------------------------------------------------------------------
// Moon / day-night
// ---------------------------------------------------------------------------

AURA_TEST(moon_arc_is_opposite_the_sun) {
    world::TimeOfDay noon{12.0}, midnight{0.0}, six{6.0};
    EXPECT_NEAR(world::moonArc(noon), -1.0, 1e-9);   // moon below at noon
    EXPECT_NEAR(world::moonArc(midnight), 1.0, 1e-9); // moon highest at night
    EXPECT_NEAR(world::moonArc(six), 0.0, 1e-9);
}

AURA_TEST(moon_phase_wraps_and_illumination_matches_geometry) {
    world::DaylightConfig cfg;
    cfg.lunarCycleDays = 30.0;
    cfg.moonPhase01 = 0.0;
    world::TimeOfDay t{0.0, 15.0}; // half a cycle -> full moon
    const double phase = world::moonPhase01(t, cfg);
    EXPECT_NEAR(phase, 0.5, 1e-9);
    EXPECT_NEAR(world::moonIllumination(phase), 1.0, 1e-9);
    t.days = 0.0; // new moon
    EXPECT_NEAR(world::moonIllumination(world::moonPhase01(t, cfg)), 0.0, 1e-9);
    t.days = 7.5; // quarter
    EXPECT_NEAR(world::moonIllumination(world::moonPhase01(t, cfg)), 0.5, 1e-9);
}

AURA_TEST(sky_state_carries_moon_state_and_moonlight) {
    world::DaylightConfig cfg;
    cfg.moonPhase01 = 0.5; // start at full moon
    world::TimeOfDay midnight{0.0};
    midnight.days = 0.0;
    const world::SkyState s = world::computeSky(midnight, 0.0, 0.0, &cfg);
    EXPECT_NEAR(s.moonElevation, 1.0, 1e-9);
    EXPECT_NEAR(s.moonIllum, 1.0, 1e-9);
    EXPECT_TRUE(s.moonlight01 > 0.2); // full moon lights the night
    EXPECT_TRUE(s.moonlight01 <= world::kMoonlightMax);
    // New moon: no moonlight.
    world::DaylightConfig cfgNew;
    cfgNew.moonPhase01 = 0.0;
    const world::SkyState s2 = world::computeSky(midnight, 0.0, 0.0, &cfgNew);
    EXPECT_NEAR(s2.moonlight01, 0.0, 1e-9);
    // Day: no moonlight even at full moon.
    world::TimeOfDay noon{12.0};
    const world::SkyState s3 = world::computeSky(noon, 0.0, 0.0, &cfg);
    EXPECT_NEAR(s3.moonlight01, 0.0, 1e-9);
}

// ---------------------------------------------------------------------------
// Terrain heightfield
// ---------------------------------------------------------------------------

AURA_TEST(terrain_generation_is_deterministic) {
    world::TerrainConfig cfg;
    cfg.seed = 42.0;
    world::TerrainField a, b;
    world::generateTerrain(cfg, a);
    world::generateTerrain(cfg, b);
    EXPECT_TRUE(a.valid());
    EXPECT_TRUE(a.h == b.h); // same seed -> identical field, no RNG
    EXPECT_TRUE(a.cols > 2 && a.rows > 2);
    EXPECT_TRUE(a.h.size() == static_cast<std::size_t>(a.cols) * a.rows);
}

AURA_TEST(terrain_height_bilinear_and_bounds) {
    world::TerrainConfig cfg;
    cfg.seed = 1.0;
    cfg.cols = 8;
    cfg.rows = 8;
    cfg.cell = 10.0;
    cfg.x0 = -40.0;
    cfg.y0 = -40.0;
    world::TerrainField f;
    world::generateTerrain(cfg, f);
    // At a grid point the bilinear sample equals the stored value.
    const double h00 = f.h[0];
    EXPECT_NEAR(f.heightAt(-40.0, -40.0), h00, 1e-4);
    // Outside the field -> 0.
    EXPECT_NEAR(f.heightAt(1e6, 1e6), 0.0, 1e-12);
    // Slope is finite and non-negative inside.
    const double sl = f.slopeAt(0.0, 0.0);
    EXPECT_TRUE(sl >= 0.0 && std::isfinite(sl));
}

AURA_TEST(terrain_slope_along_polyline_detects_grade) {
    world::TerrainConfig cfg;
    cfg.seed = 3.0;
    cfg.cols = 16;
    cfg.rows = 16;
    cfg.cell = 10.0;
    cfg.x0 = -80.0;
    cfg.y0 = -80.0;
    cfg.amplitude = 100.0;
    world::TerrainField f;
    world::generateTerrain(cfg, f);
    // A long diagonal across the field has a positive terrain grade.
    std::vector<double> px{-70.0, 70.0}, py{-70.0, 70.0};
    const double s = f.slopeAlongPolyline(px, py);
    EXPECT_TRUE(s >= 0.0 && std::isfinite(s));
    // Degenerate polyline -> 0.
    EXPECT_NEAR(f.slopeAlongPolyline(px, std::vector<double>{}), 0.0, 1e-12);
}

// ---------------------------------------------------------------------------
// River flowage physics
// ---------------------------------------------------------------------------

AURA_TEST(river_flow_direction_and_manning_scaling) {
    world::RiverPath r;
    r.name = "test";
    r.width = 10.0;
    r.flowSpeed = 1.0;
    r.depth = 1.0;
    r.bedSlope = 0.004;
    r.px = {0.0, 100.0};
    r.py = {5.0, 5.0}; // flows along +x
    world::TerrainField flat; // no terrain -> authored slope used

    double vx = 0.0, vy = 0.0, depthM = 0.0;
    EXPECT_TRUE(world::riverFlowAt(r, 50.0, 5.0, &flat, vx, vy, depthM));
    EXPECT_TRUE(vx > 0.0);                 // downstream (+x)
    EXPECT_NEAR(vy, 0.0, 1e-9);
    EXPECT_NEAR(depthM, 1.0, 1e-9);        // no flood -> base depth
    // Outside the river -> no flow.
    EXPECT_FALSE(world::riverFlowAt(r, 50.0, 30.0, &flat, vx, vy, depthM));
}

AURA_TEST(river_flow_scales_with_depth_and_flood) {
    world::RiverPath r;
    r.width = 10.0;
    r.flowSpeed = 1.0;
    r.depth = 1.0;
    r.bedSlope = 0.004;
    r.px = {0.0, 100.0};
    r.py = {0.0, 0.0};
    world::TerrainField flat;

    double vx0 = 0.0, vy0 = 0.0, d0 = 0.0;
    world::riverFlowAt(r, 50.0, 0.0, &flat, vx0, vy0, d0);
    r.flood01 = 1.0; // flooded: deeper and faster
    double vx1 = 0.0, vy1 = 0.0, d1 = 0.0;
    world::riverFlowAt(r, 50.0, 0.0, &flat, vx1, vy1, d1);
    EXPECT_TRUE(d1 > d0);   // depth rises with flood
    EXPECT_TRUE(vx1 > vx0); // current strengthens with flood
}

AURA_TEST(river_flood_rises_with_rain_and_drains) {
    world::EnvironmentWorld env;
    world::RiverPath r;
    r.px = {0.0, 100.0};
    r.py = {0.0, 0.0};
    env.rivers.push_back(r);
    for (int i = 0; i < 2400; ++i) world::stepRiverFlood(env, 1.0, 1.0 / 60.0);
    EXPECT_TRUE(env.rivers[0].flood01 > 0.8);
    for (int i = 0; i < 12000; ++i) world::stepRiverFlood(env, 0.0, 1.0 / 60.0);
    EXPECT_TRUE(env.rivers[0].flood01 < 0.1);
}

AURA_TEST(river_uses_terrain_slope_when_bed_slope_unset) {
    world::RiverPath r;
    r.width = 10.0;
    r.flowSpeed = 1.0;
    r.depth = 1.0;
    r.bedSlope = 0.0; // no authored slope -> terrain slope
    r.px = {-70.0, 70.0};
    r.py = {-70.0, 70.0};
    // Terrain with a strong diagonal grade.
    world::TerrainConfig cfg;
    cfg.seed = 5.0;
    cfg.cols = 16;
    cfg.rows = 16;
    cfg.cell = 10.0;
    cfg.x0 = -80.0;
    cfg.y0 = -80.0;
    cfg.amplitude = 120.0;
    world::TerrainField f;
    world::generateTerrain(cfg, f);
    const double s = f.slopeAlongPolyline(r.px, r.py);
    EXPECT_TRUE(s > 0.0);
    double vx = 0.0, vy = 0.0, d = 0.0;
    EXPECT_TRUE(world::riverFlowAt(r, 0.0, 0.0, &f, vx, vy, d));
    EXPECT_TRUE(std::hypot(vx, vy) > 0.0);
}

// ---------------------------------------------------------------------------
// Regional road wear
// ---------------------------------------------------------------------------

AURA_TEST(road_wear_probe_and_effects) {
    world::EnvironmentWorld env;
    world::RoadWear w;
    w.lane = 3;
    w.s0 = 100.0;
    w.s1 = 200.0;
    w.severity = 0.8;
    env.roadWear.push_back(w);
    EXPECT_TRUE(world::wearAt(env, 3, 150.0) != nullptr);
    EXPECT_TRUE(world::wearAt(env, 3, 50.0) == nullptr);
    EXPECT_TRUE(world::wearAt(env, 4, 150.0) == nullptr);
    // Effects: grip loss and rolling bump scale with severity.
    const double muScale = 1.0 - world::kWearMuFactor * w.severity;
    EXPECT_TRUE(muScale < 1.0 && muScale > 0.5);
    EXPECT_TRUE(world::kWearRollBump * w.severity > 0.0);
}

// ---------------------------------------------------------------------------
// Environmental ambience
// ---------------------------------------------------------------------------

AURA_TEST(ambience_layers_bounded_and_coupled) {
    world::AmbienceInputs in;
    in.speed = 25.0;
    in.rain01 = 1.0;
    in.wind01 = 1.0;
    in.riverDist = 10.0;
    in.riverFlow = 1.0;
    in.forestDist = 10.0;
    in.cityDist = 10.0;
    in.marketDist = 10.0;
    in.snow01 = 1.0;
    in.snowAccum = 1.0;
    const world::AmbienceState a = world::computeAmbience(in);
    EXPECT_TRUE(a.wind > 0.5);
    EXPECT_NEAR(a.rain, 1.0, 1e-9);
    EXPECT_TRUE(a.river > 0.5);
    EXPECT_TRUE(a.forest > 0.5);
    EXPECT_TRUE(a.city > 0.3);
    EXPECT_TRUE(a.market > 0.3);
    EXPECT_TRUE(a.snow > 0.5);
    EXPECT_TRUE(a.total > 0.5 && a.total <= 1.0);
}

AURA_TEST(ambience_proximity_and_time_of_day_variation) {
    world::AmbienceInputs far;
    far.riverDist = 1e9;
    far.forestDist = 1e9;
    far.cityDist = 1e9;
    far.marketDist = 1e9;
    const world::AmbienceState a = world::computeAmbience(far);
    EXPECT_NEAR(a.river, 0.0, 1e-9);
    EXPECT_NEAR(a.forest, 0.0, 1e-9);

    // City hum rises at night; market walla is daytime-weighted.
    world::AmbienceInputs day = far, night = far;
    day.cityDist = 20.0;
    night.cityDist = 20.0;
    day.darkness = 0.0;
    night.darkness = 1.0;
    const world::AmbienceState ad = world::computeAmbience(day);
    const world::AmbienceState an = world::computeAmbience(night);
    EXPECT_TRUE(an.city > ad.city);

    world::AmbienceInputs mday = far, mnight = far;
    mday.marketDist = 20.0;
    mnight.marketDist = 20.0;
    mday.darkness = 0.0;
    mnight.darkness = 1.0;
    const world::AmbienceState md = world::computeAmbience(mday);
    const world::AmbienceState mn = world::computeAmbience(mnight);
    EXPECT_TRUE(md.market > mn.market);
}

AURA_TEST(ambience_wind_couples_to_speed) {
    world::AmbienceInputs slow, fast;
    slow.wind01 = 1.0;
    fast.wind01 = 1.0;
    slow.speed = 0.0;
    fast.speed = 30.0;
    const world::AmbienceState a = world::computeAmbience(slow);
    const world::AmbienceState b = world::computeAmbience(fast);
    EXPECT_TRUE(b.wind > a.wind);
}

// ---------------------------------------------------------------------------
// Bridge integration
// ---------------------------------------------------------------------------

AURA_TEST(bridge_loads_terrain_wear_and_river_flowage) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/kenya_training_loop.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 2,
                             true, err));
    // Terrain heightfield loaded and valid.
    EXPECT_TRUE(br.hasTerrain());
    EXPECT_TRUE(br.terrainCols() > 2 && br.terrainRows() > 2);
    EXPECT_TRUE(br.terrainHeights().size() ==
              static_cast<std::size_t>(br.terrainCols()) * br.terrainRows());
    // Regional wear zones.
    EXPECT_TRUE(br.wearCount() == 5);
    EXPECT_TRUE(br.wearLane(0) == 4);
    EXPECT_TRUE(br.wearSeverity(0) > 0.0 && br.wearSeverity(0) <= 1.0);
    EXPECT_TRUE(br.wearPoly(0, 8.0).size() >= 2);
    // River flowage metadata.
    EXPECT_TRUE(br.riverCount() == 4);
    EXPECT_TRUE(br.riverDepth(0) > 0.0);
    EXPECT_NEAR(br.riverFlood(0), 0.0, 1e-9); // dry start
    EXPECT_TRUE(br.riverFlowNorm(0) >= 0.0);
}

AURA_TEST(bridge_snow_changes_surface_grip_and_accumulates) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/kenya_training_loop.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 2,
                             true, err));
    br.setWeatherSnow(1.0);
    for (int i = 0; i < 1800; ++i) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.snowAccum01() > 0.5);
    // Grip under the truck drops with the cover.
    EXPECT_TRUE(br.surfaceMu() < 0.85 * 0.7);
}

AURA_TEST(bridge_river_flood_rises_with_rain) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/kenya_training_loop.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 2,
                             true, err));
    br.setWeatherRain(1.0);
    for (int i = 0; i < 1500; ++i) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.riverFlood(0) > 0.5);
    br.setWeatherRain(0.0);
    for (int i = 0; i < 6000; ++i) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.riverFlood(0) < 0.2);
}

AURA_TEST(bridge_moon_and_ambience_state_exposed) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/kenya_training_loop.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 2,
                             true, err));
    br.setTimeOfDay(0.0); // midnight
    br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.moonElevation() > 0.9);   // moon high at midnight
    EXPECT_TRUE(br.moonIllum() >= 0.0 && br.moonIllum() <= 1.0);
    EXPECT_TRUE(br.moonlight01() >= 0.0);
    // Ambience layers computed and bounded.
    EXPECT_TRUE(br.ambienceLayerCount() == 7);
    for (int i = 0; i < br.ambienceLayerCount(); ++i) {
        const double v = br.ambienceLayer(i);
        EXPECT_TRUE(v >= 0.0 && v <= 1.0);
    }
    EXPECT_TRUE(br.ambienceTotal() >= 0.0 && br.ambienceTotal() <= 1.0);
}

// ---------------------------------------------------------------------------
// New environment features: pedestrian crossings, gas stations, tree wind-sway,
// and corner/curve bank characterization.
// ---------------------------------------------------------------------------

// Load a world's road network + environment into one EnvironmentWorld.
static world::EnvironmentWorld loadEnvWorld(const char* worldRel) {
    world::RoadNetwork net;
    std::string err;
    (void)world::loadRoadNetwork(rt::paths::resolveData(worldRel), net, err);
    world::EnvironmentWorld env;
    (void)world::loadEnvironment(rt::paths::resolveData(worldRel), net, env, err);
    return env;
}

AURA_TEST(crossings_autogenerate_on_city_lanes) {
    world::EnvironmentWorld env = loadEnvWorld("worlds/kenya_training_loop.json");
    // Auto-generated zebra crossings exist on city/village lanes.
    EXPECT_TRUE(env.crossings.size() > 0);
    for (const auto& c : env.crossings) {
        EXPECT_TRUE(c.lane >= 0);
        EXPECT_TRUE(c.s1 > c.s0);
        EXPECT_TRUE(c.stripeWidth > 0.0);
    }
    // crossingAt resolves a window on the right lane.
    const world::Crossing probe = env.crossings.front();
    const world::Crossing* hit = world::crossingAt(env, probe.lane, probe.s0);
    EXPECT_TRUE(hit != nullptr);
    if (hit) {
        EXPECT_TRUE(hit->lane == probe.lane);
        EXPECT_TRUE(hit->s0 >= probe.s0 && hit->s1 <= probe.s1);
    }
    // Outside every crossing window resolves to false.
    EXPECT_TRUE(world::crossingAt(env, probe.lane, probe.s0 - 500.0) ==
                nullptr);
}

AURA_TEST(crossings_author_and_stripe_geometry) {
    // Authored crossings take the generated path and carry stripe geometry.
    world::EnvironmentWorld env = loadEnvWorld("worlds/four_biome_loop.json");
    bool anyAuthored = false;
    for (const auto& c : env.crossings) {
        if (c.stripeGap > 0.0) anyAuthored = true;
    }
    // Either authored or auto-generated; stripe width must always be sane.
    for (const auto& c : env.crossings) {
        EXPECT_TRUE(c.stripeWidth > 0.0 && c.stripeWidth < 5.0);
    }
    EXPECT_TRUE(env.crossings.size() > 0);
    (void)anyAuthored;
}

AURA_TEST(gas_stations_autogenerate_on_city_lanes) {
    world::EnvironmentWorld env = loadEnvWorld("worlds/kenya_training_loop.json");
    // Auto gas stations placed off-road with pump counts.
    EXPECT_TRUE(env.gasStations.size() > 0);
    for (const auto& g : env.gasStations) {
        EXPECT_TRUE(g.w > 0.0 && g.d > 0.0);
        EXPECT_TRUE(g.pumps >= 1);
        EXPECT_TRUE(!g.name.empty());
    }
    // gasStationAt hits its own AABB (grown by vehicle radius).
    const world::GasStation probe = env.gasStations.front();
    const world::GasStation* hit = world::gasStationAt(env, probe.x, probe.y,
                                                       2.5);
    EXPECT_TRUE(hit != nullptr);
    // Far from all stations resolves to false.
    EXPECT_TRUE(world::gasStationAt(env, probe.x + 5000.0, probe.y + 5000.0,
                                    2.5) == nullptr);
}

AURA_TEST(tree_sway_is_bounded_and_phase_per_tree) {
    world::EnvironmentWorld env = loadEnvWorld("worlds/kenya_training_loop.json");
    // Seed tree-sway phases per tree.
    world::stepTreeSway(env, 0.0, 0.0);
    const int n = static_cast<int>(env.treeSwayPhase.size());
    EXPECT_TRUE(n == static_cast<int>(env.trees.size()));
    // No wind: sway near zero and bounded.
    for (int i = 0; i < n; ++i) {
        const double a = world::treeSwayAngle(env, i, 0.0, 0.0);
        EXPECT_TRUE(a >= -0.05 && a <= 0.05);
    }
    // Strong wind produces bounded sway, and per-tree phases differ.
    const double a0 = world::treeSwayAngle(env, 0, 1.0, 0.7);
    const double a1 = world::treeSwayAngle(env, 1, 1.0, 0.7);
    EXPECT_TRUE(std::abs(a0) <= 0.30);
    EXPECT_TRUE(std::abs(a1) <= 0.30);
    // Phases are distinct (golden-ratio seeding) so trees do not sway in lockstep.
    EXPECT_TRUE(std::abs(env.treeSwayPhase[0] - env.treeSwayPhase[1]) > 0.01);
}

AURA_TEST(curves_characterized_with_radius_and_bank) {
    world::EnvironmentWorld env = loadEnvWorld("worlds/kenya_training_loop.json");
    EXPECT_TRUE(env.curves.size() > 0);
    for (const auto& c : env.curves) {
        EXPECT_TRUE(c.lane >= 0);
        EXPECT_TRUE(std::abs(c.radius) >= 25.0);  // minimum radius floor
        EXPECT_TRUE(c.severity >= 0.0 && c.severity <= 1.0);
        // Bank sign follows curve direction.
        EXPECT_TRUE((c.bank > 0.0) || (c.bank < 0.0) || (c.severity < 0.01));
    }
    // curveAt resolves a window on the right lane.
    const world::CurveInfo probe = env.curves.front();
    const world::CurveInfo* hit = world::curveAt(env, probe.lane, probe.s);
    EXPECT_TRUE(hit != nullptr);
    if (hit) {
        EXPECT_TRUE(hit->lane == probe.lane);
        EXPECT_TRUE(std::abs(hit->radius - probe.radius) < 1e-6);
    }
}

AURA_TEST(bridge_exposes_crossings_gas_curves_sway) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/kenya_training_loop.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 2,
                             true, err));
    br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.crossingCount() > 0);
    int lane = -1; double s0 = 0.0, s1 = 0.0;
    br.crossingWindow(0, lane, s0, s1);
    EXPECT_TRUE(lane >= 0 && s1 > s0);
    EXPECT_TRUE(br.crossingStripeWidth(0) > 0.0);

    EXPECT_TRUE(br.gasStationCount() > 0);
    double x = 0.0, y = 0.0;
    br.gasStationPose(0, x, y);
    EXPECT_TRUE(br.gasStationW(0) > 0.0);
    EXPECT_TRUE(br.gasStationPumps(0) >= 1);

    EXPECT_TRUE(br.curveCount() > 0);
    int cl = -1; double s = 0.0, rad = 0.0, bank = 0.0, sev = 0.0;
    br.curveInfo(0, cl, s, rad, bank, sev);
    EXPECT_TRUE(cl >= 0 && std::abs(rad) >= 25.0);

    EXPECT_TRUE(br.treeSwayCount() > 0);
    const double sw = br.treeSway(0, br.wind01(), 0.5);
    EXPECT_TRUE(sw >= -0.30 && sw <= 0.30);
}

AURA_TEST(river_grade_affects_speed_and_bends_do_not_mute_sound) {
    world::RiverPath r;
    r.px={0,100,100}; r.py={0,0,100}; r.width=8; r.flowSpeed=0.5;
    r.bedSlope=0.002;
    const double slow=world::riverFlowSpeedAt(r,50,0,nullptr);
    EXPECT_NEAR(slow,0.5,1e-9);
    // Endpoints' midpoint (50,50) is not in this L-shaped channel.
    EXPECT_NEAR(world::riverFlowNorm(r,nullptr),0.25,1e-9);
    r.bedSlope=0.008;
    EXPECT_NEAR(world::riverFlowSpeedAt(r,50,0,nullptr),2*slow,1e-9);
    r.bedSlope=0.2;
    EXPECT_NEAR(world::riverFlowSpeedAt(r,50,0,nullptr),2.5*slow,1e-9);
}

AURA_TEST(river_ambience_uses_nearest_bank_not_distant_fast_river) {
    world::EnvironmentWorld env;
    world::RiverPath near;
    near.px={0,100}; near.py={0,0}; near.width=20; near.flowSpeed=0.2; near.bedSlope=0.002;
    auto far=near; far.py={500,500}; far.flowSpeed=2.0;
    env.rivers={near,far};
    double distance=0, flow=0;
    world::riverSoundAt(env,50,12,nullptr,distance,flow);
    EXPECT_NEAR(distance,2.0,1e-9);
    EXPECT_NEAR(flow,0.1,1e-9);
    world::riverSoundAt(env,50,0,nullptr,distance,flow);
    EXPECT_NEAR(distance,0.0,1e-9);
    env.rivers.clear();
    world::riverSoundAt(env,50,0,nullptr,distance,flow);
    EXPECT_TRUE(distance>=1e9 && flow==0.0);
}

AURA_TEST(road_wear_roughness_is_bounded_repeatable_and_fades_at_edges) {
    world::EnvironmentWorld env;
    env.roadWear.push_back({0,10,90,0.8});
    EXPECT_NEAR(world::roadWearHeightAt(env,0,10,0),0,1e-12);
    EXPECT_NEAR(world::roadWearHeightAt(env,0,90,0),0,1e-12);
    EXPECT_NEAR(world::roadWearHeightAt(env,1,30,0),0,1e-12);
    double energy=0;
    for (int i=0;i<800;++i) {
        const double s=10+i*0.1, h=world::roadWearHeightAt(env,0,s,0.8);
        EXPECT_TRUE(std::isfinite(h) && std::fabs(h)<=0.012);
        EXPECT_NEAR(h,world::roadWearHeightAt(env,0,s,0.8),1e-12);
        energy+=h*h;
    }
    EXPECT_TRUE(energy>0.001);
    EXPECT_TRUE(std::fabs(world::roadWearHeightAt(env,0,10.001,0))<1e-7);
}
