#include "aura/sim/trailer_params.hpp"

namespace aura::sim {

TrailerParams defaultSemitrailer() {
    TrailerParams t;
    t.mass = 26000.0;
    t.Iz = 900000.0;
    t.hitchToAxleM = 9.5;
    t.hitchToCgM = 6.0;
    t.hcg = 1.8;
    t.brakeTorque = 0.0; // v1: free-rolling trailer axle
    t.rollResist = 0.006;
    // Trailer axle: tri-axle group lumped into one axle element, nominal load
    // ~17 t (m2*g*d2/da).
    t.tire = TireParams{};
    t.tire.Fz0 = 166000.0;
    t.tire.muY0 = 0.80; // trailer tires carry less lateral grip than steers
    return t;
}

} // namespace aura::sim
