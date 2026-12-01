#include "aura/rt/paths.hpp"

#include <cstdlib>

namespace aura::rt::paths {

std::filesystem::path dataRoot() {
    if (const char* env = std::getenv("AURA_DATA_DIR"); env && *env) {
        return std::filesystem::path(env);
    }
#if defined(AURA_BUILD_DATA_DIR)
    {
        const std::filesystem::path builtIn(AURA_BUILD_DATA_DIR);
        std::error_code ec;
        if (std::filesystem::exists(builtIn, ec)) return builtIn;
    }
#endif
    std::error_code ec;
    const std::filesystem::path cwd = std::filesystem::current_path(ec);
    return cwd / "data";
}

std::filesystem::path resolveData(const std::string& relativePath) {
    const std::filesystem::path rel(relativePath);
    if (rel.is_absolute()) return rel;
    // Accept both "scenes/x.json" and "data/scenes/x.json" so callers can
    // pass either repo-root-style or data-root-style relative paths.
    std::filesystem::path trimmed = rel;
    if (trimmed.has_parent_path() || trimmed.filename() != trimmed) {
        if (!trimmed.empty() && *trimmed.begin() == "data") {
            std::filesystem::path withoutData;
            auto it = trimmed.begin();
            ++it; // drop leading "data" component
            for (; it != trimmed.end(); ++it) withoutData /= *it;
            if (!withoutData.empty()) trimmed = withoutData;
        }
    }
    return dataRoot() / trimmed;
}

} // namespace aura::rt::paths
