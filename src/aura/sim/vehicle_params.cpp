#include "aura/sim/vehicle_params.hpp"

namespace aura::sim {

VehicleParams defaultRigidTruck() {
    VehicleParams p;
    p.mass = 19000.0;
    p.Iz = 120000.0;
    p.a = 3.2;
    p.b = 2.0;
    p.hcg = 1.1;
    p.trackWidth = 2.5;
    p.wheelRadius = 0.52;
    p.wheelInertia = 15.0;
    p.brakeTorqueFront = 42000.0;
    p.brakeTorqueRear = 38000.0;
    p.CdA = 7.0;
    p.rollResist = 0.006;
    p.maxSteerAngle = 0.75;
    p.steerRate = 2.0;
    p.muSurface = 0.85;

    // Front axle (~72 kN static) and rear axle (~115 kN static) nominal loads.
    p.tires[0].Fz0 = 71760.0;
    p.tires[1].Fz0 = 114712.0;

    // Rear axle runs hotter (driven + doubled braking share on grades).
    p.thermal[0].thermalMassJPerK = 110000.0;
    p.thermal[1].thermalMassJPerK = 120000.0;

    p.drivetrain = DrivetrainParams{}; // 10-speed, ~380 kW diesel as declared
    return p;
}

VehicleParams defaultCoach() {
    VehicleParams p;
    p.mass = 18000.0;
    p.Iz = 150000.0;
    p.a = 4.0;
    p.b = 2.0;
    p.hcg = 1.3;
    p.trackWidth = 2.4;
    p.wheelRadius = 0.50;
    p.wheelInertia = 12.0;
    p.brakeTorqueFront = 40000.0;
    p.brakeTorqueRear = 40000.0;
    p.CdA = 7.5;
    p.rollResist = 0.007;
    p.maxSteerAngle = 0.65;
    p.steerRate = 1.6;
    p.muSurface = 0.85;

    p.tires[0].Fz0 = 72000.0;
    p.tires[1].Fz0 = 105000.0;

    // Coach drivetrain: 8-speed, flatter curve, higher revving.
    p.drivetrain.gearRatios = {9.0, 6.5, 4.7, 3.4, 2.5, 1.85, 1.35, 1.0};
    p.drivetrain.torqueCurve = {
        {600, 1100}, {900, 1700}, {1200, 2000}, {1500, 2050},
        {1800, 1950}, {2100, 1700}, {2400, 1300}, {2600, 1000}};
    p.drivetrain.maxRpm = 2600.0;
    p.drivetrain.shiftUpRpm = 2100.0;
    p.drivetrain.shiftDownRpm = 1250.0;
    p.drivetrain.finalDrive = 4.88;
    p.drivetrain.engineBrakeNm = 700.0;
    return p;
}

} // namespace aura::sim
