#pragma once
// Cruise AI: whole-system driving intelligence - cornering speed planning,
// roundabout give-way + gap acceptance, HCM entry capacity.
// Cornering (AASHTO Green Book): unbalanced lateral-acceleration comfort
// limits 0.17 g at 32 km/h falling to 0.10 g at 113 km/h; curve balance
// e + f = V^2/(15R); design deceleration 11.2 ft/s^2 = 3.4 m/s^2.
// Roundabouts (HCM 2010, 7th ed. defaults): give way to circulating;
// critical gap t_c = 4.98 s, follow-up t_f = 2.61 s; entry capacity
// C_e = A*exp(-B*V_c), A = 3600/t_f, B = (t_c - 0.5 t_f)/3600.
// Mirrors tools/cruise_ai.js; unit-pinned in tests/aura_tests.cpp.
#include <cmath>
#include <vector>

namespace aura::sim {

struct CruiseAi {
    static constexpr double kG = 9.81;
    static constexpr double kCriticalGapS = 4.98;
    static constexpr double kFollowUpS = 2.61;
    static constexpr double kBrakeMps2 = 3.4;

    // AASHTO speed-dependent comfort limit for unbalanced lateral g.
    static double aLatComfortG(double speedKmh) {
        const double v = speedKmh < 0.0 ? 0.0 : (speedKmh > 113.0 ? 113.0 : speedKmh);
        return 0.17 + (0.10 - 0.17) * (v - 32.0) / (113.0 - 32.0);
    }
    // v = sqrt((a_lat + g*e) * R); wet derates the comfort limit 0.7
    // (locked-wheel friction 0.40 wet vs 0.65 dry).
    static double speedForCurvature(double radiusM, double aLatG, bool wet = false,
                                    double superelevation = 0.0) {
        const double r = radiusM > 1.0 ? radiusM : 1.0;
        const double a = aLatG * (wet ? 0.7 : 1.0) * kG + kG * superelevation;
        return std::sqrt(a * r);
    }
    static double latG(double vMps, double radiusM) {
        const double r = radiusM > 1.0 ? radiusM : 1.0;
        return vMps * vMps / r / kG;
    }
    static double brakingDistance(double vNow, double vTarget) {
        const double d = vNow * vNow - vTarget * vTarget;
        return d > 0.0 ? d / (2.0 * kBrakeMps2) : 0.0;
    }
    // Give-way at an unsignalised line / roundabout entry.
    static bool gapAccept(double gapS) { return gapS >= kCriticalGapS; }
    static bool followUpClear(double tSinceLastEntryS) { return tSinceLastEntryS >= kFollowUpS; }
    static double entryCapacityPceh(double circulatingPceh) {
        const double A = 3600.0 / kFollowUpS;
        const double B = (kCriticalGapS - 0.5 * kFollowUpS) / 3600.0;
        return A * std::exp(-B * (circulatingPceh > 0.0 ? circulatingPceh : 0.0));
    }
    // Roundabout circulating speed at the inscribed radius (0.72 R), capped
    // at 50 km/h; urban single-lane roundabouts land in the 15-35 km/h band.
    static double circulatingSpeedMps(double radiusM, bool wet = false) {
        const double v = speedForCurvature(radiusM * 0.72, aLatComfortG(35.0), wet);
        return v < 13.9 ? v : 13.9;
    }
    // Whole-system cruise plan: per-segment target speeds with look-ahead
    // braking (comfort 3.4 m/s^2) into the next segment's entry speed.
    struct Segment {
        const char* type; // "straight" | "curve" | "roundabout" | "yield"
        double radiusM, lengthM, limitKmh;
    };
    static std::vector<double> planSpeedsKmh(const std::vector<Segment>& segs, double v0Mps,
                                             bool wet = false) {
        std::vector<double> out;
        out.reserve(segs.size());
        double v = v0Mps > 0.0 ? v0Mps : 0.0;
        for (size_t i = 0; i < segs.size(); ++i) {
            const Segment& s = segs[i];
            const double limit = (s.limitKmh > 1.0 ? s.limitKmh : 80.0) / 3.6;
            double target = limit;
            const bool curved = std::string(s.type) == "curve" || std::string(s.type) == "roundabout";
            if (curved) {
                const double rad = s.radiusM > 1.0 ? s.radiusM : 1e6;
                target = std::min(limit, speedForCurvature(rad, aLatComfortG(limit * 3.6), wet));
            } else if (std::string(s.type) == "yield") {
                target = std::min(limit, 1.2);
            }
            if (i + 1 < segs.size()) {
                const Segment& n = segs[i + 1];
                const bool nCurved =
                    std::string(n.type) == "curve" || std::string(n.type) == "roundabout";
                const double nLimit = (n.limitKmh > 1.0 ? n.limitKmh : 80.0) / 3.6;
                double vNext = nLimit;
                if (nCurved) {
                    const double rad = n.radiusM > 1.0 ? n.radiusM : 1e6;
                    vNext = std::min(nLimit, speedForCurvature(rad, aLatComfortG(nLimit * 3.6), wet));
                } else if (std::string(n.type) == "yield") {
                    vNext = 1.2;
                }
                const double len = s.lengthM > 1.0 ? s.lengthM : 50.0;
                const double vCap = std::sqrt(vNext * vNext + 2.0 * kBrakeMps2 * len);
                if (vCap < target) target = vCap;
            }
            out.push_back(target * 3.6);
            v = target;
        }
        return out;
    }
};

} // namespace aura::sim
