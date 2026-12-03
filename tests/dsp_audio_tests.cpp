#include "aura/audio/dsp_graph.hpp"
#include "aura/core/test.hpp"
#include <algorithm>
#include <array>
#include <cmath>

using namespace aura::audio;

AURA_TEST(dsp_firing_frequency_and_doppler) {
    EXPECT_NEAR(cylinderFiringHz(1200, 6), 60.0, 1e-9);
    EXPECT_NEAR(cylinderFiringHz(1800, 8), 120.0, 1e-9);
    EXPECT_NEAR(cylinderFiringHz(-1, 6), 0.0, 1e-9);
    EXPECT_NEAR(dopplerRatio(0), 1.0, 1e-9);
    EXPECT_TRUE(dopplerRatio(30) > 1.0);
    EXPECT_TRUE(dopplerRatio(-30) < 1.0);
}

AURA_TEST(dsp_graph_deterministic_finite_and_audible) {
    DspGraph a, b;
    EXPECT_TRUE(a.nodeCount() == 8);
    EXPECT_NEAR(a.sampleRate(), 48000.0, 1e-9);
    PhysicsAudioParams p;
    p.rpm = 1500; p.load = 0.7; p.throttle = 0.6;
    p.turboSpoolRpm = 80000; p.wheelBumpImpulse = 0.5;
    std::array<float, 4096> x{}, y{};
    a.renderMono(x.data(), x.size(), p);
    b.renderMono(y.data(), y.size(), p);
    double energy = 0;
    for (std::size_t i = 0; i < x.size(); ++i) {
        EXPECT_TRUE(std::isfinite(x[i]));
        EXPECT_TRUE(std::abs(x[i]) <= 1.0f);
        EXPECT_NEAR(x[i], y[i], 1e-7);
        energy += x[i] * x[i];
    }
    EXPECT_TRUE(energy > 1.0);
}

AURA_TEST(dsp_nodes_respond_to_physics) {
    PhysicsAudioParams p;
    std::array<float, 4096> dry{}, wet{};
    auto bump = makeBumpGranularNode();
    p.wheelBumpImpulse = 0.8;
    bump->process(wet.data(), wet.size(), p, 48000);
    double energy = 0;
    for (float v : wet) energy += v * v;
    EXPECT_TRUE(energy > 1.0);
    auto turbo = makeTurboSpoolSineNode();
    p.turboSpoolRpm = 120000;
    turbo->process(dry.data(), dry.size(), p, 48000);
    energy = 0;
    for (float v : dry) energy += v * v;
    EXPECT_TRUE(energy > 1.0);
}
