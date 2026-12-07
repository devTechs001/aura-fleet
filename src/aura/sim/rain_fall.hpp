#pragma once
// Rain fall physics: researched real-rain numbers, mirrored in tools/rain_fx.js.
//   Terminal velocity (Gunn & Kinzer 1949 fit): v(D) = 9.65 - 10.3*exp(-0.6*D)
//     D in mm, v in m/s; raindrops ~4-9 m/s, max ~9.2 m/s near D = 5 mm.
//   Size distribution (Marshall-Palmer 1948): N(D) = N0*exp(-Lambda*D)
//     N0 = 8000 m^-3 mm^-1, Lambda = 4.1*R^-0.21 mm^-1, R in mm/h.
//   Rate R = (pi/6) * integral D^3 * v(D) * N(D) dD (mm/h).
#include <algorithm>
#include <cmath>

namespace aura::sim {

struct RainFall {
    static constexpr double kN0 = 8000.0;      // m^-3 mm^-1
    static constexpr double kDropMinMm = 0.1;  // breakup/clamp bounds
    static constexpr double kDropMaxMm = 5.5;

    static double terminalV(double dMm) {
        const double d = std::max(kDropMinMm, std::min(kDropMaxMm, dMm));
        return std::max(0.5, std::min(9.2, 9.65 - 10.3 * std::exp(-0.6 * d)));
    }

    static double lambdaFor(double rateMmPerH) {
        return 4.1 * std::pow(std::max(0.05, rateMmPerH), -0.21);
    }

    // Self-consistency: integrate R back from N(D), v(D) over the size range.
    static double rateFromDSD(double rateMmPerH) {
        const double L = lambdaFor(rateMmPerH);
        double sum = 0.0;
        for (double d = 0.05; d < 6.0; d += 0.05) {
            const double n = kN0 * std::exp(-L * d);
            sum += d * d * d * terminalV(d) * n * 0.05;
        }
        return sum * M_PI / 6.0 * 3.6e-3; // -> mm/h
    }

    static double fluxPerM2s(double rateMmPerH) {
        const double L = lambdaFor(rateMmPerH);
        double sum = 0.0;
        for (double d = 0.05; d < 6.0; d += 0.05) {
            sum += kN0 * std::exp(-L * d) * terminalV(d) * 0.05;
        }
        return sum;
    }

    static const char* classOf(double rateMmPerH) {
        if (rateMmPerH < 0.25) return "drizzle";
        if (rateMmPerH < 2.5) return "light";
        if (rateMmPerH < 7.6) return "moderate";
        if (rateMmPerH < 50.0) return "heavy";
        return "violent";
    }
};

} // namespace aura::sim
