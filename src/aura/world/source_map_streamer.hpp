#pragma once
// Native C++20 streamer for verified source-city tile packs
// (e.g. data/generated/nairobi_upload_models_v1).
//
// Reads index.json, 2 km spatial tiles (tiles/x{gx}_y{gy}.json), and
// source_road_works.json directly in C++ — stitching cross-tile OSM ways by
// original node indices, splitting at shared junction nodes to form an exact
// left-hand RoadNetwork graph, attaching 3D elevated bridges/flyovers and
// exact source building collision rings, and seating the authored 12-bay
// Central Bus Station inside OSM parcel way/125299163.
//
// Consumed identically by both the native Godot 4.6 GDExtension app and
// aura_web_preview so there is a single map + bus authority.

#include <array>
#include <cstdint>
#include <filesystem>
#include <string>
#include <unordered_map>
#include <vector>

#include "aura/world/environment.hpp"
#include "aura/world/pedestrians.hpp"
#include "aura/world/polygon.hpp"
#include "aura/world/road_network.hpp"

namespace aura::world {

struct StationBaySpec {
    std::string id;
    double x{0.0}, y{0.0};
    double u{0.0}, v{0.0};
    double yaw{0.0};
    bool occupied{true};
};

struct StationSolidSpec {
    std::string id;
    std::string name;
    Polygon2 footprint;
    double heightM{4.0};
};

struct CentralStationSpec {
    std::string parcelWayId{"way/125299163"};
    std::string loopWayId{"way/693744690"};
    std::string accessWayId{"way/693744691"};
    double centerX{1285.997};
    double centerY{-29.011};
    double uYaw{-1.11409};
    double spawnX{1287.438};
    double spawnY{-11.697};
    double spawnYaw{-1.0672};
    double spawnS{123.5};
    Polygon2 parcel;
    std::vector<StationBaySpec> bays;
    std::vector<StationSolidSpec> solids;
};

struct TileRoadFragment {
    std::string sourceId;
    std::string name;
    std::string highway;
    std::string surface;
    int startNodeIndex{0};
    int endNodeIndex{0};
    double widthM{7.0};
    int lanes{2};
    bool oneway{false};
    std::vector<std::int64_t> nodeIds;
    std::vector<Point2> points; // canonical world (x east, y north) [m]
};

struct ElevatedBridgeRecord {
    std::string sourceId;
    std::string name;
    std::string highway;
    std::string surface;
    double widthM{9.0};
    double deckHeightM{5.8};
    double hStartM{5.8};
    double hEndM{5.8};
    double rampLenM{25.0};
    int lanes{2};
    bool oneway{true};
    bool rampIn{true};
    bool rampOut{true};
    std::vector<std::int64_t> nodeIds;
    std::vector<std::array<double, 3>> points; // canonical world (x, y, z) [m]
};

struct TurnRestrictionRecord {
    std::string sourceId;
    std::string fromWayId;
    std::int64_t viaNodeId{0};
    std::string toWayId;
    std::string restriction;
};

struct RoadControlNodeRecord {
    std::string sourceId;
    std::int64_t anchorNodeId{0};
    std::string kind; // traffic_signals | stop | give_way | traffic_sign
    std::string label;
    double x{0.0};
    double y{0.0};
};

struct ActiveSignalPole {
    std::string sourceId;
    double x{0.0};
    double y{0.0};
    double yaw{0.0};
    int group{0};
};

struct ActiveRoadSign {
    std::string sourceId;
    std::string kind;
    std::string label;
    double x{0.0};
    double y{0.0};
    double yaw{0.0};
};

struct SourceTileData {
    std::string id;
    int gx{0};
    int gy{0};
    std::vector<Building> buildings;
    std::vector<TileRoadFragment> roads;
    std::vector<TreeObstacle> trees;
    std::vector<Streetlight> lamps;
    std::vector<RiverPath> waterways;
    std::vector<std::vector<Point2>> drains;
    std::vector<std::vector<Point2>> guardrails;
};

class SourceMapStreamer {
public:
    bool open(const std::filesystem::path& packDir, bool enableCentralStation,
              std::string& error);

    bool isOpen() const { return open_; }
    const std::filesystem::path& packDir() const { return packDir_; }
    const std::string& cityId() const { return cityId_; }
    double cellSizeM() const { return cellSizeM_; }
    std::array<double, 2> originLatLon() const { return originLatLon_; }

    int currentCellX() const { return curGx_; }
    int currentCellY() const { return curGy_; }
    bool hasActiveWindow() const { return hasWindow_; }

    // Hysteresis-guarded check (triggers > 250 m past center-cell edge).
    bool needsWindowUpdate(double worldX, double worldY) const;

    // Build RoadNetwork + EnvironmentWorld for the (2*tileRadius+1)^2 tile
    // neighborhood centered on (worldX, worldY).
    bool buildWindow(double worldX, double worldY, int tileRadius,
                     RoadNetwork& outNet, EnvironmentWorld& outEnv,
                     std::string& error);

    const std::vector<std::string>& activeTileIds() const {
        return activeTileIds_;
    }
    const SourceTileData* getTile(const std::string& id) const;
    const std::vector<ElevatedBridgeRecord>& bridgesInWindow() const {
        return activeBridges_;
    }
    const std::vector<ActiveSignalPole>& activeSignalPoles() const {
        return activeSignalPoles_;
    }
    const std::vector<ActiveRoadSign>& activeRoadSigns() const {
        return activeRoadSigns_;
    }
    int totalTurnRestrictionCount() const {
        return static_cast<int>(turnRestrictions_.size());
    }
    int enforcedTurnRestrictionCount() const {
        return enforcedTurnRestrictions_;
    }
    bool hasCentralStation() const { return enableStation_; }
    const CentralStationSpec& stationSpec() const { return station_; }

    // Bind georeferenced Nairobi corridor passenger stages onto drivable lanes
    // inside the active RoadNetwork window (outside the Bay B01 departure apron).
    void buildWindowTerminals(const RoadNetwork& net,
                              std::vector<Terminal>& outTerminals) const;

private:
    struct TileManifestEntry {
        std::string id;
        int gx{0}, gy{0};
        std::string relFile;
    };

    static long long gridKey(int gx, int gy) {
        return (static_cast<long long>(gx) << 32) ^
               static_cast<unsigned int>(gy);
    }

    const SourceTileData* ensureTileLoaded(int gx, int gy);
    void initCentralStationSpec();

    bool open_{false};
    bool enableStation_{false};
    bool hasWindow_{false};
    int curGx_{0};
    int curGy_{0};
    int curRadius_{1};
    double cellSizeM_{2000.0};
    std::string cityId_;
    std::array<double, 2> originLatLon_{-1.286389, 36.817223};
    std::filesystem::path packDir_;

    std::unordered_map<long long, TileManifestEntry> manifestByGrid_;
    std::unordered_map<std::string, std::pair<int, bool>> laneTagsByWay_;
    std::vector<ElevatedBridgeRecord> allBridges_;
    std::vector<TurnRestrictionRecord> turnRestrictions_;
    std::vector<RoadControlNodeRecord> controlNodes_;
    std::unordered_map<std::string, SourceTileData> tileCache_;

    std::vector<std::string> activeTileIds_;
    std::vector<ElevatedBridgeRecord> activeBridges_;
    std::vector<ActiveSignalPole> activeSignalPoles_;
    std::vector<ActiveRoadSign> activeRoadSigns_;
    int enforcedTurnRestrictions_{0};
    CentralStationSpec station_;
};

} // namespace aura::world
