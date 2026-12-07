#pragma once
// Drivetrain: torque-curve diesel engine + manual-pattern automatic gearbox
// (class shifted by an auto-shift policy with hysteresis), engine braking and
// a simple clutch model (torque cut during shifts, creep-less at standstill).
//
// GDD targets covered here: programmable torque/horsepower curves, manual or
// automatic transmissions (Eaton Fuller 9/13-speed style ratio sets), engine
// retarder behavior comes later via the brake module.
#include <utility>
#include <vector>

namespace aura::sim {

struct DrivetrainParams {
    double idleRpm{600.0};
    double maxRpm{2300.0};
    double shiftUpRpm{1850.0};   // upshift threshold (full-throttle bias)
    double shiftDownRpm{1150.0}; // downshift threshold
    // Mercedes GO 250-8 PowerShift programs: the Economy program shifts
    // earlier than the Comfort map (researched shift-pattern behavior).
    // Factors apply to the base thresholds in ShiftProgram::Economy only.
    double shiftUpEcoFactor{0.88};   // E-program upshift threshold scale
    double shiftDownEcoFactor{0.90}; // E-program downshift threshold scale
    double shiftTime{0.5};       // clutch-open shift duration [s]
    double shiftDecisionGuard{0.8}; // no new shift decision right after one
    double engineBrakeNm{900.0}; // engine braking torque at max rpm [Nm]
    double retarderMaxNm{0.0};   // hydraulic retarder torque at wheels [Nm]
    double reverseRatio{14.0};
    double finalDrive{3.55};
    double efficiency{0.92};

    std::vector<double> gearRatios{
        13.8, 9.6, 7.0, 5.1, 3.7, 2.7, 2.0, 1.5, 1.13, 0.86};

    // (rpm, Nm) knots, ascending in rpm.
    std::vector<std::pair<double, double>> torqueCurve{
        {600, 1300}, {800, 1900}, {1000, 2300}, {1200, 2450}, {1400, 2450},
        {1600, 2100}, {1900, 1900}, {2100, 1700}, {2300, 1100}};
};

// PowerShift-style shift programs (Mercedes GO 250-8 automated manual):
// Economy runs early upshifts; Comfort is the standard map; Manual holds
// driver-selected gears — the AMT still forces the redline upshift and the
// overspeed safety net, exactly like the real gearbox protection.
enum class ShiftProgram : int { Economy = 0, Comfort = 1, Manual = 2 };

struct DrivetrainState {
    int gear{1};          // 1..N forward, 0 neutral (reverse is Phase 3)
    int shiftMode{1};     // ShiftProgram: 0 E, 1 C, 2 M (Comfort default)
    double rpm{600.0};
    double wheelTorque{0}; // torque delivered to the driven axle this step [Nm]
    double shiftTimer{0};
    double decisionGuard{0}; // cooldown after a shift; prevents up/down flapping
    bool shifting{false};
    int shifts{0};
};

// Interpolated engine torque [Nm] at (rpm, throttle 0..1). Zero above max rpm.
// drivenAxleOmega: driven (rear) axle - may carry tire slip (wheelspin).
// roadAxleOmega:   ROAD-speed-referenced omega (u / wheelRadius). Wheel
//                  omegas both carry slip (driven spins on launch, free
//                  front oscillates under drive) and must not drive gear
//                  decisions; used for the
//                  redline check so wheelspin can never force a false upshift.
// ... reverse: when `reverse` is set the gearbox drops to a single reverse
// ratio (no auto-shifting); torque and engine braking flip sign accordingly.
// slopeAngle:      terrain slope [rad] (>0 climbing) - drives the hill-descent
//                  gear selection (coasting downhill downshifts into the
//                  braking band like a real AMT's engine-brake management).
double sampleTorqueCurve(const DrivetrainParams& p, double rpm);
double engineTorque(const DrivetrainParams& p, double rpm, double throttle);

void stepDrivetrain(const DrivetrainParams& p, DrivetrainState& st,
                    double drivenAxleOmega, double roadAxleOmega,
                    double throttle, double slopeAngle, bool reverse, double dt);

} // namespace aura::sim
