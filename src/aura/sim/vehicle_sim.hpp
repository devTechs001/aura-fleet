#pragma once
// Vehicle simulator, Phase 0 scope:
//   * 3-DOF planar chassis (longitudinal, lateral, yaw) at CG
//   * quasi-static longitudinal + lateral load transfer
//   * per-axle "virtual tire" (wheel-pair merged) with Pacejka + Kamm ellipse
//   * per-axle wheel-spin DOF with ABS / TC slip control
//   * torque-curve drivetrain with auto gearbox and engine braking
//   * tire thermal + inflation model with blow-out events and side asymmetry
//
// Upgrade path (ROADMAP Phase 3): full 6-DOF rigid body (quaternion), kinematic
// suspension, per-wheel raycast tires on a rigid-body engine (Jolt), tractor-
// trailer articulation via a fifth-wheel constraint.
#include "aura/core/hash.hpp"
#include "aura/sim/abs_tc.hpp"
#include "aura/sim/drivetrain.hpp"
#include "aura/sim/tire_thermal.hpp"
#include "aura/sim/vehicle_params.hpp"

namespace aura::sim {

struct VehicleInputs {
    double throttle{0}; // 0..1
    double brake{0};    // 0..1
    double steer{0};    // -1..1 (right positive)
    double retarder{0}; // 0..1 hydraulic retarder level (driven-axle drag)
    bool reverse{false}; // request reverse gear (drivetrain handles engagement)
    bool diffLock{false}; // engage lockable driven-axle differentials (6-DOF)
    bool enableAbs{true};
    bool enableTc{true};
};

struct VehicleState {
    double time{0};

    // World pose
    double x{0}, y{0}, yaw{0};

    // Body-frame planar velocity (SAE: x forward, y right, yaw rate right+)
    double u{0}, v{0}, r{0};

    // Terrain coupling (Phase 2): slope angle [rad] (>0 climbing, set by the
    // world adapter from Jolt raycasts) and per-axle surface mu override
    // (0 = use VehicleParams::muSurface).
    double slopeAngle{0};
    double muAxle[2]{0, 0};
    double roadLoadDelta[2]{0, 0}; // dynamic axle load from sampled road excitation [N]
    // Phase 7.3: surface rolling-resistance scale (1 = VehicleParams value,
    // i.e. asphalt reference). Set by the world adapter from the lane
    // surface; stepVehicle multiplies rolling resistance by it.
    double rollResistScale{1.0};

    // Last-step accelerations (used for quasi-static load transfer)
    double ax{0}, ay{0};

    // Per-axle wheel spin [rad/s] (front=0 free rolling, rear=1 driven)
    double omega[2]{0, 0};
    double steerAngle{0}; // road-wheel angle [rad], rate-limited

    DrivetrainState drivetrain{};
    TireThermalState thermal[2]{};

    // Blow-out bookkeeping: which side blew (0 none, -1 left, +1 right)
    int blownSide[2]{0, 0};

    // Last-step tire outputs (for telemetry + thermal power feedback)
    double tireFx[2]{0, 0};
    double tireFy[2]{0, 0};
    double lastFxMax[2]{0, 0}; // friction ellipse axis (for ABS/TC torque caps)
    double lastKappa[2]{0, 0};
    double lastAlpha[2]{0, 0};
    double lastFz[2]{0, 0};
    double asymMoment[2]{0, 0};

    SlipControllerState abs[2]{};
    SlipControllerState tc{};

    // Phase 8 wear & fade: per-axle tread/pad wear + disc temperature, and
    // engine wear (all [0,1] except brakeTempC). Degrades grip, brake
    // torque and engine torque as they accumulate - see wear_model.hpp.
    WearState wear{};

    int blowoutEvents{0};
};

VehicleState makeVehicleState(const VehicleParams& p);

// One fixed simulation step. Never call with variable dt - feed through
// core::FixedStepClock so runs are deterministic and replayable.
void stepVehicle(const VehicleParams& p, VehicleState& s,
                 const VehicleInputs& in, double dt);

// Stable 64-bit state fingerprint (FNV-1a over key double bits). Equal hashes
// across two runs of the same schedule prove bit-identical replay; the hash is
// platform-local by design (see docs/ARCHITECTURE.md "Determinism policy").
inline std::uint64_t vehicleStateHash(const VehicleState& s) {
    return core::hashDoubles({
        s.time, s.x, s.y, s.yaw, s.u, s.v, s.r, s.ax, s.ay,
        s.omega[0], s.omega[1], s.steerAngle,
        s.drivetrain.rpm, static_cast<double>(s.drivetrain.gear),
        s.lastKappa[0], s.lastKappa[1], s.lastAlpha[0], s.lastAlpha[1],
        s.lastFz[0], s.lastFz[1],
        s.tireFx[0], s.tireFx[1], s.tireFy[0], s.tireFy[1],
        s.lastFxMax[0], s.lastFxMax[1],
        s.thermal[0].tempC, s.thermal[1].tempC,
        s.thermal[0].pressureKPa, s.thermal[1].pressureKPa,
        s.thermal[0].blown ? 1.0 : 0.0, s.thermal[1].blown ? 1.0 : 0.0,
        static_cast<double>(s.blownSide[0]), static_cast<double>(s.blownSide[1]),
        s.wear.axles[0].tireWear, s.wear.axles[1].tireWear,
        s.wear.axles[0].padWear, s.wear.axles[1].padWear,
        s.wear.axles[0].brakeTempC, s.wear.axles[1].brakeTempC,
        s.wear.engineWear,
    });
}

} // namespace aura::sim
