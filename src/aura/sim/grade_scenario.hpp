#pragma once
// Grade-drive scenario (Phase 2): drives an AuraSim vehicle over a Jolt
// terrain strip (flat -> climb -> plateau -> descent -> runout) using real
// raycast slope + per-axle surface mu. This is the gradeability/descent
// validation harness: the truck must climb 6% under power and hold a safe
// terminal speed downhill on engine brake alone, slower with the retarder.
#include <vector>

#include "aura/sim/jolt_backend.hpp"
#include "aura/sim/vehicle_sim.hpp"

namespace aura::sim {

struct GradeSegment {
    double length; // meters along the strip
    double grade;  // rise/run (0.06 = 6% climb, -0.06 = descent)
    double mu{0.85};
};

struct GradeDriveOptions {
    double accelSeconds{10.0}; // full throttle on the initial flat
    double retarderLevel{0.0}; // 0..1 applied during coast/descent
    double duration{150.0};    // total simulated time [s]
};

struct GradeMetrics {
    bool reachedCrest{false};
    double crestTime{-1};
    double minClimbSpeedKmh{1e9};   // slowest point while climbing
    double maxSpeedAfterCrestKmh{0};
    double descentTerminalKmh{-1};  // mean speed over the last 40% of descent
    double endSpeedKmh{0};
    double endX{0};
    int shifts{0};
};

// Canonical Phase-2 validation profile:
// flat 120 m | climb 100 m @ 6% | plateau 60 m | descent 160 m @ -6% | runout 80 m
std::vector<GradeSegment> defaultGradeProfile();

// Jolt terrain patches for a segment list (starting at x=0, height=startHeight).
std::vector<jolt::PatchSpec> gradePatchSpecs(const std::vector<GradeSegment>& segments,
                                             double startHeight = 0.0, double width = 10.0);

// Cumulative start x of segment idx (used by drivers/tests to locate zones).
double gradeSegmentStartX(const std::vector<GradeSegment>& segments, std::size_t idx);

GradeMetrics runGradeScenario(const VehicleParams& vehicle,
                              const std::vector<GradeSegment>& segments,
                              const GradeDriveOptions& opts);

} // namespace aura::sim
