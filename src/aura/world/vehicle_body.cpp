#include "aura/world/vehicle_body.hpp"

#include <algorithm>
#include <cmath>

namespace aura::world {

BodyView stepBody(BodyState& body, const BodyCommands& cmds,
                  const Weather& weather, double distanceM, double dt) {
    for (int i = 0; i < kBodyPartCount; ++i) {
        if (cmds.toggles[i]) {
            body.open[i] = body.open[i] >= 0.5 ? 0.0 : 1.0;
        } else if (cmds.targets[i] >= 0.0) {
            const double target = std::clamp(cmds.targets[i], 0.0, 1.0);
            const double maxStep = kBodySlew[i] * std::max(dt, 0.0);
            body.open[i] += std::clamp(target - body.open[i], -maxStep, maxStep);
        }
    }
    // Dirt: dust when dry, mud when wet, accumulated per meter driven.
    if (distanceM > 0.0) {
        const double perMeter = weather.rain01 > 0.02
                                    ? kMudPerMeter * weather.rain01 +
                                          kDustPerMeter * (1.0 - weather.rain01)
                                    : kDustPerMeter;
        body.dirt = std::clamp(body.dirt + perMeter * distanceM, 0.0, 1.0);
    }
    BodyView v;
    v.maxOpen = 0.0;
    for (int i = 0; i < kBodyPartCount; ++i) {
        v.maxOpen = std::max(v.maxOpen, body.open[i]);
    }
    v.hoodOpen = body.open[static_cast<int>(BodyPart::Hood)] >= kBodyOpenThreshold;
    return v;
}

double computeBodyDragFactor(const BodyState& body) {
    // An open hood ruins the cab aerodynamics; a filthy body adds skin drag.
    return 1.0 + 0.85 * body.open[static_cast<int>(BodyPart::Hood)] +
           0.30 * body.dirt;
}

} // namespace aura::world
