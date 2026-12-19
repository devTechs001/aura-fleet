cmake_minimum_required(VERSION 3.20)
project(AuraFleet3D
    VERSION 0.3.0
    DESCRIPTION "AuraFleet 3D - realistic heavy vehicle simulation (Phase 0-2 foundation)"
    LANGUAGES CXX)

# Static libs are linked into the Godot GDExtension shared object;
# everything must be position-independent.
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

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
    src/aura/sim/wear_model.cpp
    src/aura/sim/vehicle_params.cpp
    src/aura/sim/trailer_params.cpp
    src/aura/sim/vehicle_sim.cpp
    src/aura/sim/combo_vehicle.cpp
    src/aura/sim/chassis_6dof.cpp
    src/aura/sim/telemetry.cpp
)
target_link_libraries(aura_sim PUBLIC aura_core)
target_compile_options(aura_sim PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# AuraRT: runtime services (L1) - ECS-lite, events, replay, data-driven
# vehicle definitions, scene assembly. Third-party includes are SYSTEM so
# vendored headers cannot produce warnings for our code.
add_library(aura_world
    src/aura/world/road_network.cpp
    src/aura/world/traffic_ai.cpp
    src/aura/world/cockpit.cpp
    src/aura/world/career.cpp
    src/aura/world/pedestrians.cpp
    src/aura/world/job_system.cpp
    src/aura/world/vehicle_body.cpp
    src/aura/world/engine_bay.cpp
    src/aura/world/environment.cpp
    src/aura/world/source_map_streamer.cpp
    src/aura/world/daylight.cpp
    src/aura/world/terrain.cpp
    src/aura/audio/dsp_graph.cpp
)
target_include_directories(aura_world PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/src)
target_include_directories(aura_world SYSTEM PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/third_party)
target_link_libraries(aura_world PUBLIC aura_core)
target_compile_options(aura_world PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

add_library(aura_rt
    src/aura/rt/paths.cpp
    src/aura/rt/replay.cpp
    src/aura/rt/vehicle_defs.cpp
    src/aura/rt/manufacturing.cpp
    src/aura/rt/scene.cpp
    src/aura/rt/traffic_system.cpp
    engine/godot/aura_bridge.cpp
    src/aura/rt/ecs.hpp
    src/aura/rt/events.hpp
)
target_include_directories(aura_rt PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/src ${CMAKE_CURRENT_SOURCE_DIR})
target_include_directories(aura_rt SYSTEM PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/third_party)
target_compile_definitions(aura_rt PRIVATE
    AURA_BUILD_DATA_DIR="${CMAKE_SOURCE_DIR}/data")
target_link_libraries(aura_rt PUBLIC aura_sim aura_world)
target_compile_options(aura_rt PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# Jolt Physics (vendored, static, minimal config). World/geometry authority:
# terrain bodies + deterministic raycast queries. Dynamic chassis in Phase 3.
add_subdirectory(third_party/Jolt EXCLUDE_FROM_ALL)

# AuraJolt: Jolt-backed world services (terrain strips, raycast queries) on
# top of AuraSim. Jolt stays PRIVATE so its types never leak into the
# engine-agnostic layers.
add_library(aura_jolt
    src/aura/sim/jolt_backend.cpp
    src/aura/sim/grade_scenario.cpp
)
target_link_libraries(aura_jolt
    PUBLIC aura_sim
    PRIVATE Jolt::Jolt)
target_compile_definitions(aura_jolt PRIVATE
    AURA_BUILD_DATA_DIR="${CMAKE_SOURCE_DIR}/data")
target_compile_options(aura_jolt PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# Headless simulation CLI: scenario runner used by tests, CI and tuning tools.
add_executable(aura_sim_cli
    apps/aura_sim_cli/main.cpp
)
target_link_libraries(aura_sim_cli PRIVATE aura_sim aura_rt aura_jolt aura_world)
target_compile_options(aura_sim_cli PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# Web preview UI (Phase 7.9 tooling): drives the real bridge, serves JSON
# + a single-page canvas UI on 0.0.0.0 (AURA_WEB_PORT, default 8080).
add_executable(aura_web_preview
    tools/web_preview.cpp
)
target_link_libraries(aura_web_preview PRIVATE aura_sim aura_rt aura_jolt)
target_compile_options(aura_web_preview PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra>)

# Optional Native On-Metal Godot 4.6 GDExtension target (`AuraSimLoop`).
# Default OFF so headless/browser builds and CI do not require third_party/godot-cpp.
option(AURA_BUILD_GODOT_EXTENSION "Build native Godot 4.6 GDExtension" OFF)
if(AURA_BUILD_GODOT_EXTENSION)
    if(NOT EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/third_party/godot-cpp/CMakeLists.txt")
        message(FATAL_ERROR
            "third_party/godot-cpp not found. Run ./tools/install_native.sh or ./build_godot_extension.sh first.")
    endif()
    set(GODOTCPP_API_VERSION "4.6" CACHE STRING "Godot API version" FORCE)
    set(GODOTCPP_PRECISION "single" CACHE STRING "Godot float precision" FORCE)
    add_subdirectory(third_party/godot-cpp ${CMAKE_BINARY_DIR}/godot-cpp EXCLUDE_FROM_ALL)

    add_library(aura_extension SHARED
        engine/godot/aura_extension.cpp
    )
    target_link_libraries(aura_extension PRIVATE
        aura_rt aura_world aura_sim aura_core godot::cpp
    )
    set_target_properties(aura_extension PROPERTIES
        OUTPUT_NAME "aura_extension"
        LIBRARY_OUTPUT_DIRECTORY "${CMAKE_SOURCE_DIR}/build/godot"
        RUNTIME_OUTPUT_DIRECTORY "${CMAKE_SOURCE_DIR}/build/godot"
    )
    target_compile_options(aura_extension PRIVATE
        $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic -fvisibility=hidden>)
endif()

# Nairobi core world continuity & load smoke harness.
add_executable(nairobi_core_world_smoke
    tools/nairobi_core_world_smoke.cpp
)
target_link_libraries(nairobi_core_world_smoke PRIVATE aura_world aura_sim aura_core)
target_compile_options(nairobi_core_world_smoke PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

# Unit tests (dependency-free mini test framework in aura/core/test.hpp).
add_executable(aura_tests
    tests/main.cpp
    tests/core_tests.cpp
    tests/sim_tests.cpp
    tests/combo_tests.cpp
    tests/rt_tests.cpp
    tests/chassis_6dof_tests.cpp
    tests/traffic_tests.cpp
    tests/godot_bridge_tests.cpp
    tests/job_tests.cpp
    tests/body_tests.cpp
    tests/surface_tests.cpp
    tests/environment_tests.cpp
    tests/road_hump_tests.cpp
    tests/solar_position_tests.cpp
    tests/daylight_tests.cpp
    tests/audio_tests.cpp
    tests/camera_tests.cpp
    tests/rig_tests.cpp
    tests/livery_tests.cpp
    tests/building_tests.cpp
    tests/terrain_tests.cpp
    tests/source_city_policy_tests.cpp
    tests/career_tests.cpp
    tests/pedestrian_tests.cpp
    tests/phase9_tests.cpp
    tests/dsp_audio_tests.cpp
    tests/environment_master_tests.cpp
    tests/source_building_tests.cpp
    tests/regional_climate_tests.cpp
    tests/jolt_tests.cpp
    tests/manufacturing_tests.cpp
    tests/vehicle_def_bounds_tests.cpp
    tests/mercedes_automation_tests.cpp
    tests/wear_tests.cpp
    tests/contact_tests.cpp
)
target_compile_definitions(aura_tests PRIVATE
    AURA_TEST_WORLD_FIXTURES="${CMAKE_CURRENT_SOURCE_DIR}/tests/fixtures/worlds")
target_link_libraries(aura_tests PRIVATE aura_sim aura_rt aura_jolt aura_core aura_world)
target_compile_options(aura_tests PRIVATE
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Wpedantic>)

enable_testing()
add_test(NAME aura_all_tests COMMAND aura_tests)
# Native fixtures use repo-relative data/ and ignored build/ output paths.
# Match the Python tooling gate rather than running inside build/build/.
set_tests_properties(aura_all_tests PROPERTIES WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})

# GIS tooling stays offline and dependency-free; also works without Python.
find_package(Python3 COMPONENTS Interpreter QUIET)
if(Python3_Interpreter_FOUND)
    add_test(NAME aura_world_pipeline
        COMMAND ${Python3_EXECUTABLE} -m unittest discover -s tests -p test_*.py -v)
    set_tests_properties(aura_world_pipeline PROPERTIES WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
endif()
