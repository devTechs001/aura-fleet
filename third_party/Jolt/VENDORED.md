# Jolt Physics (vendored subset)

- **Version:** 5.7.0 (tag `v5.7.0`)
- **Source:** https://github.com/jrouwe/JoltPhysics
- **License:** MIT (`LICENSE`)
- **Vendored here:** `Jolt/` (engine source), `LICENSE`, `README.md`, plus this
  directory's `CMakeLists.txt`, which drives the upstream `Jolt/Jolt.cmake`
  with a minimal static configuration (no renderer/profiler/object stream,
  FMADD off for determinism).

Phase 2 uses Jolt as the **world/geometry authority**: static terrain bodies +
deterministic raycast queries (wheel ground contact). Dynamic chassis bodies
arrive in Phase 3 (see `docs/ARCHITECTURE.md`). ADR-4 in
`docs/research/technology_choices.md` records why Jolt was adopted.

Do not edit files under `Jolt/`; upgrade by replacing the directory with a
newer tagged release and re-checking `CMakeLists.txt` options.
