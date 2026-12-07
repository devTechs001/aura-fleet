#pragma once
// Traffic flow: Intelligent Driver Model (Treiber, Hennecke, Helbing 2000)
// car-following with researched parameters, mirrored in tools/traffic_ai.js.
//
//   dv/dt = a * [1 - (v/v0)^delta - (sStar/s)^2]
//   sStar = s0 + v*T + v*dv/(2*sqrt(a*b))
//
// Benchmark values: v0 30 m/s, T 1.5 s, a 0.73 m/s^2, b 1.67 m/s^2, s0 2 m,
// delta 4. Class table (Treiber): highway cars v0 120 km/h T 1.0 s0 2 a 1.5
// b 1.5; trucks v0 80 km/h T 1.8 s0 3 a 0.5 b 1.0; city cars v0 50 km/h.
// ETS2-style time-of-day realism: density peaks 08:30 / 17:00, light nights,
// night truck share 0.42 vs day 0.12 (3.5x).
#include <algorithm>
#include <cmath>
#include <vector>

namespace aura::sim {

struct TrafficVehicleParams {
    double v0 = 30.0;     // desired speed, m/s
    double T = 1.5;       // safe time headway, s
    double a = 0.73;      // max acceleration, m/s^2
    double b = 1.67;      // comfortable deceleration, m/s^2
    double s0 = 2.0;      // minimum gap, m
    double delta = 4.0;   // acceleration exponent
    double length = 5.0;  // vehicle length, m
};

struct TrafficFlow {
    // Researched class parameters (Treiber's table).
    static TrafficVehicleParams carHighway() {
        return TrafficVehicleParams{33.333, 1.0, 1.5, 1.5, 2.0, 4.0, 4.7};
    }
    static TrafficVehicleParams truckHighway() {
        return TrafficVehicleParams{22.222, 1.8, 0.5, 1.0, 3.0, 4.0, 9.5};
    }
    static TrafficVehicleParams carCity() {
        return TrafficVehicleParams{13.889, 1.0, 2.0, 2.0, 2.0, 4.0, 4.5};
    }

    static double sStar(double v, double dv, const TrafficVehicleParams& p) {
        const double denom = 2.0 * std::sqrt(std::max(1e-6, p.a * p.b));
        return std::max(p.s0, v * p.T + v * dv / denom);
    }

    static double accel(double v, double dv, double gap,
                        const TrafficVehicleParams& p) {
        if (gap <= 0.5) return -std::max(p.b * 3.0, 4.0); // contact imminent
        const double free = 1.0 - std::pow(v / p.v0, p.delta);
        const double inter = -std::pow(sStar(v, dv, p) / std::max(gap, 0.5), 2);
        return p.a * (free + inter);
    }

    // ETS2 Real Traffic Density shape: rush peaks 08:30 / 17:00, light nights.
    static double densityAt(double hour) {
        const double h = std::fmod(std::fmod(hour, 24.0) + 24.0, 24.0);
        const double morning = 0.92 * std::exp(-std::pow((h - 8.5) / 1.9, 2));
        const double evening = 1.00 * std::exp(-std::pow((h - 17.0) / 2.1, 2));
        const double midday = 0.45 * std::exp(-std::pow((h - 12.5) / 3.2, 2));
        const double night = 0.10 + 0.06 * std::exp(-std::pow((h - 2.0) / 2.6, 2));
        return std::max(0.0, std::min(1.0, std::max(std::max(morning, evening),
                                                    std::max(midday, night))));
    }

    static double truckShareAt(double hour) {
        const double h = std::fmod(std::fmod(hour, 24.0) + 24.0, 24.0);
        return (h >= 22.0 || h < 6.0) ? 0.42 : 0.12;
    }

    struct Vehicle {
        double x = 0.0;    // position along the ring, m
        double v = 0.0;    // speed, m/s
        double v0 = 30.0;  // personal desired speed (style-scaled)
        double T = 1.5;    // personal headway (patience-scaled)
        double length = 5.0;
        bool isTruck = false;
        double minGap = 1e9;
        double maxDecel = 0.0;
    };

    std::vector<Vehicle> vehicles;
    double roadLength = 300.0;
    double time = 0.0;

    void step(double dt) {
        const std::size_t n = vehicles.size();
        if (n == 0 || dt <= 0.0) return;
        std::vector<double> acc(n, 0.0);
        for (std::size_t i = 0; i < n; ++i) {
            Vehicle& veh = vehicles[i];
            const Vehicle& lead = vehicles[(i + 1) % n];
            double gap = lead.x - veh.x - veh.length;
            if (gap < 0.0) gap += roadLength;
            const double dv = veh.v - lead.v;
            TrafficVehicleParams p =
                veh.isTruck ? truckHighway() : carHighway();
            p.v0 = veh.v0;
            p.T = veh.T;
            acc[i] = std::max(-8.0, std::min(p.a * 1.5, accel(veh.v, dv, gap, p)));
            veh.minGap = std::min(veh.minGap, gap);
            veh.maxDecel = std::max(veh.maxDecel, -acc[i]);
        }
        for (std::size_t i = 0; i < n; ++i) {
            Vehicle& veh = vehicles[i];
            veh.v = std::max(0.0, veh.v + acc[i] * dt);
            veh.x += veh.v * dt;
            if (veh.x >= roadLength) veh.x -= roadLength;
        }
        time += dt;
    }

    struct Telemetry {
        int count = 0;
        double meanSpeed = 0.0;    // m/s
        double meanKmh = 0.0;
        double densityPerKm = 0.0;
        double flowVehPerHour = 0.0;
        double minGapEver = 0.0;
        double truckShare = 0.0;
    };

    Telemetry telemetry() const {
        Telemetry t;
        double sum = 0.0, minGap = 1e9;
        int trucks = 0;
        for (const Vehicle& v : vehicles) {
            sum += v.v;
            minGap = std::min(minGap, v.minGap);
            if (v.isTruck) ++trucks;
        }
        t.count = static_cast<int>(vehicles.size());
        if (t.count > 0) {
            t.meanSpeed = sum / t.count;
            t.meanKmh = t.meanSpeed * 3.6;
            t.densityPerKm = t.count / roadLength * 1000.0;
            t.flowVehPerHour = t.densityPerKm * t.meanKmh;
            t.minGapEver = (minGap > 1e8) ? 0.0 : minGap;
            t.truckShare = static_cast<double>(trucks) / t.count;
        }
        return t;
    }
};

} // namespace aura::sim
