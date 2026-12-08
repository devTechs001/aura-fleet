#pragma once
// Human gait engine: researched walking mechanics (mirrors tools/human_gait.js).
// - Rancho Los Amigos phases: stance 61% (IC 0%, loading 0-10%, midstance
//   10-30%, terminal stance 30-50%, preswing 50-60%), swing 39%; double
//   support ~20% of the cycle (two 10% windows).
// - Stride 1.4-1.7 m at comfortable speed, increasing logarithmically with
//   speed while cadence rises linearly; comfortable speed 1.2-1.4 m/s;
//   cadence 90-120 steps/min (115-120 at 1.4 m/s comfort).
// - Sagittal arcs: hip +30 deg at heel strike to -10 deg at terminal stance;
//   knee 5 deg at contact, 18 deg loading flexion, 60 deg swing peak;
//   ankle 0 deg at contact, +10 deg dorsiflexion at heel rise, -20 deg
//   plantarflexion at toe-off.
// Stride fit: strideM(v) = 0.25 + 1.35*ln(1+v) -> 1.43 m at 1.4 m/s
// (cadence 117 spm, inside the researched 115-120 band).
// Unit-pinned in tests/pedestrian_tests.cpp; scenario in `runGait`.
#include <algorithm>
#include <cmath>

namespace aura::sim {

struct Gait {
    static constexpr double kStrideBaseM = 0.25;
    static constexpr double kStrideLogGain = 1.35;
    static constexpr double kStanceFraction = 0.61;
    static constexpr double kSwingFraction = 0.39;
    static constexpr double kDoubleSupportFraction = 0.10;
    static constexpr double kComfortSpeedMps = 1.4;

    static double strideM(double vMps) {
        return kStrideBaseM + kStrideLogGain * std::log(1.0 + std::max(0.0, vMps));
    }
    static double stepFreqHz(double vMps) { // steps per second
        return 2.0 * std::max(0.0, vMps) / strideM(vMps);
    }
    static double cadenceSpm(double vMps) { return stepFreqHz(vMps) * 60.0; }
    static double cycleS(double vMps) {
        const double f = stepFreqHz(vMps);
        return f > 1e-6 ? 2.0 / f : 1e9;
    }
    // Phase advance (cycles/s) coupling ground speed to the leg cycle so a
    // planted foot stays planted: v = step x cadence, no skating.
    static double phaseRateHz(double vMps, double strideScale = 1.0) {
        return std::max(0.0, vMps) / std::max(0.2, strideM(vMps) * strideScale);
    }
    // Keyframe interpolation over cycle phase phi in [0,1).
    static double keyframe(const double* t, const double* y, int n, double phi) {
        const double p = phi - std::floor(phi);
        for (int i = 0; i < n - 1; ++i) {
            if (p >= t[i] && p <= t[i + 1]) {
                const double u = (p - t[i]) / std::max(1e-6, t[i + 1] - t[i]);
                const double s = u * u * (3.0 - 2.0 * u);
                return y[i] + (y[i + 1] - y[i]) * s;
            }
        }
        return y[n - 1];
    }
    static double hipDeg(double phi) {
        static const double t[] = {0, 0.10, 0.30, 0.50, 0.60, 0.73, 0.87, 1.0};
        static const double y[] = {30, 22, 2, -10, -4, 18, 30, 30};
        return keyframe(t, y, 8, phi);
    }
    static double kneeDeg(double phi) {
        static const double t[] = {0, 0.10, 0.30, 0.50, 0.60, 0.73, 0.87, 1.0};
        static const double y[] = {5, 18, 5, 22, 40, 60, 28, 5};
        return keyframe(t, y, 8, phi);
    }
    static double ankleDeg(double phi) {
        static const double t[] = {0, 0.05, 0.25, 0.45, 0.55, 0.60, 0.70, 0.85, 1.0};
        static const double y[] = {0, -8, 2, 10, -2, -20, -5, 2, 0};
        return keyframe(t, y, 9, phi);
    }
    // Peak swing flexion scan (test-facing bound helper).
    static double kneeSwingPeakDeg(double from = 0.60, double to = 0.87) {
        double peak = 0.0;
        for (double p = from; p <= to; p += 0.01) peak = std::max(peak, kneeDeg(p));
        return peak;
    }
};

} // namespace aura::sim
