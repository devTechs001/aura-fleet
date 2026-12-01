// Core layer tests: math, hashing, fixed-step scheduler, arena.
#include <cstdint>
#include <vector>

#include "aura/core/arena.hpp"
#include "aura/core/fixed_step.hpp"
#include "aura/core/hash.hpp"
#include "aura/core/math.hpp"
#include "aura/core/test.hpp"

using aura::core::Vec3;
using aura::core::Quat;

AURA_TEST(vec3_cross_is_anticommutative) {
    const Vec3 a{1, 2, 3};
    const Vec3 b{4, 5, 6};
    const Vec3 c = a.cross(b);
    const Vec3 d = b.cross(a);
    EXPECT_NEAR(c.x, -d.x, 1e-12);
    EXPECT_NEAR(c.y, -d.y, 1e-12);
    EXPECT_NEAR(c.z, -d.z, 1e-12);
    EXPECT_NEAR(c.dot(b), 0.0, 1e-12); // cross product orthogonal to operands
}

AURA_TEST(vec3_length_and_normalize) {
    const Vec3 a{3, 4, 0};
    EXPECT_NEAR(a.length(), 5.0, 1e-12);
    const Vec3 n = a.normalized();
    EXPECT_NEAR(n.length(), 1.0, 1e-12);
    EXPECT_NEAR(n.x, 0.6, 1e-12);
    EXPECT_NEAR(n.y, 0.8, 1e-12);
}

AURA_TEST(quat_identity_rotates_unchanged) {
    const Quat q; // identity
    const Vec3 v{1, 2, 3};
    const Vec3 r = q.rotate(v);
    EXPECT_NEAR(r.x, 1.0, 1e-12);
    EXPECT_NEAR(r.y, 2.0, 1e-12);
    EXPECT_NEAR(r.z, 3.0, 1e-12);
}

AURA_TEST(quat_90deg_z_maps_x_to_y) {
    const Quat q = Quat::fromAxisAngle(Vec3{0, 0, 1}, aura::core::kPi / 2.0);
    const Vec3 r = q.rotate(Vec3{1, 0, 0});
    EXPECT_NEAR(r.x, 0.0, 1e-12);
    EXPECT_NEAR(r.y, 1.0, 1e-12);
    EXPECT_NEAR(r.z, 0.0, 1e-12);
}

AURA_TEST(quat_integration_preserves_unit_norm) {
    Quat q = Quat::fromAxisAngle(Vec3{0, 1, 0}, 0.3);
    for (int i = 0; i < 1000; ++i) {
        q = Quat::integrate(q, Vec3{0.1, 0.2, 0.3}, 0.002);
    }
    const double n = std::sqrt(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
    EXPECT_NEAR(n, 1.0, 1e-9);
}

AURA_TEST(quat_composition_order) {
    // Rotating (1,0,0) by 90deg z then 90deg y: y-rotation sends y-axis to
    // -x, so composed result should land on (0,1,0).
    const Quat qz = Quat::fromAxisAngle(Vec3{0, 0, 1}, aura::core::kPi / 2.0);
    const Quat qy = Quat::fromAxisAngle(Vec3{0, 1, 0}, aura::core::kPi / 2.0);
    const Vec3 r = (qy * qz).rotate(Vec3{1, 0, 0});
    EXPECT_NEAR(r.x, 0.0, 1e-12);
    EXPECT_NEAR(r.y, 1.0, 1e-12);
    EXPECT_NEAR(r.z, 0.0, 1e-12);
}

AURA_TEST(fixed_step_exact_tick_count) {
    aura::core::FixedStepClock clock(100.0); // 10 ms steps
    int calls = 0;
    double sumDt = 0.0;
    clock.advance(0.25); // advance() clamps single frames to 0.25 s
    clock.advance(0.25); // two frames = 50 steps total
    const std::uint32_t n = clock.tick([&](double dt) {
        ++calls;
        sumDt += dt;
    });
    EXPECT_NEAR(static_cast<double>(n), 50.0, 1e-9);
    EXPECT_NEAR(calls, 50, 1e-9);
    EXPECT_NEAR(sumDt, 0.5, 1e-9);
    EXPECT_NEAR(clock.pending(), 0.0, 1e-12);
}

AURA_TEST(fixed_step_accumulates_remainder) {
    aura::core::FixedStepClock clock(100.0);
    int calls = 0;
    clock.advance(0.123); // 12 steps, 3 ms remainder
    clock.tick([&](double) { ++calls; });
    EXPECT_NEAR(calls, 12, 1e-9);
    EXPECT_NEAR(clock.pending(), 0.003, 1e-12);
    clock.advance(0.007); // remainder matures into 1 more step
    calls = 0;
    clock.tick([&](double) { ++calls; });
    EXPECT_NEAR(calls, 1, 1e-9);
}

AURA_TEST(fixed_step_clamps_spiral_of_death) {
    aura::core::FixedStepClock clock(100.0);
    clock.advance(10.0); // huge hitch -> clamped to 0.25 s
    int calls = 0;
    clock.tick([&](double) { ++calls; });
    EXPECT_NEAR(calls, 25, 1e-9); // 0.25 s / 10 ms
}

AURA_TEST(arena_allocates_aligned_and_resets) {
    aura::core::Arena arena(4096);
    void* a = arena.allocate(16, 1); // unaligned-friendly
    void* b = arena.allocate(64, 64);
    EXPECT_TRUE(a != nullptr);
    EXPECT_TRUE(b != nullptr);
    EXPECT_NEAR(reinterpret_cast<std::uintptr_t>(b) % 64, 0.0, 1e-9);
    EXPECT_TRUE(arena.used() >= 80);
    struct Pod {
        double v{42.0};
    };
    Pod* p = arena.create<Pod>();
    EXPECT_TRUE(p != nullptr);
    EXPECT_NEAR(p->v, 42.0, 1e-12);
    arena.reset();
    EXPECT_NEAR(arena.used(), 0.0, 1e-12);
    void* c = arena.allocate(64, 64);
    EXPECT_TRUE(c != nullptr); // bump restarts cleanly from the base
    EXPECT_NEAR(reinterpret_cast<std::uintptr_t>(c) % 64, 0.0, 1e-9);
}

AURA_TEST(hash_stable_and_sensitive) {
    using aura::core::hashDoubles;
    const std::vector<double> v1{1.0, 2.0, 3.14159, -7.0};
    const std::vector<double> v2{1.0, 2.0, 3.14159, -7.0};
    const std::vector<double> v3{1.0, 2.0, 3.14158, -7.0};
    EXPECT_TRUE(hashDoubles(v1) == hashDoubles(v2));
    EXPECT_TRUE(hashDoubles(v1) != hashDoubles(v3));
}
