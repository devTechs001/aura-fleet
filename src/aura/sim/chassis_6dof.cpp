#include "aura/sim/chassis_6dof.hpp"

#include <algorithm>
#include <cmath>

#include "aura/core/log.hpp"
#include "aura/core/math.hpp"
#include "aura/sim/jolt_backend.hpp" // complete jolt::GroundHit

namespace aura::sim {

namespace {
constexpr double kG = 9.81;
constexpr double kRolloverRad = 1.05; // ~60 deg body tilt = rolled over
constexpr double kUpDot = 0.35;       // ...or up-vector dropped below this
} // namespace

ChassisParams defaultChassis(const VehicleParams& v) {
    ChassisParams p;
    p.vehicle = v;
    p.cgHeightM = v.hcg;
    const double L = v.a + v.b;
    p.bodyLengthM = L + 1.8;
    p.bodyHeightM = 1.30;
    p.undersideClearanceM = 0.45;
    // Corner frequencies ~2 Hz; damping targets zeta ~0.4 in the ROLL mode
    // (the mode that matters for handling/rollover; bounce-only zeta ~0.6).
    p.susp[0].stiffnessNPerM = 520e3;
    p.susp[1].stiffnessNPerM = 640e3;
    p.susp[0].dampingNsPerM = 75e3;
    p.susp[1].dampingNsPerM = 88e3;
    p.susp[0].antiRollNPerM = 150e3;
    p.susp[1].antiRollNPerM = 50e3;
    // Suspension neutral = attach at the underside, ground at rest height.
    p.susp[0].restLengthM = p.undersideClearanceM;
    p.susp[1].restLengthM = p.undersideClearanceM;
    return p;
}

ChassisParams loadedBoxChassis(const VehicleParams& v) {
    ChassisParams p = defaultChassis(v);
    // Loaded box body: cargo CG sits high in the body. Published rollover
    // thresholds for loaded single-unit trucks (0.45-0.55 g) correspond to
    // this regime; spring/ARB rates stay production-truck soft. cg 2.30 m
    // calibrates the static tilt-table threshold into that band.
    p.cgHeightM = 2.30;
    p.bodyHeightM = 2.30;
    p.undersideClearanceM = 0.55;
    p.susp[0].restLengthM = p.undersideClearanceM;
    p.susp[1].restLengthM = p.undersideClearanceM;
    return p;
}

void staticWheelLoads(const ChassisParams& p, std::array<double, 4>& out) {
    const VehicleParams& v = p.vehicle;
    const double L = v.a + v.b;
    const double front = v.mass * kG * v.b / L;
    const double rear = v.mass * kG * v.a / L;
    out = {front * 0.5, front * 0.5, rear * 0.5, rear * 0.5};
}

Chassis6dofState makeChassis6dofState(const ChassisParams& p, IChassisWorld& world,
                                      double u0) {
    Chassis6dofState s;
    const VehicleParams& v = p.vehicle;
    const double halfW = v.trackWidth * 0.5;

    // Proxy box: bottom at the underside clearance, CG at box center height.
    ChassisBodySpec spec;
    spec.halfX = p.bodyLengthM * 0.5;
    spec.halfY = p.cgHeightM - p.undersideClearanceM;
    spec.halfZ = halfW - 0.05;
    spec.mass = v.mass;
    // Inertia overrides: yaw consistent with the planar preset; roll/pitch
    // from the real body silhouette (not the shallow proxy box).
    spec.inertiaYaw = v.Iz;
    spec.inertiaRoll =
        v.mass * (2.4 * 2.4 + v.trackWidth * v.trackWidth) / 12.0 * 1.10;
    spec.inertiaPitch =
        v.mass * (p.bodyLengthM * p.bodyLengthM + 2.4 * 2.4) / 12.0;
    spec.x = 0.0;
    spec.y = p.cgHeightM;
    spec.z = 0.0;
    spec.yaw = 0.0;
    spec.vx = u0; // +X forward
    spec.friction = 0.55;
    s.bodyId = world.createDynamicBody(spec);

    for (int i = 0; i < 4; ++i) {
        s.omega[static_cast<std::size_t>(i)] = u0 / v.wheelRadius;
    }
    s.drivetrain.rpm = v.drivetrain.idleRpm;
    return s;
}

void stepChassis6dof(const ChassisParams& p, Chassis6dofState& s,
                     IChassisWorld& world, const VehicleInputs& in, double dt) {
    const VehicleParams& v = p.vehicle;
    const double R = v.wheelRadius;
    const double halfW = v.trackWidth * 0.5;

    // --- 1. steering rate limit (same policy as the planar model) ----------
    const double steerTarget = in.steer * v.maxSteerAngle;
    const double maxDSteer = v.steerRate * dt;
    s.steerAngle += std::clamp(steerTarget - s.steerAngle, -maxDSteer, maxDSteer);

    // --- 2. drivetrain (driven = mean rear omega, road = mean front omega) -
    const double drivenOmega = 0.5 * (s.omega[2] + s.omega[3]);
    const double roadOmega = 0.5 * (s.omega[0] + s.omega[1]);
    stepDrivetrain(v.drivetrain, s.drivetrain, drivenOmega, roadOmega,
                   in.throttle, 0.0, in.reverse, dt);
    double driveTorque = s.drivetrain.wheelTorque;
    const double drivePerWheel = driveTorque * 0.5; // 4x2: rear axle only
    const double tqSignRev = driveTorque >= 0.0 ? 1.0 : -1.0;
    const bool tcDriving =
        in.enableTc && in.throttle > 0.02 && std::fabs(driveTorque) > 0.0;

    // --- 3. body state ------------------------------------------------------
    const IChassisWorld::BodyState b = world.getBodyState(s.bodyId);
    // Body axes in world coordinates (unit quaternion, x fwd / y up / z left).
    const Vec3 fwd{1.0 - 2.0 * (b.qy * b.qy + b.qz * b.qz),
                   2.0 * (b.qx * b.qy + b.qz * b.qw),
                   2.0 * (b.qx * b.qz - b.qy * b.qw)};
    const Vec3 leftv{2.0 * (b.qx * b.qz + b.qy * b.qw),
                     2.0 * (b.qy * b.qz - b.qx * b.qw),
                     1.0 - 2.0 * (b.qx * b.qx + b.qy * b.qy)};
    const Vec3 up{2.0 * (b.qx * b.qy - b.qw * b.qz),
                  1.0 - 2.0 * (b.qx * b.qx + b.qz * b.qz),
                  2.0 * (b.qy * b.qz - b.qw * b.qx)};
    // Planar-style Euler conventions.
    s.yaw = -std::atan2(fwd.z, fwd.x);                  // left-positive
    s.pitch = std::asin(std::clamp(fwd.y, -1.0, 1.0));  // nose-up positive
    s.roll = std::asin(std::clamp(leftv.y, -1.0, 1.0)); // lean-RIGHT positive
    s.u = b.vx * fwd.x + b.vy * fwd.y + b.vz * fwd.z;
    s.v = b.vx * leftv.x + b.vy * leftv.y + b.vz * leftv.z;
    s.p = b.wx * fwd.x + b.wy * fwd.y + b.wz * fwd.z;    // roll rate
    s.q = b.wx * leftv.x + b.wy * leftv.y + b.wz * leftv.z; // pitch rate
    s.r = -(b.wx * up.x + b.wy * up.y + b.wz * up.z);    // yaw rate, left-positive
    s.x = b.x;
    s.y = b.y;
    s.z = b.z;

    // --- 4. per-wheel suspension travel + spring/damper base ---------------
    // Attach points: chassis underside corners (local y = -halfY).
    const double halfY = p.cgHeightM - p.undersideClearanceM;
    const double qx = b.qx, qy = b.qy, qz = b.qz, qw = b.qw;
    std::array<double, 4> attachX{}, attachY{}, attachZ{};
    std::array<double, 4> zRaw{};
    std::array<double, 4> baseF{};
    std::array<double, 4> groundMu{};
    std::array<double, 4> brakeTq{in.brake * v.brakeTorqueFront * 0.5,
                                  in.brake * v.brakeTorqueFront * 0.5,
                                  in.brake * v.brakeTorqueRear * 0.5,
                                  in.brake * v.brakeTorqueRear * 0.5};

    for (int i = 0; i < 4; ++i) {
        const int ax = chassisAxle(i);
        const SuspensionParams& sp = p.susp[static_cast<std::size_t>(ax)];
        const double lx = (ax == 0) ? v.a : -v.b;
        const double ly = -halfY;
        const double lz = chassisSide(i) * halfW;
        // t = 2 * cross(q.xyz, v); v' = v + qw*t + cross(q.xyz, t)
        const double tx = 2.0 * (qy * lz - qz * ly);
        const double ty = 2.0 * (qz * lx - qx * lz);
        const double tz = 2.0 * (qx * ly - qy * lx);
        attachX[static_cast<std::size_t>(i)] =
            b.x + lx + qw * tx + (qy * tz - qz * ty);
        attachY[static_cast<std::size_t>(i)] =
            b.y + ly + qw * ty + (qz * tx - qx * tz);
        attachZ[static_cast<std::size_t>(i)] =
            b.z + lz + qw * tz + (qx * ty - qy * tx);

        const double maxDist = sp.restLengthM + sp.travelM + 0.30;
        const jolt::GroundHit hit = world.raycastDownIgnore(
            s.bodyId, attachX[static_cast<std::size_t>(i)],
            attachY[static_cast<std::size_t>(i)],
            attachZ[static_cast<std::size_t>(i)], maxDist);
        if (!hit.hit) {
            s.contact[static_cast<std::size_t>(i)] = false;
            s.suspZ[static_cast<std::size_t>(i)] = 0.0;
            s.suspF[static_cast<std::size_t>(i)] = 0.0;
            s.Fz[static_cast<std::size_t>(i)] = 0.0;
            zRaw[static_cast<std::size_t>(i)] = 0.0;
            baseF[static_cast<std::size_t>(i)] = 0.0;
            continue;
        }
        s.contact[static_cast<std::size_t>(i)] = true;
        // Compression: attach-to-ground distance vs neutral rest length.
        const double z = sp.restLengthM - hit.distance;
        zRaw[static_cast<std::size_t>(i)] = z;
        groundMu[static_cast<std::size_t>(i)] = hit.mu;
        s.suspZ[static_cast<std::size_t>(i)] = z;
        const Vec3 va = world.pointVelocity(s.bodyId, attachX[i], attachY[i], attachZ[i]);
        const double zRate = -(va.x * up.x + va.y * up.y + va.z * up.z);
        double f = sp.stiffnessNPerM * z + sp.dampingNsPerM * zRate;
        if (z > sp.travelM) { // bump stop
            f += sp.bumpStiffnessNPerM * (z - sp.travelM);
        }
        baseF[static_cast<std::size_t>(i)] = f;
    }

    // --- 5. ARB coupling, suspension force, tire forces --------------------
    for (int i = 0; i < 4; ++i) {
        if (!s.contact[static_cast<std::size_t>(i)]) {
            s.tireFx[static_cast<std::size_t>(i)] = 0.0;
            s.tireFy[static_cast<std::size_t>(i)] = 0.0;
            continue;
        }
        const int ax = chassisAxle(i);
        const int j = i ^ 1; // ARB partner (same axle, other side)
        const SuspensionParams& sp = p.susp[static_cast<std::size_t>(ax)];
        const double zOther = s.contact[static_cast<std::size_t>(j)]
                                  ? zRaw[static_cast<std::size_t>(j)]
                                  : zRaw[static_cast<std::size_t>(i)];
        double Fs = baseF[static_cast<std::size_t>(i)] +
                    sp.antiRollNPerM * (zRaw[static_cast<std::size_t>(i)] - zOther);
        Fs = std::max(Fs, 0.0);
        s.suspF[static_cast<std::size_t>(i)] = Fs;
        s.Fz[static_cast<std::size_t>(i)] = Fs;
        world.addForceAtPoint(s.bodyId, up.x * Fs, up.y * Fs, up.z * Fs,
                              attachX[static_cast<std::size_t>(i)],
                              attachY[static_cast<std::size_t>(i)],
                              attachZ[static_cast<std::size_t>(i)]);

        // Contact point: straight down from the attach, at ray distance.
        const double cx = attachX[static_cast<std::size_t>(i)];
        const double cy = attachY[static_cast<std::size_t>(i)] -
                          (sp.restLengthM - zRaw[static_cast<std::size_t>(i)]);
        const double cz = attachZ[static_cast<std::size_t>(i)];

        // Wheel heading: steer (front) + static toe (toe-in +).
        const double toe = sp.toeDeg * (M_PI / 180.0) * -chassisSide(i);
        const double wheelYaw = (ax == 0 ? s.steerAngle : 0.0) + toe;
        const double c = std::cos(wheelYaw), sn = std::sin(wheelYaw);
        // Steer right (+) tilts forward toward -Z (right): R_y(+d).
        Vec3 fworld{fwd.x * c - leftv.x * sn, 0.0, fwd.z * c - leftv.z * sn};
        const double fLen = std::sqrt(fworld.x * fworld.x + fworld.z * fworld.z);
        if (fLen < 1e-6) {
            continue;
        }
        fworld.x /= fLen;
        fworld.z /= fLen;
        // Wheel-left = forward x up.
        Vec3 latv{fworld.y * up.z - fworld.z * up.y,
                  fworld.z * up.x - fworld.x * up.z,
                  fworld.x * up.y - fworld.y * up.x};

        const Vec3 vc = world.pointVelocity(s.bodyId, cx, cy, cz);
        const double vf = vc.x * fworld.x + vc.y * fworld.y + vc.z * fworld.z;
        const double vlat = vc.x * latv.x + vc.y * latv.y + vc.z * latv.z;
        const double vSafe = std::max(std::fabs(vf), 0.8);
        const double kap = (s.omega[static_cast<std::size_t>(i)] * R - vf) / vSafe;
        const double gam = sp.camberDeg * (M_PI / 180.0) +
                           sp.camberDegPerM * zRaw[static_cast<std::size_t>(i)];
        const double alpha = std::atan2(vlat, vSafe);
        s.kappa[static_cast<std::size_t>(i)] = kap;
        s.alpha[static_cast<std::size_t>(i)] = alpha;

        // Thermal per wheel (slip power from last step's forces).
        const double muRoad =
            groundMu[static_cast<std::size_t>(i)] > 0.0
                ? groundMu[static_cast<std::size_t>(i)]
                : v.muSurface;
        const double slipPower =
            std::fabs(s.tireFx[static_cast<std::size_t>(i)] *
                      (s.omega[static_cast<std::size_t>(i)] * R - vf)) +
            std::fabs(s.tireFy[static_cast<std::size_t>(i)] * vlat);
        const ThermalOutput th = stepThermal(
            v.thermal[static_cast<std::size_t>(ax)],
            s.thermal[static_cast<std::size_t>(i)], slipPower, dt);
        if (th.justBlew) {
            s.blown[static_cast<std::size_t>(i)] = true;
            ++s.blowoutEvents;
            LOG_WARN("chassis6dof: blow-out on wheel %d at t=%.2fs", i, s.time);
        }

        TireInput ti;
        ti.Fz = s.Fz[static_cast<std::size_t>(i)];
        ti.kappa = kap;
        ti.slipAngle = alpha;
        ti.muSurface = muRoad * th.tempFactor * th.pressureFactor;
        if (s.blown[static_cast<std::size_t>(i)]) {
            ti.muSurface *= v.thermal[static_cast<std::size_t>(ax)].muMinAfterBlow;
        }
        const TireOutput o = evalTire(v.tires[static_cast<std::size_t>(ax)], ti);
        s.lastFxMax[static_cast<std::size_t>(i)] = o.FxMax;
        // Kinematic camber thrust v1: small lateral term (~camber stiffness).
        const double Fy = o.Fy + gam * o.FyMax * 0.35;
        s.tireFx[static_cast<std::size_t>(i)] = o.Fx;
        s.tireFy[static_cast<std::size_t>(i)] = Fy;

        // ABS per wheel (same policy as the planar model).
        const bool absOn = in.enableAbs && in.brake > 0.02;
        s.abs[static_cast<std::size_t>(i)].scale =
            updateAbs(s.abs[static_cast<std::size_t>(i)], std::fabs(kap),
                      v.absSlipTarget, v.absSlipBand, dt, absOn);
        if (absOn) {
            const double cap = 0.95 * o.FxMax * R;
            brakeTq[static_cast<std::size_t>(i)] =
                std::min(brakeTq[static_cast<std::size_t>(i)], cap) *
                s.abs[static_cast<std::size_t>(i)].scale;
        }

        world.addForceAtPoint(s.bodyId,
                              fworld.x * o.Fx + latv.x * Fy,
                              fworld.y * o.Fx + latv.y * Fy,
                              fworld.z * o.Fx + latv.z * Fy, cx, cy, cz);
    }

    // --- 6. TC caps + wheel spin integration (per wheel) --------------------
    std::array<double, 4> driveTq{0.0, 0.0, drivePerWheel, drivePerWheel};
    for (int i = 2; i < 4; ++i) {
        const int ti = i - 2;
        s.tc[static_cast<std::size_t>(ti)].scale =
            updateTc(s.tc[static_cast<std::size_t>(ti)],
                     s.kappa[static_cast<std::size_t>(i)] * tqSignRev,
                     v.tcSlipTarget, v.tcSlipBand, dt, tcDriving);
        if (tcDriving) {
            const double capT = 1.10 * s.lastFxMax[static_cast<std::size_t>(i)] * R;
            driveTq[static_cast<std::size_t>(i)] =
                tqSignRev * std::min(std::fabs(drivePerWheel), capT) *
                s.tc[static_cast<std::size_t>(ti)].scale;
        }
    }
    const double retPerWheel = in.retarder * v.drivetrain.retarderMaxNm * 0.5;
    for (int i = 0; i < 4; ++i) {
        double tq = driveTq[static_cast<std::size_t>(i)] -
                    brakeTq[static_cast<std::size_t>(i)];
        if (i >= 2) {
            tq -= retPerWheel * core::signOf(s.omega[static_cast<std::size_t>(i)]);
        }
        tq -= s.tireFx[static_cast<std::size_t>(i)] * R;
        s.omega[static_cast<std::size_t>(i)] += tq / v.wheelInertia * dt;
    }

    // --- 7. standstill hold (same policy as the planar model) ---------------
    // Prevents low-speed tire-force noise (the |v| floor makes tiny wheel
    // judder look like kappa +-1 at standstill).
    if (std::fabs(s.u) < 0.08 && in.brake > 0.25 &&
        std::fabs(s.omega[0]) < 0.6 && std::fabs(s.omega[1]) < 0.6 &&
        std::fabs(s.omega[2]) < 0.6 && std::fabs(s.omega[3]) < 0.6) {
        for (int i = 0; i < 4; ++i) {
            s.omega[static_cast<std::size_t>(i)] = 0.0;
        }
        s.u = 0.0;
        s.v = 0.0;
        s.r = 0.0;
    }

    // --- 8. step the world --------------------------------------------------
    world.step(dt);
    s.time += dt;

    // --- 9. rollover detection (edge-counted, like jackknife) ---------------
    const bool rolled = std::fabs(s.roll) > kRolloverRad || up.y < kUpDot;
    if (rolled && !s.beyondPrev) {
        ++s.rolloverEvents;
    }
    s.beyondPrev = rolled;
}

} // namespace aura::sim
