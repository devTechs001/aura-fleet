#pragma once
// Interactive cockpit v1 (GDD section 5) - the REAL mechanics, simulation-side.
// The presentation shell renders/binds these states (door hinges, window
// glass, wiper armatures, dashboard lamps); this module owns the states,
// their rate limits, their interlocks and their physical effects:
//   * doors: open fraction; an ajar door INTERLOCKS the drivetrain (throttle
//     rejected + warning lamp) - as on real trucks
//   * windows: open fraction; feeds cabin wind noise into the audio model
//   * wipers: off / 1 / 2 / 3, manual or auto (auto derives level from rain)
//   * handbrake: brake-floor effect through VehicleInputs
//   * lights: state + dash indicator (beam rendering is shell-side)
// Deterministic, headless-tested; consumed by the job system + bridge.
#include "aura/sim/vehicle_sim.hpp"

namespace aura::world {

struct Weather;

struct CockpitCommands {
    // Requested changes (shell/UI or driver actions).
    // Targets LATCH until replaced (-1 = keep current); toggles are EDGE
    // events consumed by each step (call clearToggles() after stepping).
    double doorLeftTarget{-1.0};   // -1 = no change, else 0..1 (open fraction)
    double doorRightTarget{-1.0};
    double windowLeftTarget{-1.0}; // -1 = no change, else 0..1 (open fraction)
    double windowRightTarget{-1.0};
    int wiperTarget{-1};           // -1 = no change, else 0..3
    bool wiperAuto{false};         // auto mode follows the rain intensity
    bool toggleLights{false};
    bool toggleHandbrake{false};

    void clearToggles() {
        toggleLights = false;
        toggleHandbrake = false;
        wiperAuto = false;
    }
};

// Live motion context for the ePBC automations (electronic Park Brake
// Control, Mercedes ePBC + column-shifter auto-Park semantics). Passed to
// stepCockpit; nullptr keeps the historical no-automation behavior.
struct CockpitMotion {
    double speedMs{0.0};   // longitudinal speed
    double throttle{0.0};  // RAW driver throttle request (before brake floor)
    double brake{0.0};     // RAW driver brake request (Auto-Hold trigger)
    int gear{1};           // 0 = neutral, 1..N forward, -1 reverse
};

struct CockpitState {
    double doorLeft{0.0};    // 0 closed .. 1 fully open (animated by slew)
    double doorRight{0.0};
    double windowLeft{0.0};
    double windowRight{0.0};
    int wiper{0};            // 0 off, 1 intermittent, 2 slow, 3 fast
    bool wiperAutoMode{true};
    bool lightsOn{false};       // manual switch
    bool lightsAuto{true};      // auto-headlights enabled (default)
    bool lightsOnEffective{false}; // manual OR auto (darkness) - the real
                                   // lamp state, fed to the dashboard
    bool handbrake{true};    // parked at spawn: handbrake pulled
    // ePBC (Mercedes electronic Park Brake Control): the park brake applies
    // itself at a standstill and releases on a move-off request (drive or
    // reverse gear + throttle). Neutral free-rev never releases it. A manual
    // toggle always takes ownership and disables the automatic state.
    bool epbcAuto{true};       // automation armed (default, as on the coach)
    bool epbcApplied{false};   // THIS application came from the automation
    double epbcStandstillS{0.0}; // accumulated standstill time
};

struct CockpitView {
    bool doorAjarLeft{false};   // beyond the interlock threshold
    bool doorAjarRight{false};
    bool anyDoorAjar() const { return doorAjarLeft || doorAjarRight; }
};

// Slew the animated states toward their targets, resolve auto wiper from the
// rain intensity, run the ePBC park-brake automations when `motion` is
// supplied, return the derived view (interlocks etc.).
CockpitView stepCockpit(CockpitState& c, const CockpitCommands& cmds,
                        const Weather& weather, double dt,
                        const CockpitMotion* motion = nullptr);

// Apply cockpit effects to the vehicle inputs: an ajar door zeroes the
// throttle (drive interlock); the handbrake imposes a graduated brake floor
// (firm park hold at a standstill, progressive drag while creeping). Call
// BEFORE stepVehicle. Neutral keeps the brake floor but permits free-rev
// throttle; an ajar door still inhibits it. Returns the modified inputs.
sim::VehicleInputs applyCockpitToInputs(const CockpitState& c,
                                        const CockpitView& view,
                                        const sim::VehicleInputs& in,
                                        double speedMs = 0.0, bool neutral = false);

// Dashboard v1: everything a gauge cluster needs, derived from sim + cockpit.
struct Dashboard {
    double speedKmh{0};
    double rpm{0};
    int gear{1};
    double fuelFrac{1.0};     // filled by the job system each step
    bool doorAjar{false};
    bool lightsOn{false};
    bool handbrakeOn{false};
    int wiper{0};
    bool blownFront{false};
    bool blownRear{false};
    bool engineWarning{false}; // job system sets on low fuel
    bool serviceDue{false};    // engine bay below service threshold
    bool hoodOpen{false};      // body part state (dashboard + shell)
    int garagePart{-1};        // active mechanic session part (−1 = idle)
    double garageProgress{0.0};
    int shiftMode{1};          // PowerShift program: 0 E, 1 C, 2 M
    bool epbcActive{false};    // automatic park-brake application in effect
    bool epbcArmed{true};      // ePBC automation armed (vs manual-only)
};

Dashboard computeDashboard(const sim::VehicleState& st,
                           const CockpitState& c,
                           const CockpitView& view);

} // namespace aura::world
