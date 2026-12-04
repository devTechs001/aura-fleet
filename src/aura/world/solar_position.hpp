#pragma once
// NOAA fractional-year geometric sun approximation. Independent implementation
// of https://gml.noaa.gov/grad/solcalc/solareqns.PDF; not survey/navigation data.
// Fixed-offset civil time -> UTC -> unit east/north/up direction. No refraction,
// terrain horizon or lunar ephemeris. See docs/research/geographic_sunlight.md.
#include <algorithm>
#include <chrono>
#include <cmath>

namespace aura::world {

struct SolarConfig {
    bool enabled{false};
    double latitudeDeg{0}, longitudeDeg{0}, utcOffsetHours{0};
    int year{2026}, month{12}, day{3}; // authored scenario date, NOT map date
};

struct SolarPosition {
    bool valid{false};
    double east{0}, north{0}, up{0};
    double altitudeDeg{0}, azimuthDeg{0}; // azimuth clockwise from true north
    int year{0}, month{0}, day{0};        // normalized LOCAL scenario date
};

inline bool validSolarConfig(const SolarConfig& cfg) {
    using namespace std::chrono;
    return std::isfinite(cfg.latitudeDeg) && std::fabs(cfg.latitudeDeg) <= 90 &&
           std::isfinite(cfg.longitudeDeg) && std::fabs(cfg.longitudeDeg) <= 180 &&
           std::isfinite(cfg.utcOffsetHours) && std::fabs(cfg.utcOffsetHours) <= 14 &&
           cfg.year >= 1900 && cfg.year <= 2100 && cfg.month >= 1 && cfg.month <= 12 &&
           cfg.day >= 1 && cfg.day <= 31 &&
           year_month_day{year{cfg.year}, month{static_cast<unsigned>(cfg.month)},
                          day{static_cast<unsigned>(cfg.day)}}.ok();
}

// elapsedDays is the elapsed LOCAL midnight counter; hours may wrap. Bounded
// to avoid unsafe float->integer conversions for malformed external inputs.
inline SolarPosition solarPosition(const SolarConfig& cfg, double elapsedDays, double hours) {
    using namespace std::chrono;
    SolarPosition out;
    if (!cfg.enabled || !validSolarConfig(cfg) || !std::isfinite(elapsedDays) ||
        !std::isfinite(hours) || std::fabs(elapsedDays) > 366000 || std::fabs(hours) > 1e7)
        return out;
    const sys_days start = year{cfg.year}/month{static_cast<unsigned>(cfg.month)}/
                           day{static_cast<unsigned>(cfg.day)};
    const double localDays = elapsedDays + hours / 24.0;
    const auto localWhole = static_cast<int>(std::floor(localDays));
    const year_month_day localDate{start + days{localWhole}};
    const double utcDays = localDays - cfg.utcOffsetHours / 24.0;
    const auto utcWhole = static_cast<int>(std::floor(utcDays));
    const auto date = start + days{utcWhole};
    const year_month_day utcDate{date};
    const int utcYear = int(utcDate.year());
    // A boundary LOCAL date can legitimately have a UTC date in the
    // neighboring year (fixed offsets up to +/-14 h).
    if (utcYear < 1899 || utcYear > 2101 || int(localDate.year()) < 1900 ||
        int(localDate.year()) > 2100) return out;
    const int dayOfYear = static_cast<int>((date - sys_days{utcDate.year()/January/1}).count()) + 1;
    const double utcHour = (utcDays - utcWhole) * 24.0;
    constexpr double pi = 3.14159265358979323846;
    constexpr double rad = pi / 180.0;
    const double gamma = 2 * pi / (utcDate.year().is_leap() ? 366.0 : 365.0) *
                         (dayOfYear - 1 + (utcHour - 12.0) / 24.0);
    const double eqMinutes = 229.18 * (0.000075 + 0.001868 * std::cos(gamma) -
        0.032077 * std::sin(gamma) - 0.014615 * std::cos(2 * gamma) -
        0.040849 * std::sin(2 * gamma));
    const double declination = 0.006918 - 0.399912 * std::cos(gamma) +
        0.070257 * std::sin(gamma) - 0.006758 * std::cos(2 * gamma) +
        0.000907 * std::sin(2 * gamma) - 0.002697 * std::cos(3 * gamma) +
        0.001480 * std::sin(3 * gamma);
    const double solarMinutes = utcHour * 60 + eqMinutes + 4 * cfg.longitudeDeg;
    const double hourAngle = (solarMinutes / 4.0 - 180.0) * rad;
    const double lat = cfg.latitudeDeg * rad;
    out.east = -std::cos(declination) * std::sin(hourAngle);
    out.north = std::cos(lat) * std::sin(declination) -
                std::sin(lat) * std::cos(declination) * std::cos(hourAngle);
    out.up = std::clamp(std::sin(lat) * std::sin(declination) +
                       std::cos(lat) * std::cos(declination) * std::cos(hourAngle), -1.0, 1.0);
    out.altitudeDeg = std::asin(out.up) / rad;
    out.azimuthDeg = std::fmod(std::atan2(out.east, out.north) / rad + 360.0, 360.0);
    out.year = int(localDate.year());
    out.month = static_cast<int>(unsigned(localDate.month()));
    out.day = static_cast<int>(unsigned(localDate.day()));
    out.valid = true;
    return out;
}

} // namespace aura::world
