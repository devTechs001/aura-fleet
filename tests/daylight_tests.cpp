// Phase 7.5 tests: day/night — sun arc, darkness bands, auto headlights,
// visibility coupling, AI night slowdown, streetlights, bridge clock.
#include <algorithm>
#include <cmath>
#include <vector>

#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/daylight.hpp"
#include "aura/world/environment.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/weather.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(sun_arc_peaks_at_noon_dark_at_midnight) {
    world::TimeOfDay noon{12.0};
    world::TimeOfDay midnight{0.0};
    world::TimeOfDay dawn{6.0};
    EXPECT_NEAR(world::sunArc(noon), 1.0, 1e-9);
    EXPECT_NEAR(world::sunArc(midnight), -1.0, 1e-9);
    EXPECT_NEAR(world::sunArc(dawn), 0.0, 1e-9);
    EXPECT_NEAR(world::darkness01(noon), 0.0, 1e-9);
    EXPECT_NEAR(world::darkness01(midnight), 1.0, 1e-9);
    // Dusk: halfway dark.
    EXPECT_TRUE(world::darkness01(world::TimeOfDay{18.5}) > 0.3);
    EXPECT_TRUE(world::darkness01(world::TimeOfDay{18.5}) < 0.9);
}

AURA_TEST(clock_advances_and_wraps_deterministically) {
    world::TimeOfDay tod{23.9};
    world::DaylightConfig cfg;
    cfg.dayLengthS = 24.0; // 1 real second = 1 game hour
    world::stepTimeOfDay(tod, cfg, 1.5); // 1.5 game hours
    EXPECT_NEAR(tod.hours, 1.4, 1e-9);   // wrapped past midnight
    // Same step, same state (pure determinism).
    world::TimeOfDay a{12.0}, b{12.0};
    world::stepTimeOfDay(a, cfg, 0.1);
    world::stepTimeOfDay(b, cfg, 0.1);
    EXPECT_NEAR(a.hours, b.hours, 1e-12);
}

AURA_TEST(color_bands_dawn_day_dusk_night) {
    double sky[3], sun[3], amb[3];
    double energy;
    world::skyColors(world::TimeOfDay{12.0}, sky, sun, amb, energy);
    EXPECT_NEAR(sky[2], 0.95, 1e-9); // bright blue day sky
    EXPECT_NEAR(energy, 1.0, 1e-9);
    world::skyColors(world::TimeOfDay{0.5}, sky, sun, amb, energy);
    EXPECT_NEAR(sky[2], 0.08, 1e-9); // deep blue-black night
    EXPECT_NEAR(energy, 0.25, 1e-9);
    world::skyColors(world::TimeOfDay{6.75}, sky, sun, amb, energy);
    EXPECT_TRUE(sun[0] > 0.9 && sun[1] < 0.75); // warm dawn sun (mid-band)
    // Sky state: visibility cut by rain and darkness.
    const world::SkyState day = world::computeSky(world::TimeOfDay{12.0}, 0.0);
    const world::SkyState rainy =
        world::computeSky(world::TimeOfDay{12.0}, 0.8);
    const world::SkyState night = world::computeSky(world::TimeOfDay{0.0}, 0.0);
    const world::SkyState worst =
        world::computeSky(world::TimeOfDay{0.0}, 1.0);
    EXPECT_NEAR(day.visibility, 1.0, 1e-9);
    EXPECT_TRUE(rainy.visibility < day.visibility);
    EXPECT_TRUE(night.visibility < day.visibility);
    // Full rain + deep night: 1 - 0.30 - 0.45 (floor 0.20 is the bound).
    EXPECT_NEAR(worst.visibility, 0.25, 1e-9);
    EXPECT_TRUE(worst.visibility > 0.19);
}

AURA_TEST(auto_headlights_engage_at_dusk_manual_overrides) {
    world::CockpitState c{};
    world::Weather nightWeather;
    nightWeather.darkness01 = 0.9;
    world::Weather dayWeather;
    // Auto mode (default): dark -> lamps on, day -> off.
    world::stepCockpit(c, world::CockpitCommands{}, dayWeather, 0.016);
    EXPECT_TRUE(!c.lightsOnEffective);
    world::stepCockpit(c, world::CockpitCommands{}, nightWeather, 0.016);
    EXPECT_TRUE(c.lightsOnEffective);
    // Manual switch adds ON even in daylight.
    world::CockpitCommands cmd;
    cmd.toggleLights = true;
    world::stepCockpit(c, cmd, dayWeather, 0.016);
    EXPECT_TRUE(c.lightsOn);
    EXPECT_TRUE(c.lightsOnEffective);
    // Dashboard reports the effective lamp state.
    world::Weather w;
    sim::VehicleState st{}; // zero state is fine for the lamp check
    const world::Dashboard d = world::computeDashboard(st, c, {});
    EXPECT_TRUE(d.lightsOn);
}

AURA_TEST(bridge_clock_runs_darkness_and_streetlights) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        rt::paths::resolveData("worlds/four_biome_loop.json"),
        rt::paths::resolveData("vehicles/rigid_truck.json"), 2, true, err));
    // Start 8:00, day.
    EXPECT_NEAR(br.timeOfDayHours(), 8.0, 1e-6);
    EXPECT_NEAR(br.darkness01(), 0.0, 1e-6);
    // 1 day = 600 s real -> 25 s per game hour; 0:00 is 16 h after 8:00
    // = 400 s. The truck is parked IN the depot, so loading completes and
    // the rain hazard arms (0.65) - visibility reflects night + rain.
    for (int f = 0; f < 60 * 400; ++f) {
        br.setPlayerInputsRaw(0.0, 0.0, 0.0);
        br.stepFrame(1.0 / 60.0);
    }
    EXPECT_NEAR(br.timeOfDayHours(), 0.0, 0.2);
    EXPECT_NEAR(br.darkness01(), 1.0, 0.05);
    EXPECT_NEAR(br.visibility01(), 1.0 - 0.45 - 0.30 * 0.65, 0.02);
    // Sky colors are night-band.
    double sky[3], sun[3], amb[3];
    br.skyColor(sky);
    br.sunColor(sun);
    br.ambientColor(amb);
    EXPECT_TRUE(sky[2] < 0.15);
    // Streetlights exist on the city lanes and are ON now.
    EXPECT_TRUE(br.streetlightCount() >= 30);
    double lx = 0, ly = 0;
    br.streetlightPose(0, lx, ly);
    EXPECT_TRUE(lx != 0.0 || ly != 0.0);
    // Auto headlights are on at night (truck standing at the depot).
    EXPECT_TRUE(br.headlightAuto());
    world::CockpitState cockpit = br.cockpit();
    // stepCockpit ran inside stepFrame -> effective reflects darkness.
    EXPECT_TRUE(cockpit.lightsOnEffective);
    // Back to day: 8 game hours from 0:00 to 8:00 = 200 s real.
    for (int f = 0; f < 60 * 200; ++f) {
        br.setPlayerInputsRaw(0.0, 0.0, 0.0);
        br.stepFrame(1.0 / 60.0);
    }
    EXPECT_NEAR(br.darkness01(), 0.0, 0.05);
    cockpit = br.cockpit();
    EXPECT_TRUE(!cockpit.lightsOnEffective);
}

AURA_TEST(ai_drives_slower_at_night) {
    // Weather darkness flows into the AI target-speed trade directly.
    world::Weather day;
    world::Weather night;
    night.darkness01 = 1.0;
    EXPECT_NEAR(day.speedFactor(), 1.0, 1e-9);
    EXPECT_NEAR(night.speedFactor(), 0.90, 1e-9);
    // Combined: rain + night.
    night.rain01 = 0.65;
    EXPECT_NEAR(night.speedFactor(), 0.90 - 0.20 * 0.65, 1e-9);
}

AURA_TEST(fog_is_independent_of_rain_and_reduces_visibility_and_ai_speed) {
    const world::TimeOfDay noon{12.0};
    const auto clear = world::computeSky(noon, 0.0, 0.0);
    const auto fog = world::computeSky(noon, 0.0, 0.8);
    EXPECT_TRUE(fog.visibility < clear.visibility);
    EXPECT_NEAR(fog.visibility, 0.52, 1e-9);
    EXPECT_NEAR(world::computeSky(noon, 0.0, 3.0).visibility, 0.4, 1e-9);
    world::Weather w;
    w.fog01 = 0.8;
    EXPECT_TRUE(w.speedFactor() < world::Weather{}.speedFactor());
    world::stepWeatherExposure(w, 30.0);
    EXPECT_NEAR(w.surfaceWetness01, 0.0, 1e-12);
    world::CockpitState c;
    world::stepCockpit(c, world::CockpitCommands{}, w, 0.016);
    EXPECT_TRUE(c.lightsOnEffective);
    w.fog01 = 0.0;
    world::stepCockpit(c, world::CockpitCommands{}, w, 0.016);
    EXPECT_FALSE(c.lightsOnEffective);
}

AURA_TEST(bridge_fog_does_not_change_surface_grip_or_precipitation) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(rt::paths::resolveData("worlds/kenya_training_loop.json"),
                             rt::paths::resolveData("vehicles/rigid_truck.json"),
                             0, true, err));
    br.setWeatherRain(0.0);
    br.setTimeOfDay(12.0);
    const double dryMu = br.surfaceMu();
    br.setWeatherFog(0.8);
    EXPECT_NEAR(br.fog01(), 0.8, 1e-9);
    EXPECT_NEAR(br.visibility01(), 0.52, 1e-9);
    for (int i = 0; i < 60; ++i) br.stepFrame(1.0 / 60.0);
    EXPECT_NEAR(br.rain01(), 0.0, 1e-12);
    EXPECT_NEAR(br.surfaceWetness01(), 0.0, 1e-12);
    EXPECT_NEAR(br.surfaceMu(), dryMu, 1e-12);
    EXPECT_TRUE(br.cockpit().lightsOnEffective);
    br.setWeatherFog(0.0);
    EXPECT_NEAR(br.visibility01(), 1.0, 1e-9);
}
