#pragma once
// Synthetic maps belong to the native test target, never the runtime data tree.
#include <filesystem>

namespace aura::test {
inline std::filesystem::path worldFixture(const char* filename) {
    return std::filesystem::path(AURA_TEST_WORLD_FIXTURES) / filename;
}
} // namespace aura::test
