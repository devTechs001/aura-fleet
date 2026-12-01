#pragma once
// Tire model: simplified Pacejka "Magic Formula" pure-slip curves combined by
// a Kamm friction ellipse. This is the industry-standard approach for real-
// time sims when full MF-Tyre/MF-Swift data is not available.
//
//     F = D * sin( C * atan( B*x - E*(B*x - atan(B*x)) ) )
//
//   B - stiffness factor (slope at zero slip)
//   C - shape factor (peak vs. tail)
//   D - peak force (mu * Fz after all grip modifiers)
//   E - curvature factor (sharpness around the peak)
//
// Load sensitivity (grip per unit load drops as the tire is overloaded) is a
// first-class effect here: it is what makes weight transfer matter for heavy
// vehicles. Temperature and pressure modifiers come from the thermal module
// (tire_thermal.hpp) and feed the pressure/thermal hazard simulation.
namespace aura::sim {

struct TireParams {
    // Longitudinal (slip ratio kappa) and lateral (slip angle alpha) sets.
    double Bx{12.0}, Cx{1.65}, Ex{-0.6}, muX0{1.00};
    double By{16.0}, Cy{1.35}, Ey{-0.6}, muY0{0.85};
    // Nominal vertical load per *tired axle element this parameter set is
    // tuned for* [N] and grip loss per 100% overload (load sensitivity).
    double Fz0{70000.0};
    double loadSensitivity{0.30};
};

struct TireInput {
    double Fz{0};            // vertical load [N]
    double kappa{0};         // longitudinal slip ratio [-]
    double slipAngle{0};     // slip angle [rad]
    double muSurface{0.85};  // surface friction multiplier
    double tempFactor{1.0};  // grip factor from tire temperature
    double pressureFactor{1.0}; // grip factor from inflation pressure
};

struct TireOutput {
    double Fx{0}, Fy{0};     // longitudinal / lateral force [N]
    double FxMax{0}, FyMax{0}; // current friction ellipse axes [N]
    double combinedScale{1.0}; // Kamm-ellipse scale applied (<= 1)
};

// Pure Pacejka curve, odd-symmetric in slip.
double pacejka(double slip, double B, double C, double D, double E);

// Sliding correction: a wheel at |kappa| beyond ~0.6 is sliding (kinetic
// friction), so its lateral force decays toward ~15% - the friction force
// aligns with the velocity vector instead of the tire plane. Without this,
// Kamm-ellipse combined slip overestimates the lateral grip of a LOCKED
// wheel and jackknife/articulation dynamics never emerge. Unaffected regimes
// (ABS/TC-regulated slip ~0.1, normal rolling) are untouched.
double slidingLateralFactor(double kappa);

double effectiveLoadFactor(double Fz, double Fz0, double loadSensitivity);

TireOutput evalTire(const TireParams& params, const TireInput& in);

} // namespace aura::sim
