#pragma once
// Passenger flow: researched bus-stop dwell mechanics (physical bounds only).
// Mirrors tools/passenger_flow.js — see that file for the sources.
//
// Dwell research (bus stop service time, seconds):
//   Dueker/TriMet (Portland AVL/APC):
//     DT = 5.136 + 3.481*B - 0.04*B^2 + 1.701*A - 0.031*A^2
//   Levinson (1983): DT = 5.0 + 2.75*(B+A)
//   Observed dwells: mean ~12.5 s, min 2.0 s, max 300 s; door cycle ~5.14 s.
// ASSUMPTION (unsourced): intercity luggage adds ~2.0 s per bag-carrying
// boarding passenger.

namespace aura::sim {

struct PassengerFlow {
    int boarding{0};
    int alighting{0};
    double luggageRatio{0.0}; // 0..1 share of boardings carrying bags

    static constexpr double kDoorOpenS = 2.5;
    static constexpr double kDoorCloseS = 2.64;
    static constexpr double kDoorCycleS = kDoorOpenS + kDoorCloseS;
    static constexpr double kDwellMinS = 2.0;
    static constexpr double kDwellMaxS = 300.0;
    static constexpr double kWalkMeanMps = 1.2; // MUTCD design speed

    static double clamp(double v, double lo, double hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    double dwellDueker() const {
        const double b = clamp(static_cast<double>(boarding), 0.0, 60.0);
        const double a = clamp(static_cast<double>(alighting), 0.0, 60.0);
        return clamp(5.136 + 3.481 * b - 0.04 * b * b + 1.701 * a - 0.031 * a * a,
                     kDwellMinS, kDwellMaxS);
    }

    double dwellLevinson() const {
        const double b = clamp(static_cast<double>(boarding), 0.0, 60.0);
        const double a = clamp(static_cast<double>(alighting), 0.0, 60.0);
        return clamp(5.0 + 2.75 * (b + a), kDwellMinS, kDwellMaxS);
    }

    // Total stop dwell: doors open + service + doors close. Service carries the
    // researched equation minus the door constant, plus the luggage assumption.
    double dwellTotal() const {
        const double bag = boarding * clamp(luggageRatio, 0.0, 1.0) * 2.0;
        const double service = dwellDueker() - kDoorCycleS + bag;
        return clamp(kDoorOpenS + (service > 0.0 ? service : 0.0) + kDoorCloseS,
                     kDwellMinS, kDwellMaxS);
    }
};

} // namespace aura::sim
