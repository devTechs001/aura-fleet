#pragma once
// Phase 7.8 (Vehicle body fidelity, bus/coach first): the declarative BODY
// RIG — casing, panels, doors, mirrors, luggage holds, wheels, windscreen,
// cabin screens, dashboard instruments, engine placement — each part anchored
// at a REAL attachment point (hinge/latch/arm/bolted/welded/bonded) in the
// body frame. The shell builds/poses meshes from this data; the sim owns the
// mechanical state (folds, latches, impact damage) headless-tested here.
//
// Body frame (planar convention): +x forward from the rear bumper, y LEFT
// across the axles. Footprints (w, h) are the part's size in that plane.
// All fractions slew at part-specific rates; latches hold until replaced
// (the same protocol as body/cockpit commands).
#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

namespace aura::world {

enum class RigKind {
    Panel,      // casing segment (roof/side/rear sheets)
    Door,       // passenger or cab door (hinged_front/rear or sliding)
    Mirror,     // exterior mirror on an arm
    Hold,       // luggage hold / side locker (latched)
    Wheel,      // tyre + rim position (bolted hub)
    Windscreen, // bonded glazing
    Screen,     // cabin display (infotainment / CCTV monitor)
};

constexpr int kRigKindCount = 7;

inline const char* rigKindName(RigKind k) {
    switch (k) {
    case RigKind::Panel: return "panel";
    case RigKind::Door: return "door";
    case RigKind::Mirror: return "mirror";
    case RigKind::Hold: return "hold";
    case RigKind::Wheel: return "wheel";
    case RigKind::Windscreen: return "windscreen";
    case RigKind::Screen: return "screen";
    }
    return "panel";
}

struct RigPart {
    RigKind kind{RigKind::Panel};
    std::string name;
    // Attachment point + footprint in the body frame.
    double x{0.0}, y{0.0};      // anchor (centre) position
    double w{0.0}, h{0.0};      // footprint (along x, along y)
    std::string attach{"bolted"}; // bolted|welded|hinged_front|hinged_rear|
                                  // sliding|latched|arm|bonded
    std::string material{"painted"}; // painted|glass|rubber|alu_polished|
                                     // fabric|chrome|plastic|matte_black
    // Mechanical state (sim-owned).
    double state{0.0};  // door/hold open fraction, mirror fold, crack level
    bool broken{false}; // impact result (mirrors shatter, panels dent)
};

struct VehicleRig {
    // Casing (shell) dimensions + visual/interior/dashboard architecture.
    double length{10.5}, width{2.5}, height{3.0};
    std::string casing{"generic"};        // exterior body/cab casing id
    std::string axleLayout{"4x2"};        // 4x2 | 6x2 | 6x4 | 8x4
    std::string cabinFlavour{"standard"}; // passenger/cab interior flavour id
    std::string dashFlavour{"standard"};  // cockpit instrument cluster id
    // Engine placement + mechanical architecture ("design" the shell models).
    std::string enginePosition{"front"}; // front|mid|rear|cab_over
    std::string engineModel{"D8 COMMON RAIL"};
    std::string engineConfig{"I6_turbodiesel"}; // I4_turbodiesel|I6_turbodiesel|V8_turbodiesel|I6_biturbo|V8_biturbo
    int engineCylinders{6};
    double engineDisplacementL{8.9};
    std::string chassisType{"ladder_heavy"}; // ladder_heavy|integral_spaceframe|low_floor_portal|ladder_light|unibody_subframe|crane_carrier_box
    std::string suspensionType{"parabolic_leaf_air"}; // parabolic_leaf_air|full_air_ecass|leaf_heavy_duty|double_wishbone_air|coil_live_axle|hydropneumatic
    std::string hornStyle{"air_chime"};     // hadley_train_triple|scania_twin_pneumatic|mercedes_dual_disc|isuzu_safari_air|marco_melodic_fanfare|industrial_klaxon|air_chime
    std::string engineVoice{"euro6_i6"};    // om470_i6|scania_v8|scania_dc13|isuzu_di|volvo_d11|man_d26|cummins_isl|amg_m177_v8|mb_m256_i6|vintage_om352|euro6_i6
    std::string brakeVoice{"ebs_pneumatic"}; // knorr_ebs_aquatarder|wabco_retarder|isuzu_exhaust_brake|zf_intarder|hydraulic_brembo|vintage_air_drum|ebs_pneumatic
    int seats{2}; // buses/coaches: passenger capacity
    // Dashboard cluster instruments (left to right), for the shell cluster.
    std::vector<std::string> instruments{"speedo", "tach", "fuel"};
    std::vector<RigPart> parts;
    // Mirror fold latch (0 deployed .. 1 folded): the rocker sets the target,
    // every mirror slews toward it (one pass cannot flip twice).
    double mirrorFoldTarget{0.0};
    bool foldLatchArmed{false}; // edge guard while the command stays held

    int countKind(RigKind k) const {
        int n = 0;
        for (const RigPart& p : parts)
            if (p.kind == k) ++n;
        return n;
    }

    double shellRadius() const {
        return 0.5 * std::sqrt(length * length + width * width);
    }
};

// Commands: holds latch until replaced (-1 = keep), mirrors toggle on edge.
struct RigCommands {
    double holdTarget[4]{-1.0, -1.0, -1.0, -1.0}; // by hold order
    bool toggleMirrorFold{false};

    void clearToggles() { toggleMirrorFold = false; }
};

// Slew rates (fraction per second): holds drop on gas struts, mirrors fold
// electrically.
constexpr double kHoldSlew = 0.90;
constexpr double kMirrorFoldSlew = 0.80;

struct RigView {
    double holdOpen[4]{0.0, 0.0, 0.0, 0.0};
    double mirrorFold{0.0}; // 0 deployed .. 1 folded (all mirrors move as
                            //  a set — the switch is a single rocker)
    bool anyMirrorBroken{false};
    double crackLevel{0.0}; // windscreen: 0 clear, 1 shattered
};

// Step the rig mechanics (holds + mirror fold). Static parts carry no state.
inline RigView stepRig(VehicleRig& rig, const RigCommands& cmds, double dt) {
    RigView v;
    int holdIdx = 0;
    for (RigPart& p : rig.parts) {
        if (p.kind == RigKind::Hold && holdIdx < 4) {
            const double t = cmds.holdTarget[holdIdx];
            if (t >= 0.0) {
                const double d = t - p.state;
                p.state += std::clamp(d, -kHoldSlew * dt, kHoldSlew * dt);
            }
            v.holdOpen[holdIdx] = p.state;
            ++holdIdx;
        } else if (p.kind == RigKind::Mirror) {
            // Edge-guarded latch: the rocker flips the target once per press
            // even when the command persists across substeps.
            if (cmds.toggleMirrorFold && !rig.foldLatchArmed) {
                rig.mirrorFoldTarget =
                    rig.mirrorFoldTarget > 0.5 ? 0.0 : 1.0;
                rig.foldLatchArmed = true;
            } else if (!cmds.toggleMirrorFold) {
                rig.foldLatchArmed = false;
            }
            p.state += std::clamp(rig.mirrorFoldTarget - p.state,
                                  -kMirrorFoldSlew * dt, kMirrorFoldSlew * dt);
            v.mirrorFold = p.state;
            if (p.broken) v.anyMirrorBroken = true;
        } else if (p.kind == RigKind::Windscreen) {
            v.crackLevel = std::max(v.crackLevel, p.state);
        }
    }
    (void)dt; // slewing above is per-part within the loop
    return v;
}

// Impact response: tree/rail scrapes break the outermost mirror (alternating
// sides), crack the windscreen and dent the panels. Returns the damage
// severity 0..1 (0 = nothing broke, presentation may skip the sound).
inline double rigImpact(VehicleRig& rig, double speed) {
    const double severity = std::clamp(speed / 15.0, 0.15, 1.0);
    // Windscreen: crack steps toward shatter.
    for (RigPart& p : rig.parts)
        if (p.kind == RigKind::Windscreen)
            p.state = std::min(1.0, p.state + 0.35 * severity);
    // Mirrors: the first intact one breaks (one per impact).
    for (RigPart& p : rig.parts)
        if (p.kind == RigKind::Mirror && !p.broken) {
            p.broken = true;
            break;
        }
    // Panels: dent wear.
    for (RigPart& p : rig.parts)
        if (p.kind == RigKind::Panel)
            p.state = std::min(1.0, p.state + 0.10 * severity);
    return severity;
}

// Reset mechanical state (world load / wash & repair).
inline void rigReset(VehicleRig& rig) {
    for (RigPart& p : rig.parts) {
        if (p.kind == RigKind::Panel) p.state = 0.0;
        if (p.kind == RigKind::Mirror) p.state = rig.mirrorFoldTarget = 0.0;
        p.broken = false;
    }
    rig.foldLatchArmed = false;
}

} // namespace aura::world
