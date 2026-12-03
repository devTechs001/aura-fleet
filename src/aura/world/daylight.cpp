#include "aura/world/daylight.hpp"

#include <algorithm>
#include <cmath>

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

void stepTimeOfDay(TimeOfDay& tod, const DaylightConfig& cfg, double dt) {
    if (cfg.dayLengthS <= 0.0) return;
    tod.hours += dt * 24.0 / cfg.dayLengthS;
    while (tod.hours >= 24.0) {
        tod.hours -= 24.0;
        tod.days += 1.0;
    }
    if (tod.hours < 0.0) {
        tod.hours += 24.0;
        tod.days += 1.0;
    }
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
    // Moon state: arc, phase and illuminated fraction. The moon is up at
    // night; its light contributes a soft ambient boost scaled by how much
    // of the moon is lit (new moon -> almost none).
    const DaylightConfig defaultCfg;
    const DaylightConfig& c = cfg ? *cfg : defaultCfg;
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
