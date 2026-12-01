#pragma once
// AuraCore math: minimal, deterministic, dependency-free.
// The simulation core uses double precision and forbids fast-math style
// reassociation (see docs/ARCHITECTURE.md "Determinism policy") so that the
// same binary replaying the same inputs produces bit-identical results.
#include <cmath>

namespace aura::core {

inline constexpr double kPi = 3.14159265358979323846;
inline constexpr double kTwoPi = 2.0 * kPi;

inline double degToRad(double d) { return d * kPi / 180.0; }
inline double radToDeg(double r) { return r * 180.0 / kPi; }
inline double clampd(double v, double lo, double hi) { return v < lo ? lo : (v > hi ? hi : v); }
inline double lerpd(double a, double b, double t) { return a + (b - a) * t; }
// Smooth 0..1 ramp with zero slope at both ends.
inline double smooth01(double x) {
    x = clampd(x, 0.0, 1.0);
    return x * x * (3.0 - 2.0 * x);
}
inline double signOf(double v) { return v > 0.0 ? 1.0 : (v < 0.0 ? -1.0 : 0.0); }

struct Vec3 {
    double x{0}, y{0}, z{0};

    Vec3() = default;
    Vec3(double px, double py, double pz) : x(px), y(py), z(pz) {}

    Vec3 operator+(const Vec3& o) const { return Vec3{x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(const Vec3& o) const { return Vec3{x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(double s) const { return Vec3{x * s, y * s, z * s}; }

    double dot(const Vec3& o) const { return x * o.x + y * o.y + z * o.z; }
    Vec3 cross(const Vec3& o) const {
        return Vec3{y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x};
    }
    double length() const { return std::sqrt(dot(*this)); }
    Vec3 normalized() const {
        const double l = length();
        return l > 1e-12 ? Vec3{x / l, y / l, z / l} : Vec3{};
    }
};

struct Quat {
    double w{1}, x{0}, y{0}, z{0};

    static Quat fromAxisAngle(const Vec3& axis, double angle) {
        const Vec3 a = axis.normalized();
        const double s = std::sin(angle * 0.5);
        return Quat{std::cos(angle * 0.5), a.x * s, a.y * s, a.z * s};
    }

    // Hamilton product: (q1 * q2) applies q2 first, then q1.
    Quat operator*(const Quat& o) const {
        return Quat{
            w * o.w - x * o.x - y * o.y - z * o.z,
            w * o.x + x * o.w + y * o.z - z * o.y,
            w * o.y - x * o.z + y * o.w + z * o.x,
            w * o.z + x * o.y - y * o.x + z * o.w};
    }

    Quat operator*(double s) const { return Quat{w * s, x * s, y * s, z * s}; }

    // Rotate v by this quaternion (v' = q v q*).
    Vec3 rotate(const Vec3& v) const {
        const Vec3 u{x, y, z};
        const Vec3 t = u.cross(v) * 2.0;
        return v + t * w + u.cross(t);
    }

    Quat normalized() const {
        const double l = std::sqrt(w * w + x * x + y * y + z * z);
        if (l < 1e-12) return Quat{};
        return Quat{w / l, x / l, y / l, z / l};
    }

    // Semi-implicit quaternion integration: q' = normalize(q + 0.5*dt*(w_q * q)),
    // with omega expressed in world frame.
    static Quat integrate(const Quat& q, const Vec3& omegaWorld, double dt) {
        const Quat omegaQ{0, omegaWorld.x, omegaWorld.y, omegaWorld.z};
        const Quat dq = (omegaQ * q) * (0.5 * dt);
        return Quat{q.w + dq.w, q.x + dq.x, q.y + dq.y, q.z + dq.z}.normalized();
    }
};

} // namespace aura::core
