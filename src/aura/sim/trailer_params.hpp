#pragma once
// Semitrailer configuration (Phase 3): coupled to a tractor through a
// fifth-wheel hitch. Geometry is hitch-referenced:
//
//   hitch (kingpin)  CG (d2 behind hitch)      axle (da behind hitch)
//         |--------------|--------------------------|
//         0             d2                          da
//
// Static (quasi-static) vertical loads follow from moments about the hitch:
//   Fz_axle  = m2 * g * d2 / da      (trailer axle)
//   Fz_hitch = m2 * g * (da - d2) / da  (carried by the tractor rear axle)
#include "aura/sim/tire_model.hpp"

namespace aura::sim {

struct TrailerParams {
    double mass{26000.0};    // semitrailer incl. load [kg]
    double Iz{900000.0};     // yaw inertia about its CG [kg*m^2]
    double hitchToAxleM{9.5};  // da [m]
    double hitchToCgM{6.0};    // d2 [m]
    double hcg{1.8};         // trailer CG height (documentation/damage later)
    double brakeTorque{0.0}; // trailer axle brake torque [Nm] (v1: unbraked)
    double rollResist{0.006};
    TireParams tire;         // trailer axle tire set
};

// GDD "3-axle sleeper cab" combo: loaded 26 t semitrailer behind a 4x2
// tractor (kingpin load lands on the tractor drive axle; a real 6x4 tandem
// splits it - documented approximation, see docs/ARCHITECTURE.md).
TrailerParams defaultSemitrailer();

} // namespace aura::sim
