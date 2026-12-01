#pragma once
// Jolt-backed world services (Phase 2): static terrain strips + deterministic
// downward raycast queries. Jolt is the *world/geometry authority*; the
// vehicle dynamics remain in AuraSim (planar model receives slope + surface
// mu from these queries). Dynamic chassis bodies arrive in Phase 3.
//
// Conventions: Jolt world is Y-up, the terrain strip runs along +X, lateral
// is Z. All query inputs/outputs are in world (Jolt) coordinates.
#include <cmath>
#include <memory>
#include <vector>

namespace aura::sim::jolt {

struct PatchSpec {
    double x0{0}, y0{0};   // segment start (x along strip, y height)
    double x1{0}, y1{0};   // segment end
    double width{10.0};    // lateral extent (z)
    double thickness{2.0}; // box thickness below the surface
    double mu{0.85};       // surface friction for AuraSim
};

struct GroundHit {
    bool hit{false};
    double distance{0};        // ray origin -> surface [m]
    double normalX{0}, normalY{1}, normalZ{0};
    double mu{0};              // patch surface friction
};

// RAII Jolt environment: registers allocator/factory/types once per instance.
// Create one per process (or per scenario) and keep it alive while World lives.
class JoltEnv {
public:
    JoltEnv();
    ~JoltEnv();

    JoltEnv(const JoltEnv&) = delete;
    JoltEnv& operator=(const JoltEnv&) = delete;
};

class World {
public:
    explicit World(JoltEnv& env);
    ~World();

    World(const World&) = delete;
    World& operator=(const World&) = delete;

    void addPatch(const PatchSpec& patch);  // queued until build()
    void build();                           // materializes static bodies

    // Straight-down raycast from (x, yStart, z). Returns the closest hit.
    GroundHit raycastDown(double x, double yStart, double z, double maxDist) const;

    // Convenience: ground height directly below (x, z), or false when open.
    bool groundHeight(double x, double z, double maxDist, double& outY) const;

    std::size_t patchCount() const { return patches_.size(); }

private:
    std::vector<PatchSpec> patches_;
    struct Impl;
    std::unique_ptr<Impl> impl_;
};

// slope angle [rad] from a surface normal; positive = climbing along +X.
inline double slopeFromNormal(double nx, double ny) {
    // Normal of a slope theta is (-sin(theta), cos(theta)); atan2 recovers theta.
    return std::atan2(-nx, ny);
}

} // namespace aura::sim::jolt
