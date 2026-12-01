#pragma once
// Data/asset path resolution. Order: AURA_DATA_DIR env var, then the
// compile-time repository data dir (set by CMake for dev/CI), then ./data.
#include <filesystem>
#include <string>

namespace aura::rt::paths {

// Root directory that holds data/vehicles, data/scenes, ...
std::filesystem::path dataRoot();

// Resolve a repo-relative data path (e.g. "vehicles/rigid_truck.json").
// Absolute inputs pass through unchanged. Existence is NOT checked here.
std::filesystem::path resolveData(const std::string& relativePath);

} // namespace aura::rt::paths
