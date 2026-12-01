#pragma once
// Phase 3: dynamic 6-DOF chassis on Jolt. The chassis is a real rigid body
// (Jolt = pose/gravity/inertia authority); AuraSim stays the tire, thermal,
// ABS/TC and drivetrain authority - now PER WHEEL. Wheels are raycast
// (kinematic suspension): each 1 kHz step
//   * raycast down from the suspension attach point (ignoring own body)
//   * spring / damper / anti-roll-bar force along the body-up axis
//   * per-wheel tire forces (evalTire: Pacejka + load sensitivity + Kamm +
//     thermal + blow-out) applied AT THE CONTACT POINT (lateral tire force
//     below the CG is what physically rolls and ultimately flips the body)
//   * per-wheel spin DOF driven by drive/brake torque minus the tire reaction
// Rollover, brake dive, per-wheel load transfer and asymmetric blow-out pull
// all EMERGE - nothing is scripted.
//
// The engine-agnostic layers never see a Jolt type: this header defines the
// IChassisWorld interface (doubles only) that aura_jolt implements on top of
// sim::jolt::World. Conventions (matching sim::jolt::World): Y-up, +X forward,
// +Z lateral-LEFT. Planar-style state conventions: yaw left-positive,
// roll lean-left-positive, pitch nose-up-positive, v left-positive.
#include <array>

#include "aura/sim/vehicle_sim.hpp"

// Forward declaration: the interface returns the Jolt-free ground-hit struct
// by value (the complete type arrives via jolt_backend.hpp in the .cpp).
namespace aura::sim::jolt {
struct GroundHit;
}

namespace aura::sim {

// Per-corner kinematic suspension (independent left/right wheels).
struct SuspensionParams {
    double stiffnessNPerM{520e3};   // spring, per corner
    double dampingNsPerM{34e3};     // damper, per corner
    double restLengthM{0.55};       // attach -> ground at zero compression
    double travelM{0.20};           // usable compression before bump stop
    double bumpStiffnessNPerM{1.0e6};
    double antiRollNPerM{120e3};    // ARB: force = k * (z_this - z_other)
    double toeDeg{0.0};             // static toe-in (+) per axle
    double camberDeg{0.0};          // static camber per axle
    double camberDegPerM{0.0};      // kinematic camber per compression
};

struct ChassisParams {
    VehicleParams vehicle;      // tires (per axle), brakes, drivetrain, ABS/TC
    double cgHeightM{1.10};     // body CG above ground (box center)
    double bodyLengthM{7.0};    // collision proxy box
    double bodyHeightM{1.30};   // proxy box height (bottom at underside)
    double undersideClearanceM{0.45}; // box bottom above ground
    SuspensionParams susp[2];   // [0] front axle, [1] rear axle
};

// Abstract physics-world services the 6-DOF step needs (doubles only; the
// Jolt-backed implementation lives in aura_jolt and never leaks Jolt types).
struct ChassisBodySpec {
    double halfX{3.5}, halfY{0.65}, halfZ{1.2}; // proxy box (fwd, up, left)
    double mass{19000.0};
    double inertiaRoll{19000.0};  // about forward axis (x)
    double inertiaPitch{86000.0}; // about lateral axis (z)
    double inertiaYaw{120000.0};  // about up axis (y)
    double x{0}, y{1.10}, z{0};
    double yaw{0};        // Jolt convention: rotation about +Y
    double vx{0}, vy{0}, vz{0};
    double friction{0.55};
};

struct Vec3 {
    double x{0}, y{0}, z{0};
};

class IChassisWorld {
public:
    virtual ~IChassisWorld() = default;

    virtual int createDynamicBody(const ChassisBodySpec& spec) = 0;
    // Pose + velocities of a body (quaternion + world-space vectors).
    struct BodyState {
        double x, y, z;
        double qx, qy, qz, qw;
        double vx, vy, vz;
        double wx, wy, wz; // angular velocity, world axes
    };
    virtual BodyState getBodyState(int id) const = 0;
    virtual Vec3 pointVelocity(int id, double x, double y, double z) const = 0;
    virtual void addForceAtPoint(int id, double fx, double fy, double fz,
                                 double px, double py, double pz) = 0;
    virtual void setLinearVelocity(int id, double vx, double vy, double vz) = 0;
    // Downward raycast, optionally ignoring one body (the chassis itself).
    virtual jolt::GroundHit raycastDownIgnore(int ignoreId, double x,
                                              double yStart, double z,
                                              double maxDist) const = 0;
    virtual void step(double dt) = 0;
};

// Wheel order everywhere: 0 = front-left, 1 = front-right,
// 2 = rear-left, 3 = rear-right. side(i): +1 left, -1 right.
inline int chassisAxle(int i) { return i < 2 ? 0 : 1; }
inline double chassisSide(int i) { return (i % 2 == 0) ? 1.0 : -1.0; }

struct Chassis6dofState {
    int bodyId{-1};
    double time{0};
    double steerAngle{0}; // rad, right-positive (planar convention)
    DrivetrainState drivetrain{};

    // Pose (planar-style conventions; yaw/roll/pitch in rad).
    double x{0}, y{0}, z{0};
    double yaw{0}, roll{0}, pitch{0}; // yaw left-positive, roll lean-right-positive, pitch nose-up
    double u{0}, v{0};        // CG velocity: forward / left, body frame
    double p{0}, q{0}, r{0};  // body rates: roll / pitch / yaw (r left-positive)

    // Per-wheel state.
    std::array<double, 4> omega{};
    std::array<double, 4> suspZ{};
    std::array<double, 4> suspF{};
    std::array<double, 4> Fz{};
    std::array<double, 4> kappa{};
    std::array<double, 4> alpha{};
    std::array<double, 4> tireFx{};
    std::array<double, 4> tireFy{};
    std::array<double, 4> lastFxMax{};
    std::array<bool, 4> contact{};
    std::array<TireThermalState, 4> thermal{};
    std::array<bool, 4> blown{};
    int blowoutEvents{0};
    std::array<SlipControllerState, 4> abs{};
    std::array<SlipControllerState, 2> tc{}; // driven (rear) wheels only

    int rolloverEvents{0};   // body tilt past the rollover angle (edge-counted)
    bool beyondPrev{false};
};

// Truck-sensible chassis geometry/suspension derived from a planar preset.
ChassisParams defaultChassis(const VehicleParams& v);
// Same, riding on a cargo body whose CG sits high (loaded box body) - the
// published rollover-threshold regime.
ChassisParams loadedBoxChassis(const VehicleParams& v);

Chassis6dofState makeChassis6dofState(const ChassisParams& p, IChassisWorld& world,
                                      double u0 = 0.0);

// One fixed 1 kHz step. Deterministic.
void stepChassis6dof(const ChassisParams& p, Chassis6dofState& s,
                     IChassisWorld& world, const VehicleInputs& in, double dt);

// Static per-wheel loads (front pair = m*g*b/L split, rear = m*g*a/L).
void staticWheelLoads(const ChassisParams& p, std::array<double, 4>& out);

} // namespace aura::sim
