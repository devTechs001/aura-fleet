#pragma once
// Phase 8: CAREER & FLEET ECONOMY — the persistent layer on top of the
// per-job wallet (JobSystem moneyEur stays pay-minus-services; the bridge
// mirrors every delta into the career balance).
//   * wallet + capped ledger (newest first), strict spends for purchases
//     (need funds), unconditional charges for running costs (can go into
//     debt like a real haulage firm)
//   * contract board: deterministic offers (cargo/mass/value/expiry),
//     accept -> pending config the bridge installs on the next load cycle
//   * driver roster: hire, then every day rollover charges wages and
//     credits skill-scaled haulage income (fleet passive economy)
//   * ownership: vehicles + liveries bought once, selected forever
// Deterministic and headless-tested; the shell renders the panel.
#include <set>
#include <string>
#include <vector>

namespace aura::world {

struct LedgerEntry {
    double t{0.0};        // sim time of the entry
    std::string label;    // "Delivery pay", "Wages — Achieng", ...
    double amount{0.0};   // + credit / − charge
    double balance{0.0};  // balance after the entry
};

struct Driver {
    std::string name;
    double skill{0.5};          // 0..1, scales haulage income
    double wageEurPerDay{150.0};
    bool hired{false};
};

struct ContractOffer {
    int id{0};
    std::string cargo;
    double massKg{0.0};
    double valueEur{0.0};
    double expiresT{0.0};       // sim time; expired offers are replaced
};

struct CareerConfig {
    double startBalanceEur{25000.0};
    double dayLengthS{600.0};       // matches the daylight cycle
    double passiveEurPerDayMax{1600.0}; // income = skill * this
    std::size_t ledgerCap{64};
    int boardSize{5};
    double offerLifetimeS{1200.0};  // 2 in-game days
    double completeResetS{5.0};     // job Complete -> NeedsLoad window
};

class Career {
public:
    explicit Career(CareerConfig cfg = {});

    // Called every frame with the sim clock: handles day rollovers
    // (wages + haulage income) and contract-board expiry/regeneration.
    void update(double simT);

    // Accept a board offer by id: stores the pending contract (mass/value)
    // for the next load cycle, removes the offer, tops the board back up.
    bool acceptOffer(int offerId);
    bool hasPending() const { return pendingValid_; }
    double pendingMassKg() const { return pendingMassKg_; }
    double pendingValueEur() const { return pendingValueEur_; }
    void clearPending() { pendingValid_ = false; }

    // Money: credit is unconditional (income), charge is unconditional
    // (running costs may push the balance negative — debt), spend is the
    // strict purchase form (fails without funds).
    void credit(double eur, const std::string& label, double simT);
    void charge(double eur, const std::string& label, double simT);
    bool spend(double eur, const std::string& label, double simT);

    // Drivers: hire from the fixed roster.
    bool hire(int rosterIndex);
    const std::vector<Driver>& roster() const { return roster_; }

    // Starter assets (idempotent; the bridge seeds its default fleet).
    void grantVehicle(const std::string& name) { ownedVehicles_.insert(name); }
    void grantLivery(const std::string& key) { ownedLiveries_.insert(key); }

    // Ownership (fleet building).
    bool buyVehicle(const std::string& name, double priceEur, double simT);
    bool buyLivery(const std::string& key, double priceEur, double simT);
    bool ownsVehicle(const std::string& name) const {
        return ownedVehicles_.count(name) > 0;
    }
    bool ownsLivery(const std::string& key) const {
        return ownedLiveries_.count(key) > 0;
    }

    // Inspections.
    double balance() const { return balance_; }
    int day() const { return day_; }
    const std::vector<LedgerEntry>& ledger() const { return ledger_; }
    const std::vector<ContractOffer>& offers() const { return offers_; }
    const CareerConfig& config() const { return cfg_; }

private:
    void regenerateOffers_(double simT);
    void pushLedger_(double simT, const std::string& label, double amount);

    CareerConfig cfg_;
    double balance_{0.0};
    int day_{0};
    double lastRolloverT_{0.0};
    std::vector<Driver> roster_;
    std::vector<ContractOffer> offers_;
    int nextOfferId_{1};
    bool pendingValid_{false};
    double pendingMassKg_{0.0};
    double pendingValueEur_{0.0};
    std::set<std::string> ownedVehicles_;
    std::set<std::string> ownedLiveries_;
    std::vector<LedgerEntry> ledger_; // newest first
};

} // namespace aura::world
