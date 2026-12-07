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
// Axle configurations: 4x2 (2 axles), 6x2 (front steer + drive + tag) and
// 8x4 (double steer + twin drive) share one engine: per-axle layout entries
// (position, steered, driven, lockable) and 2*axleCount wheels in axle-major
// order (axle 0 L/R, axle 1 L/R, ...). A driven axle with diff lock engaged
// couples its left/right wheel speeds (mean after integration) and TC acts on
// the axle-mean slip.
//
// The engine-agnostic layers never see a Jolt type: this header defines the
// IChassisWorld interface (doubles only) that aura_jolt implements on top of
// sim::jolt::World. Conventions (matching sim::jolt::World): Y-up, +X forward,
// +Z lateral-LEFT. Planar-style state conventions: yaw left-positive,
// roll lean-left-positive, pitch nose-up-positive, v left-positive.
#include <array>
#include <vector>

#include "aura/sim/vehicle_sim.hpp"

// Forward declaration: the interface returns the Jolt-free ground-hit struct
// by value (the complete type arrives via jolt_backend.hpp in the .cpp).
namespace aura::sim::jolt {
struct GroundHit;
}

namespace aura::sim {

constexpr int kMaxAxles = 4;                     // 8x4 double-steer twin-drive
constexpr int kMaxWheels = 2 * kMaxAxles;        // wheel index = axle*2 + side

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

// One axle of the chassis layout. Positions are offsets from the body CG
// (forward +); wheels sit at +/- half track on the axle centerline.
struct AxleParams {
    double xM{0.0};                 // axle centerline offset from CG
    bool steered{false};            // follows the steer input
    bool driven{false};             // receives drive torque + retarder drag
    bool diffLockable{false};       // differential can be locked (driven only)
    double brakeTorquePerWheel{120e3}; // at full pedal, per wheel
    int tireSet{1};                 // 0 = steer-tire params, 1 = drive-tire
    SuspensionParams susp;
};

struct ChassisParams {
    VehicleParams vehicle;      // tires (per tireSet), brakes, drivetrain, ABS/TC
    double cgHeightM{1.10};     // body CG above ground (box center)
    double bodyLengthM{7.0};    // collision proxy box
    double bodyHeightM{1.30};   // proxy box height (bottom at underside)
    double undersideClearanceM{0.45}; // box bottom above ground
    int axleCount{2};           // 2 (4x2) .. 4 (8x4)
    AxleParams axles[kMaxAxles];
};

// One chassis-vs-world impact (contact created during the last step).
// speed = |closing speed along the contact normal|; velocity is the
// PRE-IMPULSE relative velocity of the chassis at the contact point (world
// axes) - what the damage model classifies front/side/rear hits with.
struct ImpactRecord {
    int bodyId{-1};
    double x{0}, y{0}, z{0};               // contact point (world)
    double speed{0};                       // closing speed [m/s]
    double vx{0}, vy{0}, vz{0};            // relative velocity at point (world)
    double nx{0}, ny{0}, nz{0};            // contact normal (world)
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

    // Chassis-vs-world impacts recorded during the last step (drains).
    virtual std::vector<ImpactRecord> drainImpacts(int bodyId) = 0;
};

// Wheel order everywhere (axle-major): axle 0 left = 0, axle 0 right = 1,
// axle 1 left = 2, ... For 4x2: 0 = FL, 1 = FR, 2 = RL, 3 = RR.
// side(i): +1 left, -1 right; axle(i): i / 2.
inline int chassisAxle(int i) { return i / 2; }
inline double chassisSide(int i) { return (i % 2 == 0) ? 1.0 : -1.0; }

// Component damage, 0 = healthy .. 1 = wrecked (v1 scalar per component).
// Impacts map to components by severity (closing speed) and hit location
// (front / side / rear from the pre-impact contact velocity in body frame);
// damaged components degrade handling (see stepChassis6dof).
struct DamageState {
    double engine{0};    // torque derate
    double cooling{0};   // creeps engine damage up over time (v1 overheat)
    double steering{0};  // reduced max lock + constant pull
    double structure{0}; // aggregate body/structural damage
    std::array<double, kMaxAxles> suspPerAxle{};   // spring/damper/ARB derate
    std::array<double, kMaxAxles> brakesPerAxle{}; // brake torque derate
    int impactEvents{0}; // crashes with severity > 0.05
};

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

    // Per-wheel state (first 2*axleCount entries used).
    std::array<double, kMaxWheels> omega{};
    std::array<double, kMaxWheels> suspZ{};
    std::array<double, kMaxWheels> suspF{};
    std::array<double, kMaxWheels> Fz{};
    std::array<double, kMaxWheels> kappa{};
    std::array<double, kMaxWheels> alpha{};
    std::array<double, kMaxWheels> tireFx{};
    std::array<double, kMaxWheels> tireFy{};
    std::array<double, kMaxWheels> lastFxMax{};
    std::array<bool, kMaxWheels> contact{};
    std::array<TireThermalState, kMaxWheels> thermal{};
    std::array<bool, kMaxWheels> blown{};
    int blowoutEvents{0};
    std::array<SlipControllerState, kMaxWheels> abs{};
    std::array<SlipControllerState, kMaxWheels> tc{}; // driven wheels only

    int rolloverEvents{0};   // body tilt past the rollover angle (edge-counted)
    bool beyondPrev{false};

    DamageState damage;      // crash-derived component damage (v1)

    // Phase 8 wear & fade (per axle: tread/pad wear + disc temperature, plus
    // engine wear). Shared mechanics with the planar model - wear_model.hpp.
    WearState wear{};
};

// Truck-sensible chassis geometry/suspension derived from a planar preset.
ChassisParams defaultChassis(const VehicleParams& v);
// Same, riding on a cargo body whose CG sits high (loaded box body) - the
// published rollover-threshold regime.
ChassisParams loadedBoxChassis(const VehicleParams& v);
// 6x2 rigid: front steer + drive + tag (dead) axle, ~26 t European layout.
ChassisParams rigid6x2Chassis(const VehicleParams& v);
// 8x4 rigid: double steer + twin drive, ~32 t heavy hauler layout.
ChassisParams rigid8x4Chassis(const VehicleParams& v);

Chassis6dofState makeChassis6dofState(const ChassisParams& p, IChassisWorld& world,
                                      double u0 = 0.0);

// One fixed 1 kHz step. Deterministic.
void stepChassis6dof(const ChassisParams& p, Chassis6dofState& s,
                     IChassisWorld& world, const VehicleInputs& in, double dt);

// Static per-wheel loads at rest: closed-form affine-compression solution
// F_axle = k * m*g * (C - x*B) / (A*C - B^2) with A = sum k, B = sum k*x,
// C = sum k*x^2 over axle positions. Exact for any axle count on flat ground
// (reduces to the geometric split for 2 axles; compression is affine in x
// because raycast suspensions take their compression from the body pose).
void staticWheelLoads(const ChassisParams& p, std::array<double, kMaxWheels>& out);

} // namespace aura::sim
