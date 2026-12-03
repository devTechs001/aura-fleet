#pragma once
// A two-axle, sprung-mass heave/pitch approximation for the planar player.
// Wheels follow sampled road heights kinematically; this is not the separate
// Jolt 6-DOF chassis or an unsprung-mass/tire-contact simulation.
#include <algorithm>
#include <array>
#include <cmath>

namespace aura::sim {
struct RoadSuspension {
    double heave{0}, heaveVel{0}, pitch{0}, pitchVel{0};
    std::array<double, 2> previousHeight{};
    std::array<double, 2> loadDelta{};
};

inline void stepRoadSuspension(RoadSuspension& s, double mass, double a,
                               double b, const std::array<double, 2>& height,
                               double dt) {
    if (!std::isfinite(dt) || dt <= 0 || dt > 0.01 || mass <= 0 || a <= 0 || b <= 0) return;
    constexpr double gravity = 9.81;
    constexpr double omega = 7.5; // ~1.2 Hz body mode, provisional fleet-wide tuning
    constexpr double dampingRatio = 0.7;
    const double length = a + b;
    const double weights[2] = {b / length, a / length};
    const double arm[2] = {a, -b};
    for (int i = 0; i < 2; ++i) {
        const double roadVel = (height[i] - s.previousHeight[i]) / dt;
        s.previousHeight[i] = height[i];
        const double k = mass * weights[i] * omega * omega;
        const double c = mass * weights[i] * 2.0 * dampingRatio * omega;
        const double dz = height[i] - (s.heave + arm[i] * s.pitch);
        const double dv = roadVel - (s.heaveVel + arm[i] * s.pitchVel);
        const double staticLoad = mass * gravity * weights[i];
        // Unilateral contact: no negative normal force; cap transient loads
        // to keep the approximation stable for coarse or pathological inputs.
        s.loadDelta[i] = std::clamp(k * dz + c * dv, -staticLoad, 2.0 * staticLoad);
    }
    const double inertia = std::max(1.0, mass * (a*a + b*b) * 0.5);
    s.heaveVel += (s.loadDelta[0] + s.loadDelta[1]) / mass * dt;
    s.pitchVel += (a * s.loadDelta[0] - b * s.loadDelta[1]) / inertia * dt;
    s.heave += s.heaveVel * dt;
    s.pitch += s.pitchVel * dt;
}
} // namespace aura::sim
