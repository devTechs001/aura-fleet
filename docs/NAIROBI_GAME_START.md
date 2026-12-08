# Nairobi-first game start and road/contact fixes

The web game now defaults to the **pinned historical Nairobi CBD draft**, not the
fictional training loop. This is an explicitly labelled driving study, not a
navigation-ready reconstruction or a confirmed vehicle-manufacturing parcel.

## Reproduce

From the repository root, with Python 3 and a C++20/CMake toolchain:

```sh
# Opt-in network acquisition; pinned GitHub file, SHA-256 verified before replacement.
python3 tools/acquire_nairobi_draft.py --fetch
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j4
./build/aura_web_preview
```

Open `/drive` (or `/`) on the preview host. Raw and generated city inputs remain
ignored under `data/raw/` and `data/generated/`. No network fetch occurs in the
C++ server or browser. Missing generated input causes a startup error with the
acquisition command, **not a silent fallback to fictional geography**.
`AURA_WORLD=nairobi` explicitly selects the same default. Existing
`AURA_WORLD_FILE` overrides still work for georeferenced source-city compiler
outputs. The synthetic training world and its selector are removed; the two
small mechanics fixtures live only under `tests/fixtures/worlds/`.

## Starting point and candidate routes

- Start: Kenyatta Avenue, source way **4741911**, direction +1, segment starting
  at node **280120799**, authored station **40 m**. Identity is checked on import;
  the scenario refuses to move silently to another segment. Vehicle spawn uses
  the world's validated `spawn.lane`/`spawn.s`, with existing left-hand offset.
- A green ground ring marks the authored start. The in-game study selector draws
  each candidate using the **individual source lane polylines**, never chords
  across junctions or disconnected components.
- Candidates from the pinned input: City Hall Way (~488 m), Harambee Avenue
  (~892 m), Moi Avenue (~442 m). These are directed exact-node graph studies,
  not approved turns, scheduled services or legal navigation instructions.
- Traffic and autopilot start **off** in the source scene. Buildings retain source
  footprints; most facades remain generic, with source-bound architectural detail
  for KICC and Teleposta (see the follow-up below). There is no invented CBD
  mountain, forest, DEM, or fabricated road to distant cities.
- Nairobi–Mombasa and Nairobi–Nakuru remain **future corridor studies** in
  `/cities`; gaps stay gaps. See `KENYA_CITY_CONSTRUCTION.md`.
- The factory site is **not selected**. This road start must not be interpreted
  as an existing or planned factory entrance. A supplied location/parcel and
  source-grounded access review are needed before manufacturing-site authoring.

The mirror's original date is unknown; turn-restriction relations are absent.
See `NAIROBI_SOURCE_DRAFT.md` for provenance and remaining limitations.

## What changed in actual gameplay

1. **Assets are used, not just catalogued.** Source-tagged roads now use their
   runtime surface's local CC0 colour/normal maps. Missing source surface remains
   labelled `unknown`, but uses an explicitly artistic asphalt texture fallback.
   Wet/dry roughness is active. This adds no measured surface claim or changed
   grip. Asset credits remain in `assets/environment/README.md`.
2. **Corner-preserving mesh export.** `/world` now uses actual network stations
   including every authored polyline vertex and exact arclength/elevation. It
   no longer samples every six metres across short bends or derives station
   values from array positions. Repeated closing vertices no longer generate
   duplicate, zero-length stations; closed loops retain their full length.
3. **One pavement per physical source segment.** Opposite directed lanes no
   longer draw coincident road ribbons, eliminating their z-fighting. Small
   textured artistic junction patches cover ribbon seams only at identical
   source endpoint node IDs, never nearby unconnected roads. Unknown deck
   heights remain unknown; source gameplay is still planar.
4. **Shared terrain contact, not a renderer-only lift.** The bridge computes the
   synthetic world's graded earthworks once, including road verges, building
   pads and channel cuts. The resulting bounded grid is exported with
   `terrain.graded=true`; the game renderer consumes it without grading again.
   Off-road chassis elevation, longitudinal grade and cross-slope pose use the same piecewise
   planar triangles rendered by the shell. Endpoint distance, not merely lateral
   offset to an infinite line, decides whether the vehicle remains on a road.
   Gravity uses that grade in the existing dynamics. Source CBD without a DEM
   remains flat. This is **kinematic heightfield contact**, not four-wheel soil
   deformation, lateral slope-force/rollover dynamics, a crash/drop solver or surveyed
   terrain. Very steep off-road transitions still need a 6-DOF chassis solver.
5. **Bad synthetic links quarantined.** Training lanes 9→4 and 11→4 were 781 m
   and 300 m graph jumps. They now end rather than teleporting to lane 4. The two
   flyovers with no crossed road were removed instead of inventing roads below
   them. The retained east flyover has an actual crossing. Training spurs are
   dead ends, not newly invented connecting ramps.

## Validation

- CTest: 260 C++ tests and 151 offline Python tests pass. New regressions
  cover an explicit spawn, short authored corner/station retention, invalid
  spawn rejection, full closed-loop length, exact triangle contact, and a real
  simulated truck driving past a road endpoint onto raised graded terrain.
- Offline scenario tests preserve all road input, reject an unreachable target
  instead of inventing a connector, and reject changed start source identity.
- `node tests/road_surface_tests.js` checks source-tagged profiles, textured but
  unverified fallback, material reversibility and metric texture UVs.
- `python3 tools/audit_world_alignment.py tests/fixtures/worlds/alignment_loop.json`
  reports no disconnected-next or flyover-without-crossing findings.
- Optional `tests/nairobi_game_browser_smoke.cjs` runs the real default C++ game
  in Chromium, checks every compiled source corner survives `/world`, verifies
  deduplicated textured GPU road meshes, exact-node outgoing joins, zero initial
  AI traffic/autopilot, start marker, route selector and no external requests.
  Set `AURA_PLAYWRIGHT_MODULE` and `AURA_CHROMIUM_EXECUTABLE` if not installed on
  the default paths. Output: ignored
  `data/generated/nairobi_game_review/kenyatta-start.png`. The local GPU run
  verified 1,109 unique road meshes (1,106 with colour + normal maps), zero road
  height error and zero non-finite scene vertices.
- The obsolete synthetic-training browser smoke and launch option are removed.
  Shared synthetic mechanics remain native test fixtures, not runtime cities.

These checks do not certify current roads, legal turns, all source topology,
factory access or complete real-world road construction.

## Source-bound architecture and public-realm follow-up

See [Nairobi engineering handoff](NAIROBI_ENGINEERING_BRIEF.md): Industrial Area /
Enterprise Road is now the recommended manufacturing district for planning,
with exact parcel/access still unresolved. The default game adds source footways,
green polygons and limited explicit-lane study paint, plus KICC tower/Amphitheatre
and Teleposta source-part architecture. Recompile the acquired draft to enable
this metadata. Thika Superhighway remains a researched acquisition target, not
a fabricated driveable extension.

### Archive-led streets and lighting

The [street/lighting follow-up](NAIROBI_STREETS_AND_LIGHTING.md) documents Book Bunk
and historic street-photograph archive leads. McMillan Memorial Library now has
a source-bound neoclassical portico. Warm facade windows and streetlights fade
through dawn without changing the existing geographic sky/sun transition. Three
mapped lamps and 31 clearly labelled artistic footway fixtures are distinct from
a current utility survey. Four nearby lights are reused around the camera.
