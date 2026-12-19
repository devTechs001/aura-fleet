#include "aura/world/source_map_streamer.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <map>
#include <unordered_set>

#include <nlohmann/json.hpp>

#include "aura/world/surfaces.hpp"

namespace aura::world {
namespace {

using json = nlohmann::json;

std::string jsonString(const json& obj, const char* key,
                       const std::string& fallback = {}) {
    if (!obj.is_object()) return fallback;
    const auto it = obj.find(key);
    if (it == obj.end() || !it->is_string()) return fallback;
    return it->get<std::string>();
}

double jsonNumber(const json& obj, const char* key, double fallback) {
    if (!obj.is_object()) return fallback;
    const auto it = obj.find(key);
    if (it == obj.end() || !it->is_number()) return fallback;
    return it->get<double>();
}

int jsonInt(const json& obj, const char* key, int fallback) {
    if (!obj.is_object()) return fallback;
    const auto it = obj.find(key);
    if (it == obj.end() || !it->is_number()) return fallback;
    return static_cast<int>(std::llround(it->get<double>()));
}

bool jsonBool(const json& obj, const char* key, bool fallback) {
    if (!obj.is_object()) return fallback;
    const auto it = obj.find(key);
    if (it == obj.end()) return fallback;
    if (it->is_boolean()) return it->get<bool>();
    if (it->is_number()) return it->get<double>() != 0.0;
    return fallback;
}

bool isDrivableHighway(const std::string& hw) {
    return hw == "motorway" || hw == "motorway_link" ||
           hw == "trunk" || hw == "trunk_link" ||
           hw == "primary" || hw == "primary_link" ||
           hw == "secondary" || hw == "secondary_link" ||
           hw == "tertiary" || hw == "tertiary_link" ||
           hw == "unclassified" || hw == "residential" ||
           hw == "living_street" || hw == "service" || hw == "road";
}

double speedLimitForHighway(const std::string& hw) {
    if (hw == "motorway") return 27.8;       // 100 km/h
    if (hw == "trunk") return 22.2;          // 80 km/h
    if (hw == "motorway_link" || hw == "trunk_link") return 16.7;
    if (hw == "primary") return 16.7;        // 60 km/h
    if (hw == "secondary") return 13.9;      // 50 km/h
    if (hw == "primary_link" || hw == "secondary_link") return 12.5;
    if (hw == "tertiary" || hw == "tertiary_link") return 12.5;
    if (hw == "service" || hw == "living_street") return 8.3; // 30 km/h
    return 11.1;                             // 40 km/h urban residential
}

SurfaceType mapSurfaceKind(const std::string& s) {
    if (s == "paving_stones" || s == "sett" || s == "cobblestone") {
        return SurfaceType::Sett;
    }
    if (s == "gravel" || s == "fine_gravel" || s == "compacted" ||
        s == "unpaved") {
        return SurfaceType::Gravel;
    }
    if (s == "dirt" || s == "earth" || s == "ground" || s == "mud" ||
        s == "sand") {
        return SurfaceType::Dirt;
    }
    return SurfaceType::Asphalt;
}

Polygon2 makeRectFootprint(double cx, double cy, double w, double d,
                           double yaw) {
    const double ca = std::cos(yaw);
    const double sa = std::sin(yaw);
    const double hw = 0.5 * w;
    const double hd = 0.5 * d;
    const std::array<std::pair<double, double>, 4> corners{{
        {-hw, -hd}, {+hw, -hd}, {+hw, +hd}, {-hw, +hd}
    }};
    Polygon2 poly;
    poly.reserve(4);
    for (const auto& [lx, ly] : corners) {
        poly.push_back({cx + lx * ca - ly * sa, cy + lx * sa + ly * ca});
    }
    return poly;
}

Polygon2 cleanPolygonRing(const json& arr, double ox, double oy) {
    Polygon2 ring;
    if (!arr.is_array() || arr.size() < 3) return ring;
    ring.reserve(arr.size());
    for (const auto& pt : arr) {
        if (!pt.is_array() || pt.size() < 2) continue;
        const double px = pt[0].get<double>() + ox;
        const double py = pt[1].get<double>() + oy;
        if (!ring.empty() &&
            std::hypot(px - ring.back()[0], py - ring.back()[1]) <= 0.06) {
            continue;
        }
        ring.push_back({px, py});
    }
    if (ring.size() >= 3 &&
        std::hypot(ring.front()[0] - ring.back()[0],
                   ring.front()[1] - ring.back()[1]) <= 0.06) {
        ring.pop_back();
    }
    if (!validPolygon2(ring)) return {};
    return ring;
}

double polylineLength2D(const std::vector<Point2>& pts) {
    double acc = 0.0;
    for (std::size_t i = 1; i < pts.size(); ++i) {
        acc += std::hypot(pts[i][0] - pts[i - 1][0],
                          pts[i][1] - pts[i - 1][1]);
    }
    return acc;
}

} // namespace

void SourceMapStreamer::initCentralStationSpec() {
    station_ = CentralStationSpec{};
    // Real OSM way/125299163 (amenity=bus_station) off Temple Rd & Hakati Rd
    station_.parcel = {
        {1239.96, 4.61},
        {1284.48, -86.00},
        {1332.04, -62.64},
        {1287.51, 27.98},
    };
    const double cx = station_.centerX;
    const double cy = station_.centerY;
    const double uYaw = station_.uYaw;
    const double ux = std::cos(uYaw);
    const double uy = std::sin(uYaw);
    const double vx = -uy;
    const double vy = ux;
    auto uvToXy = [&](double u, double v) -> Point2 {
        return {cx + u * ux + v * vx, cy + u * uy + v * vy};
    };
    auto xyToUv = [&](double x, double y) -> Point2 {
        const double dx = x - cx;
        const double dy = y - cy;
        return {dx * ux + dy * uy, dx * vx + dy * vy};
    };

    const Point2 b01Uv = xyToUv(station_.spawnX, station_.spawnY);
    struct RawBay {
        const char* id;
        double u, v, yaw;
        bool occupied;
    };
    const std::array<RawBay, 12> rawBays{{
        {"B01", b01Uv[0], b01Uv[1], station_.spawnYaw, false},
        {"B02", -19.5, -5.2, uYaw, true},
        {"B03", -5.0, -5.2, uYaw, true},
        {"B04", +9.5, -5.2, uYaw, true},
        {"B05", +24.0, -5.2, uYaw, true},
        {"B06", +4.0, +15.6, uYaw, true},
        {"A01", -19.5, -11.8, uYaw, true},
        {"A02", -5.0, -11.8, uYaw, true},
        {"A03", +9.5, -11.8, uYaw, true},
        {"A04", +24.0, -11.8, uYaw, true},
        {"A05", -25.0, +15.6, uYaw, true},
        {"A06", -10.5, +15.6, uYaw, true},
    }};

    station_.bays.clear();
    station_.solids.clear();
    for (const auto& rb : rawBays) {
        const Point2 xy = (std::string(rb.id) == "B01")
            ? Point2{station_.spawnX, station_.spawnY}
            : uvToXy(rb.u, rb.v);
        station_.bays.push_back(
            {rb.id, xy[0], xy[1], rb.u, rb.v, rb.yaw, rb.occupied});
        if (rb.occupied) {
            station_.solids.push_back({
                std::string("coach-") + rb.id,
                std::string("Parked coach ") + rb.id,
                makeRectFootprint(xy[0], xy[1], 13.1, 2.55, rb.yaw),
                3.68,
            });
        }
    }

    struct RawArch {
        const char* id;
        const char* name;
        double u, v, w, d, h;
    };
    const std::array<RawArch, 6> archs{{
        {"station-hall", "Central Bus Station · Ticket & Waiting Hall",
         -3.0, +22.8, 56.0, 5.4, 7.6},
        {"dispatch-kiosk", "Station Dispatch & Temple Rd Gate Office",
         +29.5, +20.8, 4.8, 3.8, 4.2},
        {"parcel-office", "Upcountry Parcels & Crew Services",
         -23.0, -24.7, 20.0, 2.8, 4.6},
        {"wall-nw", "Station NW boundary wall", -49.2, 0.0, 1.2, 48.0, 1.8},
        {"wall-sw", "Station SW boundary wall", -8.0, -26.1, 78.0, 0.8, 1.5},
        {"wall-ne-west", "Station NE Temple Rd wall",
         -9.0, +26.1, 76.0, 0.8, 1.5},
    }};
    for (const auto& ar : archs) {
        const Point2 xy = uvToXy(ar.u, ar.v);
        station_.solids.push_back({
            ar.id,
            ar.name,
            makeRectFootprint(xy[0], xy[1], ar.w, ar.d, uYaw),
            ar.h,
        });
    }
}

bool SourceMapStreamer::open(const std::filesystem::path& packDir,
                             bool enableCentralStation,
                             std::string& error) {
    open_ = false;
    hasWindow_ = false;
    manifestByGrid_.clear();
    laneTagsByWay_.clear();
    allBridges_.clear();
    turnRestrictions_.clear();
    controlNodes_.clear();
    tileCache_.clear();
    activeTileIds_.clear();
    activeBridges_.clear();
    activeSignalPoles_.clear();
    activeRoadSigns_.clear();
    enforcedTurnRestrictions_ = 0;

    const auto indexPath = packDir / "index.json";
    if (!std::filesystem::exists(indexPath)) {
        error = "source map index.json not found at " + indexPath.string();
        return false;
    }

    json idxJson;
    try {
        std::ifstream f(indexPath);
        f >> idxJson;
    } catch (const std::exception& ex) {
        error = std::string("failed to parse index.json: ") + ex.what();
        return false;
    }

    packDir_ = packDir;
    cityId_ = jsonString(idxJson, "city", "nairobi");
    cellSizeM_ = jsonNumber(idxJson, "cellSizeM", 2000.0);
    if (idxJson.contains("sourceFrameOriginLatLon") &&
        idxJson["sourceFrameOriginLatLon"].is_array() &&
        idxJson["sourceFrameOriginLatLon"].size() >= 2) {
        originLatLon_[0] = idxJson["sourceFrameOriginLatLon"][0].get<double>();
        originLatLon_[1] = idxJson["sourceFrameOriginLatLon"][1].get<double>();
    }

    if (!idxJson.contains("tiles") || !idxJson["tiles"].is_array() ||
        idxJson["tiles"].empty()) {
        error = "source map index.json contains zero tiles";
        return false;
    }
    for (const auto& t : idxJson["tiles"]) {
        if (!t.contains("grid") || !t["grid"].is_array() ||
            t["grid"].size() < 2) {
            continue;
        }
        TileManifestEntry entry;
        entry.id = jsonString(t, "id");
        entry.gx = t["grid"][0].get<int>();
        entry.gy = t["grid"][1].get<int>();
        entry.relFile = jsonString(t, "file", "tiles/" + entry.id + ".json");
        manifestByGrid_[gridKey(entry.gx, entry.gy)] = std::move(entry);
    }

    // Optional source_road_works.json sidecar (laneTags + 3D elevatedBridges)
    const auto worksPath = packDir / "source_road_works.json";
    if (std::filesystem::exists(worksPath)) {
        try {
            std::ifstream wf(worksPath);
            json wj;
            wf >> wj;
            if (wj.contains("laneTags") && wj["laneTags"].is_object()) {
                for (auto it = wj["laneTags"].begin();
                     it != wj["laneTags"].end(); ++it) {
                    if (it.value().is_array() && it.value().size() >= 2) {
                        const int ln =
                            std::clamp(it.value()[0].get<int>(), 1, 8);
                        const bool ow = it.value()[1].get<int>() != 0;
                        laneTagsByWay_[it.key()] = {ln, ow};
                    }
                }
            }
            if (wj.contains("elevatedBridges") &&
                wj["elevatedBridges"].is_array()) {
                for (const auto& bj : wj["elevatedBridges"]) {
                    if (!bj.contains("anchorXY") ||
                        !bj.contains("localPoints") ||
                        !bj["localPoints"].is_array() ||
                        bj["localPoints"].size() < 2) {
                        continue;
                    }
                    const double ax = bj["anchorXY"][0].get<double>();
                    const double ay = bj["anchorXY"][1].get<double>();
                    ElevatedBridgeRecord br;
                    br.sourceId = jsonString(bj, "sourceId");
                    br.name = jsonString(bj, "name");
                    br.highway = jsonString(bj, "highway", "primary");
                    br.surface = jsonString(bj, "surface", "asphalt");
                    br.widthM =
                        std::clamp(jsonNumber(bj, "widthM", 9.0), 3.2, 28.0);
                    br.deckHeightM =
                        std::max(2.5, jsonNumber(bj, "effectiveDeckHeightM", 5.8));
                    br.hStartM =
                        std::max(2.0, jsonNumber(bj, "hStartM", br.deckHeightM));
                    br.hEndM =
                        std::max(2.0, jsonNumber(bj, "hEndM", br.deckHeightM));
                    br.rampLenM = std::max(8.0, jsonNumber(bj, "rampLenM", 25.0));
                    br.lanes = std::clamp(jsonInt(bj, "lanes", 2), 1, 8);
                    br.oneway = jsonBool(bj, "oneway", true);
                    if (bj.contains("nodeIds") && bj["nodeIds"].is_array()) {
                        for (const auto& nid : bj["nodeIds"]) {
                            br.nodeIds.push_back(nid.get<std::int64_t>());
                        }
                    }
                    for (const auto& lp : bj["localPoints"]) {
                        if (!lp.is_array() || lp.size() < 3) continue;
                        br.points.push_back({
                            ax + lp[0].get<double>(),
                            ay + lp[1].get<double>(),
                            lp[2].get<double>(),
                        });
                    }
                    if (br.points.size() >= 2) {
                        br.rampIn = jsonBool(bj, "rampIn",
                                             br.points.front()[2] < 0.35);
                        br.rampOut = jsonBool(bj, "rampOut",
                                              br.points.back()[2] < 0.35);
                        if (!br.rampIn && br.points.front()[2] > 1.5) {
                            br.hStartM = br.points.front()[2];
                        }
                        if (!br.rampOut && br.points.back()[2] > 1.5) {
                            br.hEndM = br.points.back()[2];
                        }
                        allBridges_.push_back(std::move(br));
                    }
                }
            }
            if (wj.contains("turnRestrictions") &&
                wj["turnRestrictions"].is_array()) {
                for (const auto& rj : wj["turnRestrictions"]) {
                    TurnRestrictionRecord tr;
                    tr.sourceId = jsonString(rj, "sourceId");
                    tr.fromWayId = jsonString(rj, "fromWayId");
                    tr.toWayId = jsonString(rj, "toWayId");
                    tr.restriction = jsonString(rj, "restriction");
                    if (rj.contains("viaNodeId") &&
                        rj["viaNodeId"].is_number_integer()) {
                        tr.viaNodeId = rj["viaNodeId"].get<std::int64_t>();
                    }
                    if (!tr.fromWayId.empty() && !tr.toWayId.empty() &&
                        tr.viaNodeId > 0 && !tr.restriction.empty()) {
                        turnRestrictions_.push_back(std::move(tr));
                    }
                }
            }
        } catch (...) {
            // Sidecar is optional enhancement; keep base tile pack usable.
        }
    }

    // Optional source_road_furniture.json sidecar (traffic_signals, stop, give_way, signs)
    const auto furnPath = packDir / "source_road_furniture.json";
    if (std::filesystem::exists(furnPath)) {
        try {
            std::ifstream ff(furnPath);
            json fj;
            ff >> fj;
            constexpr double kEarthRadiusM = 6371008.8;
            constexpr double kDegToRad = 3.14159265358979323846 / 180.0;
            const double lat0 = originLatLon_[0];
            const double lon0 = originLatLon_[1];
            const double cosLat0 = std::cos(lat0 * kDegToRad);
            if (fj.contains("records") && fj["records"].is_array()) {
                for (const auto& rec : fj["records"]) {
                    if (!rec.contains("latLon") || !rec["latLon"].is_array() ||
                        rec["latLon"].size() < 2) {
                        continue;
                    }
                    RoadControlNodeRecord cn;
                    cn.sourceId = jsonString(rec, "sourceId");
                    cn.kind = jsonString(rec, "kind");
                    if (cn.kind != "traffic_signals" && cn.kind != "stop" &&
                        cn.kind != "give_way" && cn.kind != "traffic_sign") {
                        continue;
                    }
                    if (rec.contains("anchorNodeId") &&
                        rec["anchorNodeId"].is_number_integer()) {
                        cn.anchorNodeId =
                            rec["anchorNodeId"].get<std::int64_t>();
                    }
                    cn.label = jsonString(rec, "name");
                    if (cn.label.empty() && rec.contains("tags") &&
                        rec["tags"].is_object()) {
                        cn.label = jsonString(rec["tags"], "traffic_sign",
                                              cn.kind);
                    }
                    const double lat = rec["latLon"][0].get<double>();
                    const double lon = rec["latLon"][1].get<double>();
                    cn.x = (lon - lon0) * kDegToRad * kEarthRadiusM * cosLat0;
                    cn.y = (lat - lat0) * kDegToRad * kEarthRadiusM;
                    controlNodes_.push_back(std::move(cn));
                }
            }
        } catch (...) {
            // Optional road furniture sidecar.
        }
    }

    enableStation_ = enableCentralStation && (cityId_ == "nairobi");
    if (enableStation_) {
        initCentralStationSpec();
    }
    open_ = true;
    return true;
}

const SourceTileData* SourceMapStreamer::getTile(const std::string& id) const {
    const auto it = tileCache_.find(id);
    return (it == tileCache_.end()) ? nullptr : &it->second;
}

const SourceTileData* SourceMapStreamer::ensureTileLoaded(int gx, int gy) {
    const auto mIt = manifestByGrid_.find(gridKey(gx, gy));
    if (mIt == manifestByGrid_.end()) return nullptr;
    const std::string& id = mIt->second.id;
    const auto cIt = tileCache_.find(id);
    if (cIt != tileCache_.end()) return &cIt->second;

    const auto filePath = packDir_ / mIt->second.relFile;
    if (!std::filesystem::exists(filePath)) return nullptr;

    json tj;
    try {
        std::ifstream tf(filePath);
        tf >> tj;
    } catch (...) {
        return nullptr;
    }

    SourceTileData tile;
    tile.id = id;
    tile.gx = gx;
    tile.gy = gy;
    const double ox = (static_cast<double>(gx) + 0.5) * cellSizeM_;
    const double oy = (static_cast<double>(gy) + 0.5) * cellSizeM_;

    // 1. Source buildings
    if (tj.contains("buildings") && tj["buildings"].is_array()) {
        for (const auto& bj : tj["buildings"]) {
            if (!bj.contains("footprint")) continue;
            Polygon2 poly = cleanPolygonRing(bj["footprint"], ox, oy);
            if (poly.empty()) continue;
            const double area = std::fabs(polygonArea2(poly)) * 0.5;
            if (area < 5.0 || area > 95000.0) continue;

            // Keep KICC rough outer podium shell clear when KICC tower parts exist,
            // and keep Central Bus Station parcel way/125299163 clear for station bays.
            const std::string sid = jsonString(bj, "sourceId");
            if (sid == "way/1577485374") continue;
            if (enableStation_) {
                double cx = 0.0, cy = 0.0;
                for (const auto& p : poly) {
                    cx += p[0];
                    cy += p[1];
                }
                cx /= static_cast<double>(poly.size());
                cy /= static_cast<double>(poly.size());
                const double dx = cx - station_.centerX;
                const double dy = cy - station_.centerY;
                const double ux = std::cos(station_.uYaw);
                const double uy = std::sin(station_.uYaw);
                const double u = dx * ux + dy * uy;
                const double v = -dx * uy + dy * ux;
                if (std::fabs(u) < 51.5 && std::fabs(v) < 27.5) continue;
            }

            Building b{};
            b.footprint = std::move(poly);
            b.heightM = std::clamp(jsonNumber(bj, "heightM", 8.0), 2.5, 260.0);
            b.floors = std::max(1, jsonInt(bj, "floors",
                                           static_cast<int>(std::round(b.heightM / 3.4))));
            b.sourceId = sid;
            b.name = jsonString(bj, "name");
            b.heightStatus = jsonString(bj, "heightStatus", "estimated");
            double minX = b.footprint[0][0], maxX = b.footprint[0][0];
            double minY = b.footprint[0][1], maxY = b.footprint[0][1];
            for (const auto& p : b.footprint) {
                minX = std::min(minX, p[0]);
                maxX = std::max(maxX, p[0]);
                minY = std::min(minY, p[1]);
                maxY = std::max(maxY, p[1]);
            }
            b.x = 0.5 * (minX + maxX);
            b.y = 0.5 * (minY + maxY);
            b.w = std::max(1.0, maxX - minX);
            b.h = std::max(1.0, maxY - minY);
            tile.buildings.push_back(std::move(b));
        }
    }

    // 2. Source roads (drivable motor classes)
    if (tj.contains("roads") && tj["roads"].is_array()) {
        for (const auto& rj : tj["roads"]) {
            const std::string hw = jsonString(rj, "highway");
            if (!isDrivableHighway(hw)) continue;
            if (!rj.contains("points") || !rj["points"].is_array() ||
                rj["points"].size() < 2) {
                continue;
            }
            TileRoadFragment frag;
            frag.sourceId = jsonString(rj, "sourceId");
            frag.name = jsonString(rj, "name");
            frag.highway = hw;
            frag.surface = jsonString(rj, "surface", "asphalt");
            frag.startNodeIndex = jsonInt(rj, "startNodeIndex", 0);
            frag.endNodeIndex = jsonInt(rj, "endNodeIndex", 0);
            frag.widthM = std::clamp(jsonNumber(rj, "widthM", 7.0), 3.0, 28.0);

            const auto ltIt = laneTagsByWay_.find(frag.sourceId);
            if (ltIt != laneTagsByWay_.end()) {
                frag.lanes = ltIt->second.first;
                frag.oneway = ltIt->second.second;
            } else {
                frag.oneway = (hw == "motorway" || hw == "motorway_link" ||
                               hw == "trunk_link" ||
                               frag.sourceId == "way/693744690");
                frag.lanes = frag.widthM >= 12.0
                    ? 4
                    : (frag.widthM >= 6.0 ? 2 : 1);
            }
            if (frag.sourceId == "way/693744690") {
                frag.oneway = true;
                frag.lanes = std::max(2, frag.lanes);
                frag.widthM = std::max(8.2, frag.widthM);
            } else if (frag.sourceId == "way/693744691") {
                frag.lanes = std::max(2, frag.lanes);
                frag.widthM = std::max(8.5, frag.widthM);
            }

            if (rj.contains("nodeIds") && rj["nodeIds"].is_array()) {
                frag.nodeIds.reserve(rj["nodeIds"].size());
                for (const auto& nid : rj["nodeIds"]) {
                    frag.nodeIds.push_back(nid.get<std::int64_t>());
                }
            }
            frag.points.reserve(rj["points"].size());
            for (const auto& pt : rj["points"]) {
                if (!pt.is_array() || pt.size() < 2) continue;
                frag.points.push_back({
                    pt[0].get<double>() + ox,
                    pt[1].get<double>() + oy,
                });
            }
            if (frag.points.size() >= 2) {
                tile.roads.push_back(std::move(frag));
            }
        }
    }

    // 3. Mapped details (trees, lamps, waterways)
    if (tj.contains("details") && tj["details"].is_array()) {
        for (const auto& dj : tj["details"]) {
            const std::string kind = jsonString(dj, "kind");
            if (!dj.contains("points") || !dj["points"].is_array() ||
                dj["points"].empty()) {
                continue;
            }
            if (kind == "tree") {
                const auto& p0 = dj["points"][0];
                if (p0.is_array() && p0.size() >= 2) {
                    TreeObstacle tr{};
                    tr.x = p0[0].get<double>() + ox;
                    tr.y = p0[1].get<double>() + oy;
                    tr.trunkR = 0.35;
                    tr.kind = 0;
                    tile.trees.push_back(tr);
                }
            } else if (kind == "lamp") {
                const auto& p0 = dj["points"][0];
                if (p0.is_array() && p0.size() >= 2) {
                    Streetlight sl{};
                    sl.x = p0[0].get<double>() + ox;
                    sl.y = p0[1].get<double>() + oy;
                    tile.lamps.push_back(sl);
                }
            } else if (kind == "waterway" && dj["points"].size() >= 2) {
                std::string wTag;
                if (dj.contains("tags") && dj["tags"].is_object()) {
                    wTag = jsonString(dj["tags"], "waterway");
                }
                if (wTag == "drain" || wTag == "ditch") {
                    std::vector<Point2> line;
                    for (const auto& pt : dj["points"]) {
                        if (!pt.is_array() || pt.size() < 2) continue;
                        line.push_back({
                            pt[0].get<double>() + ox,
                            pt[1].get<double>() + oy,
                        });
                    }
                    if (line.size() >= 2) tile.drains.push_back(std::move(line));
                } else {
                    RiverPath rv{};
                    rv.width = 7.5;
                    rv.depth = 0.6;
                    for (const auto& pt : dj["points"]) {
                        if (!pt.is_array() || pt.size() < 2) continue;
                        rv.px.push_back(pt[0].get<double>() + ox);
                        rv.py.push_back(pt[1].get<double>() + oy);
                    }
                    if (rv.px.size() >= 2) {
                        tile.waterways.push_back(std::move(rv));
                    }
                }
            } else if (kind == "barrier" && dj["points"].size() >= 2) {
                std::string bTag;
                if (dj.contains("tags") && dj["tags"].is_object()) {
                    bTag = jsonString(dj["tags"], "barrier");
                }
                if (bTag == "guard_rail" || bTag == "kerb" ||
                    bTag == "jersey_barrier") {
                    std::vector<Point2> line;
                    for (const auto& pt : dj["points"]) {
                        if (!pt.is_array() || pt.size() < 2) continue;
                        line.push_back({
                            pt[0].get<double>() + ox,
                            pt[1].get<double>() + oy,
                        });
                    }
                    if (line.size() >= 2) {
                        tile.guardrails.push_back(std::move(line));
                    }
                }
            }
        }
    }

    // Bound cache size on long inter-county runs while keeping active 5x5 hot
    if (tileCache_.size() > 36) {
        for (auto it = tileCache_.begin(); it != tileCache_.end(); ) {
            if (std::abs(it->second.gx - gx) > 2 ||
                std::abs(it->second.gy - gy) > 2) {
                it = tileCache_.erase(it);
            } else {
                ++it;
            }
        }
    }

    auto [insIt, _] = tileCache_.emplace(id, std::move(tile));
    return &insIt->second;
}

bool SourceMapStreamer::needsWindowUpdate(double worldX, double worldY) const {
    if (!open_) return false;
    if (!hasWindow_) return true;
    const double curCx = (static_cast<double>(curGx_) + 0.5) * cellSizeM_;
    const double curCy = (static_cast<double>(curGy_) + 0.5) * cellSizeM_;
    const double trigger = 0.5 * cellSizeM_ + 250.0; // 1,250 m for 2 km tiles
    return std::fabs(worldX - curCx) > trigger ||
           std::fabs(worldY - curCy) > trigger;
}

bool SourceMapStreamer::buildWindow(double worldX, double worldY,
                                    int tileRadius, RoadNetwork& outNet,
                                    EnvironmentWorld& outEnv,
                                    std::string& error) {
    if (!open_) {
        error = "SourceMapStreamer is not open";
        return false;
    }
    tileRadius = std::clamp(tileRadius, 0, 2);
    const int gx0 = static_cast<int>(std::floor(worldX / cellSizeM_));
    const int gy0 = static_cast<int>(std::floor(worldY / cellSizeM_));

    std::vector<const SourceTileData*> tiles;
    activeTileIds_.clear();
    for (int dy = -tileRadius; dy <= tileRadius; ++dy) {
        for (int dx = -tileRadius; dx <= tileRadius; ++dx) {
            if (const SourceTileData* td = ensureTileLoaded(gx0 + dx, gy0 + dy)) {
                tiles.push_back(td);
                activeTileIds_.push_back(td->id);
            }
        }
    }
    if (tiles.empty()) {
        error = "no source tiles found near (" + std::to_string(worldX) + ", " +
                std::to_string(worldY) + ")";
        return false;
    }

    // 1. Group road fragments by sourceId and stitch cross-tile chains
    std::map<std::string, std::vector<const TileRoadFragment*>> byWay;
    for (const SourceTileData* td : tiles) {
        for (const auto& r : td->roads) {
            byWay[r.sourceId].push_back(&r);
        }
    }

    struct StitchedChain {
        std::string sourceId;
        std::string name;
        std::string highway;
        std::string surface;
        double widthM{7.0};
        int lanes{2};
        bool oneway{false};
        std::vector<std::int64_t> nodeIds;
        std::vector<Point2> points;
    };
    std::vector<StitchedChain> chains;
    chains.reserve(byWay.size());

    for (auto& [sid, frags] : byWay) {
        std::sort(frags.begin(), frags.end(),
                  [](const TileRoadFragment* a, const TileRoadFragment* b) {
                      if (a->startNodeIndex != b->startNodeIndex) {
                          return a->startNodeIndex < b->startNodeIndex;
                      }
                      return a->endNodeIndex < b->endNodeIndex;
                  });
        for (const TileRoadFragment* f : frags) {
            if (!chains.empty() && chains.back().sourceId == sid) {
                auto& prev = chains.back();
                const bool exactNodeContinuation =
                    (!prev.nodeIds.empty() && !f->nodeIds.empty() &&
                     prev.nodeIds.back() == f->nodeIds.front());
                const bool geomContinuation =
                    std::hypot(prev.points.back()[0] - f->points.front()[0],
                               prev.points.back()[1] - f->points.front()[1]) <
                    0.35;
                if (exactNodeContinuation || geomContinuation) {
                    for (std::size_t k = 1; k < f->points.size(); ++k) {
                        prev.points.push_back(f->points[k]);
                        if (k < f->nodeIds.size()) {
                            prev.nodeIds.push_back(f->nodeIds[k]);
                        }
                    }
                    continue;
                }
            }
            StitchedChain ch;
            ch.sourceId = f->sourceId;
            ch.name = f->name;
            ch.highway = f->highway;
            ch.surface = f->surface;
            ch.widthM = f->widthM;
            ch.lanes = f->lanes;
            ch.oneway = f->oneway;
            ch.nodeIds = f->nodeIds;
            ch.points = f->points;
            chains.push_back(std::move(ch));
        }
    }

    // 2. Count shared OSM node degrees across ground chains + elevated bridges
    const double minX = static_cast<double>(gx0 - tileRadius) * cellSizeM_ - 80.0;
    const double maxX =
        static_cast<double>(gx0 + tileRadius + 1) * cellSizeM_ + 80.0;
    const double minY = static_cast<double>(gy0 - tileRadius) * cellSizeM_ - 80.0;
    const double maxY =
        static_cast<double>(gy0 + tileRadius + 1) * cellSizeM_ + 80.0;

    activeBridges_.clear();
    for (const auto& br : allBridges_) {
        if (br.points.empty()) continue;
        double brMinX = br.points.front()[0], brMaxX = brMinX;
        double brMinY = br.points.front()[1], brMaxY = brMinY;
        for (const auto& pt : br.points) {
            brMinX = std::min(brMinX, pt[0]);
            brMaxX = std::max(brMaxX, pt[0]);
            brMinY = std::min(brMinY, pt[1]);
            brMaxY = std::max(brMaxY, pt[1]);
        }
        if (brMaxX >= minX && brMinX <= maxX && brMaxY >= minY &&
            brMinY <= maxY) {
            activeBridges_.push_back(br);
        }
    }

    std::unordered_map<std::int64_t, int> nodeUseCount;
    for (const auto& ch : chains) {
        for (std::int64_t nid : ch.nodeIds) {
            if (nid != 0) ++nodeUseCount[nid];
        }
    }
    for (const auto& br : activeBridges_) {
        if (!br.nodeIds.empty()) {
            ++nodeUseCount[br.nodeIds.front()];
            ++nodeUseCount[br.nodeIds.back()];
        }
    }

    // 3. Split chains at interior shared junction nodes and emit directed lanes
    RoadNetwork net;
    net.trafficSide = TrafficSide::Left;
    net.spawnLane = 0;
    net.spawnS = 0.0;

    EnvironmentWorld env;

    struct DirectedEdgeMeta {
        int laneId{-1};
        std::int64_t startNode{0};
        std::int64_t endNode{0};
        int reverseTwin{-1};
        std::string sourceId;
    };
    std::vector<DirectedEdgeMeta> edgeMeta;

    auto emitSegment = [&](const StitchedChain& ch, std::size_t i0,
                           std::size_t i1) {
        if (i1 <= i0) return;
        std::vector<Point2> subPts;
        subPts.reserve(i1 - i0 + 1);
        for (std::size_t k = i0; k <= i1; ++k) {
            if (!subPts.empty() &&
                std::hypot(ch.points[k][0] - subPts.back()[0],
                           ch.points[k][1] - subPts.back()[1]) < 0.08) {
                continue;
            }
            subPts.push_back(ch.points[k]);
        }
        if (subPts.size() < 2 || polylineLength2D(subPts) < 2.6) return;

        const std::int64_t nStart =
            (i0 < ch.nodeIds.size()) ? ch.nodeIds[i0] : 0;
        const std::int64_t nEnd =
            (i1 < ch.nodeIds.size()) ? ch.nodeIds[i1] : 0;

        const SurfaceType surf = mapSurfaceKind(ch.surface);
        const double mu = surfaceFromType(surf, 0.0).mu;
        const double vLim = speedLimitForHighway(ch.highway);
        const int subLanesFwd = ch.oneway
            ? std::clamp(ch.lanes, 1, 8)
            : std::clamp(ch.lanes, 2, 8);

        const int fwdId = static_cast<int>(net.lanes.size());
        Lane fwd{};
        fwd.id = fwdId;
        fwd.closed = false;
        fwd.speedLimit = vLim;
        fwd.width = std::clamp(ch.widthM, 2.6, 29.5);
        fwd.lanes = subLanesFwd;
        fwd.surface = surf;
        fwd.mu = mu;
        fwd.px.reserve(subPts.size());
        fwd.py.reserve(subPts.size());
        for (const auto& p : subPts) {
            fwd.px.push_back(p[0]);
            fwd.py.push_back(p[1]);
        }
        net.lanes.push_back(std::move(fwd));

        int revId = -1;
        if (!ch.oneway) {
            revId = static_cast<int>(net.lanes.size());
            Lane rev{};
            rev.id = revId;
            rev.closed = false;
            rev.speedLimit = vLim;
            rev.width = std::clamp(ch.widthM, 2.6, 29.5);
            rev.lanes = subLanesFwd;
            rev.surface = surf;
            rev.mu = mu;
            rev.px.reserve(subPts.size());
            rev.py.reserve(subPts.size());
            for (auto it = subPts.rbegin(); it != subPts.rend(); ++it) {
                rev.px.push_back((*it)[0]);
                rev.py.push_back((*it)[1]);
            }
            net.lanes.push_back(std::move(rev));
        }

        edgeMeta.push_back({fwdId, nStart, nEnd, revId, ch.sourceId});
        if (revId >= 0) {
            edgeMeta.push_back({revId, nEnd, nStart, fwdId, ch.sourceId});
        }
    };

    for (const auto& ch : chains) {
        if (ch.points.size() < 2) continue;
        std::size_t segStart = 0;
        for (std::size_t k = 1; k + 1 < ch.points.size(); ++k) {
            if (k < ch.nodeIds.size() && ch.nodeIds[k] != 0 &&
                nodeUseCount[ch.nodeIds[k]] >= 2) {
                emitSegment(ch, segStart, k);
                segStart = k;
            }
        }
        emitSegment(ch, segStart, ch.points.size() - 1);
    }

    // 4. Add 3D elevated bridges/flyovers inside active window
    for (const auto& br : activeBridges_) {
        std::vector<Point2> pts2;
        pts2.reserve(br.points.size());
        for (const auto& p : br.points) {
            if (!pts2.empty() &&
                std::hypot(p[0] - pts2.back()[0], p[1] - pts2.back()[1]) <
                    0.08) {
                continue;
            }
            pts2.push_back({p[0], p[1]});
        }
        const double len = polylineLength2D(pts2);
        if (pts2.size() < 2 || len < 6.0) continue;

        const SurfaceType surf = mapSurfaceKind(br.surface);
        const double mu = surfaceFromType(surf, 0.0).mu;
        const double vLim = speedLimitForHighway(br.highway);
        const std::int64_t nStart =
            br.nodeIds.empty() ? 0 : br.nodeIds.front();
        const std::int64_t nEnd = br.nodeIds.empty() ? 0 : br.nodeIds.back();

        auto makeBridgeLane = [&](bool reverse, int twin) -> int {
            const int lid = static_cast<int>(net.lanes.size());
            Lane ln{};
            ln.id = lid;
            ln.closed = false;
            ln.speedLimit = vLim;
            ln.width = std::clamp(br.widthM, 3.0, 29.5);
            ln.lanes = br.oneway ? std::clamp(br.lanes, 1, 8)
                                 : std::clamp(br.lanes, 2, 8);
            ln.surface = surf;
            ln.mu = mu;
            if (!reverse) {
                for (const auto& p : pts2) {
                    ln.px.push_back(p[0]);
                    ln.py.push_back(p[1]);
                }
            } else {
                for (auto it = pts2.rbegin(); it != pts2.rend(); ++it) {
                    ln.px.push_back((*it)[0]);
                    ln.py.push_back((*it)[1]);
                }
            }
            net.lanes.push_back(std::move(ln));

            Flyover fo{};
            fo.lane = lid;
            fo.rampIn = reverse ? br.rampOut : br.rampIn;
            fo.rampOut = reverse ? br.rampIn : br.rampOut;
            const double ramp = std::min(br.rampLenM, 0.38 * len);
            fo.rampLen = ramp;
            fo.s0 = fo.rampIn ? ramp : 0.0;
            fo.s1 = fo.rampOut ? std::max(fo.s0 + 0.5, len - ramp) : len;
            fo.h = br.deckHeightM;
            fo.h0 = reverse ? br.hEndM : br.hStartM;
            fo.h1 = reverse ? br.hStartM : br.hEndM;
            fo.name = br.name;
            fo.status = "estimate";
            fo.method = "source_road_works";
            fo.confidence = "medium";
            env.flyovers.push_back(std::move(fo));

            net.bridges.push_back(
                {lid, 0.0, len, br.name, std::max(1.8, 0.5 * br.widthM)});
            edgeMeta.push_back({
                lid,
                reverse ? nEnd : nStart,
                reverse ? nStart : nEnd,
                twin,
                br.sourceId,
            });
            return lid;
        };

        const int fwdId = makeBridgeLane(false, -1);
        if (!br.oneway) {
            const int revId = makeBridgeLane(true, fwdId);
            edgeMeta[edgeMeta.size() - 2].reverseTwin = revId;
        }
    }

    if (net.lanes.empty()) {
        error = "active tile window produced zero drivable lanes";
        return false;
    }

    // 5. Wire exact node-ID Lane::next graph edges across all split lanes,
    // enforcing verified OSM type=restriction turn-restriction relations.
    std::unordered_map<std::int64_t, std::vector<int>> outgoingByNode;
    outgoingByNode.reserve(edgeMeta.size());
    for (const auto& em : edgeMeta) {
        if (em.startNode != 0) {
            outgoingByNode[em.startNode].push_back(em.laneId);
        }
    }

    std::unordered_map<std::int64_t, std::vector<const TurnRestrictionRecord*>>
        restrictionsByVia;
    for (const auto& tr : turnRestrictions_) {
        if (outgoingByNode.find(tr.viaNodeId) != outgoingByNode.end()) {
            restrictionsByVia[tr.viaNodeId].push_back(&tr);
        }
    }

    enforcedTurnRestrictions_ = 0;
    for (const auto& em : edgeMeta) {
        if (em.endNode == 0) continue;
        const auto it = outgoingByNode.find(em.endNode);
        if (it == outgoingByNode.end()) continue;

        std::unordered_set<std::string> bannedToWays;
        std::unordered_set<std::string> onlyToWays;
        if (const auto rIt = restrictionsByVia.find(em.endNode);
            rIt != restrictionsByVia.end()) {
            for (const TurnRestrictionRecord* tr : rIt->second) {
                if (tr->fromWayId != em.sourceId) continue;
                if (tr->restriction.rfind("only_", 0) == 0) {
                    onlyToWays.insert(tr->toWayId);
                } else if (tr->restriction.rfind("no_", 0) == 0) {
                    bannedToWays.insert(tr->toWayId);
                }
            }
        }

        std::vector<int> unfiltered;
        std::vector<int> filtered;
        for (int candId : it->second) {
            if (candId == em.laneId) continue;
            if (candId == em.reverseTwin && it->second.size() > 1) continue;
            unfiltered.push_back(candId);
            const std::string& candWay =
                edgeMeta[static_cast<std::size_t>(candId)].sourceId;
            if (!onlyToWays.empty() &&
                onlyToWays.find(candWay) == onlyToWays.end()) {
                ++enforcedTurnRestrictions_;
                continue;
            }
            if (bannedToWays.find(candWay) != bannedToWays.end()) {
                ++enforcedTurnRestrictions_;
                continue;
            }
            filtered.push_back(candId);
        }

        auto& nextVec = net.lanes[static_cast<std::size_t>(em.laneId)].next;
        nextVec = filtered.empty() ? std::move(unfiltered) : std::move(filtered);
    }

    if (!net.build(error)) {
        return false;
    }

    // 5b. Bind real OSM signalized junctions, stop/give-way signs & crossings
    activeSignalPoles_.clear();
    activeRoadSigns_.clear();
    std::unordered_set<int> elevatedLanes;
    for (const auto& fo : env.flyovers) {
        elevatedLanes.insert(fo.lane);
    }

    struct SignalCluster {
        double cx{0.0}, cy{0.0};
        int count{0};
        std::vector<const RoadControlNodeRecord*> nodes;
    };
    std::vector<SignalCluster> clusters;
    for (const auto& cn : controlNodes_) {
        if (cn.x < minX || cn.x > maxX || cn.y < minY || cn.y > maxY) continue;
        if (cn.kind == "traffic_signals") {
            int matchIdx = -1;
            for (std::size_t ci = 0; ci < clusters.size(); ++ci) {
                if (std::hypot(cn.x - clusters[ci].cx,
                               cn.y - clusters[ci].cy) <= 36.0) {
                    matchIdx = static_cast<int>(ci);
                    break;
                }
            }
            if (matchIdx < 0) {
                clusters.push_back({cn.x, cn.y, 1, {&cn}});
            } else {
                auto& cl = clusters[static_cast<std::size_t>(matchIdx)];
                cl.cx = (cl.cx * cl.count + cn.x) / (cl.count + 1);
                cl.cy = (cl.cy * cl.count + cn.y) / (cl.count + 1);
                ++cl.count;
                cl.nodes.push_back(&cn);
            }
        } else {
            double bestD = 1e9;
            double yaw = 0.0;
            double px = cn.x, py = cn.y;
            for (std::size_t l = 0; l < net.lanes.size(); ++l) {
                if (elevatedLanes.count(static_cast<int>(l))) continue;
                const auto& ln = net.lanes[l];
                if (ln.px.empty() ||
                    std::fabs(cn.x - ln.px[0]) - ln.length > 18.0) {
                    continue;
                }
                const auto pr =
                    net.projectToLane(static_cast<int>(l), cn.x, cn.y);
                if (pr.distance < bestD && pr.distance <= 0.5 * ln.width + 6.0) {
                    bestD = pr.distance;
                    const auto sm = net.sampleLane(static_cast<int>(l), pr.s);
                    yaw = sm.heading;
                    const double kerbOff = 0.5 * ln.width + 1.1;
                    px = sm.x - std::sin(sm.heading) * kerbOff;
                    py = sm.y + std::cos(sm.heading) * kerbOff;
                }
            }
            activeRoadSigns_.push_back(
                {cn.sourceId, cn.kind, cn.label, px, py, yaw});
        }
    }

    for (std::size_t ci = 0; ci < clusters.size(); ++ci) {
        const int groupEW = static_cast<int>(net.lights.size());
        const int groupNS = groupEW + 1;
        // Coordinated 56 s cycle: 24 s Green + 3 s Amber + 29 s Red (1 s all-red)
        const double jitter = static_cast<double>((ci * 7) % 19);
        net.lights.push_back({56.0, 24.0, 3.0, jitter});
        net.lights.push_back({56.0, 24.0, 3.0, std::fmod(jitter + 28.0, 56.0)});

        for (const RoadControlNodeRecord* sn : clusters[ci].nodes) {
            int poleGroup = groupEW;
            double poleYaw = 0.0;
            double poleX = sn->x;
            double poleY = sn->y;
            double bestPoleD = 1e9;

            for (std::size_t l = 0; l < net.lanes.size(); ++l) {
                const int lid = static_cast<int>(l);
                if (elevatedLanes.count(lid)) continue;
                auto& ln = net.lanes[l];
                if (ln.length < 10.0 || ln.px.empty()) continue;
                if (std::fabs(sn->x - ln.px[0]) - ln.length > 16.0 ||
                    std::fabs(sn->y - ln.py[0]) - ln.length > 16.0) {
                    continue;
                }
                const bool exactEndNode =
                    (sn->anchorNodeId != 0 &&
                     l < edgeMeta.size() &&
                     edgeMeta[l].endNode == sn->anchorNodeId);
                const auto pr = net.projectToLane(lid, sn->x, sn->y);
                if (!exactEndNode && pr.distance > 0.5 * ln.width + 4.2) {
                    continue;
                }
                if (pr.s < 5.0) continue;

                const double stopS =
                    std::clamp(pr.s - 6.0, 2.0, std::max(2.0, ln.length - 5.2));
                const auto sm = net.sampleLane(lid, stopS);
                const int grp = (std::fabs(std::cos(sm.heading)) >=
                                 std::fabs(std::sin(sm.heading)))
                                    ? groupEW
                                    : groupNS;

                bool dup = false;
                for (const auto& existing : ln.stops) {
                    if (std::fabs(existing.s - stopS) < 9.0) {
                        dup = true;
                        break;
                    }
                }
                if (!dup) {
                    ln.stops.push_back({stopS, grp});
                    const double crossS0 = std::min(ln.length - 1.2, stopS + 0.8);
                    const double crossS1 = std::min(ln.length - 0.3, stopS + 4.4);
                    if (crossS1 - crossS0 >= 1.5) {
                        env.crossings.push_back(
                            {lid, crossS0, crossS1, 0.5, 0.45});
                    }
                }

                if (pr.distance < bestPoleD) {
                    bestPoleD = pr.distance;
                    poleGroup = grp;
                    poleYaw = sm.heading;
                    const double kerbOff = 0.5 * ln.width + 1.25;
                    // Left-hand traffic: mount primary signal pole on left kerb
                    poleX = sm.x - std::sin(sm.heading) * kerbOff;
                    poleY = sm.y + std::cos(sm.heading) * kerbOff;
                }
            }
            activeSignalPoles_.push_back(
                {sn->sourceId, poleX, poleY, poleYaw, poleGroup});
        }
    }

    // 6. Locate Central Bus Station Bay B01 spawn lane when station is inside window
    bool foundStationLane = false;
    if (enableStation_) {
        double bestDist = 1e9;
        for (const auto& em : edgeMeta) {
            if (em.sourceId != station_.loopWayId) continue;
            const auto proj = net.projectToLane(em.laneId, station_.spawnX,
                                                station_.spawnY);
            const double dCos =
                std::cos(proj.heading - station_.spawnYaw);
            if (dCos > 0.4 && proj.distance < bestDist) {
                bestDist = proj.distance;
                net.spawnLane = em.laneId;
                net.spawnS = proj.s;
                foundStationLane = true;
            }
        }
    }
    if (!foundStationLane) {
        double bestDist = 1e9;
        for (std::size_t i = 0; i < net.lanes.size(); ++i) {
            const auto proj =
                net.projectToLane(static_cast<int>(i), worldX, worldY);
            if (proj.distance < bestDist) {
                bestDist = proj.distance;
                net.spawnLane = static_cast<int>(i);
                net.spawnS = proj.s;
            }
        }
    }

    // 7. Assemble EnvironmentWorld collision buildings, trees, lamps, rivers
    std::unordered_set<std::string> seenBuildings;
    if (enableStation_) {
        const double stDist =
            std::hypot(worldX - station_.centerX, worldY - station_.centerY);
        if (stDist < cellSizeM_ * static_cast<double>(tileRadius + 1)) {
            for (const auto& s : station_.solids) {
                Building b{};
                b.footprint = s.footprint;
                b.heightM = s.heightM;
                b.floors =
                    std::max(1, static_cast<int>(std::round(s.heightM / 3.5)));
                b.sourceId = "station/" + s.id;
                b.name = s.name;
                b.heightStatus = "authored-station-structure";
                double bx0 = b.footprint[0][0], bx1 = b.footprint[0][0];
                double by0 = b.footprint[0][1], by1 = b.footprint[0][1];
                for (const auto& p : b.footprint) {
                    bx0 = std::min(bx0, p[0]);
                    bx1 = std::max(bx1, p[0]);
                    by0 = std::min(by0, p[1]);
                    by1 = std::max(by1, p[1]);
                }
                b.x = 0.5 * (bx0 + bx1);
                b.y = 0.5 * (by0 + by1);
                b.w = std::max(1.0, bx1 - bx0);
                b.h = std::max(1.0, by1 - by0);
                env.buildings.push_back(std::move(b));
            }
        }
    }

    std::vector<const Building*> candidateBuildings;
    for (const SourceTileData* td : tiles) {
        for (const auto& b : td->buildings) {
            if (!b.sourceId.empty() && !seenBuildings.insert(b.sourceId).second) {
                continue;
            }
            candidateBuildings.push_back(&b);
        }
        for (const auto& tr : td->trees) env.trees.push_back(tr);
        for (const auto& sl : td->lamps) env.streetlights.push_back(sl);
        for (const auto& rv : td->waterways) env.rivers.push_back(rv);
    }

    // Keep nearest 12,000 buildings in active collision set for fast per-tick sweep
    constexpr std::size_t kMaxActiveBuildings = 12000;
    if (candidateBuildings.size() > kMaxActiveBuildings) {
        std::nth_element(
            candidateBuildings.begin(),
            candidateBuildings.begin() +
                static_cast<std::ptrdiff_t>(kMaxActiveBuildings),
            candidateBuildings.end(),
            [worldX, worldY](const Building* a, const Building* b) {
                const double da =
                    (a->x - worldX) * (a->x - worldX) +
                    (a->y - worldY) * (a->y - worldY);
                const double db =
                    (b->x - worldX) * (b->x - worldX) +
                    (b->y - worldY) * (b->y - worldY);
                return da < db;
            });
        candidateBuildings.resize(kMaxActiveBuildings);
    }
    env.buildings.reserve(env.buildings.size() + candidateBuildings.size());
    for (const Building* b : candidateBuildings) {
        env.buildings.push_back(*b);
    }

    outNet = std::move(net);
    outEnv = std::move(env);
    curGx_ = gx0;
    curGy_ = gy0;
    curRadius_ = tileRadius;
    hasWindow_ = true;
    return true;
}

void SourceMapStreamer::buildWindowTerminals(
    const RoadNetwork& net, std::vector<Terminal>& outTerminals) const {
    outTerminals.clear();
    if (net.laneCount() == 0) return;

    struct StageAnchor {
        const char* name;
        double x;
        double y;
    };
    // Georeferenced Nairobi corridor passenger stages (all >160 m outside Bay B01
    // so initial departure is unobstructed while route stops support boarding).
    static constexpr std::array<StageAnchor, 8> kCorridorStages = {{
        {"Tom Mboya Stage", 1114.2, -61.7},
        {"Kenyatta Ave Stage", 60.8, 12.5},
        {"Uhuru Hwy Stage", 12.5, 17.3},
        {"University Way Stage", 77.3, 686.8},
        {"Haile Selassie Stage", 315.4, -710.3},
        {"Chiromo Westlands Stage", -1284.6, 1991.2},
        {"Lusaka Mombasa Rd Stage", 1743.8, -1697.3},
        {"Kiambu North Stage", 2741.3, 2919.4},
    }};

    std::unordered_set<int> usedLanes;
    for (const auto& anchor : kCorridorStages) {
        if (enableStation_ &&
            std::hypot(anchor.x - station_.spawnX,
                       anchor.y - station_.spawnY) < 120.0) {
            continue;
        }
        int bestLane = -1;
        double bestDist = 45.0; // must match an actual loaded road in this window
        double bestS = 0.0;
        for (int l = 0; l < static_cast<int>(net.laneCount()); ++l) {
            if (usedLanes.count(l)) continue;
            const auto& ln = net.lane(l);
            if (ln.length < 18.0 || ln.px.empty()) continue;
            if (std::fabs(anchor.x - ln.px[0]) - ln.length > bestDist ||
                std::fabs(anchor.y - ln.py[0]) - ln.length > bestDist) {
                continue;
            }
            const auto pr = net.projectToLane(l, anchor.x, anchor.y);
            if (pr.distance < bestDist) {
                bestDist = pr.distance;
                bestLane = l;
                bestS = pr.s;
            }
        }
        if (bestLane >= 0) {
            usedLanes.insert(bestLane);
            const double len = net.lane(bestLane).length;
            const double midS = std::clamp(bestS, 7.0, std::max(7.0, len - 7.0));
            Terminal t{};
            t.lane = bestLane;
            t.s0 = std::max(0.0, midS - 6.0);
            t.s1 = std::min(len, midS + 6.0);
            t.name = anchor.name;
            outTerminals.push_back(std::move(t));
        }
    }
}

} // namespace aura::world
