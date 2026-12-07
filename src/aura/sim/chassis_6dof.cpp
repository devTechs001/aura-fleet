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

// Impact severity 0..1 from closing speed: zero below 1 m/s (curb kisses),
// saturated at 8 m/s (~29 km/h wall impact).
double impactSeverity(double closingSpeed) {
    return std::clamp((closingSpeed - 1.0) / 7.0, 0.0, 1.0);
}

double clamp01(double v) { return std::clamp(v, 0.0, 1.0); }

// Map one impact onto component damage. Hit location comes from the
// pre-impact contact velocity in body frame (+fwd = front hit, +left = side
// hit on the left). Vertical contacts never reach here (backend gates).
void applyImpact(DamageState& d, const ImpactRecord& imp,
                 const Vec3& fwd, const Vec3& leftv, double yaw) {
    const double sev = impactSeverity(imp.speed);
    if (sev <= 0.05) return;
    ++d.impactEvents;
    // World -> body-frame velocity direction at the contact.
    (void)yaw; // classification uses the body axes directly
    const double vf = imp.vx * fwd.x + imp.vy * fwd.y + imp.vz * fwd.z;
    const double vl = imp.vx * leftv.x + imp.vy * leftv.y + imp.vz * leftv.z;
    const double speed = std::max(imp.speed, 1e-6);
    const double frontness = clamp01(vf / speed);
    const double rearness = clamp01(-vf / speed);
    const double sidedness = clamp01(1.0 - std::fabs(vf) / speed);
    const int side = vl >= 0.0 ? 0 : 1; // 0 = left wheels, 1 = right wheels
    for (int a = 0; a < kMaxAxles; ++a) {
        // Side impacts bend suspension on the hit side (worst-side v1:
        // the whole axle suspension takes the damage).
        d.suspPerAxle[static_cast<std::size_t>(a)] =
            clamp01(d.suspPerAxle[static_cast<std::size_t>(a)] +
                    0.75 * sev * sidedness);
    }
    // Front crumple: engine + cooling + steering box live up front.
    d.engine = clamp01(d.engine + 0.85 * sev * frontness);
    d.cooling = clamp01(d.cooling + 0.95 * sev * frontness);
    d.steering = clamp01(d.steering + 0.45 * sev * frontness);
    // Rear hits batter the structure and the brake hardware back there.
    for (int a = 0; a < kMaxAxles; ++a) {
        d.brakesPerAxle[static_cast<std::size_t>(a)] =
            clamp01(d.brakesPerAxle[static_cast<std::size_t>(a)] +
                    0.5 * sev * rearness);
    }
    d.structure = clamp01(d.structure + 0.5 * sev);
}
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
    AxleParams& front = p.axles[0];
    AxleParams& rear = p.axles[1];
    p.axleCount = 2;
    front.xM = v.a;
    front.steered = true;
    front.driven = false;
    front.tireSet = 0;
    front.brakeTorquePerWheel = 0.5 * v.brakeTorqueFront;
    front.susp.stiffnessNPerM = 520e3;
    front.susp.dampingNsPerM = 75e3;
    front.susp.antiRollNPerM = 150e3;
    rear.xM = -v.b;
    rear.steered = false;
    rear.driven = true;
    rear.diffLockable = true;
    rear.tireSet = 1;
    rear.brakeTorquePerWheel = 0.5 * v.brakeTorqueRear;
    rear.susp.stiffnessNPerM = 640e3;
    rear.susp.dampingNsPerM = 88e3;
    rear.susp.antiRollNPerM = 50e3;
    // Suspension neutral = attach at the underside, ground at rest height.
    front.susp.restLengthM = p.undersideClearanceM;
    rear.susp.restLengthM = p.undersideClearanceM;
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
    for (int a = 0; a < p.axleCount; ++a) {
        p.axles[a].susp.restLengthM = p.undersideClearanceM;
    }
    return p;
}

namespace {

// Shared builder for the 3-4 axle rigid layouts: scales the planar preset's
// brakes/inertia by the heavier mass, then lays out axles around a CG placed
// like the real truck (front pair ahead, drive axle(s) under the load).
ChassisParams multiAxleRigid(const VehicleParams& v, double massKg,
                             double bodyLenM, double cgHeightM) {
    ChassisParams p = defaultChassis(v);
    const double mr = massKg / v.mass;
    p.vehicle.mass = massKg;
    p.vehicle.Iz *= mr; // yaw inertia scales with mass (wheelbase handled below)
    p.vehicle.brakeTorqueFront *= mr;
    p.vehicle.brakeTorqueRear *= mr;
    p.bodyLengthM = bodyLenM;
    p.cgHeightM = cgHeightM;
    return p;
}

} // namespace

ChassisParams rigid6x2Chassis(const VehicleParams& v) {
    ChassisParams p = multiAxleRigid(v, 26000.0, 9.2, 1.60);
    p.axleCount = 3;
    const AxleParams base = p.axles[1];
    // Front steer (+3.4 m), drive under the load (-0.5 m), tag behind it.
    p.axles[0].xM = 3.4;
    p.axles[1] = base;
    p.axles[1].xM = -0.5;
    p.axles[2] = base;
    p.axles[2].xM = -2.3;
    p.axles[2].driven = false;      // dead tag axle
    p.axles[2].diffLockable = false;
    // Rear brake torque split drive/tag by static load share (0.61 / 0.39).
    const double rearPerWheel = p.vehicle.brakeTorqueRear * 0.5;
    p.axles[1].brakeTorquePerWheel = 0.61 * rearPerWheel;
    p.axles[2].brakeTorquePerWheel = 0.39 * rearPerWheel;
    for (int a = 0; a < p.axleCount; ++a) {
        p.axles[a].susp.restLengthM = p.undersideClearanceM;
    }
    return p;
}

ChassisParams rigid8x4Chassis(const VehicleParams& v) {
    ChassisParams p = multiAxleRigid(v, 32000.0, 10.4, 1.70);
    p.axleCount = 4;
    const AxleParams front = p.axles[0];
    const AxleParams rear = p.axles[1];
    // Double steer (+3.4/+2.1 m), twin drive (-1.9/-3.3 m), both lockable.
    p.axles[0] = front;
    p.axles[0].xM = 3.4;
    p.axles[1] = front;
    p.axles[1].xM = 2.1;
    p.axles[2] = rear;
    p.axles[2].xM = -1.9;
    p.axles[3] = rear;
    p.axles[3].xM = -3.3;
    for (int a = 0; a < p.axleCount; ++a) {
        p.axles[a].susp.restLengthM = p.undersideClearanceM;
    }
    return p;
}

void staticWheelLoads(const ChassisParams& p, std::array<double, kMaxWheels>& out) {
    out.fill(0.0);
    const VehicleParams& v = p.vehicle;
    // Affine-compression equilibrium: compression z_i = z_c - x_i*sin(theta)
    // (pose-determined for raycast suspensions), spring forces F_i = k_i*z_i.
    // Force + moment balance give a 2x2 solve; exact for any axle count.
    double A = 0, B = 0, C = 0;
    for (int a = 0; a < p.axleCount; ++a) {
        const double k = p.axles[a].susp.stiffnessNPerM;
        A += k;
        B += k * p.axles[a].xM;
        C += k * p.axles[a].xM * p.axles[a].xM;
    }
    const double det = A * C - B * B;
    if (det <= 1.0e-6) return; // degenerate layout: no solution
    for (int a = 0; a < p.axleCount; ++a) {
        const double k = p.axles[a].susp.stiffnessNPerM;
        const double axleLoad = k * v.mass * kG * (C - p.axles[a].xM * B) / det;
        out[static_cast<std::size_t>(2 * a)] = axleLoad * 0.5;
        out[static_cast<std::size_t>(2 * a + 1)] = axleLoad * 0.5;
    }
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

    for (int i = 0; i < 2 * p.axleCount; ++i) {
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
    const int wheelCount = 2 * p.axleCount;

    // --- 1. steering rate limit (same policy as the planar model) ----------
    // Crash damage: reduced achievable lock + constant misalignment pull.
    const double steerTarget =
        in.steer * v.maxSteerAngle * (1.0 - 0.4 * s.damage.steering);
    const double maxDSteer = v.steerRate * dt;
    s.steerAngle += std::clamp(steerTarget - s.steerAngle, -maxDSteer, maxDSteer);

    // --- 2. drivetrain (driven = mean driven omega, road = the rest) -------
    double drivenSum = 0.0, roadSum = 0.0;
    int drivenWheels = 0, roadWheels = 0;
    int drivenAxles = 0;
    for (int a = 0; a < p.axleCount; ++a) {
        if (!p.axles[a].driven) continue;
        ++drivenAxles;
        for (int sideIdx = 0; sideIdx < 2; ++sideIdx) {
            drivenSum += s.omega[static_cast<std::size_t>(2 * a + sideIdx)];
            ++drivenWheels;
        }
    }
    for (int i = 0; i < wheelCount; ++i) {
        if (!p.axles[chassisAxle(i)].driven) {
            roadSum += s.omega[static_cast<std::size_t>(i)];
            ++roadWheels;
        }
    }
    const double drivenOmega = drivenWheels > 0 ? drivenSum / drivenWheels : 0.0;
    const double roadOmega =
        roadWheels > 0 ? roadSum / roadWheels
                       : (drivenWheels > 0 ? drivenOmega : 0.0);
    stepDrivetrain(v.drivetrain, s.drivetrain, drivenOmega, roadOmega,
                   in.throttle, 0.0, in.reverse, dt);
    double driveTorque = s.drivetrain.wheelTorque *
                         (1.0 - 0.7 * s.damage.engine) *
                         engineTorqueFactor(v.wear, s.wear.engineWear);
    // Inter-axle split: driven axles share the prop-shaft torque equally;
    // within an axle the (open or locked) differential halves it per wheel.
    const double drivePerWheel =
        drivenAxles > 0 ? driveTorque / (2.0 * drivenAxles) : 0.0;
    const double tqSignRev = driveTorque >= 0.0 ? 1.0 : -1.0;
    const bool tcDriving =
        in.enableTc && in.throttle > 0.02 && std::fabs(driveTorque) > 0.0;
    const bool diffLock = in.diffLock;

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
    std::array<double, kMaxWheels> attachX{}, attachY{}, attachZ{};
    std::array<double, kMaxWheels> zRaw{};
    std::array<double, kMaxWheels> baseF{};
    std::array<double, kMaxWheels> groundMu{};
    std::array<double, kMaxWheels> brakeTq{};
    std::array<double, kMaxAxles> slipPowerAxle{};
    std::array<double, kMaxAxles> brakePowerAxle{};
    for (int i = 0; i < wheelCount; ++i) {
        const int ax = chassisAxle(i);
        // Pad wear + disc fade degrade demand before the ABS grip cap
        // (Phase 8 wear & fade, shared with the planar model).
        brakeTq[static_cast<std::size_t>(i)] =
            in.brake * p.axles[static_cast<std::size_t>(ax)].brakeTorquePerWheel *
            (1.0 - 0.6 * s.damage.brakesPerAxle[static_cast<std::size_t>(ax)]) *
            padTorqueFactor(v.wear, s.wear.axles[static_cast<std::size_t>(ax)].padWear) *
            brakeFadeFactor(v.wear, s.wear.axles[static_cast<std::size_t>(ax)].brakeTempC);
    }

    for (int i = 0; i < wheelCount; ++i) {
        const int ax = chassisAxle(i);
        const AxleParams& axle = p.axles[static_cast<std::size_t>(ax)];
        const SuspensionParams& sp = axle.susp;
        const double lx = axle.xM;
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

        const double suspDmg = s.damage.suspPerAxle[static_cast<std::size_t>(ax)];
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
        double f = sp.stiffnessNPerM * (1.0 - 0.6 * suspDmg) * z +
                   sp.dampingNsPerM * (1.0 - 0.5 * suspDmg) * zRate;
        if (z > sp.travelM) { // bump stop
            f += sp.bumpStiffnessNPerM * (z - sp.travelM);
        }
        baseF[static_cast<std::size_t>(i)] = f;
    }

    // --- 5. ARB coupling, suspension force, tire forces --------------------
    for (int i = 0; i < wheelCount; ++i) {
        if (!s.contact[static_cast<std::size_t>(i)]) {
            s.tireFx[static_cast<std::size_t>(i)] = 0.0;
            s.tireFy[static_cast<std::size_t>(i)] = 0.0;
            continue;
        }
        const int ax = chassisAxle(i);
        const int tset = p.axles[static_cast<std::size_t>(ax)].tireSet;
        const double suspDmg = s.damage.suspPerAxle[static_cast<std::size_t>(ax)];
        const int j = i ^ 1; // ARB partner (same axle, other side)
        const SuspensionParams& sp = p.axles[static_cast<std::size_t>(ax)].susp;
        const double zOther = s.contact[static_cast<std::size_t>(j)]
                                  ? zRaw[static_cast<std::size_t>(j)]
                                  : zRaw[static_cast<std::size_t>(i)];
        double Fs = baseF[static_cast<std::size_t>(i)] +
                    sp.antiRollNPerM * (1.0 - 0.6 * suspDmg) *
                        (zRaw[static_cast<std::size_t>(i)] - zOther);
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

        // Wheel heading: steer (steered axles) + static toe (toe-in +).
        const double toe = sp.toeDeg * (M_PI / 180.0) * -chassisSide(i);
        const double wheelYaw =
            (p.axles[static_cast<std::size_t>(ax)].steered ? s.steerAngle : 0.0) +
            toe;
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
        slipPowerAxle[static_cast<std::size_t>(ax)] += slipPower;
        const ThermalOutput th = stepThermal(
            v.thermal[static_cast<std::size_t>(tset)],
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
        ti.muSurface = muRoad * th.tempFactor * th.pressureFactor *
                       tireWearGrip(v.wear,
                                    s.wear.axles[static_cast<std::size_t>(ax)].tireWear);
        if (s.blown[static_cast<std::size_t>(i)]) {
            ti.muSurface *=
                v.thermal[static_cast<std::size_t>(tset)].muMinAfterBlow;
        }
        const TireOutput o = evalTire(v.tires[static_cast<std::size_t>(tset)], ti);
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

    // Brake friction power per axle (post-ABS demand x wheel speed): feeds
    // pad wear + disc temperature (Phase 8).
    for (int i = 0; i < wheelCount; ++i) {
        brakePowerAxle[static_cast<std::size_t>(chassisAxle(i))] +=
            brakeTq[static_cast<std::size_t>(i)] *
            std::fabs(s.omega[static_cast<std::size_t>(i)]);
    }

    // --- 6. TC caps + wheel spin integration (per wheel) --------------------
    std::array<double, kMaxWheels> driveTq{};
    std::array<double, kMaxWheels> wheelTq{};
    for (int i = 0; i < wheelCount; ++i) {
        driveTq[static_cast<std::size_t>(i)] =
            p.axles[chassisAxle(i)].driven ? drivePerWheel : 0.0;
    }
    // TC per driven axle. With the diff lock engaged the axle acts on its
    // mean slip (both wheels share one scale); open: per wheel.
    for (int a = 0; a < p.axleCount; ++a) {
        if (!p.axles[a].driven) continue;
        const std::size_t il = static_cast<std::size_t>(2 * a);
        const std::size_t ir = static_cast<std::size_t>(2 * a + 1);
        const bool locked = diffLock && p.axles[a].diffLockable;
        const double kappaL = s.kappa[il] * tqSignRev;
        const double kappaR = s.kappa[ir] * tqSignRev;
        if (locked) {
            const double meanKappa = 0.5 * (kappaL + kappaR);
            s.tc[il].scale = updateTc(s.tc[il], meanKappa, v.tcSlipTarget,
                                      v.tcSlipBand, dt, tcDriving);
            s.tc[ir].scale = s.tc[il].scale;
        } else {
            s.tc[il].scale = updateTc(s.tc[il], kappaL, v.tcSlipTarget,
                                      v.tcSlipBand, dt, tcDriving);
            s.tc[ir].scale = updateTc(s.tc[ir], kappaR, v.tcSlipTarget,
                                      v.tcSlipBand, dt, tcDriving);
        }
        if (tcDriving) {
            const double capL = 1.10 * s.lastFxMax[il] * R;
            const double capR = 1.10 * s.lastFxMax[ir] * R;
            driveTq[il] = tqSignRev * std::min(std::fabs(drivePerWheel), capL) *
                          s.tc[il].scale;
            driveTq[ir] = tqSignRev * std::min(std::fabs(drivePerWheel), capR) *
                          s.tc[ir].scale;
        }
    }
    // Retarder drag spreads over all driven wheels.
    const double retPerWheel = drivenWheels > 0
                                   ? in.retarder * v.drivetrain.retarderMaxNm /
                                         drivenWheels
                                   : 0.0;
    for (int i = 0; i < wheelCount; ++i) {
        double tq = driveTq[static_cast<std::size_t>(i)] -
                    brakeTq[static_cast<std::size_t>(i)];
        if (p.axles[chassisAxle(i)].driven) {
            tq -= retPerWheel * core::signOf(s.omega[static_cast<std::size_t>(i)]);
        }
        tq -= s.tireFx[static_cast<std::size_t>(i)] * R;
        wheelTq[static_cast<std::size_t>(i)] = tq;
    }
    // Spin integration. A locked differential makes the axle ONE rigid spin
    // body: sum torque over combined inertia, shared speed - the locked
    // connection transfers torque to the grippy wheel. Open: per wheel.
    for (int a = 0; a < p.axleCount; ++a) {
        const std::size_t il = static_cast<std::size_t>(2 * a);
        const std::size_t ir = static_cast<std::size_t>(2 * a + 1);
        const bool locked = diffLock && p.axles[a].driven && p.axles[a].diffLockable;
        if (locked) {
            const double mean = 0.5 * (s.omega[il] + s.omega[ir]);
            const double tqSum = wheelTq[il] + wheelTq[ir];
            const double omegaNew =
                mean + tqSum / (2.0 * v.wheelInertia) * dt;
            s.omega[il] = omegaNew;
            s.omega[ir] = omegaNew;
        } else {
            s.omega[il] += wheelTq[il] / v.wheelInertia * dt;
            s.omega[ir] += wheelTq[ir] / v.wheelInertia * dt;
        }
    }

    // --- 7. standstill hold (same policy as the planar model) ---------------
    // Prevents low-speed tire-force noise (the |v| floor makes tiny wheel
    // judder look like kappa +-1 at standstill).
    bool allStopped = std::fabs(s.u) < 0.08 && in.brake > 0.25;
    for (int i = 0; i < wheelCount && allStopped; ++i) {
        allStopped = std::fabs(s.omega[static_cast<std::size_t>(i)]) < 0.6;
    }
    if (allStopped) {
        for (int i = 0; i < wheelCount; ++i) {
            s.omega[static_cast<std::size_t>(i)] = 0.0;
        }
        s.u = 0.0;
        s.v = 0.0;
        s.r = 0.0;
    }

    // --- 8. step the world, then harvest crash impacts ----------------------
    world.step(dt);
    s.time += dt;
    for (const ImpactRecord& imp : world.drainImpacts(s.bodyId)) {
        applyImpact(s.damage, imp, fwd, leftv, s.yaw);
    }
    // Cooling damage creeps engine damage up (v1 stand-in for engine temps).
    s.damage.engine = clamp01(s.damage.engine + 0.02 * s.damage.cooling * dt);

    // --- 8b. wear & fade accumulators (Phase 8, shared with planar) --------
    for (int a = 0; a < p.axleCount; ++a) {
        // Tire nominal load for the wear load factor: the axle's tire set.
        const double Fz0 = v.tires[p.axles[a].tireSet].Fz0;
        stepAxleWear(v.wear, s.wear.axles[static_cast<std::size_t>(a)],
                     slipPowerAxle[static_cast<std::size_t>(a)],
                     s.Fz[static_cast<std::size_t>(2 * a)] +
                         s.Fz[static_cast<std::size_t>(2 * a + 1)],
                     Fz0, brakePowerAxle[static_cast<std::size_t>(a)],
                     std::fabs(s.u), dt);
    }
    s.wear.engineWear = clamp01(
        s.wear.engineWear + engineWearStep(v.wear, s.drivetrain.rpm,
                                           v.drivetrain.maxRpm, in.throttle,
                                           dt));

    // --- 9. rollover detection (edge-counted, like jackknife) ---------------
    const bool rolled = std::fabs(s.roll) > kRolloverRad || up.y < kUpDot;
    if (rolled && !s.beyondPrev) {
        ++s.rolloverEvents;
    }
    s.beyondPrev = rolled;
}

} // namespace aura::sim
