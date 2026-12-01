#include "aura/sim/vehicle_sim.hpp"

#include <algorithm>
#include <cmath>

#include "aura/core/log.hpp"
#include "aura/core/math.hpp"

namespace aura::sim {

namespace {
constexpr double kG = 9.81;
constexpr double kAirRho = 1.2;
constexpr double kMinLoad = 200.0; // never let an axle fully unload
} // namespace

VehicleState makeVehicleState(const VehicleParams& p) {
    VehicleState s{};
    s.drivetrain.gear = 1;
    s.drivetrain.rpm = p.drivetrain.idleRpm;
    for (int i = 0; i < 2; ++i) {
        s.thermal[i].tempC = p.thermal[i].ambientC;
        s.thermal[i].pressureKPa = p.thermal[i].basePressureKPa;
    }
    return s;
}

void stepVehicle(const VehicleParams& p, VehicleState& s,
                 const VehicleInputs& in, double dt) {
    const double R = p.wheelRadius;
    const double L = p.a + p.b;

    // --- 1. steering with rate limit -------------------------------------
    const double steerTarget = in.steer * p.maxSteerAngle;
    const double maxDSteer = p.steerRate * dt;
    s.steerAngle += std::clamp(steerTarget - s.steerAngle, -maxDSteer, maxDSteer);
    const double delta = s.steerAngle;
    const double cosD = std::cos(delta);
    const double sinD = std::sin(delta);

    // --- 2. drivetrain (rear axle driven; front axle = road speed ref) ---
    stepDrivetrain(p.drivetrain, s.drivetrain, s.omega[1], s.omega[0],
                   in.throttle, s.slopeAngle, in.reverse, dt);
    double driveTorque = s.drivetrain.wheelTorque;

    // --- 3. patch kinematics (slips from current state) ------------------
    const double u = s.u;
    const double uSafe = std::max(std::fabs(u), 0.8);
    double kappa[2];
    double alpha[2];
    double slipVelLong[2];
    double slipVelLat[2];
    kappa[0] = (s.omega[0] * R - u) / uSafe;
    kappa[1] = (s.omega[1] * R - u) / uSafe;
    alpha[0] = std::atan2(s.v + p.a * s.r, uSafe) - delta;
    alpha[1] = std::atan2(s.v - p.b * s.r, uSafe);
    slipVelLong[0] = s.omega[0] * R - u;
    slipVelLong[1] = s.omega[1] * R - u;
    slipVelLat[0] = std::fabs(u) * std::tan(alpha[0]);
    slipVelLat[1] = std::fabs(u) * std::tan(alpha[1]);
    for (int i = 0; i < 2; ++i) {
        s.lastKappa[i] = kappa[i];
        s.lastAlpha[i] = alpha[i];
    }

    // --- 4. vertical axle loads (quasi-static transfer + slope shift) ----
    // On a grade the gravity vector tilts in the body frame: climbing moves
    // static load rearward, descending moves it forward.
    const double sinS = std::sin(s.slopeAngle);
    const double cosS = std::cos(s.slopeAngle);
    const double dFz = p.mass * s.ax * p.hcg / L; // + accel -> rear
    double Fz[2] = {
        std::max(kMinLoad, p.mass * kG * (p.b * cosS - p.hcg * sinS) / L - dFz),
        std::max(kMinLoad, p.mass * kG * (p.a * cosS + p.hcg * sinS) / L + dFz)};
    for (int i = 0; i < 2; ++i) s.lastFz[i] = Fz[i];

    // Lateral load share per side: ay>0 (turning right) loads the LEFT side.
    const double dSide = std::clamp((s.ay / kG) * (p.hcg / p.trackWidth), -0.35, 0.35);
    const double leftShare = std::clamp(0.5 + dSide, 0.15, 0.85);

    // --- 5. tire thermal + inflation (uses last-step forces) -------------
    double tempFactor[2], pressFactor[2];
    for (int i = 0; i < 2; ++i) {
        const double slipPower = std::fabs(s.tireFx[i] * slipVelLong[i]) +
                                 std::fabs(s.tireFy[i] * slipVelLat[i]);
        const ThermalOutput th = stepThermal(p.thermal[i], s.thermal[i], slipPower, dt);
        tempFactor[i] = th.tempFactor;
        pressFactor[i] = th.pressureFactor;
        if (th.justBlew) {
            // Default blow-out side: outside of the turn (lighter side lifts
            // grip first); keep bookkeeping simple, asymmetry comes from load.
            s.blownSide[i] = s.ay >= 0.0 ? 1 : -1;
            ++s.blowoutEvents;
            LOG_WARN("blow-out on axle %d at t=%.2fs", i, s.time);
        }
    }

    // --- 6. tire forces per axle (side-split when blown) ------------------
    auto evalAxle = [&](int i) {
        const double muRoad = s.muAxle[i] > 0.0 ? s.muAxle[i] : p.muSurface;
        const double muBase = muRoad * tempFactor[i] * pressFactor[i];
        TireInput ti;
        ti.kappa = kappa[i];
        ti.slipAngle = alpha[i];
        ti.tempFactor = 1.0; // folded into muBase already
        ti.pressureFactor = 1.0;
        if (!s.thermal[i].blown) {
            ti.Fz = Fz[i];
            ti.muSurface = muBase;
            const TireOutput o = evalTire(p.tires[i], ti);
            s.tireFx[i] = o.Fx;
            s.tireFy[i] = o.Fy;
            s.lastFxMax[i] = o.FxMax;
            s.asymMoment[i] = 0.0;
        } else {
            const double FzL = std::max(kMinLoad, Fz[i] * leftShare);
            const double FzR = std::max(kMinLoad, Fz[i] * (1.0 - leftShare));
            ti.Fz = FzL;
            ti.muSurface = muBase * (s.blownSide[i] < 0 ? p.thermal[i].muMinAfterBlow : 1.0);
            const TireOutput oL = evalTire(p.tires[i], ti);
            ti.Fz = FzR;
            ti.muSurface = muBase * (s.blownSide[i] > 0 ? p.thermal[i].muMinAfterBlow : 1.0);
            const TireOutput oR = evalTire(p.tires[i], ti);
            // Per-side longitudinal drag: the blown tire drags heavily while
            // the intact one keeps ordinary rolling resistance. The drag
            // differential across the track yanks the vehicle toward the
            // blown side (Mz contribution (FxL - FxR) * T/2), which is the
            // classic blow-out pull.
            const double rollL = p.rollResist * FzL + (s.blownSide[i] < 0 ? 0.045 * FzL : 0.0);
            const double rollR = p.rollResist * FzR + (s.blownSide[i] > 0 ? 0.045 * FzR : 0.0);
            const double FxL = oL.Fx - rollL * core::signOf(u);
            const double FxR2 = oR.Fx - rollR * core::signOf(u);
            s.tireFx[i] = FxL + FxR2;
            s.tireFy[i] = oL.Fy + oR.Fy;
            s.lastFxMax[i] = std::max(oL.FxMax, oR.FxMax);
            s.asymMoment[i] = (FxL - FxR2) * (p.trackWidth * 0.5);
        }
    };
    evalAxle(0);
    evalAxle(1);

    // --- 7. ABS / TC torque modulation (after tire eval: grip-capped) ----
    double brakeTorque[2] = {in.brake * p.brakeTorqueFront,
                             in.brake * p.brakeTorqueRear};
    for (int i = 0; i < 2; ++i) {
        const bool braking = in.brake > 0.02;
        const bool absOn = in.enableAbs && braking;
        s.abs[i].scale = updateAbs(s.abs[i], std::fabs(kappa[i]), p.absSlipTarget,
                                   p.absSlipBand, dt, absOn);
        if (absOn) {
            // Feed-forward grip cap: clamp demand to just under the torque
            // that would push the tire past its friction peak, then let the
            // bang-bang trimmer ride on top. Equilibrium slip lands right at
            // the peak-force region, at every speed.
            const double cap = 0.95 * s.lastFxMax[i] * R;
            brakeTorque[i] = std::min(brakeTorque[i], cap) * s.abs[i].scale;
        }
    }
    {
        // TC also guards reverse launches: wheel torque is negative when the
        // reverse gear is engaged, so the slip is oriented to the drive
        // direction (in reverse, wheelspin means kappa < -band) and the sign
        // is reapplied after capping.
        const double tqSignRev = driveTorque >= 0.0 ? 1.0 : -1.0;
        const bool driving = in.enableTc && in.throttle > 0.02 && std::fabs(driveTorque) > 0.0;
        s.tc.scale = updateTc(s.tc, kappa[1] * tqSignRev, p.tcSlipTarget,
                              p.tcSlipBand, dt, driving);
        if (driving) {
            const double capT = 1.10 * s.lastFxMax[1] * R;
            driveTorque = tqSignRev * std::min(std::fabs(driveTorque), capT) * s.tc.scale;
        }
    }

    // --- 8. chassis integration (planar 3-DOF, semi-implicit Euler) ------
    const double FxF = s.tireFx[0];
    const double FyF = s.tireFy[0];
    const double FxR = s.tireFx[1];
    const double FyR = s.tireFy[1];

    const double FxFb = FxF * cosD - FyF * sinD; // front forces into body frame
    const double FyFb = FyF * cosD + FxF * sinD;

    const double Fdrag = 0.5 * kAirRho * p.CdA * u * std::fabs(u);
    double Frr = 0.0;
    if (std::fabs(u) > 0.2) {
        Frr = p.rollResist * (Fz[0] + Fz[1]) * core::signOf(u);
    }

    // Gravity projected along the strip: climbing decelerates, descending
    // accelerates (slope set by the world adapter from Jolt raycasts).
    const double FxTotal = FxFb + FxR - Fdrag - Frr - p.mass * kG * sinS;
    const double FyTotal = FyFb + FyR;
    const double Mz = p.a * (FyF * cosD + FxF * sinD) - p.b * FyR +
                      s.asymMoment[0] + s.asymMoment[1];

    const double ax = FxTotal / p.mass + s.v * s.r;
    const double ay = FyTotal / p.mass - u * s.r;
    const double rd = Mz / p.Iz;

    s.u += ax * dt;
    s.v += ay * dt;
    s.r += rd * dt;
    s.ax = ax;
    s.ay = ay;
    s.yaw += s.r * dt;
    const double cy = std::cos(s.yaw);
    const double sy = std::sin(s.yaw);
    s.x += (s.u * cy - s.v * sy) * dt;
    s.y += (s.u * sy + s.v * cy) * dt;

    // --- 9. wheel spin DOF (per axle) ------------------------------------
    // The retarder drags the driven wheels directly (no ABS modulation, like
    // a real hydraulic retarder); it fades out at standstill with the ramp.
    const double Iw = 2.0 * p.wheelInertia; // merged wheel pair
    const double retTorque = in.retarder * p.drivetrain.retarderMaxNm *
                             std::clamp(std::fabs(s.omega[1]) / 0.5, 0.0, 1.0);
    s.omega[0] += (-brakeTorque[0] - FxF * R) / Iw * dt;
    s.omega[1] += (driveTorque - brakeTorque[1] - FxR * R -
                   retTorque * core::signOf(s.omega[1])) / Iw * dt;

    // --- 10. standstill hold (static friction clamp) ---------------------
    // Brake OR retarder can hold the vehicle; on a grade the clamp only
    // engages when something is actually holding it (real trucks roll else).
    if (std::fabs(s.u) < 0.08 && (in.brake > 0.25 || in.retarder > 0.9) &&
        std::fabs(s.omega[0]) < 0.6 && std::fabs(s.omega[1]) < 0.6) {
        s.u = 0.0;
        s.v = 0.0;
        s.r = 0.0;
        s.omega[0] = 0.0;
        s.omega[1] = 0.0;
    }

    s.time += dt;
}

} // namespace aura::sim
