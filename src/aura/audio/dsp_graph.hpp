#pragma once
// Real-Time Node-Based Procedural Audio & Physical Modeling DSP Graph.
//
// A C++ implementation of the same synthesis stages as `rust/aura_dsp`,
// for deterministic headless simulations and engine bridges:
//   * Exact cylinder firing fundamental: f_hz = (RPM / 60) * (cylinders / 2)
//   * Overlapping 20–50 ms Hann-windowed Granular Synthesis (zero WAV seams)
//   * Additive multi-harmonic cylinder/crankshaft oscillator bank
//   * Throttle soft-clipping `tanh` saturation (fuel combustion roar)
//   * Engine Load -> 2nd-order SVF Low-Pass Filter cutoff modulation
//   * Exhaust Backpressure (Jake brake) -> Short feedback comb-filter delay line
//   * Turbocharger shaft spool RPM -> 4 kHz – 12 kHz blade-passing sine whistle
//   * Raycast wheel vertical bump impulse -> Granular chassis rattle & thud
//   * Cabin Insulation transfer function (inside LPF + gear whine vs outside)
//   * Spatial Doppler pitch shift D = c_s / (c_s - v_radial) (c_s = 343 m/s)
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <memory>
#include <vector>

namespace aura::audio {

inline constexpr double kSpeedOfSoundMps = 343.0;

struct PhysicsAudioParams {
    double rpm{600.0};
    double idleRpm{600.0};
    double maxRpm{2400.0};
    int cylinders{6};
    double load{0.15};                // 0..1 engine torque load
    double throttle{0.0};             // 0..1 pedal input
    double turboSpoolRpm{18000.0};    // 0..125,000 RPM
    double exhaustBackpressure{0.0};  // 0..1 Jake/exhaust brake backpressure
    double gearWhineHz{0.0};          // transmission mesh frequency [Hz]
    double gearWhineGain{0.0};        // 0..1
    double roadSpeedMps{0.0};
    double roadRoughness{0.15};
    double tireSlip{0.0};
    double rainWetness{0.0};
    double relRadialVelMps{0.0};      // >0 approaching listener, <0 receding
    double cabinInside{0.0};          // 1.0 inside closed cab, 0.0 exterior
    double windowOpen{0.0};           // 0.0 closed .. 1.0 open window/door
    double wheelBumpImpulse{0.0};     // vertical wheel impulse trigger [0..1+]
};

inline constexpr double cylinderFiringHz(double rpm, int cylinders) {
    const double r = rpm > 0.0 ? rpm : 0.0;
    const int c = cylinders > 1 ? cylinders : 1;
    return (r / 60.0) * (static_cast<double>(c) * 0.5);
}

inline double dopplerRatio(double relRadialVelMps) {
    const double v = std::clamp(relRadialVelMps, -120.0, 120.0);
    return std::clamp(kSpeedOfSoundMps / (kSpeedOfSoundMps - v), 0.5, 2.0);
}

class DspNode {
public:
    virtual ~DspNode() = default;
    virtual void process(float* buf, std::size_t frames,
                         const PhysicsAudioParams& params,
                         double sampleRate) = 0;
};

class DspGraph {
public:
    explicit DspGraph(double sampleRate = 48000.0);
    ~DspGraph() = default;

    DspGraph(const DspGraph&) = delete;
    DspGraph& operator=(const DspGraph&) = delete;
    DspGraph(DspGraph&&) noexcept = default;
    DspGraph& operator=(DspGraph&&) noexcept = default;

    double sampleRate() const { return sampleRate_; }
    std::size_t nodeCount() const { return nodes_.size(); }

    void addNode(std::unique_ptr<DspNode> node);
    void renderMono(float* out, std::size_t frames,
                    const PhysicsAudioParams& params);

private:
    double sampleRate_{48000.0};
    std::vector<std::unique_ptr<DspNode>> nodes_;
};

// Factory functions for individual nodes (usable standalone in DSP unit tests).
std::unique_ptr<DspNode> makeAdditiveCylinderNode();
std::unique_ptr<DspNode> makeGranularEngineNode(double sampleRate);
std::unique_ptr<DspNode> makeThrottleSaturationNode();
std::unique_ptr<DspNode> makeLoadLowPassNode();
std::unique_ptr<DspNode> makeExhaustCombDelayNode();
std::unique_ptr<DspNode> makeTurboSpoolSineNode();
std::unique_ptr<DspNode> makeBumpGranularNode();
std::unique_ptr<DspNode> makeCabinInsulationNode();

} // namespace aura::audio
