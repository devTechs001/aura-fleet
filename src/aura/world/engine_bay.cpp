#include "aura/world/engine_bay.hpp"

#include <algorithm>
#include <cmath>

namespace aura::world {

void stepEngineBay(EngineBayState& bay, const BayStress& stress,
                   const BayWearRates& rates, double dt) {
    if (stress.distanceM <= 0.0 || dt <= 0.0) return;
    const double km = stress.distanceM / 1000.0;
    const double revFactor = std::clamp(stress.rpm / 2000.0, 0.3, 1.6);
    bay.condition[static_cast<int>(BayPart::Oil)] -=
        rates.oilPerKm * km * revFactor;
    bay.condition[static_cast<int>(BayPart::Coolant)] -=
        rates.coolantPerKm * km;
    bay.condition[static_cast<int>(BayPart::BrakeFluid)] -=
        rates.brakeFluidPerKm * km;
    // The filter breathes what the body collects: dust multiplies clogging.
    bay.condition[static_cast<int>(BayPart::AirFilter)] -=
        rates.airFilterPerKm * km * (1.0 + 2.0 * stress.dust);
    bay.condition[static_cast<int>(BayPart::Belt)] -=
        rates.beltPerKm * km * revFactor;
    bay.condition[static_cast<int>(BayPart::Battery)] -=
        rates.batteryPerKm * km;
    for (double& c : bay.condition) c = std::clamp(c, 0.0, 1.0);
}

double computeBayDerate(const EngineBayState& bay) {
    double derate = 0.0;
    const double filter =
        bay.condition[static_cast<int>(BayPart::AirFilter)];
    if (filter < 0.5) derate += 0.12 * (0.5 - filter) / 0.5;
    const double belt = bay.condition[static_cast<int>(BayPart::Belt)];
    if (belt < 0.3) derate += 0.05 * (0.3 - belt) / 0.3;
    const double coolant =
        bay.condition[static_cast<int>(BayPart::Coolant)];
    if (coolant < 0.35) derate += 0.08 * (0.35 - coolant) / 0.35;
    const double oil = bay.condition[static_cast<int>(BayPart::Oil)];
    if (oil < 0.25) derate += 0.04 * (0.25 - oil) / 0.25;
    return std::clamp(derate, 0.0, 0.15);
}

bool stepBayRepair(double& progress, int part, double dt) {
    const BayServiceSpec spec = bayServiceSpec(part);
    if (spec.durationS <= 0.0) {
        progress = 1.0;
        return true;
    }
    progress += dt / spec.durationS;
    if (progress >= 1.0) {
        progress = 1.0;
        return true;
    }
    return false;
}

} // namespace aura::world
