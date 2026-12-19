#pragma once
#include <string>

// Product policy: retired authored/partial scenes may remain as historical source
// or shared regression code, but cannot reappear through a bookmarked runtime URL.
// /drive now serves only the isolated authored CBD terminal, never old city data.
namespace aura::source_policy {
inline bool retiredPage(std::string route) {
    if (route.size() > 1 && route.back() == '/') route.pop_back();
    for (const char* page : {"/nairobi", "/2d", "/index", "/index.html",
            "/south-corridor", "/south-construction", "/skyline-study",
            "/architecture-studies", "/survey"})
        if (route == page) return true;
    return false;
}
inline bool retiredStart(const std::string& start) {
    for (const char* tool : {"workshop", "scania", "man", "man-coach", "scania-coach",
            "cities", "intercity", "mombasa", "mombasa-map", "nakuru", "eldoret", "kisumu", "kakamega", "regions", "atlas", "terrain-lab", "road-lab",
            "gle"}) // "gle": GLE assembly arena (active manufacturing surface, not a retired scene)
        if (start == tool) return false;
    return true; // Missing, retired and unknown starts must never revive the old game.
}
inline bool retiredGeometry(const std::string& route) {
    if (route.rfind("/city-data/nairobi-", 0) == 0) return true;
    for (const char* asset : {"/world", "/survey-world", "/south-corridor.json",
            "/cbd-stages.json", "/south-approaches.json", "/south-construction.json",
            "/ordered-roads.json", "/thika-side.json", "/park-finish.json",
            "/landmark-guide.json", "/southern-ecosystem.json", "/southern-context.json",
            "/thika-ecosystem.json", "/mwiki-finishing.json", "/thika-mwiki.json",
            "/thika-junctions.json", "/thika-concepts.json", "/thika-enhancement.json",
            "/landscape-expansion.json", "/nairobi-roadwork.json", "/nairobi-public-realm.json"})
        if (route == asset) return true;
    return false;
}
} // namespace aura::source_policy
