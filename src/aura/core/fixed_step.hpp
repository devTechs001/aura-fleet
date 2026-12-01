#pragma once
// Deterministic fixed-timestep scheduler ("simulate on a fixed grid, render
// whenever"). The simulation layer NEVER integrates on variable wall-clock
// time; instead the frame loop feeds wall time into the accumulator and runs
// an integer number of fixed sim steps. This is the backbone of deterministic
// replay, network-friendly simulation and stable tire/suspension integration.
#include <cstdint>

#include "aura/core/math.hpp"

namespace aura::core {

class FixedStepClock {
public:
    explicit FixedStepClock(double hz)
        : hz_(hz), stepDt_(1.0 / hz) {}

    // Feed wall-clock time (clamped to avoid spiral-of-death catch-up storms).
    void advance(double wallDt) { acc_ += clampd(wallDt, 0.0, 0.25); }

    // Run all pending fixed steps; f(dt) is called once per step.
    // Uses a division-based step count (rather than sequential subtraction)
    // so the count is immune to floating-point accumulation drift at the
    // step boundary.
    template <typename Fn>
    std::uint32_t tick(Fn&& f) {
        std::uint32_t n = 0;
        int steps = static_cast<int>(acc_ / stepDt_ + 1e-6);
        if (steps < 0) steps = 0;
        while (n < static_cast<std::uint32_t>(steps)) {
            f(stepDt_);
            ++n;
        }
        acc_ -= static_cast<double>(steps) * stepDt_;
        if (acc_ < 0.0) acc_ = 0.0;
        return n;
    }

    double hz() const { return hz_; }
    double stepDt() const { return stepDt_; }
    double pending() const { return acc_; }
    void reset() { acc_ = 0.0; }

private:
    double hz_;
    double stepDt_;
    double acc_{0.0};
};

} // namespace aura::core
