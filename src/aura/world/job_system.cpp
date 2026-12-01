#include <cstdio>
#include "aura/world/job_system.hpp"

#include <algorithm>
#include <fstream>
#include <sstream>

#include <nlohmann/json.hpp>

#include "aura/core/log.hpp"

namespace aura::world {
namespace {
using json = nlohmann::json;

constexpr double kTriggerSpeed = 0.6;   // m/s - stand still to trigger
constexpr double kIdleBurnLPerS = 0.0035;
constexpr double kWhToLPerS = 0.2 / 3600.0; // ~200 g/kWh diesel, ~0.84 kg/L

ZoneType zoneTypeFromString(const std::string& s, bool& ok) {
    ok = true;
    if (s == "depot") return ZoneType::Depot;
    if (s == "fuel") return ZoneType::Fuel;
    if (s == "wash") return ZoneType::Wash;
    if (s == "garage") return ZoneType::Garage;
    if (s == "parking") return ZoneType::Parking;
    ok = false;
    return ZoneType::Depot;
}
} // namespace

bool JobSystem::loadZones(const std::filesystem::path& path,
                          std::vector<Zone>& out, std::string& error) {
    std::ifstream file(path);
    if (!file) {
        error = "cannot open " + path.string();
        return false;
    }
    std::stringstream buf;
    buf << file.rdbuf();
    json j = json::parse(buf.str(), nullptr, false);
    if (j.is_discarded()) {
        error = "invalid JSON in " + path.string();
        return false;
    }
    out.clear();
    if (!j.contains("zones")) return true; // optional
    try {
        for (const auto& z : j.at("zones")) {
            bool ok = false;
            const ZoneType type = zoneTypeFromString(z.at("type").get<std::string>(), ok);
            if (!ok) {
                error = "unknown zone type in " + path.string();
                return false;
            }
            out.push_back({type, z.at("lane").get<int>(),
                           z.at("s0").get<double>(), z.at("s1").get<double>()});
        }
    } catch (const std::exception& e) {
        error = std::string("zone JSON error: ") + e.what();
        return false;
    }
    return true;
}

ZoneTrigger JobSystem::zoneProbe(const RoadNetwork& net,
                                 const sim::VehicleState& st,
                                 const Zone& z) const {
    ZoneTrigger trig{false, z.type, 0.0};
    if (z.lane < 0 || z.lane >= static_cast<int>(net.lanes.size())) return trig;
    const LaneProjection proj = net.projectToLane(z.lane, st.x, st.y);
    // Close enough to the lane centerline (service bay) and inside the window.
    if (proj.distance > 6.0) return trig;
    if (proj.s < z.s0 || proj.s > z.s1) return trig;
    trig.laneS = proj.s;
    trig.entered = std::fabs(st.u) < kTriggerSpeed;
    return trig;
}

void JobSystem::decorateDashboard(Dashboard& d) const {
    d.fuelFrac = std::clamp(job_.fuelL / cfg_.tankCapacityL, 0.0, 1.0);
    d.engineWarning = job_.fuelL < 0.08 * cfg_.tankCapacityL;
}

void JobSystem::step(const RoadNetwork& net, Weather& weather,
                     sim::VehicleParams& paramsInOut, sim::VehicleState& st,
                     const CockpitState& cockpit,
                     const CockpitView& cockpitView,
                     const sim::VehicleInputs& rawInputs, double dt) {
    t_ += dt;

    // --- hazard: rain ramps in once the cargo is on (mid-route mu drop) ----
    // Armed by the loading transition (events counter); ramps to 0.65 over
    // 20 s - the braking math does the rest, nothing is scripted.
    if (!rainRamped_ && job_.events >= 1) {
        rainRamped_ = true;
    }
    if (rainRamped_ && weather.rain01 < 0.65) {
        weather.rain01 = std::min(0.65, weather.rain01 + 0.65 * dt / 20.0);
    }

    // --- cockpit effects on the inputs -------------------------------------
    const sim::VehicleInputs in =
        applyCockpitToInputs(cockpit, cockpitView, rawInputs);

    // --- fuel burn from engine power ---------------------------------------
    const double rpm = std::max(st.drivetrain.rpm, 0.0);
    double peakTq = 1.0;
    for (const auto& [rp, tq] : paramsInOut.drivetrain.torqueCurve) {
        peakTq = std::max(peakTq, tq);
    }
    // Crank power proxy: axle torque / final drive / gear ratio is fragile;
    // v1 uses the axle torque directly against peak crank torque scaled by
    // the driveline ratio product - calibrated to ~28 L/100 km highway.
    const double axleTq = std::fabs(st.drivetrain.wheelTorque);
    const double powerKw = axleTq * rpm / 9549.0 / 6.0; // ~6x total ratio
    const double burn = kIdleBurnLPerS * (rpm > 620.0 ? 1.0 : 0.6) +
                        powerKw * kWhToLPerS;
    job_.fuelL = std::max(0.0, job_.fuelL - burn * dt);
    job_.fuelSpentL += burn * dt;

    // --- physics step (cockpit-interlocked inputs) --------------------------
    sim::stepVehicle(paramsInOut, st, in, dt);

    // --- zones + job state machine ------------------------------------------
    const Zone* depot = nullptr;
    const Zone* parking = nullptr;
    for (const Zone& z : zones_) {
        if (z.type == ZoneType::Depot && depot == nullptr) depot = &z;
        if (z.type == ZoneType::Parking && parking == nullptr) parking = &z;
    }

    switch (job_.phase) {
    case JobPhase::NeedsLoad:
        if (depot != nullptr) {
            const ZoneTrigger trig = zoneProbe(net, st, *depot);
            if (trig.entered) {
                job_.loadingTimer += dt;
                if (job_.loadingTimer >= cfg_.loadingHoldS) {
                    job_.phase = JobPhase::ToDestination;
                    job_.cargoKg = cfg_.cargoMassKg;
                    job_.cargoValue = cfg_.cargoValueEur;
                    // Cargo mass is REAL: add to the vehicle.
                    paramsInOut.mass += cfg_.cargoMassKg;
                    ++job_.events; // load event (arms the rain hazard)
                    job_.loadingTimer = 0.0;
                }
            } else {
                job_.loadingTimer = 0.0;
            }
        }
        break;
    case JobPhase::ToDestination:
        if (parking != nullptr) {
            const ZoneTrigger trig = zoneProbe(net, st, *parking);
            if (trig.entered) {
                job_.phase = JobPhase::Delivering;
                job_.parkingTimer = 0.0;
            }
        }
        break;
    case JobPhase::Delivering:
        if (parking != nullptr) {
            const ZoneTrigger trig = zoneProbe(net, st, *parking);
            if (trig.entered) {
                job_.parkingTimer += dt;
                if (job_.parkingTimer >= cfg_.parkingHoldS) {
                    job_.phase = JobPhase::Complete;
                    job_.deliveredFrac = 1.0;
                    job_.moneyEur += job_.cargoValue; // pay on delivery
                    ++job_.events;
                }
            } else {
                job_.phase = JobPhase::ToDestination; // drove off
                job_.parkingTimer = 0.0;
            }
        }
        break;
    case JobPhase::Loading:
    case JobPhase::Complete:
        break;
    }

    // --- services (any time, standing in the zone) --------------------------
    for (const Zone& z : zones_) {
        const ZoneTrigger trig = zoneProbe(net, st, z);
        if (!trig.entered) continue;
        switch (z.type) {
        case ZoneType::Fuel: {
            const double want = cfg_.tankCapacityL - job_.fuelL;
            const double give = std::min(want, cfg_.refuelRateLPerS * dt);
            job_.fuelL += give;
            job_.moneyEur -= give * cfg_.fuelPriceEurPerL;
            job_.fuelSpentL += 0.0; // purchased fuel is not "burned"
            break;
        }
        case ZoneType::Wash:
            if (!job_.washed) {
                job_.washed = true;
                job_.moneyEur -= cfg_.washCostEur;
                ++job_.events;
            }
            break;
        case ZoneType::Garage: {
            int blown = (st.thermal[0].blown ? 1 : 0) +
                        (st.thermal[1].blown ? 1 : 0);
            if (blown > 0) {
                st.thermal[0].blown = false;
                st.thermal[1].blown = false;
                st.blownSide[0] = 0;
                st.blownSide[1] = 0;
                job_.moneyEur -=
                    static_cast<double>(blown) * cfg_.garageRepairEurPerBlowout;
                job_.blowoutsRepaired += blown;
                ++job_.events;
            }
            break;
        }
        case ZoneType::Depot:
        case ZoneType::Parking:
            break; // handled by the state machine
        }
    }
}

} // namespace aura::world
