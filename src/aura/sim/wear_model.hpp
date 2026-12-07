#pragma once
// Wear & fade mechanics (Phase 8): progressive, energy-based degradation of
// the friction components the GDD calls out - tire tread, brake pads/discs
// and the engine. Everything here is pure and deterministic; the planar
// integrator (vehicle_sim) and the 6-DOF chassis (chassis_6dof) share it.
//
// Physics, not scripts:
//   * Tire tread wear (Archard-style): slip work scrubs tread aggressively,
//     loaded rolling distance abrades it slowly. Worn tread loses grip.
//   * Brake pad wear: proportional to friction work. Worn pads bite less.
//   * Brake disc temperature: friction power in, free + speed-proportional
//     forced convection out. Above the fade window the pads lose bite -
//     the classic long-descent / repeated-stop fade, and the reason real
//     heavy vehicles have retarders and engine brakes.
//   * Engine wear: stress-weighted operating time (governor-pinned thermal
//     abuse and deep-lugging cylinder pressure), degrading peak torque.
//
// Rates are data (WearParams, loadable from vehicle JSON) so the career
// economy can scale them; the shapes are physical.
#include <array>

namespace aura::sim {

struct WearParams {
    // --- tire tread (per axle) -------------------------------------------
    double tireWearPerMJ{0.02};    // wear fraction per MJ of slip work
    double tireWearPerKm{1.0e-5};  // wear fraction per km at nominal load
    double tireGripAtWorn{0.82};   // grip multiplier at wear = 1

    // --- brake pads (per axle) -------------------------------------------
    double padWearPerMJ{8.0e-4};   // wear fraction per MJ of friction work
    double padTorqueAtWorn{0.75};  // torque multiplier at wear = 1

    // --- brake discs (per axle, two discs) + fade -------------------------
    double discThermalMassJPerK{14000.0};
    double discCoolingWPerK{45.0};      // free convection
    double discCoolingPerMsWPerK{9.0};  // forced convection per m/s
    double ambientC{25.0};
    double fadeStartC{320.0};           // full bite up to here
    double fadeEndC{620.0};             // fadeMinFactor from here up
    double fadeMinFactor{0.55};         // retained torque at fadeEndC+

    // --- engine (game-scaled overhaul hours; see docs) -------------------
    double engineWearPerHour{0.005};    // wear fraction per hour at stress 1
    double engineTorqueAtWorn{0.70};    // torque multiplier at wear = 1
};

// Per-axle wear accumulators + brake disc temperature. Planar sims use
// entries 0 (front) / 1 (rear); multi-axle chassis use 0..axleCount-1.
struct WearAxleState {
    double tireWear{0.0};  // 0 fresh .. 1 worn out
    double padWear{0.0};   // 0 fresh .. 1 worn out
    double brakeTempC{25.0};
};

struct WearState {
    std::array<WearAxleState, 4> axles{};
    double engineWear{0.0}; // 0 healthy .. 1 worn out
};

// --- pure view functions (state -> current capability) --------------------
// Grip multiplier from tread wear (linear to tireGripAtWorn at wear = 1).
double tireWearGrip(const WearParams& p, double tireWear);
// Brake torque multiplier from pad wear (linear to padTorqueAtWorn).
double padTorqueFactor(const WearParams& p, double padWear);
// Brake torque multiplier from disc temperature (1 below fadeStartC,
// linear down to fadeMinFactor at fadeEndC, flat beyond).
double brakeFadeFactor(const WearParams& p, double brakeTempC);
// Engine torque multiplier from engine wear (linear to engineTorqueAtWorn).
double engineTorqueFactor(const WearParams& p, double engineWear);

// --- pure wear increments / rates ----------------------------------------
// Tread wear fraction for one step: slip work + loaded rolling distance.
double tireWearStep(const WearParams& p, double slipPowerW, double Fz,
                    double Fz0, double speed, double dt);
// Pad wear fraction from brake friction work [J].
double padWearStep(const WearParams& p, double brakeEnergyJ);
// Operating stress in [0, 1]: throttle-weighted thermal abuse near the
// governor plus deep-lugging cylinder pressure at low rpm.
double engineStress(double rpm, double maxRpm, double throttle);
// Engine wear fraction for one step (game-scaled rate).
double engineWearStep(const WearParams& p, double rpm, double maxRpm,
                      double throttle, double dt);

// --- per-axle step -------------------------------------------------------
// One fixed step for one axle: tread + pad wear and disc temperature.
// slipPowerW / brakePowerW are axle sums [W]; speed cools the discs.
void stepAxleWear(const WearParams& p, WearAxleState& st, double slipPowerW,
                  double Fz, double Fz0, double brakePowerW, double speed,
                  double dt);

} // namespace aura::sim
