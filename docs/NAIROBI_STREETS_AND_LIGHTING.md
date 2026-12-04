# Nairobi streets, archives and landmark lighting

Research / implementation review: **4 December 2026**. Companion to
[the manufacturing and road engineering handoff](NAIROBI_ENGINEERING_BRIEF.md).
This is an environment-art implementation, **not** a new road survey, utility
inventory, conservation plan or lighting design certificate.

## Research first: archive register

| Reference | What was inspected | How to use it / limits |
| --- | --- | --- |
| [Book Bunk — McMillan Library archive](https://artsandculture.google.com/story/the-mcmillan-memorial-library-archive-book-bunk/LgXB7gMuAp1PcA?hl=en) | Collection description, historical building view, glass negatives, photographs, newspapers and Nairobi council minutes; credited archive items | A primary archive discovery point. Request item-level date, photographer, direction and reproduction permission before incorporating images. Public viewing is not a blanket asset licence. |
| [Book Bunk — Step Inside a 90-Year-Old Time Capsule](https://artsandculture.google.com/story/step-inside-a-90-year-old-time-capsule-in-nairobi-39-s-city-centre-book-bunk/_gXBFDtsaqA1OA?hl=en) | Building and entrance references credited to Bill Muganda (2023) / Paul Munene (2015), stone lions, neoclassical identity, skylight, first-floor balcony facing Supreme Court down Wabera Street | Operator/restoration-partner evidence for library character and urban orientation. Interior ceiling descriptions must not be used as the entire building's surveyed height. |
| [McCrow — Nairobi 1960 to 1962](http://www.mccrow.org.uk/EastAfrica/Kenya/Kenya.htm) | Captioned street-photograph index: Kenyatta/Delamere Avenue, Government Road/Moi Avenue, Kimathi/Hardinge Street, Town Hall, market and bus stance; credits Ron Leese, Malcolm McCrow, Zanna Laws and Elite Studios | Historical street-view leads, **not** a current condition survey. Some captions mix street aliases/dates; verify each item independently. No lamp spacing, lane count, curb dimension or current turn permission is extracted from the captions. HTTPS fetch failed; HTTP page was readable. |
| [Book Bunk — The Blueprint, Volume One](https://blueprint.bookbunk.org/volume-1/) | Search-indexed account of the Nairobi Libraries Archive and digitisation/metadata workflow | Discovery lead only: full-page fetch was unavailable in this review. Do not imply a specific street photo was inspected here. |
| [The Star — City Hall restores streetlights, 17 Sep 2025](https://www.the-star.co.ke/counties/nairobi/2025-09-17-city-hall-restores-streetlights-cracks-down-on-illegal-billboards) | Report of restoration/new lighting poles, including CBD and Enterprise Road; warns about pole-mounted billboard interference | Supports researching modern utility lighting, **not** the locations, working state, lamp type or coverage of an individual pole. Do not equate a reported programme with a completed inventory. |

No archive photographs, web imagery, downloaded building models or external
browser assets are bundled. All new meshes and window patterns are procedural.
The pinned OSM-attributed mirror remains the plan-geometry reference; its original
snapshot date and current utility condition are unknown.

### Street names and period discipline

For historical photo matching, search both old and present aliases:
**Delamere / Kenyatta Avenue**, **Government Road / Moi Avenue**, and
**Hardinge / Kimathi Street**. These aliases are also present in the pinned road
tags. They are research keys, not proof that every historical roadway element
survives today. The game continues to display current source names and modern
artistic utility fixtures; it is **not** a wholesale 1960s reconstruction.

Record for any future archive-derived street asset:
`archive / item URL / photographer / image date or range / view direction /
landmark anchors / feature observed / confidence / rights / modelling decision`.
Never derive metric widths from uncalibrated perspective photographs.

## Famous landmark pass

### McMillan Memorial Library — added

The acquired source contains three named rings: **123357801**, **123357803** and
**123357804**. The main ring 123357804 now receives an original neoclassical
abstraction: **six granite-coloured columns**, recessed portico, flat cornice
and low entrance steps. The six-column composition appears in the search-indexed
[McConnell architectural description](https://shop.aesop.com/ch/en/r/the-fabulist/the-mcmillan-memorial-library/)
(the full-page request redirected to a storefront), and is corroborated by the [Guardian's account of Book Bunk's restoration work](https://www.theguardian.com/global-development/2026/feb/16/the-goal-has-been-to-demystify-how-a-colonial-nairobi-library-was-restored-and-given-back-to-the-people).
The two small companion rings receive matching warm heritage facade treatment,
rather than generic blue office glazing.

The frontage is bound to source nodes **1375967820 → 6569476065**, facing the Banda Street forecourt at the Wabera Street end. The compiler refuses missing/changed frontage topology. Column
radius, recess, cornice, stairs, bay pattern and materials are **artistic**.
The source compiler's **inferred 9.6 m height** is retained, not upgraded to a
measured claim. Ornament stays inside the acquired plan/height envelope.
No lion sculpture, inscription, public entrance trigger or interior is guessed.
Existing conservative parent-footprint collision remains; the portico recess is
not newly navigable.

### Existing landmarks — refined at night

KICC tower, KICC Amphitheatre and Teleposta retain their source-bound geometry.
KICC and Teleposta facade shaders now light **selected windows**, not entire
walls. A deterministic occupancy mask provides warm variation without flicker.
This represents fictional evening occupation, **not** a claim about office use,
a current illumination programme, floodlighting or real electrical circuits.

### Next research targets — do not invent roof locations

- **Jamia Mosque**, source ring **140320795**: [Sacred Footsteps](https://sacredfootsteps.com/2022/10/31/saints-of-the-savannah-the-mughals-in-africa/)
  describes Mughal references, three bulbous domes, chhatris, iwan and courtyard.
  Secondary summaries disagree on some minaret/history details. Acquire roof
  plan, individual dome/minaret positions, heights and current facade imagery
  before placing roof ornaments. A building centroid is not a dome coordinate.
- **Kipande House**, source ring **274786676**: the
  [National Museums of Kenya heritage-tour guide](https://museums.or.ke/wp-content/uploads/2023/12/Heritage-Tour.pdf)
  identifies the heritage site and its railway-warehouse/registration history.
  Roof profile and clock-tower subfootprint are unresolved in our extract.
- **Nairobi Gallery**: the [NMK operator page](https://museums.or.ke/nairobi-gallery/)
  describes natural-stone ornament, columns, niches, friezes, pediments and an
  octagonal domed hall. Acquire/verify the exact source identity and dome plan
  before implementation; do not replace another building using a broad place name.
- Times Tower, City Hall clock tower and the wider-city towers retain their
  existing acquisition gates in the engineering handoff.

## Street infrastructure implementation

### Two explicit fixture classes

1. **Mapped nodes: 3.** Actual `highway=street_lamp` source nodes retain their
   positions and `node/...` IDs. Two have `lamp_type=led` tags. Current operation,
   mast shape, orientation and source accuracy remain unverified; missing height
   uses a labelled **artistic 7 m**. Mapped nodes are not silently relocated to
   fix disagreements with inferred carriageway widths. They have no new collision.
2. **Artistic footway fixtures: 31.** Additional game-art poles are placed on
   complete acquired footway centrelines beside **explicitly `lit=yes` asphalt
   roads**. They have `sourceId: null`, an artistic placement status, the footway
   ID and supporting road-way ID. They do not become source assets. Approximately
   36 m candidate spacing / 28 m minimum separation is visual tuning, not measured
   pole spacing. Private/elevated/covered paths are filtered upstream. Candidates
   inside motor ribbons or conservative building boxes are rejected. This is
   selective visual coverage, not a promise of universally lit streets.

The 34 fixtures use original tapered shafts, concrete bases, outreach arms,
modern utility heads and luminous undersides. They do not claim the ornate
historic pole design of a particular archival photo. No overhead power network,
pole-mounted advertisements, signals, traffic rules or graph connections are
inferred.

### Night → dawn → day

The existing geographic sun, clock, sky, clouds and atmospheric transition are
unchanged. New luminaires and window emission follow the existing `tod.dark`
value with a continuous smoothstep fade (artistic thresholds), rather than a
hard on/off at a particular hour.

- **Four reusable point lights**, no added shadow maps. Nearest fixtures are
  selected around the **camera**, so architecture views and driving both work.
  Intensity fades at distance. The light budget does not grow with pole count.
- Downward lenses and restrained additive ground halos give distant fixtures
  presence. Halos are **non-photometric, unshadowed ground presentation** and can
  cross surface/material boundaries. No lux, uniformity, fixture wattage or
  accurate occlusion is claimed. The four point lights also do not cast shadows.
- Daylight disables the added emission/intensity. Reproducible per-window
  selection avoids frame-random flashing. Walls remain opaque and non-emissive
  outside the generated window masks.
- Source building plan rings, heights, contact, lanes, turns, vehicle grip and
  start position are unchanged. New facade colours use source `building:colour`
  where available; untagged facades use a labelled artistic warm concrete palette.
  Window grids/sills and occupancy are entirely artistic, not surveyed elevations.

## Engineer / artist acceptance and reproduction

```sh
python3 tools/acquire_nairobi_draft.py --fetch # first acquisition only; pinned/checksummed
python3 tools/acquire_nairobi_draft.py         # offline rebuild afterwards
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j4
./build/aura_web_preview
```

In `/drive`, use **Architecture view → McMillan Memorial Library** or
**Inspect street lighting**. Use the environment menu to compare night,
morning and midday. The street panel links this research at `/nairobi-streets`.

Tests:
- `tests/test_nairobi_streets.py`: deterministic compilation, explicit lighting
  provenance, exact mapped positions, clearance, no input/graph mutation, no
  inferred poles on unlit/elevated roads.
- `tests/city_lighting_tests.js`: finite geometry and fixed light budget, gradual
  dimming, window-only shader hooks and six-column geometry inside the envelope.
- `tests/nairobi_lighting_browser_smoke.cjs`: actual C++/Chromium library/street
  scenes at day/night/morning, active/dormant lights, source/artistic counts,
  shader errors, archive route and screenshot review. Optional local Playwright
  tooling uses the same environment variables as the architecture smoke test.

Generated geographic data and screenshots stay ignored under `data/generated/`.
Future work: licensed dated curb/fixture surveys, calibrated facade elevations,
verified additional roof subfootprints and a wider light-occlusion/performance pass.

### Validation recorded for this pass

Release build and both CTest targets passed; **163 Python tests** and all
JavaScript CPU/stub suites passed. Actual C++/Chromium checks passed for:

- Library portico (six columns), all four landmark camera views and finite geometry.
- Three mapped plus 31 artistic fixtures, bounded four-light pool, night → morning
  → midday operation, and no browser/GLSL errors or external asset requests.
- Existing 130 footway features / 28 green polygons / 82 painted study segments.
- Nairobi startup, every authored road corner, 1,109 deduplicated pavement meshes,
  exact source-node joins and three route overlays (unchanged road-height error: 0).

Day/night/morning screenshots were visually reviewed. The first camera review
exposed the library's rear rather than its frontage; the frontage binding and
camera were corrected before the final passing run. Generated mesh vertices were
also checked against the actual acquired library ring (rounding tolerance 1 mm):
no ornament or recessed-body vertex outside the source envelope.
Local screenshots: `data/generated/nairobi_lighting_review/` and
`data/generated/nairobi_architecture_review/` (ignored, not bundled map data).

### Display recovery follow-up

City boot previously used an unhandled one-shot `/world` request and assumed all
scene helpers were present. A failed request/helper could stop environment
construction while the independently polled vehicle continued to render alone.
The display now checks/retries required helpers, retries the city request, and
validates that roads/buildings are present before starting the vehicle scene.
Optional decoration failures preserve basic source geometry. Loading/failure
status and a reload button replace the silent vehicle-only state.

`tests/scene_boot_tests.js` exercises the actual inline controller with fake IO.
`tests/scene_recovery_browser_smoke.cjs` verifies required-helper recovery,
transient city failure, optional lighting failure, permanent failure messaging
and successful reload against the real C++ preview. The recovered scene retains
1,109 road meshes and 1,203 building/landmark objects. This is a recovery fix,
not replacement or fabrication of missing geographic data.

## December 4 follow-up — eastern landmarks and engineer's yard

### Acquired building supplement (separate dates, unchanged roads)

The existing CBD mirror ends at longitude 36.825. Afya Centre and the National
Archives are outside that box. Do **not** rename a nearby anonymous footprint.
`data/sources/nairobi_landmarks.json` pins two OSM/Overpass cache files from
`Denzy7/HKNA_VFR_Landmarks` at commit
`a4118f4ebb3ff061e011ab027be257d0e521316c` with SHA-256 digests. Only three
allowlisted building rings are imported; upstream Python, models, photos and
imagery are neither executed nor copied. The repository's MIT code license
**does not replace the OSM data's ODbL**.

| Landmark | Source way | Cache timestamp (UTC) | Height treatment |
|---|---|---|---|
| Afya Centre | 1393762602 | 2026-10-25 14:30:06 | 21 source levels × artistic 3.2 m = 67.2 m; not a measured height |
| Kenya National Archives | 78308386 | 2026-10-26 03:34:00 | 12 m source tag, unverified |
| Times Tower | 1436349700 | 2026-10-25 14:30:06 | 134 m source tag, unverified; do not silently substitute a different popular height |

Full cache URLs, digests and attribution are in the manifest. Generated buildings
retain the date, checksum, URL and source tags; `geo.supplementalSources` lists
these separately from the **unknown-date** original mirror. These do not acquire
new roads, resolve vertical levels or provide a route to Mombasa Road. Buildings
are ground-level simple prisms with original facade abstractions, not surveyed
architectural replicas. The supplement uses the existing source-building contact
pipeline. No motor lane, spawn, route edge, DEM or driving connection is changed.

Reproduce (requires network only for the explicit fetch):

```sh
python3 tools/acquire_nairobi_draft.py --fetch
# Fetch both supplementary caches only:
python3 tools/acquire_nairobi_landmarks.py --fetch
# Offline rebuild once all verified inputs exist:
python3 tools/acquire_nairobi_draft.py
```

Cache integrity, complete closed node/geometry alignment, finite coordinates,
local radius, allowlist, duplicate source identity and simple-ring checks fail
closed. Missing input is an explicit acquisition error, not a guessed building.
All downloads in the supplement are verified before any local input is replaced.
Raw, intermediate and generated OSM data remain ignored. A public distribution
must preserve © OpenStreetMap contributors attribution, ODbL notices and the
applicable derivative-database access/share-alike obligations; the authored
manifest/toolchain is not a substitute for offering any distributed database.

### Appearance changes

- Four deterministic window-light palettes: amber, ivory, cool blue and restrained
  teal. Window occupancy remains masked and stable; night → morning → day fades
  use the existing shared night uniform. No extra city point lights.
- Afya's green palette/ribbon-window rhythm, cream Archives/green roof and a
  narrow-bay Times Tower profile stay inside their exact source ring/envelope.
  No invented second Afya tower or unbound Archives portico.
- Billboard landmark name tags are **game wayfinding**, not replicas of existing
  physical signs. They use depth testing and world scale; all seven source-bound
  landmarks have tags and inspection-camera entries.
- Original procedural running-bond paving joints and subtle per-block colour
  variation; no height displacement. The same acquired public-footway geometry,
  artistic untagged widths, road-overlap clipping and elevation exclusion remain.
  These are not surveyed kerbs, accessibility ramps or current pavement conditions.

### Research and intentionally unresolved geometry

Research used for identity, not map coordinates or copied imagery (accessed
December 4, 2026):

- [Afya ownership / 21 storeys, Kenyans.co.ke, May 21 2023](https://www.kenyans.co.ke/news/89566-owners-behind-iconic-afya-centre-building).
  [Afya's investment page](http://afyasacco.com/investments/) corroborates 21
  storeys in search-index text; direct retrieval failed, so it is not a surveyed
  dimensional reference.
- [Commercial / OTC / Ambassadeur history, Kenyans.co.ke, September 27 2025](https://www.kenyans.co.ke/news/116613-commercial-otc-ambassadeur-interesting-ways-nairobi-stages-got-their-names).
  OTC is a stage/area; the modern nine-floor Wholesale Mall is a **distinct
  building identity**. Historical expansions of the abbreviation conflict among
  secondary accounts, so no etymology is asserted in the scene. No identified
  mall footprint was found in the acquired caches: OTC remains deferred, not a
  randomly labelled tower.
- [Centunion's T-Mall project](https://www.centunion.es/en/epc/turnkey-construction-of-t-mall-flyover-nairobi-kenya)
  describes a steel double-platform flyover on **Langata Road**, 260 m elevated
  plus 150 m ramps. This is **not** an alignment/elevation survey and not proof
  that the user's “Nairobi West flyover” means T-Mall rather than another local
  structure. The [2022 opening report](https://nation.africa/kenya/counties/nairobi/sh3bn-t-mall-flyover-now-opened-to-public-3906882)
  provides context, not complete road geometry.
- [KeNHA's expressway FAQ](https://kenha.co.ke/faqs/) describes the Mombasa
  Road/Uhuru Highway corridor; the elevated Expressway must not be conflated
  with T-Mall, Nyayo, Madaraka or Bunyala approaches. Continuous source nodes,
  bridge profiles, clearance, ramps and junction reviews are still required.

OTC, Mombasa Road and Nairobi West flyover construction are **not completed by
this pass**. Their study entries are kept explicit in the construction brief.

### Engineer's garage / manufacturing area

`/workshop` opens a **separate fictional manufacturing-yard sandbox**, linked from
Nairobi's study panel. It is not placed on Enterprise Road or attached to the CBD
road graph. The mapped manufacturing parcel remains `null` and
`drivableConnection: false`. No trip, teleport, wallet deduction, live repair or
vehicle modification is implied.

Original procedural scene: open inspection bay, mobile lift props and training
chassis, fabrication bench, stock rack, gantry, parts bins, tool chests, quality
bench, safety-walk paint and rear canopy. Two bounded workshop lamps and a
night-shift control; orbit/zoom and station cameras work with mouse/touch or
buttons. Training work order: inspect → fabricate/pick (either order) → quality
check. Progress is session-only; reset is available. This is an interactive scene
and training checklist, not a physical fabrication simulation, safe real-world
maintenance instruction or structural design. Return to Nairobi is explicit.

### Follow-up verification

- Release C++ build and **2/2 CTest targets** passed; **168 offline Python tests**
  and every JavaScript CPU/stub suite passed.
- Live C++/Chromium architecture and lighting tests passed: **7 landmarks**,
  **130 footways / 28 greens / 7,666 retained paving triangles**, 82 painted
  study segments; 34 fixtures (3 mapped + 31 artistic) and unchanged four-light
  city pool. Night → morning → midday dimming passed with no GLSL errors.
- Supplemental-landmark GPU test passed: 7 depth-tested, non-depth-writing name
  sprites; 67.2 m Afya / 12 m Archives / 134 m Times Tower source-bound envelopes.
  Afya's night view was rendered and reviewed.
- Engineer-yard GPU tests passed on desktop/mobile: **152 scene props/lamps**,
  finite geometry, 2 lamps, ordered work-order gates, completion/reset, night
  control and return link; no external requests or browser/GLSL errors.
- Original-world comparison confirmed all **1,720 directed paths**, original
  building entries, spawn, scenario, zones and bridges unchanged; only three
  source buildings appended. Driving regression passed: 1,109 unique pavement
  meshes, 1,106 textured, height error 0, preserved source corners/joins and all
  three route overlays, no invented DEM or AI traffic.
- Screenshots reviewed under ignored `data/generated/nairobi_architecture_review`,
  `nairobi_lighting_review`, `engineer_yard_review`. Daytime workshop header
  contrast was improved after visual review and the workshop browser test rerun.

## Subsequent street-construction and preview repair

See [the December 4 construction/research record](research/nairobi_street_construction.md)
for the pulled-main input/vehicle preview errors and restore-safe launcher,
268 mapped trees, 93 accepted boundary segments, asphalt edge appearance,
five complete historical roundabout alignments, 24 exact-node junction views
and source-bound Kipande House/Gallery/City Hall facades. There are now ten
landmark models/tags. Prior counts above record their respective earlier passes.
No current roundabout-island, clock-tower, ramp or legal-turn geometry is inferred.

## Eastern CBD context expansion

The later [Afya / OTC / Farmers research and acquisition pass](research/nairobi_eastern_cbd.md)
repairs the building-only Afya coverage gap with 193 allowlisted complete source
road/path ways and 18 building rings. Current totals: **2,128 directed lanes,
1,224 source buildings, 16 architecture views and 31 street studies (7 complete
roundabout centrelines)**. The two new approach routes follow exact source-node
connections; they are not verified building entrances or legal routes. OTC is
explicitly an identity candidate, and Farmers remains footprint-unresolved.
These totals supersede earlier-pass counts above without rewriting their history.


## Architecture materials and original-form studies

The [later material/form pass](research/nairobi_architecture_materials.md) adds
metre-based edge UVs, pane/masonry variation, window-dependent roughness and
floor-aware facade rhythm. The city selector now has **20** source-backed views,
including the explicitly admitted, already-acquired Hilton tower part; runtime
source buildings total **1,225**, while roads and existing shapes stay unchanged.
The new `/architecture-studies` viewer contains original proportional Co-op
bell-bottom and Farmers sunbreaker models, explicitly **not map placement**.
It is linked from the driving panel; reference photographs are not redistributed.
The preview is a C++ simulation/server with browser Three.js/WebGL rendering.
