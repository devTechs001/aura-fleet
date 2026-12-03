#pragma once
// Weather state shared by the world/AI layers and the simulation.
// Precipitation controls visibility; retained surface moisture controls the
// playable/traffic contact surface; snow adds an accumulating cover layer.
// This is not a calibrated water or snow model.
//
// Research: docs/research/environment_master_plan.md §1.2-1.4 — snow grip
// follows measured winter-road friction bands (heavy snow ≈ 0.25 on asphalt,
// light ≈ 0.5, compaction toward ice), accumulation melts under rain and sun.
#include <algorithm>
#include <cmath>

namespace aura::world {

struct Weather {
    double rain01{0.0};     // 0 = no rain, 1 = pouring
    double fog01{0.0};      // normalized visual/visibility intensity; no water added
    bool regionalActive{false}; // opt-in regional generator owns automatic channels
    bool fogManual{false};
    bool windManual{false};
    bool rainManual{false}; // scenario may drive rain only when false
    // Shared surface exposure history for rendering and tire contact. It is
    // an approximate global scalar, not per-location hydrology.
    double surfaceWetness01{0.0};
    double darkness01{0.0}; // 0 = bright day, 1 = deep night (Phase 7.5,
                            // written by the bridge from the time-of-day)

    // Snow (environment master plan): snowfall intensity and the retained
    // snow cover. snowAccum01 is the cover that grip, rolling, rendering and
    // audio react to; it accumulates under snowfall and melts under rain and
    // sun warmth.
    double snow01{0.0};      // 0 = no snowfall, 1 = heavy
    double snowAccum01{0.0}; // 0 = bare, 1 = full cover
    bool snowManual{false};  // scenario may drive snow only when false

    // Wind strength 0..1 (authored/scenario knob): drives tree sway, the
    // wind ambience layer and dust feedback. Not a wind-speed model.
    double wind01{0.0};

    // Legacy instantaneous-rain multiplier used by standalone comparisons.
    double muMultiplier() const { return 1.0 - 0.35 * rain01; }

    // Snow grip multiplier on the resolved surface mu: measured winter-road
    // bands — heavy snow ~0.25 on asphalt (−70%), light ~0.5 (−30%).
    double snowMuFactor() const {
        return std::clamp(1.0 - 0.70 * snowAccum01, 0.22, 1.0);
    }
    // Sinkage rolling resistance: the tire compresses and displaces the layer.
    double snowRollFactor() const { return 1.0 + 2.0 * snowAccum01; }

    // Drivers trade speed for grip: target-speed factor at full conditions.
    double speedFactor() const {
        // Rain costs grip; snow costs grip and visibility; darkness costs
        // visibility (night driving is slower - the AI trades speed for
        // reaction distance). Fog is a separate visibility hazard.
        return 1.0 - 0.20 * rain01 - 0.10 * darkness01 - 0.25 * fog01 -
               0.18 * snow01;
    }
};

// Stable, frame-rate-independent first-order wetting, snow accumulation and
// melt. This is a gameplay approximation, not a calibrated hydrological or
// cryospheric model. warmth01: 0 = cold night, 1 = hot sun (drives melt).
inline void stepWeatherExposure(Weather& w, double dt, double warmth01 = 0.25) {
    if (!std::isfinite(dt) || dt <= 0.0) return;
    const double rain = std::clamp(w.rain01, 0.0, 1.0);
    const double tau = rain > w.surfaceWetness01 ? 18.0 : 150.0;
    w.surfaceWetness01 += (rain - w.surfaceWetness01) * (1.0 - std::exp(-dt / tau));
    w.surfaceWetness01 = std::clamp(w.surfaceWetness01, 0.0, 1.0);

    const double snow = std::clamp(w.snow01, 0.0, 1.0);
    const double melt = std::clamp(w.rain01, 0.0, 1.0) * 4.0 +
                        std::clamp(warmth01, 0.0, 1.0) * 0.6;
    const double tauSnow = snow > w.snowAccum01 ? 20.0 : 60.0 / (melt + 0.10);
    w.snowAccum01 += (snow - w.snowAccum01) * (1.0 - std::exp(-dt / tauSnow));
    w.snowAccum01 = std::clamp(w.snowAccum01, 0.0, 1.0);
}

inline const char* cloudRegime(double rain01, double snow01 = 0.0) {
    const double r = std::clamp(std::max(rain01, snow01), 0.0, 1.0);
    return r < 0.08 ? "cumulus" : (r < 0.65 ? "stratocumulus" : "nimbostratus");
}

} // namespace aura::world
