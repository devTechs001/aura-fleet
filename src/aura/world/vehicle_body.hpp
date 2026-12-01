#pragma once
// Phase 7 (Bodies & World Fidelity) slice 1: real vehicle BODY mechanics,
// sim-side first-class. The shell animates whatever these state machines
// produce; all interlocks/effects are headless-tested here.
//
// Parts: hood (bonnet), boot (rear box), fuel flap, battery cover — each an
// open fraction 0..1 with its own slew limit (a truck hood is heavy).
// Dirt: the body accumulates dust (dry driving) and mud (wet driving);
// the wash zone cleans it. Dirt + an open hood add aerodynamic drag.
// Paint: data-driven per-vehicle style (name, RGB, metallic, roughness)
// consumed by the shell for materials.
#include <string>

#include "aura/world/weather.hpp"

namespace aura::world {

enum class BodyPart { Hood, Boot, FuelFlap, BatteryCover, Count };

constexpr int kBodyPartCount = static_cast<int>(BodyPart::Count);

struct BodyStyle {
    std::string paintName{"Fleet Orange"};
    int paintRgb[3]{232, 161, 58};
    double metallic{0.15};  // shell material parameter
    double roughness{0.55}; // shell material parameter
};

struct BodyState {
    double open[kBodyPartCount]{0.0, 0.0, 0.0, 0.0}; // per part 0..1
    double dirt{0.0};                                // 0 clean .. 1 filthy
    BodyStyle style;
};

// Targets LATCH until replaced (−1 = keep); toggles are edge-consumed via
// clearToggles() (same protocol as the cockpit).
struct BodyCommands {
    double targets[kBodyPartCount]{-1.0, -1.0, -1.0, -1.0};
    bool toggles[kBodyPartCount]{false, false, false, false};

    void clearToggles() {
        for (bool& t : toggles) t = false;
    }
};

struct BodyView {
    bool hoodOpen{false};  // open >= 0.95
    double maxOpen{0.0};
};

// Slew limits per part (fraction per second) — a truck hood is slow.
constexpr double kBodySlew[kBodyPartCount] = {0.25, 0.40, 0.60, 0.50};
constexpr double kBodyOpenThreshold = 0.95;

// Dirt accumulation per meter driven: dry roads dust the body, wet roads
// mud it (mud wins when it rains). Tuned so a delivery loop shows visible
// dirt and a wash resets it.
constexpr double kDustPerMeter = 0.000006;
constexpr double kMudPerMeter = 0.000020;

BodyView stepBody(BodyState& body, const BodyCommands& cmds,
                  const Weather& weather, double distanceM, double dt);

// Aerodynamic drag multiplier from hood-open + dirt (multiplies CdA).
double computeBodyDragFactor(const BodyState& body);

} // namespace aura::world
