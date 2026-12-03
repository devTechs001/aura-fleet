#pragma once
// Weather state shared by the world/AI layers and the simulation.
// v1: rain intensity 0..1 multiplies surface friction; the same multiplier
// reaches the physics through VehicleState::muAxle, so wet braking distances
// GROW through the tire model (never hard-coded stop distances).
#include <algorithm>
#include <cmath>

namespace aura::world {

struct Weather {
    double rain01{0.0};     // 0 = dry, 1 = pouring
    // Visual moisture is an exposure history, not an instantaneous rain switch.
    // Existing tyre/grip physics continues to use rain01 until surface water is
    // modeled in the physics backend.
    double surfaceWetness01{0.0};
    double darkness01{0.0}; // 0 = bright day, 1 = deep night (Phase 7.5,
                            // written by the bridge from the time-of-day)

    double muMultiplier() const { return 1.0 - 0.35 * rain01; }
    // Drivers trade speed for grip: target-speed factor at full rain.
    double speedFactor() const {
        // Rain costs grip; darkness costs visibility (night driving is
        // slower - the AI trades speed for reaction distance).
        return 1.0 - 0.20 * rain01 - 0.10 * darkness01;
    }
};

// Stable, frame-rate-independent first-order wetting and drying. This is a
// visual approximation, not a calibrated hydrological model.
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
