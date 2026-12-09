# Source-aligned road furniture

The shared viewer for Nairobi, Nakuru, Eldoret, Kisumu, Kakamega and Mombasa now
has a **Roads → Road furniture** section. It provides independent sign/control,
guard-rail and drain/ditch switches, plus a mapped-lamp switch synchronized with
**Sky & layers → Mapped lamps**. All furniture respects the main details-layer
visibility switch. Dusk is an emissive preview, not a lighting simulation.

## What is rendered

- **Signs:** generic blank plates and posts only at explicit `traffic_sign=*`
  source nodes. Dimensions are illustrative. Facing is estimated from a nearby
  loaded ground-road segment, not a source bearing. A form is withheld if the
  point has unresolved grade/lifecycle tags, is in the estimated carriageway,
  is inside/too close to a loaded building, or lacks a nearby eligible road.
  Withheld source anchors remain reference symbols; they are never moved to an
  invented roadside position. These guards use loaded-tile evidence, not a
  complete clearance survey.
- **Traffic-control references:** `highway=stop`, `give_way` and `traffic_signals`
  nodes remain reference markers. A road control node is not proof of a physical
  sign, pole, signal head, stop line, signal phase or current legal instruction.
  There is no invented speed text, direction, destination or signal phase.
- **Guard rails:** estimated beams and nominally three-metre-spaced posts follow
  only `barrier=guard_rail` polylines already present in verified source tiles.
  They do not form invented rows along ordinary roads or create gate closures.
  Existing wall/fence frames remain separate and unchanged.
- **Drains/ditches:** simple U-channel forms follow only loaded source
  `waterway=drain/ditch` polylines. Width uses a usable source width tag or a
  labelled display estimate; depth and construction form are illustrative.
  Original source waterway ribbons/reference lines are retained, not destructively
  masked. The channels do not excavate terrain, connect unshared endpoints,
  determine flow, or prove a currently wet/working drainage system. Rivers,
  streams and canals are not reclassified as roadside drains.
- **Lamps:** existing source-lamp poles gain bases, luminaire forms and, where a
  nearby ground-road segment allows an orientation estimate, short arms toward
  it. Source pole anchors and usable source height tags stay unchanged. Missing
  height uses the existing labelled six-metre estimate. Unresolved-grade lamp
  points get no new arm estimate. No regularly spaced lamps, new light sources,
  power connections, lux coverage or operating-status claims are fabricated.

These are visual source-snapshot interpretations, not surveyed infrastructure,
current traffic authority, collision objects, navigation or site-safety advice.
This pass does not add driving integration.

## Source and staging boundaries

`tools/build_source_road_furniture.py` reads a checksum-verified source SQLite
catalog and verifies the city, receipt, manifest digest, cell size and source
frame. It writes `source_road_furniture.json` containing exact sign/control node
anchors and retained tags. It never rewrites the source catalog, pinned model
manifest/verification, tiles or receipts.

All six source-city builders stage this sidecar before viewer asset hashing.
`tools/run_preview.py` stages it when missing from an existing Nairobi pack.
Use a city builder's `--check` to regenerate a sidecar for an existing pack.
For an already built Nairobi source pack it can also be generated directly:

```sh
python3 tools/build_source_road_furniture.py
python3 -c "import sys; sys.path.insert(0,'tools'); from build_nakuru_models import stage_viewer_assets; stage_viewer_assets('data/generated/nairobi_upload_models_v1')"
```

The JSON, the new self-contained `source_road_furniture.mjs` module, its importing
viewer and the lamp-details module receive content-addressed filenames. A wrong
source/city, stale manifest binding, invalid record or inconsistent counts causes
the sign/control sidecar to fail closed. Verified tile-derived guard rails,
drains and lamps remain independent; no substitute sign anchors are fabricated.

The original bench/bin furnishings sidecar and its validator are unchanged.
Historical road/construction review records remain geometry-free. Retired routes
and the preserved `/mombasa` presentation are not changed.

## Resource policy and debug interface

Furniture is created on tile load or explicit toggle/index changes, not per frame.
Each tile has at most four instanced box/material batches plus a reference-point
batch. The per-tile part budget is capped at 12,000; a feature exceeding the budget
is withheld atomically, never half-built. Reference markers are also bounded.
Geometry and instanced resources are disposed on replacement/unload; materials
are shared by the viewer and are not disposed by individual tiles.

`window.__sourceCity3d.environment.roadFurniture` exposes layer options, visibility,
lamp-arm counts, sidecar counts and loaded sign/reference/guard-rail/drain counts,
plus grade/lifecycle deferrals, budget withholdings and the no-collision policy.
Counts describe currently loaded source features, not city-wide completeness.

The rebuilt actual Nairobi index contains **29 source sign/control anchors**:
5 explicit traffic-sign nodes, 21 signal-control nodes and 3 stop-control nodes.
Not all five explicit sign nodes pass form-placement guards; references are
intentionally not counted as physical signs. No equivalent whole-extract count
is claimed here for regional packs not rebuilt during this pass.

## Verification

- `tests/test_source_road_furniture.py`: synthetic catalogs for all six identities,
  exact tag/anchor retention, negative sign tags, drift rejection, content-addressed
  module imports, and unchanged catalog/manifest/tile bytes.
- `tests/source_road_furniture_tests.mjs`: six-city binding, malformed/stale records,
  sign placement guards, control-reference policy, source-only rail/drain forms,
  lifecycle/grade deferral, atomic budgets, lamp-arm estimates, nonmutation and
  instanced disposal. Registered explicitly in CI.
- `tests/source_road_furniture_browser_smoke.cjs`: **actual pinned Nairobi pack**,
  mapped rail/drain forms, explicit source sign focus, synchronized lamp/dusk
  controls, repeated resource-parity toggles, mobile layout, unchanged manifest
  and stale-sidecar rejection with no browser errors.

Run offline suites as usual:

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
for f in tests/*.js tests/*.mjs; do node "$f" || exit; done
```

With the actual Nairobi preview running and optional Playwright/Chromium installed:

```sh
AURA_NAIROBI_MAP_URL=http://127.0.0.1:8080/nairobi-map \
AURA_PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core \
AURA_CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
node tests/source_road_furniture_browser_smoke.cjs
```

The current branch passed 141 JS/module suites, 506 Python tests (2 skipped), this
new browser suite, and the existing Nairobi landscape/furnishing, road-review and
full-map browser regressions. The actual regional packs were not browser-tested
in this furniture pass; six-city schema/staging coverage uses synthetic fixtures.
