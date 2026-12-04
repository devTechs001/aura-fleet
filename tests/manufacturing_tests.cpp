// Manufacturing & assembly tests: the garage production line gates, the
// physics verification gates (dyno sweep, Pacejka friction rig, weighbridge
// statics vs the EAC Vehicle Load Control Act) and certification for the
// researched fleet (Mercedes Tourismo first, then Scania Touring, MAN
// Lion's Coach).
#include <cmath>
#include <string>

#include "aura/core/test.hpp"
#include "aura/rt/manufacturing.hpp"
#include "aura/rt/paths.hpp"
#include "aura/rt/vehicle_defs.hpp"

using namespace aura;
namespace mfg = rt::manufacturing;

namespace {

mfg::ReferenceData loadRefs(std::string* err = nullptr) {
    mfg::ReferenceData ref;
    std::string e;
    const bool ok = mfg::loadReferenceData(
        rt::paths::resolveData("manufacturing/reference_specs.json"), ref, e);
    if (err != nullptr) *err = e;
    // The suite cannot run without its researched reference data.
    if (!ok) std::printf("    reference data error: %s\n", e.c_str());
    return ref;
}

rt::VehicleDef loadDef(const std::string& id, std::string* err = nullptr) {
    rt::VehicleDef def;
    std::string e;
    rt::loadVehicleDef(rt::paths::resolveData("vehicles/" + id + ".json"),
                       def, e);
    if (err != nullptr) *err = e;
    return def;
}

// Runs the whole pipeline for one vehicle; returns the order.
mfg::ProductionOrder runFull(const std::string& id,
                             const mfg::ReferenceData& ref) {
    rt::VehicleDef def = loadDef(id);
    mfg::ProductionOrder order(id, def, ref);
    for (std::size_t i = 0; i < order.stepCount(); ++i)
        if (!order.runStep(i)) break;
    return order;
}

} // namespace

AURA_TEST(reference_data_loads_and_pins_research) {
    std::string err;
    mfg::ReferenceData ref = loadRefs(&err);
    EXPECT_TRUE(err.empty());
    EXPECT_TRUE(ref.vehicles.size() >= 3);
    const mfg::ReferenceSpec* mb = mfg::findSpec(ref, "mercedes_tourismo");
    EXPECT_TRUE(mb != nullptr);
    EXPECT_TRUE(mb->productionOrder == 1);
    EXPECT_NEAR(mb->peakTorqueNm, 2200.0, 1e-9);
    EXPECT_NEAR(mb->peakPowerKw, 335.0, 1e-9);
    EXPECT_NEAR(mb->wheelbaseM, 6.09, 1e-9);
    EXPECT_NEAR(mb->turningCircleM, 21.428, 1e-9);
    EXPECT_NEAR(mb->gvwKg, 24750.0, 1e-9);
    EXPECT_NEAR(mb->axleLimitKg[0], 7500.0, 1e-9);
    EXPECT_NEAR(mb->axleLimitKg[1], 12600.0, 1e-9);
    EXPECT_NEAR(mb->axleLimitKg[2], 5750.0, 1e-9);
    EXPECT_TRUE(mb->seats == 55);
    // EAC Vehicle Load Control Act figures.
    EXPECT_NEAR(ref.kenya.steerAxleKg, 8000.0, 1e-9);
    EXPECT_NEAR(ref.kenya.singleAxle4TyresKg, 10000.0, 1e-9);
    EXPECT_NEAR(ref.kenya.tandemAxleGroupKg, 18000.0, 1e-9);
    EXPECT_NEAR(ref.kenya.gvwMaxKg, 56000.0, 1e-9);
    EXPECT_NEAR(ref.kenya.axleTolerancePct, 5.0, 1e-9);
    // Production order 003 = MAN (C R08 3-axle), 002 = Scania Touring HD.
    EXPECT_TRUE(mfg::findSpec(ref, "scania_touring")->productionOrder == 2);
    EXPECT_TRUE(mfg::findSpec(ref, "man_lions_coach")->productionOrder == 3);
}

AURA_TEST(pipeline_plan_is_one_piece_at_a_time) {
    const std::vector<mfg::StepSpec>& plan = mfg::pipelinePlan();
    EXPECT_TRUE(plan.size() == 22);
    EXPECT_TRUE(plan[0].kind == mfg::StepKind::Component);
    EXPECT_TRUE(plan[9].kind == mfg::StepKind::Component);
    EXPECT_TRUE(plan[10].kind == mfg::StepKind::Assembly);
    EXPECT_TRUE(plan[15].kind == mfg::StepKind::Assembly);
    EXPECT_TRUE(plan[16].kind == mfg::StepKind::Acceptance);
    EXPECT_TRUE(plan[21].kind == mfg::StepKind::Acceptance);
    EXPECT_TRUE(std::string(plan[15].id) == "a_fluids");
    EXPECT_TRUE(std::string(plan[21].id) == "t_road");
}

AURA_TEST(order_gates_block_out_of_sequence_work) {
    mfg::ReferenceData ref = loadRefs();
    rt::VehicleDef def = loadDef("mercedes_tourismo");
    mfg::ProductionOrder order("mercedes_tourismo", def, ref);
    // Gates: nothing done yet, so only step 0 is available; running any later
    // step (even a valid index) must fail WITHOUT logging a pass.
    EXPECT_TRUE(order.stepAvailable(0));
    EXPECT_FALSE(order.stepAvailable(1));
    EXPECT_FALSE(order.stepAvailable(21));
    EXPECT_FALSE(order.runStep(5));
    EXPECT_TRUE(order.log().empty());
    // Step 0 verifies and unblocks step 1.
    EXPECT_TRUE(order.runStep(0));
    EXPECT_TRUE(order.stepDone(0));
    EXPECT_FALSE(order.stepAvailable(2));
    EXPECT_TRUE(order.stepAvailable(1));
    // An order without a researched spec produces nothing.
    rt::VehicleDef unknown = loadDef("coach");
    mfg::ProductionOrder unproduced("coach", unknown, ref);
    EXPECT_FALSE(unproduced.stepAvailable(0));
    EXPECT_FALSE(unproduced.runStep(0));
}

AURA_TEST(chassis_matches_researched_geometry) {
    mfg::ReferenceData ref = loadRefs();
    rt::VehicleDef def = loadDef("mercedes_tourismo");
    mfg::ProductionOrder order("mercedes_tourismo", def, ref);
    EXPECT_TRUE(order.runStep(0));
    const mfg::GeometryReport& g = order.geometry();
    EXPECT_NEAR(g.wheelbaseM, 6.09, 0.001);
    // The planar steering geometry must reproduce the published circle.
    EXPECT_NEAR(g.turningCircleM, 21.428, 21.428 * 0.05);
    EXPECT_TRUE(g.radiusErrPct <= 5.0);
}

AURA_TEST(dyno_verifies_rated_torque_power_and_firing) {
    mfg::ReferenceData ref = loadRefs();
    rt::VehicleDef def = loadDef("mercedes_tourismo");
    mfg::ProductionOrder order("mercedes_tourismo", def, ref);
    for (std::size_t i = 0; i <= 1; ++i) EXPECT_TRUE(order.runStep(i));
    EXPECT_TRUE(order.runStep(2));
    const mfg::DynoReport& d = order.dyno();
    EXPECT_NEAR(d.peakTorqueNm, 2200.0, 2200.0 * 0.03);
    EXPECT_NEAR(d.peakPowerKw, 335.0, 335.0 * 0.04);
    // 4-stroke I6 fires 3 times per revolution.
    EXPECT_NEAR(d.firingHzAtIdle, 3.0 * 580.0 / 60.0, 1e-9);
    EXPECT_NEAR(d.firingHzRated, 3.0 * 1600.0 / 60.0, 1e-9);
}

AURA_TEST(engine_with_wrong_curve_is_rejected_and_reworkable) {
    mfg::ReferenceData ref = loadRefs();
    rt::VehicleDef def = loadDef("mercedes_tourismo");
    // A mistuned engine: 20% torque shortfall across the whole curve fails
    // the dyno gate (no single knot may carry the rated peak alone).
    for (auto& knot : def.params.drivetrain.torqueCurve)
        knot.second *= 0.8;
    mfg::ProductionOrder order("mercedes_tourismo", def, ref);
    EXPECT_TRUE(order.runStep(0));
    EXPECT_TRUE(order.runStep(1));
    EXPECT_FALSE(order.runStep(2));
    EXPECT_TRUE(order.rejected(2));
    EXPECT_FALSE(order.stepDone(2));
    EXPECT_FALSE(order.log().empty());
    EXPECT_FALSE(order.log().back().pass);
    EXPECT_TRUE(order.log().back().stepId == "engine");
    // After the (deterministic) rework the same piece still fails until the
    // data is fixed - no lucky passes.
    EXPECT_FALSE(order.runStep(2));
}

AURA_TEST(tyre_rig_reports_pacejka_friction_circle) {
    mfg::ReferenceData ref = loadRefs();
    rt::VehicleDef def = loadDef("mercedes_tourismo");
    mfg::ProductionOrder order("mercedes_tourismo", def, ref);
    for (std::size_t i = 0; i < 5; ++i) EXPECT_TRUE(order.runStep(i));
    EXPECT_TRUE(order.runStep(5));
    const mfg::TireRigReport& t = order.tireRig();
    EXPECT_NEAR(t.peakMuLong, 1.0, 0.05);
    EXPECT_NEAR(t.peakMuLat, 0.85, 0.05);
    // 295/80 R 22.5 outer diameter.
    EXPECT_NEAR(t.tyreDiameterM, 1.0435, 0.001);
    EXPECT_TRUE(t.frontUtilPct <= 105.0 && t.driveUtilPct <= 105.0);
}

AURA_TEST(weighbridge_statics_and_kenya_axle_law) {
    mfg::ReferenceData ref = loadRefs();
    rt::VehicleDef def = loadDef("mercedes_tourismo");
    mfg::ProductionOrder order("mercedes_tourismo", def, ref);
    const mfg::AxleLoadPlan plan = order.computeAxleLoads(55, nullptr);
    // Statics: the three axle loads carry the whole mass.
    EXPECT_NEAR(plan.frontKg + plan.driveKg + plan.tagKg, plan.totalKg, 1.0);
    EXPECT_NEAR(plan.totalKg, 13698.0 + 55 * 83.0, 1.0);
    // Manufacturer axle limits (7.5 / 12.6 / 5.75 t).
    EXPECT_TRUE(plan.withinManufacturerLimits);
    EXPECT_TRUE(plan.frontKg <= 7500.0);
    EXPECT_TRUE(plan.driveKg <= 12600.0);
    EXPECT_TRUE(plan.tagKg <= 5750.0);
    // EAC Vehicle Load Control Act (with the 5% axle tolerance).
    EXPECT_TRUE(plan.withinKenyaLimits);
    EXPECT_TRUE(plan.frontKg <= 8000.0 * 1.05);
    EXPECT_TRUE(plan.driveKg <= 10000.0 * 1.05);
    EXPECT_TRUE(plan.driveKg + plan.tagKg <= 18000.0 * 1.05);
    EXPECT_TRUE(plan.totalKg <= 56000.0);
    // The full 55-seat saloon is Kenya-legal.
    EXPECT_TRUE(plan.kenyaLegalPassengers == -1 ||
                plan.kenyaLegalPassengers == 55);
}

AURA_TEST(assembly_and_acceptance_certify_the_coach) {
    mfg::ReferenceData ref = loadRefs();
    mfg::ProductionOrder order = runFull("mercedes_tourismo", ref);
    EXPECT_TRUE(order.certified());
    EXPECT_TRUE(order.certificateId().rfind("AFC-001-", 0) == 0);
    // Physics evidence from the real VehicleSim homologation run.
    const mfg::HomologationReport& road = order.acceptance().road;
    EXPECT_TRUE(road.topSpeedKmh >= 75.0);
    EXPECT_TRUE(road.brakeDecelMs2 >= 4.5);
    EXPECT_TRUE(road.maxLateralG > 0.05 && road.maxLateralG <= 0.45);
    EXPECT_TRUE(road.dashSpeedErrPct <= 3.0);
    EXPECT_TRUE(order.acceptance().darkRoom);
    EXPECT_TRUE(order.acceptance().rainChamber);
    EXPECT_TRUE(order.acceptance().rattleTrack);
    EXPECT_TRUE(order.acceptance().visionScan);
    EXPECT_TRUE(order.log().size() == 22);
}

AURA_TEST(production_is_deterministic) {
    mfg::ReferenceData ref = loadRefs();
    const mfg::ProductionOrder a = runFull("mercedes_tourismo", ref);
    const mfg::ProductionOrder b = runFull("mercedes_tourismo", ref);
    EXPECT_TRUE(a.buildHash() == b.buildHash());
    EXPECT_TRUE(a.certificateId() == b.certificateId());
    EXPECT_TRUE(a.log().size() == b.log().size());
    for (std::size_t i = 0; i < a.log().size(); ++i)
        EXPECT_TRUE(a.log()[i].detail == b.log()[i].detail);
}

AURA_TEST(scania_and_man_orders_certify_against_their_specs) {
    mfg::ReferenceData ref = loadRefs();
    mfg::ProductionOrder scania = runFull("scania_touring", ref);
    EXPECT_TRUE(scania.certified());
    EXPECT_TRUE(scania.certificateId().rfind("AFC-002-", 0) == 0);
    EXPECT_NEAR(scania.dyno().peakTorqueNm, 2150.0, 2150.0 * 0.03);
    EXPECT_NEAR(scania.dyno().peakPowerKw, 302.0, 302.0 * 0.04);
    EXPECT_NEAR(scania.tireRig().tyreDiameterM, 1.0755, 0.001);
    EXPECT_TRUE(scania.acceptance().road.pass);
    mfg::ProductionOrder man = runFull("man_lions_coach", ref);
    EXPECT_TRUE(man.certified());
    EXPECT_TRUE(man.certificateId().rfind("AFC-003-", 0) == 0);
    EXPECT_NEAR(man.dyno().peakPowerKw, 375.0, 375.0 * 0.04);
}
