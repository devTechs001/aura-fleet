# Eldoret: full-source audit and first 3D construction pass

> **Current source-view follow-up:** the new [whole-extract Eldoret view](../ELDORET_SOURCE_CITY_VIEW.md) uses a verified disk catalog, 21,335 building models in 527 model tiles, mapped details and shared source-city camera/path/furnishing controls. The earlier cell-pack/model counts below are historical; their receipts are preserved, not overwritten. No routing readiness is implied.

## Scope

Following Kisumu, the user requested the next city. Eldoret's already uploaded
BBBike archive was downloaded, checked, partitioned and compiled into a real
source-footprint WebGL construction study. No source geometry was borrowed from
another city and no missing buildings/roads were invented to fill visual gaps.

This is initial **3D massing**, not finished architecture, terrain, validated
turns or a drivable world. Kisumu/Nakuru profiles remain supported; existing
Nairobi/Mombasa scenes and approved Sameer were not modified.

## Pinned acquisition

- Repository: `devTechs001/maps-data`.
- Commit: `444e68aa8627565690007692e74b0a88c2c2ef29`.
- Archive: `eldoret.osm.gz`, **3,657,906 bytes**; XML **42,883,209 bytes**.
- Git blob SHA-1: `b92313057ce8869b30c75d2f35e4633973a3eb4c` (verified).
- Compressed SHA-256:
  `8f53873a9651cdcfec8764244f95f5fbcddd37be1362dcae331d458c5ee1d8d2`.
- XML SHA-256:
  `3e88db6ce62a8a31347850eb6e5c539ccf5ec98ba96b54d6e06042bc650de5b2`.
- Gzip/CRC and bounded XML parsing passed with the existing budgets.
- **196,704 nodes / 30,887 ways / 153 relations**, zero missing way-node references.
- **8,172** supported/access-allowed motor-road ways before lane compilation.
- **21,335** building-tagged ways. Source mapping completeness is not independently
  established; apparent empty spaces are not grounds for synthetic buildings.

The pinned README's requested rectangle matches the XML header:
W35.131, S0.342, E35.399, N0.658. Actual source node extent is wider:
W35.0023597, S0.1427408, E35.665614, N1.9114236. From retained origin
[0.5143, 35.2698], **932 nodes** exceed a single 30 km frame and maximum radius is
**155,655.34024372694 m**; nine ways reference outlying nodes. This does not prove
corridor coverage or explain every source-extension choice. Keep all source
records: do not shrink the rectangle, delete outliers or lift the runtime bound.
A single-world runtime compile was not attempted.

The compact acquisition/model receipt is `data/sources/eldoret_bbbike.json`.
Original/raw and generated data remain ignored. Snapshot date is unknown; file
and element edit timestamps are not substituted. Preserve © OpenStreetMap
contributors attribution and applicable ODbL obligations. The GitHub mirror has
no declared repository license; that does not waive upstream data obligations.

## Preserved cells and actual models

| Observation | Result |
| --- | ---: |
| Fine source cells, nominal 1 km grid | 1,754 |
| Source / reconstructed edges | 201,176 / 201,176 |
| Existing-source-node fragments | 37,484 |
| Shared geometry node identities | 7,313 |
| Largest local radius | 2,140.2719039503354 m |
| Independently checked serialized pack | PASS |
| Nonempty 3D viewing tiles | 1,291 |
| Whole-ring building models | 21,335 |
| Explicit source height tags, unverified | 4 |
| Heights inferred from source levels × 3.2 m | 3 |
| Provisional default height, 9.6 m | 21,328 |
| Building-way deferrals | 0 |
| Rendered road fragments | 12,591 |
| Unknown-grade road fragments deferred | 73 |
| Multipolygon relations deferred from rendering | 26 |

Every source node is owned once; whole way catalogs and all relation members/roles
remain preserved. Road fragments retain source-edge ranges, not guessed joins.
Buildings use complete validated simple rings, not clipped cell fragments.
All building-tagged ways in this source passed the existing simple-ring/elevated
structure filter; that is not independent real-world completeness or roof/height
validation. Deferred road fragments and relation polygons remain in the source
catalogs, with rendering deferrals recorded in `omissions.json`.

Fine-cell index SHA-256:
`57aa11e6d4cf10d64f57e3276f530f5946e7e32ae459e0c494d0772ab055edfa`.
Model index SHA-256:
`e1241e605eeaa353fca58030fd88cf4a4a80228c98ef0cf6f4c63d9dd7197951`.
These are internal integrity receipts, not independent authenticity/survey proof.

## Relations, restrictions and runtime gates

The source has 40 boundary, 19 route, 26 multipolygon, 66 restriction, one waterway
and one untagged relation. There are **2,394 missing member occurrences**:
1,266 in 31 boundary relations, and 1,128 in 10 route relations. Referenced-object
occurrences missing by type: 2,300 ways, 6 nodes, 88 relations.

No missing members were observed in the restriction or multipolygon relations.
That establishes **member closure only**: it does not validate polygon topology,
from/via/to semantics, completeness of turn rules, legal access or grade.
All **66 restriction relations remain preserved but uncompiled**. Do not infer
that connected-looking ribbons permit turns. All 26 multipolygon relations are
explicitly deferred; there is no guessed relation fill or water/terrain mask.

The visual ground is flat support, not surveyed plateau elevation or a dry-land
mask. Roofs/facades/colors and absent widths remain explicitly generic/estimated.
No invented kerbs, flyovers, junction connections, traffic rules or intercity
links are promoted. `constructionReady` and `navigationReady` remain **false**.

## View, reproduce and validate

The shared source-city viewer now recognizes Eldoret's manifest/receipt identity,
actual local-frame origin, and approximate central/south inspection presets.
It supports nearby tile streaming, source-ID/height-status picking, estimated-height
highlighting and orbit/pan/zoom. It rejects a city/receipt/frame mismatch instead
of silently substituting geometry. Internal Nakuru filenames are shared renderer
code retained for compatibility, not relabeled Nakuru map data.

After restoring the pinned raw archive (download to a temporary path and check
its size/Git blob/SHA-256 before renaming):

```sh
python tools/audit_osm_source.py data/raw/eldoret.osm.gz --origin 0.5143 35.2698 \
  --output data/generated/eldoret_source_audit.json
python tools/partition_osm_cells.py data/raw/eldoret.osm.gz \
  --source-manifest data/sources/eldoret_bbbike.json --cell-size-m 1000 \
  --output data/generated/eldoret_model_cells
python tools/partition_osm_cells.py --check --output data/generated/eldoret_model_cells
npm install --prefix .cache/nakuru-3d --no-save --package-lock=false \
  --no-audit --no-fund three@0.180.0
python tools/build_city_models.py --city eldoret --output data/generated/eldoret_models_v1
python tools/serve_city_models.py --port 8081 --directory data/generated/eldoret_models_v1
```

Builds deliberately refuse existing output directories; choose a new path for
rebuilds. Full generated catalogs/models/dependencies stay ignored. Local Three.js
assets and its MIT license are copied into the generated viewer; browser URLs
are relative and no external CDN/map services are required.

Validation observed this pass:

- Full Python suite: **403 tests PASS, 11 optional raw-source reproduction skips**.
- Model tests extended to Eldoret profile and source-frame preservation; existing
  whole-ring, city mismatch, incomplete relation and grade deferral tests pass.
- Source surface-family tests and JavaScript syntax/diff checks pass.
- Actual software-Chromium WebGL smoke passes: initial view **9 tiles, 1,290
  building models, 24,734 rendered triangles, 23 draw calls**. These are one-view
  observations, not whole-city/FPS performance claims.
- Source picking, repeated height toggles, central/south/top views and 390×844
  mobile layout pass. No positive-path console errors or external requests.
- Corrupt tiles, cross-city receipt identity and incorrect source-frame origin
  are rejected without substitute geometry.

Run the optional shared smoke with compatible local Playwright/Chromium:

```sh
AURA_SOURCE_CITY=eldoret AURA_CITY_MODELS_URL=http://127.0.0.1:8081 \
  node tests/nakuru_models_browser_smoke.cjs
```

## Next

Refine actual Eldoret roofs/facades and terrain using source/reference evidence;
assemble relation polygons; validate grade-separated roads, road/junction surfaces
and the 66 restriction relations before runtime integration. Kakamega is the next
uploaded area, but its full county extract needs processing-budget review rather
than trimming source coverage to fit the existing retained-record importer.

## Reported preview error: city-switch cache hardening

The user reported an Eldoret error without the exact message. Server logs showed
the user's page fetching the Eldoret manifest but not the updated application
module, consistent with a cached pre-Eldoret viewer. This is evidence of a likely
cache issue, not a captured browser stack trace from the user's device.

A warm-cache regression using a **synthetic pre-Eldoret allowlist loader**
reproduced the city-identity rejection when switching to the actual Eldoret
manifest. The same browser context then loaded real Eldoret models successfully
with the fix:

- Generated HTML imports a content-fingerprinted application module, whose URL
  also changes when its fingerprinted material dependency changes.
- The viewer requests the manifest with `cache: no-store`, and tile URLs include
  their SHA-256 as well as retaining byte/hash verification. Integrity/identity
  gates were not disabled to conceal the problem.
- `tools/serve_city_models.py` sends `Cache-Control: no-store` and ignores stale
  conditional-cache headers instead of returning a previous-build 304 response.
- Eldoret was reopened on a fresh live-preview origin (port 8083), and the old
  preview server was stopped. Model/source data and their recorded index hashes
  did not change; only presentation assets/serving were refreshed.

`tests/test_city_preview_cache.py` checks deterministic/changing asset URLs,
material dependency fingerprints, no-store headers, JavaScript MIME and rejection
of stale conditional responses. Full Python discovery after the fix:
**405 tests PASS, 11 optional raw-source skips**. Actual Eldoret desktop/mobile
WebGL smoke and the new `tests/source_city_cache_browser_smoke.cjs` warm-cache
regression both pass. The original source-ID, checksum and wrong-city/frame
negative tests still pass. User confirmation of their specific error is pending;
if it persists, obtain the exact message rather than assume this explains every
possible device/WebGL failure.

For the refreshed local server, use `--port 8083` and point
`AURA_CITY_MODELS_URL=http://127.0.0.1:8083` at it when running either browser smoke.
