#include "aura/world/environment.hpp"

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

bool riverAt(const RiverPath& r, double x, double y) {
    const double d = riverDistance(r, x, y);
    return d >= 0.0 && d < 0.5 * r.width;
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
            const double off = side ? 5.5 : -5.5;
            Streetlight sl;
            sl.lane = static_cast<int>(li); // vector index (ids may skip)
            sl.s = s;
            sl.x = sm.x - std::sin(sm.heading) * off;
            sl.y = sm.y + std::cos(sm.heading) * off;
            out.streetlights.push_back(sl);
            side = !side;
        }
    }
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
        // Rivers: flow polylines.
        if (env.contains("rivers") && env.at("rivers").is_array()) {
            for (const auto& rj : env.at("rivers")) {
                RiverPath r;
                r.name = rj.value("name", "river");
                r.width = rj.value("width", 8.0);
                for (const auto& p : rj.at("points")) {
                    r.px.push_back(p[0].get<double>());
                    r.py.push_back(p[1].get<double>());
                }
                out.rivers.push_back(std::move(r));
            }
        }
    } catch (const std::exception& e) {
        error = std::string("environment parse error: ") + e.what();
        return false;
    }
    return true;
}

} // namespace aura::world
