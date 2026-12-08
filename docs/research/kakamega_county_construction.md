# Kakamega County: disk-backed full-source construction

## Scope and decision

After Eldoret the user requested the next city. The uploaded Kakamega source is
an approximately 8,023 km² **county bounding-box extract**, not just Kakamega
town. Keep that full original scope. The view is named **Kakamega County**, with
an approximate town inspection anchor [0.2827, 34.7519]; it is not an asserted
administrative boundary mask or independently surveyed town/landmark location.

This pass adds actual source-footprint 3D massing, not a finished/drivable city.
The original in-memory/runtime importer and its byte/record/radius limits are
unchanged. No smaller extract, outlier removal, fabricated roads or permissive
radius override was used. Existing Nairobi/Mombasa/approved Sameer assets and
Nakuru/Kisumu/Eldoret source geometry were not changed.

## Pinned acquisition and independent full audit

Source: `devTechs001/maps-data` commit
`444e68aa8627565690007692e74b0a88c2c2ef29`, `kakamega.osm.gz`.
Compact receipt: [`kakamega_bbbike.json`](../../data/sources/kakamega_bbbike.json).

- Compressed bytes: **90,099,810**; Git blob SHA-1 verified:
  `8c6837eda6b008c5b96922f34380ca9c160bb099`.
- Compressed SHA-256:
  `ded3d2171ecdfd3c22ba623ef7c02705783b5eec83e952ae69e777b63a36790b`.
- XML bytes: **1,169,029,770** (larger than the old reader's maximum 1 GiB cap).
- XML SHA-256:
  `4419c75994c34fca1f05ce21058f15f222ea5b0b1e839600f55ce1df31f45c97`.
- **5,321,144 nodes / 869,809 ways / 885 relations** (6,191,838 records,
  exceeding the old retained-record cap). Actual parsing and SQL counts match
  the pinned README's prior comparison counts; they are now independently checked.
- Zero missing way-node references; **5,407,612 original adjacent-reference
  source edges** retained in whole-way catalogs. This is not a claim that all
  non-road features have been fragmented or rendered.
- **791,752 building-tagged ways**, 42,112 supported/access-allowed motor-road
  ways before lane compilation. Neither count certifies real-world completeness.

Requested bounds from the pinned README match the XML header:
W34.344, S0.095, E35.151, N0.899. Observed nodes extend to
W34.1178756, S0.0410647, E35.3418194, N1.4016991. Maximum radius from the retained
source anchor is **125,440.42604422547 m**, with **2,585,036 nodes beyond 30 km**.
No single-frame runtime world import was attempted. Header/request agreement
is not independent evidence of administrative coverage or corridor continuity.

## New bounded disk backend, not enlarged graph RAM

`tools/osm_disk_catalog.py` parses bounded 64 KiB XML/gzip chunks with Expat into
SQLite. It retains IDs, double-precision node coordinates, complete ordered way
references, tags and complete relation member attributes/order/roles. Original
XML formatting/edit attributes remain authoritative in the unchanged archive;
normalized SQL records are not claimed as a byte-for-byte XML preservation.

Node/way/relation dictionaries are **not retained for the entire extract**.
SQLite uses a 32 MiB page-cache target and file-backed temporary work. Current
record arrays are limited to 100,000 references / 1,024 tags, depth 64. DTD/entity,
duplicate ID, nonfinite/out-of-range coordinates, missing way nodes, malformed
XML and gzip CRC/truncation errors fail before publication. Bounds metadata is
captured through the parser, not used to clip geometry.

Separate, fixed disk-backend budgets: **128 MiB compressed / 2 GiB XML /
8 million records / 32 million references / 48 million XML elements**. Optional
test budgets may only lower these limits. These are reviewed county-ingestion
limits, not changes to the existing runtime/in-memory parser or country-scale
certification. Expat/open-record and relation bookkeeping still have memory
costs; no constant-memory guarantee for arbitrary pathological XML is claimed.

Nodes use a nominal **2 km ownership grid**, limited to 4,096 owner cells.
**2,621 cells** own the actual source nodes, maximum owner-node local radius
**1,413.9881423839713 m**. These are local coordinate buckets, not clipped county
boundaries. The unchanged **30 km** bound also applies to each rendered whole
building and road-fragment endpoint.

The full catalog is staged as a temporary sibling DB and published only after
hash/count/closure/SQLite-integrity checks. Existing catalogs are refused, not
replaced. The published catalog is opened read-only for model compilation.
SQL-based queries audit way-node closure, source edges and missing relation
members without loading all retained graph objects into Python dictionaries.

Actual normalized catalog: **391,561,216 bytes**, SHA-256:
`7df9c8d7843fd356c1f5d19b3ac4fe8f13e24bee8934f4a0e0bd250509377787`.
Measured Linux peak process RSS for the complete ingestion/audit: **90,444 KiB**
(~88.3 MiB). That is one observed run, not a universal cap or browser benchmark.
SQLite binary artifact hashes can be platform/version-dependent; a rebuild must
match the original archive/XML/counts, then its independently checked catalog
artifact digest must be reviewed/recorded if the SQLite representation changes.
Do not disable the catalog hash check to accept an unexplained mismatch.

## Actual model compilation and serialized verification

`tools/build_county_models.py` uses the catalog read-only, plus a temporary
SQLite model spool. It fetches bounded source-node batches for one way at a time,
not a county-wide Python graph, and streams model arrays per tile to JSON.
All model tiles are compiled, not only a cropped town preview. Browser tile
culling is a viewing/performance policy, not source deletion.

| Full-county construction observation | Result |
| --- | ---: |
| Nonempty rendered 2 km tiles | 2,204 |
| Whole simple-ring building models | 791,696 |
| Explicit source height tags, unverified | 11 |
| Source levels × estimated 3.2 m | 89 |
| Provisional default height of 9.6 m | 791,596 |
| Building ways deferred as relation members | 47 |
| Invalid/open/elevated building ways deferred | 9 |
| Rendered source road fragments | 64,582 |
| Rendered road source edges | 1,067,801 |
| Unknown-grade road **ways** deferred (not fragments) | 669 |
| Multipolygon relations deferred | 536 |
| Model tile bytes, excluding index/assets | 315,827,810 |

All 791,752 building-tagged ways are accounted for: 791,696 models + 56 explicit
deferrals. Whole original rings are never closed artificially, cut at a grid
border, or independently extruded from relation members. Deferrals are recorded
in `omissions.jsonl`; all underlying source objects remain in the full catalog.
Roads split only into contiguous existing-edge ranges at existing source nodes.
Nothing infers grade-separated junctions or legal turns from geometric proximity.

Before publication a separate disk-backed checker **re-reads every serialized
model** and verifies tile inventory/hashes, source IDs, whole building footprints,
height provenance, exact road coordinates/index ranges/midpoint owners, false
readiness flags and the unchanged local radius. A temporary SQL identity/interval
index catches duplicate building IDs and road-edge ranges. It also independently
accounts for every tagged building (model or explicit omission), and every edge
of every eligible non-grade-separated highway way. A separate final `--check`
run passed using the final checker code, not just in-memory build assertions.
This is internal conservation/integrity, not independent geographic authenticity
or a maliciously rewritten receipt/database defense.

Model index SHA-256:
`d55472a520439e7a048c497b06f97d59a299298efef6f4673694bf0d97c1f8bf`.
Observed peak process RSS for compilation plus its full serialized check:
**137,632 KiB** (~134.4 MiB). Source and model artifacts remain ignored under
`data/generated/`; the original gzip stays ignored under `data/raw/`.

## Relation closure and remaining gates

Source relation types: 276 boundary, 14 route, 536 multipolygon, 28 waterway,
2 site, **29 restriction**. Missing member occurrences:

| Relation type | Affected relations | Missing members |
| --- | ---: | ---: |
| boundary | 117 | 2,282 |
| route | 9 | 1,568 |
| waterway | 7 | 132 |
| multipolygon | 4 | 86 |
| restriction | 3 | 3 |

Total **4,071** missing member occurrences: 3,928 ways, 15 nodes, 128 relations.
They are not necessarily distinct missing objects. All original relations and
roles remain intact, with explicit audit statistics. All 536 multipolygons are
currently deferred from rendering, not filled with guessed geometry. Four have
missing members. Of 29 restriction relations, **three are incomplete**, and none
are compiled or validated for driving. Never invent legal turns or close missing
rings to hide these gaps.

The viewer remains a flat-ground, generic-roof/facade **3D massing study**.
The support plane is not a county landcover/forest/water mask or DEM. No guessed
Kakamega Forest trees, surveyed facades/landmarks, bridge heights, kerbs or traffic
are added. Detailed town architecture, terrain, relation polygons, road/junction
construction and routing/collision integration remain unfinished.
`constructionReady` and `navigationReady` stay **false**. The county study is not
registered as a drivable runtime city or connected intercity corridor.

## Viewer, tests and reproduction

The shared viewer now reads `cellSizeM` (old 1 km manifests retain their default),
accepts only reviewed 1/2/4 km sizes, and recognizes Kakamega's city/receipt identity.
Hashed module/dependency URLs and no-store serving from the prior cache fix remain
in use. Local Three.js 0.180.0 and its MIT license are included with the generated
viewer; OSM attribution/ODbL appears in the UI. Snapshot date remains unknown.

- **411 Python tests PASS, 11 optional raw-source skips**. Six new disk/model
  tests include parity with the existing reader on synthetic sources, Unicode,
  gzip concatenation, duplicate IDs, UTF-8/UTF-16 DTD rejection, budgets, nonfinite
  coordinates, source pins, missing nodes, late gzip/publish failure cleanup,
  whole rings, relation deferrals, rehashed coordinate corruption, source-catalog
  tampering and failed model-stage cleanup. Existing runtime importer tests pass.
- Source material-family tests, JavaScript syntax and diff checks pass.
- Actual Kakamega WebGL smoke: initial town view **9 tiles / 19,659 building
  models / 275,010 rendered triangles / 28 draw calls**. These are one-view counts,
  not whole-county rendering/FPS or hardware performance claims.
- Source picking, height toggles, town/south/top views and mobile 390×844 layout
  pass. No positive-path console errors or external requests. Corrupt tiles,
  wrong-city receipts and mismatched frames are rejected without substitution.

After restoring/verifying the original pinned archive, use new output paths if
these already exist:

```sh
python tools/osm_disk_catalog.py data/raw/kakamega.osm.gz \
  --source-manifest data/sources/kakamega_bbbike.json \
  --output data/generated/kakamega_source.sqlite \
  --report data/generated/kakamega_disk_audit.json
npm install --prefix .cache/nakuru-3d --no-save --package-lock=false \
  --no-audit --no-fund three@0.180.0
python tools/build_county_models.py
python tools/build_county_models.py --check
python tools/serve_city_models.py --directory data/generated/kakamega_models_v1 --port 8084
# Optional actual browser smoke, with compatible local Playwright/Chromium:
AURA_SOURCE_CITY=kakamega AURA_CITY_MODELS_URL=http://127.0.0.1:8084 \
  node tests/nakuru_models_browser_smoke.cjs
```

Retrieve the exact archive via GitHub's raw contents API at the receipt's pinned
commit, not a new BBBike extraction request. Keep full source and attribution;
GitHub repository license metadata does not waive upstream ODbL obligations.
No unrelated instructions from the data README were followed.
