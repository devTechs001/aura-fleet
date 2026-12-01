#include "aura/sim/combo_vehicle.hpp"

#include <algorithm>
#include <cmath>

#include "aura/core/log.hpp"
#include "aura/core/math.hpp"

namespace aura::sim {

namespace {
constexpr double kG = 9.81;
constexpr double kAirRho = 1.2;
constexpr double kMinLoad = 200.0;
// Articulation beyond this angle counts as a jackknife event (state marker;
// the physics itself does not clamp).
constexpr double kJackknifeRad = 0.785; // 45 deg
} // namespace

CombinationState makeCombinationState(const CombinationParams& p) {
    CombinationState s;
    s.tractor = makeVehicleState(p.tractor);
    const double yaw = s.tractor.yaw;
    s.trailerYaw = yaw;
    s.trailerX = s.tractor.x;
    s.trailerY = s.tractor.y;
    const double ch = p.hitchCh > 0.0 ? p.hitchCh : p.tractor.b;
    const double cy = std::cos(yaw), sy = std::sin(yaw);
    // Hitch behind the tractor CG; trailer axle further behind the hitch.
    const double hx = s.tractor.x - ch * cy;
    const double hy = s.tractor.y - ch * sy;
    const double da = p.trailer.hitchToAxleM;
    s.trailerAxleX = hx - da * cy;
    s.trailerAxleY = hy - da * sy;
    return s;
}

double steadyStateArticulation(double u, double r, double b, double ch, double da) {
    return std::atan(r * (b - ch - da) / std::max(std::fabs(u), 0.5)) *
           (u >= 0.0 ? 1.0 : -1.0);
}

void stepCombination(const CombinationParams& p, CombinationState& s,
                     const CombinationInputs& in, double dt) {
    const VehicleParams& tp = p.tractor;   // tractor
    const TrailerParams& xp = p.trailer;   // trailer ("x" = combination tail)
    const double ch = p.hitchCh > 0.0 ? p.hitchCh : tp.b;
    const double da = xp.hitchToAxleM;
    const double d2 = xp.hitchToCgM;
    const double R = tp.wheelRadius;
    const double L = tp.a + tp.b;
    VehicleState& st = s.tractor;

    const double cosB = std::cos(s.beta);
    const double sinB = std::sin(s.beta);

    // --- 1. steering rate limit (same policy as solo vehicle) -------------
    const double steerTarget = in.tractor.steer * tp.maxSteerAngle;
    const double maxDSteer = tp.steerRate * dt;
    st.steerAngle += std::clamp(steerTarget - st.steerAngle, -maxDSteer, maxDSteer);
    const double delta = st.steerAngle;
    const double cosD = std::cos(delta);
    const double sinD = std::sin(delta);

    // --- 2. drivetrain ----------------------------------------------------
    stepDrivetrain(tp.drivetrain, st.drivetrain, st.omega[1], st.omega[0],
                   in.tractor.throttle, st.slopeAngle, in.tractor.reverse, dt);
    double driveTorque = st.drivetrain.wheelTorque;

    // --- 3. slip kinematics (tractor) -------------------------------------
    const double u = st.u;
    const double uSafe = std::max(std::fabs(u), 0.8);
    double kappa[2], alpha[2], slipVelLong[2], slipVelLat[2];
    kappa[0] = (st.omega[0] * R - u) / uSafe;
    kappa[1] = (st.omega[1] * R - u) / uSafe;
    alpha[0] = std::atan2(st.v + tp.a * st.r, uSafe) - delta;
    alpha[1] = std::atan2(st.v - tp.b * st.r, uSafe);
    slipVelLong[0] = st.omega[0] * R - u;
    slipVelLong[1] = st.omega[1] * R - u;
    slipVelLat[0] = std::fabs(u) * std::tan(alpha[0]);
    slipVelLat[1] = std::fabs(u) * std::tan(alpha[1]);
    st.lastKappa[0] = kappa[0];
    st.lastKappa[1] = kappa[1];
    st.lastAlpha[0] = alpha[0];
    st.lastAlpha[1] = alpha[1];

    // --- 4. vertical loads (tractor + static kingpin transfer) ------------
    const double sinS = std::sin(st.slopeAngle);
    const double cosS = std::cos(st.slopeAngle);
    const double dFz = tp.mass * st.ax * tp.hcg / L;
    const double fzHitch = xp.mass * kG * (da - d2) / da; // kingpin static load
    double Fz[2] = {
        std::max(kMinLoad, tp.mass * kG * (tp.b * cosS - tp.hcg * sinS) / L - dFz),
        std::max(kMinLoad, tp.mass * kG * (tp.a * cosS + tp.hcg * sinS) / L + dFz + fzHitch)};
    st.lastFz[0] = Fz[0];
    st.lastFz[1] = Fz[1];

    const double FzT = std::max(kMinLoad, xp.mass * kG * d2 / da);
    s.lastFzT = FzT;

    // --- 5. thermal (uses last-step forces) -------------------------------
    double tempFactor[2], pressFactor[2];
    for (int i = 0; i < 2; ++i) {
        const double slipPower = std::fabs(st.tireFx[i] * slipVelLong[i]) +
                                 std::fabs(st.tireFy[i] * slipVelLat[i]);
        const ThermalOutput th = stepThermal(tp.thermal[i], st.thermal[i], slipPower, dt);
        tempFactor[i] = th.tempFactor;
        pressFactor[i] = th.pressureFactor;
        if (th.justBlew) {
            st.blownSide[i] = st.ay >= 0.0 ? 1 : -1;
            ++st.blowoutEvents;
            LOG_WARN("combo: blow-out on tractor axle %d at t=%.2fs", i, st.time);
        }
    }

    // --- 6. tractor tire forces (blown axle: whole-axle grip collapse) ----
    double brakeTorque[2] = {in.tractor.brake * tp.brakeTorqueFront,
                             in.tractor.brake * tp.brakeTorqueRear};
    for (int i = 0; i < 2; ++i) {
        const double muRoad = st.muAxle[i] > 0.0 ? st.muAxle[i] : tp.muSurface;
        const double muBase = muRoad * tempFactor[i] * pressFactor[i];
        TireInput ti;
        ti.kappa = kappa[i];
        ti.slipAngle = alpha[i];
        ti.muSurface = muBase;
        if (st.thermal[i].blown) {
            // Combo v1: whole-axle grip collapse (no per-side split).
            ti.muSurface *= tp.thermal[i].muMinAfterBlow;
        }
        ti.Fz = Fz[i];
        const TireOutput o = evalTire(tp.tires[i], ti);
        st.tireFx[i] = o.Fx;
        st.tireFy[i] = o.Fy;
        st.lastFxMax[i] = o.FxMax;
        st.asymMoment[i] = 0.0; // side asymmetry simplified in combo v1
    }

    // --- 7. ABS / TC (same policy as solo) --------------------------------
    for (int i = 0; i < 2; ++i) {
        const bool braking = in.tractor.brake > 0.02;
        const bool absOn = in.tractor.enableAbs && braking;
        st.abs[i].scale = updateAbs(st.abs[i], std::fabs(kappa[i]), tp.absSlipTarget,
                                    tp.absSlipBand, dt, absOn);
        if (absOn) {
            const double cap = 0.95 * st.lastFxMax[i] * R;
            brakeTorque[i] = std::min(brakeTorque[i], cap) * st.abs[i].scale;
        }
    }
    {
        // TC also guards reverse launches (negative wheel torque; see the
        // matching comment in vehicle_sim.cpp). The slip is oriented to the
        // drive direction so the controller bang-bangs around ROLLING contact
        // in both gears: in reverse, wheelspin means kappa < -band.
        const double tqSignRev = driveTorque >= 0.0 ? 1.0 : -1.0;
        const bool driving = in.tractor.enableTc && in.tractor.throttle > 0.02 &&
                             std::fabs(driveTorque) > 0.0;
        st.tc.scale = updateTc(st.tc, kappa[1] * tqSignRev, tp.tcSlipTarget,
                               tp.tcSlipBand, dt, driving);
        if (driving) {
            const double capT = 1.10 * st.lastFxMax[1] * R;
            driveTorque = tqSignRev * std::min(std::fabs(driveTorque), capT) * st.tc.scale;
        }
    }

    // --- 8. trailer axle lateral force + implicit articulation solve ------
    // Hitch velocity (tractor frame): (u1, v1 - r1*ch); trailer-frame lateral
    // component (perpendicular to the trailer axis):
    const double vh = st.v - st.r * ch;
    const double ut = u * cosB + vh * sinB;
    const double wh = -u * sinB + vh * cosB;
    const double uSafeT = std::max(std::fabs(ut), 0.8);

    // The trailer-tire <-> articulation loop is numerically stiff (loop gain
    // >> 1 at 1 kHz with explicit Euler: slip -> force -> yaw rate -> slip).
    // We therefore solve the articulation rate IMPLICITLY: find x = betaRate
    // such that the yaw dynamics close on themselves within this step.
    //   rt(x) = r1 + x
    //   alphaT(x) = atan2(wh - rt(x)*da, |ut|)       (monotone decreasing in x)
    //   Fyt(x) = -Pacejka(alphaT(x))                 (monotone increasing in x)
    //   Fhy(x) = (K1 - cosB*Fyt(x)*C3) / (C1 + cosB^2*C2)   (constraint)
    //   f(x) = [d2*cosB*Fhy(x) - (da-d2)*Fyt(x)]/Iz2 - r1 - x = 0
    // f is strictly decreasing in x -> unique root, found by bisection.

    // --- 9. hitch constraint coefficients ---------------------------------
    // Tractor-side hitch lateral acceleration (a_P_y = vdot + r*u - ch*rdot,
    // and vdot + r*u = Fy/m1 exactly):
    //   a_h1 = K1 - Fhy*C1,  K1 = (FyFb + FyR)/m1 - ch*(a1*FyFb - b1*FyR)/Iz1
    //   C1 = 1/m1 + ch^2/Iz1
    // Trailer-side (hitch-referenced): a_h2_yt = Fhy_t*C2 + Fyt*C3, with
    //   C2 = 1/m2 + d2^2/Iz2,  C3 = 1/m2 - d2*(da-d2)/Iz2
    // projected on the tractor axis with cosB. Constraint a_h1 = cosB*a_h2_yt:
    //   Fhy = (K1 - cosB*Fyt*C3) / (C1 + cosB^2*C2)
    const double FxF = st.tireFx[0];
    const double FyF = st.tireFy[0];
    const double FxR = st.tireFx[1];
    const double FyR = st.tireFy[1];
    const double FxFb = FxF * cosD - FyF * sinD; // front forces into body frame
    const double FyFb = FyF * cosD + FxF * sinD;
    const double K1 = (FyFb + FyR) / tp.mass -
                      ch * (tp.a * FyFb - tp.b * FyR) / tp.Iz;
    const double C1 = 1.0 / tp.mass + ch * ch / tp.Iz;
    const double C2 = 1.0 / xp.mass + d2 * d2 / xp.Iz;
    const double C3 = 1.0 / xp.mass - d2 * (da - d2) / xp.Iz;

    auto evalFyt = [&](double x) {
        const double rt = st.r + x;
        const double aT = std::atan2(wh - rt * da, uSafeT);
        TireInput ti;
        ti.Fz = FzT;
        ti.slipAngle = aT;
        ti.kappa = 0.0;
        ti.muSurface = tp.muSurface; // trailer tire set carries its own muY0
        return evalTire(xp.tire, ti).Fy;
    };
    auto solveFhy = [&](double fyt) {
        return (K1 - cosB * fyt * C3) / (C1 + cosB * cosB * C2);
    };
    {
        auto f = [&](double x) {
            const double fyt = evalFyt(x);
            const double fhy = solveFhy(fyt);
            const double rTdot = (d2 * fhy * cosB - (da - d2) * fyt) / xp.Iz;
            return rTdot - st.r - x;
        };
        double lo = -8.0, hi = 8.0;
        double x = 0.0;
        for (int i = 0; i < 48; ++i) {
            x = 0.5 * (lo + hi);
            if (f(x) > 0.0) {
                lo = x;
            } else {
                hi = x;
            }
        }
        s.betaRate = 0.5 * (lo + hi);
        s.lastFyt = evalFyt(s.betaRate);
        s.lastAlphaT =
            std::atan2(wh - (st.r + s.betaRate) * da, uSafeT);
        s.hitchFy = solveFhy(s.lastFyt);
    }
    const double Fyt = s.lastFyt;
    const double Fhy = s.hitchFy;

    // --- 9. hitch constraint solve (lateral) ------------------------------
    // Fhy = lateral hitch force along the TRACTOR +y axis (on the trailer;
    // the tractor feels -Fhy). Trailer-frame transfer: Fhy_t = Fhy*cosB.
    // Tractor-side hitch lateral acceleration (a_P_y = vdot + r*u - ch*rdot,
    // and vdot + r*u = Fy/m1 exactly):
    //   a_h1 = K1 - Fhy*C1,  K1 = (FyFb + FyR)/m1 - ch*(a1*FyFb - b1*FyR)/Iz1
    //   C1 = 1/m1 + ch^2/Iz1
    // Trailer-side (hitch-referenced): a_h2_yt = Fhy_t*C2 + Fyt*C3, with
    //   C2 = 1/m2 + d2^2/Iz2,  C3 = 1/m2 - d2*(da-d2)/Iz2
    // projected on the tractor axis with cosB. Constraint a_h1 = cosB*a_h2_yt:
    //   Fhy = (K1 - cosB*Fyt*C3) / (C1 + cosB^2*C2)
    // (Definitions live in section 8; the implicit articulation solve there
    // closes the trailer-tire loop before integration.)

    // --- 10. integrate (semi-implicit Euler, 1 kHz) -----------------------
    const double Fdrag = 0.5 * kAirRho * tp.CdA * u * std::fabs(u);
    double Frr = 0.0;
    if (std::fabs(u) > 0.2) {
        Frr = tp.rollResist * (Fz[0] + Fz[1]) * core::signOf(u) +
              xp.rollResist * FzT * core::signOf(ut);
    }
    const double FxTotal = FxFb + FxR - Fdrag - Frr - tp.mass * kG * sinS;
    const double FyTotal = FyFb + FyR - Fhy;
    const double Mz = tp.a * (FyF * cosD + FxF * sinD) - tp.b * FyR +
                      ch * Fhy;

    st.ax = FxTotal / tp.mass + st.v * st.r;
    st.ay = FyTotal / tp.mass - u * st.r;
    st.u += st.ax * dt;
    st.v += st.ay * dt;
    st.r += (Mz / tp.Iz) * dt;
    st.yaw += st.r * dt;

    // Trailer articulation integration: betaRate comes from the implicit
    // solve in section 8 (already self-consistent with the tire forces used
    // above), so we simply integrate with it. beta = psi_t - psi_tr.
    s.beta += s.betaRate * dt;

    const double cy = std::cos(st.yaw);
    const double sy = std::sin(st.yaw);
    st.x += (st.u * cy - st.v * sy) * dt;
    st.y += (st.u * sy + st.v * cy) * dt;

    // --- 11. wheel spin (tractor axles) -----------------------------------
    const double Iw = 2.0 * tp.wheelInertia;
    const double retTorque = in.tractor.retarder * tp.drivetrain.retarderMaxNm *
                             std::clamp(std::fabs(st.omega[1]) / 0.5, 0.0, 1.0);
    st.omega[0] += (-brakeTorque[0] - FxF * R) / Iw * dt;
    st.omega[1] += (driveTorque - brakeTorque[1] - FxR * R -
                    retTorque * core::signOf(st.omega[1])) / Iw * dt;

    // --- 12. standstill hold ----------------------------------------------
    if (std::fabs(st.u) < 0.08 && (in.tractor.brake > 0.25 || in.tractor.retarder > 0.9) &&
        std::fabs(st.omega[0]) < 0.6 && std::fabs(st.omega[1]) < 0.6) {
        st.u = 0.0;
        st.v = 0.0;
        st.r = 0.0;
        st.omega[0] = 0.0;
        st.omega[1] = 0.0;
    }

    // --- 13. trailer world pose (front = hitch end) -----------------------
    const double hx = st.x - ch * cy;
    const double hy = st.y - ch * sy;
    s.trailerYaw = st.yaw + s.beta;
    s.trailerX = hx;
    s.trailerY = hy;
    const double cT = std::cos(s.trailerYaw), sT = std::sin(s.trailerYaw);
    s.trailerAxleX = hx - da * cT;
    s.trailerAxleY = hy - da * sT;

    // --- 14. jackknife event (edge-detected) ------------------------------
    const bool beyond = std::fabs(s.beta) > kJackknifeRad;
    if (beyond && !s.beyondPrev) ++s.jackknifeEvents;
    s.beyondPrev = beyond;

    st.time += dt;
}

// --------------------------------------------------------------------------
// Telemetry

ComboCsvWriter::ComboCsvWriter(const char* path) {
    f_ = std::fopen(path, "w");
    if (f_) {
        std::fprintf(f_,
                     "t,x,y,yaw_deg,u,steer_deg,gear,beta_deg,beta_rate,hitch_fy,"
                     "alpha_t_deg,fyt,fz_t,trailer_x,trailer_y,trailer_yaw_deg\n");
    }
}

ComboCsvWriter::~ComboCsvWriter() {
    if (f_) std::fclose(f_);
}

void ComboCsvWriter::write(const ComboTelemetryRow& row) {
    if (!f_) return;
    std::fprintf(f_,
                 "%.4f,%.4f,%.4f,%.3f,%.4f,%.2f,%d,%.3f,%.5f,%.1f,%.3f,%.1f,%.1f,"
                 "%.4f,%.4f,%.3f\n",
                 row.t, row.x, row.y, row.yawDeg, row.u, row.steerDeg, row.gear,
                 row.betaDeg, row.betaRate, row.hitchFy, row.alphaTdeg, row.Fyt,
                 row.FzT, row.trailerX, row.trailerY, row.trailerYawDeg);
}

void captureComboTelemetry(const CombinationState& s, ComboTelemetryRow& row) {
    row.t = s.tractor.time;
    row.x = s.tractor.x;
    row.y = s.tractor.y;
    row.yawDeg = core::radToDeg(s.tractor.yaw);
    row.u = s.tractor.u;
    row.steerDeg = core::radToDeg(s.tractor.steerAngle);
    row.gear = s.tractor.drivetrain.gear;
    row.betaDeg = core::radToDeg(s.beta);
    row.betaRate = s.betaRate;
    row.hitchFy = s.hitchFy;
    row.alphaTdeg = core::radToDeg(s.lastAlphaT);
    row.Fyt = s.lastFyt;
    row.FzT = s.lastFzT;
    row.trailerX = s.trailerX;
    row.trailerY = s.trailerY;
    row.trailerYawDeg = core::radToDeg(s.trailerYaw);
}

} // namespace aura::sim
