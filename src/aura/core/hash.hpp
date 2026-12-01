#pragma once
// Stable, platform-local hashing used for determinism checks and replays.
// FNV-1a over the raw IEEE-754 bits of doubles: identical inputs on the same
// binary produce identical hashes, which is exactly the replay guarantee the
// simulation layer needs (cross-platform bitwise determinism is a separate,
// stricter goal documented in docs/ARCHITECTURE.md).
#include <cstddef>
#include <cstdint>
#include <vector>

namespace aura::core {

inline constexpr std::uint64_t kFnvSeed = 1469598103934665603ull;

inline std::uint64_t fnv1a(const void* data, std::size_t n, std::uint64_t seed = kFnvSeed) {
    const auto* b = static_cast<const unsigned char*>(data);
    std::uint64_t h = seed;
    for (std::size_t i = 0; i < n; ++i) {
        h ^= b[i];
        h *= 1099511628211ull;
    }
    return h;
}

inline std::uint64_t hashDoubles(const std::vector<double>& vals, std::uint64_t seed = kFnvSeed) {
    std::uint64_t h = seed;
    for (const double d : vals) {
        std::uint64_t bits = 0;
        static_assert(sizeof(bits) == sizeof(d), "expected 64-bit double");
        __builtin_memcpy(&bits, &d, sizeof(bits));
        h ^= bits;
        h *= 1099511628211ull;
    }
    return h;
}

} // namespace aura::core
