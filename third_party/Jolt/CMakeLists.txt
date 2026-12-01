# Vendored Jolt Physics v5.7.0 (https://github.com/jrouwe/JoltPhysics, MIT).
# Minimal static build wired for AuraFleet:
#   * no renderer / profiler / object-stream / compute backends
#   * FMADD off -> -ffp-contract=off, matching the AuraCore determinism policy
#   * no RTTI / no exceptions (Jolt defaults), no custom allocator override
# Only Jolt/, LICENSE and README.md are vendored; this file replaces the
# upstream Build/CMakeLists.txt and drives Jolt/Jolt.cmake directly.
set(PHYSICS_REPO_ROOT ${CMAKE_CURRENT_SOURCE_DIR})

set(USE_ASSERTS OFF)
set(DOUBLE_PRECISION OFF)
set(GENERATE_DEBUG_SYMBOLS OFF)
set(OVERRIDE_CXX_FLAGS OFF)
set(CROSS_PLATFORM_DETERMINISTIC OFF)
set(CROSS_COMPILE_ARM OFF)
set(JPH_BUILD_SHARED_LIBS OFF)
set(INTERPROCEDURAL_OPTIMIZATION OFF)
set(FLOATING_POINT_EXCEPTIONS_ENABLED OFF)
set(CPP_EXCEPTIONS_ENABLED OFF)
set(CPP_RTTI_ENABLED OFF)
set(OBJECT_LAYER_BITS 16)
set(USE_SSE4_1 ON)
set(USE_SSE4_2 ON)
set(USE_AVX ON)
set(USE_AVX2 ON)
set(USE_AVX512 OFF)
set(USE_LZCNT ON)
set(USE_TZCNT ON)
set(USE_F16C ON)
set(USE_FMADD OFF)
set(USE_WASM_SIMD OFF)
set(ENABLE_ALL_WARNINGS OFF)
set(TRACK_BROADPHASE_STATS OFF)
set(TRACK_NARROWPHASE_STATS OFF)
set(JPH_TRACK_SIMULATION_STATS OFF)
set(DEBUG_RENDERER_IN_DEBUG_AND_RELEASE OFF)
set(DEBUG_RENDERER_IN_DISTRIBUTION OFF)
set(PROFILER_IN_DEBUG_AND_RELEASE OFF)
set(PROFILER_IN_DISTRIBUTION OFF)
set(JPH_USE_EXTERNAL_PROFILE OFF)
set(DISABLE_CUSTOM_ALLOCATOR OFF)
set(ENABLE_OBJECT_STREAM OFF)
set(ENABLE_INSTALL OFF)
set(JPH_USE_DX12 OFF)

include(${CMAKE_CURRENT_SOURCE_DIR}/Jolt/Jolt.cmake)

if(CMAKE_CXX_COMPILER_ID MATCHES "GNU|Clang")
    target_compile_options(Jolt PRIVATE -ffp-contract=off -Wno-psabi -Wno-stringop-overflow)
endif()
