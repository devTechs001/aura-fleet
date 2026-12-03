#pragma once
// Weather state shared by the world/AI layers and the simulation.
// Precipitation controls visibility; retained surface moisture controls the
// playable/traffic contact surface. This is not a calibrated water model.
#include <algorithm>
#include <cmath>

namespace aura::world {

struct Weather {
    double rain01{0.0};     // 0 = no rain, 1 = pouring
    double fog01{0.0};      // normalized visual/visibility intensity; no water added
    bool rainManual{false}; // scenario may drive rain only when false
    // Shared surface exposure history for rendering and tire contact. It is
    // an approximate global scalar, not per-location hydrology.
    double surfaceWetness01{0.0};
    double darkness01{0.0}; // 0 = bright day, 1 = deep night (Phase 7.5,
                            // written by the bridge from the time-of-day)

    // Legacy instantaneous-rain multiplier used by standalone comparisons.
    double muMultiplier() const { return 1.0 - 0.35 * rain01; }
    // Drivers trade speed for grip: target-speed factor at full rain.
    double speedFactor() const {
        // Rain costs grip; darkness costs visibility (night driving is
        // slower - the AI trades speed for reaction distance). Fog is a
        // separate visibility hazard, even in the absence of rain.
        return 1.0 - 0.20 * rain01 - 0.10 * darkness01 - 0.25 * fog01;
    }
};

// Stable, frame-rate-independent first-order wetting and drying. This is a
// gameplay approximation, not a calibrated hydrological model.
inline void stepWeatherExposure(Weather& w, double dt) {
    if (!std::isfinite(dt) || dt <= 0.0) return;
    const double rain = std::clamp(w.rain01, 0.0, 1.0);
    const double tau = rain > w.surfaceWetness01 ? 18.0 : 150.0;
    w.surfaceWetness01 += (rain - w.surfaceWetness01) * (1.0 - std::exp(-dt / tau));
    w.surfaceWetness01 = std::clamp(w.surfaceWetness01, 0.0, 1.0);
}

inline const char* cloudRegime(double rain01) {
    const double r = std::clamp(rain01, 0.0, 1.0);
    return r < 0.08 ? "cumulus" : (r < 0.65 ? "stratocumulus" : "nimbostratus");
}

} // namespace aura::world
