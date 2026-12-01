#pragma once
// Phase 7.7: CAMERA RIG — sim-side camera state, pure math from the vehicle
// state (deterministic, headless-tested). The shell applies these to ANY
// camera (chase, cockpit, cinematic): steering sway, speed FOV widening,
// look-ahead head slide, acceleration pitch bob, lateral-g roll sway, and
// roughness shake. No rendering here — numbers only.
//
// Research (docs/research/body_world_fidelity_notes.md §4): speed feel comes
// from FOV widening (58 -> ~70 deg) + subtle shake (reduced-motion should
// drop the shake); cockpit cams look ahead (0.45 fraction) and lean with g.
#include <algorithm>
#include <cmath>

#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/surfaces.hpp"

namespace aura::world {

struct CameraRigState {
    double lateralSway{0.0}; // cab/seat sway from lateral g [m], + = left
    double fovAddDeg{0.0};   // speed FOV widening (0..12 deg)
    double lookAheadYaw{0.0};// head slide toward travel direction [rad]
    double pitchBob{0.0};    // accel squat / brake dive [rad]
    double rollSway{0.0};    // lateral-g body roll [rad]
    double shake{0.0};       // 0..1 roughness shake (reduced-motion drops it)
};

// `roughness01` = surface roughness under the truck (road noise character).
inline CameraRigState computeCameraRig(const sim::VehicleState& st,
                                       double roughness01) {
    CameraRigState c;
    const double u = st.u;
    // FOV: widened by speed (research: the single biggest speed-feel gain).
    c.fovAddDeg = 12.0 * std::clamp(std::fabs(u) / 28.0, 0.0, 1.0);
    // Sway/roll from lateral acceleration (body leans OUT of the turn).
    c.lateralSway = std::clamp(st.ay / 9.0, -0.35, 0.35);
    c.rollSway = std::clamp(st.ay * 0.006, -0.05, 0.05);
    // Look-ahead: the head turns a fraction toward where the truck GOES
    // (velocity direction in body frame), not where it points.
    if (std::fabs(u) > 0.5) {
        c.lookAheadYaw = std::clamp(
            std::atan2(st.v, std::fabs(u)) * 0.45, -0.35, 0.35);
    }
    // Pitch bob: brake dive (negative ax) squats the nose, launch lifts it.
    c.pitchBob = std::clamp(-st.ax * 0.004, -0.03, 0.03);
    // Shake: surface roughness scaled by speed + a slip kick.
    const double slipKick =
        std::clamp((std::max(std::fabs(st.lastKappa[0]),
                             std::fabs(st.lastKappa[1])) -
                    0.3) *
                       0.5,
                   0.0, 0.6);
    c.shake = std::clamp(roughness01 * std::clamp(std::fabs(u) / 20.0, 0.0, 1.0) +
                             slipKick,
                         0.0, 1.0);
    return c;
}

} // namespace aura::world
