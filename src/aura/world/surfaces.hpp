#pragma once
// Phase 7.3: road SURFACES — measured friction/rolling-resistance per type,
// weather coupling (rain on dirt = mud), and the dust/spray feedback the
// shell needs for particles + audio.
//
// Sources (docs/research/body_world_fidelity_notes.md §5): rolling
// resistance asphalt 0.008-0.013, gravel 0.02-0.025, unpaved dirt 0.05;
// peak friction gravel 0.60 (slide 0.55), wet mud 0.30-0.40.
//
// All effects reach the physics through the EXISTING deterministic paths:
// friction via VehicleState::muAxle, rolling resistance via the new
// VehicleState::rollResistScale (multiplies VehicleParams::rollResist).
// Nothing here hard-codes stop distances — the tire model does the math.
#include <algorithm>
#include <string>

namespace aura::world {

enum class SurfaceType : int {
    Asphalt = 0,
    Sett = 1,   // cobblestone
    Gravel = 2,
    Dirt = 3,
    Mud = 4,
    Grass = 5,  // off-road ground (fields, verges)
    Sand = 6,   // loose sand (approximate off-road tuning)
    Rock = 7,   // exposed rocky ground (approximate off-road tuning)
};

constexpr int kSurfaceTypeCount = 8;

struct SurfaceSpec {
    const char* name;
    double mu;         // dry peak friction
    double rollResist; // dry rolling resistance coefficient (absolute Crr)
    double dust;       // particle feedback when dry 0..1
    double spray;      // particle feedback at full rain 0..1
    double roughness;  // road-noise / camera-shake character 0..1
    double wetMuFactor;   // mu multiplier at full rain
    double wetRollFactor; // roll multiplier at full rain
};

// Asphalt is the reference surface: VehicleParams::rollResist is tuned for
// it, so lane roll scales are relative to this coefficient.
constexpr double kAsphaltRollRef = 0.010;

constexpr SurfaceSpec kSurfaceSpecs[kSurfaceTypeCount] = {
    {"asphalt", 0.85, 0.010, 0.05, 0.70, 0.20, 0.65, 1.15},
    {"sett",    0.78, 0.015, 0.08, 0.75, 0.65, 0.72, 1.10},
    {"gravel",  0.60, 0.022, 0.85, 0.90, 0.85, 0.83, 1.40},
    {"dirt",    0.60, 0.050, 0.75, 1.00, 0.75, 0.62, 1.60},
    {"mud",     0.35, 0.100, 0.00, 1.00, 0.50, 0.85, 1.20},
    {"grass",   0.55, 0.120, 0.15, 0.20, 0.90, 0.80, 1.30},
    {"sand",    0.42, 0.100, 0.90, 0.20, 0.70, 0.90, 1.10},
    {"rock",    0.65, 0.040, 0.45, 0.35, 0.95, 0.75, 1.15},
};

inline const SurfaceSpec& surfaceSpec(SurfaceType t) {
    return kSurfaceSpecs[static_cast<int>(t)];
}

inline double surfaceRoughness(SurfaceType t) {
    return surfaceSpec(t).roughness;
}

inline const char* surfaceName(SurfaceType t) {
    return surfaceSpec(t).name;
}

inline SurfaceType surfaceFromString(const std::string& s) {
    if (s == "asphalt") return SurfaceType::Asphalt;
    if (s == "sett") return SurfaceType::Sett;
    if (s == "gravel") return SurfaceType::Gravel;
    if (s == "dirt") return SurfaceType::Dirt;
    if (s == "mud") return SurfaceType::Mud;
    if (s == "grass") return SurfaceType::Grass;
    if (s == "sand") return SurfaceType::Sand;
    if (s == "rock") return SurfaceType::Rock;
    return SurfaceType::Asphalt;
}

// Moisture threshold where a dirt road counts as mud (type flip for rendering/
// audio; friction blends continuously below it).
constexpr double kDirtMudRain = 0.35;

// Resolved surface state under one vehicle (pure function of lane + weather).
struct SurfacePoint {
    SurfaceType type{SurfaceType::Asphalt};
    double mu{0.85};        // friction multiplier target (absolute mu)
    double rollScale{1.0};  // relative to the asphalt reference
    double dust{0.0};       // 0..1 particle intensity
    double spray{0.0};      // 0..1 particle intensity
    double roughness{0.2};  // road-noise / camera-shake character 0..1
    // Weather-driven material factors for the shell's texture blending:
    // snow cover (white tint, muffled texture) and wet sheen (surface
    // moisture for reflection/low-roughness). Set by the bridge.
    double snow01{0.0};
    double wetSheen{0.0};
};

// Apply the snow cover layer on top of a resolved surface (environment
// master plan 1.3): grip multiplier, sinkage rolling and the visual snow
// factor. Pure; returns the modified point.
inline SurfacePoint applySnow(SurfacePoint p, double snowAccum01) {
    const double accum = std::clamp(snowAccum01, 0.0, 1.0);
    p.mu *= std::clamp(1.0 - 0.70 * accum, 0.22, 1.0);
    p.rollScale *= 1.0 + 2.0 * accum;
    p.snow01 = accum;
    return p;
}

// Effective surface for a lane whose dry mu / roll scales / dust / spray
// were resolved from its base type at load time (see Lane). Dirt flips to
// mud above kDirtMudRain; everything else blends linearly in moisture.
// The caller supplies retained surface wetness, not instantaneous precipitation.
template <typename LaneLike>
SurfacePoint effectiveSurface(const LaneLike& lane, double rain01) {
    const double r = std::clamp(rain01, 0.0, 1.0);
    SurfacePoint p;
    p.type = lane.surface;
    if (lane.surface == SurfaceType::Dirt && r >= kDirtMudRain) {
        p.type = SurfaceType::Mud;
        const SurfaceSpec& mud = surfaceSpec(SurfaceType::Mud);
        p.mu = mud.mu;
        p.rollScale = mud.rollResist / kAsphaltRollRef;
        p.dust = mud.dust;
        p.spray = mud.spray;
        p.roughness = mud.roughness;
        return p;
    }
    const SurfaceSpec& spec = surfaceSpec(p.type);
    p.mu = lane.mu * std::clamp(1.0 + (spec.wetMuFactor - 1.0) * r, 0.30, 1.0);
    p.rollScale = lane.rollScaleDry +
                  (lane.rollScaleWet - lane.rollScaleDry) * r;
    p.dust = lane.dustDry * (1.0 - r);
    p.spray = spec.spray * r;
    p.roughness = spec.roughness;
    return p;
}

// Resolve per-lane constants from a base type (loader helper).
inline void applySurfaceToLane(SurfaceType t, double& mu, double& rollDry,
                               double& rollWet, double& dustDry) {
    const SurfaceSpec& s = surfaceSpec(t);
    mu = s.mu;
    rollDry = s.rollResist / kAsphaltRollRef;
    rollWet = s.rollResist * s.wetRollFactor / kAsphaltRollRef;
    dustDry = s.dust;
}

} // namespace aura::world
