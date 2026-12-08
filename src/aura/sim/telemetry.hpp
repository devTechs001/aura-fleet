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
    // Phase 8 Mercedes automations (PowerShift program + ePBC park brake)
    int shiftMode;    // 0 E, 1 C, 2 M
    double parkBrake; // effective park-brake state 0/1 (scenario-fed)
    // Passenger flow (boarding/dwell model; mirrors tools/passenger_flow.js)
    int pax;      // onboard passengers
    double dwellS; // remaining stop-dwell seconds
    // Traffic (IDM car-following; mirrors tools/traffic_ai.js)
    double leadGapM;  // bumper gap to the lead vehicle, m
    double trafficKmh; // mean traffic-stream speed, km/h
    // Weather (rain fall model; mirrors tools/rain_fx.js)
    double rainMmPerH; // rainfall rate, mm/h
    // Cruise AI (curve/roundabout lateral acceleration; mirrors tools/cruise_ai.js)
    double latG; // lateral acceleration, g
    // Engine acoustics (research ledger docs/research/engine_firing_frequency.md):
    // exact 4-stroke firing Hz (rpm/60 * cyl/2) and per-gear mesh whine Hz.
    double firingHz;
    double gearWhineHz;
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

void captureVehicleTelemetry(const VehicleState& s, VehicleTelemetryRow& row,
                             const VehicleParams* p = nullptr);

} // namespace aura::sim
