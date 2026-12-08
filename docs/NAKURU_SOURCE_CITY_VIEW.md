# Nakuru source-city construction study

Nakuru is now available in the shared tiled source viewer, with the same natural presentation, building search, whole-extract road search, menu dropdowns, mapped detail layers and sky controls as Nairobi. Mombasa's partial-map experiment is paused; no complete Mombasa dataset has been substituted or claimed.

## Source and scope

The source is the existing pinned BBBike/OpenStreetMap Nakuru gzip from `devTechs001/maps-data` commit `b77d139402c07478f64ae7834c24e3e8b9c76953`, not the smaller JSON mirror. Its original receipt remains unchanged at `data/sources/nakuru_bbbike.json`.

- Archive: 15,090,803 bytes; SHA-256 `079e398d89bda54068cf1a0379c65c3074e8d5f13984ad53e89d769c73051b25`.
- Whole XML: 877,192 nodes, 174,899 ways and 183 relations.
- Requested core bbox: west/east 36.033–36.211, south/north −0.427–−0.192. This is not an administrative boundary or proof of complete city/county coverage.
- Outlying referenced geometry is retained, not clipped to a local-world radius. Some source references extend almost 70 km from the original frame. Missing relation members remain limitations.
- Snapshot date remains unknown. Element edit dates are not a map snapshot or proof of current conditions.

The on-screen notice explicitly says **Nakuru city-area extract, not all Nakuru County**. “Whole source” means the entire supplied extract is conserved, not every real-world building or road exists in the data.

The new compact receipt `data/sources/nakuru_source_view.json` binds the verified disk catalog and model manifest/verification digests. The large original archive, SQLite catalog, models, screenshots and tooling dependencies stay ignored.

## Built and verified

| Output | Count |
| --- | ---: |
| Whole simple building-ring models | 163,852 |
| Building relation-member deferrals | 9 |
| Model owner tiles (2 km) | 228 |
| Rendered original-node road fragments | 8,620 |
| Represented original road edges | 52,752 |
| Distinct searchable rendered road ways | 7,318 |
| Grade-separated source ways deferred | 24 |
| Building focus index entries (named/source-height) | 212 |
| Named source-place destinations | 504 |
| Mapped detail records | 7,552 |

Details comprise 804 waterways, 291 utilities, 504 places, 470 trees, 5,271 lamps, 46 water plans, 59 openings, 84 cover/green plans and 23 boundaries. One nonsimple detail polygon and 2,149 unresolved-grade details remain deferred. These counts are source-rendering records, not surveyed inventories or operational infrastructure claims.

Building heights: 163,823 use the labelled 9.6 m default, 25 use 3.2 m per source-tagged level, and four use unverified source height tags. Whole footprints, original tags and height provenance are retained. Facade/roof patterns, missing dimensions, ground and vegetation forms are illustrative.

The small named-label selection reads exact retained names from six source IDs: Westside Mall, Gate House, Hotel Merica, County Government of Nakuru, Hyrax Hill Museum and Old Town Hall. No guessed landmark geometry or replacement names are added. Gate House's 19.2 m display height is a source-level estimate, not a measured height.

Bridge decks, interchanges, terrain, relation-based water banks/buildings, complete junction engineering, routing/collision and current construction-site status are not implemented. All construction/navigation readiness flags remain false. The Roads grade-review dropdown now lists all 24 deferred source ways as camera-only destinations. A whole-catalog scan found zero construction-tagged highway ways; this does not establish that no construction currently exists. The construction overlay is disabled for this empty set, and Nairobi evidence is not relabelled as Nakuru evidence.

## Restore and run

Install the viewer's pinned Three.js package, fetch the original archive through GitHub, then build:

```sh
npm install --prefix .cache/natural-view --no-audit --no-fund three@0.180.0
mkdir -p data/raw/nakuru
gh api repos/devTechs001/maps-data/git/blobs/0e7e0e9fd913364f020bade41a28548b2be3d9a8 \
  -H 'Accept: application/vnd.github.raw+json' > data/raw/nakuru/nakuru.osm.gz
python3 tools/build_nakuru_source_view.py
python3 tools/serve_city_models.py --directory data/generated/nakuru_source_models_v1 --port 8082
```

The builder checks archive hash/size, parses every source record into a bounded SQLite catalog, then verifies every serialized building, road edge, mapped detail, index anchor and tile against it. With the committed receipt already present, a fresh rebuild must reproduce its digests; the receipt is never silently overwritten.

If the build already exists, verify and refresh only application assets instead:

```sh
python3 tools/build_nakuru_source_view.py --check
```

Existing catalogs/models are not overwritten. To experiment with alternate output paths, use `--catalog`, `--output` and `--receipt` explicitly, keeping reference outputs intact.

The native application additionally serves `/nakuru-map/` (alias `/nakuru`) using `AURA_NAKURU_MAP_DIR` or the default generated pack. Its source-city chooser points the Nakuru entry to this source view, and `AURA_START_VIEW=nakuru` selects it. Nairobi remains the default baseline; the map-independent native vehicle backend still needs its existing georeferenced adapter to start, so the standalone Python source-view server is the minimal preview path. No 163,852-building native driving integration is implied.

## Validation

- `python3 -m unittest discover -s tests -p 'test_*.py'`: 452 tests passed, five skipped.
- Native preview built successfully; `aura_tests`: 317 tests, zero failures.
- `python3 tools/build_nakuru_source_view.py --check`: whole-source serialized conservation and road-review source equality passed.
- `python3 tools/build_nakuru_road_review.py --check` and `node tests/nakuru_road_review_tests.mjs`: all 24 original reference sequences/tags/anchors retained, source identity/grade/count validation and zero construction-tagged highway ways confirmed.
- `tests/nakuru_source_view_browser_smoke.cjs`: actual pinned Nakuru WebGL preview passed named-building/source evidence, distant-road loading, mapped waterway inspection, six source labels, coverage notice, reduced-motion/cloud controls, the 24-way grade-review selector, camera/source evidence, absence of deferred ways from loaded road geometry, empty-selection clearing, mobile bounds and no browser/GLSL errors.
- Browser audit/screenshots: ignored `data/generated/nakuru-source-view-audit/`.

To reproduce the browser test, set `AURA_PLAYWRIGHT_MODULE` and `AURA_CHROMIUM_EXECUTABLE` for your local browser environment, then run `node tests/nakuru_source_view_browser_smoke.cjs` against port 8082, or override `AURA_NAKURU_MAP_URL`.


## Road-grade review

**Roads → Unresolved bridges & road grades** provides 24 original source ways, including source-named Old Nairobi Road and Nairobi-Nakuru Road fragments. Selecting a record frames its retained middle source node and displays the exact original tags, way link and number of original node references. It does not add any mesh, outline, deck/ramp estimate or geographic connection. The panel explains the missing engineering evidence instead of presenting the gap as completed work.

`data/sources/nakuru_road_review.json` is a compact, reproducible source-review sidecar generated by `tools/build_nakuru_road_review.py`. The builder verifies the pinned catalog, scans every highway-tagged way and retains exact original references and tags for grade-deferred ways. The shared viewer versions this JSON by its content hash, checks it against Nakuru's receipt and compiler omission count at load time, and fails closed if validation fails. The Nakuru build/check command also rechecks it against the actual catalog before staging. Changing the review invalidates the viewer entry URL without changing any geometry or material assets.

A separate count covers construction-tagged highway ways across the entire extract, not building-construction tags. The observed count is zero, which is historical source evidence only—not proof about current works, closures, completion or site safety. Selecting another road/building/place or navigation view clears the grade-review selection to avoid stale evidence.

## Road surface continuation

The subsequent [Nakuru road-bend finish](NAKURU_ROAD_FINISH.md) records the Nairobi PRs reviewed before implementation and the bounded, reversible visual surface additions. It retains the original road generator and all source/model receipts; physical grades, bridge reconstruction and navigation remain deferred. Its dedicated WebGL/toggle/mobile tests and the full Nakuru navigation/source-evidence browser regression passed.


## Vegetation, street lamps and bumps

See [Nakuru landscape controls and provenance](NAKURU_LANDSCAPE.md). Sky now provides vegetation/forest switches and whole-extract cover/tree/lamp/calming search. It retains all 84 existing cover polygons (18 forest/wood), 470 mapped tree nodes and 5,271 lamp anchors, including support for explicit 1 m lamp heights. A source-bound sidecar adds 126 calming features: 106 source-aligned illustrative forms and 20 references. Large cover polygons can retain their distant owner tile when the camera is near/interior to their bounds. No guessed forest trees, surveyed bump dimensions, collision or operating-status claims are introduced; pinned model receipts remain unchanged.


## Camera, paths and supported furnishing pass

[Shared source-city controls](SOURCE_CITY_FURNISHING.md) add street-eye/elevated/plan/selected-building cameras and dedicated browsing/highlight for the 269 rendered path-class ways. Source anchors support 2 bench and 8 bin illustrative forms; bus-stop, crossing and drinking-water points stay reference symbols, not invented signs/fountains/paint. Boundary frames follow mapped wall/fence ways with estimated vertical extent. Original building footprints/heights and all pinned source receipts remain unchanged. Full surveyed roofs, terrain, relations, infrastructure operation, collision and routing are not claimed complete.

The next city is [Eldoret](ELDORET_SOURCE_CITY_VIEW.md), now built as a separate whole-extract source view using these shared presentation controls.
