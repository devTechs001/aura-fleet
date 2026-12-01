#pragma once
// Weather state shared by the world/AI layers and the simulation.
// v1: rain intensity 0..1 multiplies surface friction; the same multiplier
// reaches the physics through VehicleState::muAxle, so wet braking distances
// GROW through the tire model (never hard-coded stop distances).
namespace aura::world {

struct Weather {
    double rain01{0.0}; // 0 = dry, 1 = pouring

    double muMultiplier() const { return 1.0 - 0.35 * rain01; }
    // Drivers trade speed for grip: target-speed factor at full rain.
    double speedFactor() const { return 1.0 - 0.20 * rain01; }
};

} // namespace aura::world
