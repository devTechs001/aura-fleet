# TODO — 3D roads, grades and flyovers for the Nairobi core world

**Status:** ready for the responsible agent
**Scope owner:** world/rendering
**Depends on:** `docs/NAIROBI_CORE_DRIVABLE_WORLD.md` (the 4 km core lane world)
**Governing policy:** `docs/SOURCE_BASELINE_POLICY.md` — *source geometry plus
labelled visual estimates, not a measurement-only wireframe*

**Progress:** Task 1 (ground grades) and Task 2 (deck profiles) done 2026-12-08/09
— evidence in [NAIROBI_3D_ROADS.md](NAIROBI_3D_ROADS.md). Task 3 is next.

---

## 0. Why this exists

The compiled core world (`data/generated/nairobi_core4_world.json`) is a valid,
drivable lane graph, but it is **planar**. Lane points are `[east, north]` only.
Flyovers exist in the source as `bridge=*`, `layer=*` and `tunnel=*` tags, but
there is no deck height, clearance or ramp geometry anywhere in the pipeline.
The 3D viewer already has the mesh machinery; what it lacks is height data that
is honest about its own status.

This TODO closes that gap without pretending an estimate is a survey.

### What already exists (do not rebuild it)

| Piece | Location | State |
|---|---|---|
| Shared vertical query | `src/aura/world/environment.cpp` → `roadElevationAt`, `flyoverElevationAt` | works, driven by authored `Flyover`/`BridgeSpan` |
| Flyover profile | `src/aura/world/environment.hpp` → `Flyover{lane,s0,s1,h}`; ramp = `max(72, 13·h)` | works, default `h = 6.5 m` |
| Bridge topology | `src/aura/world/road_network.hpp` → `BridgeSpan{lane,s0,s1,railOffset}` | loader parses a `bridges` array, but the compiler emits `bridges: []` today; bridge **tags** live on lanes, spans must be generated |
| Viewer 4-tuple | `tools/web_preview3d.html` → `ln.pts` is `[x,y,station,height]`; `w.flyovers[i]` = `[lane, …, s0, s1, margin]` | consumes heights correctly |
| Meshes | `tools/web_preview3d.html` → flyover slab/barrier loop and `w.bridges` loop | ribbons, slab, rails exist; **piers deliberately absent** |
| Core world stats | 164 bridge lanes / 114 ways, 7 tunnel lanes / 6 ways | source-derived |

### Source bridge inventory in the core (validation targets)

| OSM way | Name | One-direction bridge length |
|---|---|---|
| `1053752439` | Nairobi Expressway | 1,823 m |
| `1062953400` | Nairobi Expressway | 1,586 m |
| `1066453200` | Nairobi Expressway | 872 m |
| `1068827182` / `1068827184` | Nairobi Expressway | 657 / 655 m |
| `231201988` / `231932781` | Prof. Wangari Maathai Road | 530 / 322 m |
| `882777871` | Pramukh Swami Avenue | 270 m |
| `1088483230` | Langata Road | 254 m |
| `1063328881` | Capital Centre Expressway Entry | 248 m |

`layer` values: 123 lanes at `layer=1`, 35 at `layer=2`, 6 untagged.

---

## 1. Decision record (fill before coding)

The repo policy already chose **source geometry + labelled visual estimates**.
Restate it per feature; do not silently average the two options.

- [ ] Confirm the estimate policy still applies to **flyover deck heights**,
      not only to building heights and materials. Record the answer here:
      `Decision: ____________________  (date, who)`
- [ ] If the answer is *strict source-only*: stop at Task 3 and ship flat
      bridges with a visible "height unknown" state. Do **not** author heights.
- [ ] If the answer is *labelled estimates* (expected): every generated height
      must carry `status: "estimate"`, a `method` string and a `confidence`
      value in the data file **and** in the visible UI/debug overlay.

**No number may be presented as surveyed, measured or current roadworks.**
OSM has no deck heights; a DEM gives ground grades, not bridge decks.

---

## 2. Tasks

Work in order. Each task is independently reviewable and testable.

### Task 1 — Ground elevation (DEM) [size: L]

**Goal:** replace flat ground with a real terrain grade under every lane.

- [x] Choose a licensed DEM: Copernicus GLO-30 Public, tile S02/E036.
      Receipt: `data/sources/nairobi_dem.json` (SHA-256 and S3 ETag recorded).
      Tiles stay in `data/raw/`, which is gitignored.
- [x] Sample DEM at every lane station of the core world. Same spherical local
      frame as `import_osm_world.py` (`LocalFrame`, R = 6371008.8).
- [x] Use a named vertical datum. Copernicus is already orthometric on EGM2008,
      so no conversion was applied; the datum is copied into the sidecar.
- [x] Reject or flag DEM voids, tile seams and stations outside the tile.
- [x] Output `data/generated/nairobi_core4_ground.json` (`[[station_m, ground_m]]`
      per lane, indexed by lane id).

**Acceptance**
- [x] Cross-checked against an independent SRTM 30 m service and the published
      JKIA elevation (table in `NAIROBI_3D_ROADS.md`). Published CBD survey
      benchmarks were not available; the quoted "Nairobi 1,795 m" is not CBD
      ground.
- [x] Adjacent-station noise is bounded by 10 m resampling and ±40 m smoothing;
      the residual 30 m DSM noise is documented, not hidden.
- [x] No lane has a grade steeper than 12 % without a flag — 371 lanes over
      12 % and 103 over 20 % are listed per lane in the sidecar. Most are short
      service driveways at DSM edges.

### Task 2 — Flyover deck, ramp and clearance profiles [size: L]

**Goal:** one honest vertical profile per bridge way.

- [x] Populate the world's `bridges` array — 164 spans, one per bridge lane.
      `RoadNetwork::bridges` is no longer empty in the C++ loader.
- [x] Group bridge lanes by source `wayId` and direction. Each bridge lane keeps
      its own span window, so opposite OSM carriageways stay separate; where
      lanes connect end-to-end their deck heights are relaxed to be continuous.
- [x] For each deck way derive:
      - `clearanceM` — floor from the crossed way's class, else a layer default;
        recorded as `method: "clearance from crossed road class"` or
        `"layer default; no road below detected"`.
      - `deckThicknessM` — 2.0 m viaduct/motorway, 1.5 m otherwise.
      - `rampLenM` — `max(72 m, deckHeight / 5 %)`.
      - `s0`, `s1` — deck window in station units on each direction lane.
- [x] Write `data/generated/nairobi_core4_bridges.json` with per-way:
      `wayId, name, direction, layer, s0/s1 per lane, deckHeightM, clearanceM,
      rampLenM, status, method, confidence`.
- [x] Keep `BridgeSpan` unchanged for 2D routing; heights live in the sidecar
      and in `environment.flyovers`, so the lane graph stays planar.
- [x] Add `tools/build_bridge_profiles.py --apply` to merge the sidecar into a
      world copy. It processes every bridge lane by construction; a lane with no
      profile cannot be silently skipped.

**Acceptance**
- [x] Every one of the 114 bridge ways has a profile entry; no `status:
      "unknown"` fallback was needed.
- [x] Height continuity: **0 internal steps above 1 cm** across 62
      bridge-to-bridge joins (maximum 0.000 m after rounding). Deck heights at
      `s0`/`s1` join the ramp profile exactly at the deck ends.
- [x] Expressway deck heights are continuous within each connected component —
      8.5–9.0 m (26 lanes) and 7.5–9.0 m (25 lanes). The spread is a sloping
      deck between different clearance requirements, not independent steps.
      Two separate OSM carriageways remain two decks.

### Task 3 — Export the 4-tuple world [size: M]

**Goal:** make the compiled world directly renderable by `web_preview3d.html`.

- [ ] Emit `pts: [[east, north, station, height], …]` per lane, where
      `height = groundM + deckProfile(station)` from `roadElevationAt`'s
      equivalent. Keep 2D consumers working (they already read `p[0], p[1]`).
- [ ] Emit `bridges` in the viewer schema (`deck`, `railL`, `railR`, `s0`,
      `s1`, `lane`) and `flyovers` as `[lane, …, s0, s1, margin]`.
- [ ] Emit `environment.flyovers` for the C++/Godot path with the same numbers.
- [ ] One source of truth: the Python exporter and `roadElevationAt` must call
      the same profile definition. Add a fixture test that samples ≥ 20
      stations and asserts agreement within 1 cm.

**Acceptance**
- `tools/web_preview3d.html` loads the world with no console errors and shows
  Expressway decks above grade.
- `tools/nairobi_core_world_smoke.cpp` reports a non-zero bridge count equal to
  the number of deck windows (it prints `bridges=0` today).
- Existing fixtures still compile byte-identically when the new flags are off.
- `python3 -m pytest tests/test_world_pipeline.py -q` stays green.

### Task 4 — Bridge and flyover meshes [size: M]

**Goal:** complete the visible infrastructure without inventing structure.

- [ ] Deck slab + fascia: follows the sampled alignment, no straight decorative
      arch (the loop at `web_preview3d.html` ~line 1400 is the model).
- [ ] Rails/barriers: continuous, following deck height, on both sides.
- [ ] Piers: place at the 55 m spacing used by `flyoverElevationAt` joints,
      **but skip any pier that lands on another lane, a building footprint or a
      mapped waterway**. Skip the span instead of forcing a pier.
- [ ] Abutments at `s0`/`s1`; ramps get embankment/cut geometry driven by the
      DEM, not a floating slab.
- [ ] LOD: full deck/rails near, slab-only far; instanced rail posts. No
      per-frame geometry allocation.
- [ ] Optional but preferred: a debug overlay listing each bridge's
      `heightStatus`, so an estimate is visible in-game.

**Acceptance**
- Visual check at the four targets: Nairobi Expressway (CBD), Prof. Wangari
  Maathai Road, Langata Road, Capital Centre entry.
- No pier intersects a lane centreline closer than its own radius + 1 m.
- Frame time on the core world does not regress by more than 10 % at the
  existing test resolution.

### Task 5 — Sim and collision consistency [size: S]

- [ ] Player, AI traffic, contact and the web exporter all use
      `roadElevationAt` (no fourth copy of bridge math).
- [ ] Grade force: confirm the dynamics read the longitudinal slope from the
      sampled height, not from a flat plane.
- [ ] Expansion joints and the existing bridge hump still trigger at the right
      stations after profiles are applied.
- [ ] Tunnels: keep topology, do not fake a portal roof or lighting; record
      `status: "topology-only"`.

**Acceptance**
- Vehicle does not clip the deck or float above it at any sampled station.
- Existing `tests/phase9_tests.cpp` and `tests/environment_tests.cpp` pass.

### Task 6 — Provenance, docs and guards [size: S]

- [ ] Document the method in `docs/NAIROBI_3D_ROADS.md` (new): DEM source and
      datum, clearance assumptions, ramp grade, pier rules, estimate labels.
- [ ] Add to `docs/NAIROBI_CORE_DRIVABLE_WORLD.md` a "3D status" section that
      links the new doc and states plainly what is estimated.
- [ ] Guard tests: a generated bridge without `status`/`method` fails the build;
      a height labelled `measured` fails unless a survey source hash exists.
- [ ] Update `docs/WORLD_PIPELINE.md` and the README line that currently says
      "full-world driving, terrain/DEM, bridge engineering … not claimed".

**Acceptance**
- No doc claims surveyed deck heights or current construction status.
- Every generated height traces to a file, a method and a confidence.

---

## 3. Definition of done

- [ ] Core world renders in 3D with ground grades and elevated Expressway decks.
- [ ] All 114 bridge ways resolve to a profile or an explicit `unknown`.
- [ ] Exporter and C++ vertical query agree within 1 cm on the fixture.
- [ ] `pytest`, native tests and the browser smoke test pass.
- [ ] No bulk tiles committed; only receipts, hashes and code.
- [ ] Review note states what is source, what is inferred, and what is unknown.

## 4. Out of scope

- Full Nairobi County in one world (needs `tools/partition_osm_cells.py` cells).
- Surveyed as-built drawings, legal clearances or traffic-authority data.
- Junction turn curves, superelevation, kerbs/drains, signal timing.
- Current roadworks status: the 12 construction lanes remain source geometry
  with an unknown opening schedule.

## 5. Reproduce the current baseline before starting

```sh
python3 tools/crop_osm.py data/raw/nairobi.osm.gz \
    --origin -1.286389 36.817223 --radius-m 4000 \
    --keep-construction --exclude-unsupported-oneway \
    --output data/raw/nairobi_core4.osm.gz
python3 tools/import_osm_world.py data/raw/nairobi_core4.osm.gz \
    --origin -1.286389 36.817223 \
    --source-url https://github.com/devTechs001/maps-data/blob/3f0f87677e6a195b5035346560db4a4c9519d989/nairobi.osm.gz \
    --source-date unknown --include-construction --spawn auto \
    --output data/generated/nairobi_core4_world.json \
    --max-uncompressed-mib 1024 --max-input-mib 1024
```

Expected: 32,377 lanes, 9,618 ways, 1,044.2 km, 12 construction lanes,
spawn lane 28350 on a 4,093.1 m lane.
