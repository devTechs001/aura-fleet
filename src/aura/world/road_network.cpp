#include "aura/world/road_network.hpp"

#include "aura/world/surfaces.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <sstream>

#include <nlohmann/json.hpp>

namespace aura::world {
namespace {

using json = nlohmann::json;

constexpr double kStationSpacing = 4.0;   // resample resolution [m]
constexpr double kMuMin = 0.2, kMuMax = 1.0;
// Width = carriageway width (Phase 7.9c multi-lane): 1 lane (3.5) up to
// 8 city sub-lanes (8 x 3.5 = 28 m) + margin.
constexpr double kWidthMin = 2.5, kWidthMax = 30.0;

double wrapAngle(double a) {
    while (a > M_PI) a -= 2.0 * M_PI;
    while (a < -M_PI) a += 2.0 * M_PI;
    return a;
}

void resampleLane(Lane& lane) {
    // Cumulative arclength over the authored polyline (closed: wrap segment).
    const std::size_t n = lane.px.size();
    std::vector<double> cx, cy, cs;
    cx.reserve(n + 1);
    cy.reserve(n + 1);
    cs.reserve(n + 1);
    cx.push_back(lane.px[0]);
    cy.push_back(lane.py[0]);
    cs.push_back(0.0);
    const std::size_t segs = lane.closed ? n : n - 1;
    for (std::size_t i = 0; i < segs; ++i) {
        const std::size_t j = (i + 1) % n;
        const double dx = lane.px[j] - lane.px[i];
        const double dy = lane.py[j] - lane.py[i];
        const double len = std::sqrt(dx * dx + dy * dy);
        if (len <= 1e-9) continue; // repeated closing/control vertex
        // Stations along this segment at ~kStationSpacing.
        const int steps = std::max(1, static_cast<int>(std::ceil(len / kStationSpacing)));
        for (int k = 1; k <= steps; ++k) {
            const double f = static_cast<double>(k) / steps;
            cx.push_back(lane.px[i] + f * dx);
            cy.push_back(lane.py[i] + f * dy);
            cs.push_back(cs.back() + len / steps);
        }
    }
    // Retain the closing endpoint and its full arclength; fmod handles wrap.
    lane.sx = std::move(cx);
    lane.sy = std::move(cy);
    lane.ss = std::move(cs);
    lane.length = lane.ss.back();
}

// Interpolate station arrays at arclength s (arrays sorted ascending).
LaneSample interpStation(const Lane& lane, double s) {
    const std::size_t m = lane.ss.size();
    LaneSample out;
    if (m == 0) return out;
    if (lane.closed) {
        s = std::fmod(s, lane.length);
        if (s < 0) s += lane.length;
    } else {
        s = std::clamp(s, 0.0, lane.length);
    }
    // Binary search the upper station.
    std::size_t hi = static_cast<std::size_t>(std::distance(
        lane.ss.begin(), std::upper_bound(lane.ss.begin(), lane.ss.end(), s)));
    if (hi >= m) hi = lane.closed ? 0 : m - 1;
    std::size_t lo = 0;
    double sLo = 0.0;
    if (hi == 0 && !lane.closed) {
        lo = 0; // s below the first station: clamp to the station itself
        sLo = lane.ss[0];
        hi = 0;
        LaneSample out;
        out.x = lane.sx[0];
        out.y = lane.sy[0];
        if (m > 1) {
            out.heading = std::atan2(lane.sy[1] - lane.sy[0],
                                     lane.sx[1] - lane.sx[0]);
        }
        out.s = s;
        return out;
    }
    lo = (hi + m - 1) % m;
    sLo = lane.ss[lo];
    const double sHi = (hi == 0 && lane.closed) ? lane.length : lane.ss[hi];
    const double span = std::max(sHi - sLo, 1e-9);
    const double f = std::clamp((s - sLo) / span, 0.0, 1.0);
    out.x = lane.sx[lo] + f * (lane.sx[hi] - lane.sx[lo]);
    out.y = lane.sy[lo] + f * (lane.sy[hi] - lane.sy[lo]);
    const double dx = lane.sx[hi] - lane.sx[lo];
    const double dy = lane.sy[hi] - lane.sy[lo];
    out.heading = std::atan2(dy, dx);
    out.s = s;
    return out;
}

} // namespace

bool RoadNetwork::build(std::string& error) {
    error.clear();
    // Bound resampling before converting ceil(length/spacing) to int or
    // allocating station vectors. Invalid/non-finite source must fail closed.
    std::size_t stationBudget = 0;
    for (const auto& light : lights) {
        if (!std::isfinite(light.cycleS) || !std::isfinite(light.greenS) ||
            !std::isfinite(light.amberS) || !std::isfinite(light.offsetS) ||
            light.cycleS <= 0 || light.greenS < 0 || light.amberS < 0 ||
            light.greenS + light.amberS > light.cycleS) {
            error = "invalid traffic-light timing";
            return false;
        }
    }
    for (Lane& lane : lanes) {
        if (lane.px.size() != lane.py.size()) {
            error = "lane " + std::to_string(lane.id) + ": XY point counts differ";
            return false;
        }
        if (lane.px.size() < 2) {
            error = "lane " + std::to_string(lane.id) + ": needs >= 2 points";
            return false;
        }
        if (!std::isfinite(lane.speedLimit) || lane.speedLimit < 0) {
            error = "lane " + std::to_string(lane.id) + ": invalid speed limit";
            return false;
        }
        double authoredLength = 0;
        for (std::size_t i = 0; i < lane.px.size(); ++i) {
            if (!std::isfinite(lane.px[i]) || !std::isfinite(lane.py[i]) ||
                std::fabs(lane.px[i]) > 1e7 || std::fabs(lane.py[i]) > 1e7) {
                error = "lane " + std::to_string(lane.id) + ": invalid local coordinate";
                return false;
            }
            if (i) {
                const double segment = std::hypot(lane.px[i] - lane.px[i - 1],
                                                 lane.py[i] - lane.py[i - 1]);
                authoredLength += segment;
                if (authoredLength > 1e6) {
                    error = "lane length exceeds 1000 km resampling budget";
                    return false;
                }
                stationBudget += static_cast<std::size_t>(
                    std::max(1.0, std::ceil(segment / kStationSpacing)));
                if (stationBudget > 2000000) {
                    error = "world exceeds two million resampled stations; split into cells";
                    return false;
                }
            }
        }
        if (authoredLength <= 0.001) {
            error = "lane " + std::to_string(lane.id) + ": collapsed geometry";
            return false;
        }
        if (!std::isfinite(lane.mu) || lane.mu < kMuMin || lane.mu > kMuMax) {
            error = "lane " + std::to_string(lane.id) + ": mu out of range";
            return false;
        }
        if (!std::isfinite(lane.width) || lane.width < kWidthMin || lane.width > kWidthMax) {
            error = "lane " + std::to_string(lane.id) + ": width out of range";
            return false;
        }
        if (lane.closed) {
            const double dx = lane.px.front() - lane.px.back();
            const double dy = lane.py.front() - lane.py.back();
            const double gap = std::sqrt(dx * dx + dy * dy);
            if (gap > 1.0) {
                error = "lane " + std::to_string(lane.id) +
                        ": closed lane endpoints do not meet";
                return false;
            }
            if (gap > 1e-9) {
                // Auto-close: repeat the first point at the end.
                lane.px.push_back(lane.px.front());
                lane.py.push_back(lane.py.front());
            }
        }
        resampleLane(lane);
    }
    for (const Lane& lane : lanes) {
        for (int nxt : lane.next) {
            if (nxt < 0 || nxt >= static_cast<int>(lanes.size())) {
                error = "lane " + std::to_string(lane.id) + ": dangling next " +
                        std::to_string(nxt);
                return false;
            }
        }
        for (const StopLine& stop : lane.stops) {
            if (!std::isfinite(stop.s) || stop.s < 0 || stop.s > lane.length) {
                error = "lane " + std::to_string(lane.id) + ": stop line out of range";
                return false;
            }
            if (stop.group < 0 || stop.group >= static_cast<int>(lights.size())) {
                error = "lane " + std::to_string(lane.id) +
                        ": stop line references missing light group";
                return false;
            }
        }
    }
    return true;
}

LaneSample RoadNetwork::sampleLane(int laneId, double s) const {
    return interpStation(lanes[static_cast<std::size_t>(laneId)], s);
}

LaneProjection RoadNetwork::projectToLane(int laneId, double x, double y) const {
    const Lane& lane = lanes[static_cast<std::size_t>(laneId)];
    LaneProjection out;
    const std::size_t m = lane.ss.size();
    if (m == 0) return out;
    // The final station already closes a loop; never test a zero-length wrap.
    double bestD2 = 1e30;
    std::size_t bestLo = 0;
    double bestF = 0.0;
    const std::size_t segs = m - 1;
    for (std::size_t i = 0; i < segs; ++i) {
        const std::size_t j = (i + 1) % m;
        const double ax = lane.sx[i], ay = lane.sy[i];
        const double bx = lane.sx[j], by = lane.sy[j];
        const double dx = bx - ax, dy = by - ay;
        const double len2 = dx * dx + dy * dy;
        double f = len2 > 1e-12 ? ((x - ax) * dx + (y - ay) * dy) / len2 : 0.0;
        f = std::clamp(f, 0.0, 1.0);
        const double cx2 = ax + f * dx - x;
        const double cy2 = ay + f * dy - y;
        const double d2 = cx2 * cx2 + cy2 * cy2;
        if (d2 < bestD2) {
            bestD2 = d2;
            bestLo = i;
            bestF = f;
        }
    }
    const std::size_t j = (bestLo + 1) % m;
    const double sLo = lane.ss[bestLo];
    const double sHi = (j == 0 && lane.closed) ? lane.length : lane.ss[j];
    out.s = sLo + bestF * (sHi - sLo);
    out.distance = std::sqrt(bestD2);
    const double dx = lane.sx[j] - lane.sx[bestLo];
    const double dy = lane.sy[j] - lane.sy[bestLo];
    out.heading = std::atan2(dy, dx);
    // Signed cross-track: LEFT of travel direction is positive.
    // leftNormal = (-sin(h), cos(h)) rotates the heading 90 deg CCW (+y side
    // when heading +x).
    const double nx = -std::sin(out.heading);
    const double ny = std::cos(out.heading);
    const double px2 = x - (lane.sx[bestLo] + bestF * dx);
    const double py2 = y - (lane.sy[bestLo] + bestF * dy);
    out.lateral = px2 * nx + py2 * ny;
    return out;
}

bool RoadNetwork::isGreen(int group, double t) const {
    if (group < 0 || group >= static_cast<int>(lights.size())) return true;
    return lights[static_cast<std::size_t>(group)].phase(t) ==
           TrafficLightGroup::Phase::Green;
}

bool loadRoadNetwork(const std::filesystem::path& path, RoadNetwork& out,
                     std::string& error) {
    std::ifstream file(path);
    if (!file) {
        error = "cannot open " + path.string();
        return false;
    }
    std::stringstream buf;
    buf << file.rdbuf();
    json j = json::parse(buf.str(), nullptr, false);
    if (j.is_discarded()) {
        error = "invalid JSON in " + path.string();
        return false;
    }
    try {
        const std::string side = j.value("trafficSide", std::string("right"));
        if (side != "left" && side != "right") {
            error = "world JSON error: trafficSide must be left or right";
            return false;
        }
        out.trafficSide = side == "left" ? TrafficSide::Left : TrafficSide::Right;
        out.spawnLane = j.value("spawn", json::object()).value("lane", 0);
        out.spawnS = j.value("spawn", json::object()).value("s", 50.0);
        out.lanes.clear();
        out.lights.clear();
        out.bridges.clear();
        for (const auto& lj : j.at("lanes")) {
            Lane lane;
            lane.id = lj.at("id").get<int>();
            lane.closed = lj.value("closed", false);
            lane.width = lj.at("width").get<double>();
            lane.lanes = std::clamp(lj.value("lanes", 2), 1, 8);
        const std::string tone = lj.value("tone", std::string("standard"));
        lane.tone = tone == "dark"   ? LaneTone::Dark
                    : tone == "rural" ? LaneTone::Rural
                                     : LaneTone::Standard;
            lane.speedLimit = lj.at("speedLimit").get<double>();
            lane.mu = lj.at("mu").get<double>();
            lane.biome = lj.value("biome", "connector");
            // Optional surface tag (Phase 7.3): overrides the authored mu
            // with the measured table value and resolves roll/dust scales.
            if (lj.contains("surface")) {
                lane.surface = surfaceFromString(lj.value("surface", "asphalt"));
                applySurfaceToLane(lane.surface, lane.mu, lane.rollScaleDry,
                                   lane.rollScaleWet, lane.dustDry);
            }
            if (!lj.at("points").is_array()) {
                error = "world JSON error: lane points must be an array";
                return false;
            }
            for (const auto& p : lj.at("points")) {
                if (!p.is_array() || p.size() != 2) {
                    error = "world JSON error: lane point must contain exactly X and Y";
                    return false;
                }
                lane.px.push_back(p[0].get<double>());
                lane.py.push_back(p[1].get<double>());
            }
            if (lj.contains("stops")) {
                for (const auto& st : lj.at("stops")) {
                    lane.stops.push_back({st.at("s").get<double>(),
                                          st.at("group").get<int>()});
                }
            }
            if (lj.contains("next")) {
                lane.next = lj.at("next").get<std::vector<int>>();
            }
            out.lanes.push_back(std::move(lane));
        }
        if (j.contains("lights")) {
            for (const auto& gj : j.at("lights")) {
                TrafficLightGroup g;
                g.cycleS = gj.value("cycleS", 60.0);
                g.greenS = gj.value("greenS", 25.0);
                g.amberS = gj.value("amberS", 3.0);
                g.offsetS = gj.value("offsetS", 0.0);
                out.lights.push_back(g);
            }
        }
        if (j.contains("bridges") && j.at("bridges").is_array()) {
            for (const auto& bj : j.at("bridges")) {
                BridgeSpan b;
                b.lane = bj.value("lane", -1);
                b.s0 = bj.value("s0", 0.0);
                b.s1 = bj.value("s1", 0.0);
                b.name = bj.value("name", "bridge");
                b.railOffset = bj.value("railOffset", 2.75);
                out.bridges.push_back(b);
            }
        }
    } catch (const std::exception& e) {
        error = std::string("world JSON error: ") + e.what();
        return false;
    }
    if (!out.build(error)) return false;
    if (out.spawnLane < 0 || out.spawnLane >= static_cast<int>(out.laneCount()) ||
        !std::isfinite(out.spawnS) || out.spawnS < 0 ||
        (j.contains("spawn") && out.spawnS > out.lane(out.spawnLane).length)) {
        error = "world spawn must reference an existing lane station"; return false;
    }
    return true;
}

} // namespace aura::world
