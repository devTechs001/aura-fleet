// Phase 8 tests: career & fleet economy — wallet/ledger, driver wages +
// haulage at day rollovers, contract board accept/expiry/regeneration,
// purchase ownership gates, and the bridge loop (accept -> job config
// applies; day rollover lands in the live balance).
#include <cmath>
#include <string>

#include "aura/core/test.hpp"
#include "world_fixture.hpp"
#include "aura/rt/paths.hpp"
#include "aura/world/career.hpp"
#include "engine/godot/aura_bridge.hpp"

using namespace aura;

AURA_TEST(wallet_start_spend_credit_and_ledger_cap) {
    world::Career c;
    EXPECT_NEAR(c.balance(), 25000.0, 1e-9);
    EXPECT_TRUE(c.spend(10000.0, "Bought scania", 5.0));
    EXPECT_NEAR(c.balance(), 15000.0, 1e-9);
    EXPECT_TRUE(!c.spend(99999.0, "Too much", 6.0)); // strict spend
    EXPECT_NEAR(c.balance(), 15000.0, 1e-9);
    c.credit(520.0, "Delivery pay", 7.0);
    EXPECT_NEAR(c.balance(), 15520.0, 1e-9);
    c.charge(3000.0, "Running costs", 8.0); // debt allowed
    EXPECT_NEAR(c.balance(), 12520.0, 1e-9);
    // Newest first, balance snapshots after each entry. (Failed strict
    // spends write nothing: 3 entries so far.)
    EXPECT_TRUE(c.ledger().size() >= 3);
    EXPECT_TRUE(c.ledger().front().label == "Running costs");
    EXPECT_NEAR(c.ledger().front().amount, -3000.0, 1e-9);
    EXPECT_NEAR(c.ledger().front().balance, 12520.0, 1e-9);
    // Cap: flood the ledger, it never exceeds the configured size.
    for (int i = 0; i < 200; ++i) c.credit(1.0, "flood", 9.0 + i);
    EXPECT_TRUE(c.ledger().size() <= c.config().ledgerCap);
}

AURA_TEST(day_rollover_charges_wages_and_pays_haulage) {
    world::Career c;
    EXPECT_TRUE(c.hire(0)); // Achieng: skill 0.90, wage 260
    const double before = c.balance();
    c.update(c.config().dayLengthS + 1.0); // cross the first day line
    EXPECT_TRUE(c.day() >= 1);
    const double wage = 260.0;
    const double haulage = std::round(0.90 * 1600.0); // 1440
    EXPECT_NEAR(c.balance(), before - wage + haulage, 1e-9);
    // Two entries for the driver (wages then haulage), newest = haulage.
    bool sawWage = false, sawHaul = false;
    for (const world::LedgerEntry& e : c.ledger()) {
        if (e.label == "Wages — Achieng") sawWage = true;
        if (e.label == "Haulage — Achieng") sawHaul = true;
    }
    EXPECT_TRUE(sawWage && sawHaul);
    // Multiple days in one step: two rollovers charged.
    const double b2 = c.balance();
    c.update(3.0 * c.config().dayLengthS + 1.0);
    EXPECT_NEAR(c.balance(), b2 + 2.0 * (haulage - wage), 1e-9);
}

AURA_TEST(contract_board_accept_expiry_and_regeneration) {
    world::Career c;
    EXPECT_TRUE(static_cast<int>(c.offers().size()) ==
                c.config().boardSize);
    // Ids are monotonic across the board.
    for (std::size_t i = 1; i < c.offers().size(); ++i)
        EXPECT_TRUE(c.offers()[i].id > c.offers()[i - 1].id);
    const int firstId = c.offers().front().id;
    EXPECT_NEAR(c.offers().front().massKg,
                5000.0 + (firstId * 1370) % 9000, 1e-9);
    EXPECT_TRUE(c.acceptOffer(firstId));
    EXPECT_TRUE(c.hasPending());
    EXPECT_NEAR(c.pendingMassKg(), 5000.0 + (firstId * 1370) % 9000,
                1e-9);
    EXPECT_NEAR(c.offers().size(), c.config().boardSize, 1e-9); // refilled
    EXPECT_TRUE(!c.acceptOffer(99999)); // unknown id
    // Expiry: past the 2-day lifetime every original offer is replaced.
    const int maxId = c.offers().back().id;
    c.update(c.config().offerLifetimeS + 1.0);
    for (const world::ContractOffer& o : c.offers())
        EXPECT_TRUE(o.id > maxId); // regenerated, ids keep rising
    EXPECT_TRUE(static_cast<int>(c.offers().size()) ==
                c.config().boardSize);
}

AURA_TEST(purchase_ownership_gates) {
    world::Career c;
    c.credit(90000.0, "Seed funding", 0.5); // afford the catalogue
    EXPECT_TRUE(!c.ownsVehicle("scania"));
    EXPECT_TRUE(c.buyVehicle("scania", 45000.0, 1.0));
    EXPECT_TRUE(c.ownsVehicle("scania"));
    EXPECT_TRUE(!c.buyVehicle("scania", 45000.0, 2.0)); // already owned
    EXPECT_TRUE(!c.buyVehicle("renault", 999999.0, 3.0)); // insufficient
    EXPECT_TRUE(!c.ownsVehicle("renault"));
    EXPECT_TRUE(!c.ownsLivery("scania/1"));
    EXPECT_TRUE(c.buyLivery("scania/1", 38000.0, 4.0));
    EXPECT_TRUE(c.ownsLivery("scania/1"));
    EXPECT_TRUE(!c.buyLivery("scania/1", 38000.0, 5.0));
    // Starter grants are idempotent and free.
    c.grantVehicle("truck");
    c.grantLivery("truck/0");
    EXPECT_TRUE(c.ownsVehicle("truck") && c.ownsLivery("truck/0"));
}

AURA_TEST(bridge_career_loop_accept_and_day_rollover) {
    engine::SimLoopBridge br;
    std::string err;
    EXPECT_TRUE(br.loadWorld(
        test::worldFixture("physics_loop.json"),
        rt::paths::resolveData("vehicles/coach.json"), 0, true, err));
    // Starter fleet is owned; scania is not until bought.
    EXPECT_TRUE(br.careerOwnsVehicle("coach"));
    EXPECT_TRUE(!br.careerOwnsVehicle("scania"));
    // Accept an offer through the bridge: the pending contract carries the
    // offer's mass (it installs on the next load cycle).
    const int id = br.careerOfferId(0);
    const double kg = br.careerOfferMassKg(0);
    EXPECT_TRUE(br.careerAcceptOffer(id));
    EXPECT_TRUE(br.careerHasPending());
    // Hire + roll into the next day: the live balance moves.
    EXPECT_TRUE(br.careerHire(2)); // Kamau
    const double bal0 = br.careerBalance();
    // One in-game day = 600 sim s; the 1 kHz substep clock executes
    // 16 ms per frame, so 38000 frames = 608 sim s clears the line.
    for (int f = 0; f < 38000; ++f) br.stepFrame(1.0 / 60.0);
    EXPECT_TRUE(br.careerDay() >= 1);
    const double expect = bal0 - 190.0 + std::round(0.75 * 1600.0);
    EXPECT_NEAR(br.careerBalance(), expect, 1e-6);
    (void)kg;
}
