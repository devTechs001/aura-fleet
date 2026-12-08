#pragma once
// Engine ignition/shutdown rpm timeline (research ledger
// docs/research/engine_ignition_shutdown_sound.md): smooth start/stop
// profiles shared by the preview ignition state machine. Pure functions so
// the smoothness contract (no steps, no negative rpm, exact endpoints) is
// unit-pinned in tests/audio_tests.cpp.
#include <algorithm>
#include <cmath>

namespace aura::world {

struct EngineStartProfile {
    // CRANKING (0.85-1.25 s): starter speed with a compression wobble whose
    // amplitude fades into the catch so the timeline joins the flare ramp
    // with no step (ledger §1 stage 2, §4 rule 1).
    static double crankRpm(double timerS) {
        const double wob = std::clamp(timerS / 0.18, 0.0, 1.0);
        return 190.0 + 36.0 * std::sin(timerS * 31.0) * wob;
    }

    // RUNNING catch flare: convex +420 rpm hump over kFlareS on top of the
    // true rpm; the caller smooths toward it with a first-order lag (ledger
    // §1 stage 3).
    static constexpr double kFlareS = 0.72;
    static double flareTargetRpm(double trueRpm, double flareTimerS) {
        return trueRpm + 420.0 * std::sin(3.14159265358979323846 *
                                          (flareTimerS / kFlareS));
    }

    // STOPPING (fuel cut -> run-down -> halt, kStopS): monotone decay that
    // reaches exactly zero with zero slope at the halt; the compression
    // wobble scales with the remaining rpm so the timeline never dips
    // negative and never steps (ledger §2 stages 1-2, §4 rules 1-3).
    static constexpr double kStopS = 0.55;
    static double runDownRpm(double entryRpm, double timerS) {
        const double x = std::clamp(timerS / kStopS, 0.0, 1.0);
        const double base = std::max(0.0, entryRpm) * std::pow(x, 1.6);
        const double wob = 18.0 * std::sin(timerS * 44.0) * x * x *
                           std::clamp(base / 600.0, 0.0, 1.0);
        return std::max(0.0, base + wob);
    }
};

} // namespace aura::world
