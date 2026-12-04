// Sun approximation tests. Published SPA example is an independent check,
// not a claim that the lower-cost NOAA model achieves SPA's accuracy.
#include <chrono>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <limits>

#include <nlohmann/json.hpp>
#include "aura/core/test.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/daylight.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;
namespace {
world::SolarConfig nairobi() {
    world::SolarConfig c;
    c.enabled = true;
    c.latitudeDeg = -1.286389;
    c.longitudeDeg = 36.817223;
    c.utcOffsetHours = 3;
    return c;
}
std::string fixture() { return rt::paths::resolveData("../tests/fixtures/geographic_sun.json"); }
std::string vehicle() { return rt::paths::resolveData("vehicles/coach.json"); }
struct TempWorld {
    std::filesystem::path path = std::filesystem::temp_directory_path() /
        ("aura-solar-" + std::to_string(std::chrono::steady_clock::now().time_since_epoch().count()) + ".json");
    void write(const nlohmann::json& j) { std::ofstream out(path); out << j; }
    ~TempWorld() { std::error_code ec; std::filesystem::remove(path, ec); }
};
}

AURA_TEST(solar_matches_published_spa_geometric_example_approximately) {
    auto c = nairobi();
    c.latitudeDeg = 39.742476; c.longitudeDeg = -105.1786;
    c.utcOffsetHours = -7;
    c.year = 2003; c.month = 10; c.day = 17;
    const auto sun = world::solarPosition(c, 0, 12 + 30.0/60 + 30.0/3600);
    EXPECT_TRUE(sun.valid);
    // pvlib pinned fixture / NREL SPA: geometric, not refracted altitude.
    // docs/research/geographic_sunlight.md records exact source/time/offset.
    EXPECT_NEAR(sun.altitudeDeg, 39.872046, 0.5);
    EXPECT_NEAR(sun.azimuthDeg, 194.340241, 0.5);
}

AURA_TEST(solar_kenya_cardinal_axes_and_seasonal_hemispheres) {
    for (const auto location : {0, 1}) {
        auto c = nairobi();
        if (location == 1) { c.latitudeDeg = -4.0435; c.longitudeDeg = 39.6682; }
        c.month = 6; c.day = 21;
        auto sun = world::solarPosition(c, 0, 8);
        EXPECT_TRUE(sun.east > 0.7); // morning in the east
        sun = world::solarPosition(c, 0, 17);
        EXPECT_TRUE(sun.east < -0.7); // afternoon in the west
        sun = world::solarPosition(c, 0, 12.5);
        EXPECT_TRUE(sun.north > 0.35); // June solar declination north of Kenya
        EXPECT_TRUE(sun.up > 0.8);
        c.month = 12;
        sun = world::solarPosition(c, 0, 12.5);
        EXPECT_TRUE(sun.north < -0.25); // December sun passes south
        EXPECT_TRUE(sun.up > 0.8);
    }
}

AURA_TEST(solar_timezone_equivalence_across_year_boundary) {
    auto local = nairobi();
    local.month = 1; local.day = 1;
    auto utc = local;
    utc.year = 2025; utc.month = 12; utc.day = 31; utc.utcOffsetHours = 0;
    const auto a = world::solarPosition(local, 0, 0.5);
    const auto b = world::solarPosition(utc, 0, 21.5);
    EXPECT_TRUE(a.valid && b.valid);
    EXPECT_NEAR(a.east, b.east, 1e-12);
    EXPECT_NEAR(a.north, b.north, 1e-12);
    EXPECT_NEAR(a.up, b.up, 1e-12);
    EXPECT_TRUE(a.year == 2026 && a.month == 1 && a.day == 1);
    EXPECT_TRUE(b.year == 2025 && b.month == 12 && b.day == 31);
}

AURA_TEST(solar_gregorian_leap_and_year_rollovers) {
    auto c = nairobi();
    c.year = 2024; c.month = 2; c.day = 28;
    auto sun = world::solarPosition(c, 1, 12);
    EXPECT_TRUE(sun.valid && sun.month == 2 && sun.day == 29);
    sun = world::solarPosition(c, 2, 12);
    EXPECT_TRUE(sun.month == 3 && sun.day == 1);
    c.year = 2026;
    sun = world::solarPosition(c, 1, 12);
    EXPECT_TRUE(sun.month == 3 && sun.day == 1);
    c.month = 12; c.day = 31;
    sun = world::solarPosition(c, 0, 24);
    EXPECT_TRUE(sun.year == 2027 && sun.month == 1 && sun.day == 1);
    const auto after = world::solarPosition(c, 1, 0);
    EXPECT_NEAR(sun.up, after.up, 1e-12);
    const auto before = world::solarPosition(c, 0, 24 - 1.0/3600);
    EXPECT_TRUE(std::fabs(sun.east - before.east) < 0.0001);
    c.year = 2100; c.month = 2; c.day = 29;
    EXPECT_FALSE(world::validSolarConfig(c)); // divisible by 100, not 400
    c.year = 1900; c.month = 1; c.day = 1; c.utcOffsetHours = 14;
    EXPECT_TRUE(world::solarPosition(c, 0, 0).valid); // UTC date is 1899-12-31
}

AURA_TEST(solar_unit_directions_and_polar_finiteness) {
    auto c = nairobi();
    for (double latitude : {-90.0, -4.0, 0.0, 66.0, 90.0}) {
        c.latitudeDeg = latitude;
        for (int month = 1; month <= 12; ++month) {
            c.month = month;
            for (double hour : {0.0, 6.0, 12.0, 18.0, 24.0}) {
                const auto sun = world::solarPosition(c, 0, hour);
                EXPECT_TRUE(sun.valid);
                EXPECT_NEAR(sun.east*sun.east + sun.north*sun.north + sun.up*sun.up, 1.0, 1e-12);
                EXPECT_TRUE(std::isfinite(sun.altitudeDeg) && sun.altitudeDeg >= -90 && sun.altitudeDeg <= 90);
                EXPECT_TRUE(std::isfinite(sun.azimuthDeg) && sun.azimuthDeg >= 0 && sun.azimuthDeg < 360);
            }
        }
    }
    c.latitudeDeg = 90; c.month = 6; c.day = 21;
    EXPECT_TRUE(world::solarPosition(c, 0, 0).altitudeDeg > 23);
    c.month = 12;
    EXPECT_TRUE(world::solarPosition(c, 0, 12).altitudeDeg < -23);
}

AURA_TEST(solar_invalid_inputs_return_unavailable_not_nan) {
    auto c = nairobi();
    const double nan = std::numeric_limits<double>::quiet_NaN();
    EXPECT_FALSE(world::solarPosition(c, nan, 12).valid);
    EXPECT_FALSE(world::solarPosition(c, 0, nan).valid);
    EXPECT_FALSE(world::solarPosition(c, 1e100, 12).valid);
    EXPECT_FALSE(world::solarPosition(c, 0, 1e100).valid);
    c.latitudeDeg = 91;
    EXPECT_FALSE(world::solarPosition(c, 0, 12).valid);
    c = nairobi(); c.utcOffsetHours = nan;
    EXPECT_FALSE(world::solarPosition(c, 0, 12).valid);
    c = nairobi(); c.enabled = false;
    EXPECT_FALSE(world::solarPosition(c, 0, 12).valid);
}

AURA_TEST(geographic_sky_uses_altitude_and_retains_stylized_moon) {
    world::DaylightConfig c;
    c.solar = nairobi();
    const auto dawn = world::computeSky({6, 0}, 0, 0, &c);
    const auto day = world::computeSky({12, 0}, 0, 0, &c);
    const auto night = world::computeSky({19, 0}, 0, 0, &c);
    EXPECT_TRUE(dawn.solar.valid);
    EXPECT_TRUE(dawn.darkness > 0.8); // at Nairobi 06:00 is not fixed sunrise
    EXPECT_NEAR(day.darkness, 0, 0);
    EXPECT_NEAR(night.darkness, 1, 0);
    EXPECT_NEAR(day.sunElevation, day.solar.up, 0);
    EXPECT_TRUE(day.ambientEnergy > dawn.ambientEnergy);
    const auto legacy = world::computeSky({19, 0}, 0);
    EXPECT_NEAR(night.moonElevation, legacy.moonElevation, 0);
    EXPECT_NEAR(night.moonPhase, legacy.moonPhase, 0);
    const auto fog = world::computeSky({19, 0}, 1, 1, &c);
    EXPECT_NEAR(fog.visibility, 0.2, 0);
}

AURA_TEST(geographic_config_rejects_bad_dates_types_and_offsets_atomically) {
    nlohmann::json root; { std::ifstream in(fixture()); in >> root; }
    TempWorld temp;
    world::DaylightConfig c;
    std::string error;
    EXPECT_TRUE(world::loadDaylightConfig(fixture(), c, error));
    EXPECT_TRUE(c.solar.enabled);
    const auto original = root;
    for (const std::string date : {"2026-02-29", "2024-13-01", "2026-12-00", "26-12-03", "2026-1--03", "0000-01-01", "2101-01-01"}) {
        root = original; root["daylight"]["date"] = date; temp.write(root);
        EXPECT_FALSE(world::loadDaylightConfig(temp.path.string(), c, error));
        EXPECT_TRUE(c.solar.enabled && c.solar.day == 3); // previous config preserved
        EXPECT_TRUE(!error.empty());
    }
    for (const std::string key : {"latitudeDeg", "longitudeDeg", "utcOffsetHours", "dayLengthS"}) {
        root = original; root["daylight"][key] = true; temp.write(root);
        EXPECT_FALSE(world::loadDaylightConfig(temp.path.string(), c, error));
    }
    root = original; root["daylight"]["utcOffsetHours"] = 15; temp.write(root);
    EXPECT_FALSE(world::loadDaylightConfig(temp.path.string(), c, error));
    root = original; root["daylight"].erase("date"); temp.write(root);
    EXPECT_FALSE(world::loadDaylightConfig(temp.path.string(), c, error));
    engine::SimLoopBridge invalid;
    EXPECT_FALSE(invalid.loadWorld(temp.path.string(), vehicle(), 0, true, error));
    EXPECT_TRUE(error.find("daylight") != std::string::npos);
    for (const auto value : {0.0, -1.0, 1e100}) {
        root = original; root["daylight"]["dayLengthS"] = value; temp.write(root);
        EXPECT_FALSE(world::loadDaylightConfig(temp.path.string(), c, error));
    }
    root = original; root["daylight"]["longitudeDeg"] = 181; temp.write(root);
    EXPECT_FALSE(world::loadDaylightConfig(temp.path.string(), c, error));
    root = original; root["daylight"]["model"] = "stylized"; temp.write(root);
    EXPECT_TRUE(world::loadDaylightConfig(temp.path.string(), c, error));
    EXPECT_FALSE(c.solar.enabled);
    root = original; root["daylight"]["model"] = "guessed"; temp.write(root);
    EXPECT_FALSE(world::loadDaylightConfig(temp.path.string(), c, error));
    root = original; root["daylight"]["date"] = "2024-02-29"; temp.write(root);
    EXPECT_TRUE(world::loadDaylightConfig(temp.path.string(), c, error));
    root.erase("daylight"); temp.write(root);
    EXPECT_TRUE(world::loadDaylightConfig(temp.path.string(), c, error));
    EXPECT_FALSE(c.solar.enabled); // loading a legacy world resets model, not stale geo config
}

AURA_TEST(geographic_bridge_load_clock_weather_and_legacy_reload) {
    engine::SimLoopBridge a, b;
    std::string error;
    EXPECT_TRUE(a.loadWorld(fixture(), vehicle(), 0, true, error));
    EXPECT_TRUE(b.loadWorld(fixture(), vehicle(), 0, true, error));
    EXPECT_TRUE(a.geographicSunEnabled() && a.sunPosition().valid);
    EXPECT_NEAR(a.sunPosition().altitudeDeg, 22.9864, 0.001);
    a.setTimeOfDay(6);
    a.stepFrame(1.0/60);
    EXPECT_TRUE(a.cockpit().lightsOnEffective);
    a.setTimeOfDay(12);
    a.stepFrame(1.0/60);
    EXPECT_FALSE(a.cockpit().lightsOnEffective);
    a.setWeatherRain(0.7); a.setWeatherFog(0.4);
    EXPECT_NEAR(a.rain01(), 0.7, 0);
    EXPECT_TRUE(a.sunPosition().valid);
    a.setTimeOfDay(23.99, 24); // one real second = one game hour
    a.stepFrame(0.02);
    EXPECT_TRUE(a.sunPosition().day == 4);
    EXPECT_TRUE(a.timeOfDayDays() == 1);
    a.setTimeOfDay(std::numeric_limits<double>::infinity());
    EXPECT_TRUE(std::isfinite(a.timeOfDayHours()));
    // A second identical bridge sequence must give identical directions/hashes.
    engine::SimLoopBridge c;
    EXPECT_TRUE(c.loadWorld(fixture(), vehicle(), 0, true, error));
    for (int i = 0; i < 100; ++i) { b.stepFrame(1.0/60); c.stepFrame(1.0/60); }
    EXPECT_TRUE(b.stateHash() == c.stateHash());
    EXPECT_NEAR(b.sunPosition().east, c.sunPosition().east, 0);
    nlohmann::json changed; { std::ifstream in(fixture()); in >> changed; }
    changed["daylight"]["date"] = "2026-12-04";
    TempWorld temp; temp.write(changed);
    engine::SimLoopBridge differentDate, sameDate;
    EXPECT_TRUE(differentDate.loadWorld(temp.path.string(), vehicle(), 0, false, error));
    EXPECT_TRUE(sameDate.loadWorld(fixture(), vehicle(), 0, false, error));
    EXPECT_TRUE(differentDate.stateHash() != sameDate.stateHash());
    EXPECT_TRUE(a.loadWorld(rt::paths::resolveData("../tests/fixtures/tiny_world.json"), vehicle(), 0, true, error));
    EXPECT_FALSE(a.geographicSunEnabled());
    EXPECT_FALSE(a.sunPosition().valid);
    a.setTimeOfDay(12);
    EXPECT_NEAR(a.sunElevation(), 1, 1e-12);
}

AURA_TEST(daylight_clock_bounds_invalid_steps_and_large_wraps) {
    world::DaylightConfig c;
    c.dayLengthS = 24;
    world::TimeOfDay t{23, 0};
    world::stepTimeOfDay(t, c, 49);
    EXPECT_NEAR(t.hours, 0, 0);
    EXPECT_NEAR(t.days, 3, 0);
    world::stepTimeOfDay(t, c, std::numeric_limits<double>::infinity());
    world::stepTimeOfDay(t, c, -1);
    EXPECT_NEAR(t.hours, 0, 0);
    EXPECT_NEAR(t.days, 3, 0);
}
