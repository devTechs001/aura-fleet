# Kisumu: source-based city construction, first 3D pass

## Implemented, not just acquisition

The user asked to proceed with city construction. The full pinned Kisumu source
has now been partitioned, independently verified, and compiled into an actual
WebGL construction view with whole-footprint building models and road ribbons.
This is Kisumu geometry, not relabeled Nakuru content. It is still first-pass
massing—not surveyed architecture, completed terrain, or a drivable world.

`tools/build_city_models.py --city kisumu` shares the established conservative
compiler in `build_nakuru_models.py`. The original Nakuru CLI/API is retained;
city-specific names, receipt identity, viewing presets and geographic frame
are selected explicitly. A city/receipt mismatch fails instead of substituting
another city's data. Initial view presets are approximate inspection positions,
not independently verified CBD boundaries or landmark locations.

## Full-source conservation

Source pin, original archive hashes and acquisition evidence are recorded in
[`kisumu_bbbike.json`](../../data/sources/kisumu_bbbike.json) and
[the acquisition report](kisumu_bbbike_acquisition.md). No replacement extraction,
source cropping, outlier deletion or 30 km bound override was used.

| Verified source-cell result | Count |
| --- | ---: |
| Source nodes, each owned once | 943,271 |
| Whole catalog ways / relations | 174,483 / 253 |
| Source / reconstructed edges | 965,867 / 965,867 |
| Nominal 1 km local cells | 1,297 |
| Existing-node edge fragments | 186,135 |
| Shared geometry node identities | 12,856 |
| Maximum local radius | 4,995.56262347278 m |
| Unresolved relation member occurrences | 3,832 |
| Independent serialized verifier | PASS |

Fine-cell index SHA-256:
`3b887b7d06f9515ee447a439d10a32349f2d1a3d1c647f0148374bf02055d161`.
Original complete rings and ordered relation members/roles remain in the source
catalogs. Shared nodes are geometry identities, not routing/turn permissions.

## Actual first-pass models

| Generated construction-view result | Count |
| --- | ---: |
| Nonempty 3D viewing tiles | 926 |
| Whole-ring building models | 160,128 |
| Explicit source height tags, unverified | 30 |
| Source floor counts × estimated 3.2 m | 135 |
| Provisional default height of 9.6 m | 159,963 |
| Building ways deferred as relation members | 40 |
| Other invalid/open/elevated building ways deferred | 1 |
| Rendered road fragments | 12,804 |
| Unknown-grade road fragments deferred | 157 |
| Serialized model tile bytes (not assets/index) | 59,781,635 |

Model index SHA-256:
`9e963c033fb03b2b04a5e050a34624b4909cbc66633dc4d3b341f30fc0e6eb4b`.
Generated output: `data/generated/kisumu_models_v1/` (ignored).
All 160,169 building-tagged source ways are accounted for as 160,128 models
plus 41 explicit deferrals; no partial ring is closed or extruded as a new solid.

The model compiler now also logs **every multipolygon/building relation** as a
relation-assembly deferral, including its source ID and missing-member count.
All 115 Kisumu multipolygons are deferred, not filled. The five with missing
members are `relation/2606941` (1,740), `16009481` (43), `16193530` (1),
`20352254` (1), and `20725093` (3). Counts are member occurrences, not distinct
missing objects. Their tags/topology still need feature-specific review; these
IDs are not all claimed to be lakes or buildings.

No water polygons or guessed shoreline are rendered. The flat support plane
is **not a dry-land mask, lakebed, DEM or claim that the gulf is land**. The viewer
states this explicitly. Relation-based building/water geometry remains a separate
assembly/validation stage. The one other deferred building way is
`way/1431516617`; the existing simple-ring/elevation validator rejects it.

## Visible construction and remaining realism work

The live view loads nearby source tiles on demand, supports orbit/pan/zoom,
central/frame-origin/top views, height-status highlighting and source-ID picking.
Browser checksums guard model tile integrity before mesh generation. Generic
flat roofs and facade colors remain visualization defaults, not verified roof
shape, surveyed heights or photographed landmark appearance.

Road surface families now distinguish **asphalt, concrete, generic paved,
pavers, gravel, dirt, unknown and construction** in the shared source viewer.
A footway/path/track with an unknown surface is no longer automatically painted
as dirt; `paved` is not automatically asphalt, and concrete is separate. Colors,
roughness/noise remain artistic visualization tuning—not measured material
condition. Widths without valid tags are explicitly estimated. No invented road
lanes, kerbs, junction fill, grade-separated connections, traffic or legal turns
are promoted by these ribbons. Detailed paving around buildings remains future
source/reference-led work.

Terrain, roofs/facades/landmarks, relation polygons, water/shoreline, vegetation,
road/junction construction and runtime/collision/routing integration remain
unfinished. `constructionReady` and `navigationReady` remain **false**. Original
Nairobi/Mombasa scenes and approved Sameer are unchanged. No continuous
Nakuru–Kisumu driving connection is claimed.

## Validation and compatibility

- Full Python discovery: **403 tests PASS, 11 optional raw-source skips**.
- Extended model tests cover both city profiles, wrong-city source receipts,
  source-frame preservation, whole cross-cell building rings, height provenance,
  explicit incomplete relation deferrals, grade-separated roads, invalid geometry
  and existing-output protection.
- `node tests/source_city_materials_tests.mjs`: PASS; included in CI. Concrete,
  paved and unknown are not silently classified as asphalt; highway class alone
  does not establish a dirt surface.
- Actual Kisumu WebGL smoke: initial 1280×800 view loaded **9 tiles / 10,839
  building models**, observed **134,802 triangles / 22 draw calls**. Source picking,
  repeated height toggles, central/origin/top views and 390×844 mobile layout pass.
  No positive-path console errors or external browser requests. Corrupt tile,
  cross-city receipt and mismatched source frame are rejected without substitute
  geometry. These are one-view measurements, not whole-city/FPS benchmarks.
- Actual Nakuru full-source rebuild still produces **163,852 models** with the
  original height-status counts. Shared-viewer WebGL checks pass with **7,048
  loaded building models** in its initial 9-tile view. Legacy Nakuru manifests
  without city-profile metadata still work; they cannot be relabeled as Kisumu.
- No runtime roads/buildings or simulator scene assets were regenerated/changed.
  Generated model data, source packs, screenshots and npm/browser caches remain
  ignored. JavaScript syntax and `git diff --check` pass.

## Reproduce

Restore the pinned Kisumu archive using the acquisition report, then use **new**
output directories if these paths already exist:

```sh
python tools/partition_osm_cells.py data/raw/kisumu.osm.gz \
  --source-manifest data/sources/kisumu_bbbike.json --cell-size-m 1000 \
  --output data/generated/kisumu_model_cells
python tools/partition_osm_cells.py --check --output data/generated/kisumu_model_cells
npm install --prefix .cache/nakuru-3d --no-save --package-lock=false \
  --no-audit --no-fund three@0.180.0
python tools/build_city_models.py --city kisumu --output data/generated/kisumu_models_v1
python tools/serve_city_models.py --port 8081 --directory data/generated/kisumu_models_v1
```

The cache/internal asset filenames retain their established Nakuru names for
compatibility; their contents are shared renderer code, not Nakuru geometry.
The manifest and source pack select the actual city's geometry/origin/identity.
All browser modules and data are served via relative URLs, without external CDN
calls. OpenStreetMap attribution/ODbL and the Three.js MIT license remain included.
Source snapshot date is still unknown.

With compatible local Playwright/Chromium dependencies installed, the shared
optional browser smoke can target either city:

```sh
AURA_SOURCE_CITY=kisumu AURA_CITY_MODELS_URL=http://127.0.0.1:8081 \
  node tests/nakuru_models_browser_smoke.cjs
```

Use `AURA_PLAYWRIGHT_MODULE` / `AURA_CHROMIUM_EXECUTABLE` as in the preceding
Nakuru report when those test dependencies are installed in a local cache.
