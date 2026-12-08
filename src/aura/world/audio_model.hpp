#pragma once
// Audio v2 (Phase 7.6): everything the shell's audio mixer needs, computed
// from sim state (deterministic, headless-tested). The shell maps these onto
// audio nodes (crossfaded RPM loops per the industry pattern, or synthesis);
// nothing here touches an audio API.
//
// Layers (Project CARS/Forza pattern — physics parameters drive the mix):
//   engine:   firing frequency (cylinder-count aware) + harmonic bank gains
//             + load timbre depth
//   turbo:    spool gain when the flavour declares a turbo (load × rpm)
//   intake:   throttle-proportional intake roar
//   clatter:  rpm-proportional mechanical clatter
//   gearWhine: transmission mesh frequency + gain (whine under load)
//   skid:     tire slip energy -> skid-loop gain
//   wind:     speed + open windows -> cabin wind noise gain
//   wiper:    level -> motor sweep rate (cadence for the shell)
//   road:     surface class + speed -> rolling noise gain + roughness
//             (sett rumble, gravel crunch, asphalt hiss; rain adds hiss)
// Event one-shots (bridge queue): gear shifts, air-brake release, tree
// impact, rail graze, water entry, tire blowout.
#include <algorithm>
#include <cmath>

#include "aura/sim/vehicle_params.hpp"
#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/cockpit.hpp"
#include "aura/world/surfaces.hpp"

namespace aura::world {

struct EngineAudio {
    double firingHz{30.0}; // idle 600 rpm 6-cyl -> 30 Hz (rpm/60 * cyl/2)
    double load{0.0};      // 0..1 engine load (timbre/depth)
    // Harmonic bank: gain of the k-th multiple of the firing frequency
    // (k = 0 fundamental .. 4). The shell synthesizes or matches samples.
    double harmonics[5]{1.0, 0.40, 0.25, 0.15, 0.10};
    // Idle resonance: firing fundamental meeting the ~35 Hz body band at
    // 600-700 rpm (docs/research/engine_firing_frequency.md §2).
    double idleResonanceGain{0.0};
    // Compression-release (Jake)/exhaust-brake rapping: vents at the firing
    // rate (one event per cylinder per two revs); effective 1200-2100 rpm.
    double jakeRapGain{0.0};
};

// Measured bus resonance bands [Hz] — the fixed structural/cavity response
// the order lines excite (research ledger §2): idle/order 35; 3rd order
// 45/55; 4th/4.5th 80; 6th order 118/130.
inline constexpr double kEngineResonanceBands[6] = {35.0, 45.0, 55.0,
                                                    80.0, 118.0, 130.0};
// Gearbox mesh teeth proxy per gear (GMF = teeth * inputRpm / 60): the whine
// pitch is distinct per gear ratio and exact in rpm (research ledger §4).
inline constexpr int kMeshTeethPerGear[9] = {19, 22, 25, 29, 33, 38, 43, 48, 52};

struct RoadNoise {
    double gain{0.0};      // 0..1 rolling-noise layer volume
    double roughness{0.0}; // 0 smooth .. 1 (rumble/crunch character)
};

struct AudioMix {
    EngineAudio engine;
    double turboGain{0.0};  // 0..1 turbo whine (0 when flavour has none)
    double intakeGain{0.0}; // 0..1 intake roar
    double clatterGain{0.0};
    double gearWhineHz{0.0};
    double gearWhineGain{0.0};
    // Unloaded-gear rattle while the clutch is open (through and after a
    // shift, or in neutral): 200-2000 Hz backlash family, 0..1.
    double shiftRattle{0.0};
    RoadNoise road;
    double skidGain{0.0};   // 0..1 tire slip skid loops
    double brakeGain{0.0};  // 0..1 brake squeal under hard deceleration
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
    const double revFrac = std::clamp(rpm / p.drivetrain.maxRpm, 0.0, 1.0);
    // Cylinder-aware firing frequency (4-stroke: cyl/2 firing events/rev).
    m.engine.firingHz =
        rpm / 60.0 * std::max(p.audio.cylinders, 1) * 0.5;
    // Load: wheel torque vs the engine's peak torque (dash-grade estimate).
    double peakTq = 1.0;
    for (const auto& [rpmPt, tqPt] : p.drivetrain.torqueCurve) {
        peakTq = std::max(peakTq, tqPt);
    }
    // Recover crankshaft load from delivered AXLE torque. Dividing only by
    // final drive makes every low-gear launch sound like full load, and abs()
    // incorrectly voices engine braking as combustion. Neutral/clutch-open
    // shifts have no torque path.
    const int gear = st.drivetrain.gear;
    const bool forward = gear >= 1 &&
        static_cast<std::size_t>(gear) <= p.drivetrain.gearRatios.size();
    const double ratio = forward ? p.drivetrain.gearRatios[static_cast<std::size_t>(gear - 1)]
                                : (gear < 0 ? p.drivetrain.reverseRatio : 1.0);
    const double driveTorque = gear < 0 ? -st.drivetrain.wheelTorque : st.drivetrain.wheelTorque;
    m.engine.load = (gear == 0 || st.drivetrain.shifting) ? 0.0 :
        std::clamp(driveTorque / std::max(1.0, peakTq * std::fabs(ratio) *
                         p.drivetrain.finalDrive * p.drivetrain.efficiency), 0.0, 1.0);
    // Harmonic bank: deeper under load (combustion pressure excites the
    // exhaust resonances), scaled by the exhaust timbre flavour.
    const double depth = 0.55 + 0.45 * m.engine.load;
    const double note = std::clamp(p.audio.exhaustNote, 0.5, 1.5);
    for (int k = 0; k < 5; ++k) {
        m.engine.harmonics[k] =
            std::clamp(1.0 / std::pow(static_cast<double>(k + 1), 1.3) *
                           depth * note,
                       0.0, 2.0);
    }
    // Turbo: spool follows load and revs (no dedicated model — the layer is
    // present only when the flavour declares a turbo).
    m.turboGain = p.audio.turbo
                      ? std::clamp(m.engine.load * std::min(revFrac * 1.3, 1.0),
                                   0.0, 1.0)
                      : 0.0;
    // Intake roar: throttle-proportional (load proxy) with revs.
    m.intakeGain = std::clamp(m.engine.load * 0.5 * (0.4 + 0.6 * revFrac),
                              0.0, 1.0);
    // Mechanical clatter: rpm-proportional, present even at idle.
    m.clatterGain = std::clamp(0.10 + 0.20 * revFrac, 0.0, 1.0);
    // Gear whine: mesh frequency of the driven gear pair (per-gear teeth
    // proxy: GMF = teeth * rpm / 60, distinct pitch per gear).
    const int meshGi = std::clamp(std::abs(gear), 1, 9) - 1;
    m.gearWhineHz = std::fabs(st.omega[1]) * ratio * p.drivetrain.finalDrive *
                    kMeshTeethPerGear[meshGi] /
                    (2.0 * 3.14159265358979323846);
    m.gearWhineGain =
        std::clamp(0.15 + 0.45 * m.engine.load, 0.0, 1.0) *
        (gear != 0 && !st.drivetrain.shifting && std::fabs(st.u) > 0.5 ? 1.0 : 0.0); // no mesh whine with the clutch open
    // Idle resonance: firing fundamental meets the ~35 Hz body band at
    // 600-700 rpm idle (research ledger §2/§5).
    m.engine.idleResonanceGain =
        std::clamp((820.0 - rpm) / 260.0, 0.0, 1.0) * (1.0 - m.engine.load);
    // Compression-release (Jake)/exhaust-brake rapping at the firing rate.
    const double overrunBase =
        std::clamp((rpm - 750.0) / 900.0, 0.0, 1.0) *
        (1.0 - m.engine.load) * std::clamp(std::fabs(st.u) / 6.0, 0.0, 1.0);
    m.engine.jakeRapGain =
        overrunBase * std::clamp((rpm - 1000.0) / 700.0, 0.0, 1.0) *
        (1.0 - std::clamp((rpm - 2150.0) / 250.0, 0.0, 1.0)) * 1.15;
    // Unloaded-gear rattle while the clutch is open - through the shift AND
    // after it, until torque re-engages (research ledger §4).
    m.shiftRattle = std::clamp((rpm - 350.0) / 700.0, 0.0, 1.0) *
                    ((st.drivetrain.shifting || gear == 0) ? 1.0 : 0.0) * 0.55;
    // Skid: combined slip beyond the grip envelope (per axle, worst wins).
    const double slip = std::max(std::fabs(st.lastKappa[0]),
                                 std::fabs(st.lastKappa[1]));
    const double slipA = std::max(std::fabs(st.lastAlpha[0]),
                                  std::fabs(st.lastAlpha[1]));
    m.skidGain = std::clamp((slip - 0.22) / 0.55 + (slipA - 0.25) / 0.6,
                            0.0, 1.0);
    // Brake squeal (9.3): hard deceleration while rolling — the pad/ring
    // resonance layer. Decel-driven (physics), gated by speed so standing
    // on the pedal at a stop stays quiet.
    const double decel = std::max(0.0, -st.ax * (st.u < 0.0 ? -1.0 : 1.0));
    m.brakeGain =
        std::clamp((decel - 1.2) / 5.0, 0.0, 1.0) *
        std::clamp((std::fabs(st.u) - 2.0) / 6.0, 0.0, 1.0);
    // Wind: dynamic pressure proxy * open-window area.
    const double open = std::clamp((c.windowLeft + c.windowRight) * 0.5, 0.0, 1.0);
    m.windGain = std::clamp(open * std::min(std::fabs(st.u) / 28.0, 1.0), 0.0, 1.0);
    // Wiper cadence per level (sweeps per second).
    constexpr double kWiperHz[4] = {0.0, 0.42, 0.95, 1.55};
    m.wiperHz = kWiperHz[std::clamp(c.wiper, 0, 3)];
    return m;
}

// Road noise layer: surface class + speed + surface moisture (pure; bridge feeds
// the surface under the player).
inline RoadNoise computeRoadNoise(SurfaceType surface, double speed,
                                  double rain01) {
    RoadNoise n;
    const double v = std::clamp(speed, 0.0, 30.0);
    n.roughness = surfaceRoughness(surface); // single source of truth
    n.gain = std::clamp(v / 22.0, 0.0, 1.0) * (0.35 + 0.45 * n.roughness);
    // Surface moisture adds hiss on smooth surfaces (water film + spray).
    if (surface == SurfaceType::Asphalt || surface == SurfaceType::Sett) {
        n.gain = std::clamp(n.gain + 0.15 * std::clamp(rain01, 0.0, 1.0) *
                                      std::clamp(v / 22.0, 0.0, 1.0),
                            0.0, 1.0);
    }
    return n;
}

} // namespace aura::world
