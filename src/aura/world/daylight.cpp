#include "aura/world/daylight.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <stdexcept>

#include <nlohmann/json.hpp>

namespace aura::world {

namespace {

void lerp3(const double a[3], const double b[3], double t, double out[3]) {
    for (int i = 0; i < 3; ++i) {
        out[i] = a[i] + (b[i] - a[i]) * std::clamp(t, 0.0, 1.0);
    }
}

constexpr double kNightSky[3] = {0.02, 0.03, 0.08};
constexpr double kNightSun[3] = {0.25, 0.30, 0.45}; // moonlight tint
constexpr double kNightAmb[3] = {0.06, 0.07, 0.10};

constexpr double kDawnSky[3] = {0.75, 0.55, 0.45};
constexpr double kDawnSun[3] = {1.00, 0.62, 0.35};
constexpr double kDawnAmb[3] = {0.30, 0.26, 0.24};

constexpr double kDaySky[3] = {0.55, 0.70, 0.95};
constexpr double kDaySun[3] = {1.00, 0.96, 0.85};
constexpr double kDayAmb[3] = {0.35, 0.38, 0.42};

constexpr double kDuskSky[3] = {0.70, 0.45, 0.35};
constexpr double kDuskSun[3] = {1.00, 0.55, 0.25};
constexpr double kDuskAmb[3] = {0.28, 0.24, 0.22};

// Moon disc color: cool white-blue, slightly cooler than the sun.
constexpr double kMoon[3] = {0.80, 0.84, 0.95};

// Band edges: dawn 5-7, day 7-17, dusk 17-19, night 19-5.
void bandColors(double h, double sky[3], double sun[3], double amb[3],
                double& energy) {
    if (h >= 7.0 && h < 17.0) {
        lerp3(kDaySky, kDaySky, 0.0, sky);
        lerp3(kDaySun, kDaySun, 0.0, sun);
        lerp3(kDayAmb, kDayAmb, 0.0, amb);
        energy = 1.0;
        return;
    }
    if (h >= 5.0 && h < 7.0) { // dawn: night -> day across the band
        const double t = (h - 5.0) / 2.0;
        lerp3(kNightSky, kDaySky, t, sky);
        lerp3(kNightSun, kDawnSun, std::min(t * 1.6, 1.0), sun);
        lerp3(kNightAmb, kDayAmb, t, amb);
        energy = 0.25 + 0.75 * t;
        return;
    }
    if (h >= 17.0 && h < 19.0) { // dusk: day -> night
        const double t = (h - 17.0) / 2.0;
        lerp3(kDaySky, kNightSky, t, sky);
        lerp3(kDuskSun, kNightSun, std::max(t * 1.3 - 0.3, 0.0), sun);
        lerp3(kDayAmb, kNightAmb, t, amb);
        energy = 1.0 - 0.75 * t;
        return;
    }
    lerp3(kNightSky, kNightSky, 0.0, sky);
    lerp3(kNightSun, kNightSun, 0.0, sun);
    lerp3(kNightAmb, kNightAmb, 0.0, amb);
    energy = 0.25;
}

} // namespace

bool loadDaylightConfig(const std::string& worldPath, DaylightConfig& out,
                        std::string& error) {
    error.clear();
    try {
        std::ifstream file(worldPath);
        if (!file) { error = "cannot open world daylight config: " + worldPath; return false; }
        const auto root = nlohmann::json::parse(file);
        DaylightConfig next;
        if (root.contains("daylight")) {
            const auto& j = root.at("daylight");
            if (!j.is_object() || !j.contains("model") || !j.at("model").is_string()) {
                error = "daylight requires a model: stylized or geographic"; return false;
            }
            const auto model = j.at("model").get<std::string>();
            if (model != "stylized" && model != "geographic") {
                error = "unknown daylight model: " + model; return false;
            }
            auto number = [&](const char* key) {
                if (!j.at(key).is_number()) throw std::invalid_argument(std::string(key) + " must be numeric");
                const double n = j.at(key).get<double>();
                if (!std::isfinite(n)) throw std::invalid_argument(std::string(key) + " must be finite");
                return n;
            };
            if (j.contains("dayLengthS")) next.dayLengthS = number("dayLengthS");
            if (next.dayLengthS <= 0 || next.dayLengthS > 1e9) {
                error = "daylight dayLengthS must be in (0, 1e9]"; return false;
            }
            if (model == "geographic") {
                next.solar.enabled = true;
                next.solar.latitudeDeg = number("latitudeDeg");
                next.solar.longitudeDeg = number("longitudeDeg");
                next.solar.utcOffsetHours = number("utcOffsetHours");
                const auto date = j.at("date").get<std::string>();
                if (date.size() != 10 || date[4] != '-' || date[7] != '-' ||
                    !std::all_of(date.begin(), date.end(), [](char c) {
                        return (c >= '0' && c <= '9') || c == '-';
                    }) || date.substr(0,4).find('-') != std::string::npos ||
                    date.substr(5,2).find('-') != std::string::npos ||
                    date.substr(8,2).find('-') != std::string::npos) {
                    error = "daylight date must be YYYY-MM-DD"; return false;
                }
                next.solar.year = std::stoi(date.substr(0,4));
                next.solar.month = std::stoi(date.substr(5,2));
                next.solar.day = std::stoi(date.substr(8,2));
                if (!validSolarConfig(next.solar)) {
                    error = "daylight geographic location, offset or calendar date out of range (1900..2100)";
                    return false;
                }
            }
        }
        out = next; // no partial configuration on failure
        return true;
    } catch (const std::exception& e) {
        error = std::string("daylight config error: ") + e.what();
        return false;
    }
}

void stepTimeOfDay(TimeOfDay& tod, const DaylightConfig& cfg, double dt) {
    if (!std::isfinite(cfg.dayLengthS) || cfg.dayLengthS <= 0.0 ||
        !std::isfinite(dt) || dt < 0 || !std::isfinite(tod.hours) ||
        !std::isfinite(tod.days)) return;
    const double hour = tod.hours + dt * 24.0 / cfg.dayLengthS;
    if (!std::isfinite(hour) || std::fabs(hour) > 1e9) return;
    const double wholeDays = std::floor(hour / 24.0);
    tod.hours = hour - wholeDays * 24.0;
    tod.days += wholeDays;
}

double sunArc(const TimeOfDay& tod) {
    // sin over the daylight half: 6h -> 0, 12h -> +1, 18h -> 0, 0h -> -1.
    return std::sin((tod.hours - 6.0) / 12.0 * 3.14159265358979323846);
}

double moonArc(const TimeOfDay& tod) {
    // Opposite the sun: 18h -> 0, 24h -> +1, 6h -> 0, 12h -> -1.
    return std::sin((tod.hours - 18.0) / 12.0 * 3.14159265358979323846);
}

double darkness01(const TimeOfDay& tod) {
    const double arc = sunArc(tod);
    return std::clamp((0.15 - arc) / 0.50, 0.0, 1.0);
}

double moonPhase01(const TimeOfDay& tod, const DaylightConfig& cfg) {
    const double cycle = std::max(1.0, cfg.lunarCycleDays);
    const double phase = std::fmod(tod.days + tod.hours / 24.0, cycle) / cycle +
                         cfg.moonPhase01;
    return std::clamp(std::fmod(phase, 1.0), 0.0, 0.999999);
}

double moonIllumination(double phase01) {
    const double p = std::clamp(phase01, 0.0, 1.0);
    return std::clamp(0.5 * (1.0 - std::cos(2.0 * 3.14159265358979323846 * p)),
                      0.0, 1.0);
}

void skyColors(const TimeOfDay& tod, double sky[3], double sun[3],
               double ambient[3], double& ambientEnergy) {
    bandColors(tod.hours, sky, sun, ambient, ambientEnergy);
}

SkyState computeSky(const TimeOfDay& tod, double rain01, double fog01,
                    const DaylightConfig* cfg) {
    SkyState s;
    s.sunElevation = sunArc(tod);
    s.darkness = darkness01(tod);
    bandColors(tod.hours, s.sky, s.sun, s.ambient, s.ambientEnergy);
    const DaylightConfig defaultCfg;
    const DaylightConfig& c = cfg ? *cfg : defaultCfg;
    s.solar = solarPosition(c.solar, tod.days, tod.hours);
    if (s.solar.valid) {
        s.sunElevation = s.solar.up;
        // Artistic civil-twilight exposure, NOT measured luminance: full
        // darkness at -6 degrees; fully daytime by +3 degrees.
        s.darkness = std::clamp((3.0 - s.solar.altitudeDeg) / 9.0, 0.0, 1.0);
        const double daylight = std::clamp((s.solar.altitudeDeg + 12.0) / 18.0, 0.0, 1.0);
        const double warmth = std::clamp(s.solar.altitudeDeg / 15.0, 0.0, 1.0);
        lerp3(kNightSky, kDaySky, daylight, s.sky);
        const double* warmSun = s.solar.east >= 0 ? kDawnSun : kDuskSun;
        double horizonSun[3];
        lerp3(warmSun, kDaySun, warmth, horizonSun);
        lerp3(kNightSun, horizonSun, daylight, s.sun);
        lerp3(kNightAmb, kDayAmb, daylight, s.ambient);
        s.ambientEnergy = 0.25 + 0.75 * daylight;
    }
    // Moon remains a stylized clock arc/phase, NOT a geographic ephemeris.
    s.moonElevation = moonArc(tod);
    s.moonPhase = moonPhase01(tod, c);
    s.moonIllum = moonIllumination(s.moonPhase);
    // Moonlight: strongest at full moon, deep night; fades at dawn/dusk.
    const double above = std::clamp(s.moonElevation + 0.15, 0.0, 1.0);
    s.moonlight01 = std::clamp(above * s.moonIllum * s.darkness * kMoonlightMax,
                               0.0, kMoonlightMax);
    for (int i = 0; i < 3; ++i) s.moon[i] = kMoon[i];
    // Normalized gameplay visibility, not meteorological visibility distance.
    s.visibility = std::clamp(1.0 - 0.30 * std::clamp(rain01, 0.0, 1.0) -
                                  0.45 * s.darkness -
                                  0.60 * std::clamp(fog01, 0.0, 1.0),
                              0.20, 1.0);
    return s;
}

} // namespace aura::world
