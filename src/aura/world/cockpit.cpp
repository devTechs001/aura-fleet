#include "aura/world/cockpit.hpp"

#include "aura/world/daylight.hpp"

#include <algorithm>

#include "aura/world/weather.hpp"

namespace aura::world {
namespace {
constexpr double kDoorSlew = 0.35;   // fraction/s (power door ~3 s full span)
constexpr double kWindowSlew = 0.50; // fraction/s
constexpr double kAjarThreshold = 0.05;
} // namespace

CockpitView stepCockpit(CockpitState& c, const CockpitCommands& cmds,
                        const Weather& weather, double dt,
                        const CockpitMotion* motion) {
    if (cmds.doorLeftTarget >= 0.0) {
        c.doorLeft = std::clamp(
            c.doorLeft +
                std::clamp(cmds.doorLeftTarget - c.doorLeft, -kDoorSlew * dt,
                           kDoorSlew * dt),
            0.0, 1.0);
    }
    if (cmds.doorRightTarget >= 0.0) {
        c.doorRight = std::clamp(
            c.doorRight +
                std::clamp(cmds.doorRightTarget - c.doorRight, -kDoorSlew * dt,
                           kDoorSlew * dt),
            0.0, 1.0);
    }
    if (cmds.windowLeftTarget >= 0.0) {
        c.windowLeft = std::clamp(
            c.windowLeft +
                std::clamp(cmds.windowLeftTarget - c.windowLeft,
                           -kWindowSlew * dt, kWindowSlew * dt),
            0.0, 1.0);
    }
    if (cmds.windowRightTarget >= 0.0) {
        c.windowRight = std::clamp(
            c.windowRight +
                std::clamp(cmds.windowRightTarget - c.windowRight,
                           -kWindowSlew * dt, kWindowSlew * dt),
            0.0, 1.0);
    }
    if (cmds.wiperTarget >= 0) {
        c.wiper = std::clamp(cmds.wiperTarget, 0, 3);
        c.wiperAutoMode = false;
    }
    if (cmds.wiperAuto) {
        c.wiperAutoMode = true;
    }
    if (c.wiperAutoMode) {
        // Auto wiper: level from rain intensity (hysteresis-free v1).
        const double r = weather.rain01;
        c.wiper = r <= 0.02 ? 0 : (r < 0.35 ? 1 : (r < 0.7 ? 2 : 3));
    }
    if (cmds.toggleLights) c.lightsOn = !c.lightsOn;
    // Approximate automatic lights: darkness or dense fog enables lamps.
    // The effective state drives the dashboard and shell light meshes.
    c.lightsOnEffective = c.lightsOn ||
                          (c.lightsAuto && (weather.darkness01 > kHeadlightAuto ||
                                            weather.fog01 > 0.5));
    if (cmds.toggleHandbrake) {
        // Manual pull/release takes ownership: the ePBC never fights the
        // driver's own switch.
        c.handbrake = !c.handbrake;
        c.epbcApplied = false;
        c.epbcStandstillS = 0.0;
    }
    // ePBC (Mercedes electronic Park Brake Control + column-shifter
    // auto-Park): applies at a standstill, releases on a move-off request.
    if (motion && c.epbcAuto) {
        const bool standstill = std::fabs(motion->speedMs) < 0.05;
        if (standstill) {
            c.epbcStandstillS += dt;
            // Auto-Hold cadence (Mercedes ePBC): with the service brake held
            // at the stop the park brake takes over within 0.1 s; unassisted
            // (flat ground, creep-less clutch) it latches after 0.4 s of
            // genuine standstill. On a grade the brake-held path is the one
            // a real driver uses - unassisted the coach keeps rolling and
            // there is no standstill to latch on.
            const double confirmS = motion->brake > 0.1 ? 0.1 : 0.4;
            if (c.epbcStandstillS >= confirmS && !c.handbrake) {
                c.handbrake = true;
                c.epbcApplied = true;
            }
        } else {
            c.epbcStandstillS = 0.0;
        }
        // Move-off: engaged gear + throttle intent releases the automatic
        // application (the drive-brake floor in applyCockpitToInputs never
        // deadlocks because the RAW request is judged here first). Neutral
        // free-rev keeps the hold — no axle torque path means no move-off.
        if (c.epbcApplied && motion->throttle > 0.12 && motion->gear != 0) {
            c.handbrake = false;
            c.epbcApplied = false;
            c.epbcStandstillS = 0.0;
        }
    }

    CockpitView view;
    view.doorAjarLeft = c.doorLeft > kAjarThreshold;
    view.doorAjarRight = c.doorRight > kAjarThreshold;
    return view;
}

sim::VehicleInputs applyCockpitToInputs(const CockpitState& c,
                                        const CockpitView& view,
                                        const sim::VehicleInputs& in,
                                        double speedMs, bool neutral) {
    sim::VehicleInputs out = in;
    if (view.anyDoorAjar()) {
        out.throttle = 0.0; // drive interlock with an ajar door
    }
    if (c.handbrake) {
        // Graduated parking brake (Phase 9.7): a real spring/park brake holds
        // firm at a standstill and drags progressively while creeping —
        // pulling it at speed slows the coach without an instant stop.
        const double absU = std::fabs(speedMs);
        const double floor = absU < 0.3 ? 0.70 // firm park hold
                                        : 0.35 +
                                              0.20 * std::clamp(
                                                         absU / 8.0, 0.0,
                                                         1.0);
        out.brake = std::max(out.brake, floor);
        // Neutral has no axle torque path: allow a parked engine check.
        // Ajar-door inhibition above still applies.
        if (!neutral) out.throttle = std::min(out.throttle, 0.15);
    }
    return out;
}

Dashboard computeDashboard(const sim::VehicleState& st, const CockpitState& c,
                           const CockpitView& view) {
    Dashboard d;
    d.speedKmh = st.u * 3.6;
    // Tacho ceiling: wheelspin over-revs the drivetrain-linked rpm well past
    // the governor band; no real cluster needle goes there.
    d.rpm = std::min(st.drivetrain.rpm, 2600.0);
    d.gear = st.drivetrain.gear;
    d.doorAjar = view.anyDoorAjar();
    d.lightsOn = c.lightsOnEffective || c.lightsOn;
    d.handbrakeOn = c.handbrake;
    d.wiper = c.wiper;
    d.blownFront = st.thermal[0].blown;
    d.blownRear = st.thermal[1].blown;
    d.shiftMode = st.drivetrain.shiftMode;
    d.epbcActive = c.epbcApplied;
    d.epbcArmed = c.epbcAuto;
    return d;
}

} // namespace aura::world
