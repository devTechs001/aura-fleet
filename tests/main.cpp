#include <cstdio>

#include "aura/core/test.hpp"

int main() {
    const auto& tests = aura::test::registry();
    std::printf("[aura tests] running %zu tests\n", tests.size());
    for (const auto& t : tests) {
        std::printf("  %-42s", t.name.c_str());
        std::fflush(stdout);
        t.fn();
        std::printf("\n");
    }
    std::printf("[aura tests] %zu tests, %d failures\n", tests.size(),
                aura::test::g_failures);
    return aura::test::g_failures == 0 ? 0 : 1;
}
