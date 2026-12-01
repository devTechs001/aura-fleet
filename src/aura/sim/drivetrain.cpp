#include "aura/sim/drivetrain.hpp"

#include <algorithm>
#include <cmath>

#include "aura/core/math.hpp"

namespace aura::sim {

double sampleTorqueCurve(const DrivetrainParams& p, double rpm) {
    const auto& c = p.torqueCurve;
    if (c.empty()) return 0.0;
    if (rpm <= c.front().first) return c.front().second;
    if (rpm >= c.back().first) return c.back().second;
    for (std::size_t i = 1; i < c.size(); ++i) {
        if (rpm <= c[i].first) {
            const double t = (rpm - c[i - 1].first) / (c[i].first - c[i - 1].first);
            return c[i - 1].second + t * (c[i].second - c[i - 1].second);
        }
    }
    return c.back().second;
}

double engineTorque(const DrivetrainParams& p, double rpm, double throttle) {
    if (rpm > p.maxRpm) return 0.0; // governor / limiter
    return sampleTorqueCurve(p, rpm) * std::clamp(throttle, 0.0, 1.0);
}

void stepDrivetrain(const DrivetrainParams& p, DrivetrainState& st,
                    double drivenAxleOmega, double roadAxleOmega,
                    double throttle, double dt) {
    const double thr = std::clamp(throttle, 0.0, 1.0);

    if (st.gear == 0) { // neutral: engine idles, no torque path
        st.rpm = p.idleRpm;
        st.wheelTorque = 0.0;
        return;
    }

    const double ratio = st.gear >= 1 ? p.gearRatios[static_cast<std::size_t>(st.gear - 1)]
                                      : p.reverseRatio;
    const double wheelRpm = std::fabs(drivenAxleOmega) * ratio * p.finalDrive * 60.0 / core::kTwoPi;
    const double roadRpm = std::fabs(roadAxleOmega) * ratio * p.finalDrive * 60.0 / core::kTwoPi;
    st.rpm = std::max(p.idleRpm, wheelRpm);

    if (st.shifting) {
        st.shiftTimer -= dt;
        st.wheelTorque = 0.0; // clutch open
        if (st.shiftTimer <= 0.0) {
            st.shifting = false;
            st.decisionGuard = p.shiftDecisionGuard;
        }
        return;
    }
    if (st.decisionGuard > 0.0) st.decisionGuard -= dt;

    // Auto-shift policy: rpm thresholds + hysteresis gap + post-shift guard.
    // The guard matters because tire slip inflates wheel rpm before an
    // upshift; without it the free-rolling rpm right after a shift dips back
    // under the downshift threshold and the gearbox flaps. At the redline the
    // guard is bypassed (forced upshift, like a real AMT hitting the governor)
    // - but the redline is judged on the ROAD speed, not the slipping wheel.
    const bool atRedline = roadRpm > p.maxRpm - 50.0;
    if (st.gear >= 1 && (st.decisionGuard <= 0.0 || atRedline)) {
        const int top = static_cast<int>(p.gearRatios.size());
        if ((st.rpm > p.shiftUpRpm || atRedline) && st.gear < top && thr > 0.05) {
            ++st.gear;
            ++st.shifts;
            st.shifting = true;
            st.shiftTimer = p.shiftTime;
            st.wheelTorque = 0.0;
            return;
        }
        if (st.rpm < p.shiftDownRpm && st.gear > 1) {
            --st.gear;
            ++st.shifts;
            st.shifting = true;
            st.shiftTimer = p.shiftTime;
            st.wheelTorque = 0.0;
            return;
        }
    }

    const double T = engineTorque(p, st.rpm, thr);
    // Engine braking opposes crank rotation and fades out near standstill
    // (clutch slip region) so the rig holds on the brake, not on the engine.
    const double eb = p.engineBrakeNm * (st.rpm / p.maxRpm) * (1.0 - thr);
    const double ramp = std::clamp(std::fabs(drivenAxleOmega) / 0.5, 0.0, 1.0);
    st.wheelTorque = (T - eb * core::signOf(drivenAxleOmega) * ramp) *
                     ratio * p.finalDrive * p.efficiency;
}

} // namespace aura::sim
