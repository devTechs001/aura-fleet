#include "aura/sim/telemetry.hpp"

#include <algorithm>
#include <cstdlib>

#include "aura/core/math.hpp"
#include "aura/world/audio_model.hpp"

namespace aura::sim {

CsvTelemetryWriter::CsvTelemetryWriter(const char* path) {
    f_ = std::fopen(path, "w");
    if (f_) {
        std::fprintf(f_,
                     "t,x,y,yaw_deg,u,v,r,ax,ay,steer_deg,gear,rpm,"
                     "omegaF,omegaR,kappaF,kappaR,alphaF_deg,alphaR_deg,"
                     "FzF,FzR,FxF,FxR,FyF,FyR,"
                     "tempF_C,tempR_C,pressF_kPa,pressR_kPa,"
                     "absF,absR,tc,blownF,blownR,"
                     "brakeTempF_C,brakeTempR_C,"
                     "padWearF,padWearR,tireWearF,tireWearR,engWear,"
                     "shiftMode,parkBrake,pax,dwell_s,lead_gap_m,traffic_kmh,rain_mmph,lat_g,"
                     "firing_hz,gear_whine_hz\n");
    }
}

CsvTelemetryWriter::~CsvTelemetryWriter() {
    if (f_) std::fclose(f_);
}

void CsvTelemetryWriter::write(const VehicleTelemetryRow& row) {
    if (!f_) return;
    std::fprintf(f_,
                 "%.4f,%.4f,%.4f,%.3f,%.4f,%.4f,%.5f,%.4f,%.4f,%.2f,%d,%.1f,"
                 "%.4f,%.4f,%.5f,%.5f,%.3f,%.3f,"
                 "%.1f,%.1f,%.1f,%.1f,%.1f,%.1f,"
                 "%.2f,%.2f,%.1f,%.1f,"
                 "%.2f,%.2f,%.2f,%d,%d,"
                 "%.2f,%.2f,"
                 "%.5f,%.5f,%.5f,%.5f,%.8f,"
                 "%d,%.1f,%d,%.3f,%.3f,%.1f,%.2f,%.3f,%.2f,%.2f\n",
                 row.t, row.x, row.y, row.yawDeg, row.u, row.v, row.r, row.ax,
                 row.ay, row.steerDeg, row.gear, row.rpm, row.omegaF,
                 row.omegaR, row.kappaF, row.kappaR, row.alphaFdeg,
                 row.alphaRdeg, row.FzF, row.FzR, row.FxF, row.FxR, row.FyF,
                 row.FyR, row.tempFC, row.tempRC, row.pressFkPa,
                 row.pressRkPa, row.absF, row.absR, row.tc, row.blownF,
                 row.blownR, row.brakeTempFC, row.brakeTempRC, row.padWearF,
                 row.padWearR, row.tireWearF, row.tireWearR, row.engWear,
                 row.shiftMode, row.parkBrake, row.pax, row.dwellS, row.leadGapM,
                 row.trafficKmh, row.rainMmPerH, row.latG,
                 row.firingHz, row.gearWhineHz);
}

void captureVehicleTelemetry(const VehicleState& s, VehicleTelemetryRow& row,
                             const VehicleParams* p) {
    row.t = s.time;
    row.x = s.x;
    row.y = s.y;
    row.yawDeg = core::radToDeg(s.yaw);
    row.u = s.u;
    row.v = s.v;
    row.r = s.r;
    row.ax = s.ax;
    row.ay = s.ay;
    row.steerDeg = core::radToDeg(s.steerAngle);
    row.gear = s.drivetrain.gear;
    row.rpm = s.drivetrain.rpm;
    row.omegaF = s.omega[0];
    row.omegaR = s.omega[1];
    row.kappaF = s.lastKappa[0];
    row.kappaR = s.lastKappa[1];
    row.alphaFdeg = core::radToDeg(s.lastAlpha[0]);
    row.alphaRdeg = core::radToDeg(s.lastAlpha[1]);
    row.FzF = s.lastFz[0];
    row.FzR = s.lastFz[1];
    row.FxF = s.tireFx[0];
    row.FxR = s.tireFx[1];
    row.FyF = s.tireFy[0];
    row.FyR = s.tireFy[1];
    row.tempFC = s.thermal[0].tempC;
    row.tempRC = s.thermal[1].tempC;
    row.pressFkPa = s.thermal[0].pressureKPa;
    row.pressRkPa = s.thermal[1].pressureKPa;
    row.absF = s.abs[0].scale;
    row.absR = s.abs[1].scale;
    row.tc = s.tc.scale;
    row.blownF = s.thermal[0].blown ? 1 : 0;
    row.blownR = s.thermal[1].blown ? 1 : 0;
    row.brakeTempFC = s.wear.axles[0].brakeTempC;
    row.brakeTempRC = s.wear.axles[1].brakeTempC;
    row.padWearF = s.wear.axles[0].padWear;
    row.padWearR = s.wear.axles[1].padWear;
    row.tireWearF = s.wear.axles[0].tireWear;
    row.tireWearR = s.wear.axles[1].tireWear;
    row.engWear = s.wear.engineWear;
    row.shiftMode = s.drivetrain.shiftMode;
    row.parkBrake = 0.0; // scenario-fed: cockpit state lives outside VehicleState
    // Engine acoustics (docs/research/engine_firing_frequency.md): exact
    // 4-stroke firing rate f = rpm/60 * cyl/2 and per-gear mesh whine.
    const int cyl = std::clamp(p ? p->audio.cylinders : 6, 1, 16);
    row.firingHz = s.drivetrain.rpm / 60.0 * cyl * 0.5;
    const int gi = std::clamp(std::abs(s.drivetrain.gear), 1, 9) - 1;
    row.gearWhineHz = s.drivetrain.rpm / 60.0 * world::kMeshTeethPerGear[gi];
}

} // namespace aura::sim
