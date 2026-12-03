#include "aura/world/traffic_ai.hpp"

#include <algorithm>
#include <cmath>

namespace aura::world {
namespace {

double wrapAngle(double a) {
    while (a > M_PI) a -= 2.0 * M_PI;
    while (a < -M_PI) a += 2.0 * M_PI;
    return a;
}

// Forward distance from s to a target arclength further along the same lane
// (for open lanes the controller transitions instead of measuring past the
// end, so only same-lane targets appear here).
double forwardDist(double sFrom, double sTo, double length, bool closed) {
    double d = sTo - sFrom;
    if (closed && d < 0) d += length;
    return d;
}

} // namespace

void stepTrafficAgent(const RoadNetwork& net, const Weather& weather,
                      const TrafficAiTuning& tune,
                      const std::vector<TrafficAgentView>& views, int myIndex,
                      const sim::VehicleParams& p, sim::VehicleState& st,
                      TrafficAgentState& agent, double t, double dt) {
    const TrafficAgentView& me = views[static_cast<std::size_t>(myIndex)];
    const Lane& lane = net.lane(agent.lane);

    // --- 1. locate ourselves on the lane (cached projection) --------------
    // Progress integrates at road speed; the O(stations) projection runs at
    // 10 Hz to correct drift (keeps 1 kHz stepping cheap and deterministic).
    agent.s += std::max(st.u, 0.0) * dt;
    agent.reprojTimer += dt;
    if (!agent.initialized || agent.reprojTimer >= 0.10) {
        agent.reprojTimer = 0.0;
        LaneProjection proj = net.projectToLane(agent.lane, st.x, st.y);
        // Lane transition on chained open lanes: when the vehicle physically
        // sits closer to the next lane's centerline than to ours (the open
        // projection clamps at the end, so progress alone cannot detect the
        // crossing), follow the `next` edge.
        bool switched = false;
        if (!lane.closed && !lane.next.empty()) {
            const LaneProjection projNext = net.projectToLane(
                lane.next[static_cast<std::size_t>(0)], st.x, st.y);
            if (projNext.distance + 1.0 < proj.distance) {
                const int nextLane = lane.next[static_cast<std::size_t>(0)];
                agent.lane = nextLane;
                agent.s = projNext.s;
                agent.lateral = projNext.lateral;
                ++agent.laneSwitches;
                switched = true;
            }
        }
        if (!switched) {
            agent.s = proj.s;
            agent.lateral = proj.lateral;
        }
        agent.initialized = true;
    }

    // --- 2. speed target ---------------------------------------------------
    double target = lane.speedLimit * weather.speedFactor();
    double uNow = std::max(st.u, 0.0);

    // Car following: nearest same-lane leader ahead.
    double leaderGap = 1e30, leaderU = 0.0;
    for (std::size_t i = 0; i < views.size(); ++i) {
        if (static_cast<int>(i) == myIndex) continue;
        const TrafficAgentView& other = views[i];
        if (other.lane != agent.lane) continue;
        const double ds = forwardDist(agent.s, other.s, lane.length, lane.closed);
        if (ds <= 0.0 || ds > 150.0) continue;
        const double gap = ds - other.length;
        if (gap < leaderGap) {
            leaderGap = gap;
            leaderU = other.u;
        }
    }
    if (leaderGap < 1e29) {
        const double desired =
            std::max(tune.minGapM, uNow * tune.headwayS);
        const double room = leaderGap - desired;
        const double vAllow =
            room >= 0.0 ? leaderU + std::sqrt(2.0 * tune.comfortDecel * room)
                        : leaderU + room / 1.0;
        target = std::min(target, std::max(vAllow, 0.0));
    }

    // Signalized stop lines ahead: treat as a stationary leader when the
    // light is red, or amber when we can still stop comfortably.
    bool emergencyBrake = false;
    for (const StopLine& stop : lane.stops) {
        const auto phase = net.lights.empty()
                               ? TrafficLightGroup::Phase::Green
                               : net.lights[static_cast<std::size_t>(stop.group)]
                                     .phase(t);
        // Violation bookkeeping: edge-count "past the line while red".
        const double d = stop.s - agent.s;
        const bool pastWhileRed =
            phase == TrafficLightGroup::Phase::Red && d < -0.5 && uNow > 1.5;
        if (pastWhileRed && !agent.pastRedLine) ++agent.redViolations;
        agent.pastRedLine =
            phase == TrafficLightGroup::Phase::Red && d < -0.5;
        if (d < 0.0 || d > 130.0) continue;
        const bool mustStop =
            phase == TrafficLightGroup::Phase::Red ||
            (phase == TrafficLightGroup::Phase::Amber &&
             uNow * uNow / (2.0 * tune.amberStopDecel) <= d);
        if (!mustStop) continue;
        const double room = d - 2.0; // stop 2 m before the line
        const double vAllow = room >= 0.0
                                  ? std::sqrt(2.0 * tune.comfortDecel * room)
                                  : 0.0;
        target = std::min(target, vAllow);
        // Emergency cover: running out of room means full brakes now - the
        // P-brake alone lags the sqrt profile and rolls through short stops.
        if (room < uNow * 1.0) {
            emergencyBrake = true;
        }
    }

    // --- 3. throttle / brake from the speed error --------------------------
    sim::VehicleInputs in;
    const double err = target - uNow;
    if (err > 0.3) {
        in.throttle = std::clamp(err * tune.speedGain, 0.0, 1.0);
    } else if (err < -0.2) {
        in.brake = std::clamp(-err * tune.brakeGain, 0.0, 1.0);
    }
    if (emergencyBrake) {
        in.throttle = 0.0;
        in.brake = 1.0;
    }
    if (target < 0.3 && uNow < 0.5) {
        in.throttle = 0.0;
        in.brake = 1.0; // hold at the stop line
    }

    // --- 4. pure-pursuit + Stanley sub-lane steering -----------------------
    // Lookahead scales with speed; clamp so city speeds keep a stable point.
    const double lookahead = std::clamp(6.0 + 0.9 * uNow, 8.0, 45.0);
    double sTarget = agent.s + lookahead;
    int targetLane = agent.lane;
    const Lane& tl = net.lane(targetLane);
    if (tl.closed && tl.length > 1.0) {
        sTarget = std::fmod(sTarget, tl.length);
        if (sTarget < 0.0) sTarget += tl.length;
    } else if (!tl.closed && sTarget > tl.length && !tl.next.empty()) {
        sTarget -= tl.length;
        targetLane = tl.next[static_cast<std::size_t>(0)];
    }
    const LaneSample cur =
        net.sampleLane(agent.lane, std::clamp(agent.s, 0.0, tl.length));
    const LaneSample aim = net.sampleLane(targetLane, sTarget);
    // Half-arc chord heading eliminates the 2x curve over-steer that caused
    // AI vehicles to cut across the median on tight bends, while the cross-
    // track Stanley term locks onto agent.lateralTarget.
    const double chordHeading =
        cur.heading + 0.5 * wrapAngle(aim.heading - cur.heading);
    const double latErr = agent.lateral - agent.lateralTarget;
    const double alpha =
        wrapAngle(chordHeading - st.yaw) +
        std::atan(-1.35 * tune.lateralGain * latErr /
                  std::max(lookahead, 1.0));
    const double L = p.a + p.b;
    const double delta =
        std::atan2(2.0 * L * std::sin(alpha), lookahead);
    in.steer = std::clamp(delta / p.maxSteerAngle, -1.0, 1.0);

    // --- 5. surface mu + rolling resistance from the lane + weather ---------
    // Phase 7.3: the effective surface blends the lane's base type with retained moisture
    // (dirt flips to mud); friction via muAxle, rolling resistance via
    // rollResistScale — the tire model does the rest.
    const SurfacePoint surf = effectiveSurface(lane, weather.surfaceWetness01);
    st.muAxle[0] = surf.mu;
    st.muAxle[1] = surf.mu;
    st.rollResistScale = surf.rollScale;

    sim::stepVehicle(p, st, in, dt);
}

} // namespace aura::world
