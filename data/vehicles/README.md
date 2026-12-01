# Vehicle Definitions

Each `.json` file here is a data-driven vehicle (GDD roster entry). The loader
(`src/aura/rt/vehicle_defs.cpp`) validates every field and fills
`sim::VehicleParams`; omitted optional fields fall back to struct defaults.

## Schema (v1)

| Section | Keys | Required |
|---|---|---|
| top | `name`, `class` (truck\|coach\|bus\|car), `description` | name, class |
| `chassis` | `massKg`, `yawInertiaKgM2`, `cgToFrontAxleM`, `cgToRearAxleM`, `cgHeightM`, `trackWidthM` | mass, cg distances |
| `wheels` | `radiusM`, `inertiaKgM2`, `brakeTorqueFrontNm`, `brakeTorqueRearNm` | brake torques |
| `resistances` | `dragAreaCdA`, `rollingResistance` | — |
| `steering` | `maxAngleDeg`, `rateDegPerS` (SI-converted internally) | — |
| `surface` | `mu` | — |
| `safety` | `absSlipTarget`, `absSlipBand`, `tcSlipTarget`, `tcSlipBand` | — |
| `tires.front` / `tires.rear` | Pacejka `stiffnessFactorBx/Cx/Ex/By/Cy/Ey`, `peakMuLongitudinal`, `peakMuLateral`, `nominalLoadN`, `loadSensitivity` | `nominalLoadN` when section present |
| `thermal.front` / `thermal.rear` | temps, heat/cooling, pressures, blow-out thresholds (`...C` = degrees Celsius) | — |
| `drivetrain` | rpm thresholds, `gearRatios` (descending, 1st first), `torqueCurve` ([rpm, Nm] ascending), `finalDrive`, `efficiency`, ... | gearRatios, torqueCurve, idleRpm, maxRpm, finalDrive |

Cross-field checks: shift thresholds ordered below the governor, blow-out
thresholds above nominal states, ratios strictly descending.

## Adding a vehicle

1. Copy `journey_midibus.json` (the minimal example - only `nominalLoadN`
   overrides in tires/thermal) and edit parameters.
2. `./build/aura_sim_cli vehicles` validates it and prints a summary.
3. Reference it from a scene in `data/scenes/` - no C++ changes required.
