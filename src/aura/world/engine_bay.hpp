#pragma once
// Phase 7 slice 1: the ENGINE BAY — inspectable, serviceable parts with real
// wear. Garage visits run "mechanic sessions": hood open, worst part first,
// each repair costs money and takes time. Wear is driven by driving stress
// (distance, rpm, dust intake) — nothing decays on a timer alone.
#include <string>

namespace aura::world {

enum class BayPart { Oil, Coolant, BrakeFluid, AirFilter, Belt, Battery };

constexpr int kBayPartCount = 6;

inline const char* bayPartName(int part) {
    switch (static_cast<BayPart>(part)) {
    case BayPart::Oil: return "Oil change";
    case BayPart::Coolant: return "Coolant top-up";
    case BayPart::BrakeFluid: return "Brake fluid";
    case BayPart::AirFilter: return "Air filter";
    case BayPart::Belt: return "Drive belt";
    case BayPart::Battery: return "Battery";
    }
    return "?";
}

struct BayServiceSpec {
    double costEur;
    double durationS; // mechanic session time per part
};

inline BayServiceSpec bayServiceSpec(int part) {
    switch (static_cast<BayPart>(part)) {
    case BayPart::Oil: return {45.0, 4.0};
    case BayPart::Coolant: return {25.0, 2.0};
    case BayPart::BrakeFluid: return {30.0, 2.0};
    case BayPart::AirFilter: return {35.0, 3.0};
    case BayPart::Belt: return {60.0, 4.0};
    case BayPart::Battery: return {90.0, 5.0};
    }
    return {0.0, 0.0};
}

struct EngineBayState {
    double condition[kBayPartCount]{1.0, 1.0, 1.0, 1.0, 1.0, 1.0}; // 1 = new

    double minCondition() const {
        double m = 1.0;
        for (double c : condition) m = std::min(m, c);
        return m;
    }
    int worstPart() const {
        int w = -1;
        double worst = 1.0;
        for (int i = 0; i < kBayPartCount; ++i) {
            if (condition[i] < worst) {
                worst = condition[i];
                w = i;
            }
        }
        return w;
    }
    bool needsService(double threshold = 0.85) const {
        for (double c : condition) {
            if (c < threshold) return true;
        }
        return false;
    }
};

struct BayStress {
    double distanceM{0.0}; // driven this step
    double rpm{600.0};
    double dust{0.0};      // body dirt level as dust-intake proxy 0..1
};

// Per-km wear rates (gameplay-tuned: visible wear over ~500 km loops).
struct BayWearRates {
    double oilPerKm{0.0008};
    double coolantPerKm{0.0003};
    double brakeFluidPerKm{0.0002};
    double airFilterPerKm{0.0018}; // extra dust multiplier applied on top
    double beltPerKm{0.0005};
    double batteryPerKm{0.0004};
};

// Advance wear from driving stress.
void stepEngineBay(EngineBayState& bay, const BayStress& stress,
                   const BayWearRates& rates, double dt);

// Power derate from a neglected bay: clogged filter, tired belt, low
// coolant, old oil. Deterministic, bounded (<= 0.15).
double computeBayDerate(const EngineBayState& bay);

// Mechanic-session stepper: repairs `part` over its duration.
// Returns true when the part is done this step.
bool stepBayRepair(double& progress, int part, double dt);

} // namespace aura::world
