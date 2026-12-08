#include "aura/core/test.hpp"
#include "world_fixture.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/regional_climate.hpp"
#include "engine/godot/aura_bridge.hpp"
#include <limits>

using namespace aura;

AURA_TEST(regional_climate_is_stateless_repeatable_and_smooth) {
    world::RegionalClimateConfig cfg;
    // Exercise the same runtime entry point for both samples. Optimizers can
    // round two separately specialized inline copies differently (one ULP),
    // which is not weather state. Keep exact replay checks; do not loosen them.
    using Sampler = world::RegionalConditions (*)(const world::RegionalClimateConfig&, double, double);
    Sampler volatile sample = &world::regionalConditions;
    const auto a = sample(cfg, 12.0, 6.5);
    (void)sample(cfg, 100.0, 20.0);
    const auto b = sample(cfg, 12.0, 6.5);
    EXPECT_NEAR(a.rain01, b.rain01, 0);
    EXPECT_NEAR(a.wind01, b.wind01, 0);
    EXPECT_NEAR(a.fog01, b.fog01, 0);
    EXPECT_NEAR(a.snow01, b.snow01, 0);
    EXPECT_NEAR(a.temperatureC, b.temperatureC, 0);
    const auto before = world::regionalConditions(cfg, 12.0, 9.0 - 1e-6);
    const auto after = world::regionalConditions(cfg, 12.0, 9.0 + 1e-6);
    EXPECT_NEAR(before.rain01, after.rain01, 1e-5);
    EXPECT_NEAR(before.wind01, after.wind01, 1e-5);
    const auto midnightA = world::regionalConditions(cfg, 12.0, 24.0);
    const auto midnightB = world::regionalConditions(cfg, 13.0, 0.0);
    EXPECT_NEAR(midnightA.rain01, midnightB.rain01, 1e-12);
    EXPECT_NEAR(midnightA.temperatureC, midnightB.temperatureC, 1e-12);
}

AURA_TEST(regional_climate_kenya_has_no_normal_city_snow) {
    world::RegionalClimateConfig cfg;
    for (int r = 0; r < 4; ++r) {
        cfg.region = static_cast<world::ClimateRegion>(r);
        cfg.elevationM = r == 1 ? 20.0 : 1795.0;
        for (int d = 0; d < 365; ++d) {
            const auto c = world::regionalConditions(cfg, d, 6.0);
            EXPECT_TRUE(c.rain01 >= 0 && c.rain01 <= 1);
            EXPECT_TRUE(c.fog01 >= 0 && c.fog01 <= 1);
            EXPECT_TRUE(c.wind01 >= 0 && c.wind01 <= 1);
            EXPECT_NEAR(c.snow01, 0.0, 0);
        }
    }
}

AURA_TEST(regional_climate_seasonal_and_regional_character) {
    world::RegionalClimateConfig high, coast, dry;
    high.startDayOfYear = coast.startDayOfYear = dry.startDayOfYear = 0;
    coast.region = world::ClimateRegion::Coast;
    coast.elevationM = 20;
    dry.region = world::ClimateRegion::Drylands;
    dry.elevationM = 600;
    double wet = 0, drySeason = 0, dryland = 0, highland = 0;
    for (int seed = 0; seed < 200; ++seed) {
        high.seed = dry.seed = static_cast<unsigned>(seed);
        wet += world::regionalConditions(high, 100, 12).rain01;
        drySeason += world::regionalConditions(high, 195, 12).rain01;
        dryland += world::regionalConditions(dry, 195, 12).rain01;
        highland += world::regionalConditions(high, 195, 12).rain01;
    }
    EXPECT_TRUE(wet > drySeason * 1.5);
    EXPECT_TRUE(highland > dryland);
    EXPECT_TRUE(world::regionalConditions(coast, 100, 12).temperatureC >
                world::regionalConditions(high, 100, 12).temperatureC);
    high.elevationM = 5500;
    double snow = 0;
    for (int day = 0; day < 60; ++day) snow += world::regionalConditions(high, day, 6).snow01;
    EXPECT_TRUE(snow > 0);
    const auto invalid = world::regionalConditions(high, std::numeric_limits<double>::infinity(), 6);
    EXPECT_TRUE(std::isfinite(invalid.temperatureC));
}

AURA_TEST(osm_compiled_world_loads_without_invented_environment) {
    engine::SimLoopBridge br;
    std::string error;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("../tests/fixtures/osm_local.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 14, true, error));
    EXPECT_TRUE(br.leftHandTraffic());
    EXPECT_TRUE(br.laneCount() == 8);
    EXPECT_TRUE(br.buildingCount() == 1);
    EXPECT_TRUE(br.sourceBuilding(0) != nullptr);
    EXPECT_TRUE(br.crossingCount() == 0);
    EXPECT_TRUE(br.gasStationCount() == 0);
    for (int i = 0; i < 10; ++i) br.stepFrame(1.0/60);
    EXPECT_TRUE(std::isfinite(br.playerSpeed()));
}

AURA_TEST(regional_climate_bridge_opt_in_and_manual_override) {
    engine::SimLoopBridge br;
    std::string error;
    EXPECT_TRUE(br.loadWorld(test::worldFixture("alignment_loop.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 0, true, error));
    EXPECT_FALSE(br.regionalClimateActive());
    world::RegionalClimateConfig cfg;
    br.setRegionalClimate(cfg);
    EXPECT_TRUE(br.regionalClimateActive());
    br.stepFrame(1.0/60);
    EXPECT_TRUE(std::isfinite(br.airTemperatureC()));
    EXPECT_NEAR(br.snow01(), 0, 0);
    br.setWeatherRain(0.83);
    br.setWeatherFog(0.72);
    br.setWind01(0.91);
    br.setWeatherSnow(0.66); // explicit QA override, not a Kenyan season
    for (int i = 0; i < 10; ++i) br.stepFrame(1.0/60);
    EXPECT_NEAR(br.rain01(), 0.83, 1e-12);
    EXPECT_NEAR(br.fog01(), 0.72, 1e-12);
    EXPECT_NEAR(br.wind01(), 0.91, 1e-12);
    EXPECT_NEAR(br.snow01(), 0.66, 1e-12);
    br.setScenarioRain();
    br.setScenarioSnow();
    br.stepFrame(1.0/60);
    EXPECT_NEAR(br.snow01(), 0, 0);
    EXPECT_FALSE(br.rainManual());
    br.disableRegionalClimate();
    EXPECT_FALSE(br.regionalClimateActive());
}

AURA_TEST(small_source_world_does_not_assume_twelve_spawn_lanes) {
    engine::SimLoopBridge br;
    std::string error;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("../tests/fixtures/tiny_world.json"),
                             rt::paths::resolveData("vehicles/coach.json"), 14, true, error));
    EXPECT_TRUE(br.laneCount() == 1);
    br.stepFrame(1.0/60);
    EXPECT_TRUE(std::isfinite(br.playerSpeed()));
}
