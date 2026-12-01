#include "aura/sim/jolt_backend.hpp"

#include <cmath>

#include <Jolt/Jolt.h>
#include <Jolt/RegisterTypes.h>
#include <Jolt/Core/Factory.h>
#include <Jolt/Core/JobSystemSingleThreaded.h>
#include <Jolt/Core/TempAllocator.h>
#include <Jolt/Physics/PhysicsSettings.h>
#include <Jolt/Physics/PhysicsSystem.h>
#include <Jolt/Physics/Body/BodyCreationSettings.h>
#include <Jolt/Physics/Body/BodyInterface.h>
#include <Jolt/Physics/Body/BodyLock.h>
#include <Jolt/Physics/Collision/CastResult.h>
#include <Jolt/Physics/Collision/RayCast.h>
#include <Jolt/Physics/Collision/Shape/BoxShape.h>
#include <Jolt/Physics/Collision/BroadPhase/BroadPhaseLayer.h>
#include <Jolt/Physics/Collision/ObjectLayer.h>

namespace aura::sim::jolt {

namespace {

// Minimal layer setup: one broadphase + one object layer for static terrain.
namespace Layers {
constexpr JPH::BroadPhaseLayer BP_STATIC{0};
constexpr JPH::ObjectLayer OBJ_STATIC{0};

class BPLayerInterface final : public JPH::BroadPhaseLayerInterface {
public:
    JPH::uint GetNumBroadPhaseLayers() const override { return 1; }
    JPH::BroadPhaseLayer GetBroadPhaseLayer(JPH::ObjectLayer layer) const override {
        (void)layer;
        return BP_STATIC;
    }
};

class ObjectVsBPLayerFilter final : public JPH::ObjectVsBroadPhaseLayerFilter {
public:
    bool ShouldCollide(JPH::ObjectLayer, JPH::BroadPhaseLayer) const override { return true; }
};

class ObjectLayerPairFilter final : public JPH::ObjectLayerPairFilter {
public:
    bool ShouldCollide(JPH::ObjectLayer, JPH::ObjectLayer) const override { return true; }
};

} // namespace Layers

} // namespace

// World::Impl must live in the namespace enclosing World (not an anonymous
// one), so it is declared after the helper layer classes above.
struct World::Impl {
    JPH::PhysicsSystem system;
    Layers::BPLayerInterface bpInterface;
    Layers::ObjectVsBPLayerFilter bpFilter;
    Layers::ObjectLayerPairFilter pairFilter;
    JPH::TempAllocatorMalloc tempAllocator;
    JPH::JobSystemSingleThreaded jobSystem{4};

    Impl() {
        system.Init(1024 /*max bodies*/, 0 /*body mutexes*/, 1024 /*body pairs*/,
                    256 /*contact constraints*/, bpInterface, bpFilter, pairFilter);
    }

    void flushBroadphase() {
        // Static-only world: one no-op physics step flushes pending broadphase
        // insertions so subsequent raycasts see every patch.
        system.Update(1.0f / 60.0f, 1, &tempAllocator, &jobSystem);
    }
};

JoltEnv::JoltEnv() {
    JPH::RegisterDefaultAllocator();
    JPH::Factory::sInstance = new JPH::Factory();
    JPH::RegisterTypes();
}

JoltEnv::~JoltEnv() {
    JPH::UnregisterTypes();
    delete JPH::Factory::sInstance;
    JPH::Factory::sInstance = nullptr;
}

World::World(JoltEnv& /*env*/) : impl_(std::make_unique<Impl>()) {}
World::~World() = default;

void World::addPatch(const PatchSpec& patch) { patches_.push_back(patch); }

void World::build() {
    JPH::BodyInterface& bi = impl_->system.GetBodyInterface();

    std::size_t index = 0;
    for (const PatchSpec& p : patches_) {
        const double dx = p.x1 - p.x0;
        const double dy = p.y1 - p.y0;
        const double len = std::sqrt(dx * dx + dy * dy);
        const double slope = std::atan2(dy, dx); // + = climbing along +X
        const double cosS = std::cos(slope);
        const double sinS = std::sin(slope);

        // Rotated box: local +Y is the surface normal. Half extents sized so
        // the top face covers the segment (plus a small seam margin).
        const double margin = 0.10;
        const JPH::Vec3 halfExtents{
            static_cast<float>(len * 0.5 / std::max(cosS, 0.5) + margin),
            static_cast<float>(p.thickness * 0.5),
            static_cast<float>(p.width * 0.5)};
        JPH::Ref<JPH::Shape> shape = new JPH::BoxShape(halfExtents, 0.02f);

        const double midX = p.x0 + dx * 0.5 + sinS * p.thickness * 0.5;
        const double midY = (p.y0 + p.y1) * 0.5 - cosS * p.thickness * 0.5;
        JPH::BodyCreationSettings bcs(
            shape, JPH::RVec3{static_cast<float>(midX), static_cast<float>(midY), 0.0f},
            JPH::Quat::sRotation(JPH::Vec3{0, 0, 1}, static_cast<float>(slope)),
            JPH::EMotionType::Static, Layers::OBJ_STATIC);
        bcs.mUserData = index; // patch index -> mu lookup on hit
        bi.CreateAndAddBody(bcs, JPH::EActivation::DontActivate);
        ++index;
    }
    impl_->flushBroadphase();
}

GroundHit World::raycastDown(double x, double yStart, double z, double maxDist) const {
    GroundHit out;
    const JPH::NarrowPhaseQuery& npq = impl_->system.GetNarrowPhaseQuery();
    JPH::RRayCast ray;
    ray.mOrigin = JPH::RVec3{static_cast<float>(x), static_cast<float>(yStart),
                             static_cast<float>(z)};
    ray.mDirection = JPH::Vec3{0.0f, static_cast<float>(-maxDist), 0.0f};
    JPH::RayCastResult hit;
    if (!npq.CastRay(ray, hit)) return out;

    out.hit = true;
    out.distance = hit.mFraction * maxDist;

    // Surface normal from the hit body's orientation (top face is local +Y).
    JPH::BodyLockRead lock(impl_->system.GetBodyLockInterface(), hit.mBodyID);
    if (lock.Succeeded() && lock.GetBody().IsStatic()) {
        const JPH::Body* b = &lock.GetBody();
        const JPH::Vec3 n = b->GetRotation() * JPH::Vec3{0, 1, 0};
        out.normalX = n.GetX();
        out.normalY = n.GetY();
        out.normalZ = n.GetZ();
        const std::size_t patchIdx = static_cast<std::size_t>(b->GetUserData());
        out.mu = patchIdx < patches_.size() ? patches_[patchIdx].mu : 0.0;
    }
    return out;
}

bool World::groundHeight(double x, double z, double maxDist, double& outY) const {
    const GroundHit h = raycastDown(x, 500.0, z, maxDist);
    if (!h.hit) return false;
    outY = 500.0 - h.distance;
    return true;
}

} // namespace aura::sim::jolt
