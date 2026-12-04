#pragma once
// AuraFleet MANUFACTURING & ASSEMBLY — the production line behind the
// engineer's garage (`/workshop`, production wing). A production order builds
// a fleet vehicle ONE component at a time (chassis, body shell, engine,
// gearbox, axles, tyres, harness, interior, dashboard, paint), verifies every
// piece against RESEARCHED manufacturer reference data
// (data/manufacturing/reference_specs.json — sources pinned in
// docs/research/vehicle_manufacturing_research.md) with the real physics
// stack (engine dyno sweep over the data-driven torque curve, Pacejka
// friction-circle tyre rig, rigid-beam weighbridge statics), then runs the
// ordered final-assembly "marriages" (axles → engine → chassis/body →
// wiring → interior → fluids & first start) and the Level-3 acceptance tests
// (Kenya weighbridge, dark room, rain chamber, squeak-and-rattle track, AI
// vision scan, road homologation on the actual VehicleSim) before the vehicle
// receives its AuraFleet certification.
//
// Determinism: no RNG anywhere — the same vehicle definition + reference data
// always produce the same log, measurements and certificate id.
#include <filesystem>
#include <string>
#include <vector>

#include "aura/sim/vehicle_params.hpp"

namespace aura::rt {

struct VehicleDef;

namespace manufacturing {

// ---------------------------------------------------------------------------
// Researched reference data (one entry per production vehicle).
// 0 = "not published by a verified source" — that specific spec comparison is
// skipped and the gate falls back to internal consistency.
// ---------------------------------------------------------------------------
struct ReferenceSpec {
    std::string id;          // vehicle definition id, e.g. "mercedes_tourismo"
    int productionOrder{0};  // 1 = first fleet build (Mercedes)
    std::string model;       // "Mercedes-Benz Tourismo M/3 (16 RHD)"
    std::string axleLayout;  // "6x2"
    // Engine (dyno gate).
    std::string engineModel;
    double displacementL{0};
    int cylinders{0};
    double peakTorqueNm{0}, peakTorqueRpm{0};
    double torquePlateauRpm{0}; // torque holds from peakTorqueRpm to here
    double peakPowerKw{0}, peakPowerRpm{0};
    // Chassis (geometry gate).
    double lengthM{0}, widthM{0}, heightM{0};
    double wheelbaseM{0};       // front axle -> drive axle
    double tagSpacingM{0};      // drive axle -> trailing axle
    double turningCircleM{0};   // published kerb-to-kerb diameter
    // Weights & axles (weighbridge gate).
    double gvwKg{0};
    double kerbMassKg{0};
    double axleLimitKg[3]{0, 0, 0}; // front / drive / trailing (0 = unknown)
    // Tyres (friction rig gate).
    std::string tyreSize;
    double tyreDiameterM{0};
    // Interior.
    int seats{0}, doors{0};
    double fuelTankL{0};
};

struct KenyaLoadLaw {
    double steerAxleKg{8000};
    double singleAxle4TyresKg{10000};
    double tandemAxleGroupKg{18000};
    double gvwMaxKg{56000};
    double axleTolerancePct{5.0};
};

struct Loading {
    double passengerMassKg{68};
    double luggagePerPassengerKg{15};
    double saloonStartM{2.0}; // behind the front axle
    double saloonEndM{11.0};
    double seatedPaxCgHeightM{1.9}; // high-deck saloon floor + seated CG
    double luggageCgHeightM{1.0};   // bay level
};

struct ReferenceData {
    std::vector<ReferenceSpec> vehicles;
    KenyaLoadLaw kenya;
    Loading loading;
};

bool loadReferenceData(const std::filesystem::path& path, ReferenceData& out,
                       std::string& error);
const ReferenceSpec* findSpec(const ReferenceData& data,
                              const std::string& vehicleId);

// ---------------------------------------------------------------------------
// Pipeline plan (shared with the /workshop UI). Strictly sequential: the
// engineer manufactures one piece at a time, then marries, then accepts.
// ---------------------------------------------------------------------------
enum class StepKind { Component, Assembly, Acceptance };

struct StepSpec {
    StepKind kind;
    const char* id;      // stable machine id
    const char* station; // garage facility
    const char* title;   // work-order line
    const char* detail;  // what is built / verified
};

const std::vector<StepSpec>& pipelinePlan();

// ---------------------------------------------------------------------------
// Verification reports (numeric evidence for the CLI, the JSON API and tests).
// ---------------------------------------------------------------------------
struct DynoReport {
    double peakTorqueNm{0}, peakTorqueRpm{0};
    double peakPowerKw{0}, peakPowerRpm{0};
    double torqueErrPct{0}, powerErrPct{0};
    double firingHzAtIdle{0}, firingHzRated{0};
    bool pass{false};
    std::string note;
};

struct TireRigReport {
    double peakMuLong{0}, peakMuLat{0};
    double tyreDiameterM{0}, diameterErrPct{0};
    double frontUtilPct{0}, driveUtilPct{0}; // laden load / rated capacity
    bool pass{false};
    std::string note;
};

struct GeometryReport {
    double wheelbaseM{0}, tagSpacingM{0};
    double turningCircleM{0}, radiusErrPct{0};
    double shellLenErrPct{0}, shellWidthErrPct{0};
    bool pass{false};
    std::string note;
};

struct AxleLoadPlan {
    double frontKg{0}, driveKg{0}, tagKg{0}, totalKg{0};
    double frontLimitKg{0}, driveLimitKg{0}, tagLimitKg{0};
    double tandemCgM{0}; // effective rear-group support position (from front axle)
    double cgHeightM{0}; // laden CG height estimate
    bool withinManufacturerLimits{false};
    bool withinKenyaLimits{false};
    int kenyaLegalPassengers{-1}; // max passengers keeping EVERY axle legal
};

struct HomologationReport {
    double topSpeedKmh{0};
    double brakeDecelMs2{0}; // average 80 -> 20 km/h, dry, full ABS
    double maxLateralG{0};
    double dashSpeedErrPct{0}; // speedo vs wheel-ground speed in cruise
    bool pass{false};
    std::string note;
};

struct AcceptanceReport {
    AxleLoadPlan weighbridge;
    bool darkRoom{false};
    bool rainChamber{false};
    bool rattleTrack{false};
    bool visionScan{false};
    HomologationReport road;
    bool pass{false};
};

// ---------------------------------------------------------------------------
// Production order — the stateful, gate-enforced pipeline for one vehicle.
// ---------------------------------------------------------------------------
struct LogEntry {
    std::string stepId;
    bool pass{false};
    std::string detail;
};

class ProductionOrder {
public:
    // vehicleId: data/vehicles/<id>.json stem; def: its validated definition.
    ProductionOrder(std::string vehicleId, const VehicleDef& def,
                    const ReferenceData& reference);

    const std::string& vehicleId() const { return vehicleId_; }
    const ReferenceSpec& spec() const { return spec_; }
    const std::vector<LogEntry>& log() const { return log_; }

    // Gate state.
    std::size_t stepCount() const { return pipelinePlan().size(); }
    bool stepDone(std::size_t index) const;
    bool stepAvailable(std::size_t index) const; // gates satisfied
    bool rejected(std::size_t index) const;      // ran and failed verification
    bool complete() const { return certified_; }

    // Run one step (build/verify, assembly marriage, acceptance test).
    // Returns false when the gate forbids it OR verification fails; the log
    // carries the reason. Re-running a rejected step is allowed (rework after
    // a data fix) and is deterministic.
    bool runStep(std::size_t index);

    // Weighbridge statics: rigid-beam axle loads for a given passenger count
    // (rigid beam + ECAS-style tandem share). Exposed for the QC reports and
    // tests; `ladenHeight` optionally receives the laden CG height estimate.
    AxleLoadPlan computeAxleLoads(int passengers, double* ladenHeight) const;

    // Verification evidence (populated once the owning step has run).
    const DynoReport& dyno() const { return dyno_; }
    const TireRigReport& tireRig() const { return tireRig_; }
    const GeometryReport& geometry() const { return geometry_; }
    const AcceptanceReport& acceptance() const { return acceptance_; }

    bool certified() const { return certified_; }
    const std::string& certificateId() const { return certificateId_; }
    std::uint64_t buildHash() const { return buildHash_; }

private:
    std::string vehicleId_;
    sim::VehicleParams params_;
    const VehicleDef* def_;
    ReferenceSpec spec_;
    KenyaLoadLaw kenya_;
    Loading loading_;

    std::vector<char> done_;
    std::vector<char> failed_;
    std::vector<LogEntry> log_;

    DynoReport dyno_;
    TireRigReport tireRig_;
    GeometryReport geometry_;
    AcceptanceReport acceptance_;
    bool certified_{false};
    std::string certificateId_;
    std::uint64_t buildHash_{0};

    // Gate helpers / step bodies.
    bool verifyChassisFrame();
    bool verifyBodyShell();
    bool verifyEngineDyno();
    bool verifyGearbox();
    bool verifyAxlesSuspension();
    bool verifyWheelsTyres();
    bool verifyWiringPneumatics();
    bool verifyInteriorSeats();
    bool verifyDashboard();
    bool verifyPaintLivery();
    bool assemble(std::size_t index);
    bool runAcceptance(std::size_t index);
    void record(std::size_t index, bool pass, const std::string& detail);
};

} // namespace manufacturing
} // namespace rt
