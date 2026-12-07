#pragma once
// Delivery job loop v1 (GDD section 6): load -> route -> hazards -> park ->
// pay, plus the service loop (fuel, wash, garage). The player drives the
// planar truck; this module owns the economy + zone logic + fuel:
//   * zones come from the world JSON (depot / fuel / wash / garage / parking
//     rectangles on lanes); triggering requires standing IN the zone slowly
//   * loading at the depot adds cargo mass to the vehicle params (real
//     physics effect: slower accel, longer stops)
//   * fuel burns from engine power (0.2 L/kWh-ish diesel), the tank refills
//     in fuel zones (metered, priced), the garage repairs blow-outs (priced),
//     the wash is cosmetic v1 (priced)
//   * hazards: the world's weather ramps to rain mid-route (mu drop - the
//     braking math does the rest), plus blow-outs via the tire thermal model
//   * pay = cargo value scaled by delivered fraction, minus fuel/services
// Deterministic and headless-tested; the shell renders status/events.
#include <string>
#include <vector>

#include "aura/sim/vehicle_sim.hpp"
#include "aura/world/cockpit.hpp"
#include "aura/world/engine_bay.hpp"
#include "aura/world/road_network.hpp"
#include "aura/world/vehicle_body.hpp"
#include "aura/world/weather.hpp"

namespace aura::world {

enum class ZoneType { Depot, Fuel, Wash, Garage, Parking };

struct Zone {
    ZoneType type;
    int lane;
    double s0, s1; // arclength window on the lane
};

enum class JobPhase { NeedsLoad, Loading, ToDestination, Delivering, Complete };

struct JobState {
    JobPhase phase{JobPhase::NeedsLoad};
    double cargoKg{0.0};        // 0 until loaded at the depot
    double cargoValue{0.0};     // pay baseline for a full delivery
    double deliveredFrac{0.0};  // set at the parking trigger (v1: 0 or 1)
    double fuelL{260.0};        // tank level
    double fuelSpentL{0.0};
    double moneyEur{0.0};       // wallet: starts 0, pay - services
    bool washed{false};
    int blowoutsRepaired{0};
    double parkingTimer{0.0};
    double loadingTimer{0.0};
    double completeTimer{0.0};  // Phase 8: Complete -> NeedsLoad window
    int events{0};              // zone/job transitions (shell can log them)
    std::uint32_t upgrades{0};  // bought garage upgrades (bitmask)
};

struct JobConfig {
    double cargoMassKg{8400.0};
    double cargoValueEur{520.0};
    double tankCapacityL{400.0};
    double fuelStartFrac{0.65};
    double fuelPriceEurPerL{1.72};
    double refuelRateLPerS{9.0};
    double washCostEur{25.0};
    double garageRepairEurPerBlowout{340.0};
    double parkingHoldS{3.0};   // stand still this long inside the parking zone
    double loadingHoldS{2.5};   // stand still this long inside the depot zone
};

struct ZoneTrigger {
    bool entered;        // in-zone AND slow this step
    ZoneType type;
    double laneS;        // where on the lane
};

// Wear service items (Phase 8 wear & fade): after the engine bay is squared
// away, the garage session services the friction wear the dynamics track -
// brake pads and tyres. Session codes live OUTSIDE EngineBayState::condition
// indexing (>= kBayPartCount) and are handled by the job's garage loop.
constexpr int kSessionBrakePads = 6;
constexpr int kSessionTires = 7;

struct WearServiceSpec {
    double costEur;
    double durationS;
};

inline WearServiceSpec wearServiceSpec(int sessionPart) {
    switch (sessionPart) {
    case kSessionBrakePads: return {240.0, 6.0};
    case kSessionTires: return {1400.0, 10.0};
    }
    return {0.0, 0.0};
}

inline const char* wearServiceName(int sessionPart) {
    switch (sessionPart) {
    case kSessionBrakePads: return "Brake pads";
    case kSessionTires: return "Tyres";
    }
    return "?";
}

// Human name for any garage session item (engine-bay part or wear item).
inline std::string sessionPartName(int sessionPart) {
    if (sessionPart >= 0 && sessionPart < kBayPartCount)
        return bayPartName(sessionPart);
    return wearServiceName(sessionPart);
}

// Garage upgrades: bolt-on improvements bought in the garage zone. Effects
// land in the wear model view functions (real physics): better pads keep
// torque as they wear and shrug off fade, the tyre compound keeps grip when
// worn, the tune keeps engine torque with wear.
constexpr int kUpgradeBrakes = 0;
constexpr int kUpgradeTyres = 1;
constexpr int kUpgradeEngine = 2;
constexpr int kUpgradeCount = 3;

struct UpgradeSpec {
    const char* name;
    double costEur;
};

inline UpgradeSpec upgradeSpec(int id) {
    switch (id) {
    case kUpgradeBrakes: return {"Brake upgrade", 320.0};
    case kUpgradeTyres: return {"Tyre compound", 1100.0};
    case kUpgradeEngine: return {"Engine tune", 2400.0};
    }
    return {"?", 0.0};
}

class JobSystem {
public:
    // Load zones from a world JSON (looks for the optional "zones" array;
    // missing zones are not an error - jobs then run without services).
    static bool loadZones(const std::filesystem::path& path,
                          std::vector<Zone>& out, std::string& error);
    // Install the zone set (bridge/loader path).
    void setZones(std::vector<Zone> z) { zones_ = std::move(z); }
    // Initialize the tank level from the config's start fraction.
    void fuel_start(const JobConfig& c) {
        cfg_ = c;
        job_.fuelL = c.tankCapacityL * c.fuelStartFrac;
    }

    // Install a contract config WITHOUT touching fuel (Phase 8: the
    // career layer applies the accepted contract for the next cycle).
    void setConfig(const JobConfig& c) { cfg_ = c; }

    // One step for the player vehicle: applies cockpit interlocks, steps the
    // physics (with engine-bay derate + body drag), burns fuel, triggers
    // zones (fuel/wash/garage mechanic session), advances the job machine.
    void step(const RoadNetwork& net, Weather& weather,
              sim::VehicleParams& paramsInOut, sim::VehicleState& st,
              const CockpitState& cockpit, const CockpitView& cockpitView,
              BodyState& body, EngineBayState& bay,
              const sim::VehicleInputs& rawInputs, double dt);

    ZoneTrigger zoneProbe(const RoadNetwork& net, const sim::VehicleState& st,
                          const Zone& z) const;

    // Dashboard fill-in from the job side (fuel + warning lamps + the
    // active garage mechanic session).
    void decorateDashboard(Dashboard& d, const EngineBayState& bay,
                           const BodyState& body) const;

    const JobState& state() const { return job_; }
    JobState& mutableState() { return job_; } // tests/shell bookkeeping
    const JobConfig& config() const { return cfg_; }
    const std::vector<Zone>& zones() const { return zones_; }
    // Active mechanic session (−1 = idle), its progress and the money spent
    // during the current garage visit.
    int sessionPart() const { return sessionPart_; }
    double sessionProgress() const { return sessionProgress_; }
    double sessionSpentEur() const { return sessionSpent_; }
    // Garage upgrades: buy while standing in the garage zone (one purchase
    // per id; effects re-apply to the vehicle params every step).
    bool buyUpgrade(int id);
    bool ownsUpgrade(int id) const {
        return id >= 0 && id < kUpgradeCount &&
               (job_.upgrades & (1u << static_cast<unsigned>(id))) != 0;
    }

private:
    std::vector<Zone> zones_;
    JobState job_;
    JobConfig cfg_;
    bool rainRamped_{false};
    double t_{0.0};
    // garage mechanic session
    int sessionPart_{-1};
    double sessionProgress_{0.0};
    double sessionSpent_{0.0};
    bool garageNow_{false}; // standing in the garage zone this step
    void applyUpgrades(sim::VehicleParams& p) const;
    // param mutation bases (derate/drag scale from these each step)
    bool basesCaptured_{false};
    std::vector<std::pair<double, double>> baseTorqueCurve_;
    double baseCdA_{0.0};
};

} // namespace aura::world
