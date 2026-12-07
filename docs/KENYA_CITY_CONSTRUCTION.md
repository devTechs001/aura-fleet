# Kenya city construction — Mombasa source draft

## Weather and environment refinement (batch43)

The existing driving preview gains ground-clipped variable rain with bounded local
impacts, broken wet-road sheen, damp mineral-wall/pole finishes and wet foliage.
These are **presentation only**, driven by simulation moisture; no new grip,
terrain, route, source building or tree location is created. Lightning remains
stochastic, opt-in and reduced-motion safe. Roof/deck rain occlusion is not modeled.

Existing mapped/source-aware street trees retain their envelopes. Generic game
vegetation gains phased, damped wind where used. Existing flyover rendering and
the explicitly **unplaced engineering kit** gain filtered concrete finish; no
missing mapped flyovers or new ramps have been invented.

The current `/road-lab` and `/streetscape-lab` moisture controls exercise shared
materials. These are existing separate demonstrators, not surveyed roads or a new
city inventory. Research, exact scope and validation are recorded in
[the environment43 ledger](research/environment_realism_43.md).

## Mombasa coastal polish (batch42)

`/mombasa` keeps its source-derived street-eye/aerial scene and gains a
**generic illustrative** split-shutter finish on a deterministic subset of
low-rise buildings (at most 16 m). This is not an Old Town boundary or an
identification of historic buildings; source rings, heights, roads and palms
are unchanged. No measured elevations or contemporary paint survey is claimed.

The coastal architecture link opens the shared 3D lab:

- `/architecture-studies?model=swahili` — original coastal townhouse with timber
  balcony/brackets, split shutters, geometric door panels and baraza benches.
- `/architecture-studies?model=tusks` — four tapered, crossing aluminium forms.
- `/architecture-studies?model=fortjesus` — angular ramparts, battered skirts,
  open courtyard and small lookout; **not a surveyed fort plan**.

These are isolated, labelled **proportional studies**, never replacements for
map parcels, verified clearances or navigation. Three Tusks source points do
not establish four bases; no Fort Jesus source footprint was acquired. Both
city links and the lab return/research links follow the selected city. Nairobi's
five existing studies and the approved Sameer remain unchanged.

Research, implementation boundaries and validation: [batch42 ledger](research/mombasa_architecture_42.md)
(served at `/coastal-landmarks-research`). All textures/geometry are original;
reference photographs are not redistributed.

## Natural architectural finish — both cities (batch39)

**`/mombasa` and `/nairobi`** now share the full-screen street-eye/aerial viewer.
The top city links switch between them; `/cities?city=nairobi` and
`/cities?city=mombasa` retain the engineering layout with the same new building
materials. Use `AURA_START_VIEW=nairobi-city` to opt into Nairobi at the preview
root, or retain `AURA_START_VIEW=mombasa` for Mombasa. Neither changes the driving
world or default simulator startup.

Both cities receive eight restrained facade tones, four roof tones and three
**generic illustrative** architectural families: punched plaster windows,
stone-toned bays and commercial-style glazing. Frames, inset-looking reveals,
mullions, sills, floor/coping bands, plaster grain and restrained weathering are
shader-only. The source prism positions, normals, footprints and heights remain
unchanged. Where the compiler records original source levels, floor rhythms
respect that count; other rhythms are artistic defaults, not observed storeys.

Roads gain metric aggregate and edge-dust/roughness variation, without invented
potholes, lane markings, drains or connections. Existing known/unknown surface
profiles and Nairobi wetness controls retain their original meaning. The shared
road shader also improves grain in the driving preview; its building/landmark
models, physics, data, vehicle world and approved Sameer remain untouched.

Daylight is rebalanced and street-eye mode uses one bounded 1024px local shadow
map from the original source prisms. Shadow height accuracy is only as good as
the existing inferred/unverified heights. Aerial mode avoids that local shadow
patch. The matte reference plane is still nonphysical—not surveyed terrain or
land cover. No new source imagery or facade elevations have been acquired.

Nairobi camera cuts use only accepted original whole parts of Kenyatta Avenue,
Moi Avenue, Haile Selassie Avenue and Tom Mboya Street. As in Mombasa, these are
**not connected navigation routes or public-access directions**.

See [batch39 scope, source limitations and validation](research/city_architecture_39.md).

## Immersive Mombasa scene (batch38)

Open **`/mombasa`** for a full-viewport, street-eye presentation rather than the
engineering layout. The preview can open it by default with
`AURA_START_VIEW=mombasa ./build/aura_web_preview` (or that environment setting
with `python tools/run_preview.py`). `/cities` remains the engineering inspector;
`/drive` remains the unchanged running simulation.

- Choose Moi Avenue, Digo Road, Nkrumah Road or Jomo Kenyatta Avenue. Each camera
  destination is one previously accepted original source way, **not an assembled
  route or a public walking direction**. Changing streets is a camera cut.
- Drag/touch to look. Focus the canvas and hold W/S or ↑/↓, or hold the on-screen
  forward/back buttons, to move the camera at 1.6 m/s. It stops at original source
  endpoints; the position slider is a deliberate camera seek on that same part.
- Street eye is 1.75 m above the illustrative flat datum; **Aerial orbit** restores
  the existing orbit controls. **Inspect source** opens the original source drawer.
- Warm palette, shader-only generic windows, sky/fog and a flat reference ground
  are illustrative appearance. All Mombasa building heights remain inferred.
  This is a partial source-based scene, **not a photoreal/current digital twin**.
- No new source map, city joins, bridge/tunnel decks, landmark models, pathways,
  drainage, traffic or simulation collisions were added. Earlier exclusions,
  utilities, artistic palms and bounded source water plans are preserved.
- `?street=way%2F31020469&mode=street` deep-links to the accepted Moi Avenue part;
  unknown IDs fall back to the first eligible displayed part, never invented
  geometry. `?mode=orbit` opens the corresponding aerial view.

See [batch38 research and validation](research/mombasa_scene_38.md).

## What is implemented

The existing C++ preview now serves `/cities`: a shared 360° construction viewer
for **partial Mombasa and Nairobi source extracts**. This extends the existing
OSM compiler, prism mesher, local metre frame and simulator; it is not a replacement
simulation or a procedurally invented city.

| Local draft | Source road ways | Directed segments | Runtime building prisms | Weak components (segment counts) |
|---|---:|---:|---:|---|
| Mombasa | 1,119 | 4,307 | 3,498 | 4,253 / 40 / 8 / 3 / 3 |
| Nairobi CBD | 581 | 1,720 | 1,203 | 14 components; largest 1,678 |

Mombasa covers a partial island / Makupa / Nyali-approach area, **not the full
county, port or north/south coast**. The raw file has 33,124 nodes, 5,034 ways and
68 relations, but not every way is a motor road or usable building. One building
ring is rejected rather than replaced with a box. All 3,498 accepted Mombasa
building heights are **inferred defaults** in this source, not observed heights.
The footprint shapes come from the source; architecture, roofs, interiors,
landmark identity and facade materials have not been reconstructed.

### Connected streets versus connected cities

- The local inspector follows the existing compiler's directed `next` graph.
  Each join must share the **exact OSM endpoint node ID** and agree in local XY
  within 1 cm. Nearby endpoints and plan crossings do not create links.
- Search/select a segment, **Set start**, select another, **Set end**, then
  **Inspect local source connection**. Breadth-first search finds the connection
  with the fewest source segments, **not a shortest, legal or recommended route**.
  A camera tour follows its source polyline at 20 m/s and stops at its end.
- No turn restrictions were provided in the Mombasa mirror. Source one-way and
  access filtering do not establish legal routing, bus access, turn geometry,
  signals, bridge clearance or operational port permission.
- **Intercity roads are NOT connected yet.** The catalog explicitly lists the
  Nairobi–Mombasa, Nairobi–Nakuru, Nakuru–Kisumu, Nakuru–Eldoret and
  Mombasa–Malindi acquisition/review corridors. In the **published city-network
  index** these keep `drivable: false` and `geometry: null` (that publisher does
  not yet carry intercity geometry). Separately, a **corridor skeleton** is now
  extracted from a pinned ODbL major-roads source and published to
  `data/generated/corridor_geometry.json` (see
  [Rift Valley & Western corridor research](research/rift_western_corridors.md)).
  Its six ordered fragment studies retain source gaps; neither its approximate
  `reaches` flag nor the catalog means those cities have connected road geometry.
- Nakuru, Kisumu, Eldoret and Malindi are covered by **corridor-fragment studies**
  but remain acquisition states, **not built maps** — selecting one in `/cities`
  still clears the city geometry and shows why it is empty. Their detailed street
  grids and building footprints are not yet sourced. The work does not claim their
  construction is complete.

Continuous licensed corridor extracts, source-node seam review, legal directions
and restrictions, elevation, bridge/ferry separation and independent geographic
QA are still necessary before through-driving. The catalog's review-area lists
are priorities, not evidence of an alignment or current road-project completion.

### Intercity corridor skeleton (Rift Valley & Western)

Nakuru, Kisumu and Eldoret now have **corridor-fragment studies and geographic
context maps** from pinned, SHA-256-verified ODbL OSM-derived Angani layers
(commit `81414c26…`). See [context map reproduction](CITY_CONTEXT_MAPS.md) and
[corridor research](research/rift_western_corridors.md).

The source does not provide the city street grids or building footprints.
The six studies include Kisumu–Eldoret via the authored Kakamega/Kapsabet review
sequence (127.2 km of selected source features, not a verified route distance).
All six pass approximate endpoint-proximity checks. **None is source-continuous.**
The earlier extractor concatenated fragments incorrectly; schema 2 now orients
edges correctly, preserves all source vertices and publishes `geometryParts`
with gaps, never invented straight-line joins. A `reaches` result is not a
continuous connection. These maps do not change `/cities` acquisition states or
make intercity driving available.

Reproduce:

```sh
python3 tools/acquire_major_roads.py --fetch     # pinned tarball, SHA-256 verified
python3 tools/extract_corridors.py              # -> data/generated/corridor_geometry.json
python3 tools/extract_corridors.py --check      # endpoint-proximity only; not continuity
```

Detailed **city maps** (Nakuru, Kisumu, Eldoret, Malindi) still require a complete
licensed road + building OSM extract per city — none was found on a reachable host.
Their manifests (`data/sources/{nakuru,kisumu,eldoret,malindi}_mirror.json`) are
in `awaiting-licensed-source`; `tools/acquire_city_draft.py` acquires any such
manifest the moment its `url`/`sha256`/`expectedCounts` are pinned (it fails closed
until then). Per‑city accuracy research is in
`docs/research/{nakuru,kisumu,eldoret}_world_research.md`.

## Reproduce

Python standard library only for acquisition/compiler/publication. Network use
requires the explicit `--fetch` flag. Each download is a single pinned data file
with SHA-256 verification **before replacing the local input**. No upstream
application code or assets are used.

```sh
python3 tools/acquire_mombasa_draft.py --fetch
python3 tools/acquire_nairobi_draft.py --fetch
python3 tools/build_city_network.py
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build -j 4
AURA_START_VIEW=cities \
  AURA_WORLD_FILE="$PWD/data/generated/mombasa_source_draft.json" \
  ./build/aura_web_preview
```

Open the live preview root or `/cities`. `/cities?city=nairobi` deep-links to
Nairobi. `/drive` remains the real simulator and `/survey` inspects its currently
loaded world. The selected Mombasa source world uses existing source-draft
safety defaults: **AI traffic count zero and autopilot disabled**. It remains an
unreviewed, flat engineering draft, not a safe or complete driving environment.

Changing cities in the viewer **does not change the running simulator world**.
The page names the running world. To drive a different local draft, restart the
preview with its `AURA_WORLD_FILE`. `/atlas` still uses the previous regional
inventory dataset and its separate unresolved-rights scope; no Mombasa geometry
has been falsely added to that inventory.

Offline rebuild with an already acquired input:

```sh
python3 tools/acquire_mombasa_draft.py --input data/raw/mombasa-mirror.json
python3 tools/build_city_network.py
```

Additional city construction outputs can be registered only for catalog city IDs:

```sh
python3 tools/build_city_network.py --world nakuru=/absolute/path/to/compiled-world.json
```

Supply a local, source-provenance-bearing output of the existing OSM compiler,
with a 1:1 metre east/north frame near the catalog city. A missing explicitly
selected file, wrong-city frame, dangling edge, malformed geometry, out-of-cell
position or exceeded budget is rejected. Registering a city does **not** make
intercity corridors drivable. Supporting reviewed through-corridor tiles and
cross-tile routing is a separate implementation gate, not an implicit proximity
join in this publisher.

`AURA_CITY_DIR` can point the server at another locally published view directory.
The browser fetches only relative same-origin endpoints. File serving permits
only bounded lowercase alphanumeric/hyphen `.json` basenames—no browser-selected
filesystem paths. `/cities`, `/cities.js`, `/cities.css`, `/city-core.js`,
`/city-data/index.json` and the content-addressed city files are served by the
existing server bound to `0.0.0.0`.

## Provenance, rights and storage

See [the Mombasa acquisition manifest](../data/sources/mombasa_mirror.json) and
[research notes](research/mombasa_city_expansion.md).

- Pinned third-party mirror: `Verdshy12/HOOD`, commit
  `f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557`, `data/routes/mombasa.json`.
- Raw file SHA-256:
  `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
- Treat the underlying OSM data as **© OpenStreetMap contributors / ODbL-1.0**,
  including applicable derivative database obligations; the mirror's application
  license has not been established and is not used to relicense map data.
- Original extraction timestamp/query and independent geographic verification
  are **unknown**. Individual OSM edit timestamps are not the extraction date.
  The daylight date `2026-12-03` is an authored scenario, not map currency.
- The JSON-to-XML adapter preserves node order, tags and relation members/roles.
  It refuses ways with missing nodes. The compiled Mombasa world retains the
  68 relation records under `geo.sourceRelations`; unsupported polygon buildings
  are not silently filled. Original source/XML remain available locally.
- Raw/intermediate/compiled geometry stays under ignored `data/raw/` and
  `data/generated/`. Only manifests, tools, authored plans, docs and synthetic
  regression tests are committed. This is not approval to redistribute a
  verified/official city map.

## Rendering and coordinate limits

Each city has its **own local origin**, avoiding countrywide low-precision float
coordinates or distortions masquerading as a continuous world. The construction
page has orbit/pan/zoom, keyboard and two-finger controls, city switching, search,
source selection, building/street toggles and connection tours. Buildings are
merged into one draw batch, with a separate street batch; the initial Mombasa
scene rendered in three draw calls including the grid in the smoke test.
Blue-grey prisms have inferred heights; sand indicates source-tagged heights or
levels, still unverified. The 500 m engineering grid is **not terrain, coastline,
water or road surface**. No bridge decks, DEM grades, ferry connections, real
materials, lane meshes or building interiors were generated in this slice.

Budgets per city: 20,000 directed segments, 10,000 prisms, 500,000 combined points,
30 km local coordinate bounds. Relation polygons with holes are not converted
to solid standalone buildings. Overlapping carriageway centrelines do not
represent lanes or ground-truth road widths.

## Validation performed

- Release CMake/Ninja build succeeded; 250 C++ tests passed.
- 61 Python/tooling tests passed, including the actual new browser script with
  a stub renderer and actual vendored Three.js scene/geometry math. Tests cover
  pin/hash/count failure, source IDs, missing-node rejection, relation roles,
  invalid frames/buildings, atomic publication, missing-city states, exact seam
  checks, one-way/disconnected rejection, text safety, batching, city-switch
  races, camera end-stop and missing-data/WebGL UX.
- Deterministic 25-second simulator replay hash remained
  `b40816dfca919c63` for both runs.
- All 7,708 Mombasa and 2,817 Nairobi directed links passed source-ID plus XY
  endpoint checks. CPU Three.js triangulated all 3,498 + 1,203 prisms with finite
  geometry. These checks test implementation consistency, **not survey accuracy**.
- HTTP smoke checks loaded both city payloads, viewer assets and driving world;
  malformed/encoded/traversal filenames were rejected.
- Actual headless Chromium/SwiftShader browser smoke: Mombasa 1,119 ways /
  3,498 prisms; inspected a two-segment Moi Avenue connection; switched to Nairobi
  581 / 1,203; cleared geometry for pending Nakuru; switched back on a 390 px
  mobile viewport with no horizontal overflow. No page/console errors. Screenshots
  were inspected locally and remain ignored; this is software rendering, **not
  hardware GPU/performance, on-device touch or independent geographic QA**.

The work is deliberately a partial source construction delivery. Full other-city
maps and seamless intercity driving remain unfinished.


## Nakuru road-construction readiness

A new [road-readiness audit](NAKURU_ROAD_READINESS.md) studies the Nakuru major-road
fragments and corridor approaches. It publishes a reproducible JSON report and
self-contained review page with coordinate-contact components, near-fragment
candidates, railway plan intersections, source tags and acquisition blockers.
No candidate is auto-connected and no road surfaces are authored. Complete local
extracts/source-node topology, access/turn rules, widths and terrain/deck review
are still required before construction or through-driving.

## Batch34 — separately staged Mombasa original-node runs

Continue the road work without reversing whole-road exclusions:141 complete
source-node runs/7.322km on79 of the123 earlier conflict parents, at an illustrative
5m body/5.8m envelope. Of877 original edges,476 are staged/401 remain unbuilt.
Six failed maximal candidates stay wholly withheld, without split-and-retry.
No new/moved nodes, source graph links, gap bridging, junction fill or surveyed/
legal-access claim. Earlier whole-way review,276 service references, palms,
source-city/driving and approved Sameer are unchanged.

`/cities?city=mombasa&roadwork=middle-central` has eight sectors/270 individual
parent/candidate inspections and independent pavement/withheld/reference layers.
See [batch34 source partition, guard measurements and validation](research/mombasa_roadwork_34.md).

## Batch35 — Nairobi source road finish, pathways and lamp evidence

`/cities?city=nairobi&finish=kenyatta` adds381 complete road strips/43.585km,
70 complete mapped pathways/7.111km and two symbolic poles at unchanged mapped
lamp positions;484 whole ways and one obstructed lamp remain references. Pinned
base +same dated supplements bind to773 canonical road ways, not an invented
street grid. Five views/938 inspections, independent layers, existing credited
PBR textures/metric UVs and a reversible appearance-only moisture control.

All source-city/driving geometry, Mombasa work and approved Sameer are unchanged.
No invented drainage, legal turns, city seams, tunnels or flyover decks.
Changamwe underpass and the Miritini–Kipevu covered road are provisional
Mombasa-entry tunnel research leads; identity, portals/levels/as-built geometry
remain unverified. See [batch35 provenance,
geometry/browser checks and remaining delivery sequence](research/nairobi_roadwork_35.md).

### City-link source continuity — batch 36

The corridor cards now open `/city-links#corridor=coast` (or their respective
study IDs). The generated review binds every retained edge to original source
rows/segments/way IDs/orientation without changing coordinates. Six studies:
148 separate paths, 142 ordered boundaries, 1,418 unique coordinate edges and
12 city endpoint inspections. Point markers only; **no gap connector lines,
new road surfaces or physical city seams**. Original canonical city node/way
identities select original lon/lat for nearest-edge evidence. Matching way IDs
and even exact coordinate equality never establish a verified source-node join.
Eight endpoint reviews await missing city extracts. Existing local roadwork,
source-city and driving graphs remain unchanged. Reproduce via the preview
launcher, check with `python tools/audit_city_links.py --check-report`; strict
`--require-ready` deliberately exits2. Full findings and future acquisition
requirements: [batch36 ledger](research/city_links_36.md).

### Mapped utility locations — batch 37

The Mombasa sidebar now has an optional mapped-utility layer:
`/cities?city=mombasa&utilities=all` or `utilities=node%2F9967412187`. Eight mapped
`man_made=utility_pole` nodes retain original coordinates;3 receive symbolic6m
supports,5 remain explicit conflict markers (off by default). Generic supports
are not measured pole models, operational infrastructure or public-access claims.
The full1,171-way road/path guard set includes16 private service ways as guards
only; no permissions/surfaces are added. No wires, lamps, emitted light, drains
or duplicate paths. Missing/invalid optional evidence preserves the city and all
prior construction. Existing36 mapped walking ways remain in their original
batch29 layer, with all grade/access/obstacle exclusions intact. Raw drainage
inventory0 is incomplete evidence, not absence on the ground. Reproduce through
the preview launcher or `python tools/build_mombasa_utilities.py`, then
`node tests/mombasa_utilities_tests.js`. Full ledger:
[batch37 source points, conflicts and next gates](research/mapped_utilities_37.md).


### Balanced skylines / architectural studies (batch40)

Both `/nairobi` and `/mombasa` now expose original-source tall-building camera
cuts and link to `/skyline-study?city=nairobi` or `?city=mombasa`. The latter is a
**separate illustrative composition**, with stepped street-front rows and
research-informed abstract tower forms; it is not added to the mapped city or
driving collision/navigation world. Source footprints/heights remain unchanged.
See `/skyline-research` (`docs/research/skyline_balance_40.md`) for references,
Mombasa source conflicts and validation. No named-building replica or current
construction claim is implied.

### Iconic Nairobi forms (batch41)

The mapped Nairobi view now uses source-ID/SHA-gated detail for KICC tower,
KICC amphitheatre and Times Tower instead of drawing duplicate generic prisms.
Original rings, base heights, collisions and navigation remain unchanged; the
amphitheatre's conical roof uses the already-reviewed, unverified source roof
height tag. If optional details are unavailable, original generic prisms remain.

From `/nairobi`, open **KICC & iconic towers · detailed studies** for isolated
KICC, Britam, Times and Co-operative House models; Farmers is retained. Direct
links use `/architecture-studies?model=kicc` (or `britam`, `times`, `cooperative`).
Britam and Co-op are not inserted into guessed parcels. Research and bounds:
`/iconic-landmarks-research` / `docs/research/iconic_landmarks_41.md`.

### Batch44 — Nairobi asphalt continuity and finish

User correction: the road looked like a fictional carpet. The shared driving
asphalt material now uses continuous world-projected colour/normal/roughness,
low-contrast offset-blended aggregate and restrained normal relief. Existing
junction caps and corners receive the same coordinates rather than restarting a
photographic motif at graph edges. Edge dust is narrower and spatially varied.
No road vertices, junction topology, markings, collision, mapped source status or
approved Sameer geometry changes. Existing unpaved surfaces keep their metric UVs.
See [road-finish ledger](research/nairobi_road_finish_44.md).

Broader requested roundabout/construction/unfinished-road, grille/light/low-wall,
planting and speed-bump work remains a separate evidence-bounded follow-up; this
material pass must not be described as constructing or surveying those features.
