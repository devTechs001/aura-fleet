#include "aura/world/terrain.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <sstream>
#include <map>
#include "aura/world/road_network.hpp"
#include "aura/world/environment.hpp"

#include <nlohmann/json.hpp>

namespace aura::world {

using json = nlohmann::json;

namespace {

constexpr double kPi = 3.14159265358979323846;

// Deterministic integer hash -> [0, 1). No RNG: same seed + coords always
// produce the same value.
double hash01(int x, int y, double seed) {
    uint64_t h = static_cast<uint64_t>(std::llround(seed * 1024.0)) *
                 0x9E3779B97F4A7C15ull;
    h ^= static_cast<uint64_t>(x + 0x165667B19E3779F9ull);
    h ^= static_cast<uint64_t>(y + 0x9E3779B97F4A7C15ull) * 0xC2B2AE3D27D4EB4Full;
    h ^= h >> 33;
    h *= 0xff51afd7ed558ccdull;
    h ^= h >> 33;
    return static_cast<double>(h % 1000003ull) / 1000003.0;
}

double smoothstep(double t) {
    t = std::clamp(t, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

// Smooth 2-D value noise in [0, 1].
double valueNoise(double x, double y, double seed) {
    const int x0 = static_cast<int>(std::floor(x));
    const int y0 = static_cast<int>(std::floor(y));
    const double fx = smoothstep(x - x0);
    const double fy = smoothstep(y - y0);
    const double v00 = hash01(x0, y0, seed);
    const double v10 = hash01(x0 + 1, y0, seed);
    const double v01 = hash01(x0, y0 + 1, seed);
    const double v11 = hash01(x0 + 1, y0 + 1, seed);
    const double top = v00 + (v10 - v00) * fx;
    const double bot = v01 + (v11 - v01) * fx;
    return top + (bot - top) * fy;
}

// Fractal Brownian motion, normalized to [0, 1].
double fbm(double x, double y, const TerrainConfig& cfg) {
    double sum = 0.0, amps = 0.0;
    double amp = 1.0, freq = cfg.baseFreq;
    for (int o = 0; o < std::max(1, cfg.octaves); ++o) {
        sum += amp * valueNoise(x * freq, y * freq, cfg.seed);
        amps += amp;
        amp *= std::max(0.05, cfg.persistence);
        freq *= std::max(1.05, cfg.lacunarity);
    }
    return amps > 0.0 ? sum / amps : 0.5;
}

// Ridge field: peaks where the noise sits near 0.5, squared for sharpness.
double ridgeNoise(double x, double y, const TerrainConfig& cfg) {
    const double v = valueNoise(x * cfg.baseFreq * 2.0, y * cfg.baseFreq * 2.0,
                                cfg.seed + 31.7);
    const double r = 1.0 - std::fabs(2.0 * v - 1.0);
    return r * r;
}

} // namespace

double TerrainField::heightAt(double x, double y) const {
    if (!valid()) return 0.0;
    const double fx = (x - x0) / cell;
    const double fy = (y - y0) / cell;
    if (fx < 0.0 || fy < 0.0 ||
        fx > static_cast<double>(cols - 1) ||
        fy > static_cast<double>(rows - 1)) {
        return 0.0;
    }
    const int c0 = static_cast<int>(fx);
    const int r0 = static_cast<int>(fy);
    const int c1 = std::min(cols - 1, c0 + 1);
    const int r1 = std::min(rows - 1, r0 + 1);
    const double tx = fx - c0;
    const double ty = fy - r0;
    const double h00 = h[static_cast<std::size_t>(r0) * cols + c0];
    const double h10 = h[static_cast<std::size_t>(r0) * cols + c1];
    const double h01 = h[static_cast<std::size_t>(r1) * cols + c0];
    const double h11 = h[static_cast<std::size_t>(r1) * cols + c1];
    const double top = h00 + (h10 - h00) * tx;
    const double bot = h01 + (h11 - h01) * tx;
    return top + (bot - top) * ty;
}

// Match the shell's a-b-c / b-d-c triangles exactly (not bilinear interpolation).
double TerrainField::contactHeightAt(double x, double y) const {
    if (!valid()) return 0.0;
    const double u=(x-x0)/cell, v=(y-y0)/cell;
    if (u<0 || v<0 || u>cols-1 || v>rows-1) return 0.0;
    const int c=std::min(cols-2,static_cast<int>(u));
    const int r=std::min(rows-2,static_cast<int>(v));
    const double a=u-c,b=v-r;
    const auto i=static_cast<std::size_t>(r)*cols+c;
    return a+b<=1 ? h[i]+a*(h[i+1]-h[i])+b*(h[i+cols]-h[i]) :
        h[i+cols+1]+(1-a)*(h[i+cols]-h[i+cols+1])+(1-b)*(h[i+1]-h[i+cols+1]);
}

void gradeTerrain(const RoadNetwork& net, const EnvironmentWorld& env, TerrainField& t) {
    if (!t.valid()) return;
    struct Segment {double ax,ay,bx,by,half; bool river;};
    std::map<std::pair<int,int>,std::vector<Segment>> bins;
    auto add=[&](double ax,double ay,double bx,double by,double half,bool river=false){
        const double radius=half+170;
        Segment s{ax,ay,bx,by,half,river};
        for(int x=static_cast<int>(std::floor((std::min(ax,bx)-radius)/64));x<=std::floor((std::max(ax,bx)+radius)/64);++x)
            for(int y=static_cast<int>(std::floor((std::min(ay,by)-radius)/64));y<=std::floor((std::max(ay,by)+radius)/64);++y)
                bins[{x,y}].push_back(s);
    };
    for(const auto& l:net.lanes) {
        for(std::size_t i=1;i<l.px.size();++i) add(l.px[i-1],l.py[i-1],l.px[i],l.py[i],l.width/2);
        if(l.closed) add(l.px.back(),l.py.back(),l.px.front(),l.py.front(),l.width/2);
    }
    for(const auto& r:env.rivers) for(std::size_t i=1;i<r.px.size();++i)
        add(r.px[i-1],r.py[i-1],r.px[i],r.py[i],r.width/2,true);
    for(const auto& b:env.buildings) add(b.x-b.w/2,b.y,b.x+b.w/2,b.y,b.h/2+2);
    for(const auto& g:env.gasStations) add(g.x-g.w/2,g.y,g.x+g.w/2,g.y,g.d/2+4);
    const auto raw=t;
    const double width=(raw.cols-1)*raw.cell,height=(raw.rows-1)*raw.cell;
    t.cell=std::max(std::min(raw.cell,8.0),std::max(width,height)/480);
    t.cols=static_cast<int>(std::ceil(width/t.cell))+1;
    t.rows=static_cast<int>(std::ceil(height/t.cell))+1;
    t.h.resize(static_cast<std::size_t>(t.cols)*t.rows);
    auto smooth=[](double v){v=std::clamp(v,0.0,1.0);return v*v*(3-2*v);};
    for(int row=0;row<t.rows;++row) for(int col=0;col<t.cols;++col) {
        const double x=t.x0+col*t.cell,y=t.y0+row*t.cell;
        const double edge=std::min({x-t.x0,y-t.y0,t.x0+width-x,t.y0+height-y});
        const double blend=smooth(edge/80);
        const double base=raw.heightAt(std::min(x,t.x0+width),std::min(y,t.y0+height))*blend-0.08*(1-blend);
        double land=0,water=0,bed=0;
        const auto it=bins.find({static_cast<int>(std::floor(x/64)),static_cast<int>(std::floor(y/64))});
        if(it!=bins.end()) for(const auto& s:it->second) {
            const double dx=s.bx-s.ax,dy=s.by-s.ay,l2=dx*dx+dy*dy;
            const double u=l2?std::clamp(((x-s.ax)*dx+(y-s.ay)*dy)/l2,0.0,1.0):0;
            const double d=std::hypot(x-s.ax-u*dx,y-s.ay-u*dy);
            if(s.river){bed=std::max(bed,1-smooth((d-s.half-t.cell)/12));water=std::max(water,1-smooth((d-s.half-t.cell-12)/18));}
            else land=std::max(land,1-smooth((d-s.half-t.cell-18)/130));
        }
        double z=base+(-0.08-base)*land;
        z+=(std::max(z,-0.20)-z)*water;
        z+=(-1.5-z)*bed;
        t.h[static_cast<std::size_t>(row)*t.cols+col]=static_cast<float>(z);
    }
}

double TerrainField::slopeAt(double x, double y) const {
    if (!valid()) return 0.0;
    const double eps = std::max(1.0, 0.25 * cell);
    const double h0 = heightAt(x, y);
    if (h0 == 0.0 && !(x >= x0 && x <= x0 + cell * (cols - 1) &&
                       y >= y0 && y <= y0 + cell * (rows - 1))) {
        return 0.0;
    }
    const double hx = heightAt(x + eps, y);
    const double hx2 = heightAt(x - eps, y);
    const double hy = heightAt(x, y + eps);
    const double hy2 = heightAt(x, y - eps);
    if (hx == 0.0 && hx2 == 0.0 && hy == 0.0 && hy2 == 0.0) return 0.0;
    const double dx = (hx - hx2) / (2.0 * eps);
    const double dy = (hy - hy2) / (2.0 * eps);
    return std::atan(std::sqrt(dx * dx + dy * dy));
}

double TerrainField::slopeAlongPolyline(const std::vector<double>& px,
                                        const std::vector<double>& py) const {
    if (!valid()) return 0.0;
    const std::size_t n = std::min(px.size(), py.size());
    if (n < 2) return 0.0;
    double best = 0.0;
    for (std::size_t i = 0; i + 1 < n; ++i) {
        const double dx = px[i + 1] - px[i];
        const double dy = py[i + 1] - py[i];
        const double len = std::hypot(dx, dy);
        if (len < 1e-6) continue;
        const double h0 = heightAt(px[i], py[i]);
        const double h1 = heightAt(px[i + 1], py[i + 1]);
        // Guard against out-of-field samples (0) corrupting the grade.
        if (h0 == 0.0 && h1 == 0.0) continue;
        const double grade = std::fabs(h1 - h0) / len;
        best = std::max(best, grade);
    }
    return best;
}

void generateTerrain(const TerrainConfig& cfg, TerrainField& out) {
    out.cols = std::max(2, cfg.cols);
    out.rows = std::max(2, cfg.rows);
    out.cell = std::max(4.0, cfg.cell);
    out.x0 = cfg.x0;
    out.y0 = cfg.y0;
    out.h.assign(static_cast<std::size_t>(out.cols) * out.rows, 0.0f);

    // Field extent for the radial "mountain ring" shaping: higher relief at
    // the edges, gentler hills toward the playable middle.
    const double rMax = std::hypot(0.5 * out.cell * (out.cols - 1),
                                   0.5 * out.cell * (out.rows - 1));

    for (int r = 0; r < out.rows; ++r) {
        for (int c = 0; c < out.cols; ++c) {
            const double wx = out.x0 + c * out.cell;
            const double wy = out.y0 + r * out.cell;
            const double base = fbm(wx, wy, cfg);
            const double ridge = ridgeNoise(wx, wy, cfg);
            double h = (1.0 - cfg.ridge) * base + cfg.ridge * ridge;
            h = std::clamp(h, 0.0, 1.0);
            // Power redistribution: sharp peaks, flatter lows.
            h = std::pow(h, std::max(1.0, cfg.peakPower));
            const double rx = wx - (out.x0 + 0.5 * out.cell * (out.cols - 1));
            const double ry = wy - (out.y0 + 0.5 * out.cell * (out.rows - 1));
            const double rel = std::clamp((std::hypot(rx, ry) - 0.35 * rMax) /
                                              std::max(1.0, 0.65 * rMax),
                                          0.0, 1.0);
            const double elev = cfg.amplitude * ((h - 0.30) + 0.35 * cfg.ridge * rel);
            out.h[static_cast<std::size_t>(r) * out.cols + c] =
                static_cast<float>(elev);
        }
    }
}

bool loadTerrain(const std::filesystem::path& path, TerrainField& out,
                 std::string& error) {
    out = TerrainField{};
    std::ifstream f(path);
    if (!f) {
        error = "cannot open " + path.string();
        return false;
    }
    json j;
    try {
        j = json::parse(f);
    } catch (const std::exception& e) {
        error = std::string("terrain JSON error: ") + e.what();
        return false;
    }
    if (!j.contains("terrain") || !j.at("terrain").is_object()) return true; // optional

    try {
        const json& t = j.at("terrain");
        if (t.value("generate", false)) {
            TerrainConfig cfg;
            cfg.seed = t.value("seed", cfg.seed);
            cfg.amplitude = t.value("amplitude", cfg.amplitude);
            cfg.baseFreq = t.value("baseFreq", cfg.baseFreq);
            cfg.octaves = t.value("octaves", cfg.octaves);
            cfg.persistence = t.value("persistence", cfg.persistence);
            cfg.lacunarity = t.value("lacunarity", cfg.lacunarity);
            cfg.ridge = t.value("ridge", cfg.ridge);
            cfg.peakPower = t.value("peakPower", cfg.peakPower);
            cfg.cols = t.value("cols", cfg.cols);
            cfg.rows = t.value("rows", cfg.rows);
            cfg.cell = t.value("cell", cfg.cell);
            cfg.x0 = t.value("x0", cfg.x0);
            cfg.y0 = t.value("y0", cfg.y0);
            // Sanity clamps so a bad knob cannot explode the grid.
            cfg.seed = std::clamp(cfg.seed, -1e6, 1e6);
            cfg.amplitude = std::clamp(cfg.amplitude, 0.0, 2000.0);
            cfg.baseFreq = std::clamp(cfg.baseFreq, 1e-5, 0.05);
            cfg.octaves = std::clamp(cfg.octaves, 1, 8);
            cfg.persistence = std::clamp(cfg.persistence, 0.05, 0.95);
            cfg.lacunarity = std::clamp(cfg.lacunarity, 1.05, 4.0);
            cfg.ridge = std::clamp(cfg.ridge, 0.0, 1.0);
            cfg.peakPower = std::clamp(cfg.peakPower, 1.0, 3.0);
            cfg.cols = std::clamp(cfg.cols, 4, 256);
            cfg.rows = std::clamp(cfg.rows, 4, 256);
            cfg.cell = std::clamp(cfg.cell, 4.0, 500.0);
            generateTerrain(cfg, out);
            return out.valid();
        }
        // Authored height grid.
        if (t.contains("heights") && t.at("heights").is_array()) {
            const json& rows = t.at("heights");
            if (rows.empty()) return true;
            out.rows = static_cast<int>(rows.size());
            out.cols = static_cast<int>(rows[0].size());
            out.cell = t.value("cell", 60.0);
            out.x0 = t.value("x0", -1500.0);
            out.y0 = t.value("y0", -1500.0);
            out.h.clear();
            out.h.reserve(static_cast<std::size_t>(out.cols) * out.rows);
            for (const auto& row : rows) {
                if (!row.is_array() || static_cast<int>(row.size()) != out.cols) {
                    error = "terrain heights: ragged row";
                    return false;
                }
                for (const auto& v : row) {
                    const double hv = v.get<double>();
                    if (!std::isfinite(hv)) {
                        error = "terrain heights: non-finite value";
                        return false;
                    }
                    out.h.push_back(static_cast<float>(hv));
                }
            }
            out.cell = std::clamp(out.cell, 4.0, 500.0);
            return out.valid();
        }
    } catch (const std::exception& e) {
        error = std::string("terrain parse error: ") + e.what();
        return false;
    }
    return true;
}

} // namespace aura::world
