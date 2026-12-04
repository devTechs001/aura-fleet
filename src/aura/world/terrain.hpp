#pragma once
// Terrain heightfield (environment master plan §1.4): a deterministic
// 2-D elevation grid for mountains/hills. Generated from a seed with fBm
// value noise plus a ridge term, or authored as an explicit height grid in
// the world JSON. Bilinear sampling gives height and slope anywhere in the
// field; the river flow model uses the terrain slope along a river polyline
// as its Manning bed slope, and the shell renders the field as scenery.
//
// The bridge grades a copy for shared kinematic terrain contact/presentation.
// This is not a six-degree-of-freedom wheel/soil collision solver.
#include <filesystem>
#include <string>
#include <vector>

namespace aura::world {

struct TerrainField {
    int cols{0};
    int rows{0};
    double cell{64.0};   // metres per cell
    double x0{-1500.0};  // world-space origin (min x)
    double y0{-1500.0};  // world-space origin (min y)
    std::vector<float> h; // row-major elevation [m], h[row * cols + col]

    bool valid() const {
        return cols > 1 && rows > 1 &&
               h.size() == static_cast<std::size_t>(cols) * static_cast<std::size_t>(rows);
    }

    // Bilinear elevation [m] at world (x, y); 0 outside the field.
    double heightAt(double x, double y) const;

    // Piecewise planar contact on the exact triangles exported to the renderer.
    double contactHeightAt(double x, double y) const;

    // Slope magnitude [rad] via central finite differences; 0 outside.
    double slopeAt(double x, double y) const;

    // Elevation drop per metre along a polyline (max of per-segment
    // grades), or 0 for a degenerate/out-of-field polyline.
    double slopeAlongPolyline(const std::vector<double>& px,
                              const std::vector<double>& py) const;
};

struct TerrainConfig {
    double seed{1.0};
    double amplitude{120.0};    // max relief [m]
    double baseFreq{0.0012};    // cycles per metre of the first octave
    int octaves{5};
    double persistence{0.5};
    double lacunarity{2.0};
    double ridge{0.55};         // ridge-field weight 0..1
    double peakPower{1.6};      // >1 sharpens peaks (power redistribution)
    int cols{48};
    int rows{48};
    double cell{60.0};
    double x0{-1500.0};
    double y0{-1500.0};
};

// Deterministic generation: same config -> same field, no RNG.
void generateTerrain(const TerrainConfig& cfg, TerrainField& out);

// Parse "terrain" from a world JSON: either {"generate": true, ...knobs}
// or an authored {"cols","rows","cell","x0","y0","heights":[[...]]}.
bool loadTerrain(const std::filesystem::path& path, TerrainField& out,
                 std::string& error);

class RoadNetwork;
struct EnvironmentWorld;
// Artistic earthworks, computed once and shared by physics and presentation.
void gradeTerrain(const RoadNetwork&, const EnvironmentWorld&, TerrainField&);

} // namespace aura::world
