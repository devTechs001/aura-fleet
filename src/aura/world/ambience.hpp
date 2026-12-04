#pragma once
// Environmental ambience (environment master plan §4): the sim-side,
// deterministic, physics-driven model for the world's soundscape. The
// shell maps these layer gains onto audio nodes (base beds + mid layers);
// nothing here touches an audio API.
//
// Layering follows professional practice: a continuous base bed per source
// (wind, rain, river wash, forest rustle, city hum, market walla, snow),
// each driven by weather, speed, time-of-day and proximity, so the
// soundscape responds to where the player is and what is happening.
#include <algorithm>
#include <cmath>

namespace aura::world {

struct AmbienceInputs {
    double speed{0.0};      // player speed [m/s] (wind exposure proxy)
    double rain01{0.0};
    double snow01{0.0};
    double snowAccum{0.0};
    double wind01{0.0};     // authored/scenario wind strength 0..1
    double darkness{0.0};   // 0 day .. 1 night (time-of-day variation)
    double riverDist{1e9};  // m to nearest bank (zero while inside channel)
    double riverFlow{0.5};  // normalized current strength 0..1
    double forestDist{1e9}; // m to nearest tree
    double cityDist{1e9};   // m to nearest building
    double marketDist{1e9}; // m to nearest market
};

struct AmbienceState {
    double wind{0.0};   // 0..1 wind bed (gusts + exposure)
    double rain{0.0};   // 0..1 rainfall bed
    double river{0.0};  // 0..1 river flow wash
    double forest{0.0}; // 0..1 tree rustle / forest bed
    double city{0.0};   // 0..1 city hum (tonal bed)
    double market{0.0}; // 0..1 market crowd murmur
    double snow{0.0};   // 0..1 snowfall muffle + creak bed
    double total{0.0};  // 0..1 blended bed level for ducking/master
};

// Proximity falloff: 1 at distance 0, ~0.37 at `scale`, ~0 at 3*scale.
inline double proximity(double dist, double scale) {
    if (!(dist >= 0.0) || dist >= 1e8) return 0.0;
    return std::exp(-dist / scale);
}

// Compute the layered ambience from sim state. Pure function: same inputs,
// same outputs (headless-tested).
inline AmbienceState computeAmbience(const AmbienceInputs& in) {
    AmbienceState a;
    const double wind = std::clamp(in.wind01, 0.0, 1.0);
    const double speedExposure = std::clamp(in.speed / 25.0, 0.0, 1.0);

    // Wind bed: wind strength modulated by exposure (windows/open country).
    a.wind = std::clamp(wind * (0.35 + 0.65 * speedExposure), 0.0, 1.0);

    // Rain bed: direct precipitation intensity.
    a.rain = std::clamp(in.rain01, 0.0, 1.0);

    // River wash: proximity to water scaled by current strength (fast, deep
    // or flooded water washes louder).
    a.river = std::clamp(proximity(in.riverDist, 120.0) *
                             (0.35 + 0.65 * std::clamp(in.riverFlow, 0.0, 1.0)),
                         0.0, 1.0);

    // Forest rustle: tree proximity, driven by wind (leaves only move when
    // the air does). Resonance character comes from the tree layer itself.
    a.forest = std::clamp(proximity(in.forestDist, 90.0) *
                              (0.25 + 0.75 * wind),
                          0.0, 1.0);

    // City hum: building proximity; the tonal bed rises at night (activity
    // and less competing daylight noise).
    a.city = std::clamp(proximity(in.cityDist, 160.0) *
                            (0.50 + 0.50 * std::clamp(in.darkness, 0.0, 1.0)),
                        0.0, 1.0);

    // Market walla: crowd murmur, daytime-weighted (markets are daytime
    // places; at night they quiet down).
    a.market = std::clamp(proximity(in.marketDist, 90.0) *
                              (1.0 - 0.45 * std::clamp(in.darkness, 0.0, 1.0)),
                          0.0, 1.0);

    // Snow: falling snow muffles the world; the creak bed follows cover.
    a.snow = std::clamp(0.6 * std::clamp(in.snow01, 0.0, 1.0) +
                        0.4 * std::clamp(in.snowAccum, 0.0, 1.0),
                        0.0, 1.0);

    // Blended master bed: weighted sum, clamped. The shell ducks this under
    // gameplay audio (engine, events).
    a.total = std::clamp(0.35 * a.wind + 0.50 * a.rain + 0.50 * a.river +
                             0.40 * a.forest + 0.35 * a.city +
                             0.40 * a.market + 0.30 * a.snow,
                         0.0, 1.0);
    return a;
}

} // namespace aura::world
