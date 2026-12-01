#include "aura/sim/jolt_backend.hpp"

#include <cmath>
#include <vector>

#include <Jolt/Jolt.h>
#include <Jolt/RegisterTypes.h>
#include <Jolt/Core/Factory.h>
#include <Jolt/Core/JobSystemSingleThreaded.h>
#include <Jolt/Core/TempAllocator.h>
#include <Jolt/Physics/PhysicsSettings.h>
#include <Jolt/Physics/PhysicsSystem.h>
#include <Jolt/Physics/Body/BodyCreationSettings.h>
#include <Jolt/Physics/Body/BodyFilter.h>
#include <Jolt/Physics/Body/BodyInterface.h>
#include <Jolt/Physics/Body/BodyLock.h>
#include <Jolt/Physics/Collision/CastResult.h>
#include <Jolt/Physics/Collision/ContactListener.h>
#include <Jolt/Physics/Collision/RayCast.h>
#include <Jolt/Physics/Collision/Shape/BoxShape.h>
#include <Jolt/Physics/Collision/BroadPhase/BroadPhaseLayer.h>
#include <Jolt/Physics/Collision/ObjectLayer.h>

namespace aura::sim::jolt {

namespace {

// Minimal layer setup: static terrain + dynamic chassis bodies.
namespace Layers {
constexpr JPH::BroadPhaseLayer BP_STATIC{0};
constexpr JPH::BroadPhaseLayer BP_DYNAMIC{1};
constexpr JPH::ObjectLayer OBJ_STATIC{0};
constexpr JPH::ObjectLayer OBJ_MOVING{1};

class BPLayerInterface final : public JPH::BroadPhaseLayerInterface {
public:
    JPH::uint GetNumBroadPhaseLayers() const override { return 2; }
    JPH::BroadPhaseLayer GetBroadPhaseLayer(JPH::ObjectLayer layer) const override {
        return layer == OBJ_MOVING ? BP_DYNAMIC : BP_STATIC;
    }
#if defined(JPH_EXTERNAL_PROFILE) || defined(JPH_PROFILE_ENABLED)
    const char* GetBroadPhaseLayerName(JPH::BroadPhaseLayer layer) const override {
        return layer == BP_DYNAMIC ? "DYNAMIC" : "STATIC";
    }
#endif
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
// Records chassis-vs-world impacts when a contact manifold is created.
// OnContactAdded fires during collision detection (pre-solve), so the
// recorded velocities are pre-impulse - the crash "closing speed" the damage
// model wants. Deterministic under the single-threaded job system.
class ImpactListener : public JPH::ContactListener {
public:
    // (body, record) pairs; body -> chassis index resolved at drain time.
    std::vector<std::pair<JPH::BodyID, ImpactRecord>> pendingRaw;

    void OnContactAdded(const JPH::Body& inBody1, const JPH::Body& inBody2,
                        const JPH::ContactManifold& inManifold,
                        JPH::ContactSettings&) override {
        const JPH::Body* dyn =
            inBody1.IsDynamic() ? &inBody1
                                : (inBody2.IsDynamic() ? &inBody2 : nullptr);
        if (dyn == nullptr) return;
        const JPH::Body& other = dyn == &inBody1 ? inBody2 : inBody1;
        const JPH::Vec3 n = inManifold.mWorldSpaceNormal; // body2 -> body1
        // Belly/ground contacts (near-vertical normal) are not crashes; the
        // damage model v1 scopes to obstacle impacts.
        if (std::fabs(n.GetY()) > 0.6) return;
        const JPH::RVec3 point = inManifold.GetWorldSpaceContactPointOn1(0);
        JPH::Vec3 vOther = JPH::Vec3::sZero();
        if (other.IsDynamic()) {
            vOther = other.GetPointVelocity(point);
        }
        const JPH::Vec3 vRel = dyn->GetPointVelocity(point) - vOther;
        const double closing = std::fabs(static_cast<double>(vRel.Dot(n)));
        if (closing < 0.5) return; // touch, not an impact
        ImpactRecord rec;
        rec.x = static_cast<double>(point.GetX());
        rec.y = static_cast<double>(point.GetY());
        rec.z = static_cast<double>(point.GetZ());
        rec.speed = closing;
        rec.vx = static_cast<double>(vRel.GetX());
        rec.vy = static_cast<double>(vRel.GetY());
        rec.vz = static_cast<double>(vRel.GetZ());
        rec.nx = static_cast<double>(n.GetX());
        rec.ny = static_cast<double>(n.GetY());
        rec.nz = static_cast<double>(n.GetZ());
        pendingRaw.emplace_back(dyn->GetID(), rec);
    }
};

struct World::Impl {
    JPH::PhysicsSystem system;
    Layers::BPLayerInterface bpInterface;
    Layers::ObjectVsBPLayerFilter bpFilter;
    Layers::ObjectLayerPairFilter pairFilter;
    JPH::TempAllocatorMalloc tempAllocator;
    JPH::JobSystemSingleThreaded jobSystem{2048};
    std::vector<JPH::BodyID> dynamicBodies;
    ImpactListener impactListener;

    Impl() {
        system.SetGravity(JPH::Vec3(0.0f, -9.81f, 0.0f));
        system.SetContactListener(&impactListener);
        system.Init(1024 /*max bodies*/, 0 /*body mutexes*/, 1024 /*body pairs*/,
                    256 /*contact constraints*/, bpInterface, bpFilter, pairFilter);
    }

    void flushBroadphase() {
        // One no-op physics step flushes pending broadphase insertions so
        // subsequent raycasts see every patch (called right after build();
        // no dynamic bodies exist yet at that point).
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

void World::addWall(double x, double zCenter, double halfX, double halfZ,
                    double height, double mu) {
    JPH::BodyInterface& bi = impl_->system.GetBodyInterface();
    JPH::Ref<JPH::Shape> shape = new JPH::BoxShape(
        JPH::Vec3{static_cast<float>(halfX), static_cast<float>(height * 0.5),
                  static_cast<float>(halfZ)},
        0.02f);
    JPH::BodyCreationSettings bcs(
        shape,
        JPH::RVec3{static_cast<float>(x), static_cast<float>(height * 0.5),
                   static_cast<float>(zCenter)},
        JPH::Quat::sIdentity(), JPH::EMotionType::Static, Layers::OBJ_STATIC);
    bi.CreateAndAddBody(bcs, JPH::EActivation::DontActivate);
    // mu unused for walls (no tire raycasts should land here in crash tests).
    (void)mu;
}

std::vector<ImpactRecord> World::drainImpacts(int bodyId) {
    std::vector<ImpactRecord> out;
    const std::size_t idx = static_cast<std::size_t>(bodyId);
    for (const auto& [bid, rec] : impl_->impactListener.pendingRaw) {
        if (idx < impl_->dynamicBodies.size() &&
            impl_->dynamicBodies[idx] == bid) {
            out.push_back(rec);
        }
    }
    (void)bodyId;
    impl_->impactListener.pendingRaw.clear();
    return out;
}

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
            shape, JPH::RVec3{static_cast<float>(midX), static_cast<float>(midY),
                       static_cast<float>(p.zCenter)},
            JPH::Quat::sRotation(JPH::Vec3{0, 0, 1}, static_cast<float>(slope)),
            JPH::EMotionType::Static, Layers::OBJ_STATIC);
        bcs.mUserData = index; // patch index -> mu lookup on hit
        bi.CreateAndAddBody(bcs, JPH::EActivation::DontActivate);
        ++index;
    }
    impl_->flushBroadphase();
}

GroundHit World::raycastDown(double x, double yStart, double z, double maxDist,
                             int ignoreBodyId) const {
    GroundHit out;
    const JPH::NarrowPhaseQuery& npq = impl_->system.GetNarrowPhaseQuery();
    JPH::RRayCast ray;
    ray.mOrigin = JPH::RVec3{static_cast<float>(x), static_cast<float>(yStart),
                             static_cast<float>(z)};
    ray.mDirection = JPH::Vec3{0.0f, static_cast<float>(-maxDist), 0.0f};
    JPH::RayCastResult hit;
    const bool ignore = ignoreBodyId >= 0 &&
                        static_cast<std::size_t>(ignoreBodyId) < impl_->dynamicBodies.size();
    JPH::IgnoreSingleBodyFilter bodyFilter{
        ignore ? impl_->dynamicBodies[static_cast<std::size_t>(ignoreBodyId)]
               : JPH::BodyID()};
    if (!npq.CastRay(ray, hit, {}, {}, bodyFilter)) return out;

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

// ------------------------------------------------- dynamic bodies (Phase 3)

int World::createDynamicBody(const ChassisBodySpec& spec) {
    JPH::BodyInterface& bi = impl_->system.GetBodyInterface();

    JPH::Ref<JPH::Shape> shape = new JPH::BoxShape(
        JPH::Vec3{static_cast<float>(spec.halfX), static_cast<float>(spec.halfY),
                  static_cast<float>(spec.halfZ)},
        0.02f);
    JPH::BodyCreationSettings bcs(
        shape,
        JPH::RVec3{static_cast<float>(spec.x), static_cast<float>(spec.y),
                   static_cast<float>(spec.z)},
        JPH::Quat::sRotation(JPH::Vec3{0, 1, 0}, static_cast<float>(spec.yaw)),
        JPH::EMotionType::Dynamic, Layers::OBJ_MOVING);
    bcs.mAllowSleeping = false; // vehicle bodies are driven every step
    bcs.mFriction = static_cast<float>(spec.friction);
    bcs.mRestitution = 0.0f;
    // Mass + diagonal inertia override (yaw consistent with the planar preset;
    // roll/pitch from the real body silhouette, not the proxy box).
    bcs.mOverrideMassProperties = JPH::EOverrideMassProperties::CalculateInertia;
    bcs.mMassPropertiesOverride.mMass = static_cast<float>(spec.mass);
    JPH::Mat44& I = bcs.mMassPropertiesOverride.mInertia;
    I.SetDiagonal3(JPH::Vec3{static_cast<float>(spec.inertiaRoll),
                             static_cast<float>(spec.inertiaYaw),
                             static_cast<float>(spec.inertiaPitch)});

    const JPH::BodyID id =
        bi.CreateAndAddBody(bcs, JPH::EActivation::Activate);
    impl_->dynamicBodies.push_back(id);
    if (spec.vx != 0.0 || spec.vy != 0.0 || spec.vz != 0.0) {
        bi.SetLinearVelocity(id, JPH::Vec3{static_cast<float>(spec.vx),
                                           static_cast<float>(spec.vy),
                                           static_cast<float>(spec.vz)});
    }
    return static_cast<int>(impl_->dynamicBodies.size()) - 1;
}

IChassisWorld::BodyState World::getBodyState(int id) const {
    const JPH::BodyID& bid = impl_->dynamicBodies[static_cast<std::size_t>(id)];
    JPH::BodyLockRead lock(impl_->system.GetBodyLockInterface(), bid);
    IChassisWorld::BodyState out;
    if (!lock.Succeeded()) return out;
    const JPH::Body& body = lock.GetBody();
    const JPH::RVec3 pos = body.GetPosition();
    const JPH::Quat q = body.GetRotation();
    const JPH::Vec3 lv = body.GetLinearVelocity();
    const JPH::Vec3 av = body.GetAngularVelocity();
    out.x = pos.GetX();
    out.y = pos.GetY();
    out.z = pos.GetZ();
    out.qx = q.GetX();
    out.qy = q.GetY();
    out.qz = q.GetZ();
    out.qw = q.GetW();
    out.vx = lv.GetX();
    out.vy = lv.GetY();
    out.vz = lv.GetZ();
    out.wx = av.GetX();
    out.wy = av.GetY();
    out.wz = av.GetZ();
    return out;
}

Vec3 World::pointVelocity(int id, double x, double y, double z) const {
    const JPH::BodyID& bid = impl_->dynamicBodies[static_cast<std::size_t>(id)];
    JPH::BodyLockRead lock(impl_->system.GetBodyLockInterface(), bid);
    Vec3 out;
    if (!lock.Succeeded()) return out;
    const JPH::Vec3 v = lock.GetBody().GetPointVelocity(
        JPH::RVec3{static_cast<float>(x), static_cast<float>(y),
                   static_cast<float>(z)});
    out.x = v.GetX();
    out.y = v.GetY();
    out.z = v.GetZ();
    return out;
}

void World::addForceAtPoint(int id, double fx, double fy, double fz,
                            double px, double py, double pz) {
    // Jolt has no AddForceAtPosition; convert to a force at the COM plus the
    // equivalent torque r x F. Single WRITE lock (a read lock here plus a
    // BodyInterface write call afterwards deadlocks on the same body).
    const JPH::BodyID& bid = impl_->dynamicBodies[static_cast<std::size_t>(id)];
    JPH::BodyLockWrite lock(impl_->system.GetBodyLockInterface(), bid);
    if (!lock.Succeeded()) return;
    JPH::Body& body = lock.GetBody();
    const JPH::Vec3 force{static_cast<float>(fx), static_cast<float>(fy),
                          static_cast<float>(fz)};
    body.AddForce(force);
    const JPH::RVec3 com = body.GetCenterOfMassPosition();
    const double rx = px - com.GetX();
    const double ry = py - com.GetY();
    const double rz = pz - com.GetZ();
    body.AddTorque(JPH::Vec3{static_cast<float>(ry * fz - rz * fy),
                             static_cast<float>(rz * fx - rx * fz),
                             static_cast<float>(rx * fy - ry * fx)});
}

void World::setLinearVelocity(int id, double vx, double vy, double vz) {
    JPH::BodyInterface& bi = impl_->system.GetBodyInterface();
    bi.SetLinearVelocity(impl_->dynamicBodies[static_cast<std::size_t>(id)],
                         JPH::Vec3{static_cast<float>(vx), static_cast<float>(vy),
                                   static_cast<float>(vz)});
}

GroundHit World::raycastDownIgnore(int ignoreId, double x, double yStart,
                                   double z, double maxDist) const {
    return raycastDown(x, yStart, z, maxDist, ignoreId);
}

void World::step(double dt) {
    impl_->system.Update(static_cast<float>(dt), 1, &impl_->tempAllocator,
                         &impl_->jobSystem);
}

} // namespace aura::sim::jolt
