#include "aura/rt/replay.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>

#include <nlohmann/json.hpp>

namespace aura::rt {

namespace {

using json = nlohmann::json;

constexpr double kEps = 1e-9;
constexpr double kMaxScheduleTime = 1.0e5;

bool sameInput(const sim::VehicleInputs& a, const sim::VehicleInputs& b) {
    return std::fabs(a.throttle - b.throttle) < 1e-6 &&
           std::fabs(a.brake - b.brake) < 1e-6 &&
           std::fabs(a.steer - b.steer) < 1e-6 &&
           std::fabs(a.retarder - b.retarder) < 1e-6 &&
           a.enableAbs == b.enableAbs && a.enableTc == b.enableTc;
}

json inputsToJson(const sim::VehicleInputs& in) {
    json j;
    j["throttle"] = in.throttle;
    j["brake"] = in.brake;
    j["steer"] = in.steer;
    j["retarder"] = in.retarder;
    j["enableAbs"] = in.enableAbs;
    j["enableTc"] = in.enableTc;
    return j;
}

// Parses an inputs object; missing fields keep `base` values.
bool inputsFromJson(const json& j, const sim::VehicleInputs& base,
                    sim::VehicleInputs& out, std::string& error) {
    out = base;
    auto num = [&](const char* key, double& dst, double lo, double hi) {
        if (!j.contains(key)) return true;
        const json& v = j.at(key);
        if (!v.is_number()) {
            error = std::string(key) + ": must be a number";
            return false;
        }
        const double x = v.get<double>();
        if (!(x >= lo && x <= hi)) {
            char buf[128];
            std::snprintf(buf, sizeof(buf), "%s: %.3g outside [%g, %g]", key, x, lo, hi);
            error = buf;
            return false;
        }
        dst = x;
        return true;
    };
    if (!num("throttle", out.throttle, 0.0, 1.0)) return false;
    if (!num("brake", out.brake, 0.0, 1.0)) return false;
    if (!num("steer", out.steer, -1.2, 1.2)) return false;
    if (!num("retarder", out.retarder, 0.0, 1.0)) return false;
    auto flag = [&](const char* key, bool& dst) {
        if (!j.contains(key)) return true;
        const json& v = j.at(key);
        if (!v.is_boolean()) {
            error = std::string(key) + ": must be a boolean";
            return false;
        }
        dst = v.get<bool>();
        return true;
    };
    if (!flag("enableAbs", out.enableAbs)) return false;
    if (!flag("enableTc", out.enableTc)) return false;
    return true;
}

bool readTextFile(const std::filesystem::path& path, std::string& out, std::string& error) {
    std::ifstream f(path);
    if (!f) {
        error = "cannot open " + path.string();
        return false;
    }
    std::stringstream ss;
    ss << f.rdbuf();
    out = ss.str();
    return true;
}

} // namespace

sim::VehicleInputs ReplaySchedule::sample(double t) const {
    if (segments.empty()) return defaults;
    if (t < segments.front().t0 - kEps) return defaults;
    for (auto it = segments.rbegin(); it != segments.rend(); ++it) {
        if (t >= it->t0 - kEps) return it->in;
    }
    return defaults;
}

double ReplaySchedule::endTime() const {
    return segments.empty() ? 0.0 : segments.back().t1;
}

bool ReplaySchedule::sortAndValidate(std::string* error) {
    std::sort(segments.begin(), segments.end(),
              [](const InputSegment& a, const InputSegment& b) { return a.t0 < b.t0; });
    for (std::size_t i = 0; i < segments.size(); ++i) {
        const InputSegment& s = segments[i];
        if (s.t0 < -kEps || s.t1 < s.t0 - kEps || s.t0 > kMaxScheduleTime) {
            if (error) *error = "segment " + std::to_string(i) + ": invalid time range";
            return false;
        }
        if (i > 0 && s.t0 < segments[i - 1].t1 - kEps) {
            if (error)
                *error = "segment " + std::to_string(i) + ": overlaps segment " +
                         std::to_string(i - 1);
            return false;
        }
    }
    return true;
}

bool parseScheduleJsonText(const std::string& text, ReplaySchedule& out,
                           std::string& error, double fillToEnd) {
    json j;
    try {
        j = json::parse(text);
    } catch (const std::exception& e) {
        error = std::string("invalid JSON: ") + e.what();
        return false;
    }
    if (!j.is_object()) {
        error = "schedule root must be an object";
        return false;
    }

    try {
        out.vehicleName = j.value("vehicle", "");
        if (j.contains("defaults") &&
            !inputsFromJson(j.at("defaults"), sim::VehicleInputs{}, out.defaults, error)) {
            return false;
        }
        out.segments.clear();
        if (!j.contains("segments") || !j.at("segments").is_array()) {
            error = "segments: missing required array";
            return false;
        }
        double cursor = 0.0;
        for (const json& el : j.at("segments")) {
            if (!el.is_object()) {
                error = "segments: entries must be objects";
                return false;
            }
            InputSegment s;
            if (el.contains("t0")) {
                if (!el.at("t0").is_number()) {
                    error = "t0: must be a number";
                    return false;
                }
                s.t0 = el.at("t0").get<double>();
            } else {
                s.t0 = cursor;
            }
            if (el.contains("t1")) {
                if (!el.at("t1").is_number()) {
                    error = "t1: must be a number";
                    return false;
                }
                s.t1 = el.at("t1").get<double>();
            } else {
                s.t1 = -1.0; // fill later
            }
            if (!inputsFromJson(el, out.defaults, s.in, error)) return false;
            cursor = s.t1 >= 0.0 ? s.t1 : s.t0;
            out.segments.push_back(s);
        }
        // Fill omitted t1 values: next segment's start, or fillToEnd/own t0
        // for the trailing segment.
        for (std::size_t i = 0; i < out.segments.size(); ++i) {
            if (out.segments[i].t1 >= 0.0) continue;
            const double nextT0 = (i + 1 < out.segments.size()) ? out.segments[i + 1].t0
                                                                : -1.0;
            if (nextT0 >= 0.0) {
                out.segments[i].t1 = nextT0;
            } else if (fillToEnd > out.segments[i].t0) {
                out.segments[i].t1 = fillToEnd;
            } else {
                out.segments[i].t1 = out.segments[i].t0;
            }
        }
        return out.sortAndValidate(&error);
    } catch (const std::exception& e) {
        error = std::string("schedule parse error: ") + e.what();
        return false;
    }
}

bool saveSchedule(const std::filesystem::path& path, const ReplaySchedule& s,
                  std::string& error) {
    json j;
    j["vehicle"] = s.vehicleName;
    j["defaults"] = inputsToJson(s.defaults);
    json segs = json::array();
    for (const InputSegment& seg : s.segments) {
        json e = inputsToJson(seg.in);
        e["t0"] = seg.t0;
        e["t1"] = seg.t1;
        segs.push_back(e);
    }
    j["segments"] = segs;
    std::ofstream f(path);
    if (!f) {
        error = "cannot open " + path.string();
        return false;
    }
    f << j.dump(2) << "\n";
    return true;
}

bool loadSchedule(const std::filesystem::path& path, ReplaySchedule& out,
                  std::string& error) {
    std::string text;
    if (!readTextFile(path, text, error)) return false;
    return parseScheduleJsonText(text, out, error, 0.0);
}

void InputRecorder::observe(double t, const sim::VehicleInputs& in) {
    if (any_ && !segments_.empty() && sameInput(in, segments_.back().in)) {
        segments_.back().t1 = t;
        lastT_ = t;
        return;
    }
    if (any_ && !segments_.empty()) segments_.back().t1 = t; // close previous up to change
    if (segments_.size() >= 100000) { // pathological input churn guard
        segments_.back().t1 = t;
        lastT_ = t;
        return;
    }
    InputSegment s;
    s.t0 = t;
    s.t1 = t;
    s.in = in;
    segments_.push_back(s);
    lastT_ = t;
    any_ = true;
}

ReplaySchedule InputRecorder::finish() const {
    ReplaySchedule s;
    s.segments = segments_;
    s.sortAndValidate();
    return s;
}

} // namespace aura::rt
