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
                    double throttle, double slopeAngle, bool reverse, double dt) {
    const double thr = std::clamp(throttle, 0.0, 1.0);

    if (st.gear == 0 && !reverse) { // neutral: free-rev engine, never drive the axle
        const double target = p.idleRpm + thr * (p.maxRpm - p.idleRpm) * 0.94;
        const double tau = target > st.rpm ? 0.22 : 0.45;
        st.rpm += (target - st.rpm) * (1.0 - std::exp(-std::max(0.0, dt) / tau));
        st.rpm = std::clamp(st.rpm, p.idleRpm, p.maxRpm);
        st.wheelTorque = 0.0;
        st.shifting = false;
        st.shiftTimer = 0.0;
        st.decisionGuard = 0.0;
        return;
    }

    // Reverse mode: single tall ratio, no auto-shifting. The state keeps
    // gear = -1 for the duration so telemetry/UI can display "R".
    if (reverse) {
        if (st.gear != -1) {
            st.gear = -1;
            ++st.shifts;
        }
        const double ratio = p.reverseRatio;
        const double wheelRpm = std::fabs(drivenAxleOmega) * ratio * p.finalDrive * 60.0 / core::kTwoPi;
        st.rpm = std::clamp(wheelRpm, p.idleRpm, p.maxRpm); // governor limits too
        const double T = engineTorque(p, st.rpm, thr);
        const double eb = p.engineBrakeNm * (st.rpm / p.maxRpm) * (1.0 - thr);
        const double ramp = std::clamp(std::fabs(drivenAxleOmega) / 0.5, 0.0, 1.0);
        // Reverse gear flips the DRIVE torque direction at the axle; engine
        // braking always OPPOSES wheel rotation (+eb * sign(omega)), exactly
        // like the forward gears. (Getting this sign backwards makes engine
        // brake accelerate a backing wheel without bound once rpm passes the
        // governor - the wheel-spin loop then explodes.)
        st.wheelTorque = -(T + eb * core::signOf(drivenAxleOmega) * ramp) *
                         ratio * p.finalDrive * p.efficiency;
        return;
    }
    if (st.gear < 0) st.gear = 1; // leaving reverse re-engages 1st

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
    // Decisions are judged on the ROAD speed (roadRpm), never the driven
    // wheel: launch/brake slip inflates wheel omega (a 4 ms full-torque step
    // spins the 15 kg*m^2 wheel to a 4400 rpm "reading") and slip-driven
    // upshifts cascade - the gearbox hits 6th at 3 m/s and the truck lugs at
    // idle. Road-referenced decisions are what a real AMT does (road-speed
    // gear selection); st.rpm stays wheel-derived for telemetry/audio.
    // The guard still prevents flapping, and at the redline it is bypassed
    // (forced upshift, like a real AMT hitting the governor).
    const bool atRedline = roadRpm > p.maxRpm - 50.0;
    if (st.gear >= 1 && (st.decisionGuard <= 0.0 || atRedline)) {
        const int top = static_cast<int>(p.gearRatios.size());
        // PowerShift program: Economy scales the thresholds down (earlier
        // upshifts / earlier downshifts), Comfort runs the base map, Manual
        // holds the engaged gear — but the AMT never lets the engine sit on
        // the governor or overspeed: the redline upshift and the overspeed
        // net stay armed in every program.
        const bool eco = st.shiftMode == static_cast<int>(ShiftProgram::Economy);
        const bool manual = st.shiftMode == static_cast<int>(ShiftProgram::Manual);
        const double upRpm = p.shiftUpRpm * (eco ? p.shiftUpEcoFactor : 1.0);
        const double downRpm = p.shiftDownRpm * (eco ? p.shiftDownEcoFactor : 1.0);
        if ((roadRpm > upRpm || atRedline) && st.gear < top && thr > 0.05 &&
            (!manual || atRedline)) {
            ++st.gear;
            ++st.shifts;
            st.shifting = true;
            st.shiftTimer = p.shiftTime;
            st.wheelTorque = 0.0;
            return;
        }
        if (roadRpm < downRpm && st.gear > 1 && !manual) {
            // Ratio-aware preselection (real AMT behavior): a downshift must
            // not land the engine back on the upshift threshold - the tall
            // overdrive step (1.05 -> 0.63) would otherwise drop roadRpm
            // below the downshift rule and flap 7th/8th forever, capping the
            // coach far below its governed top.
            const double ratioNowD =
                p.gearRatios[static_cast<std::size_t>(st.gear - 1)];
            const double ratioNextD =
                p.gearRatios[static_cast<std::size_t>(st.gear - 2)];
            const bool reups = roadRpm * ratioNextD / ratioNowD >= upRpm;
            if (!reups) {
                --st.gear;
                ++st.shifts;
                st.shifting = true;
                st.shiftTimer = p.shiftTime;
                st.wheelTorque = 0.0;
                return;
            }
        }
        // Engine-brake hill mode: coasting downhill, downshift toward the
        // lowest gear whose rpm stays under the braking-band ceiling (0.95 *
        // maxRpm). Tall gears have almost no engine braking, so without this
        // a loaded truck would run away down the grade; a real AMT does the
        // same (hill descent / engine brake management).
        const bool coasting = thr < 0.05;
        const bool descending = slopeAngle < -0.005; // steeper than -0.5%
        if (coasting && descending && st.gear > 1 && st.gear <= top &&
            (!manual || roadRpm > p.maxRpm * 1.02)) {
            const double ratioNow = p.gearRatios[static_cast<std::size_t>(st.gear - 1)];
            const double ratioNext = p.gearRatios[static_cast<std::size_t>(st.gear - 2)];
            const double rpmNext = roadRpm * ratioNext / ratioNow;
            const bool overspeedNet = roadRpm > p.maxRpm * 1.02; // safety net
            if (rpmNext <= p.maxRpm * 0.95 || overspeedNet) {
                --st.gear;
                ++st.shifts;
                st.shifting = true;
                st.shiftTimer = p.shiftTime;
                st.decisionGuard = p.shiftDecisionGuard;
                st.wheelTorque = 0.0;
                return;
            }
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
