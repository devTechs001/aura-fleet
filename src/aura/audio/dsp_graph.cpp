#include "aura/audio/dsp_graph.hpp"

namespace aura::audio {
namespace {

constexpr double kTwoPi = 6.28318530717958647692;
constexpr double kPi = 3.14159265358979323846;

struct XorShift32 {
    std::uint32_t state{0xA02AF1EEu};
    float nextSigned() {
        std::uint32_t x = state;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        state = x;
        return static_cast<float>(x >> 8) * (1.0f / 16777216.0f) * 2.0f - 1.0f;
    }
    float next01() { return (nextSigned() + 1.0f) * 0.5f; }
};

class AdditiveCylinderNode final : public DspNode {
public:
    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double sr) override {
        const double targetHz =
            cylinderFiringHz(p.rpm, p.cylinders) *
            dopplerRatio(p.relRadialVelMps);
        if (!initialized_) {
            smoothHz_ = targetHz;
            initialized_ = true;
        }
        const std::array<double, 6> ratios{1.0, 0.5, 2.0, 1.5, 3.0, 4.0};
        const bool isV8 = (p.cylinders == 8);
        const double load = std::clamp(p.load, 0.0, 1.0);
        const std::array<double, 6> weights{
            0.56,
            isV8 ? 0.30 : 0.14,
            0.26 * (0.45 + 0.55 * load),
            isV8 ? 0.24 : 0.11,
            0.15 * load,
            0.09 * load,
        };
        const double slew = std::min(1.0, 1.0 / (sr * 0.006));
        for (std::size_t n = 0; n < frames; ++n) {
            smoothHz_ += (targetHz - smoothHz_) * slew;
            double acc = 0.0;
            for (std::size_t k = 0; k < ratios.size(); ++k) {
                phases_[k] += smoothHz_ * ratios[k] / sr;
                phases_[k] -= std::floor(phases_[k]);
                acc += std::sin(phases_[k] * kTwoPi) * weights[k];
            }
            buf[n] += static_cast<float>(acc * (0.30 + 0.36 * load));
        }
    }

private:
    std::array<double, 6> phases_{0.0, 0.0, 0.0, 0.0, 0.0, 0.0};
    double smoothHz_{30.0};
    bool initialized_{false};
};

class GranularEngineNode final : public DspNode {
public:
    explicit GranularEngineNode(double sr) {
        const std::size_t len =
            std::max<std::size_t>(48000, static_cast<std::size_t>(sr * 2.0));
        table_.resize(len, 0.0f);
        XorShift32 rng{0xC0FFEE42u};
        const double refF0 = 60.0;
        double lp = 0.0;
        for (std::size_t i = 0; i < len; ++i) {
            const double t = static_cast<double>(i) / sr;
            const double cyc = (t * refF0) - std::floor(t * refF0);
            const double pulse =
                std::exp(-cyc * 9.0) * std::sin(kTwoPi * refF0 * t) +
                0.40 * std::exp(-std::fabs(cyc - 0.12) * 26.0) *
                    std::sin(kTwoPi * refF0 * 3.0 * t);
            const double grit =
                static_cast<double>(rng.nextSigned()) *
                std::exp(-cyc * 14.0) * 0.25;
            lp += (pulse + grit - lp) * 0.40;
            table_[i] = static_cast<float>(lp);
        }
    }

    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double sr) override {
        const double fFire = std::max(8.0, cylinderFiringHz(p.rpm, p.cylinders));
        const double rate = std::clamp(
            (fFire / 60.0) * dopplerRatio(p.relRadialVelMps), 0.20, 4.8);
        const double revFrac =
            std::clamp(p.rpm / std::max(1000.0, p.maxRpm), 0.0, 1.0);
        // 22..46 ms grain duration (strictly within the 20–50 ms granular band)
        const double grainMs = std::clamp(46.0 - 20.0 * revFrac, 22.0, 48.0);
        const std::size_t grainLen =
            std::max<std::size_t>(128, static_cast<std::size_t>(grainMs * 0.001 * sr));
        const std::size_t hop = std::max<std::size_t>(64, grainLen / 3);
        const std::size_t tlen = table_.size();
        const double load = std::clamp(p.load, 0.0, 1.0);

        for (std::size_t n = 0; n < frames; ++n) {
            if (samplesUntilSpawn_ == 0) {
                samplesUntilSpawn_ = hop;
                for (Grain& v : voices_) {
                    if (!v.active) {
                        v.active = true;
                        v.readPos = static_cast<double>(rng_.next01()) *
                                    static_cast<double>(tlen) * 0.75;
                        v.rate = rate * (0.988 + 0.024 * rng_.next01());
                        v.age = 0;
                        v.len = grainLen;
                        v.amp = static_cast<float>(0.28 + 0.34 * load);
                        break;
                    }
                }
            } else {
                --samplesUntilSpawn_;
            }

            float gsum = 0.0f;
            for (Grain& v : voices_) {
                if (!v.active) continue;
                const float win = static_cast<float>(
                    0.5 * (1.0 - std::cos(kTwoPi * static_cast<double>(v.age) /
                                          static_cast<double>(v.len))));
                const std::size_t i0 = static_cast<std::size_t>(v.readPos) % tlen;
                const std::size_t i1 = (i0 + 1) % tlen;
                const float frac =
                    static_cast<float>(v.readPos - std::floor(v.readPos));
                const float samp =
                    table_[i0] * (1.0f - frac) + table_[i1] * frac;
                gsum += samp * win * v.amp;
                v.readPos += v.rate;
                if (v.readPos >= static_cast<double>(tlen)) {
                    v.readPos -= static_cast<double>(tlen);
                }
                ++v.age;
                if (v.age >= v.len) v.active = false;
            }
            buf[n] += gsum;
        }
    }

private:
    struct Grain {
        bool active{false};
        double readPos{0.0};
        double rate{1.0};
        std::size_t age{0};
        std::size_t len{1024};
        float amp{0.3f};
    };
    std::vector<float> table_;
    std::array<Grain, 6> voices_{};
    std::size_t samplesUntilSpawn_{0};
    XorShift32 rng_{0x9E3779B9u};
};

class ThrottleSaturationNode final : public DspNode {
public:
    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double /*sr*/) override {
        const double th = std::clamp(p.throttle, 0.0, 1.0);
        const double drive = 1.0 + 4.4 * th;
        const double norm = 1.0 / std::tanh(drive);
        const double gain = 0.72 + 0.44 * th;
        for (std::size_t n = 0; n < frames; ++n) {
            buf[n] = static_cast<float>(
                std::tanh(static_cast<double>(buf[n]) * drive) * norm * gain);
        }
    }
};

class LoadLowPassNode final : public DspNode {
public:
    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double sr) override {
        const double load = std::clamp(p.load, 0.0, 1.0);
        const double targetFc = 280.0 + 4520.0 * std::pow(load, 1.2);
        if (!init_) {
            fcSmooth_ = targetFc;
            init_ = true;
        }
        const double q = 0.82 + 0.68 * load;
        const double k = 1.0 / q;
        const double slew = std::min(1.0, 1.0 / (sr * 0.012));
        for (std::size_t n = 0; n < frames; ++n) {
            fcSmooth_ += (targetFc - fcSmooth_) * slew;
            const double fc = std::clamp(fcSmooth_, 80.0, sr * 0.44);
            const double g = std::tan(kPi * fc / sr);
            const double a1 = 1.0 / (1.0 + g * (g + k));
            const double a2 = g * a1;
            const double a3 = g * a2;
            const double v3 = static_cast<double>(buf[n]) - ic2eq_;
            const double v1 = a1 * ic1eq_ + a2 * v3;
            const double v2 = ic2eq_ + a2 * ic1eq_ + a3 * v3;
            ic1eq_ = 2.0 * v1 - ic1eq_;
            ic2eq_ = 2.0 * v2 - ic2eq_;
            buf[n] = static_cast<float>(v2);
        }
    }

private:
    double ic1eq_{0.0};
    double ic2eq_{0.0};
    double fcSmooth_{420.0};
    bool init_{false};
};

class ExhaustCombDelayNode final : public DspNode {
public:
    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double sr) override {
        const double choke = std::clamp(p.exhaustBackpressure, 0.0, 1.0);
        const std::size_t delaySamps = std::clamp<std::size_t>(
            static_cast<std::size_t>(0.0078 * sr), 32, kMaxDelay - 2);
        const float fb = static_cast<float>(0.08 + 0.78 * choke);
        const float wet = static_cast<float>(0.08 + 0.86 * choke);
        for (std::size_t n = 0; n < frames; ++n) {
            const std::size_t rIdx =
                (wIdx_ + kMaxDelay - delaySamps) % kMaxDelay;
            const float delayed = line_[rIdx];
            const float y = std::clamp(buf[n] + delayed * fb, -2.5f, 2.5f);
            line_[wIdx_] = y;
            wIdx_ = (wIdx_ + 1) % kMaxDelay;
            buf[n] = buf[n] * (1.0f - wet * 0.40f) + delayed * wet;
        }
    }

private:
    static constexpr std::size_t kMaxDelay = 2048;
    std::array<float, kMaxDelay> line_{};
    std::size_t wIdx_{0};
};

class TurboSpoolSineNode final : public DspNode {
public:
    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double sr) override {
        const double targetSpool =
            std::clamp(p.turboSpoolRpm / 120000.0, 0.0, 1.0);
        if (!init_) {
            smoothSpool_ = targetSpool;
            init_ = true;
        }
        const double doppler = dopplerRatio(p.relRadialVelMps);
        const double slew = std::min(1.0, 1.0 / (sr * 0.02));
        for (std::size_t n = 0; n < frames; ++n) {
            smoothSpool_ += (targetSpool - smoothSpool_) * slew;
            if (smoothSpool_ > 0.015) {
                const double hz = (4000.0 + 8000.0 * smoothSpool_) * doppler;
                phase_ += hz / sr;
                phase_ -= std::floor(phase_);
                const double amp = 0.075 * smoothSpool_ * smoothSpool_;
                buf[n] += static_cast<float>(std::sin(phase_ * kTwoPi) * amp);
            }
        }
    }

private:
    double phase_{0.0};
    double smoothSpool_{0.0};
    bool init_{false};
};

class BumpGranularNode final : public DspNode {
public:
    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double sr) override {
        if (p.wheelBumpImpulse > 0.02) {
            env_ = std::min(1.5, env_ + p.wheelBumpImpulse);
        }
        const double decay = std::exp(-1.0 / (0.068 * sr));
        for (std::size_t n = 0; n < frames; ++n) {
            if (env_ > 0.0005) {
                const double thudHz = 48.0 + 44.0 * env_;
                thudPhase_ += thudHz / sr;
                thudPhase_ -= std::floor(thudPhase_);
                rattlePhase_ += (690.0 + 330.0 * rng_.next01()) / sr;
                rattlePhase_ -= std::floor(rattlePhase_);
                const double thud = std::sin(thudPhase_ * kTwoPi) * 0.36;
                const double rattle =
                    (std::sin(rattlePhase_ * kTwoPi) * 0.5 +
                     static_cast<double>(rng_.nextSigned()) * 0.5) *
                    0.18;
                buf[n] += static_cast<float>((thud + rattle) * env_);
                env_ *= decay;
            }
        }
    }

private:
    double env_{0.0};
    double thudPhase_{0.0};
    double rattlePhase_{0.0};
    XorShift32 rng_{0x5150B049u};
};

class CabinInsulationNode final : public DspNode {
public:
    void process(float* buf, std::size_t frames,
                 const PhysicsAudioParams& p, double sr) override {
        const double insul = std::clamp(
            p.cabinInside * (1.0 - 0.72 * std::clamp(p.windowOpen, 0.0, 1.0)),
            0.0, 1.0);
        const double fc =
            std::clamp(12000.0 * (1.0 - insul) + 520.0 * insul, 240.0, sr * 0.45);
        const double alpha = 1.0 - std::exp(-kTwoPi * fc / sr);
        const double mechBoost = 0.45 + 0.85 * insul;
        const double whineHz = std::clamp(p.gearWhineHz, 0.0, 6000.0) *
                               dopplerRatio(p.relRadialVelMps);
        const double whineAmp =
            std::clamp(p.gearWhineGain, 0.0, 1.0) * 0.048 * mechBoost;

        for (std::size_t n = 0; n < frames; ++n) {
            lpState_ += (static_cast<double>(buf[n]) - lpState_) * alpha;
            const double filtered =
                lpState_ * insul + static_cast<double>(buf[n]) * (1.0 - insul);
            double out = filtered * (1.0 - 0.35 * insul);
            if (whineAmp > 0.0005 && whineHz > 25.0) {
                whinePhase_ += whineHz / sr;
                whinePhase_ -= std::floor(whinePhase_);
                out += std::sin(whinePhase_ * kTwoPi) * whineAmp;
            }
            buf[n] = static_cast<float>(std::clamp(out, -1.0, 1.0));
        }
    }

private:
    double lpState_{0.0};
    double whinePhase_{0.0};
};

} // namespace

std::unique_ptr<DspNode> makeAdditiveCylinderNode() {
    return std::make_unique<AdditiveCylinderNode>();
}
std::unique_ptr<DspNode> makeGranularEngineNode(double sampleRate) {
    return std::make_unique<GranularEngineNode>(sampleRate);
}
std::unique_ptr<DspNode> makeThrottleSaturationNode() {
    return std::make_unique<ThrottleSaturationNode>();
}
std::unique_ptr<DspNode> makeLoadLowPassNode() {
    return std::make_unique<LoadLowPassNode>();
}
std::unique_ptr<DspNode> makeExhaustCombDelayNode() {
    return std::make_unique<ExhaustCombDelayNode>();
}
std::unique_ptr<DspNode> makeTurboSpoolSineNode() {
    return std::make_unique<TurboSpoolSineNode>();
}
std::unique_ptr<DspNode> makeBumpGranularNode() {
    return std::make_unique<BumpGranularNode>();
}
std::unique_ptr<DspNode> makeCabinInsulationNode() {
    return std::make_unique<CabinInsulationNode>();
}

DspGraph::DspGraph(double sampleRate)
    : sampleRate_(std::max(8000.0, sampleRate)) {
    nodes_.push_back(makeAdditiveCylinderNode());
    nodes_.push_back(makeGranularEngineNode(sampleRate_));
    nodes_.push_back(makeThrottleSaturationNode());
    nodes_.push_back(makeLoadLowPassNode());
    nodes_.push_back(makeExhaustCombDelayNode());
    nodes_.push_back(makeTurboSpoolSineNode());
    nodes_.push_back(makeBumpGranularNode());
    nodes_.push_back(makeCabinInsulationNode());
}

void DspGraph::addNode(std::unique_ptr<DspNode> node) {
    if (node) nodes_.push_back(std::move(node));
}

void DspGraph::renderMono(float* out, std::size_t frames,
                          const PhysicsAudioParams& params) {
    if (!out || frames == 0) return;
    std::fill(out, out + frames, 0.0f);
    PhysicsAudioParams localParams = params;
    for (std::size_t i = 0; i < nodes_.size(); ++i) {
        nodes_[i]->process(out, frames, localParams, sampleRate_);
    }
}

} // namespace aura::audio
