#pragma once
// Dependency-free mini test framework (registration via static initializers,
// run from tests/main.cpp). Good enough for Phase 0; swap for Catch2/doctest
// later without touching test bodies.
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

namespace aura::test {

struct TestCase {
    std::string name;
    void (*fn)();
};

inline std::vector<TestCase>& registry() {
    static std::vector<TestCase> r;
    return r;
}

struct Registrar {
    Registrar(const char* name, void (*fn)()) { registry().push_back({name, fn}); }
};

inline int g_failures = 0;

inline void fail(const char* file, int line, const std::string& msg) {
    std::printf("    FAIL %s:%d  %s\n", file, line, msg.c_str());
    ++g_failures;
}

} // namespace aura::test

#define AURA_TEST(name)                                                       \
    static void aura_test_##name();                                           \
    static ::aura::test::Registrar aura_reg_##name{#name, &aura_test_##name}; \
    static void aura_test_##name()

#define EXPECT_TRUE(expr)                                                     \
    do {                                                                      \
        if (!(expr)) ::aura::test::fail(__FILE__, __LINE__, "expected true: " #expr); \
    } while (0)

#define EXPECT_FALSE(expr)                                                    \
    do {                                                                      \
        if ((expr)) ::aura::test::fail(__FILE__, __LINE__, "expected false: " #expr); \
    } while (0)

#define EXPECT_NEAR(a, b, tol)                                                \
    do {                                                                      \
        const double _a = (a), _b = (b), _t = (tol);                          \
        if (!(std::fabs(_a - _b) <= _t)) {                                    \
            char _buf[256];                                                   \
            std::snprintf(_buf, sizeof(_buf), "expected %.6f ~= %.6f (tol %.6g)", \
                          _a, _b, _t);                                        \
            ::aura::test::fail(__FILE__, __LINE__, _buf);                     \
        }                                                                     \
    } while (0)

#define EXPECT_LT(a, b)                                                       \
    do {                                                                      \
        if (!((a) < (b))) ::aura::test::fail(__FILE__, __LINE__, "expected " #a " < " #b); \
    } while (0)
