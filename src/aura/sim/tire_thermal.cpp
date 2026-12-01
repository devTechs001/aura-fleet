#include "aura/sim/tire_thermal.hpp"

#include <algorithm>
#include <cmath>

namespace aura::sim {

double idealPressureKPa(const ThermalParams& p, double tempC) {
    return p.basePressureKPa * (tempC + 273.15) / (p.baseTempC + 273.15);
}

ThermalOutput stepThermal(const ThermalParams& p, TireThermalState& st,
                          double slipPowerW, double dt) {
    ThermalOutput out;

    if (!st.blown) {
        const double pIdeal = idealPressureKPa(p, st.tempC);
        // Under-inflation flexes the carcass and generates extra heat.
        const double inflationHeat =
            6000.0 * std::fabs(st.pressureKPa / std::max(pIdeal, 1.0) - 1.0);
        const double prevT = st.tempC;
        const double netW = (slipPowerW + inflationHeat) * p.heatEfficiency -
                            p.coolingWPerK * (st.tempC - p.ambientC);
        st.tempC += netW / p.thermalMassJPerK * dt;
        // Gas law, applied as a ratio so a manually set (e.g. player-chosen)
        // under- or over-inflation persists instead of snapping to ideal.
        st.pressureKPa = st.pressureKPa * ((st.tempC + 273.15) / (prevT + 273.15));

        if (st.pressureKPa > p.blowoutPressureKPa || st.tempC > p.blowoutTempC) {
            st.blown = true;
            st.pressureKPa *= 0.55; // rapid deflation, pinned here (leak model)
            out.justBlew = true;
        }
    } else {
        // Blown tire no longer receives traction heating; it just cools.
        const double netW = -p.coolingWPerK * (st.tempC - p.ambientC);
        st.tempC += netW / p.thermalMassJPerK * dt;
    }

    // Grip vs. temperature: flat near optimal; cold tires lose a little grip,
    // overheated tires fade hard (asymmetric falloff).
    {
        const double w = p.windowC;
        const double dev = st.tempC - p.optimalC;
        if (std::fabs(dev) <= 0.35 * w) {
            out.tempFactor = 1.0;
        } else if (dev < 0.0) {
            out.tempFactor = std::max(0.90, 1.0 - 0.10 * (-dev - 0.35 * w) / (0.65 * w));
        } else {
            out.tempFactor = std::max(0.55, 1.0 - 0.45 * (dev - 0.35 * w) / (0.65 * w));
        }
    }

    // Grip vs. inflation: penalized by deviation from the ideal pressure.
    if (st.blown) {
        out.pressureFactor = 1.0; // blow-out penalty is applied via muMinAfterBlow
    } else {
        const double pIdeal = idealPressureKPa(p, st.tempC);
        out.pressureFactor = std::clamp(
            1.0 - 0.4 * std::fabs(st.pressureKPa / std::max(pIdeal, 1.0) - 1.0), 0.6, 1.0);
    }
    return out;
}

} // namespace aura::sim
