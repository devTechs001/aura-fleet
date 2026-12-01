#include "aura/sim/grade_scenario.hpp"

#include <algorithm>
#include <cmath>

#include "aura/core/fixed_step.hpp"

namespace aura::sim {

namespace {
constexpr double kG = 9.81;
constexpr double kSimHz = 1000.0;
constexpr double kRayFromY = 500.0;
constexpr double kRayMaxDist = 520.0;
} // namespace

std::vector<GradeSegment> defaultGradeProfile() {
    return {
        {120.0, 0.0, 0.85},   // approach flat
        {100.0, 0.06, 0.85},  // 6% climb
        {60.0, 0.0, 0.85},    // crest plateau
        {160.0, -0.06, 0.85}, // 6% descent
        {80.0, 0.0, 0.85},    // runout flat
    };
}

std::vector<jolt::PatchSpec> gradePatchSpecs(const std::vector<GradeSegment>& segments,
                                             double startHeight, double width) {
    std::vector<jolt::PatchSpec> patches;
    double x = 0.0;
    double y = startHeight;
    for (const GradeSegment& s : segments) {
        jolt::PatchSpec p;
        p.x0 = x;
        p.y0 = y;
        p.x1 = x + s.length;
        p.y1 = y + s.grade * s.length;
        p.width = width;
        p.mu = s.mu;
        patches.push_back(p);
        x = p.x1;
        y = p.y1;
    }
    return patches;
}

double gradeSegmentStartX(const std::vector<GradeSegment>& segments, std::size_t idx) {
    double x = 0.0;
    for (std::size_t i = 0; i < idx && i < segments.size(); ++i) x += segments[i].length;
    return x;
}

GradeMetrics runGradeScenario(const VehicleParams& vehicle,
                              const std::vector<GradeSegment>& segments,
                              const GradeDriveOptions& opts) {
    GradeMetrics m;

    // Locate the climb and descent zones from the segment list.
    double crestX = -1.0, climbX0 = -1.0;
    double descentX0 = -1.0, descentX1 = -1.0;
    {
        double x = 0.0;
        for (const GradeSegment& s : segments) {
            const double x1 = x + s.length;
            if (s.grade > 0.005) {
                if (climbX0 < 0.0) climbX0 = x;
                crestX = x1;
            }
            if (s.grade < -0.005) {
                if (descentX0 < 0.0) descentX0 = x;
                descentX1 = x1;
            }
            x = x1;
        }
    }
    const double terminalWindow0 = descentX0 + 0.6 * (descentX1 - descentX0);

    jolt::JoltEnv env;
    jolt::World world(env);
    for (const jolt::PatchSpec& p : gradePatchSpecs(segments)) world.addPatch(p);
    world.build();

    VehicleState st = makeVehicleState(vehicle);
    core::FixedStepClock clock(kSimHz);

    double terminalAccum = 0.0;
    long terminalSteps = 0;

    for (double t = 0.0; t < opts.duration; t += 1.0 / 60.0) {
        clock.advance(1.0 / 60.0);
        clock.tick([&](double dt) {
            // Terrain queries (Jolt): slope at CG + per-axle surface mu.
            const jolt::GroundHit cg = world.raycastDown(st.x, kRayFromY, 0.0, kRayMaxDist);
            st.slopeAngle = cg.hit ? jolt::slopeFromNormal(cg.normalX, cg.normalY) : 0.0;
            const jolt::GroundHit front = world.raycastDown(st.x + vehicle.a, kRayFromY, 0.0, kRayMaxDist);
            const jolt::GroundHit rear = world.raycastDown(st.x - vehicle.b, kRayFromY, 0.0, kRayMaxDist);
            st.muAxle[0] = front.hit ? front.mu : 0.0;
            st.muAxle[1] = rear.hit ? rear.mu : 0.0;

            VehicleInputs in;
            in.enableAbs = true;
            in.enableTc = true;
            if (t < opts.accelSeconds) {
                in.throttle = 1.0; // approach
            } else if (!m.reachedCrest && st.x < crestX) {
                in.throttle = 1.0; // keep climbing under full power
                if (st.x >= climbX0) {
                    m.minClimbSpeedKmh = std::min(m.minClimbSpeedKmh, st.u * 3.6);
                }
            } else {
                // Coast over the plateau/descent/runout: engine brake and
                // (optionally) the retarder only.
                m.reachedCrest = m.reachedCrest || st.x >= crestX;
                in.throttle = 0.0;
                in.brake = 0.0;
                in.retarder = opts.retarderLevel;
                m.maxSpeedAfterCrestKmh = std::max(m.maxSpeedAfterCrestKmh, st.u * 3.6);
                if (st.x >= terminalWindow0 && st.x <= descentX1) {
                    terminalAccum += st.u * 3.6;
                    ++terminalSteps;
                }
            }

            stepVehicle(vehicle, st, in, dt);
        });
    }

    m.descentTerminalKmh = terminalSteps > 0 ? terminalAccum / terminalSteps : -1.0;
    m.endSpeedKmh = st.u * 3.6;
    m.endX = st.x;
    m.shifts = st.drivetrain.shifts;
    return m;
}

} // namespace aura::sim
