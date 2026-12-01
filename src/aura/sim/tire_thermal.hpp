#pragma once
// Tire thermal + inflation model: this is what makes GDD hazards (blow-outs,
// pressure-sensitive grip) physics rather than scripts.
//
//   * Slip energy (longitudinal + lateral) heats the tire carcass.
//   * Ideal-gas coupling: pressure follows temperature.
//   * Exceeding the pressure or temperature threshold triggers a blow-out:
//     grip collapses, pressure leaks off, rolling resistance jumps.
//   * Under/over-inflation shifts grip away from the ideal pressure.
namespace aura::sim {

struct ThermalParams {
    double ambientC{25.0};
    double optimalC{85.0};     // temperature with peak grip
    double windowC{45.0};      // half-width of the grip window
    double heatEfficiency{0.10}; // fraction of slip power entering the tire
    double thermalMassJPerK{110000.0}; // per axle (2 tires), J/K
    double coolingWPerK{260.0};        // convective cooling coefficient
    double basePressureKPa{850.0};     // cold inflation pressure (8.5 bar)
    double baseTempC{25.0};            // reference temperature for base pressure
    double blowoutPressureKPa{1450.0};
    double blowoutTempC{230.0};
    double muMinAfterBlow{0.35}; // fraction of grip retained after a blow-out
};

struct TireThermalState {
    double tempC{25.0};
    double pressureKPa{850.0};
    bool blown{false};
};

struct ThermalOutput {
    double tempFactor{1.0};     // grip multiplier from temperature
    double pressureFactor{1.0}; // grip multiplier from inflation deviation
    bool justBlew{false};
};

ThermalOutput stepThermal(const ThermalParams& p, TireThermalState& st,
                          double slipPowerW, double dt);

// Ideal-gas pressure [kPa] expected at temperature T for the given params.
double idealPressureKPa(const ThermalParams& p, double tempC);

} // namespace aura::sim
