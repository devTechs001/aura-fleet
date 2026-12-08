# Nakuru: first source-based 3D building models

## Scope and decisions

The user requested starting Nakuru's 3D models, not another inventory/map panel.
This adds a real WebGL massing view of the acquired Nakuru building footprints
and source road edges. It is deliberately separate from the simulator's runtime
world schema, driving, Nairobi/Mombasa scenes and approved Sameer design.

Do not describe this as a finished/surveyed city, validated routing, terrain or
landmark reconstruction. This first pass establishes real plan geometry before
roof/facade/streetscape refinement. The full archive remains unchanged; no smaller
extract was requested, no outlying source ways dropped, and no 30 km bound raised.

## Pipeline

1. Retain the pinned original archive and receipt in
   `data/sources/nakuru_bbbike.json` (see `nakuru_local_cells.md` for retrieval).
2. Build a **separate 1 km nominal source-cell pack** using the existing partitioner.
   This is a finer viewing partition of the same full source, not a new extract.
3. Independently verify the serialized pack. Whole source catalogs remain intact.
4. `tools/build_nakuru_models.py` checks that pack, and its CLI additionally checks
   its source hashes/counts/origin against the pinned Nakuru receipt.
5. Assign each whole building to the cell owning its first original node. Project
   its **complete source ring** into that local frame; never extrude road-style
   ring fragments. Reject rings exceeding 30 km. Existing simple-ring/elevated
   structure validation is reused from `building_from_feature`.
6. Defer multipolygon/building relation members instead of filling courtyards,
   inventing holes, or independently extruding an unsupported outer/inner ring.
   Every deferred ID/reason is written to `omissions.json`.
7. Render source road fragments as width-bearing ribbons, retaining source IDs,
   edge-index ranges and ordered node IDs. Tagged widths are unverified; absent
   or invalid widths get explicit **visualization estimates**, not legal lanes.
   Bridge/tunnel/nonzero-layer fragments are deferred and logged, not flattened
   into invented ground-level junctions. They remain in the verified source pack.
8. Write models to a temporary sibling directory, then publish a new directory.
   Existing output is never overwritten. Generated geometry and dependencies
   stay ignored; only code, tests and compact documentation are tracked.

## Observed full-source build

| Item | Result |
| --- | ---: |
| Source nodes / ways / relations | 877,192 / 174,899 / 183 |
| Fine source cells | 909 |
| Source / reconstructed edges | 875,317 / 875,317 |
| Maximum fine-cell local radius | 4,331.309107840671 m |
| Nonempty rendered model tiles | 607 |
| Whole-ring building models | 163,852 |
| Explicit source height tags (unverified) | 4 |
| Height estimated from source levels × 3.2 m | 25 |
| Provisional default height of 9.6 m | 163,823 |
| Deferred building relation members | 9 |
| Rendered road fragments | 9,899 |
| Deferred unknown-grade road fragments | 26 |
| Serialized model tile bytes, excluding assets/index | 57,973,275 |

Final generated output: `data/generated/nakuru_models_v1/`.
Model index SHA-256:
`fdd6a3cba72e07e455c8c3d56a8339722e946e15b67ef59fde02bebd114b5435`.
Fine source-cell index SHA-256:
`d18920b87e7ed1851851f7b3d9fcb1751a1dbee323b438f87a7265878b741256`.
The final CLI-pinned rebuild produced the same model index as the initial build.
These are integrity receipts, not independent real-world verification.

## Viewer and limitations

`tools/nakuru_models.html` / `tools/nakuru_models.js` provide orbit/pan/zoom,
CBD/south/top inspection presets, estimated-height highlighting and source-ID
picking. Presets are approximate viewing positions, not surveyed district bounds.
The user can inspect height provenance on a selected building. Roofs/facades are
generic, flat-roofed massing; colors and fine material noise are artistic tuning,
not claims about actual paint, tarmac distress or surveyed building appearance.

Only a 3×3 neighborhood of model tiles is requested around the orbit target.
Tiles outside a two-cell cache margin are disposed. This is **view culling**, not
source cropping: all 607 nonempty compiled model tiles remain on disk. Local tile
origins and x-scale correction align their geometry in the common viewing frame.
Tile checksums are verified in the browser before building meshes. Buildings are
merged per tile with per-building face ranges retained for source picking.

The ground is explicitly a flat visual support plane, not a DEM or landcover map.
There are no guessed lakes, bridges, legal road joins, traffic rules, trees,
landmark roofs or facade surveys. Open relation closure/routing/elevation gates
from the original source remain unresolved. Road ribbons can overlap or leave
corners at junctions; this is not engineered junction surface/collision geometry.
Concrete/paved/unknown surface styles are visualization categories, not surveyed
materials. No shadows, ambient occlusion, FPS target or full-drive performance is
claimed. `navigationReady` and `constructionReady` stay **false**.

## Reproduce and serve

After restoring the full pinned archive:

```sh
python tools/partition_osm_cells.py data/raw/nakuru.osm.gz \
  --source-manifest data/sources/nakuru_bbbike.json --cell-size-m 1000 \
  --output data/generated/nakuru_model_cells
python tools/partition_osm_cells.py --check --output data/generated/nakuru_model_cells
npm install --prefix .cache/nakuru-3d --no-save --package-lock=false \
  --no-audit --no-fund three@0.180.0
python tools/build_nakuru_models.py --output data/generated/nakuru_models_v1
python tools/serve_city_models.py --port 8081 \
  --directory data/generated/nakuru_models_v1
```

Use new output paths if they already exist. The Three.js package version is checked
and its MIT license is copied into the generated viewer's `vendor/` directory.
Browser scripts, controls and geometry are served locally with relative URLs;
no external map/CDN calls are required. OSM attribution and BBBike/ODbL are shown
in the viewer. Original data ODbL obligations remain separate from Three.js MIT.

## Validation

- Four model tests: complete cross-cell rings, height/levels/default provenance,
  relation/elevated/open/radius rejection, width estimates, verified-pack output,
  grade-separated road deferral, receipt mismatch and existing-output refusal.
- Two preceding source-map tests also included.
- Full Python discovery: **400 tests PASS, 11 optional raw-source skips**.
- JavaScript syntax check and `git diff --check` pass.
- `tests/nakuru_models_browser_smoke.cjs` exercises actual Three.js/WebGL rendering
  with software Chromium: **9 loaded CBD tiles, 7,048 building models,
  125,956 rendered triangles, 41 draw calls** in the initial 1280×800 view.
  These are one-view observations, not whole-city or hardware/FPS benchmarks.
- Source-ID picking works; repeated height toggles, top/south views and mobile
  390×844 layout pass without horizontal overflow. No JavaScript/console errors
  or external requests in the positive-path run. A separately corrupted tile
  fails its checksum and displays an error without loading substitute geometry.
- Screenshots remain ignored under `data/generated/nakuru-model-smoke/`.

Optional browser smoke setup used `playwright-core@1.56.1` and
`@sparticuz/chromium@138.0.2` under `.cache/nakuru-smoke`. The latter's packaged
`al2023.tar.br` supplied missing NSS/NSPR libraries (locally extracted for tests).
Run with `AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE`, and `LD_LIBRARY_PATH`
pointing at those local tools, or use an already installed compatible Chromium:

```sh
AURA_NAKURU_URL=http://127.0.0.1:8081 node tests/nakuru_models_browser_smoke.cjs
```

## Next modeling work

Review real Nakuru references/source tags for roof forms and landmark identity;
assemble relation polygons with holes before adding deferred buildings; obtain
terrain and grade/bridge evidence; refine road widths/junction surfaces, kerbs,
paving and source-supported vegetation. Do not transplant Nairobi landmarks or
invent a Nakuru landmark silhouette from a default footprint prism. Runtime
routing/collision integration remains a separate fail-closed engineering stage.

## Shared-city follow-up

The subsequent [Kisumu construction pass](kisumu_city_construction.md) generalized
the CLI/viewer without changing Nakuru source/model geometry counts.
`tools/build_city_models.py --city nakuru` and the original entry point both use
the pinned Nakuru receipt. The viewer derives city identity/origin/presets from
the manifest and rejects cross-city receipt/frame mismatches; legacy Nakuru
manifests remain supported. Surface families in the source-study viewer now
separate concrete, generic paved and asphalt rather than conflating them.
Original index hashes/count observations above describe that first build.
