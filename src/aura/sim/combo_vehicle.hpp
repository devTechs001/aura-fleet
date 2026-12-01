#pragma once
// Articulated combination (Phase 3): tractor (the full planar VehicleState
// model) + semitrailer coupled through a fifth-wheel hitch.
//
// Lateral dynamics (per 1 kHz step):
//   * tractor tire forces from the existing AuraSim path (ABS/TC/thermal
//     included; blow-out side asymmetry simplified to whole-axle mu collapse)
//   * trailer axle slip from hitch kinematics: alpha_t = atan2(w_h - r_t*da, |u_t|)
//   * hitch lateral force Fhy solved EVERY step from the hitch-velocity
//     constraint (1-DOF Lagrange multiplier):
//       Fhy = (K1 - cos(b)*Fyt*C3) / (C1 + cos(b)^2 * C2)
//     with K1 the free (no-hitch-force) tractor-side hitch acceleration and
//     C1/C2/C3 the effective-mass compliance terms (see combo_vehicle.cpp).
//     The constraint is what makes the trailer physically push/pull the
//     tractor instead of following a scripted path - jackknife, off-tracking
//     and reversing instability all EMERGE from it.
//
// Documented v1 approximations (see docs/ARCHITECTURE.md "Articulation"):
//   * longitudinal hitch force neglected (lateral/yaw coupling is exact)
//   * trailer longitudinal dynamics not integrated (free-rolling axle)
//   * quasi-static loads (kingpin load static on tractor rear axle)
#include <cstdio>

#include "aura/sim/trailer_params.hpp"
#include "aura/sim/vehicle_sim.hpp"

namespace aura::sim {

struct CombinationParams {
    VehicleParams tractor;
    TrailerParams trailer;
    double hitchCh{0.0}; // tractor CG -> kingpin distance [m]; 0 = rear axle line
};

struct CombinationInputs {
    VehicleInputs tractor{};      // throttle/brake/steer/retarder/ABS/TC
    double trailerBrake{0.0};     // reserved (v1 trailer axle unbraked)
};

struct CombinationState {
    VehicleState tractor{};

    double beta{0.0};        // articulation angle [rad]: beta = psi_t - psi_tractor
    double betaRate{0.0};    // articulation rate [rad/s]
    double hitchFy{0.0};     // last hitch lateral force [N] (on trailer, tractor +y)

    // Trailer world pose (front = hitch end, yaw = trailer heading)
    double trailerX{0}, trailerY{0}, trailerYaw{0};
    double trailerAxleX{0}, trailerAxleY{0};

    double lastAlphaT{0};    // trailer axle slip angle [rad]
    double lastFyt{0};       // trailer axle lateral force [N]
    double lastFzT{0};       // trailer axle vertical load [N]

    int jackknifeEvents{0};  // transitions past the jackknife angle
    bool beyondPrev{false};  // edge-detection latch for jackknifeEvents
};

CombinationState makeCombinationState(const CombinationParams& p);

// One fixed 1 kHz step. Deterministic like stepVehicle.
void stepCombination(const CombinationParams& p, CombinationState& s,
                     const CombinationInputs& in, double dt);

// Geometric steady-state articulation for kinematic cornering (used by tests):
//   tan(beta_ss) = r * (b - ch - da) / u
double steadyStateArticulation(double u, double r, double b, double ch, double da);

struct ComboTelemetryRow {
    double t, x, y, yawDeg, u, steerDeg;
    int gear;
    double betaDeg, betaRate, hitchFy, alphaTdeg, Fyt, FzT;
    double trailerX, trailerY, trailerYawDeg;
};

class ComboCsvWriter {
public:
    explicit ComboCsvWriter(const char* path);
    ~ComboCsvWriter();
    ComboCsvWriter(const ComboCsvWriter&) = delete;
    ComboCsvWriter& operator=(const ComboCsvWriter&) = delete;
    bool ok() const { return f_ != nullptr; }
    void write(const ComboTelemetryRow& row);

private:
    std::FILE* f_{nullptr};
};

void captureComboTelemetry(const CombinationState& s, ComboTelemetryRow& row);

} // namespace aura::sim
