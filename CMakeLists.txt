cmake_minimum_required(VERSION 3.20)
project(AuraFleet3D
    VERSION 0.1.0
    DESCRIPTION "AuraFleet 3D - realistic heavy vehicle simulation (Phase 0 foundation)"
    LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release CACHE STRING "Build type" FORCE)
endif()

# AuraCore: engine-agnostic core layer (math, logging, memory, scheduling).
add_library(aura_core
    src/aura/core/log.cpp
)
target_include_directories(aura_core PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/src)
target_compile_options(aura_core PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# AuraSim: vehicle dynamics & world simulation (headless, deterministic).
add_library(aura_sim
    src/aura/sim/tire_model.cpp
    src/aura/sim/drivetrain.cpp
    src/aura/sim/tire_thermal.cpp
    src/aura/sim/vehicle_params.cpp
    src/aura/sim/vehicle_sim.cpp
    src/aura/sim/telemetry.cpp
)
target_link_libraries(aura_sim PUBLIC aura_core)
target_compile_options(aura_sim PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# Headless simulation CLI: scenario runner used by tests, CI and tuning tools.
add_executable(aura_sim_cli
    apps/aura_sim_cli/main.cpp
)
target_link_libraries(aura_sim_cli PRIVATE aura_sim)
target_compile_options(aura_sim_cli PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# Unit tests (dependency-free mini test framework in aura/core/test.hpp).
add_executable(aura_tests
    tests/main.cpp
    tests/core_tests.cpp
    tests/sim_tests.cpp
)
target_link_libraries(aura_tests PRIVATE aura_sim aura_core)
target_compile_options(aura_tests PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

enable_testing()
add_test(NAME aura_all_tests COMMAND aura_tests)
