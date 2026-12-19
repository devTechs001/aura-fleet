#include "aura/core/test.hpp"
#include "../tools/source_city_policy.hpp"

AURA_TEST(source_baseline_retires_old_city_pages_and_start_aliases) {
    using namespace aura::source_policy;
    for (auto page : {"/nairobi", "/nairobi/", "/2d", "/south-corridor", "/skyline-study", "/architecture-studies"})
        EXPECT_TRUE(retiredPage(page));
    for (auto page : {"/drive", "/bus-station", "/nairobi-map/", "/nakuru-map/", "/nakuru", "/eldoret-map/", "/eldoret", "/kisumu-map/", "/kisumu", "/kakamega-map/", "/kakamega", "/mombasa-map/", "/workshop", "/mombasa", "/cities"})
        EXPECT_TRUE(!retiredPage(page));
    for (auto start : {"", "nairobi-city", "south-corridor", "unknown"}) EXPECT_TRUE(retiredStart(start));
    EXPECT_TRUE(!retiredStart("workshop"));
    EXPECT_TRUE(!retiredStart("intercity"));
    EXPECT_TRUE(!retiredPage("/intercity"));
    EXPECT_TRUE(!retiredGeometry("/intercity.json"));
    EXPECT_TRUE(!retiredStart("mombasa"));
    EXPECT_TRUE(!retiredStart("mombasa-map"));
    EXPECT_TRUE(!retiredStart("nakuru"));
    EXPECT_TRUE(!retiredStart("eldoret"));
    EXPECT_TRUE(!retiredStart("kisumu"));
    EXPECT_TRUE(!retiredStart("kakamega"));
    // "gle" is a deliberate active surface (GLE assembly arena), pinned so the
    // retired-game guard cannot silently absorb it.
    EXPECT_TRUE(!retiredStart("gle"));
    EXPECT_TRUE(!retiredPage("/gle"));
    EXPECT_TRUE(!retiredPage("/gle-manufacturing"));
}
AURA_TEST(source_baseline_blocks_geometry_not_shared_vehicle_or_city_helpers) {
    using namespace aura::source_policy;
    for (auto asset : {"/world", "/survey-world", "/city-data/nairobi-old.json", "/thika-concepts.json", "/south-corridor.json"})
        EXPECT_TRUE(retiredGeometry(asset));
    for (auto asset : {"/state", "/catalogue", "/vehicle-parts.js", "/mombasa-links.js", "/corridor-frontage.js", "/city-data/mombasa-source.json", "/nairobi-map/index.json"})
        EXPECT_TRUE(!retiredGeometry(asset));
}
