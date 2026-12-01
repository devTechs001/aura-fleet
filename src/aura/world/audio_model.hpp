#pragma once
// Audio v1: everything the shell's audio mixer needs, computed from sim
// state (deterministic, headless-tested). The shell maps these onto audio
// nodes; nothing here touches an audio API.
//   engine: diesel firing frequency (6-cylinder 4-stroke: rpm/60 * 3) and a
//           load timbre factor - the shell picks the sample/synthesis layer
//   skid:   tire slip energy -> skid-loop gain
//   wind:   speed + open windows -> cabin wind noise gain
//   wiper:  level -> motor sweep rate (cadence for the shell)
#include <algorithm>
#include <cmath>

#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/cockpit.hpp"

namespace aura::world {

struct EngineAudio {
    double firingHz{30.0};  // idle 600 rpm -> 30 Hz (6-cyl 4-stroke)
    double load{0.0};       // 0..1 engine load (timbre/depth)
};

struct AudioMix {
    EngineAudio engine;
    double skidGain{0.0};   // 0..1 tire slip skid loops
    double windGain{0.0};   // 0..1 cabin wind noise
    double wiperHz{0.0};    // wiper motor sweep rate (0 = off)
    double indicatorOff{};  // reserved (indicators are a later slice)
};

inline AudioMix computeAudioMix(const sim::VehicleState& st,
                                const CockpitState& c,
                                const sim::VehicleParams& p) {
    AudioMix m;
    // Governor clamp: wheelspin over-revs the drivetrain-linked rpm; the
    // engine audibly never exceeds its governed band.
    const double rpm =
        std::clamp(st.drivetrain.rpm, 0.0, p.drivetrain.maxRpm);
    m.engine.firingHz = rpm / 60.0 * 3.0;
    // Load: wheel torque vs the engine's peak torque (dash-grade estimate).
    double peakTq = 1.0;
    for (const auto& [rpmPt, tqPt] : p.drivetrain.torqueCurve) {
        peakTq = std::max(peakTq, tqPt);
    }
    m.engine.load = std::clamp(std::fabs(st.drivetrain.wheelTorque) /
                                   (peakTq * p.drivetrain.finalDrive + 1.0),
                               0.0, 1.0);
    // Skid: combined slip beyond the grip envelope (per axle, worst wins).
    const double slip = std::max(std::fabs(st.lastKappa[0]),
                                 std::fabs(st.lastKappa[1]));
    const double slipA = std::max(std::fabs(st.lastAlpha[0]),
                                  std::fabs(st.lastAlpha[1]));
    m.skidGain = std::clamp((slip - 0.22) / 0.55 + (slipA - 0.25) / 0.6,
                            0.0, 1.0);
    // Wind: dynamic pressure proxy * open-window area.
    const double open = std::clamp((c.windowLeft + c.windowRight) * 0.5, 0.0, 1.0);
    m.windGain = std::clamp(open * std::min(st.u / 28.0, 1.0), 0.0, 1.0);
    // Wiper cadence per level (sweeps per second).
    constexpr double kWiperHz[4] = {0.0, 0.42, 0.95, 1.55};
    m.wiperHz = kWiperHz[std::clamp(c.wiper, 0, 3)];
    return m;
}

} // namespace aura::world
