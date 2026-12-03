#pragma once
// Kenya-first deterministic weather authoring, NOT a forecast or measured
// climatology. Regional/seasonal shapes follow KMD; all numeric probabilities,
// temperatures and transition scales below are provisional gameplay tuning.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace aura::world {

enum class ClimateRegion { Highlands, Coast, Drylands, LakeBasin };

struct RegionalClimateConfig {
    ClimateRegion region{ClimateRegion::Highlands};
    std::uint32_t seed{2026};
    double startDayOfYear{336.0}; // zero-based, Dec 3 in a non-leap model year
    double elevationM{1795.0};    // authored, NOT sampled from scenery noise
};

struct RegionalConditions {
    double rain01{0}, fog01{0}, wind01{0}, snow01{0};
    double temperatureC{20};
};

namespace climate_detail {
inline double hash(std::int64_t slot, std::uint32_t seed, std::uint32_t channel) {
    // Unsigned integer mixing: no global RNG, same seed/time -> same target.
    std::uint64_t x = static_cast<std::uint64_t>(slot) ^
        (static_cast<std::uint64_t>(seed) << 32) ^ channel;
    x += 0x9e3779b97f4a7c15ULL;
    x = (x ^ (x >> 30)) * 0xbf58476d1ce4e5b9ULL;
    x = (x ^ (x >> 27)) * 0x94d049bb133111ebULL;
    x ^= x >> 31;
    return static_cast<double>(x >> 11) * (1.0 / 9007199254740992.0);
}
inline double interpolate(double a, double b, double t) { return a + (b-a)*t; }
} // namespace climate_detail

// Absolute elapsed GAME days and local EAT clock hour. Stateless: sampling
// schedule does not change the weather sequence. Interpolate targets over
// 3 game hours with a smoothstep so storms don't switch instantaneously.
inline RegionalConditions regionalConditions(const RegionalClimateConfig& cfg,
                                             double elapsedDays, double hour) {
    RegionalConditions out;
    if (!std::isfinite(elapsedDays) || !std::isfinite(hour) ||
        !std::isfinite(cfg.startDayOfYear) || !std::isfinite(cfg.elevationM)) return out;
    const double absoluteDay = cfg.startDayOfYear + elapsedDays + hour / 24.0;
    if (std::fabs(absoluteDay) > 1e8) return out;
    const double slotTime = absoluteDay * 8.0;
    const auto slot = static_cast<std::int64_t>(std::floor(slotTime));
    double t = slotTime - std::floor(slotTime);
    t = t*t*(3.0-2.0*t);
    const int region = static_cast<int>(cfg.region);
    // Monthly anchors: Jan..Dec. Coast rain peak shifted toward May;
    // Lake Basin retains more year-round moisture than southeast drylands.
    constexpr std::array<std::array<double,12>,4> probability{{
        {{.18,.16,.36,.67,.53,.22,.15,.18,.20,.40,.59,.35}},
        {{.17,.12,.24,.56,.72,.48,.39,.30,.24,.34,.46,.31}},
        {{.08,.07,.20,.39,.25,.06,.04,.04,.05,.22,.43,.22}},
        {{.32,.31,.51,.72,.66,.49,.46,.53,.50,.56,.64,.48}}
    }};
    const auto& weights = probability[std::clamp(region,0,3)];
    auto target = [&](std::int64_t at) {
        double day = std::fmod(static_cast<double>(at)/8.0,365.0);
        if (day < 0) day += 365.0;
        const double month = day / 365.0 * 12.0;
        const int m = static_cast<int>(month);
        const double chance = climate_detail::interpolate(weights[m],weights[(m+1)%12],month-m);
        const double draw = climate_detail::hash(at,cfg.seed,17);
        return draw < chance ? 0.20 + 0.80*climate_detail::hash(at,cfg.seed,43) : 0.0;
    };
    const double precipitation = climate_detail::interpolate(target(slot),target(slot+1),t);
    const double localHour = hour - 24.0*std::floor(hour/24.0);
    constexpr double pi = 3.14159265358979323846;
    const double dailyHeat = 4.0*std::cos((localHour-14.0)*pi/12.0);
    const double altitude = std::clamp(cfg.elevationM,-100.0,6000.0);
    out.temperatureC = 29.0 - 0.006*altitude + dailyHeat - 3.0*precipitation;
    if (cfg.region == ClimateRegion::Coast) out.temperatureC -= 1.0;
    const double dawn = std::max(0.0,1.0-std::fabs(localHour-6.0)/4.0);
    const double fogScale = cfg.region == ClimateRegion::Highlands ? 0.6 :
                            cfg.region == ClimateRegion::LakeBasin ? 0.35 : 0.10;
    const double humidity = climate_detail::interpolate(
        climate_detail::hash(slot,cfg.seed,71),climate_detail::hash(slot+1,cfg.seed,71),t);
    out.fog01 = std::clamp(dawn*fogScale*humidity + 0.12*precipitation,0.0,1.0);
    out.wind01 = 0.12 + 0.45*climate_detail::interpolate(
        climate_detail::hash(slot,cfg.seed,101),climate_detail::hash(slot+1,cfg.seed,101),t);
    // No ordinary Nairobi/Mombasa snowfall. Alpine test elevations only;
    // manual snow remains available for physics QA, never a Kenyan season.
    const double snowFraction = altitude >= 4200.0 ?
        std::clamp((1.0-out.temperatureC)/3.0,0.0,1.0) : 0.0;
    out.snow01 = precipitation*snowFraction;
    out.rain01 = precipitation-out.snow01;
    return out;
}

} // namespace aura::world
