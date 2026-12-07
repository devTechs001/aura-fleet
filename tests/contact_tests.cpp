// Swept obstacle contact (Phase 8 contact authority): fast motion must stop
// AT the object — no tunneling — with bounded penetration and a physically
// sensible time-of-impact. Pure model tests with physical bounds.
#include <cmath>

#include "aura/core/test.hpp"
#include "aura/world/environment.hpp"
#include "aura/world/polygon.hpp"

using namespace aura;

namespace {

world::Polygon2 square(double cx, double cy, double half) {
    return {{cx - half, cy - half}, {cx + half, cy - half},
            {cx + half, cy + half}, {cx - half, cy + half}};
}

} // namespace

AURA_TEST(sweep_disc_exact_time_of_impact) {
    // Circle r=1 at origin moving +x 22.5 m toward a disc r=1 at (20, 0):
    // contact when centres are 2 m apart => t = 18/22.5 = 0.8 exactly.
    const world::SweepContact c =
        world::sweepCircleDisc(0, 0, 22.5, 0, 1, 20, 0, 1);
    EXPECT_TRUE(c.hit);
    EXPECT_NEAR(c.toi, 0.8, 1e-9);
    EXPECT_NEAR(c.nx, -1.0, 1e-9); // normal points back along travel
    // Moving away: no contact.
    EXPECT_TRUE(!world::sweepCircleDisc(0, 0, -10, 0, 1, 20, 0, 1).hit);
    // Passing beside at 5 m clearance: no contact.
    EXPECT_TRUE(!world::sweepCircleDisc(0, 5, 10, 0, 1, 20, 0, 1).hit);
}

AURA_TEST(sweep_wall_stops_fast_motion_no_tunneling) {
    // The documented failure mode: one huge frame (90 km/h at a 50 ms frame
    // = 1.25 m, or an extreme 60 m teleport-adjacent jump) must stop at the
    // wall face. Start 1.5 m clear of the face at x = 38.
    const world::Polygon2 wall = square(40, 0, 2); // 4 m slab at x 38..42
    const double x0 = 36.5;
    for (double jump : {1.25, 12.5, 60.0}) {
        const world::SweepContact c =
            world::sweepCirclePolygon(wall, x0, 0, jump, 0, 1.3);
        EXPECT_TRUE(c.hit);
        EXPECT_TRUE(c.toi > 0.0 && c.toi < 1.0);
        // Stops exactly at the face: contact plane x = 38 - 1.3.
        const double xAt = x0 + c.toi * jump;
        EXPECT_NEAR(xAt, 38.0 - 1.3, 1e-3);
        EXPECT_TRUE(xAt <= 38.0 - 1.3 + 0.02);
        EXPECT_NEAR(c.nx, -1.0, 1e-6); // hit the face head-on
    }
}

AURA_TEST(sweep_detects_corner_clips_with_clear_endpoints) {
    // Both endpoints clear of the corner, but the path clips it: the capsule
    // test must still report contact (the classic tunnel-through-corner).
    const world::Polygon2 corner = square(5, 5, 1);
    const world::SweepContact c =
        world::sweepCirclePolygon(corner, 0, 0, 10, 10, 0.6);
    EXPECT_TRUE(c.hit);
    // Grazing along the face: ends clear, path passes within radius.
    const world::Polygon2 face = square(6, 0, 1); // x 5..7, y -1..1
    const world::SweepContact g =
        world::sweepCirclePolygon(face, 0, -0.9, 12, 0, 0.35);
    EXPECT_TRUE(g.hit);
    EXPECT_TRUE(g.toi > 0.0 && g.toi <= 1.0);
}

AURA_TEST(sweep_penetration_and_normal_bounds) {
    // Spawned overlapping: toi 0, bounded penetration, unit normal.
    const world::Polygon2 wall = square(2, 0, 1);
    const world::SweepContact s = world::sweepCirclePolygon(wall, 0, 0, 0, 0, 1.5);
    EXPECT_TRUE(s.hit);
    EXPECT_NEAR(s.toi, 0.0, 1e-12);
    EXPECT_TRUE(s.penetration >= 0.0 && s.penetration <= 1.5 + 1.0);
    EXPECT_NEAR(std::hypot(s.nx, s.ny), 1.0, 1e-6);
    // Clear motion reports nothing and leaves toi at 1.
    const world::SweepContact q = world::sweepCirclePolygon(wall, -50, 30, 3, 0, 1.5);
    EXPECT_TRUE(!q.hit);
    EXPECT_NEAR(q.toi, 1.0, 1e-12);
}

AURA_TEST(sweep_obstacles_query_is_deterministic_and_bounded) {
    world::EnvironmentWorld env;
    env.trees.push_back({10, 0, 0.5, 0}); // x, y, trunkR, kind
    env.trees.push_back({25, 4, 0.45, 1});
    world::Building b;
    b.x = 40; b.y = 0; b.w = 6; b.h = 6;
    env.buildings.push_back(b);
    // 10 m jump straight at the first tree: exact disc sweep wins.
    const world::ObstacleSweep s1 =
        world::sweepObstaclesAt(env, 0, 0, 10, 0, 1.3);
    EXPECT_TRUE(s1.hit && s1.tree != nullptr);
    EXPECT_TRUE(s1.toi > 0.0 && s1.toi < 1.0);
    // From before the tree straight through the building: the tree wins (it
    // is hit first) — earliest contact, deterministic order.
    const world::ObstacleSweep s2 =
        world::sweepObstaclesAt(env, 0, 8, 45, -8, 1.3);
    EXPECT_TRUE(s2.hit);
    // Byte-for-byte determinism: identical inputs, identical outputs.
    const world::ObstacleSweep s3 =
        world::sweepObstaclesAt(env, 0, 8, 45, -8, 1.3);
    EXPECT_TRUE(s2.toi == s3.toi && s2.nx == s3.nx && s2.ny == s3.ny &&
                s2.hit == s3.hit && s2.tree == s3.tree && s2.building == s3.building);
    // Legacy rectangular footprint building (no polygon) also stops motion.
    world::EnvironmentWorld env2;
    world::Building legacy;
    legacy.x = 40; legacy.y = 0; legacy.w = 6; legacy.h = 6;
    env2.buildings.push_back(legacy);
    const world::ObstacleSweep s4 =
        world::sweepObstaclesAt(env2, 0, 0, 60, 0, 1.3);
    EXPECT_TRUE(s4.hit && s4.building != nullptr);
    EXPECT_TRUE(0 + s4.toi * 60 <= 37.0 + 0.02); // stopped at the face
}
