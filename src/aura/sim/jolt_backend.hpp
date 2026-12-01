#pragma once
// Jolt-backed world services (Phase 2 + 3): static terrain strips +
// deterministic downward raycast queries, and since Phase 3 DYNAMIC rigid
// bodies (6-DOF chassis: forces at points, point velocities, pose readback).
// Jolt is the world/geometry/6-DOF authority; the tire, thermal, ABS/TC and
// drivetrain authority stays in AuraSim. Jolt types never leak: this header
// speaks doubles only and World implements the engine-agnostic IChassisWorld.
//
// Conventions: Jolt world is Y-up, the terrain strip runs along +X, lateral
// is Z (+Z = left). All query inputs/outputs are in world (Jolt) coordinates.
#include <cmath>
#include <memory>
#include <vector>

#include "aura/sim/chassis_6dof.hpp"

namespace aura::sim::jolt {

struct PatchSpec {
    double x0{0}, y0{0};   // segment start (x along strip, y height)
    double x1{0}, y1{0};   // segment end
    double width{10.0};    // lateral extent (z)
    double zCenter{0.0};   // lateral strip center (side-by-side strips / mu split)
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

class World : public IChassisWorld {
public:
    explicit World(JoltEnv& env);
    ~World();

    World(const World&) = delete;
    World& operator=(const World&) = delete;

    void addPatch(const PatchSpec& patch);  // queued until build()
    // Static obstacle box (wall) for crash scenarios: top surface at height,
    // footprint [x-halfX, x+halfX] x [zCenter-halfZ, zCenter+halfZ].
    void addWall(double x, double zCenter, double halfX, double halfZ,
                 double height, double mu = 0.8);
    void build();                           // materializes static bodies
    // Impacts recorded for one body during the last step (drains the buffer).
    std::vector<ImpactRecord> drainImpacts(int bodyId);

    // Straight-down raycast from (x, yStart, z). Returns the closest hit.
    // ignoreBodyId: exclude a dynamic body (the chassis under the wheels).
    GroundHit raycastDown(double x, double yStart, double z, double maxDist,
                          int ignoreBodyId = -1) const;

    // Convenience: ground height directly below (x, z), or false when open.
    bool groundHeight(double x, double z, double maxDist, double& outY) const;

    // --- IChassisWorld (Phase 3: dynamic 6-DOF chassis bodies) -------------
    int createDynamicBody(const ChassisBodySpec& spec) override;
    BodyState getBodyState(int id) const override;
    Vec3 pointVelocity(int id, double x, double y, double z) const override;
    void addForceAtPoint(int id, double fx, double fy, double fz,
                         double px, double py, double pz) override;
    void setLinearVelocity(int id, double vx, double vy, double vz) override;
    jolt::GroundHit raycastDownIgnore(int ignoreId, double x, double yStart,
                                      double z, double maxDist) const override;
    void step(double dt) override;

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
