#include "aura/world/environment.hpp"

#include "aura/world/job_system.hpp"

#include <algorithm>
#include <cmath>

#include <algorithm>
#include <cmath>
#include <fstream>
#include <sstream>

#include <nlohmann/json.hpp>

namespace aura::world {

using json = nlohmann::json;

double riverDistance(const RiverPath& r, double x, double y) {
    double best = -1.0;
    const std::size_t n = std::min(r.px.size(), r.py.size());
    if (n < 2) return best;
    for (std::size_t i = 0; i + 1 < n; ++i) {
        const double ax = r.px[i], ay = r.py[i];
        const double bx = r.px[i + 1], by = r.py[i + 1];
        const double dx = bx - ax, dy = by - ay;
        const double len2 = dx * dx + dy * dy;
        double f = len2 > 1e-12 ? ((x - ax) * dx + (y - ay) * dy) / len2 : 0.0;
        f = std::clamp(f, 0.0, 1.0);
        const double cx = ax + f * dx - x;
        const double cy = ay + f * dy - y;
        const double d = std::sqrt(cx * cx + cy * cy);
        best = best < 0.0 ? d : std::min(best, d);
    }
    return best;
}

double speedHumpHeight(const SpeedHump& h, double station) {
    if (h.length <= 0.0 || h.height <= 0.0) return 0.0;
    const double u = (station - h.s) / h.length + 0.5;
    if (u <= 0.0 || u >= 1.0) return 0.0;
    constexpr double pi = 3.14159265358979323846;
    return 0.5 * h.height * (1.0 - std::cos(2.0 * pi * u));
}

double speedHumpAt(const EnvironmentWorld& env, int lane, double station,
                   double lateral, double laneWidth) {
    if (std::fabs(lateral) > std::max(0.0, laneWidth * 0.5 - 0.15)) return 0.0;
    double height = 0.0;
    for (const auto& h : env.speedHumps)
        if (h.lane == lane) height = std::max(height, speedHumpHeight(h, station));
    return height;
}

bool riverAt(const RiverPath& r, double x, double y) {
    const double d = riverDistance(r, x, y);
    return d >= 0.0 && d < 0.5 * r.width;
}

namespace {

// Unit tangent of the nearest non-degenerate segment to a point inside the
// river (same nearest-segment rule as riverCurrentAt).
bool nearestRiverTangent(const RiverPath& r, double x, double y, double& tx,
                         double& ty) {
    double best = 1e300;
    bool found = false;
    const std::size_t count = std::min(r.px.size(), r.py.size());
    for (std::size_t i = 0; i + 1 < count; ++i) {
        const double dx = r.px[i + 1] - r.px[i];
        const double dy = r.py[i + 1] - r.py[i];
        const double len2 = dx * dx + dy * dy;
        if (len2 < 1e-12) continue;
        const double t = std::clamp(((x - r.px[i]) * dx + (y - r.py[i]) * dy) /
                                        len2,
                                    0.0, 1.0);
        const double ex = x - r.px[i] - t * dx;
        const double ey = y - r.py[i] - t * dy;
        const double d2 = ex * ex + ey * ey;
        if (d2 < best) {
            best = d2;
            found = true;
            const double invLen = 1.0 / std::sqrt(len2);
            tx = dx * invLen;
            ty = dy * invLen;
        }
    }
    return found;
}

// Manning-inspired relative response, not a shallow-water/volume solver.
// A fixed reference grade is essential: dividing slope by itself cancels it.
double effectiveRiverSpeed(const RiverPath& r, const TerrainField* terrain) {
    double slope = r.bedSlope;
    if (!(slope > 0.0) && terrain && terrain->valid())
        slope = terrain->slopeAlongPolyline(r.px, r.py);
    if (!(slope > 0.0) || !std::isfinite(slope)) slope = 0.002;
    const double flood = std::isfinite(r.flood01) ? std::clamp(r.flood01, 0.0, 1.0) : 0.0;
    const double factor = std::pow(1.0 + 0.8 * flood, 2.0 / 3.0) * std::sqrt(slope / 0.002);
    return std::isfinite(r.flowSpeed) ? std::max(0.0, r.flowSpeed) * std::clamp(factor, 0.5, 2.5) : 0.0;
}
} // namespace

bool riverFlowAt(const RiverPath& r, double x, double y,
                 const TerrainField* terrain, double& vx, double& vy,
                 double& depthM) {
    vx = vy = depthM = 0.0;
    if (!riverAt(r, x, y)) return false;
    // Reuse the nearest non-degenerate segment tangent, including at bends.
    double dx = 0.0, dy = 0.0;
    if (!nearestRiverTangent(r, x, y, dx, dy)) return false;
    const double speed = effectiveRiverSpeed(r, terrain);
    vx = dx * speed;
    vy = dy * speed;
    depthM = std::max(0.05, r.depth) * (1.0 + 0.8 * std::clamp(r.flood01, 0.0, 1.0));
    return true;
}

double riverFlowSpeedAt(const RiverPath& r, double x, double y,
                        const TerrainField* terrain) {
    double vx = 0.0, vy = 0.0, depthM = 0.0;
    if (!riverFlowAt(r, x, y, terrain, vx, vy, depthM)) return 0.0;
    return std::hypot(vx, vy);
}

void stepRiverFlood(EnvironmentWorld& env, double rain01, double dt) {
    if (!std::isfinite(dt) || dt <= 0.0) return;
    const double rain = std::clamp(rain01, 0.0, 1.0);
    for (RiverPath& r : env.rivers) {
        const double tau = rain > r.flood01 ? 20.0 : 60.0;
        r.flood01 += (rain - r.flood01) * (1.0 - std::exp(-dt / tau));
        r.flood01 = std::clamp(r.flood01, 0.0, 1.0);
    }
}

double riverFlowNorm(const RiverPath& r, const TerrainField* terrain) {
    // Current magnitude is uniform along this authored channel. Sampling the
    // endpoint midpoint fails on curved rivers where that point is on land.
    const std::size_t n = std::min(r.px.size(), r.py.size());
    for (std::size_t i = 1; i < n; ++i)
        if (std::hypot(r.px[i]-r.px[i-1], r.py[i]-r.py[i-1]) > 1e-6)
            return std::clamp(effectiveRiverSpeed(r, terrain) / 2.0, 0.0, 1.0);
    return 0.0;
}

void riverSoundAt(const EnvironmentWorld& env, double x, double y,
                  const TerrainField* terrain, double& bankDist, double& flow01) {
    bankDist = 1e9;
    flow01 = 0.0;
    for (const auto& r : env.rivers) {
        const double d = riverDistance(r, x, y);
        if (d < 0.0) continue;
        const double bank = std::max(0.0, d - std::max(0.0, r.width) * 0.5);
        if (bank < bankDist) {
            bankDist = bank;
            flow01 = riverFlowNorm(r, terrain);
        }
    }
}

double nearestRiverDist(const EnvironmentWorld& env, double x, double y) {
    double best = 1e9;
    for (const RiverPath& r : env.rivers) {
        const double d = riverDistance(r, x, y);
        if (d >= 0.0) best = std::min(best, d);
    }
    return best;
}

double nearestTreeDist(const EnvironmentWorld& env, double x, double y) {
    double best = 1e9;
    for (const TreeObstacle& t : env.trees) {
        const double d = std::hypot(t.x - x, t.y - y);
        if (d < best) best = d;
    }
    return best;
}

double nearestBuildingDist(const EnvironmentWorld& env, double x, double y) {
    double best = 1e9;
    for (const Building& b : env.buildings) {
        const double cx = std::clamp(x, b.x - 0.5 * b.w, b.x + 0.5 * b.w);
        const double cy = std::clamp(y, b.y - 0.5 * b.h, b.y + 0.5 * b.h);
        const double d = std::hypot(x - cx, y - cy);
        if (d < best) best = d;
    }
    return best;
}

double nearestMarketDist(const EnvironmentWorld& env, double x, double y) {
    double best = 1e9;
    for (const Building& b : env.buildings) {
        if (b.kind != BuildingMarket) continue;
        const double cx = std::clamp(x, b.x - 0.5 * b.w, b.x + 0.5 * b.w);
        const double cy = std::clamp(y, b.y - 0.5 * b.h, b.y + 0.5 * b.h);
        const double d = std::hypot(x - cx, y - cy);
        if (d < best) best = d;
    }
    return best;
}

bool riverCurrentAt(const RiverPath& r, double x, double y, double& vx, double& vy) {
    vx = vy = 0.0;
    if (!riverAt(r, x, y)) return false;
    double tx=0.0, ty=0.0;
    if (!nearestRiverTangent(r,x,y,tx,ty)) return false;
    vx = tx * r.flowSpeed;
    vy = ty * r.flowSpeed;
    return true;
}

void applyRiverDrag(double& vx, double& vy, double cx, double cy, double rate, double dt) {
    if (!std::isfinite(dt) || !std::isfinite(rate) || dt <= 0.0 || rate <= 0.0) return;
    const double blend = -std::expm1(-rate * dt);
    vx += (cx - vx) * blend;
    vy += (cy - vy) * blend;
}

const TreeObstacle* treeAt(const EnvironmentWorld& env, double x, double y,
                           double vehicleRadius) {
    for (const TreeObstacle& t : env.trees) {
        const double dx = t.x - x, dy = t.y - y;
        const double rr = t.trunkR + vehicleRadius;
        if (dx * dx + dy * dy < rr * rr) return &t;
    }
    return nullptr;
}

namespace {

// Deterministic jitter in [0, 1] (irrational steps — no RNG, same JSON
// always yields the same city).
double j01(double i, double salt) {
    return 0.5 + 0.5 * std::sin(i * 2.399963 + salt * 1.618034);
}

// Conservative collision radius of an axis-aligned footprint (the probe
// itself is circle-vs-AABB; this is for spacing/rejection checks).
double buildingRadius(const Building& b) {
    return 0.5 * std::sqrt(b.w * b.w + b.h * b.h);
}

} // namespace

const TerrainPatch* terrainPatchAt(const EnvironmentWorld& env, double x, double y) {
    for (const TerrainPatch& p : env.terrainPatches) {
        const double dx = x - p.x, dy = y - p.y;
        if (dx * dx + dy * dy < p.r * p.r) return &p;
    }
    return nullptr;
}

const MudPatch* mudAt(const EnvironmentWorld& env, double x, double y) {
    for (const MudPatch& m : env.mudPatches) {
        const double dx = x - m.x, dy = y - m.y;
        if (dx * dx + dy * dy < m.r * m.r) return &m;
    }
    return nullptr;
}

const Ford* fordAt(const EnvironmentWorld& env, int lane, double s) {
    for (const Ford& f : env.fords) {
        if (f.lane == lane && s >= f.s0 && s <= f.s1) return &f;
    }
    return nullptr;
}

const Site* siteAt(const EnvironmentWorld& env, int lane, double s) {
    for (const Site& st : env.sites) {
        if (st.lane == lane && s >= st.s0 && s <= st.s1) return &st;
    }
    return nullptr;
}

double roadWearHeightAt(const EnvironmentWorld& env, int lane, double s, double lateral) {
    double height = 0.0;
    for (const auto& w : env.roadWear) {
        if (w.lane != lane || s <= w.s0 || s >= w.s1) continue;
        const double edge = std::min({1.0, (s-w.s0)/3.0, (w.s1-s)/3.0});
        const double fade = edge*edge*(3.0-2.0*edge);
        // Band-limited synthetic roughness, not surveyed pavement or a
        // crack-as-hole model. Same road position always gives same height.
        const double wave = 0.65*std::sin(s*2.1 + lateral*0.7) +
                            0.35*std::sin(s*4.7 - lateral*1.3);
        height += 0.012*std::clamp(w.severity,0.0,1.0)*fade*wave;
    }
    return std::clamp(height,-0.025,0.025);
}

const RoadWear* wearAt(const EnvironmentWorld& env, int lane, double s) {
    for (const RoadWear& w : env.roadWear) {
        if (w.lane == lane && s >= w.s0 && s <= w.s1) return &w;
    }
    return nullptr;
}

const Crossing* crossingAt(const EnvironmentWorld& env, int lane, double s) {
    for (const Crossing& c : env.crossings) {
        if (c.lane == lane && s >= c.s0 && s <= c.s1) return &c;
    }
    return nullptr;
}

const GasStation* gasStationAt(const EnvironmentWorld& env, double x, double y,
                               double vehicleRadius) {
    for (const GasStation& g : env.gasStations) {
        const double hw = g.w * 0.5 + vehicleRadius;
        const double hd = g.d * 0.5 + vehicleRadius;
        if (x >= g.x - hw && x <= g.x + hw &&
            y >= g.y - hd && y <= g.y + hd) {
            return &g;
        }
    }
    return nullptr;
}

const CurveInfo* curveAt(const EnvironmentWorld& env, int lane, double s) {
    for (const CurveInfo& c : env.curves) {
        if (c.lane == lane && s >= c.s - 12.0 && s <= c.s + 12.0) return &c;
    }
    return nullptr;
}

void stepTreeSway(EnvironmentWorld& env, double wind01, double dt) {
    if (env.trees.empty()) return;
    // Seed phases once so the forest sways deterministically.
    if (env.treeSwayPhase.size() != env.trees.size()) {
        env.treeSwayPhase.assign(env.trees.size(), 0.0);
        env.treeSwayAmp.assign(env.trees.size(), 0.0);
        constexpr double kPhi = 0.6180339887498949; // golden ratio
        for (std::size_t i = 0; i < env.trees.size(); ++i) {
            env.treeSwayPhase[i] = std::fmod(i * kPhi, 6.283185307179586);
            // Taller, slimmer trees (larger trunkR -> smaller) sway more.
            const double slender = std::clamp(1.6 / (env.trees[i].trunkR + 0.3),
                                              0.4, 2.2);
            env.treeSwayAmp[i] = 0.012 * slender;
        }
    }
    // Wind modulates the amplitude; the phase advances with wind strength.
    const double w = std::clamp(wind01, 0.0, 1.0);
    (void)dt; // phase advances with absolute time, not dt, for determinism
    (void)w;
}

double treeSwayAngle(const EnvironmentWorld& env, int i, double wind01,
                     double t) {
    if (i < 0 || static_cast<std::size_t>(i) >= env.treeSwayPhase.size()) {
        return 0.0;
    }
    const double w = std::clamp(wind01, 0.0, 1.0);
    const double amp = env.treeSwayAmp[static_cast<std::size_t>(i)] *
                       (0.3 + w * 1.8);
    return amp * std::sin(env.treeSwayPhase[static_cast<std::size_t>(i)] + t);
}

// Compute corner/curve info from resampled lane stations. Walks the station
// points, estimates curvature from three-point circles, and records the
// tightest curve per lane with a superelevation (bank) proportional to the
// turn severity. Deterministic — same geometry -> same curves.
void computeCurves(const RoadNetwork& net, EnvironmentWorld& out) {
    constexpr double kMinRadius = 25.0;   // tightest modelled corner [m]
    constexpr double kMaxRadius = 220.0;  // ignore gentler than this [m]
    out.curves.clear();
    for (const Lane& lane : net.lanes) {
        if (lane.sx.size() < 5) continue;
        for (std::size_t i = 1; i + 1 < lane.sx.size(); ++i) {
            const double x0 = lane.sx[i - 1], y0 = lane.sy[i - 1];
            const double x1 = lane.sx[i], y1 = lane.sy[i];
            const double x2 = lane.sx[i + 1], y2 = lane.sy[i + 1];
            // Circumradius of the triangle (x0,y0),(x1,y1),(x2,y2).
            const double a = std::hypot(x2 - x1, y2 - y1);
            const double b = std::hypot(x0 - x2, y0 - y2);
            const double c = std::hypot(x1 - x0, y1 - y0);
            const double area = std::abs((x1 - x0) * (y2 - y0) -
                                         (x2 - x0) * (y1 - y0)) * 0.5;
            if (area < 1e-6 || a < 1e-6) continue;
            const double radius = (a * b * c) / (4.0 * area);
            if (radius <= kMaxRadius) {
                const double s = lane.ss[i];
                // Turn direction: cross product sign (+ left, - right).
                const double cross = (x1 - x0) * (y2 - y1) - (y1 - y0) * (x2 - x1);
                // Clamp the reported radius up to the floor so a sharp corner
                // never reports a sub-floor value.
                const double clamped = std::max(radius, kMinRadius);
                CurveInfo ci;
                ci.lane = lane.id;
                ci.s = s;
                ci.radius = cross >= 0.0 ? clamped : -clamped;
                // Severity: tighter curve -> more superelevation, capped ~7 deg.
                const double sev = std::clamp(1.0 - (clamped - kMinRadius) /
                                              (kMaxRadius - kMinRadius), 0.0, 1.0);
                ci.severity = sev;
                ci.bank = (cross >= 0.0 ? 1.0 : -1.0) * sev * 0.122; // ~7 deg
                out.curves.push_back(ci);
            }
        }
    }
}

double potholeHeightAt(const EnvironmentWorld& env, int lane, double s, double lateral) {
    double height = 0.0;
    for (const auto& p : env.potholes) {
        if (p.lane != lane || !(p.r > 0.0) || !(p.depth > 0.0)) continue;
        const double distance = std::hypot(s - p.s, lateral);
        if (distance >= p.r) continue;
        // Zero gradient at both center and rim; bounded overlap (deepest bowl).
        height = std::min(height, -p.depth * 0.5 * (1.0 + std::cos(3.141592653589793 * distance / p.r)));
    }
    return height;
}

const Pothole* potholeAt(const EnvironmentWorld& env, int lane,
                         double s) {
    for (const Pothole& p : env.potholes) {
        if (p.lane == lane && std::fabs(s - p.s) < p.r) return &p;
    }
    return nullptr;
}

double flyoverElevationAt(const EnvironmentWorld& env, int lane, double s,
                          double* outSlopeRad, bool* outExpansionJoint) {
    constexpr double kPi = 3.14159265358979323846;
    double bestY = 0.0;
    double bestSlope = 0.0;
    bool joint = false;
    for (const Flyover& f : env.flyovers) {
        if (f.lane != lane) continue;
        const double ramp = flyoverRampLength(f);
        const double r0 = f.rampIn ? f.s0 - ramp : f.s0;
        const double r1 = f.rampOut ? f.s1 + ramp : f.s1;
        if (s < r0 || s > r1) continue;
        const double hStart = flyoverStartHeight(f);
        const double hEnd = flyoverEndHeight(f);
        double y = 0.0;
        double dhds = 0.0;
        if (s < f.s0) {
            const double u = std::clamp((s - r0) / ramp, 0.0, 1.0);
            y = hStart * 0.5 * (1.0 - std::cos(kPi * u));
            dhds = (hStart * 0.5 * kPi / ramp) * std::sin(kPi * u);
        } else if (s <= f.s1) {
            const double span = std::max(1e-9, f.s1 - f.s0);
            const double u = (s - f.s0) / span;
            y = hStart + (hEnd - hStart) * u;
            dhds = (hEnd - hStart) / span;
        } else {
            const double u = std::clamp((s - f.s1) / ramp, 0.0, 1.0);
            y = hEnd * 0.5 * (1.0 + std::cos(kPi * u));
            dhds = -(hEnd * 0.5 * kPi / ramp) * std::sin(kPi * u);
        }
        if (std::fabs(s - f.s0) < 0.85 || std::fabs(s - f.s1) < 0.85) {
            joint = true;
        } else if (s > f.s0 && s < f.s1) {
            const double rel = s - f.s0;
            const double rem = std::fmod(rel, 55.0);
            if (rem < 0.70 || (55.0 - rem) < 0.70) joint = true;
        }
        if (y >= bestY) {
            bestY = y;
            bestSlope = std::atan(dhds);
        }
    }
    if (outSlopeRad) *outSlopeRad = bestSlope;
    if (outExpansionJoint) *outExpansionJoint = joint;
    return bestY;
}

double groundElevationAt(const EnvironmentWorld& env, int lane, double station,
                         double* outSlopeRad) {
    if (outSlopeRad) *outSlopeRad = 0.0;
    if (lane < 0 || static_cast<std::size_t>(lane) >= env.laneGround.size()) {
        return 0.0;
    }
    const LaneGroundProfile& g = env.laneGround[static_cast<std::size_t>(lane)];
    if (g.s.empty() || g.s.size() != g.z.size()) return 0.0;
    if (g.s.size() == 1 || station <= g.s.front()) {
        return g.z.front() - env.groundDatumM;
    }
    if (station >= g.s.back()) {
        return g.z.back() - env.groundDatumM;
    }
    const auto it = std::upper_bound(g.s.begin(), g.s.end(), station);
    std::size_t idx = static_cast<std::size_t>(std::distance(g.s.begin(), it));
    if (idx == 0) idx = 1;
    if (idx >= g.s.size()) idx = g.s.size() - 1;
    const double s0 = g.s[idx - 1], s1 = g.s[idx];
    const double z0 = g.z[idx - 1], z1 = g.z[idx];
    const double span = s1 - s0;
    if (span <= 1e-9) {
        return z1 - env.groundDatumM;
    }
    const double u = std::clamp((station - s0) / span, 0.0, 1.0);
    if (outSlopeRad) *outSlopeRad = std::atan((z1 - z0) / span);
    return (z0 + (z1 - z0) * u) - env.groundDatumM;
}

double roadElevationAt(const EnvironmentWorld& env, const RoadNetwork& net,
                       int lane, double station, double* slopeRad, bool* expansionJoint) {
    double gSlope = 0.0;
    const double ground = groundElevationAt(env, lane, station, &gSlope);
    double slope=0.0; bool joint=false;
    double height=flyoverElevationAt(env,lane,station,&slope,&joint);
    constexpr double pi=3.14159265358979323846;
    for (const auto& bridge : net.bridges) {
        if (bridge.lane!=lane || station<bridge.s0-18.0 || station>bridge.s1+18.0) continue;
        const double length=std::max(10.0,bridge.s1-bridge.s0+36.0);
        const double u=std::clamp((station-(bridge.s0-18.0))/length,0.0,1.0);
        const double h=0.275*(1.0-std::cos(2*pi*u));
        if (h>height) {height=h; slope=std::atan(0.55*pi/length*std::sin(2*pi*u));}
        joint |= std::fabs(station-bridge.s0)<0.8 || std::fabs(station-bridge.s1)<0.8;
    }
    if (slopeRad) {
        *slopeRad = (gSlope == 0.0) ? slope : std::atan(std::tan(gSlope) + std::tan(slope));
    }
    if (expansionJoint) *expansionJoint=joint;
    return ground + height;
}

PolygonContact buildingContact(const Building& b, double x, double y, double radius) {
    if (!std::isfinite(x) || !std::isfinite(y) || !std::isfinite(radius) || radius<0) return {};
    if (std::fabs(x-b.x)>0.5*b.w+radius || std::fabs(y-b.y)>0.5*b.h+radius) return {};
    if (!b.footprint.empty()) return circlePolygonContact(b.footprint,x,y,radius);
    const double cx=std::clamp(x,b.x-0.5*b.w,b.x+0.5*b.w);
    const double cy=std::clamp(y,b.y-0.5*b.h,b.y+0.5*b.h);
    if ((x-cx)*(x-cx)+(y-cy)*(y-cy)>=radius*radius) return {};
    const double ox=0.5*b.w+radius-std::fabs(x-b.x);
    const double oy=0.5*b.h+radius-std::fabs(y-b.y);
    if (ox<oy) return {true,x>=b.x?1.0:-1.0,0,ox};
    return {true,0,y>=b.y?1.0:-1.0,oy};
}

const Building* buildingAt(const EnvironmentWorld& env, double x, double y,
                           double vehicleRadius) {
    for (const Building& b : env.buildings)
        if (buildingContact(b,x,y,vehicleRadius).hit) return &b;
    return nullptr;
}

ObstacleSweep sweepObstaclesAt(const EnvironmentWorld& env, double x, double y,
                               double dx, double dy, double vehicleRadius) {
    ObstacleSweep out;
    if (!std::isfinite(x) || !std::isfinite(y) || !std::isfinite(dx) ||
        !std::isfinite(dy) || !std::isfinite(vehicleRadius) || vehicleRadius < 0)
        return out;
    // Trunk discs: exact swept-circle quadratic (no sampling).
    for (const TreeObstacle& t : env.trees) {
        const SweepContact c = sweepCircleDisc(x, y, dx, dy, vehicleRadius,
                                               t.x, t.y, t.trunkR);
        if (c.hit && c.toi < out.toi) {
            out.hit = true;
            out.toi = c.toi;
            out.nx = c.nx;
            out.ny = c.ny;
            out.penetration = c.penetration;
            out.tree = &t;
            out.building = nullptr;
        }
    }
    // Building footprints: source polygons or legacy rectangles, with an
    // AABB broadphase over the whole swept path.
    const double loX = std::min(x, x + dx), hiX = std::max(x, x + dx);
    const double loY = std::min(y, y + dy), hiY = std::max(y, y + dy);
    const double margin = vehicleRadius + 0.5;
    for (const Building& b : env.buildings) {
        if (hiX < b.x - 0.5 * b.w - margin || loX > b.x + 0.5 * b.w + margin ||
            hiY < b.y - 0.5 * b.h - margin || loY > b.y + 0.5 * b.h + margin)
            continue;
        SweepContact c;
        if (!b.footprint.empty()) {
            c = sweepCirclePolygon(b.footprint, x, y, dx, dy, vehicleRadius);
        } else {
            const Polygon2 rect = {{b.x - 0.5 * b.w, b.y - 0.5 * b.h},
                                   {b.x + 0.5 * b.w, b.y - 0.5 * b.h},
                                   {b.x + 0.5 * b.w, b.y + 0.5 * b.h},
                                   {b.x - 0.5 * b.w, b.y + 0.5 * b.h}};
            c = sweepCirclePolygon(rect, x, y, dx, dy, vehicleRadius);
        }
        if (c.hit && c.toi < out.toi) {
            out.hit = true;
            out.toi = c.toi;
            out.nx = c.nx;
            out.ny = c.ny;
            out.penetration = c.penetration;
            out.building = &b;
            out.tree = nullptr;
        }
    }
    return out;
}

void generateBuildings(const RoadNetwork& net,
                       const std::vector<Zone>& zones,
                       const BuildingConfig& cfg,
                       EnvironmentWorld& out) {
    out.buildings.clear();
    auto fits = [&](double x, double y, double r) {
        if (std::sqrt(x * x + y * y) > cfg.maxRadius) return false;
        // Road corridor: keep clear of every carriageway — buildings sit
        // at least 9 m beyond the road edge (off-road driving + wide
        // multi-lane roads made the old 3 m margin a wall trap).
        for (std::size_t li = 0; li < net.lanes.size(); ++li) {
            const LaneProjection p =
                net.projectToLane(static_cast<int>(li), x, y);
            const double clearance =
                std::max(15.0, 0.5 * net.lanes[li].width + 9.0);
            // The EDGE must clear the corridor, not just the centre:
            // grow the check by the footprint's conservative radius.
            if (p.distance >= 0.0 && p.distance < clearance + r)
                return false;
        }
        // Never in water.
        for (const RiverPath& rv : out.rivers) {
            const double d = riverDistance(rv, x, y);
            if (d >= 0.0 && d < 0.5 * rv.width + r) return false;
        }
        // No overlaps.
        for (const Building& b : out.buildings) {
            const double dx = b.x - x, dy = b.y - y;
            const double rr = buildingRadius(b) + r;
            if (dx * dx + dy * dy < rr * rr) return false;
        }
        return true;
    };
    auto tryPlace = [&](double x, double y, int kind, int salt,
                        double wOver = 0.0, double hOver = 0.0,
                        int floorsOver = 0) {
        Building b;
        b.kind = kind;
        if (kind == 1) { // warehouse: long, low
            b.w = 18.0 + 8.0 * j01(salt, 3.1);
            b.h = 10.0 + 4.0 * j01(salt, 5.7);
            b.floors = 1;
        } else if (kind == 2) { // shed / workshop
            b.w = 8.0 + 4.0 * j01(salt, 7.3);
            b.h = 6.0 + 3.0 * j01(salt, 9.1);
            b.floors = 1;
        } else if (kind == 3) { // tower
            b.w = 12.0 + 4.0 * j01(salt, 2.2);
            b.h = 12.0 + 4.0 * j01(salt, 4.4);
            b.floors = 6 + static_cast<int>(3 * j01(salt, 6.6));
        } else if (kind == 6) { // skyscraper: city-center high-rise
            b.w = 14.0 + 6.0 * j01(salt, 2.9);
            b.h = 14.0 + 6.0 * j01(salt, 4.1);
            b.floors = 22 + static_cast<int>(18 * j01(salt, 6.2));
        } else if (kind == 7) { // market: wide, low, with stalls
            b.w = 16.0 + 8.0 * j01(salt, 7.9);
            b.h = 10.0 + 6.0 * j01(salt, 8.4);
            b.floors = 1 + static_cast<int>(j01(salt, 9.3));
        } else { // city block
            b.w = 10.0 + 6.0 * j01(salt, 1.1);
            b.h = 8.0 + 6.0 * j01(salt, 8.8);
            b.floors = 2 + static_cast<int>(3 * j01(salt, 5.5));
        }
        if (wOver > 0.0) { // mall / shops overrides
            b.w = wOver;
            b.h = hOver;
            b.floors = floorsOver;
        }
        b.x = x;
        b.y = y;
        if (!fits(x, y, buildingRadius(b))) return false;
        out.buildings.push_back(b);
        return true;
    };
    // City clusters around every service zone (garages get workshops,
    // depots get warehouses, the rest get blocks + the occasional tower).
    int salt = 0;
    for (const Zone& z : zones) {
        if (z.lane < 0 || z.lane >= static_cast<int>(net.lanes.size()))
            continue;
        const LaneSample mid = net.sampleLane(z.lane, 0.5 * (z.s0 + z.s1));
        for (int i = 0; i < cfg.perZone; ++i) {
            const double ang = i * 2.399963 + salt * 1.618034;
            const double rad =
                cfg.zoneRadius * (0.55 + 0.45 * j01(i, salt + 0.7));
            const double x = mid.x + std::cos(ang) * rad;
            const double y = mid.y + std::sin(ang) * rad;
            int kind = 0;
            double wOver = 0.0, hOver = 0.0;
            int floorsOver = 0;
            if (z.type == ZoneType::Garage) {
                kind = (i % 2 == 0) ? 2 : 1;
            } else if (z.type == ZoneType::Depot) {
                kind = (i % 3 == 0) ? 1 : 0;
            } else if (i % 11 == 0) {
                kind = 6; // skyscraper: city-center high-rise
            } else if (i % 13 == 0) {
                kind = 7; // market: crowd ambience + stalls for the shell
            } else if (i % 9 == 0) {
                kind = 4; // mall: wide, low
                wOver = 24.0 + 6.0 * j01(i, salt + 1.3);
                hOver = 16.0 + 4.0 * j01(i, salt + 1.7);
                floorsOver = 1 + static_cast<int>(2 * j01(i, salt + 1.9));
            } else if (i % 5 == 0) {
                kind = 5; // shops row: small units
                wOver = 7.0 + 2.0 * j01(i, salt + 2.1);
                hOver = 5.0 + 1.5 * j01(i, salt + 2.3);
                floorsOver = 1;
            } else {
                kind = (i % 4 == 0) ? 3 : 0;
            }
            tryPlace(x, y, kind, salt * 31 + i, wOver, hOver, floorsOver);
            ++salt;
        }
        ++salt;
    }
    // Roadside strategic structures: warehouses/sheds at a fixed stride,
    // alternating sides, outside the corridor.
    for (std::size_t li = 0; li < net.lanes.size(); ++li) {
        const Lane& lane = net.lanes[li];
        int i = 0;
        for (double s = 0.5 * cfg.roadsideStride; s < lane.length;
             s += cfg.roadsideStride) {
            const LaneSample sm = net.sampleLane(static_cast<int>(li), s);
            const double side = (i % 2 == 0) ? 1.0 : -1.0;
            const double off = side * ((0.5 * lane.width + 14.0) +
                                       7.0 * j01(i, li * 2.7 + 1.0));
            const double x = sm.x - std::sin(sm.heading) * off;
            const double y = sm.y + std::cos(sm.heading) * off;
            const int kind = (i % 3 == 0) ? 1 : (i % 3 == 1) ? 2 : 0;
            tryPlace(x, y, kind, static_cast<int>(li) * 97 + i);
            ++i;
        }
    }
}

bool loadEnvironment(const std::filesystem::path& path,
                     const RoadNetwork& net, EnvironmentWorld& out,
                     std::string& error) {
    std::ifstream f(path);
    if (!f) {
        error = "cannot open " + path.string();
        return false;
    }
    json j;
    try {
        j = json::parse(f);
    } catch (const std::exception& e) {
        error = std::string("environment JSON error: ") + e.what();
        return false;
    }
    out.trees.clear();
    out.rivers.clear();
    out.streetlights.clear();
    out.buildings.clear();
    out.terrainPatches.clear();
    out.mudPatches.clear();
    out.fords.clear();
    out.potholes.clear();
    out.speedHumps.clear();
    out.roadWear.clear();
    out.tolls.clear();
    out.flyovers.clear();
    out.sites.clear();
    out.laneGround.clear();
    out.groundDatumM = 0.0;
    out.tunnels.clear();
    // Streetlights: deterministic 45 m grid on paved city lanes (sett),
    // alternating sides — placed regardless of the optional section.
    // NOTE: sampleLane indexes the lane VECTOR; JSON ids may skip (10, 11),
    // so iterate by index, never by lane.id.
    for (std::size_t li = 0; li < net.lanes.size(); ++li) {
        const Lane& lane = net.lanes[li];
        if (lane.surface != SurfaceType::Sett) continue;
        bool side = true;
        for (double s = 30.0; s < lane.length; s += 45.0) {
            const LaneSample sm = net.sampleLane(static_cast<int>(li), s);
            const double off = (side ? 1.0 : -1.0) *
                               (0.5 * lane.width + 1.5);
            Streetlight sl;
            sl.lane = static_cast<int>(li); // vector index (ids may skip)
            sl.s = s;
            sl.x = sm.x - std::sin(sm.heading) * off;
            sl.y = sm.y + std::cos(sm.heading) * off;
            out.streetlights.push_back(sl);
            side = !side;
        }
    }
    // Off-road terrain (Phase 7.9d): mud pits + fords. Authored arrays.
    if (j.contains("environment") && j.at("environment").is_object()) {
        const json& env = j.at("environment");
        try {
            if (env.contains("terrainPatches") && env.at("terrainPatches").is_array()) {
                for (const json& pj : env.at("terrainPatches")) {
                    TerrainPatch p;
                    p.x = pj.at("x").get<double>(); p.y = pj.at("y").get<double>();
                    p.r = pj.value("r", 10.0);
                    const std::string type = pj.value("surface", std::string());
                    if (std::isfinite(p.x) && std::isfinite(p.y) && std::isfinite(p.r) &&
                        p.r > 1.0 && (type == "sand" || type == "rock")) {
                        p.surface = surfaceFromString(type);
                        out.terrainPatches.push_back(p);
                    }
                }
            }
            if (env.contains("mudpits") && env.at("mudpits").is_array()) {
                for (const json& mj : env.at("mudpits")) {
                    MudPatch m;
                    m.x = mj.at("x").get<double>();
                    m.y = mj.at("y").get<double>();
                    m.r = mj.value("r", 8.0);
                    if (m.r > 1.0) out.mudPatches.push_back(m);
                }
            }
            if (env.contains("fords") && env.at("fords").is_array()) {
                for (const json& fj : env.at("fords")) {
                    Ford f;
                    f.lane = fj.value("lane", -1);
                    f.s0 = fj.value("s0", 0.0);
                    f.s1 = fj.value("s1", 0.0);
                    if (f.lane >= 0 &&
                        f.lane < static_cast<int>(net.lanes.size()) &&
                        f.s1 > f.s0) {
                        out.fords.push_back(f);
                    }
                }
            }
            if (env.contains("potholes") && env.at("potholes").is_array()) {
                for (const json& pj : env.at("potholes")) {
                    Pothole p;
                    p.lane = pj.value("lane", -1);
                    p.s = pj.value("s", 0.0);
                    p.r = pj.value("r", 2.0);
                    p.depth = pj.value("depth", 0.12);
                    if (p.lane >= 0 &&
                        p.lane < static_cast<int>(net.lanes.size())) {
                        if (!std::isfinite(p.s) || !std::isfinite(p.r) || !std::isfinite(p.depth) ||
                            p.s < 0.0 || p.s > net.lane(p.lane).length || p.r <= 0.0 || p.r > 10.0 ||
                            p.depth <= 0.0 || p.depth > 0.5) {
                            error = "pothole needs a valid station, radius (0,10] m and depth (0,0.5] m";
                            return false;
                        }
                        out.potholes.push_back(p);
                    }
                }
            }
            if (env.contains("roadWear") && env.at("roadWear").is_array()) {
                for (const json& wj : env.at("roadWear")) {
                    RoadWear w;
                    w.lane = wj.value("lane", -1);
                    w.s0 = wj.value("s0", 0.0);
                    w.s1 = wj.value("s1", 0.0);
                    w.severity = std::clamp(wj.value("severity", 0.5), 0.0, 1.0);
                    if (w.lane >= 0 &&
                        w.lane < static_cast<int>(net.lanes.size()) &&
                        w.s1 > w.s0) {
                        out.roadWear.push_back(w);
                    }
                }
            }
            if (env.contains("speedHumps") && env.at("speedHumps").is_array()) {
                for (const json& hj : env.at("speedHumps")) {
                    SpeedHump h;
                    h.lane = hj.value("lane", -1);
                    h.s = hj.value("s", 0.0);
                    h.length = hj.value("length", 3.66);
                    h.height = hj.value("height", 0.076);
                    if (h.lane >= 0 && h.lane < static_cast<int>(net.lanes.size()) &&
                        std::isfinite(h.s) && std::isfinite(h.length) && std::isfinite(h.height) &&
                        h.length >= 1.0 && h.length <= 12.0 && h.height > 0.0 && h.height <= 0.15 &&
                        h.s - h.length / 2 >= 0 && h.s + h.length / 2 <= net.lane(h.lane).length)
                        out.speedHumps.push_back(h);
                }
            }
            if (env.contains("tolls") && env.at("tolls").is_array()) {
                for (const json& tj : env.at("tolls")) {
                    Toll t;
                    t.lane = tj.value("lane", -1);
                    t.s = tj.value("s", 0.0);
                    t.name = tj.value("name", std::string("toll"));
                    if (t.lane >= 0 &&
                        t.lane < static_cast<int>(net.lanes.size())) {
                        out.tolls.push_back(t);
                    }
                }
            }
            if (env.contains("sites") && env.at("sites").is_array()) {
                for (const json& sj : env.at("sites")) {
                    Site st;
                    st.lane = sj.value("lane", -1);
                    st.s0 = sj.value("s0", 0.0);
                    st.s1 = sj.value("s1", 0.0);
                    st.name = sj.value("name", std::string("works"));
                    if (st.lane >= 0 &&
                        st.lane < static_cast<int>(net.lanes.size()) &&
                        st.s1 > st.s0) {
                        out.sites.push_back(st);
                    }
                }
            }
            if (env.contains("flyovers") && env.at("flyovers").is_array()) {
                for (const json& fj : env.at("flyovers")) {
                    Flyover f;
                    f.lane = fj.value("lane", -1);
                    f.s0 = fj.value("s0", 0.0);
                    f.s1 = fj.value("s1", 0.0);
                    f.h = fj.value("h", 6.5);
                    f.h0 = fj.value("h0", f.h);
                    f.h1 = fj.value("h1", f.h);
                    f.rampLen = fj.value("rampLen", -1.0);
                    f.rampIn = fj.value("rampIn", true);
                    f.rampOut = fj.value("rampOut", true);
                    f.name = fj.value("name", std::string("flyover"));
                    f.status = fj.value("status", std::string(""));
                    f.method = fj.value("method", std::string(""));
                    f.confidence = fj.value("confidence", std::string(""));
                    if (f.status == "measured") {
                        const std::string sha = fj.value("surveySourceSha256", std::string(""));
                        bool hex64 = sha.size() == 64;
                        for (char ch : sha) {
                            if (!((ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F'))) {
                                hex64 = false;
                            }
                        }
                        if (!hex64) {
                            error = "flyover height labelled 'measured' requires 64-hex surveySourceSha256";
                            return false;
                        }
                    }
                    if (f.lane >= 0 &&
                        f.lane < static_cast<int>(net.lanes.size()) &&
                        f.s1 > f.s0) {
                        out.flyovers.push_back(f);
                    }
                }
            }
            if (env.contains("groundDatumM")) {
                const double dm = env.at("groundDatumM").get<double>();
                if (!std::isfinite(dm)) {
                    error = "groundDatumM must be finite";
                    return false;
                }
                out.groundDatumM = dm;
            }
            if (env.contains("laneGround") && env.at("laneGround").is_array()) {
                const json& lg = env.at("laneGround");
                out.laneGround.resize(lg.size());
                for (std::size_t li = 0; li < lg.size(); ++li) {
                    if (!lg[li].is_array()) continue;
                    LaneGroundProfile prof;
                    prof.s.reserve(lg[li].size());
                    prof.z.reserve(lg[li].size());
                    double prevS = -1e30;
                    for (const json& pt : lg[li]) {
                        if (!pt.is_array() || pt.size() < 2) {
                            error = "laneGround sample must be [station, groundM]";
                            return false;
                        }
                        const double sVal = pt[0].get<double>();
                        const double zVal = pt[1].get<double>();
                        if (!std::isfinite(sVal) || !std::isfinite(zVal) || sVal + 1e-9 < prevS) {
                            error = "laneGround stations must be finite and non-decreasing";
                            return false;
                        }
                        prevS = std::max(prevS, sVal);
                        prof.s.push_back(sVal);
                        prof.z.push_back(zVal);
                    }
                    out.laneGround[li] = std::move(prof);
                }
            }
            if (env.contains("tunnels") && env.at("tunnels").is_array()) {
                for (const json& tj : env.at("tunnels")) {
                    TunnelInfo t;
                    t.wayId = tj.value("wayId", -1);
                    t.name = tj.value("name", std::string("tunnel"));
                    t.status = tj.value("status", std::string(""));
                    t.method = tj.value("method", std::string(""));
                    if (t.status != "topology-only") {
                        error = "tunnel entries must have status 'topology-only'";
                        return false;
                    }
                    if (tj.contains("lanes") && tj.at("lanes").is_array()) {
                        for (const json& lj : tj.at("lanes")) t.lanes.push_back(lj.get<int>());
                    }
                    out.tunnels.push_back(std::move(t));
                }
            }
        } catch (const std::exception& e) {
            error = std::string("off-road terrain JSON error: ") + e.what();
            return false;
        }
    }

    // The planar hump contact/render overlay is supported on ground-level
    // lanes only. Reject overlaps with bridge/flyover profiles rather than
    // drawing a hump at a different height to its road.
    std::erase_if(out.speedHumps, [&](const SpeedHump& h) {
        const double start = h.s - h.length*0.5, end = h.s + h.length*0.5;
        for (const auto& b : net.bridges)
            if (b.lane == h.lane && start <= b.s1 + 18.0 && end >= b.s0 - 18.0) return true;
        for (const auto& f : out.flyovers) {
            const double ramp = flyoverRampLength(f);
            if (f.lane == h.lane && start <= f.s1 + ramp && end >= f.s0 - ramp) return true;
        }
        return false;
    });

    if (!j.contains("environment")) return true; // optional section

    const json& env = j.at("environment");
    try {
        // Explicit trees first (authored landmarks).
        if (env.contains("trees") && env.at("trees").is_array()) {
            for (const auto& tj : env.at("trees")) {
                TreeObstacle t;
                t.x = tj.at("x").get<double>();
                t.y = tj.at("y").get<double>();
                t.trunkR = tj.value("r", 0.45);
                t.kind = tj.value("kind", 0);
                out.trees.push_back(t);
            }
        }
        // Forest clusters: deterministic placement along lanes.
        if (env.contains("forests") && env.at("forests").is_array()) {
            for (const auto& fj : env.at("forests")) {
                ForestSpec spec;
                spec.lane = fj.value("lane", -1);
                spec.s0 = fj.value("s0", 0.0);
                spec.s1 = fj.value("s1", 0.0);
                spec.side = fj.value("side", 1);
                spec.count = fj.value("count", 10);
                spec.minOffset = fj.value("minOffset", 7.0);
                spec.maxOffset = fj.value("maxOffset", 20.0);
                spec.spread = fj.value("spread", 8.0);
                spec.kind = fj.value("kind", 0);
                if (spec.lane < 0 ||
                    spec.lane >= static_cast<int>(net.laneCount())) {
                    continue;
                }
                // Golden-ratio longitudinal step + sinusoidal lateral jitter:
                // same spec -> same world, no RNG anywhere.
                const double step =
                    spec.count > 1
                        ? (spec.s1 - spec.s0) / static_cast<double>(spec.count - 1)
                        : 0.0;
                for (int i = 0; i < spec.count; ++i) {
                    const double sJitter =
                        spec.spread * std::sin(static_cast<double>(i) * 2.399963);
                    const double s = spec.s0 + step * i + sJitter;
                    const double phase =
                        static_cast<double>(spec.lane) * 0.7 +
                        static_cast<double>(i) * 1.618034;
                    const double lat =
                        spec.minOffset +
                        (spec.maxOffset - spec.minOffset) *
                            (0.5 + 0.5 * std::sin(phase));
                    const double off = spec.side * lat;
                    const LaneSample sm = net.sampleLane(spec.lane, s);
                    TreeObstacle t;
                    t.x = sm.x - std::sin(sm.heading) * off;
                    t.y = sm.y + std::cos(sm.heading) * off;
                    t.kind = spec.kind;
                    t.trunkR = spec.kind == 2 ? 0.9 : 0.45;
                    out.trees.push_back(t);
                }
            }
        }
        // Rivers: flow polylines with flowage metadata (depth, bed slope).
        if (env.contains("rivers") && env.at("rivers").is_array()) {
            for (const auto& rj : env.at("rivers")) {
                RiverPath r;
                r.name = rj.value("name", "river");
                r.width = rj.value("width", 8.0);
                r.flowSpeed = std::clamp(rj.value("flowSpeed", 0.5), 0.0, 3.0);
                r.depth = std::clamp(rj.value("depth", 1.5), 0.2, 50.0);
                r.bedSlope = rj.value("bedSlope", 0.0);
                for (const auto& p : rj.at("points")) {
                    r.px.push_back(p[0].get<double>());
                    r.py.push_back(p[1].get<double>());
                }
                out.rivers.push_back(std::move(r));
            }
        }
        // Pedestrian crossings: authored zebra windows on city/village lanes.
        if (env.contains("crossings") && env.at("crossings").is_array()) {
            for (const auto& cj : env.at("crossings")) {
                Crossing c;
                c.lane = cj.value("lane", -1);
                c.s0 = cj.value("s0", 0.0);
                c.s1 = cj.value("s1", 0.0);
                c.stripeWidth = cj.value("stripeWidth", 0.5);
                c.stripeGap = cj.value("stripeGap", 0.45);
                if (c.lane >= 0 && c.lane < static_cast<int>(net.laneCount()) &&
                    c.s1 > c.s0) {
                    out.crossings.push_back(c);
                }
            }
        }
        // Gas stations: authored roadside fuel stops.
        if (env.contains("gasStations") && env.at("gasStations").is_array()) {
            for (const auto& gj : env.at("gasStations")) {
                GasStation g;
                g.x = gj.value("x", 0.0);
                g.y = gj.value("y", 0.0);
                g.w = gj.value("w", 18.0);
                g.d = gj.value("d", 14.0);
                g.pumps = static_cast<int>(gj.value("pumps", 4));
                g.name = gj.value("name", "fuel");
                out.gasStations.push_back(g);
            }
        }
        // Auto-generate crossings on city/village lanes at regular intervals
        // when none are authored, so the shell always has zebra markings.
        if (out.crossings.empty()) {
            for (const Lane& lane : net.lanes) {
                if (lane.biome != "city" && lane.biome != "village") continue;
                if (lane.length < 80.0) continue;
                for (double s = 60.0; s < lane.length - 20.0; s += 220.0) {
                    Crossing c;
                    c.lane = lane.id;
                    c.s0 = s;
                    c.s1 = s + 4.0;
                    out.crossings.push_back(c);
                }
            }
        }
        // Auto-generate gas stations on city lanes at intervals.
        if (out.gasStations.empty()) {
            int gi = 0;
            for (const Lane& lane : net.lanes) {
                if (lane.biome != "city") continue;
                for (double s = 120.0; s < lane.length - 30.0; s += 340.0) {
                    const LaneSample sm = net.sampleLane(lane.id, s);
                    const double side = (gi % 2 == 0) ? 1.0 : -1.0;
                    const double off = side * (lane.width * 0.5 + 16.0);
                    GasStation g;
                    g.x = sm.x - std::sin(sm.heading) * off;
                    g.y = sm.y + std::cos(sm.heading) * off;
                    g.name = "fuel_" + std::to_string(gi);
                    g.pumps = 4 + (gi % 3);
                    out.gasStations.push_back(g);
                    ++gi;
                }
            }
        }
        // Corner/curve characterization from lane geometry.
        computeCurves(net, out);
    } catch (const std::exception& e) {
        error = std::string("environment parse error: ") + e.what();
        return false;
    }
    // Generate only after reading rivers so footprint clearance includes water.
    // City clusters and roadside structures use optional knob overrides.
    {
        BuildingConfig bcfg;
        if (j.contains("environment") &&
            j.at("environment").contains("buildings") &&
            j.at("environment").at("buildings").is_object()) {
            const json& bj = j.at("environment").at("buildings");
            bcfg.perZone = bj.value("perZone", bcfg.perZone);
            bcfg.zoneRadius = bj.value("zoneRadius", bcfg.zoneRadius);
            bcfg.roadsideStride =
                bj.value("roadsideStride", bcfg.roadsideStride);
            bcfg.maxRadius = bj.value("maxRadius", bcfg.maxRadius);
        }
        std::vector<Zone> zones;
        std::string zerr;
        if (world::JobSystem::loadZones(path, zones, zerr)) {
            generateBuildings(net, zones, bcfg, out);
        }
    }

    // Source-shaped simple building prisms. Reject invalid rings rather than
    // replacing them with bounding boxes (which would fill streets/courtyards).
    try {
        if (env.contains("sourceBuildings")) {
            const auto& buildings=env.at("sourceBuildings");
            if (!buildings.is_array() || buildings.size()>10000) {
                error="sourceBuildings must be an array with at most 10000 entries";
                return false;
            }
            std::vector<std::string> ids;
            for (const auto& item:buildings) {
                Building b;
                b.sourceId=item.at("sourceId").get<std::string>();
                if (b.sourceId.empty() || std::find(ids.begin(),ids.end(),b.sourceId)!=ids.end()) {
                    error="sourceBuildings has empty or duplicate sourceId"; return false;
                }
                ids.push_back(b.sourceId);
                b.name=item.value("name",std::string{});
                b.heightStatus=item.at("heightStatus").get<std::string>();
                b.heightM=item.at("heightM").get<double>();
                b.floors=item.value("floors",3);
                b.kind=std::clamp(item.value("kind",0),0,7);
                const auto& footprint=item.at("footprint");
                if(!footprint.is_array() || footprint.size()<3 || footprint.size()>512) {
                    error="source building footprint needs 3..512 points";return false;
                }
                for (const auto& p:footprint) {
                    if (!p.is_array() || p.size()!=2) {error="invalid source building point"; return false;}
                    b.footprint.push_back({p[0].get<double>(),p[1].get<double>()});
                }
                if (!validPolygon2(b.footprint) || !std::isfinite(b.heightM) ||
                    b.heightM<0.5 || b.heightM>1000 || b.floors<1 || b.floors>200 || b.heightStatus.empty()) {
                    error="invalid source building geometry/height: "+b.sourceId; return false;
                }
                double minX=b.footprint[0][0],maxX=minX,minY=b.footprint[0][1],maxY=minY;
                for (const auto& p:b.footprint) {
                    minX=std::min(minX,p[0]);maxX=std::max(maxX,p[0]);
                    minY=std::min(minY,p[1]);maxY=std::max(maxY,p[1]);
                }
                b.x=(minX+maxX)*0.5;b.y=(minY+maxY)*0.5;
                b.w=maxX-minX;b.h=maxY-minY;
                out.buildings.push_back(std::move(b));
            }
        }
    } catch (const std::exception& e) {
        error=std::string("source building parse error: ")+e.what(); return false;
    }

    // Optional deterministic riparian trees: actual collision trunks are kept
    // well clear of lanes, buildings, water and existing trees. No invisible
    // decorative trunks or procedural objects in the carriageway.
    if (env.contains("riparianSpacing") && env.at("riparianSpacing").is_number()) {
        const double spacing = env.at("riparianSpacing").get<double>();
        if (std::isfinite(spacing) && spacing >= 15.0 && spacing <= 200.0) {
            int seed = 0;
            for (const auto& river : out.rivers) {
                const std::size_t count = std::min(river.px.size(), river.py.size());
                for (std::size_t i = 0; i + 1 < count; ++i) {
                    const double dx = river.px[i+1]-river.px[i], dy = river.py[i+1]-river.py[i];
                    const double len = std::hypot(dx,dy);
                    if (len < 1e-6) continue;
                    for (double d = spacing*0.5; d < len; d += spacing) for (int side : {-1, 1}) {
                        const int salt = ++seed;
                        if (j01(salt, 14.8) < 0.14) continue; // natural gaps
                        const double along = std::clamp(d + (j01(salt, 2.4)-0.5)*spacing*0.5, 0.0, len);
                        const double offset = river.width*0.5 + 4.0 + 7.0*j01(salt, 5.7);
                        const double x = river.px[i] + dx*along/len - side*dy*offset/len;
                        const double y = river.py[i] + dy*along/len + side*dx*offset/len;
                        if (std::hypot(x,y) > 1200.0 || buildingAt(out,x,y,2.0)) continue;
                        bool clear = true;
                        for (std::size_t li=0; li<net.lanes.size() && clear; ++li) {
                            const auto p = net.projectToLane(static_cast<int>(li),x,y);
                            if (p.distance < net.lanes[li].width*0.5 + 10.0) clear = false;
                        }
                        for (const auto& r : out.rivers) if (riverAt(r,x,y)) clear = false;
                        for (const auto& t : out.trees)
                            if (std::hypot(t.x-x,t.y-y) < t.trunkR + 4.5) clear = false;
                        if (clear) out.trees.push_back({x,y,0.34 + 0.22*j01(salt,8.1),0});
                    }
                }
            }
        }
    }
    return true;
}

} // namespace aura::world
