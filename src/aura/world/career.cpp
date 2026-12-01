#include "aura/world/career.hpp"

#include <algorithm>
#include <cmath>

namespace aura::world {

namespace {
// Fixed roster (deterministic): skill drives haulage income, wage is the
// daily cost. Haulage margin is positive for every driver — the skill
// spread is about throughput, not viability.
std::vector<Driver> defaultRoster() {
    return {
        {"Achieng", 0.90, 260.0, false},
        {"Wanjiku", 0.85, 230.0, false},
        {"Kamau",   0.75, 190.0, false},
        {"Otieno",  0.60, 140.0, false},
        {"Baraka",  0.50, 110.0, false},
    };
}

const char* kCargoCatalog[] = {
    "Steel coils",  "Timber",  "Fresh produce",
    "Machinery",    "Fuel drums", "Glass panels",
};

// Deterministic offer factory: cargo cycles the catalog, mass and value
// are arithmetic in the id (no RNG — headless-replayable).
ContractOffer makeOffer(int id, double nowT, double lifetimeS) {
    ContractOffer o;
    o.id = id;
    o.cargo = kCargoCatalog[(id - 1) % 6];
    o.massKg = 5000.0 + (id * 1370) % 9000;          // 5.0–13.9 t
    o.valueEur = std::round(o.massKg * 0.062) +      // ~62 €/t
                 40.0 * (id % 3);                    // small variety
    o.expiresT = nowT + lifetimeS;
    return o;
}
} // namespace

Career::Career(CareerConfig cfg) : cfg_(cfg) {
    balance_ = cfg_.startBalanceEur;
    roster_ = defaultRoster();
    regenerateOffers_(0.0);
}

void Career::regenerateOffers_(double simT) {
    while (static_cast<int>(offers_.size()) < cfg_.boardSize)
        offers_.push_back(
            makeOffer(nextOfferId_++, simT, cfg_.offerLifetimeS));
}

void Career::pushLedger_(double simT, const std::string& label,
                         double amount) {
    LedgerEntry e;
    e.t = simT;
    e.label = label;
    e.amount = amount;
    e.balance = balance_;
    ledger_.insert(ledger_.begin(), e);
    if (ledger_.size() > cfg_.ledgerCap)
        ledger_.resize(cfg_.ledgerCap);
}

void Career::update(double simT) {
    // Day rollovers (may span several days in a long test step).
    while (simT - lastRolloverT_ >= cfg_.dayLengthS) {
        lastRolloverT_ += cfg_.dayLengthS;
        ++day_;
        for (const Driver& d : roster_) {
            if (!d.hired) continue;
            charge(d.wageEurPerDay, "Wages — " + d.name, lastRolloverT_);
            const double income =
                std::round(d.skill * cfg_.passiveEurPerDayMax);
            credit(income, "Haulage — " + d.name, lastRolloverT_);
        }
    }
    // Expired offers are replaced (ids stay monotonic).
    offers_.erase(std::remove_if(offers_.begin(), offers_.end(),
                                 [simT](const ContractOffer& o) {
                                     return simT > o.expiresT;
                                 }),
                  offers_.end());
    regenerateOffers_(simT);
}

bool Career::acceptOffer(int offerId) {
    for (std::size_t i = 0; i < offers_.size(); ++i) {
        if (offers_[i].id != offerId) continue;
        pendingMassKg_ = offers_[i].massKg;
        pendingValueEur_ = offers_[i].valueEur;
        pendingValid_ = true;
        offers_.erase(offers_.begin() + static_cast<long>(i));
        regenerateOffers_(lastRolloverT_); // keep the board full
        return true;
    }
    return false;
}

void Career::credit(double eur, const std::string& label, double simT) {
    if (eur <= 0.0) return;
    balance_ += eur;
    pushLedger_(simT, label, eur);
}

void Career::charge(double eur, const std::string& label, double simT) {
    if (eur <= 0.0) return;
    balance_ -= eur;
    pushLedger_(simT, label, -eur);
}

bool Career::spend(double eur, const std::string& label, double simT) {
    if (eur <= 0.0) return false;
    if (balance_ < eur) return false;
    balance_ -= eur;
    pushLedger_(simT, label, -eur);
    return true;
}

bool Career::hire(int rosterIndex) {
    if (rosterIndex < 0 ||
        rosterIndex >= static_cast<int>(roster_.size())) return false;
    Driver& d = roster_[static_cast<std::size_t>(rosterIndex)];
    if (d.hired) return false;
    d.hired = true;
    return true;
}

bool Career::buyVehicle(const std::string& name, double priceEur,
                        double simT) {
    if (ownsVehicle(name)) return false;
    if (!spend(priceEur, "Bought " + name, simT)) return false;
    ownedVehicles_.insert(name);
    return true;
}

bool Career::buyLivery(const std::string& key, double priceEur,
                       double simT) {
    if (ownsLivery(key)) return false;
    if (!spend(priceEur, "Livery " + key, simT)) return false;
    ownedLiveries_.insert(key);
    return true;
}

} // namespace aura::world
