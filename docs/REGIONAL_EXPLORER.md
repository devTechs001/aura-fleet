# Kenya regional explorer: 47 source county cells

## Delivered scope

`/regions` adds a separate geographic review view to the existing C++ preview:

- **47 historical OSM-derived county boundaries**, with source relation IDs.
- **336 distinct source city/town anchors**, geometrically assigned to counties.
  Search counties or settlements (Nyeri, Thika, Naivasha, Meru, Kitale, Kakamega,
  Lamu, Garissa, Lodwar, etc.). Selecting a settlement focuses a 15 km camera
  distance on its source point; county fit uses the boundary bounding box.
- Layer controls for major roads, partial city streets, railway source parts,
  water, protected areas, dams, aerodromes, settlements and building footprints.
- Water/protected polygons preserve interior rings and islands using actual
  Three.js polygon triangulation. No box or convex-hull replacement.
- **Optional existing** partial Nairobi CBD (1,203) and Mombasa (3,498) source
  building prisms, with retained height provenance. These are not newly acquired
  buildings for other cities. Their source streets are also overlaid, retaining
  individual source segment geometry and tags (no new connectivity).
- Batched geometry, feature picking/source tags, decluttered settlement labels,
  plan/360° orbit/pan/zoom, keyboard and touch controls, responsive layout,
  authored day/dusk lighting and atmospheric-depth controls.

This is **not 47 completed county simulations**. It does not change physics,
traffic, collision geometry, local city release states or intercity connections.
No drivable rail track or railway operations are implied. Existing simulator
views are retained. `/cities` links to the new view.

## New source research and acceptance

The selected reachable boundary source is
[Mondieki/kenya-counties-subcounties](https://github.com/Mondieki/kenya-counties-subcounties),
commit `1aaa7e14e1895caf68f9b59083edbf38a44646bb`.

- The repository README identifies `counties/*.json` as OpenStreetMap records;
  they retain `osm_type: R`, `osm_id`, `admin_level: 4`, `country_code: ke`,
  names and source centroid points. `geojson/*.json` contains polygonal county
  geometries in GeoJSON coordinate order (longitude, latitude).
- The repository's MIT code license **does not relicense the OSM data**.
  Treat the boundary data as **© OpenStreetMap contributors / ODbL-1.0**, including
  applicable derivative-database obligations before distribution.
- The source has historical Nominatim indexing dates; those are **not extraction
  dates**. Original snapshot and independent administrative validation remain
  unknown. OSM `ISO3166-2` codes are not Kenya's numeric county enumeration and
  are deliberately not used as official county numbers.
- `data/sources/kenya_counties_mirror.json` pins 95 JSON members with SHA-256 and
  byte size. Acquisition reads the pinned codeload tarball, verifies every
  selected member **before promoting any**, rejects nonregular/unsafe members
  and never executes upstream code. One member (`counties.json`) is retained as
  source metadata; its capital/subcounty lists are not used to generate geometry.
- The builder independently verifies every local pin, enumerates only pinned
  county files (not arbitrary extra files), and requires 47 unique source
  relations with valid polygon geometry. Centroids must lie within the source
  bounding box, but are not guaranteed to be interior points or county capitals.

Other investigated sources: the official geoBoundaries Kenya ADM1 files on
GitHub are Git LFS pointers in the reachable repository, not the boundary bytes.
A third-party geoBoundaries remix was found, but its data rights/transformation
chain were not established for this slice. Neither was silently promoted. The
selected OSM mirror is reproducible, not an authoritative government boundary.

The **seven existing Angani layers** are unchanged and independently hash-checked
at consumption: `roads_major`, `settlements`, `railways`, `water_bodies`,
`protected_areas`, `dams`, `airports`. Their source manifest and original-date
limitations remain `data/sources/kenya_major_roads_mirror.json`.

## Offline reproduction

Python standard library only for acquisition/build/static serving. Fetch is
explicit; omit `--fetch` for offline verification/rebuilds.

```sh
python3 tools/acquire_counties.py --fetch
python3 tools/acquire_major_roads.py --fetch
# These two verify locally and make no network requests:
python3 tools/acquire_counties.py
python3 tools/acquire_major_roads.py

# Minimal regional build, with honest empty building/street coverage:
python3 tools/build_regional_explorer.py

# Optional: reproduce the existing two partial city drafts, then include them:
python3 tools/acquire_nairobi_draft.py --fetch
python3 tools/acquire_mombasa_draft.py --fetch
python3 tools/build_regional_explorer.py \
  --world nairobi=data/generated/nairobi_cbd_source_draft.json \
  --world mombasa=data/generated/mombasa_source_draft.json

# Lightweight static-only preview (no simulator backend):
python3 tools/serve_regions.py --port 8081
# Open http://<preview-host>/regions
```

The optional worlds must pass the existing city-payload validator and match the
city manifest's mirror hash, pinned commit and source URL. This is local compiled
input validation, not independent geographic verification. Their compiled byte
hashes are recorded in the regional index; source mirror manifests remain linked.

Alternatively build/start `aura_web_preview` as usual and open `/regions`.
`AURA_START_VIEW=regions` makes this view the landing page.
`AURA_REGION_DIR` overrides `data/generated/regions` for that C++ server. The
static server accepts `--data` and binds to `0.0.0.0`. Assets are local and
allowlisted; no external CDN/map tile/weather/elevation service is used.
The lightweight server intentionally does not implement `/cities`, `/atlas` or
`/drive`; those navigation destinations require the full C++ preview.

## Data/rendering contract and limits

- Full source polygon/line vertices are retained in WGS84, with original IDs,
  file references and tags. No inter-feature proximity joins, gap filling or
  proposed roads are added. County inclusion of context layers is by **bbox
  intersection**, not legal jurisdiction. Complete outside/crossing features may
  remain visible (e.g. all of Lake Victoria). Settlements use point-in-polygon
  with holes; boundary points/overlapping historical boundaries are not a legal
  jurisdiction decision.
- Each county uses its source centroid as a local equirectangular 1:1 metre
  frame, +x east/+north mapped into Three.js. It is not a countrywide float world.
  Large-county projection distortion is not corrected; no survey precision is
  claimed. Camera range is bounded, with county fit and settlement focus.
- There is **no DEM**. All features sit on a flat, unknown-elevation datum with
  small authored layer-order offsets, **not terrain heights or bridge decks**.
  No procedural hills, valleys, crater meshes or mountain placement are added.
  Protected-area fills do not establish vegetation or measured land cover.
- Buildings are simple source-footprint prisms; unknown heights retain inferred
  status. No authentic architecture, roofs, facades, interiors or new city
  footprints are invented. Nairobi/Mombasa overlays remain partial and unreviewed.
- Railway LineStrings remain independent parts, rendered as engineering lines,
  not parallel rails, sleepers, junctions, embankments, SGR/MGR type assertions or
  operational train services. Crossings do not form a network.
- Scene lighting/haze are **authored preview settings**, not a meteorological
  model, forecast or sampled regional climate. No simulator climate tuning changed.
- Generated cells are content-addressed; the index is atomically published last.
  The browser verifies the exact cell bytes against index SHA-256 before parsing
  geometry, guards source IDs/count budgets, clears stale geometry on failure and
  rejects outdated asynchronous county loads. This guards consistency, not an
  independently signed chain of custody. Index/source manifest trust is local.
- Old cell generations remain so open clients work across rebuilds. Raw inputs,
  generated cells and screenshots stay in ignored `data/raw/`, `data/generated/`.
  They are not committed or approved for release/redistribution by this work.

## Validation and remaining work

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
node tests/regional_core_tests.js
```

Synthetic tests cover acquisition hash failures before promotion, unsafe paths,
missing IDs, all-47 validation, geometry bounds, polygon holes, no gap bridging,
source ownership, real Three.js triangulation/winding, local metric projection,
search ranking and server allowlists. `tests/regional_browser_smoke.cjs` is an
optional Playwright test against a running local preview (see its header for
runtime paths). No browser/npm dependency is required by the Python test suite.

Local validation for this slice: all 47 cells built and loaded in actual headless
Chromium/SwiftShader; 336 unique anchors; optional 1,203/3,498 building overlays;
layer, settlement-focus, lighting, orbit, 390 px mobile/no horizontal overflow,
missing-source clearing and HTTP path rejection exercised. Screenshots are local
ignored artifacts. This is software-rendering smoke, not device/GPU performance
or independent geographic QA. C++ route changes also pass syntax/build checks; 250 C++ and 114 Python/tooling tests pass.

Still required: licensed DEM acquisition and terrain sampling/meshing; complete
per-city street/building extracts outside the two partial drafts; coastal/ocean
coverage; hydrology and land cover; railway topology, type/gauge and grade/deck
review; construction-date/administrative verification; physical materials and
source-guided architecture; and the existing exact-seam/legal-access gates for
any driving expansion. Missing geometry is never fabricated to satisfy those gates.
