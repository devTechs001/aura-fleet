#include "aura/rt/vehicle_defs.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>

#include <nlohmann/json.hpp>

#include "aura/core/math.hpp"

namespace aura::rt {

namespace {

using json = nlohmann::json;

struct Ctx {
    std::vector<std::string> errors;
    std::string path; // current object path prefix, e.g. "chassis."

    void err(std::string msg) { errors.push_back(path + msg); }
    bool ok() const { return errors.empty(); }
};

template <std::size_t N>
bool inSet(const std::string& val, const char* const (&allowed)[N]) {
    for (std::size_t i = 0; i < N; ++i) {
        if (val == allowed[i]) return true;
    }
    return false;
}

constexpr const char* kValidCasings[] = {
    "generic",            "touring_coach",      "stealth_coach",
    "city_transit",       "safari_midibus",     "scania_s_nextgen",
    "daf_xf_space",       "renault_t_high",     "man_tgx_euro6",
    "actros_mp4_giga",    "sleeper_6x4",        "retro_classic",
    "crane_mobile",       "luxury_sedan",       "mercedes_tourismo",
    "mercedes_citaro",    "scania_touring",     "isuzu_bus",
    "sport_fastback",     "suv_4x4",            "volvo_9900",
    "man_lions_coach",    "double_decker_coach","yutong_express",
    "isuzu_shuttle",
};

constexpr const char* kValidAxleLayouts[] = {"4x2", "6x2", "6x4", "8x2", "8x4"};

constexpr const char* kValidEngineConfigs[] = {
    "I4_turbodiesel", "I6_turbodiesel", "V8_turbodiesel",
    "I6_biturbo",     "V8_biturbo",
};

constexpr const char* kValidChassisTypes[] = {
    "ladder_heavy",     "integral_spaceframe", "low_floor_portal",
    "ladder_light",     "unibody_subframe",    "crane_carrier_box",
};

constexpr const char* kValidSuspensionTypes[] = {
    "parabolic_leaf_air",  "full_air_ecass",  "leaf_heavy_duty",
    "double_wishbone_air", "coil_live_axle",  "hydropneumatic",
};

constexpr const char* kValidCabinFlavours[] = {
    "obsidian_cognac",   "standard",         "continental_teal", "executive_blue",
    "safari_shuttle",   "crimson_lounge",   "vip_onyx",
    "urban_transit",    "truck_ergonomic",  "crane_ecos",
    "luxury_wood_leather",
};

constexpr const char* kValidDashFlavours[] = {
    "assembled_coach_live", "standard",          "modern_blue_mfd",   "crane_dual_ecos",
    "luxury_walnut_chrono", "coach_glass_cockpit", "heavy_truck_midi",
};

constexpr const char* kValidLiveryPatterns[] = {
    "solid",            "stripe",           "v_spear",          "geo_spear",
    "motorsport_diag",  "curve_wave",       "eagle_wing",
    "touring_sweep",    "crimson_night",    "classic_two_tone",
};

bool numField(const json& j, const char* key, double& out, Ctx& c,
              bool required, double lo, double hi) {
    const std::string k(key);
    if (!j.contains(key)) {
        if (required) c.err(k + ": missing required number");
        return false;
    }
    const json& v = j.at(key);
    if (!v.is_number()) {
        c.err(k + ": must be a number");
        return false;
    }
    const double val = v.get<double>();
    if (!std::isfinite(val)) {
        c.err(k + ": must be finite");
        return false;
    }
    if (val < lo || val > hi) {
        char buf[160];
        std::snprintf(buf, sizeof(buf), "%s: value %.5g outside range [%g, %g]", k.c_str(),
                      val, lo, hi);
        c.err(buf);
        return false;
    }
    out = val;
    return true;
}

void loadTire(const json& j, sim::TireParams& t, Ctx& c) {
    numField(j, "stiffnessFactorBx", t.Bx, c, false, 4.0, 40.0);
    numField(j, "shapeFactorCx", t.Cx, c, false, 1.0, 2.5);
    numField(j, "curvatureFactorEx", t.Ex, c, false, -3.0, 1.0);
    numField(j, "peakMuLongitudinal", t.muX0, c, false, 0.2, 2.0);
    numField(j, "stiffnessFactorBy", t.By, c, false, 4.0, 40.0);
    numField(j, "shapeFactorCy", t.Cy, c, false, 1.0, 2.5);
    numField(j, "curvatureFactorEy", t.Ey, c, false, -3.0, 1.0);
    numField(j, "peakMuLateral", t.muY0, c, false, 0.2, 2.0);
    numField(j, "nominalLoadN", t.Fz0, c, true, 1000.0, 300000.0);
    numField(j, "loadSensitivity", t.loadSensitivity, c, false, 0.0, 1.0);
}

void loadThermal(const json& j, sim::ThermalParams& t, Ctx& c) {
    numField(j, "ambientC", t.ambientC, c, false, -40.0, 60.0);
    numField(j, "optimalC", t.optimalC, c, false, 40.0, 150.0);
    numField(j, "windowC", t.windowC, c, false, 10.0, 100.0);
    numField(j, "heatEfficiency", t.heatEfficiency, c, false, 0.001, 1.0);
    numField(j, "thermalMassJPerK", t.thermalMassJPerK, c, false, 1000.0, 1.0e6);
    numField(j, "coolingWPerK", t.coolingWPerK, c, false, 1.0, 5000.0);
    numField(j, "basePressureKPa", t.basePressureKPa, c, false, 100.0, 1600.0);
    numField(j, "baseTempC", t.baseTempC, c, false, -30.0, 60.0);
    numField(j, "blowoutPressureKPa", t.blowoutPressureKPa, c, false, 200.0, 3000.0);
    numField(j, "blowoutTempC", t.blowoutTempC, c, false, 80.0, 400.0);
    numField(j, "muMinAfterBlow", t.muMinAfterBlow, c, false, 0.05, 0.9);
}

void loadDrivetrain(const json& j, sim::DrivetrainParams& d, Ctx& c) {
    numField(j, "idleRpm", d.idleRpm, c, true, 300.0, 1500.0);
    numField(j, "maxRpm", d.maxRpm, c, true, 1200.0, 8500.0);
    numField(j, "shiftUpRpm", d.shiftUpRpm, c, false, 800.0, 8500.0);
    numField(j, "shiftDownRpm", d.shiftDownRpm, c, false, 300.0, 6000.0);
    numField(j, "shiftTimeS", d.shiftTime, c, false, 0.05, 3.0);
    numField(j, "engineBrakeNm", d.engineBrakeNm, c, false, 0.0, 8000.0);
    numField(j, "reverseRatio", d.reverseRatio, c, false, 1.0, 30.0);
    numField(j, "finalDrive", d.finalDrive, c, true, 1.0, 12.0);
    numField(j, "efficiency", d.efficiency, c, false, 0.5, 1.0);

    if (!j.contains("gearRatios")) {
        c.err("gearRatios: missing required array");
    } else {
        const json& g = j.at("gearRatios");
        if (!g.is_array() || g.size() < 3 || g.size() > 20) {
            c.err("gearRatios: must be an array of 3..20 numbers");
        } else {
            d.gearRatios.clear();
            double prev = 1.0e9;
            bool descending = true;
            bool valuesOk = true;
            for (const auto& e : g) {
                if (!e.is_number()) {
                    c.err("gearRatios: entries must be numbers");
                    valuesOk = false;
                    break;
                }
                const double r = e.get<double>();
                if (!(r > 0.05 && r < 40.0)) {
                    char buf[96];
                    std::snprintf(buf, sizeof(buf), "gearRatios: ratio %.4g outside (0.05, 40)",
                                  r);
                    c.err(buf);
                    valuesOk = false;
                    break;
                }
                if (r >= prev) descending = false;
                prev = r;
                d.gearRatios.push_back(r);
            }
            if (valuesOk && !descending) c.err("gearRatios: must be strictly descending (1st gear first)");
        }
    }

    if (!j.contains("torqueCurve")) {
        c.err("torqueCurve: missing required array");
    } else {
        const json& tc = j.at("torqueCurve");
        if (!tc.is_array() || tc.size() < 2) {
            c.err("torqueCurve: must be an array of [rpm, Nm] pairs (>= 2 knots)");
        } else {
            d.torqueCurve.clear();
            double prevRpm = -1.0;
            bool ascending = true;
            bool valuesOk = true;
            for (const auto& knot : tc) {
                if (!knot.is_array() || knot.size() != 2 || !knot[0].is_number() ||
                    !knot[1].is_number()) {
                    c.err("torqueCurve: each knot must be [rpm, Nm]");
                    valuesOk = false;
                    break;
                }
                const double rpm = knot[0].get<double>();
                const double nm = knot[1].get<double>();
                if (!(rpm >= 0.0 && rpm <= 9000.0) || !(nm >= 0.0 && nm <= 6000.0)) {
                    c.err("torqueCurve: knot values out of range (rpm 0..9000, Nm 0..6000)");
                    valuesOk = false;
                    break;
                }
                if (rpm <= prevRpm) ascending = false;
                prevRpm = rpm;
                d.torqueCurve.emplace_back(rpm, nm);
            }
            if (valuesOk && !ascending) c.err("torqueCurve: rpm knots must be strictly ascending");
        }
    }
}

} // namespace

bool loadVehicleDef(const std::filesystem::path& path, VehicleDef& out, std::string& error) {
    std::ifstream f(path);
    if (!f) {
        error = "cannot open " + path.string();
        return false;
    }
    std::stringstream buf;
    buf << f.rdbuf();

    json j;
    try {
        j = json::parse(buf.str());
    } catch (const std::exception& e) {
        error = path.filename().string() + ": invalid JSON (" + e.what() + ")";
        return false;
    }
    if (!j.is_object()) {
        error = path.filename().string() + ": root must be an object";
        return false;
    }

    Ctx c;
    VehicleDef def;
    try {
        def.name = j.value("name", "");
        def.vehicleClass = j.value("class", "");
        def.description = j.value("description", "");
        if (def.name.empty()) c.err("name: missing required string");
        static const char* kClasses[] = {"truck", "coach", "bus", "car"};
        bool classOk = false;
        for (const char* k : kClasses)
            if (def.vehicleClass == k) classOk = true;
        if (!classOk)
            c.err("class: must be one of truck|coach|bus|car (got '" + def.vehicleClass + "')");

        sim::VehicleParams p;

        if (!j.contains("chassis") || !j.at("chassis").is_object()) {
            c.err("chassis: missing required object");
        } else {
            const json& ch = j.at("chassis");
            c.path = "chassis.";
            numField(ch, "massKg", p.mass, c, true, 500.0, 100000.0);
            numField(ch, "yawInertiaKgM2", p.Iz, c, false, 1000.0, 5.0e6);
            numField(ch, "cgToFrontAxleM", p.a, c, true, 0.5, 10.0);
            numField(ch, "cgToRearAxleM", p.b, c, true, 0.5, 10.0);
            numField(ch, "cgHeightM", p.hcg, c, false, 0.1, 3.0);
            numField(ch, "trackWidthM", p.trackWidth, c, false, 0.8, 4.0);
        }

        if (!j.contains("wheels") || !j.at("wheels").is_object()) {
            c.err("wheels: missing required object");
        } else {
            const json& wh = j.at("wheels");
            c.path = "wheels.";
            numField(wh, "radiusM", p.wheelRadius, c, false, 0.2, 1.2);
            numField(wh, "inertiaKgM2", p.wheelInertia, c, false, 0.5, 200.0);
            numField(wh, "brakeTorqueFrontNm", p.brakeTorqueFront, c, true, 500.0, 800000.0);
            numField(wh, "brakeTorqueRearNm", p.brakeTorqueRear, c, true, 500.0, 800000.0);
        }

        if (j.contains("resistances") && j.at("resistances").is_object()) {
            const json& rs = j.at("resistances");
            c.path = "resistances.";
            numField(rs, "dragAreaCdA", p.CdA, c, false, 0.40, 20.0);
            numField(rs, "rollingResistance", p.rollResist, c, false, 0.001, 0.05);
        }

        if (j.contains("steering") && j.at("steering").is_object()) {
            const json& st = j.at("steering");
            c.path = "steering.";
            double deg = core::radToDeg(p.maxSteerAngle);
            double rateDeg = core::radToDeg(p.steerRate);
            numField(st, "maxAngleDeg", deg, c, false, 10.0, 80.0);
            numField(st, "rateDegPerS", rateDeg, c, false, 20.0, 400.0);
            p.maxSteerAngle = core::degToRad(deg);
            p.steerRate = core::degToRad(rateDeg);
        }

        if (j.contains("surface") && j.at("surface").is_object()) {
            c.path = "surface.";
            numField(j.at("surface"), "mu", p.muSurface, c, false, 0.1, 1.5);
        }

        if (j.contains("safety") && j.at("safety").is_object()) {
            const json& sf = j.at("safety");
            c.path = "safety.";
            numField(sf, "absSlipTarget", p.absSlipTarget, c, false, 0.01, 0.5);
            numField(sf, "absSlipBand", p.absSlipBand, c, false, 0.005, 0.5);
            numField(sf, "tcSlipTarget", p.tcSlipTarget, c, false, 0.01, 0.5);
            numField(sf, "tcSlipBand", p.tcSlipBand, c, false, 0.005, 0.5);
        }

        // Optional wear & fade rates (Phase 8): tread/pad wear, disc fade
        // window and engine wear. Struct defaults for omitted fields.
        if (j.contains("wear") && j.at("wear").is_object()) {
            const json& w = j.at("wear");
            c.path = "wear.";
            numField(w, "tireWearPerMJ", p.wear.tireWearPerMJ, c, false, 0.0, 10.0);
            numField(w, "tireWearPerKm", p.wear.tireWearPerKm, c, false, 0.0, 1.0);
            numField(w, "tireGripAtWorn", p.wear.tireGripAtWorn, c, false, 0.3, 1.0);
            numField(w, "padWearPerMJ", p.wear.padWearPerMJ, c, false, 0.0, 10.0);
            numField(w, "padTorqueAtWorn", p.wear.padTorqueAtWorn, c, false, 0.3, 1.0);
            numField(w, "discThermalMassJPerK", p.wear.discThermalMassJPerK,
                     c, false, 1000.0, 1.0e6);
            numField(w, "discCoolingWPerK", p.wear.discCoolingWPerK, c, false, 1.0, 5000.0);
            numField(w, "discCoolingPerMsWPerK", p.wear.discCoolingPerMsWPerK,
                     c, false, 0.0, 200.0);
            numField(w, "ambientC", p.wear.ambientC, c, false, -40.0, 60.0);
            numField(w, "fadeStartC", p.wear.fadeStartC, c, false, 100.0, 1500.0);
            numField(w, "fadeEndC", p.wear.fadeEndC, c, false, 100.0, 2500.0);
            numField(w, "fadeMinFactor", p.wear.fadeMinFactor, c, false, 0.2, 1.0);
            numField(w, "engineWearPerHour", p.wear.engineWearPerHour, c, false, 0.0, 1.0);
            numField(w, "engineTorqueAtWorn", p.wear.engineTorqueAtWorn, c, false, 0.3, 1.0);
            if (p.wear.fadeEndC <= p.wear.fadeStartC) {
                c.err("fadeEndC: must be greater than fadeStartC");
            }
        }

        if (j.contains("tires") && j.at("tires").is_object()) {
            const json& tr = j.at("tires");
            for (const auto& [key, idx] : std::initializer_list<std::pair<const char*, int>>{
                     {"front", 0}, {"rear", 1}}) {
                if (tr.contains(key)) {
                    if (!tr.at(key).is_object()) {
                        c.path = std::string("tires.") + key + ".";
                        c.err("must be an object");
                    } else {
                        c.path = std::string("tires.") + key + ".";
                        loadTire(tr.at(key), p.tires[idx], c);
                    }
                }
            }
        }

        if (j.contains("thermal") && j.at("thermal").is_object()) {
            const json& th = j.at("thermal");
            for (const auto& [key, idx] : std::initializer_list<std::pair<const char*, int>>{
                     {"front", 0}, {"rear", 1}}) {
                if (th.contains(key)) {
                    if (!th.at(key).is_object()) {
                        c.path = std::string("thermal.") + key + ".";
                        c.err("must be an object");
                    } else {
                        c.path = std::string("thermal.") + key + ".";
                        loadThermal(th.at(key), p.thermal[idx], c);
                    }
                }
            }
        }

        if (!j.contains("drivetrain") || !j.at("drivetrain").is_object()) {
            c.err("drivetrain: missing required object");
        } else {
            c.path = "drivetrain.";
            loadDrivetrain(j.at("drivetrain"), p.drivetrain, c);
        }

        // Optional audio flavour (Phase 7.6): cylinders/turbo/exhaust note.
        if (j.contains("audio") && j.at("audio").is_object()) {
            const json& a = j.at("audio");
            c.path = "audio.";
            if (a.contains("cylinders")) {
                if (!a.at("cylinders").is_number_integer() ||
                    a.at("cylinders").get<int>() < 1 ||
                    a.at("cylinders").get<int>() > 16) {
                    c.err("audio.cylinders: must be an integer 1..16");
                } else {
                    p.audio.cylinders = a.at("cylinders").get<int>();
                }
            }
            if (a.contains("turbo")) {
                p.audio.turbo = a.value("turbo", false);
            }
            if (a.contains("exhaustNote")) {
                const double ev = a.value("exhaustNote", 1.0);
                if (ev < 0.5 || ev > 1.5) {
                    c.err("audio.exhaustNote: must be in 0.5..1.5");
                } else {
                    p.audio.exhaustNote = ev;
                }
            }
        }

        // Optional control feel (Phase 9.7): pedal press/release rates and
        // driver-facing thresholds — real coaches differ per drivetrain.
        if (j.contains("controls") && j.at("controls").is_object()) {
            const json& ctl = j.at("controls");
            c.path = "controls.";
            const auto rate = [&](const char* key, double& dst, double lo,
                                  double hi) {
                if (ctl.contains(key) && ctl.at(key).is_number()) {
                    const double v = ctl.at(key).get<double>();
                    if (v < lo || v > hi) {
                        c.err(std::string(key) + ": must be in " +
                              std::to_string(lo) + ".." + std::to_string(hi));
                    } else {
                        dst = v;
                    }
                }
            };
            rate("throttleRateUp", p.controls.throttleRateUp, 0.5, 12.0);
            rate("throttleRateDown", p.controls.throttleRateDown, 0.5, 20.0);
            rate("brakeRateUp", p.controls.brakeRateUp, 0.5, 14.0);
            rate("brakeRateDown", p.controls.brakeRateDown, 0.5, 24.0);
            rate("brakeLightOn", p.controls.brakeLightOn, 0.01, 0.4);
            rate("hardBrake", p.controls.hardBrake, 0.2, 0.95);
            c.path = "";
        }

        // Optional body style (Phase 7): paint name/RGB + shell finish.
        if (j.contains("body") && j.at("body").is_object()) {
            const json& b = j.at("body");
            c.path = "body.";
            if (b.contains("paint") && b.at("paint").is_object()) {
                const json& paint = b.at("paint");
                if (paint.contains("name"))
                    def.style.paintName = paint.value("name", def.style.paintName);
                if (paint.contains("rgb")) {
                    bool rgbOk = paint.at("rgb").is_array() &&
                                 paint.at("rgb").size() == 3;
                    if (rgbOk) {
                        for (int i = 0; i < 3; ++i) {
                            const json& e = paint.at("rgb")[i];
                            if (!e.is_number_integer()) { rgbOk = false; break; }
                            const int v = e.get<int>();
                            if (v < 0 || v > 255) { rgbOk = false; break; }
                            def.style.paintRgb[i] = v;
                        }
                    }
                    if (!rgbOk)
                        c.err("paint.rgb: must be an array of 3 integers 0..255");
                }
                if (paint.contains("metallic")) {
                    const double mv = paint.value("metallic", def.style.metallic);
                    if (mv < 0.0 || mv > 1.0)
                        c.err("paint.metallic: must be in 0..1");
                    else def.style.metallic = mv;
                }
                if (paint.contains("roughness")) {
                    const double rv = paint.value("roughness", def.style.roughness);
                    if (rv < 0.0 || rv > 1.0)
                        c.err("paint.roughness: must be in 0..1");
                    else def.style.roughness = rv;
                }
            }

            // Optional body.rig (Phase 7.8): casing, parts at attachment
            // points, engine placement, cabin interior & dashboard flavours.
            if (b.contains("rig") && b.at("rig").is_object()) {
                const json& r = b.at("rig");
                c.path = "body.rig.";
                world::VehicleRig rig;
                if (r.contains("casing")) {
                    if (!r.at("casing").is_string()) {
                        c.err("casing: must be a string");
                    } else {
                        const std::string cs = r.at("casing").get<std::string>();
                        if (!inSet(cs, kValidCasings))
                            c.err("casing: unknown casing '" + cs + "'");
                        else rig.casing = cs;
                    }
                }
                if (r.contains("axleLayout")) {
                    if (!r.at("axleLayout").is_string()) {
                        c.err("axleLayout: must be a string");
                    } else {
                        const std::string ax =
                            r.at("axleLayout").get<std::string>();
                        if (!inSet(ax, kValidAxleLayouts))
                            c.err("axleLayout: must be 4x2|6x2|6x4|8x4");
                        else rig.axleLayout = ax;
                    }
                }
                if (r.contains("cabinFlavour")) {
                    if (!r.at("cabinFlavour").is_string()) {
                        c.err("cabinFlavour: must be a string");
                    } else {
                        const std::string cf =
                            r.at("cabinFlavour").get<std::string>();
                        if (!inSet(cf, kValidCabinFlavours))
                            c.err("cabinFlavour: unknown flavour '" + cf + "'");
                        else rig.cabinFlavour = cf;
                    }
                }
                if (r.contains("dashFlavour")) {
                    if (!r.at("dashFlavour").is_string()) {
                        c.err("dashFlavour: must be a string");
                    } else {
                        const std::string df =
                            r.at("dashFlavour").get<std::string>();
                        if (!inSet(df, kValidDashFlavours))
                            c.err("dashFlavour: unknown flavour '" + df + "'");
                        else rig.dashFlavour = df;
                    }
                }
                if (r.contains("shell") && r.at("shell").is_object()) {
                    const json& sh = r.at("shell");
                    const auto dim = [&](const char* k, double lo, double hi,
                                         double& v) {
                        if (sh.contains(k)) {
                            const double x = sh.value(k, v);
                            if (x < lo || x > hi)
                                c.err(std::string(k) + ": must be in range");
                            else v = x;
                        }
                    };
                    dim("length", 3.0, 30.0, rig.length);
                    dim("width", 1.5, 4.0, rig.width);
                    dim("height", 1.2, 5.5, rig.height);
                    if (sh.contains("casing")) {
                        if (!sh.at("casing").is_string()) {
                            c.err("shell.casing: must be a string");
                        } else {
                            const std::string cs =
                                sh.at("casing").get<std::string>();
                            if (!inSet(cs, kValidCasings))
                                c.err("shell.casing: unknown casing '" + cs + "'");
                            else rig.casing = cs;
                        }
                    }
                    if (sh.contains("axleLayout")) {
                        if (!sh.at("axleLayout").is_string()) {
                            c.err("shell.axleLayout: must be a string");
                        } else {
                            const std::string ax =
                                sh.at("axleLayout").get<std::string>();
                            if (!inSet(ax, kValidAxleLayouts))
                                c.err("shell.axleLayout: must be 4x2|6x2|6x4|8x4");
                            else rig.axleLayout = ax;
                        }
                    }
                }
                if (r.contains("chassisType")) {
                    if (!r.at("chassisType").is_string()) {
                        c.err("chassisType: must be a string");
                    } else {
                        const std::string ct = r.at("chassisType").get<std::string>();
                        if (!inSet(ct, kValidChassisTypes))
                            c.err("chassisType: unknown '" + ct + "'");
                        else rig.chassisType = ct;
                    }
                }
                if (r.contains("suspensionType")) {
                    if (!r.at("suspensionType").is_string()) {
                        c.err("suspensionType: must be a string");
                    } else {
                        const std::string st = r.at("suspensionType").get<std::string>();
                        if (!inSet(st, kValidSuspensionTypes))
                            c.err("suspensionType: unknown '" + st + "'");
                        else rig.suspensionType = st;
                    }
                }
                if (r.contains("hornStyle") && r.at("hornStyle").is_string()) {
                    rig.hornStyle = r.at("hornStyle").get<std::string>();
                }
                if (r.contains("engineVoice") && r.at("engineVoice").is_string()) {
                    rig.engineVoice = r.at("engineVoice").get<std::string>();
                }
                if (r.contains("brakeVoice") && r.at("brakeVoice").is_string()) {
                    rig.brakeVoice = r.at("brakeVoice").get<std::string>();
                }
                if (r.contains("engine") && r.at("engine").is_object()) {
                    const json& e = r.at("engine");
                    if (e.contains("position")) {
                        const std::string pos = e.value("position", "front");
                        if (pos != "front" && pos != "mid" && pos != "rear" &&
                            pos != "cab_over")
                            c.err("engine.position: front|mid|rear|cab_over");
                        else rig.enginePosition = pos;
                    }
                    if (e.contains("model"))
                        rig.engineModel = e.value("model", rig.engineModel);
                    if (e.contains("configuration")) {
                        if (!e.at("configuration").is_string()) {
                            c.err("engine.configuration: must be a string");
                        } else {
                            const std::string cfg =
                                e.at("configuration").get<std::string>();
                            if (!inSet(cfg, kValidEngineConfigs))
                                c.err("engine.configuration: unknown '" + cfg + "'");
                            else rig.engineConfig = cfg;
                        }
                    }
                    if (e.contains("cylinders")) {
                        const int cyl = e.value("cylinders", 6);
                        if (cyl < 3 || cyl > 16)
                            c.err("engine.cylinders: must be 3..16");
                        else rig.engineCylinders = cyl;
                    }
                    if (e.contains("displacementL")) {
                        const double d = e.value("displacementL", 8.9);
                        if (d < 1.0 || d > 20.0)
                            c.err("engine.displacementL: must be 1..20");
                        else rig.engineDisplacementL = d;
                    }
                }
                if (r.contains("seats")) {
                    const int s = r.value("seats", 2);
                    if (s < 1 || s > 120)
                        c.err("seats: must be 1..120");
                    else rig.seats = s;
                }
                if (r.contains("instruments") && r.at("instruments").is_array()) {
                    rig.instruments.clear();
                    for (const json& inst : r.at("instruments")) {
                        if (!inst.is_string() ||
                            inst.get<std::string>().size() > 24) {
                            c.err("instruments: must be short strings");
                            rig.instruments.clear();
                            break;
                        }
                        rig.instruments.push_back(inst.get<std::string>());
                    }
                    if (rig.instruments.size() > 12) {
                        c.err("instruments: at most 12");
                        rig.instruments.resize(12);
                    }
                }
                if (r.contains("parts") && r.at("parts").is_array()) {
                    static const char* kAttach[] = {"bolted", "welded",
                        "hinged_front", "hinged_rear", "sliding", "latched",
                        "arm", "bonded"};
                    static const char* kMaterial[] = {"painted", "glass",
                        "rubber", "alu_polished", "fabric", "chrome",
                        "plastic", "matte_black"};
                    int mirrorIdx = 0;
                    for (const json& pj : r.at("parts")) {
                        if (!pj.is_object()) {
                            c.err("parts[]: must be objects");
                            continue;
                        }
                        world::RigPart part;
                        const std::string kind = pj.value("kind", "panel");
                        bool kindOk = false;
                        for (int k = 0; k < world::kRigKindCount; ++k)
                            if (kind == world::rigKindName(
                                             static_cast<world::RigKind>(k)))
                                kindOk = true;
                        if (!kindOk) {
                            c.err("part.kind: unknown kind '" + kind + "'");
                            continue;
                        }
                        for (int k = 0; k < world::kRigKindCount; ++k)
                            if (kind == world::rigKindName(
                                             static_cast<world::RigKind>(k)))
                                part.kind = static_cast<world::RigKind>(k);
                        part.name = pj.value("name", kind);
                        part.x = pj.value("x", 0.0);
                        part.y = pj.value("y", 0.0);
                        part.w = pj.value("w", 0.0);
                        part.h = pj.value("h", 0.0);
                        if (!std::isfinite(part.x) || !std::isfinite(part.y) ||
                            !std::isfinite(part.w) || !std::isfinite(part.h) ||
                            part.w < 0.0 || part.h < 0.0) {
                            c.err("part geometry: must be finite, w/h >= 0");
                            continue;
                        }
                        if (part.kind == world::RigKind::Mirror) {
                            if (mirrorIdx >= 2) {
                                c.err("parts: at most 2 mirrors");
                                continue;
                            }
                            ++mirrorIdx;
                        }
                        const std::string att = pj.value("attach", "bolted");
                        bool attOk = false;
                        for (const char* a : kAttach)
                            if (att == a) attOk = true;
                        if (!attOk) {
                            c.err("part.attach: unknown attachment '" + att +
                                  "'");
                            continue;
                        }
                        part.attach = att;
                        const std::string mat = pj.value("material", "painted");
                        bool matOk = false;
                        for (const char* m : kMaterial)
                            if (mat == m) matOk = true;
                        if (!matOk) {
                            c.err("part.material: unknown material '" + mat +
                                  "'");
                            continue;
                        }
                        part.material = mat;
                        rig.parts.push_back(part);
                    }
                }
                def.rig = rig;
            }

            // Optional body.liveries (Phase 7.8b): purchasable skins.
            if (b.contains("liveries") && b.at("liveries").is_array()) {
                c.path = "body.liveries.";
                for (const json& lj : b.at("liveries")) {
                    if (!lj.is_object()) {
                        c.err("liveries[]: must be objects");
                        continue;
                    }
                    Livery livery;
                    if (!lj.contains("name") || !lj.at("name").is_string() ||
                        lj.at("name").get<std::string>().empty() ||
                        lj.at("name").get<std::string>().size() > 24) {
                        c.err("livery.name: required, 1..24 chars");
                        continue;
                    }
                    livery.name = lj.at("name").get<std::string>();
                    bool rgbOk = lj.contains("rgb") &&
                                 lj.at("rgb").is_array() &&
                                 lj.at("rgb").size() == 3;
                    if (rgbOk) {
                        for (int i = 0; i < 3; ++i) {
                            const json& e = lj.at("rgb")[i];
                            if (!e.is_number_integer() || e.get<int>() < 0 ||
                                e.get<int>() > 255) {
                                rgbOk = false;
                                break;
                            }
                            livery.rgb[i] = e.get<int>();
                        }
                    }
                    if (!rgbOk) {
                        c.err("livery.rgb: must be 3 integers 0..255");
                        continue;
                    }
                    if (lj.contains("accent") && lj.at("accent").is_array() &&
                        lj.at("accent").size() == 3) {
                        bool accOk = true;
                        for (int i = 0; i < 3; ++i) {
                            const json& e = lj.at("accent")[i];
                            if (!e.is_number_integer() || e.get<int>() < 0 ||
                                e.get<int>() > 255) {
                                accOk = false;
                                break;
                            }
                            livery.accent[i] = e.get<int>();
                        }
                        if (!accOk) {
                            c.err("livery.accent: 3 integers 0..255");
                            continue;
                        }
                    }
                    if (lj.contains("pattern")) {
                        if (!lj.at("pattern").is_string()) {
                            c.err("livery.pattern: must be a string");
                            continue;
                        }
                        const std::string pat =
                            lj.at("pattern").get<std::string>();
                        if (!inSet(pat, kValidLiveryPatterns)) {
                            c.err("livery.pattern: unknown pattern '" + pat +
                                  "'");
                            continue;
                        }
                        livery.pattern = pat;
                    }
                    if (lj.contains("cabinFlavour")) {
                        if (!lj.at("cabinFlavour").is_string()) {
                            c.err("livery.cabinFlavour: must be a string");
                            continue;
                        }
                        const std::string cf =
                            lj.at("cabinFlavour").get<std::string>();
                        if (!cf.empty() && !inSet(cf, kValidCabinFlavours)) {
                            c.err("livery.cabinFlavour: unknown flavour '" +
                                  cf + "'");
                            continue;
                        }
                        livery.cabinFlavour = cf;
                    }
                    if (lj.contains("plate")) {
                        const std::string pl = lj.value("plate", "");
                        if (pl.size() > 12) {
                            c.err("livery.plate: at most 12 chars");
                            continue;
                        }
                        livery.plate = pl;
                    }
                    if (lj.contains("company")) {
                        const std::string co = lj.value("company", "");
                        if (co.size() > 28) {
                            c.err("livery.company: at most 28 chars");
                            continue;
                        }
                        livery.company = co;
                    }
                    if (lj.contains("price")) {
                        const double pr = lj.value("price", 0.0);
                        if (pr < 0.0 || pr > 100000.0) {
                            c.err("livery.price: must be 0..100000");
                            continue;
                        }
                        livery.price = pr;
                    }
                    def.liveries.push_back(livery);
                }
            }
        }

        // Default skin synthesized from the base paint (every vehicle has at
        // least one livery).
        if (def.liveries.empty()) {
            Livery def0;
            def0.name = def.style.paintName;
            for (int i = 0; i < 3; ++i) def0.rgb[i] = def.style.paintRgb[i];
            def.liveries.push_back(def0);
        }

        c.path = "";

        // Cross-field sanity after individual fields passed.
        if (c.ok()) {
            if (p.drivetrain.idleRpm >= p.drivetrain.maxRpm)
                c.err("drivetrain: idleRpm must be below maxRpm");
            if (p.drivetrain.shiftUpRpm >= p.drivetrain.maxRpm)
                c.err("drivetrain: shiftUpRpm must be below maxRpm");
            if (p.drivetrain.shiftDownRpm >= p.drivetrain.shiftUpRpm)
                c.err("drivetrain: shiftDownRpm must be below shiftUpRpm");
            for (int i = 0; i < 2; ++i) {
                if (p.thermal[i].blowoutPressureKPa <= p.thermal[i].basePressureKPa * 1.05)
                    c.err("thermal: blowoutPressureKPa must exceed basePressureKPa by >5%");
                if (p.thermal[i].blowoutTempC <= p.thermal[i].optimalC)
                    c.err("thermal: blowoutTempC must exceed optimalC");
            }
        }
        c.path = "";

        if (!c.ok()) {
            std::string joined;
            for (std::size_t i = 0; i < c.errors.size(); ++i) {
                if (i) joined += "; ";
                joined += c.errors[i];
            }
            error = path.filename().string() + ": " + joined;
            return false;
        }

        def.params = p;
        out = std::move(def);
        return true;
    } catch (const std::exception& e) {
        error = path.filename().string() + ": parse error (" + std::string(e.what()) + ")";
        return false;
    }
}

std::vector<std::filesystem::path> findVehicleDefs(const std::filesystem::path& dir) {
    std::vector<std::filesystem::path> out;
    std::error_code ec;
    if (!std::filesystem::is_directory(dir, ec)) return out;
    for (const auto& entry : std::filesystem::directory_iterator(dir, ec)) {
        // Manufacturing launch metadata shares this directory, but is not a
        // VehicleDef. Keep every other JSON candidate, including malformed defs,
        // so validation still fails visibly instead of silently hiding bad data.
        if (entry.is_regular_file() && entry.path().extension() == ".json" &&
            entry.path().filename() != "launches.json")
            out.push_back(entry.path());
    }
    std::sort(out.begin(), out.end());
    return out;
}

std::string summarizeVehicleDef(const VehicleDef& def) {
    const sim::DrivetrainParams& d = def.params.drivetrain;
    double peakNm = 0.0;
    double peakPowerW = 0.0;
    for (const auto& [rpm, nm] : d.torqueCurve) {
        peakNm = std::max(peakNm, nm);
        peakPowerW = std::max(peakPowerW, nm * rpm * core::kTwoPi / 60.0);
    }
    char buf[256];
    std::snprintf(buf, sizeof(buf),
                  "%s | %s (%s, %s) | %.0f kg | %d-speed | peak %.0f Nm / %.0f kW | brakes F/R %.0f/%.0f Nm",
                  def.name.c_str(), def.vehicleClass.c_str(),
                  def.rig.casing.c_str(), def.rig.axleLayout.c_str(),
                  def.params.mass,
                  static_cast<int>(d.gearRatios.size()), peakNm,
                  peakPowerW * d.efficiency / 1000.0, def.params.brakeTorqueFront,
                  def.params.brakeTorqueRear);
    return buf;
}

} // namespace aura::rt
