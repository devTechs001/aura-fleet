#pragma once
// ABS / traction-control slip controllers: hysteretic bang-bang regulators
// that modulate brake or drive torque so wheel slip tracks a target. The GDD
// requires these to be toggleable for a "raw" driving experience - disabling
// them simply bypasses modulation (and lets wheels lock/spin freely).
#include <algorithm>

namespace aura::sim {

struct SlipControllerState {
    double scale{1.0}; // applied torque multiplier [0..1]
    bool active{false};
};

inline double updateAbs(SlipControllerState& st, double slip, double target,
                        double band, double dt, bool engaged) {
    if (!engaged) {
        st.scale = 1.0;
        st.active = false;
        return st.scale;
    }
    if (slip > target + band) {
        st.scale -= 25.0 * dt; // shed brake torque fast
    } else if (slip < target - band) {
        st.scale += 25.0 * dt; // restore brake torque
    }
    st.scale = std::clamp(st.scale, 0.0, 1.0);
    st.active = st.scale < 0.98;
    return st.scale;
}

inline double updateTc(SlipControllerState& st, double slip, double target,
                       double band, double dt, bool engaged) {
    if (!engaged) {
        st.scale = 1.0;
        st.active = false;
        return st.scale;
    }
    if (slip > target + band) {
        st.scale -= 12.0 * dt; // cut drive torque fast
    } else if (slip < target - band) {
        st.scale += 12.0 * dt;
    }
    st.scale = std::clamp(st.scale, 0.0, 1.0);
    st.active = st.scale < 0.98;
    return st.scale;
}

} // namespace aura::sim
