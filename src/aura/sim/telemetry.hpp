#pragma once
// Telemetry: structured per-step records + CSV writer. Feeds the Python
// tuning tools (tools/plot_run.py) and future replay inspector.
#include <cstdio>

#include "aura/sim/vehicle_sim.hpp"

namespace aura::sim {

struct VehicleTelemetryRow {
    double t, x, y, yawDeg;
    double u, v, r;
    double ax, ay;
    double steerDeg;
    int gear;
    double rpm;
    double omegaF, omegaR;
    double kappaF, kappaR;
    double alphaFdeg, alphaRdeg;
    double FzF, FzR, FxF, FxR, FyF, FyR;
    double tempFC, tempRC, pressFkPa, pressRkPa;
    double absF, absR, tc;
    int blownF, blownR;
    // Phase 8 wear & fade (per axle: front / rear)
    double brakeTempFC, brakeTempRC;
    double padWearF, padWearR, tireWearF, tireWearR, engWear;
};

class CsvTelemetryWriter {
public:
    explicit CsvTelemetryWriter(const char* path);
    ~CsvTelemetryWriter();

    CsvTelemetryWriter(const CsvTelemetryWriter&) = delete;
    CsvTelemetryWriter& operator=(const CsvTelemetryWriter&) = delete;

    bool ok() const { return f_ != nullptr; }
    void write(const VehicleTelemetryRow& row);

private:
    std::FILE* f_{nullptr};
};

void captureVehicleTelemetry(const VehicleState& s, VehicleTelemetryRow& row);

} // namespace aura::sim
