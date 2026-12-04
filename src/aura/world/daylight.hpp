#pragma once
// Phase 7.5: DAY/NIGHT — a deterministic time-of-day model driving sky
// colors (shell), darkness (physics-adjacent behavior: auto headlights,
// AI night speed trade, visibility) and the streetlight ON state.
//
// By default the sun runs a sinusoidal day arc (peak at 12:00, below the horizon at
// night). Darkness blends through dawn/dusk bands. The MOON runs the
// opposite arc with a phase that advances one lunar cycle per ~30 days of
// game time; its illumination adds a soft night light (moonlight) to the
// sky state for the shell. Everything is a pure function of the clock —
// the same clock always yields the same sky.
// Opt-in geographic sun: scenario date + location + UTC offset replace only
// the sun path; the legacy opposite-arc moon remains explicitly stylized.
#include <string>

#include "aura/world/solar_position.hpp"

namespace aura::world {

struct DaylightConfig {
    double dayLengthS{600.0}; // real seconds for a full 24 h cycle
    double startHour{8.0};
    // Authored starting lunar phase 0..1 (0 = new, 0.5 = full). Advances
    // with game days.
    double moonPhase01{0.5};
    // Game days per real lunar cycle (29.53 real days; compressed here).
    double lunarCycleDays{30.0};
    SolarConfig solar{};
};

// Missing daylight section -> legacy defaults; malformed opt-in config fails.
bool loadDaylightConfig(const std::string& worldPath, DaylightConfig& out, std::string& error);

struct TimeOfDay {
    double hours{8.0}; // 0..24 (wraps)
    double days{0.0};  // whole+fraction days elapsed (drives the moon phase)
};

// Advance the clock; wraps at 24 h and rolls the day counter. Deterministic.
// Negative/non-finite dt is ignored; hours are local fixed-offset civil time.
void stepTimeOfDay(TimeOfDay& tod, const DaylightConfig& cfg, double dt);

// Normalized sun elevation [-1, 1]: +1 at noon, 0 at 6:00/18:00, -1 at
// midnight (sinusoidal day arc).
double sunArc(const TimeOfDay& tod);

// Normalized moon elevation [-1, 1]: +1 at midnight, 0 at 6:00/18:00,
// -1 at noon (opposite the sun).
double moonArc(const TimeOfDay& tod);

// Darkness 0 (bright day) .. 1 (deep night): ramps through the dawn/dusk
// bands (full dark below arc -0.35).
double darkness01(const TimeOfDay& tod);

// Lunar phase 0..1 (0 = new moon, 0.5 = full), advanced by game days.
double moonPhase01(const TimeOfDay& tod, const DaylightConfig& cfg);

// Fraction of the moon's face illuminated: (1 - cos(2*pi*phase)) / 2.
double moonIllumination(double phase01);

// Sky/sun/ambient color bands (dawn warm, day bright, dusk orange, night
// deep blue) lerped smoothly across the band edges. Pure.
void skyColors(const TimeOfDay& tod, double sky[3], double sun[3],
               double ambient[3], double& ambientEnergy);

struct SkyState {
    SolarPosition solar{};  // valid only for opt-in geographic sun
    double sunElevation{0.0}; // legacy arc or geographic sin(altitude), [-1, 1]
    double darkness{0.0};     // 0 day .. 1 night
    double visibility{1.0};   // rain + darkness + fog, clamped >= 0.2
    double sky[3]{0.55, 0.70, 0.95};
    double sun[3]{1.0, 0.96, 0.85};
    double ambient[3]{0.35, 0.38, 0.42};
    double ambientEnergy{1.0};

    // Moon (environment master plan §1.5 / day-night): elevation, phase,
    // illuminated fraction and the soft night-light contribution.
    double moonElevation{0.0};
    double moonPhase{0.0};
    double moonIllum{0.0};
    double moonlight01{0.0};
    double moon[3]{0.80, 0.84, 0.95};
};

// Full sky state: normalized visibility from rain, darkness and fog.
SkyState computeSky(const TimeOfDay& tod, double rain01, double fog01 = 0.0,
                    const DaylightConfig* cfg = nullptr);

// Streetlight ON threshold (shell queries darkness and applies this).
constexpr double kStreetlightOn = 0.35;

// Auto-headlight threshold: lights come on as dusk settles.
constexpr double kHeadlightAuto = 0.40;

// Maximum moonlight contribution to night ambience (soft, never day-like).
constexpr double kMoonlightMax = 0.35;

} // namespace aura::world
