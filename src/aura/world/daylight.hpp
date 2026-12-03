#pragma once
// Phase 7.5: DAY/NIGHT — a deterministic time-of-day model driving sky
// colors (shell), darkness (physics-adjacent behavior: auto headlights,
// AI night speed trade, visibility) and the streetlight ON state.
//
// The sun runs a sinusoidal day arc (peak at 12:00, below the horizon at
// night). Darkness blends through dawn/dusk bands. Everything is a pure
// function of hours — the same clock always yields the same sky.
namespace aura::world {

struct DaylightConfig {
    double dayLengthS{600.0}; // real seconds for a full 24 h cycle
    double startHour{8.0};
};

struct TimeOfDay {
    double hours{8.0}; // 0..24 (wraps)
};

// Advance the clock; wraps at 24 h. Deterministic.
void stepTimeOfDay(TimeOfDay& tod, const DaylightConfig& cfg, double dt);

// Normalized sun elevation [-1, 1]: +1 at noon, 0 at 6:00/18:00, -1 at
// midnight (sinusoidal day arc).
double sunArc(const TimeOfDay& tod);

// Darkness 0 (bright day) .. 1 (deep night): ramps through the dawn/dusk
// bands (full dark below arc -0.35).
double darkness01(const TimeOfDay& tod);

// Sky/sun/ambient color bands (dawn warm, day bright, dusk orange, night
// deep blue) lerped smoothly across the band edges. Pure.
void skyColors(const TimeOfDay& tod, double sky[3], double sun[3],
               double ambient[3], double& ambientEnergy);

struct SkyState {
    double sunElevation{0.0}; // normalized arc [-1, 1]
    double darkness{0.0};     // 0 day .. 1 night
    double visibility{1.0};   // rain + darkness + fog, clamped >= 0.2
    double sky[3]{0.55, 0.70, 0.95};
    double sun[3]{1.0, 0.96, 0.85};
    double ambient[3]{0.35, 0.38, 0.42};
    double ambientEnergy{1.0};
};

// Full sky state: normalized visibility from rain, darkness and fog.
SkyState computeSky(const TimeOfDay& tod, double rain01, double fog01 = 0.0);

// Streetlight ON threshold (shell queries darkness and applies this).
constexpr double kStreetlightOn = 0.35;

// Auto-headlight threshold: lights come on as dusk settles.
constexpr double kHeadlightAuto = 0.40;

} // namespace aura::world
