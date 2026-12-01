#pragma once
// Vehicle configuration: data-driven definitions of the fleet. Every truck or
// coach in the GDD roster maps to one of these parameter sets (plus visuals
// later); nothing in the simulation hardcodes a specific vehicle.
//
// Frame: SAE-style planar model - x forward, y to the right, yaw positive to
// the right. Axle 0 = front (steered), axle 1 = rear (driven) for Phase 0.
#include "aura/sim/drivetrain.hpp"
#include "aura/sim/tire_model.hpp"
#include "aura/sim/tire_thermal.hpp"

namespace aura::sim {

// Per-vehicle audio flavour (Phase 7.6): the shell's sound engine reads
// these to shape the layered engine model (firing frequency from cylinder
// count, turbo layer presence, exhaust timbre scale).
struct AudioFlavour {
    int cylinders{6};        // firing events per 2 revolutions
    bool turbo{false};       // turbo whine layer present
    double exhaustNote{1.0}; // exhaust timbre scale (0.5 deep .. 1.5 raspy)
};

struct VehicleParams {
    // Chassis
    double mass{19000.0};   // kg
    double Iz{120000.0};    // yaw inertia kg*m^2
    double a{3.2};          // CG -> front axle [m]
    double b{2.0};          // CG -> rear axle [m]
    double hcg{1.1};        // CG height [m] (drives load transfer)
    double trackWidth{2.5}; // [m] (drives lateral transfer / blow-out asymmetry)

    // Wheels & brakes
    double wheelRadius{0.52};    // m
    double wheelInertia{15.0};   // per wheel kg*m^2
    double brakeTorqueFront{42000.0}; // max brake torque at front axle [Nm]
    double brakeTorqueRear{38000.0};  // max brake torque at rear axle [Nm]

    // Resistances & steering
    double CdA{7.0};
    double rollResist{0.006};
    double maxSteerAngle{0.75}; // rad
    double steerRate{2.0};      // rad/s steering wheel rate limit

    // Surface & safety systems
    double muSurface{0.85};
    double absSlipTarget{0.10};
    double absSlipBand{0.06};
    double tcSlipTarget{0.12};
    double tcSlipBand{0.06};

    TireParams tires[2];
    ThermalParams thermal[2];
    DrivetrainParams drivetrain;
    AudioFlavour audio; // per-vehicle sound flavour (Phase 7.6)
};

// Fleet presets (GDD section 3). Truck: 4x2 rigid ~19 t, 10-speed, ~380 kW.
VehicleParams defaultRigidTruck();
// Coach: ~18 t intercity coach, 8-speed, tuned for passenger comfort.
VehicleParams defaultCoach();

} // namespace aura::sim
