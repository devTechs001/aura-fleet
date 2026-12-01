#pragma once
// Force-feedback wheel model v1: rack torque estimate for FFB wheels from
// sim state - self-aligning torque toward center (grows with speed), steering
// damping (yaw rate) and a small driveline shimmy at low speed. Pure math,
// headless-tested for SIGN and magnitude; the shell maps torque -> motor.
#include <algorithm>
#include <cmath>

#include "aura/sim/vehicle_sim.hpp"

namespace aura::world {

struct FfbOutput {
    double torqueNm{0.0}; // wheel-shaft torque; sign OPPOSES the steer input
    bool clipped{false};
};

inline FfbOutput computeFfb(const sim::VehicleState& st) {
    FfbOutput out;
    const double speedFactor = std::min(std::fabs(st.u) / 22.0, 1.6);
    // Self-aligning: pulls the wheel back to center, scale with speed.
    double tq = -220.0 * st.steerAngle * speedFactor;
    // Damping against yaw rate (stability at speed).
    tq -= 55.0 * st.r;
    // Small static friction shimmy below ~2 m/s (rack re-centering feel).
    if (std::fabs(st.u) < 2.0) {
        tq += -6.0 * std::sin(st.steerAngle * 20.0);
    }
    out.torqueNm = std::clamp(tq, -12.0, 12.0);
    out.clipped = std::fabs(tq) > 12.0;
    return out;
}

} // namespace aura::world
