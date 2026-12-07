#include "aura/sim/wear_model.hpp"

#include <algorithm>
#include <cmath>

namespace aura::sim {

namespace {
double clamp01(double v) { return std::clamp(v, 0.0, 1.0); }
} // namespace

double tireWearGrip(const WearParams& p, double tireWear) {
    return 1.0 - (1.0 - p.tireGripAtWorn) * clamp01(tireWear);
}

double padTorqueFactor(const WearParams& p, double padWear) {
    return 1.0 - (1.0 - p.padTorqueAtWorn) * clamp01(padWear);
}

double brakeFadeFactor(const WearParams& p, double brakeTempC) {
    if (brakeTempC <= p.fadeStartC) return 1.0;
    if (brakeTempC >= p.fadeEndC) return p.fadeMinFactor;
    const double x = (brakeTempC - p.fadeStartC) / (p.fadeEndC - p.fadeStartC);
    return 1.0 - (1.0 - p.fadeMinFactor) * x;
}

double engineTorqueFactor(const WearParams& p, double engineWear) {
    return 1.0 - (1.0 - p.engineTorqueAtWorn) * clamp01(engineWear);
}

double tireWearStep(const WearParams& p, double slipPowerW, double Fz,
                    double Fz0, double speed, double dt) {
    // Slip work scrubs tread (a skid or burnout visibly eats rubber) ...
    const double slip = p.tireWearPerMJ * std::max(0.0, slipPowerW) * dt / 1.0e6;
    // ... loaded rolling distance abrades it slowly (load-scaled).
    const double loadFactor =
        Fz0 > 0.0 ? std::clamp(Fz / Fz0, 0.2, 2.0) : 1.0;
    const double rolling =
        p.tireWearPerKm * std::fabs(speed) * dt / 1000.0 * loadFactor;
    return slip + rolling;
}

double padWearStep(const WearParams& p, double brakeEnergyJ) {
    return p.padWearPerMJ * std::max(0.0, brakeEnergyJ) / 1.0e6;
}

double engineStress(double rpm, double maxRpm, double throttle) {
    const double f = std::clamp(rpm / std::max(maxRpm, 1.0), 0.0, 1.0);
    const double load = std::clamp(throttle, 0.0, 1.0);
    // Pinned at the governor: sustained thermal abuse.
    const double nearGov = std::clamp((f - 0.85) / 0.15, 0.0, 1.0);
    // Deep lugging: full load low in the rev range raises cylinder pressure
    // per firing (torque peak region is safe; the abuse is throttle + rpm).
    const double lugging = 1.0 - std::clamp(f / 0.45, 0.0, 1.0);
    return std::clamp(load * (0.25 + 0.45 * nearGov + 0.30 * lugging * load),
                      0.0, 1.0);
}

double engineWearStep(const WearParams& p, double rpm, double maxRpm,
                      double throttle, double dt) {
    return p.engineWearPerHour * engineStress(rpm, maxRpm, throttle) * dt /
           3600.0;
}

void stepAxleWear(const WearParams& p, WearAxleState& st, double slipPowerW,
                  double Fz, double Fz0, double brakePowerW, double speed,
                  double dt) {
    st.tireWear = clamp01(
        st.tireWear + tireWearStep(p, slipPowerW, Fz, Fz0, speed, dt));
    st.padWear =
        clamp01(st.padWear + padWearStep(p, std::max(0.0, brakePowerW) * dt));

    // Disc heat: friction power in, convection (free + forced) out. Pads
    // and discs share the friction interface, so the whole braking power is
    // the disc heat source (v1 lumped per axle).
    const double coolW =
        (p.discCoolingWPerK + p.discCoolingPerMsWPerK * std::fabs(speed)) *
        (st.brakeTempC - p.ambientC);
    st.brakeTempC +=
        (std::max(0.0, brakePowerW) - coolW) / p.discThermalMassJPerK * dt;
    if (st.brakeTempC < p.ambientC) st.brakeTempC = p.ambientC;
}

} // namespace aura::sim
