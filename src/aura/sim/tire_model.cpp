#include "aura/sim/tire_model.hpp"

#include <algorithm>
#include <cmath>

namespace aura::sim {

double pacejka(double slip, double B, double C, double D, double E) {
    const double bx = B * slip;
    return D * std::sin(C * std::atan(bx - E * (bx - std::atan(bx))));
}

double effectiveLoadFactor(double Fz, double Fz0, double loadSensitivity) {
    // mu drops (roughly linearly) as the tire is overloaded relative to its
    // nominal load; slightly gains when underloaded, capped to stay sane.
    return std::clamp(1.0 - loadSensitivity * (Fz / Fz0 - 1.0), 0.45, 1.30);
}

double slidingLateralFactor(double kappa) {
    const double s = std::clamp((std::fabs(kappa) - 0.6) / 0.35, 0.0, 1.0);
    return 1.0 - 0.85 * s;
}

TireOutput evalTire(const TireParams& p, const TireInput& ti) {
    TireOutput out;
    if (ti.Fz <= 200.0) {
        return out; // unloaded tire produces no meaningful force
    }

    const double muLoad = effectiveLoadFactor(ti.Fz, p.Fz0, p.loadSensitivity);
    const double muEff = ti.muSurface * ti.tempFactor * ti.pressureFactor * muLoad;

    const double Dx = p.muX0 * muEff * ti.Fz;
    const double Dy = p.muY0 * muEff * ti.Fz;

    const double Fx0 = pacejka(ti.kappa, p.Bx, p.Cx, Dx, p.Ex);
    // Lateral force opposes the slip (positive slip angle -> force to -y).
    const double Fy0 = -pacejka(ti.slipAngle, p.By, p.Cy, Dy, p.Ey);

    // Kamm ellipse: combined demands are scaled onto the friction envelope.
    const double denom = std::sqrt((Fx0 * Fx0) / (Dx * Dx + 1e-9) +
                                   (Fy0 * Fy0) / (Dy * Dy + 1e-9));
    const double scale = denom > 1.0 ? 1.0 / denom : 1.0;

    const double slide = slidingLateralFactor(ti.kappa);
    out.Fx = Fx0 * scale;
    out.Fy = Fy0 * scale * slide;
    out.FxMax = Dx;
    out.FyMax = Dy;
    out.combinedScale = scale;
    return out;
}

} // namespace aura::sim
