# Nairobi West Hospital, nearby flyovers and street-material refinement

Research / implementation: 2026-12-04. This is an architectural reference and
presentation pass, **not** a surveyed southern Nairobi road expansion.

## What is running now

- `/drive`: the existing source-derived city, with refined source-bound tree,
  hedge, fence/wall and paving presentation; existing street-lamp materials use
  the shared metal/concrete grain. Building/source road geometry is untouched.
- `/streetscape-lab`: an explicitly **synthetic asset study**, showing these same
  materials at close range, a leaf/branch view, an explicitly typed chain-link
  sample, a short pedestrian rail, an illustrative utility assembly, and an
  original hospital-inspired glazing/ACP swatch. None is a hospital parcel or
  an actual electrical installation. No sample is added to the map graph.
- `/nairobi-west-research`: this note as local plain text.

## 1. Nairobi West Hospital: establish identity before dimensions

The hospital's official website identifies the institution and its services:
https://nairobiwesthospital.com/ . A KBC report identifies the **main hospital
along Gandhi Avenue**, separately from the Parklands specialty clinic and the
Utawala satellite clinic:
https://www.kbc.co.ke/the-nairobi-west-hospital-expands-reach-with-launch-of-parklands-specialty-clinic/ .
It must not be confused with The Nairobi Hospital on Argwings Kodhek Road or
Nairobi Women's Hospital. The Ministry of Health registry entry for **The Nairobi
West Hospital Cancer Centre** is a specific facility record, not automatically
the full main-hospital parcel or a tower footprint:
https://kmhfr.health.go.ke/public/facilities/7b1a9e58-3394-44cd-8d3c-21be2663c86f .

### Useful architectural reference: facade supplier

Sunframe's project page explicitly identifies a Gandhi Avenue hospital project,
a reported 9,600 square metre curtain-wall scope, structural glazing, aluminium
windows and ACP cladding. Its two published pictures were visually reviewed:

https://sunframefacade.com/structurally-glazed-facade-project-for-nairobi-west-hospital/

Visible cues include a reflective, gridded glazed surface, warm pale metal-panel
variation, horizontal glazing bands, and another image showing a rounded glazed
vertical corner during installation. These are **supplier-published references**,
not independent as-built documentation. The page does not establish a complete
footprint, all elevations, dimensions, orientation, exact completion stage or
whether every pictured portion belongs to the same block. Do not merge the two
views into an invented hospital massing.

The local facade swatch uses original edge-metre glazing/ACP procedural material
and deliberately short illustrative geometry. It is labelled a **swatch**, not
Nairobi West Hospital's building. No logo or reference photograph is textured
onto it or shipped in the game.

### Rooftop helipad: evidence and a material conflict

The 24 November 2021 launch reports provide useful historical visual references:

- Citizen: https://www.citizen.digital/article/nairobi-west-hospital-eyes-medical-evacuations-with-new-helipad-n287587
- Photo report: https://swalanyeti.co.ke/health/article/2851/nairobi-west-hospital-unveils-helipad-to-enhance-emergency-services-photos
- Nairobi News text republished by AllAfrica: https://allafrica.com/stories/202111250067.html

Citizen and the photo report describe a **50.5 m / 17-storey** helipad context.
The Nairobi News report instead says **7th floor**. These could concern different
floor conventions, portions of the complex, or reporting errors; this pass does
not resolve the discrepancy. Therefore neither number is a surveyed total
building height or a permission to size/place the hospital on the city map.

The reviewed rooftop photographs visibly show perimeter safety mesh, small
perimeter lights, pale parapet/sign fascia, a ramp and steps. Those details are
reference cues, not a full helipad survey. No certified landing-pad dimensions,
load-bearing design, aviation obstacle clearance, emergency-route or hospital
entrance geometry is derived from them. No helicopter landing physics is added.

### Evidence still needed for an accurate hospital model

1. Licensed complete building footprint(s), identities and street frontage.
2. Dated full-elevation images or dimensioned plans that distinguish the blocks.
3. Reconciled storey/roof/helipad levels and a defensible height datum.
4. Actual Gandhi Avenue access, public/private boundary, pedestrian routes and
   emergency entrances; a hospital locator does not grant vehicle access.
5. Rights/attribution and independent alignment review before any map import.

## 2. Which flyovers? Keep three structure families separate

### A. Mombasa Road / Uhuru Highway: Nairobi Expressway

KeNHA's FAQ describes the Expressway as a 27.1 km corridor following Mombasa
Road / Uhuru Highway / Waiyaki Way between Mlolongo and James Gichuru Junction:
https://kenha.co.ke/faqs/ . This is corridor identity, **not an as-built deck,
ramp or lane-centreline source**. Historic FAQ tariffs/planning language are not
used as current operational rules.

The 2021 report on construction between **Bunyala and Nyayo** confirms that this
section was involved in Expressway construction and names Bunyala, Dunga and
Lusaka as diversion roads:
https://www.capitalfm.co.ke/news/2021/04/uhuru-highways-bunyala-nyayo-stretch-to-be-closed-until-may-20/ .
Those were temporary historic diversions, not current turn permissions or new
game connections. The elevated concrete infrastructure in this corridor must
not be represented by dropping the unrelated T-Mall steel design here.

### B. Lang'ata Road / T-Mall: a separate steel flyover

Centunion, the contractor, identifies its project as a **multi-span steel
flyover on Langata Road**, with two platforms and a reported **410 m total,
260 m elevated plus 150 m ramps**, dated 2022:
https://www.centunion.es/en/epc/turnkey-construction-of-t-mall-flyover-nairobi-kenya .
Its project photographs and structure description differ from the Expressway.
The opening report identifies the Lang'ata–Mbagathi–Mai Mahiu crossing:
https://nation.africa/kenya/counties/nairobi/sh3bn-t-mall-flyover-now-opened-to-public-3906882 .

Access Engineering's project page gives **405.8 m** for the T-Mall structure and
also describes footbridges:
https://accessengsl.com/what-we-do/construction-projects/transportation/flyovers/ .
This small dimensional disagreement is recorded, not silently reconciled by
stretching a guessed model. Project-wide totals do not specify actual ramp
curvatures, gradients, span/pier spacing or horizontal/vertical clearance.

### C. Pedestrian footbridges around Nyayo / Lang'ata

The contractor and opening accounts mention footbridge work separately from
the vehicle flyover. Do not turn a pedestrian span into a drivable ramp, attach
unverified stairs to a hospital entrance, or copy a platform geometry to another
crossing. Exact identity, public approaches, accessibility and levels remain
necessary before constructing these assets at geographic positions.

### Next source-acquisition area

Prioritize Gandhi Avenue / Nairobi West Hospital, the Nyayo–Lusaka junction,
Bunyala and the relevant Mombasa Road/Expressway sections. Keep T-Mall as a
separate Lang'ata corridor study. The retained base CBD mirror is a partial
CBD extract (bbox [36.81, -1.29, 36.825, -1.28]); it does not establish a complete
hospital-area road network. The base source's Mahatma Gandhi Wing is not Gandhi
Avenue beside the hospital. No matching name is used as a topology join.

Required before adding drivable elevated geometry: complete licensed nodes/ways
and applicable restrictions, grade separation, reviewed ramp endpoints, road
widths, levels/vertical datum, deck/slab profiles and clearances, source dates,
rights and current construction review. No straight-line connection, inferred
pier grid, hospital parcel, fabricated island or guessed flyover deck was added
by this pass.

## 3. What the streetscape code refines

### Trees / leaves / response

Previously source trees were tapered-free cylinders plus solid low-poly crown
blobs. They now use a tapered trunk, five connected visible branch struts and a
shared alpha-cut leafy crown. A small original 64x64 procedural leaflet atlas
contains paired leaf shapes, negative space and veins. This is an artistic
broadleaf abstraction, **not identified Nairobi tree species** or scanned bark.
A second small bark texture adds restrained grain/bump. All source trees share
these resources; there are no per-tree textures/materials.

Crown geometry has 64 cards normally, 32 in low mode. Instances retain existing
source anchors and the old artistic height/crown envelope. Leaves have small,
root-weighted flutter driven by a damped response to normalized scenario wind.
The source metadata still marks unmeasured heights as artistic. This is
**physics-inspired animation, not structural/FEM tree physics**, elastic trunk
contact, tree breakage, falling trees, leaf collisions or altered vehicle contact.
Trunks/branches stay fixed, and the small foliage motion is not a new collider.
Reduced-motion / motion pause controls also stop this added leaf animation.

### Hedges and boundaries

Mapped hedge segments become bounded rounded clumps rather than one long flat
box. Alignment, width envelope and maximum height are retained; no gaps in
source topology are closed. Wall and rail materials gain restrained shared
concrete/metal grain. Source boundary `fence_type` is carried through as optional
appearance metadata. **Only explicit `chain_link` gets a wire-fabric panel.**
Unknown, `metal`, or `Stone` tags do not establish chain-link; their generic rail
abstraction remains explicitly artistic. No gate, crash barrier, road restraint
rating or missing fence endpoint is inferred. The synthetic studio demonstrates
chain-link and a short pedestrian rail without claiming mapped placement.

At most seven shared context batches are supported (trunk, branch, crown, wall,
rail, hedge and explicit mesh); the current city has six because no retained
fence is explicitly tagged chain-link. Tree/boundary source counts and IDs are
preserved. Total source context instances are capped at 24,000. Wire panels do
not cast opaque rectangular shadows. Shared GPU resources have idempotent
teardown.

### Footpaths, roads and buildings

The source's surface metadata now actually chooses paving presentation:
`paving_stones` gets a block pattern; `asphalt` and `dirt` get neutral appropriate
colour; unknown/paved-unspecified surfaces no longer all receive a false stone
pattern. Block module size remains **artistic**, not a site measurement. World
positions, clipped source path triangles, widths and road overlap rules are
unchanged. Wetness darkens paving and modestly lowers roughness without changing
grip or creating a mirror.

Roads retain the existing metric aggregate textures, road-edge grain and
wet/dry material response. No new lane paint, curb, ramp or drainage geometry is
invented. Existing researched building facade profiles, true source-edge UVs and
source-bound envelopes remain intact; the extra hospital material style is used
only in the isolated swatch, not applied to guessed city buildings.

### Poles and utilities

Existing street-light fixtures use shared, more varied metal/concrete materials
with the same fixture positions, heights, light pooling and dawn dimming. A
street lamp is **not** automatically an electrical distribution pole. There are
no `power=*` nodes in the retained base CBD input; no overhead wires or new
power poles were invented on the real map.

The studio's concrete pole / crossarm / insulator / sagging-wire assembly is
explicitly synthetic. Cable sag is an illustrative curve, not a solved catenary,
energised network, KPLC-standard design, certified clearance or live electrical
physics. Utility locations and hardware need their own source survey.

## 4. Licensing and validation

All new runtime geometry, shaders and small procedural textures are original.
Research photo thumbnails are reference-only under ignored `data/raw/`; they are
not distributed as game assets. No Google imagery, third-party 3D models or
contractor photographs are embedded into the renderer. The source acquisition
manifests and approved hashes are unchanged. Raw/generated outputs stay ignored.

Tests should cover source/geometry invariants, optional fence metadata, batch
budgets, finite foliage/branch geometry, alpha coverage, known-vs-unknown surface
selection, pause/damping/wetness, day/night lights, disposal, actual shader
compilation and desktop/mobile study controls. Local screenshots and before/after
runtime snapshots belong in ignored `data/generated/streetscape_refinement/`.

### Validation result (2026-12-04)

- Offline preparation regenerated verified source outputs; before/after live
  snapshots have identical lanes (2,128), source buildings (1,225), buildings and
  scenario. All 268 tree records are identical. All 93 boundary records retain
  their geometry/metadata, with only the optional `fenceType` field added.
- Python: 196 tests passed. JavaScript: all 25 `*_tests.js` suites passed.
- Native full build + both CTest suites passed. UI typecheck and Vite build passed.
- `streetscape_refinement_browser_smoke.cjs` passed in actual Chromium/WebGL:
  city/studio shader compilation, all five inspection views, wind damping,
  pause, wetness, night, mobile/reduced motion, exact source tree anchors,
  normal/low crown budgets, 20 retained landmarks, unchanged source/scenario,
  local-only requests and no browser errors. The actual city uses six context
  batches and has no inferred chain-link batch.
- `scene_recovery_browser_smoke.cjs` passed: optional lighting-helper failure,
  transient world/helper retries, persistent-failure notice and successful
  manual retry still work.
- A normal-resolution *full-city screenshot* timed out under software WebGL;
  the integration run therefore audits normal city geometry/material state,
  then bounds the software raster size for weather/night checks. All five
  close-up studio views were successfully captured. This is not a hardware
  performance benchmark or a claim of photorealism.

Re-run the optional browser suites against the live C++ server using
`AURA_PLAYWRIGHT_MODULE` and `AURA_CHROMIUM_EXECUTABLE` for an available browser
installation. The normal/low mode checks run against `/drive` and
`/drive?graphics=low`; the study is `/streetscape-lab`.

## 5. Construction batch 01 — source measurements and natural surface calibration

This section supersedes the earlier statement that the isolated hospital work
is only a facade swatch. The swatch still exists; a **source-plan candidate
massing** and a **separate illustrative steel assembly** now exist too. Neither
is a verified hospital reconstruction or an addition to the driving-world graph.

### Reproducible geometry acquisition, not a one-off sketch

`data/sources/nairobi_south_construction.json` pins two files from the same
approved GitHub mirror/commit used by the existing landmark pipeline.
`tools/build_nairobi_south_study.py` verifies SHA-256 before parsing, requires
timestamped data, validates complete node/coordinate lists, closed simple rings,
local bounds and bridge tags, and atomically publishes the isolated study JSON
under ignored `data/generated/`. It does not edit any driving input.

Run `tools/run_preview.sh` normally; after preparing the existing city sources,
it now also builds the study. With retained inputs, use
`tools/run_preview.sh --offline`. To regenerate just the measurements:

```sh
python3 tools/build_nairobi_south_study.py
# Only when those pinned inputs are missing:
python3 tools/build_nairobi_south_study.py --fetch
```

The standard-library batch tool computes polygon area/perimeter, each source
edge length, a convex-hull/minimum-area enclosing rectangle and cumulative
alignment station lengths. Coordinates use the repository's spherical local
projection, **not a surveyed CRS**. Precision in JSON is reproducibility, not an
accuracy claim; the UI deliberately rounds plan measurements to decimetres.
No screenshot tracing, reference-photo rectification, Google imagery or claimed
survey dimensions are involved.

### Findings now available to construct

| Source | Derived horizontal measurements | What remains unresolved |
| --- | --- | --- |
| way/896766177, October 25 2026 snapshot | 12-corner plan; enclosing rectangle approximately **75.0 × 18.1 m**; area **1,160.9 m²**; perimeter **186.1 m** | Source building is unnamed; **hospital identity NOT confirmed**; no measured height |
| Expressway way/1053752439 | **56** original vertices, approximately **3,645.1 m** polyline length | Deck width, vertical profile, ramp breakpoints, piers and clearances absent |
| Expressway way/1062953400 | **48** original vertices, approximately **3,171.2 m** polyline length | Same gaps; this is a different way, not an instruction to connect endpoints |

The candidate building lies near the prior cancer-centre facility record. That
is a search lead only: proximity does not identify a tower, hospital parcel or
building ownership. Its source tags say `building=yes`, `building:levels=13` and
`start_date=2020`; they do not say Nairobi West Hospital. The rendered candidate
uses **13 × 3.2 = 41.6 m** as an explicitly artistic floor-height scenario. It
is not the reported helipad height, a reconciliation of the 7/17-storey conflict,
or a certified 13-storey hospital. Its exact source footprint is not replaced
with a rectangle or a curved-corner guess. Glazing/ACP is an appearance hypothesis.
No rooftop helipad, hospital entrance, signage, access ramp or safety clearance
has been fabricated.

Additional identity leads, **not imported geometry**:

- OSM's indexed page identifies hospital amenity way/797393187, separate from
  the unnamed building way: https://www.openstreetmap.org/way/797393187 . The
  dynamically fetched page did not expose usable coordinates here. Its site
  boundary must not be substituted for a building ring; no unpinned geometry
  from this page was added.
- An architect's indexed project page reports **13,000 SQM, 10-Floor Hospital**:
  https://questarch.com/project/nairobi-west-hospital/ . Direct retrieval failed;
  the indexed text also includes a seemingly unrelated apartment caption. Treat
  this as an unresolved project/block identity lead, not a dimension source for
  the candidate. Do not back-solve footprint dimensions by dividing its total
  floor area, or combine it with the 13-level OSM building and helipad reports.

### Construction view: `/south-construction`

1. **Hospital-area candidate:** a true source-plan prism with original metre-based
   facade modules, floor rhythm and a dimension panel. Source geometry remains
   unchanged. The 41.6 m extrusion and all facade appearance are labelled.
2. **Expressway horizontal view:** both complete supplied centrelines, source
   vertices and measured station lengths, with a candidate footprint outline for
   relative context. The drawing datum is flat; **no elevated decks** are created
   from a `layer=1` tag. Vertex dots are not piers.
3. **T-Mall steel overview and close-up:** original double-platform deck,
   I-girders, crossmembers, caps, columns and ramp demonstration. **410 m overall,
   260 m elevated and 150 m combined ramps** follow Centunion's reported scenario.
   **8 m platform widths, 7 m deck level, 26 m pier pitch, an equal 75/75 m ramp
   split, structural sections and barriers are artistic**, not as-built details,
   certified road-restraint geometry or measured flyover dimensions. The other
   reported 405.8 m total remains unresolved. This model is not the concrete
   Expressway and is not placed over any mapped junction.

Wireframe, dimension-line, orbit and day/night controls support review. Rendering
is on demand, pixel count is capped, and switching models releases shared
geometries/materials without cumulative allocations. The data route
`/south-construction.json` retains source URLs, source geometry, node IDs, hashes,
snapshot dates, ODbL attribution, field-level uncertainty and explicit
`mapPlacement=false`, `navigationReady=false`, `collision=false`.

### Why so much white, and what changed

The vendored Three r128 numeric/CSS material colours were often used as **linear
light** even though the authored hex swatches were **sRGB**. With sRGB output,
PBR lighting and tone mapping, this made broad neutral surfaces too pale. The
source datum was also an untextured plane, and the artistic terminal used pale,
slightly metallic smooth paving.

- Road profile colours now decode sRGB **once**, before storing the reversible
  wet/dry base colour. Albedo textures stay sRGB; normal/roughness maps stay
  linear. The road studio no longer performs its own extra conversion.
- Source facades, named landmark material swatches, greens and architecture
  studies use the same one-time colour convention. Shader-authored bands/glazing
  have explicit colour conversion and restrained mineral/damp-base variation.
  Glazing is no longer featureless pale wall or pitch-black empty panels.
- The hospital hypothesis uses restrained continuous bands and vertical panel
  strips rather than random pale rectangular patches. It is still a material
  interpretation, not measured panel spacing.
- The huge source datum is now a subdued mineral-grey, with bounded coarse
  variation and derivative-filtered fine grain. It does **not** invent mapped
  grass, red-earth parcels, drains, forest or new topography. Fine grain fades
  at distance to avoid noisy repeating moiré.
- The **already-artistic coach terminal** gets duller, nonmetallic block paving,
  muted bay pads and correctly decoded blue/green shed materials. Wetness is
  reversible here too. Raycasting the apparently white road identified another
  cause: the synthetic terminal's broad raised apron was covering real source
  asphalt. The apron is now a bounded, one-metre-tessellated visual surface,
  conservatively clipped against source road exclusions. This removes decorative
  triangles only—**never** source road triangles or lane widths. No new curb,
  entrance or parcel claim is made. The terminal remains un-geolocated; its bay
  locations, manufacturing garage and vehicle access/collision behavior are unchanged.
- White coach paint, real pale facade elements, lane paint and light lenses
  are **not globally darkened**. Exposure, geographic sun, sky/weather, bird
  motion, vehicle materials and controls are unchanged. This is not a global
  grey filter or a claim that every white surface is incorrect.

Source-world invariants, normal/low graphics, physical dimension arithmetic,
colour idempotence, wet/dry reversibility, actual GLSL, model-resource teardown
and mobile layout have dedicated tests. Browser review explicitly waits for
road texture images: world geometry can be ready before texture requests finish,
so a first-frame screenshot is not accepted as the finished material review.
Ignored before/after screenshots live under
`data/generated/south-construction-review/`.

### Next construction queue (not silently filled in)

- [ ] Confirm which footprint(s) and tower blocks belong to the hospital; acquire
      licensed, complete, pinned footprints/site context rather than a POI box.
- [ ] Reconcile architect/helipad/source-floor reports by building block and date;
      obtain measured roof/deck datum before adding a hospital helipad.
- [ ] Acquire pinned, complete Gandhi Avenue approaches and Lang'ata/T-Mall
      horizontal alignments with restrictions; no proximity joins.
- [ ] Obtain real Expressway and T-Mall sections/vertical profiles/clearances and
      actual supports; promote horizontal study lines only after review.
- [ ] Continue source-surface/land-cover acquisition for visually bare gaps;
      artistic colour does not certify paving, vegetation or land ownership.

Batch 01 validation: **200 Python tests**, **26 JavaScript suites**, native full
build and both CTest suites, UI typecheck/build, offline preview restoration,
actual Chromium construction/material integration and the existing scene-retry
suite passed. Final browser integration also checks that the artistic apron has
actually been clipped, waits for textures plus subsequent render frames, and
captures the exposed asphalt. Complete before/after `lanes`, `sourceBuildings`,
`buildings`, `scenario` and `presentation` JSON are identical. Browser material
sharing remains bounded at 27 source-facade materials with all 20 landmarks.

## 6. Construction batch 02 — context massing and inspectable assemblies

The same `/south-construction` now provides a focused context view, a candidate
floor-plate inspection and staged/exploded inspection of the original steel
sample. This is visible construction progress **inside the isolated study**;
it is not a drivable hospital-area map expansion or newly verified engineering.
The hospital candidate's identity and the real flyover clearances remain open.

### Six more complete source footprints, one unchanged source frame

The existing pinned `960a9cbb…` snapshot contains the following additional
complete rings. Their IDs are now explicitly allowlisted as
`contextBuildingWayIds` in `data/sources/nairobi_south_construction.json`.
The compiler verifies the **same existing SHA-256** before parsing; no upstream
source, source date, hash or base driving input was changed. It rejects missing,
repeated, non-building, elevated, malformed or excessive context selections.

| Source ID | Source name / identity status | Approximate enclosing plan | Source levels |
| --- | --- | --- | --- |
| way/366579715 | Trance Towers · source name, not independently verified | 28.2 × 23.2 m | 10 |
| way/557709560 | Cassia Court · source name, not independently verified | 46.2 × 31.3 m | 17 |
| way/659325995 | KWFT Centre · source name, not independently verified | 98.2 × 62.7 m | 14 |
| way/1315936940 | Unnamed source context | 25.9 × 25.8 m | 13 |
| way/1315942657 | Unnamed source context | 27.0 × 16.1 m | 11 |
| way/1315945415 | Fahari Hill · source name, not independently verified | 55.0 × 23.3 m | 16 |

These are approximate **minimum-area enclosing rectangles**, not replacement
box footprints: the renderer uses every original ring corner. Perimeter, area,
source coordinates, node IDs, tags and snapshot provenance are retained in the
new `contextBuildings` array. Candidate records remain in `buildings`, so names
from neighbouring structures cannot silently confirm the hospital candidate.
All context heights are still **source levels × artistic 3.2 m**, not measured
roof levels; facades are generic original presentation, not researched replicas
of those six buildings. No rooftop equipment, doors or hospital ownership is
inferred from their names or proximity.

The **Hospital area** view contains seven masses including the original
candidate. It defaults to a readable candidate-centred camera. Select any source
building for its plan dimensions/height assumption, or select **Area overview**
to see the sparse retained distribution. The gaps are **unknown data**, not vacant
plots. There is no invented ground cover, site perimeter, linking street or
straight-line road connection. The existing Expressway traces remain separate
horizontal-only evidence.

### Candidate floor-plate inspection

**Inspect floor plates** hides the facade and reveals 14 original illustrative
plates (13 assumed floor intervals plus the top plate), all bounded by the same
12-corner source plan and 41.6 m assumed envelope. The plates share one geometry
and material. They are a way to inspect scale and plan continuity—not an exposed
as-built hospital structure, a claimed concrete slab thickness, load path,
column/core grid, room layout or hospital clinical circulation. No hospital
helipad or foundation design has been added. The normal facade view is unchanged.

### Steel sample: connected layers and bounded detail

The authored double-platform sample now includes:

- Pier columns/caps, illustrative end abutments and seats.
- Bearing pads/top plates, I-girder webs/flanges and transverse diaphragms.
- The existing illustrative deck/ramp slabs and wearing course.
- Illustrative edge barriers, expansion strips, scupper grates and outlet pipes.

The sample's column/cap/bearing/flange interfaces meet numerically at the chosen
illustrative levels; the upper flanges meet the deck underside. This prevents
accidental floating assembly parts, **not** proof of adequate structural design,
expansion travel, hydraulic capacity, restraint certification or road clearance.
Dimensions of these new details are wholly authored. The reported 410/260/150 m
length scenario and all earlier unresolved dimensions remain clearly labelled.

The **Assembly display stage** control shows cumulative layers:

| Display stage | Cumulative illustrative parts |
| --- | ---: |
| 1 · supports / abutments | 44 |
| 2 · steelwork / bearings | 164 |
| 3 · slabs / ramps | 170 |
| 4 · surfacing / joints / drainage | 232 |

This is an **inspection sequence**, not a method statement, erection/lifting
plan, validated temporary-works sequence or live construction schedule. The
inventory is a count of this original sample's objects, not a T-Mall bill of
quantities. An exploded slider separates the visual layers; returning to zero
restores their exact positions without cumulative drift. It never modifies the
source alignments, candidate plan or game physics. **Reset** restores assembly
stage 4, zero explosion, facade mode, normal materials and the default camera.
Night remains an independent lighting choice.

Those 232 sample components use **15 shared stage/part/material instance
batches**, rather than one draw call per component. Frame bounds explicitly
aggregate instance matrices because the vendored Three version's `Box3` ignores
instances. Unit geometry bounds remain intact so ordinary instance raycasting
still works; aggregate bounds are not incorrectly baked into each unit cube.
All modes render on demand, respect the existing pixel cap and dispose shared
resources idempotently when switching models. No new runtime imagery is used.

### Validation and continuation

- **202 Python tests** and all **27 JavaScript suites** passed, including source
  context identity/geometry separation, incomplete/missing/elevated rejection,
  bounded assembly batches, stage inventory, reversible explosion, source-bound
  floor plates, connected bearing stacks, instance raycasting and disposal.
- Native full build/both CTest suites and UI typecheck/build passed; offline
  preview preparation regenerates the expanded study successfully.
- Actual Chromium batch-02 integration passed: all six context cameras, area
  overview, cutaway, stages, exploded/reset/night/wire controls, mobile and
  reduced-motion interaction, stable allocation counts and local-only requests.
- The existing city/material integration also passed, retaining 20 landmarks,
  the clipped artistic apron, 27 shared source-facade materials and identical
  driving-world geometry/scenario/presentation JSON. Its optional comparison
  baseline now defaults to local `HEAD` (override `AURA_MATERIAL_BASE_REF`) rather
  than requiring a historical object absent from some restored/shallow clones.
- Screenshots and outputs remain ignored under
  `data/generated/construction-batch02/`. No raw or generated geometry is committed.

Next: continue identity/footprint and actual approach-road acquisition from the
batch-01 queue. The new context and parts must **not** be promoted into an asserted
hospital model, mapped T-Mall supports or drivable Expressway decks until those
missing sources are acquired and reviewed.

## 7. Construction batch 03 — source corridor context and station inspection

This batch adds an **isolated horizontal acquisition/context view**, not a
hospital access road or mapped flyover construction. In `/south-construction`,
select **Bunyala–Nyayo–Mombasa · source corridor context**. It combines separately
labelled evidence layers without snapping, welding, resampling or joining their
coordinates. The existing source candidate remains unconfirmed as the hospital.

### Pinned source, precision and coverage

The previously registered OSM major-roads mirror was acquired through the existing
checksum-verifying `tools/acquire_major_roads.py` pipeline:

- Repository: `gflexx/Angani-Labs-Geo-Data`, commit
  `81414c26b31af76fad4c96c917c9355c3beb0af5`.
- File: [`roads_major.geojson`](https://github.com/gflexx/Angani-Labs-Geo-Data/blob/81414c26b31af76fad4c96c917c9355c3beb0af5/roads_major.geojson).
- SHA-256: `9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037`.
- OSM / ODbL 1.0 attribution and derivative-database obligations apply. This
  mirror is explicitly **Shapely-simplified, lossy corridor geometry**; its
  original OSM snapshot date is unknown. A pinned Git commit is not a survey date.
- `data/sources/nairobi_south_approaches.json` explicitly allowlists 26 complete
  supplied features. The original properties and longitude/latitude coordinates
  remain in the generated study alongside east/north metre coordinates. These
  features have only **57 vertices total**: far too sparse to construct lane edges
  or current roundabout junctions.

| Source name/tag | Separate features | Supplied vertices | Sum of individual polyline lengths ≈ m |
|---|---:|---:|---:|
| Uhuru Highway | 4 | 9 | 2,194.244 |
| Bunyala Roundabout | 5 | 10 | 174.257 |
| Nyayo Stadium Roundabout | 5 | 10 | 150.979 |
| Haile Selassie Roundabout | 1 | 2 | 28.343 |
| Mombasa Road | 7 | 18 | 4,526.540 |
| Nairobi Expressway | 4 | 8 | 1,483.248 |

The total **8,557.611 m is a sum of supplied feature lengths**, including parallel
carriageways/overlapping source coverage—not a continuous route length or a claim
of 8.56 km of newly built roads. Roundabout names label source snippets, **not
complete roundabout boundaries or verified present-day layouts**.

The detailed two-way Expressway evidence from the original landmark cache stays
separate, dated and cyan. It has not been replaced by the simplified ochre source.
The new compiler uses exactly the existing local frame
`referenceLat=-1.3064, referenceLon=36.8255`, renderer axes `x/up/-north`.
The view rejects a frame mismatch rather than silently overlaying misregistered
geometry. No original detailed geometry or building plan is changed.

### Tools and inspection controls

- `python3 tools/build_nairobi_approaches.py` verifies both pinned hashes, validates
  a bounded unique allowlist, rejects missing/repeated/malformed/non-finite or
  out-of-area features, and atomically publishes the ignored
  `data/generated/nairobi-south-approaches.json`. `--fetch` restores the verified
  bundle when necessary. The preview launcher runs this after the building study;
  offline preparation requires the cached corridor file and never downloads it.
- Each source feature has independent cumulative metre stations. The selector and
  slider inspect a station **on that feature only**, with segment number, source
  ID and approximate distance. Station order follows source coordinate order,
  **not travel direction**; stations reset to zero on every feature. Slider
  interpolation does not smooth bends, bridge gaps or assert legal access.
- Checkboxes independently show ochre dashed simplified traces, cyan detailed
  Expressway geometry, and existing source building masses. These traces are
  depth-independent drawing overlays, including where buildings overlap; they
  are not occluding physical surfaces. Their flat datum offsets and dash spacing
  are display styling—not elevations, lane widths or road paint.
- **Frame all source evidence** switches from the selected station's local view
  to the whole retained study. Reset restores all evidence layers. Orbit, zoom,
  night, geometry inspection, mobile layout and on-demand rendering are retained.
- A missing/incomplete context response disables only the new option and explains
  how to restore it; candidate, context-building and illustrative assembly views
  remain available. Switching modes disposes prior resources idempotently.

### Boundaries and validation

Still missing: Gandhi Avenue/Musufi Road local geometry, Lang'ata/T-Mall approach
alignment, hospital entrances and verified parcel/building identity; road widths,
node IDs, access/directions/turn restrictions, bridge layers, profiles, clearances
and surveyed support positions. The new source supplies **none of these**. No
junctions, decks, ramps, connecting roads or hospital access have been guessed.
`mapPlacement`, `navigationReady` and `collision` all remain false. The raw and
generated geometry remains ignored; only manifest/tools/tests/docs are versioned.

Validation for this batch:

- **210 Python tests / 28 JavaScript suites passed**; new coverage includes source
  hash enforcement, coordinate/property preservation, missing/duplicate/malformed
  feature rejection, finite/bounded coordinates, segment stationing, common-frame
  enforcement, independent evidence layers and disposal.
- UI typecheck/build, full native build and both CTest suites passed. The updated
  launcher successfully restored the preview in **offline** mode.
- Actual Chromium checks passed for all 26 feature endpoint stations, layer and
  reset controls, overview/day/night/mobile rendering, stable GPU allocations
  when compared at the same overview camera, graceful unavailable-context UI,
  and local-only browser requests. Screenshots were visually reviewed; source
  overlay depth handling avoids z-fighting against the flat study datum.
- Both existing construction/browser regression suites passed, including batch-02
  context/assembly controls, natural city materials and disposal checks.
- Driving `/world` lanes, source buildings, buildings, scenario and presentation
  were compared against the pre-batch snapshot and remained identical. No driving
  renderer, vehicle, manufacturing, terrain or network topology was changed.

Ignored browser artifacts: `data/generated/construction-batch03/`. The next
source task is still local hospital/T-Mall alignment and identity acquisition;
this corridor context is useful for orientation but does not close that gap.

## 8. Construction batch 04 — roads beneath the Expressway, Nyayo and the Sameer corridor

### What is now built and where to preview it

Open **`/south-corridor`**. Set `AURA_START_VIEW=south-corridor` when starting the
preview to open this scene at `/`; `/drive` remains the existing driving game.
The live review session uses this landing-page option. Both the city menu and
older construction study link to the new scene.

This is a substantial **visual construction scene**, not a new driving network:

- **34 separate ground-road features** now have dark asphalt surfaces and
  illustrative edge/centre paint, using complete retained source polylines.
- **28 separately retained Expressway features** have illustrative elevated
  surfaces, slab edges, edge strips, columns and caps. Each feature is built
  independently; breaks in evidence remain breaks. No ramps or junction joins
  have been drawn across missing source geometry.
- **Nyayo Stadium** has its retained outer outline, a hollow stepped bowl,
  reference-inspired green/red/dark seating bands, blue partial canopy, a
  football-field/track study, goal frames and symbolic floodlight gantries.
- **53 source building plans** are extruded independently, with per-building
  focus, dimensions, source ID, source-tagged levels and original evidence link.
  These include retained hospital-area context plus further buildings toward
  South B/C and the eastern corridor. Named examples include Astra Park,
  Bandari Apartments A/B/C, Enzi Heights A/B, Ruby Tower, The Curve By The Park,
  Taah Heights, Euromax Heights, Desert Palm, Maestro Heights and Muzdalifa.
  All names remain source tags, not independent identity confirmations.
- Original **Parkside/Airtel, Sameer and GM/Isuzu-area reference models** sit at
  approximate researched point anchors. They do not masquerade as source
  footprints. Independent source-building/reference/landscape/label toggles make
  the evidence boundary inspectable. Unknown surrounding blocks remain blank.

### New identity and appearance research

Reviewed for this batch on 2026-12-04; commercial photographs were viewed only
as references, not embedded, redistributed or turned into textures:

1. **Airtel Kenya / Parkside Towers:** Airtel's own
   [office directory](https://www.airtel.africa/our-offices-1) explicitly lists
   Airtel Networks Kenya Limited at Parkside Towers, Mombasa Road. This is not a
   claim that every Airtel Africa regional office still occupies that building.
   The [Kenyan shop directory](https://www.airtelkenya.com/ke/personal/airtel-shops)
   also lists the Parkside ground-floor shop.
2. The approximate Parkside point `-1.32509, 36.84873` comes from a
   [secondary directory](https://kenya.worldplaces.me/view-place/49274595-airtel-kenya-parkside-towers-nairobi.html),
   not a survey or a retained building polygon. Appearance was reviewed in the
   [Tuko contact article](https://www.tuko.co.ke/282874-airtel-kenya-contacts-hr-customer-care-offices.html):
   pale horizontal wings, blue glazing, a central vertical glazed element and a
   red roof-sign accent inform an original procedural reference model. Dimensions,
   orientation, storey arrangement and surrounding landscaping are **artistic**.
3. **Sameer Business Park:** the owner's
   [property page](https://sameerafrica.com/property/) describes five units on
   8.8 acres along Mombasa Road, separate office/showroom entrances, parking and
   loading facilities. The [group project page](https://sameer-group.co.ke/real-estate/business-park/)
   describes approximately 500,000 square feet across five blocks and a maximum
   of seven floors. These are reported programme totals, **not individual
   footprint or placement measurements**. The reference uses sand-toned office
   blocks, grey-blue glazed accents and showroom bases; it does not reconstruct
   the exact block arrangement, roof profiles, entrances or helipad.
4. [OSM-derived Sameer site reference](https://mapcarta.com/W895826899):
   representative point `-1.32995, 36.86651`, way 895826899, tagged commercial
   land use. **The site way is not a building footprint.** Only the reported
   representative point is used here, with explicit approximate-anchor metadata;
   no unacquired site polygon has been reconstructed.
5. **GM area:** the [OSM-derived Isuzu listing](https://mapcarta.com/W657065252)
   identifies Isuzu East Africa, formerly General Motors East Africa, on
   Enterprise Road, at approximate site point `-1.32734, 36.87230`. The model is
   generic industrial reference massing (three halls and an office), **not** an
   asserted factory survey, dealership plan or property boundary. The reference
   does not add an Enterprise Road access connection. Sameer Business Park,
   Sameer industrial/tyre premises and the GM/Isuzu site are not conflated.
6. **Nyayo appearance/current-state caution:** the historical bowl/track and
   partial blue canopy were reviewed in an
   [aerial reference](https://www.vantageke.com/news/nyayo-stadium-set-for-canopy-as-government-unveils-fresh-upgrade-plans-zakrj).
   [February 2026 reporting](https://nation.africa/kenya/sports/looming-crisis-of-sports-venues--5349886)
   describes further canopy works. The rendered canopy/interior is therefore a
   **reference-inspired study**, not certification of the current renovation
   state, current seating capacity or athletics-track compliance.

### Geometry, provenance and explicit display assumptions

`data/sources/nairobi_south_corridor.json` keeps compact explicit source way IDs,
source hashes/URLs, approximate-anchor evidence and separate display assumptions.
`tools/build_nairobi_corridor.py` verifies source hashes before compilation and
publishes `data/generated/nairobi-south-corridor.json` atomically. The launcher
runs it after existing source restoration; no additional network dependency is
introduced for this scene.

- Stadium and all 53 buildings use the existing pinned landmark repository
  `Denzy7/HKNA_VFR_Landmarks` at commit
  `a4118f4ebb3ff061e011ab027be257d0e521316c`, cache
  `960a9cbb0900242ffc2f69d803563e0312c721bb.json`, SHA-256
  `1bc2e818d0c4fcfcb1353c3b33317fedecab9f60aa1b2e0bf2cc7148b71735c9`.
  Timestamp: **2026-10-25T14:30:06Z**. Original coordinates, nodes, tags and source
  identities are retained separately from artistic mesh dimensions.
- Nyayo way **9931524** has 37 unique outline vertices (38 including closure),
  approximate enclosing dimensions **248.111 × 164.898 m**, polygon area
  **35,185.893 m²** and perimeter **688.991 m**. This is the supplied stadium
  outline, not a verified parcel or an independently measured seating envelope.
  Interior track/terrace rings are authored scaled/elliptical geometry; the
  illustrative **105 × 68 m** field is not measured from this source. The
  historic source's capacity tag is not promoted as present-day capacity.
- Roads reuse the **same pinned simplified major-road source and checksum as
  batch 03**. The new allowlist extends complete features toward Sameer, within
  reviewed bounds `36.80–36.88° E`, `1.35–1.28° S`. The **62 features have only
  142 supplied vertices total**: this remains lossy corridor geometry, not lane-
  or junction-accurate OSM topology. The detailed batch-01/03 Expressway view
  remains intact and is not replaced by these visual surfaces.
- Widths **9 m per displayed carriageway**, Expressway deck top **8 m**, sample
  support spacing **40 m**, paint spacing, edge/slab details, ground datum,
  stadium heights and all reference model dimensions are **artistic settings**.
  The source has no usable grade/layer/profile/access metadata for these road
  features. Treating named Expressway traces as elevated is a visual scenario,
  not proof that every supplied segment is elevated or at a constant level.
- Building heights remain source-tagged levels × **artistic 3.2 m**. The compiler
  rejects non-ground building tags rather than guessing podium placement.
- All geometry uses the existing metre frame `-1.3064, 36.8255` with renderer
  `x/up/-north`. Ribbons retain the supplied centreline at each source vertex;
  bounded miter offsets produce display edges, not newly claimed road boundaries.
- `mapPlacement`, `navigationReady` and `collision` remain **false**. There is
  no new routing graph, traffic simulation, bridge clearance or real emergency
  access claim. The visual meshes are not silently installed into `/drive`.

### Preview controls and implementation

Choose Nyayo, below-Expressway, Airtel, Sameer, GM/Isuzu or whole-corridor focus;
use the building list to inspect any of the 53 retained plans. Orbit/zoom and
camera reset are independent of evidence-layer toggles. Day → dusk → night
updates existing procedural facade lighting; geometry inspection exposes the
actual meshes. The layout supports mobile and reduced-motion interaction.

`tools/south_corridor.js` reuses existing source-prism and procedural-material
modules. Paint, columns, caps, frames and repeated block details use shared
material/layer instance batches. Geometry, materials and generated text-label
textures are explicitly disposed once on exit. Rendering is on demand with a
pixel budget; the scene does not request remote maps, photos, fonts or models.
Only authored manifests, code, docs and synthetic tests are tracked. All raw,
compiled and review images remain ignored under `data/raw` / `data/generated`.

### Validation

- **217 Python tests / 29 JavaScript suites passed**: hashes, exact retained
  geometry/tags/IDs, missing/duplicate/bounded allowlists, closed/simple/finite
  rings, stadium identity checks, approximate-anchor separation, finite display
  dimensions, source-centred ribbons, ground/elevated separation, finite mesh
  buffers, independent layers and idempotent resource disposal.
- Full native build, **both CTest suites**, UI typecheck/build passed. The updated
  launcher successfully prepared the corridor in offline mode; corrupt pinned
  sources still fail verification rather than silently fetching replacements.
- Actual Chromium/GPU checks passed: six main cameras, **all 53 building
  cameras**, all seven layers, ground-only inspection, day/dusk/night, geometry,
  reset, mobile/reduced-motion, stable allocations after repeated focus changes,
  and zero external browser requests. Screenshots were visually reviewed and
  remain ignored in `data/generated/construction-batch04/`.
- `/` now opens the corridor when opted in through `AURA_START_VIEW`; `/drive`
  still opens the driving renderer. Driving lanes, buildings/source buildings,
  scenario and presentation JSON remain identical to the pre-batch snapshot.

**Remaining:** acquired footprints for Parkside, Sameer's five buildings and
GM/Isuzu; exact local streets/junctions and legal access; stadium interior/current
renovation drawings; road widths, road/deck profiles and actual supports. The
reference models are useful scenery, but none close these evidence gaps.

## 9. Construction batch 05 — all three roundabouts, BS, Commercial and Odeon

The user confirmed **all three** CBD-to-Mombasa approach roundabouts. The same
`/south-corridor` scene now adds six selectable focus areas:

- **Haile Selassie / Uhuru Highway roundabout**;
- **Bunyala roundabout**;
- **Nyayo / Mombasa Road roundabout**, distinct from the stadium camera;
- **BS / Central Bus Station area**;
- **Commercial stage / National Archives area**;
- **Odeon / Latema–Tom Mboya area**.

When the CBD extension is available, the preview opens at Haile Selassie. All
previous stadium, building, Airtel/Sameer/GM and corridor controls remain. There
are separate detailed-CBD-street and CBD-building controls and a selector for
**123 additional retained source building plans**. The southern selector still
contains its original 53 plans. Small rings identify camera-reference points;
they are **not roundabout islands, terminal boundaries or boarding bays**.

### Stage identities: researched, not guessed from similar names

- [Commercial / BS stage research](https://www.kenyans.co.ke/news/116613-commercial-otc-ambassadeur-interesting-ways-nairobi-stages-got-their-names)
  places Commercial at **Kenneth Matiba Road / Tom Mboya Street**, behind the
  National Archives, and BS around Temple Road between Mfangano and Uyoma. In
  particular, **Commercial here is not Commercial Street in Industrial Area**.
- The [archival Central Bus Station description](https://jambonairobi.co.ke/services/public-transport/road-transport-nairobi-outskirts/central-bus-station/)
  corroborates the Temple Road area. Its historic route table is **not** treated
  as a current timetable, legal turn list or new simulated route.
- The [archival Latema stage description](https://jambonairobi.co.ke/services/public-transport/road-transport-nairobi-outskirts/latema-rd-matatu-stage/)
  and [Odeon location reporting](https://www.kenyans.co.ke/news/94224-odeon-how-colonial-cinema-theatre-turned-most-famous-bus-stage)
  place Odeon at **Latema Road / Tom Mboya Street**. A conflicting search result
  positioned an “Odeon stage” in Westlands; it was **not used** for this CBD scene.
- The camera references are retained source nodes: **56233483** at the Commercial
  street intersection, **30986882** at Odeon's intersection and **1395081593** at
  Temple/Uyoma for the BS-area camera. The compiler verifies that each node is
  present on both stated source streets and has consistent coordinates. These
  are street-reference points, **not claims of exact passenger boarding points**.
  BS's terminal outline, bays, platforms and entrances remain unacquired, so no
  depot plot or canopy arrangement has been invented.
- Odeon building **way 123316935** is available in the pinned CBD source. Its
  complete 19-corner plan (20 coordinates including closure) is now extruded.
  Its source has no height/floor tag; the **12 m display height and facade are
  explicitly artistic**, not an asserted cinema reconstruction.
- National Archives **way 78308386** uses its complete retained plan, source
  height tag of 12 m (not independently surveyed), source-informed green roof
  and an authored heritage facade treatment. Other unnamed buildings keep their
  original IDs and are not assigned stage or landmark identities by proximity.

### Source precision and geometry handling

`data/sources/nairobi_cbd_stages.json` explicitly allowlists every imported way.
`tools/build_nairobi_cbd_stages.py` verifies pinned source hashes, preserves
original nodes/coordinates/tags and writes the ignored
`data/generated/nairobi-cbd-stages.json` atomically. The launcher compiles it
from already-restored sources; it introduces no new network fetch dependency.

1. **153 detailed ground-street pieces** and **2 retained Expressway bridge
   alignments** come from the existing pinned landmark cache
   `0c43344187533c4d2df5b00164fede63d596ac0d.json`, SHA-256
   `8f582720769987dfc83a85758687c1415809d9737e32caf2bb012d9cb8dc6628`,
   repository/commit as in batch 04. These preserve every complete source
   coordinate/node sequence, not simplified replacements. Selected streets
   include Haile Selassie Avenue, Uhuru Highway, Tom Mboya, Kenneth Matiba,
   Latema, Temple, Mfangano, Uyoma, Hakati, Sheikh Karume, Luthuli, Ronald Ngala
   and relevant Moi Avenue pieces. Partial coverage is not a complete CBD grid.
2. **Haile Selassie roundabout:** six separately supplied ways tagged
   `Haile Selassie Roundabout` form a connected closed cycle using **identical
   original endpoint node IDs**. The audit checks endpoint degree and graph
   connectivity; it does not snap coordinates or invent missing edges. The
   scene still renders the pieces separately, with artistic ribbon widths. No
   central-island boundary, current lane configuration or legal turn is inferred.
3. **Bunyala and Nyayo roundabouts:** only the batch-03/04 **lossy simplified
   corridor pieces** are available. Their source shapes remain unchanged. Their
   UI explicitly says simplified coverage; the audit does not claim original
   node closure because this mirror lacks node IDs. No smooth circle, guessed
   island or fabricated continuation was substituted for those pieces.
4. Detailed source **way 1115311194** supersedes the same simplified way ID at
   render time, avoiding an overlapping duplicate. Other source records remain
   intact. This is an exact-ID replacement, not proximity-based alignment or
   merging of snapshots. The two retained northern Expressway alignments are
   rendered in the Expressway layer, so that toggle also hides them. Their
   constant 8 m deck level/support spacing remains artistic, not a bridge survey.
5. **114 CBD buildings** come from the existing mirror
   `drwjkirkpatrick-web/ascii-city` at commit
   `6f27db9bafe1ad6e4c229e72b3bd40da6634c0a0`, file
   `ascii_city/data/nairobi_osm.json`, SHA-256
   `7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3`.
   Its original OSM snapshot date is **unknown**, retained as null rather than
   replaced by the acquisition date. Another eight nearby high-rise plans come
   from the batch-04 building cache, plus Archives from cache
   `4fc74de4de5eb8c25570082e6da9fb5172f5661e.json`, SHA-256
   `7585b44893c830f74b37e0d48e9aa51af30de67455629495ff035de9f6f35556`.
   All cache URLs remain pinned in the manifest and generated source metadata.
6. The building compiler checks complete closed/simple rings and fails on missing
   nodes rather than truncating or skipping them. Height precedence is source
   height tag, otherwise source levels × artistic 3.2 m, otherwise an explicitly
   **artistic 12 m default**. Missing floor counts remain null; the inspector says
   “source floor count unavailable” instead of turning the default into evidence.
7. All geometry stays in the existing local metre frame. Widths remain artistic:
   9 m ordinary display ribbons and **6 m shared/living streets**. Source-tagged
   `living_street` segments (notably Latema) are retained but receive no authored
   dashed centre paint. Painting elsewhere is a display convention, not traffic
   regulation. Bridge/layer/tunnel-tagged ground candidates are rejected; the
   two explicit bridge IDs require their original bridge/layer tags.

All pieces are **visual scenery only**. No route between the stages, junctions,
BS depot or Mombasa Road has been invented or promoted into driving topology.
Unknown local blocks remain blank, not asserted vacant plots. Stage ownership,
current routes, bus bays, signal timings, island landscaping and emergency access
remain unverified. Original geometry and inspection textures remain ignored;
only manifests/tools/docs/synthetic tests are tracked.

### Validation and preview behavior

- **225 Python tests / all 29 JavaScript suites passed**, including three-source
  hash checks, missing-node failure, stage/reference-street matching, bounded
  unique allowlists, source height unknowns, exact-ID supersession, closed-cycle
  connectivity checks, independent evidence layers, no source mutation and
  disposal. Ground/building and bridge source arrays retain separate identities.
- Full native build, both CTest suites, UI typecheck/build passed.
- Actual Chromium passed all six new focus cameras, **all 123 CBD-building
  cameras**, explicit unknown-height labels, ground-only Haile inspection,
  layer toggles, night/mobile, stable geometry allocations across repeat focus
  changes, zero external browser requests and unchanged driving-world JSON.
- Batch-04 browser coverage also passed after the extension. Its GPU allocation
  bound accounts for the additional retained CBD geometry rather than requiring
  the old smaller scene's allocation count.
- If the optional CBD response is unavailable, only the six new focus entries and
  CBD-building selector are disabled; the original southern corridor remains
  available with a visible restoration message. The browser tests this fallback.
- Review screenshots: ignored `data/generated/construction-batch05/`.

## 10. Batch 06 — Sameer clearance, frontage and surrounding infill (2026-12-04)

### Research and evidence limits

The user's direct observation corrected the reference scene: Sameer should not
sit on the highway and has a fence, pedestrian footpath and water gabion.
Research supports the five-unit office/showroom composition and secure compound:

- Owner: <https://sameerafrica.com/property/> describes **8.8 acres** and five
  units, office/showroom entrances, surface/underground parking and loading bays.
  Site area is not floor area and neither supplies surveyed building footprints.
- Secondary listing: <https://finlay.co.ke/listings/sameer-park> explicitly lists
  a **fenced / walled compound**, five commercial blocks and glass-fronted showrooms.
- Appearance references: <https://classic-mouldings.com/our-projects/sameer-park/>
  and <https://www.tysons.co.ke/property/sameer-business-park-mombasa-road/>.
  Search thumbnails show tan facades and tall blue-glass bays. The Tysons page
  itself failed to fetch. Images are local, ignored research references under
  `data/raw/references/sameer/`, not embedded or licensed for redistribution.
- No acquired source verifies the precise external footpath, gabion channel,
  fence boundary, gate, levels or drainage dimensions. These details implement
  the user's observation as **authored scenery**, not hydrological/structural
  engineering or cadastral evidence. No gate/access-road location is asserted.
- The commercial-site way 895826899 is **not a building footprint**. The pinned
  building cache contains no additional Sameer footprints in the inspected
  southern bounds; no inferred warehouses or factories fill that gap.

### Sameer fix

`tools/corridor_frontage.js` is a pure, bounded display-layout/audit helper.
The previous east–west unrotated blocks and oval vegetation loop could extend
into the road. The replacement uses the nearest retained Mombasa Road segment
(way/1302600954) only as an orientation guide. The source anchor remains intact;
the artistic display centre is explicitly separate. Neither source roads nor
source buildings are translated, joined or reshaped.

The new layout contains five tan office/showroom reference blocks with blue
vertical bays, open perimeter rail fencing, an exterior footpath, and two
stone-filled wire-basket edges around a **dry illustrative drainage bed**.
It does not assert a permanent water level or surveyed watercourse. Back-row
reference vegetation replaces the road-crossing oval. The foreground details
have an independent **Sameer · artistic fence / path / gabions** layer.

Authored dimensions: 224 m reference frontage; 2.5 m footpath; 2.2 m fence;
0.8 m-high, 0.7 m-wide gabion edges; 1.5 m bed; office blocks 22 m high.
These are display choices, **not measured site dimensions or code compliance**.
No full-site paving polygon is added or presented as a parcel.

The audit checks polygon intersection/containment and edge distances against
**every rendered ground and elevated road ribbon**, including the optional CBD
extension, not just the nearest centreline. It includes the projecting showroom,
glass prow, roof canopy, tree crowns and requested frontage elements. Fence
post end extents are included. A bounded, landward-only adjustment is possible;
unsatisfiable placements fail instead of moving a road. Prepared source inputs
need no extra adjustment and have approximately **2.9 m minimum modelled road-edge
clearance**. This number measures artistic scene geometry, not a real setback.

Rendered prism corners are tested against their rotated audited envelopes,
avoiding a false pass from checking an unrotated bounding box or wrong Euler axis.

### Surrounding source expansion

No new network acquisition or invented geometry was needed for these additions:
all inputs remain pinned and SHA-256 verified before compilation.

- The existing landmark cache supplies **54 additional plans with tagged levels**:
  33 in the broad Nairobi West → South C/western-corridor selection and 21 in
  southern residential surroundings. This is a geographic selection, not an
  authoritative neighbourhood boundary. Named source records include Geomaps
  Centre and Westpointe Apartments; names remain source-tag identities rather
  than independently confirmed tenants/architecture. Total corridor buildings:
  **107** (previously 53). Height remains artistic 3.2 m per source-tagged level.
- The existing CBD mirror supplies **14 additional central business-block plans**
  around the Kenyatta Avenue business area, including source-tagged Ellis House,
  Travel House and adjacent blocks. Total CBD buildings: **137** (previously 123).
  Unknown source heights still use the labelled 12 m display fallback; no floor
  count or famous-landmark likeness is invented.
- All exact allowlists and selection notes live in
  `data/sources/nairobi_south_corridor.json` and `nairobi_cbd_stages.json`.
  Raw and generated geometry stays ignored. Counts for roads, stage cameras and
  junction geometry remain unchanged. Individual source-building inspection is
  available for every imported plan; west/south area cameras are added.

### Validation and review

- Python regression suite: 225 tests passed; all 30 JavaScript suites, UI
  typecheck/build, 2/2 CTests and offline preview preparation also passed.
- `tests/corridor_frontage_tests.js`: polygon separation/touching/crossing/
  containment, reversed guide direction, required detail types, bounded setback,
  missing/nonfinite/impossible inputs, source immutability, actual prepared-data
  clearance and matching rendered prism corners passed.
- Existing corridor JS tests and all three Chromium batches 04/05/06 passed:
  all 107 southern/western and 137 CBD building cameras, independent layers,
  Sameer close-up, lighting, mobile, fallback, stable geometry allocation,
  no external browser requests and unchanged driving-world responses.
- Screenshots and audit: ignored `data/generated/construction-batch06/`.
  Reviewed Sameer day/close and western-area screenshots. Sparse western coverage
  is left visibly sparse rather than presented as complete city construction.
- `/south-corridor` now opens Sameer; `?focus=nairobi-west`,
  `?focus=south-residential`, and the existing CBD targets remain available.
  Focus selection/reset stays synchronized with URL-selected cameras.

These remain isolated visual construction studies. Driving topology, collision,
vehicle/manufacturing behaviour and global lighting/material systems are unchanged.

## 11. Batch 07 — NextGen, Lab & Allied, Panari bank and GM-side gate (2026-12-04)

### User identification and scope

The user identified logistics near Sameer, a lab on the opposite side, I&M,
“AGR”, GM toward Lang'ata, Sameer's main gate near GM, and toll infrastructure
around Airtel/NextGen. In clarification, **AGR means AGL (Africa Global
Logistics)**. The other site was described as “mombasa road logistics sth of
sort”; the named **Mombasa Road Logistics Park is a candidate, not a confirmed
match**. This distinction is retained in the scene's research list.

Implemented in the isolated corridor preview:

- **NextGen reference building:** a bowed glass frontage with cream slab edges,
  red bands and alternating red/cream vertical members. Uses a published
  representative point, not an acquired building footprint. Its 88 × 60 m
  nominal envelope (90 × 62 m clearance audit), 27 m height and eight visible
  reference storeys are authored dimensions. They do not resolve conflicting
  directory floor counts or prove the actual footprint/orientation.
- **Laboratory & Allied reference:** a coarse relative-position model opposite
  Sameer, west of Libra House. The company profile describes a 70 × 53 m,
  three-floor general-production block. The model adopts those reference
  dimensions but **11 m height, facade, orientation and rooftop equipment are
  artistic**. No medical-hospital identity or patient service is inferred from
  directory categorisation: this is a pharmaceutical manufacturer.
- **I&M Bank at Panari Centre:** an **area label only**, not a fictitious standalone
  bank building opposite Sameer and not a surveyed bank unit/doorway.
- **Sameer GM-facing reference gate:** user-observation-based end-fence opening,
  retracted gate leaf, piers and a small guardhouse. The clear model opening is
  14 m (pier centre spacing accounts for 1.2 m pier thickness). End-fence segments
  are split rather than drawing a solid fence across the opening. Position and
  dimensions remain artistic; no connection to the highway, invented driveway,
  parcel entrance coordinate, or right to enter is asserted. This is a reference
  compound detail, not a surveyed Sameer industrial main gate.
- **Southern Bypass toll-area labels:** separate Airtel/NextGen area cameras,
  based on the historical entry-area description. Labels use the retained
  nearby road trace; neither is a mapped toll-booth node or a new road link.
- **Detached UNPLACED toll assembly:** an explicitly non-geographic construction
  bay at display coordinates [7200, 800], separate from all corridor roads. Four
  artistic lanes, canopy, islands, booths, barrier arms and green/amber indicators
  provide a visual assembly study, **not the actual lane count, ramp layout,
  booth coordinates or payment implementation**. No toll tariff is asserted.

The existing GM/Isuzu reference stays in place. “Toward Lang'ata” does not create
an unverified road link or reverse/relocate existing source geometry.

### Sources and placement limitations

Research register: `data/sources/nairobi_corridor_district.json`. The compiler
`tools/build_corridor_district.py` projects bounded reference points, preserves
precision labels, rejects misplaced types/invalid URLs and enforces null point /
footprint for unresolved sites. It is invoked by the existing corridor compiler;
no new network dependency or raw map replacement is introduced.

- NextGen: <https://mapcarta.com/W456321428> publishes representative point
  **[-1.32389, 36.84365]** for building way/456321428. **The way geometry was not
  acquired**. Other directories place the mall about 50 m away; do not treat the
  point as a building corner or doorway.
- <https://nation.africa/kenya/counties/nairobi/nextgen-mall-developers-owners-entangled-in-row-69276>
  describes the mixed-use mall's eight floors and broader development.
- <https://www.kenyans.co.ke/news/66700-section-nextgen-mall-along-mombasa-road-put-auction>
  supplies exterior appearance references: red/cream curved balcony/slab facade
  and blue glazing. Two search-thumbnail references are kept locally under
  ignored `data/raw/references/nextgen/`. No reference photograph is embedded or
  redistributed with the game.
- Lab identity / street / plot: <https://www.laballied.com/contact>, plot 209/10349,
  Mombasa Road. <https://app.tradeatlas.com/en/firms/laboratory-allied-limted/38c811a0b36b0bfb>
  corroborates “opposite Sameer Business Park”.
- Lab coarse position: <https://mapcarta.com/W663158980> publishes Libra House at
  **[-1.3316, 36.86649]**, with Laboratory & Allied approximately **150 m west**.
  The compiler explicitly derives that offset in the local frame. This is a
  **relative area reference**, not independently acquired lab coordinates.
- Company-hosted profile:
  <https://irp-cdn.multiscreensite.com/4601904f/files/uploaded/Labratory%20%26%20Allied%20-%20Corporation%20Profile.pdf>
  describes the two production blocks and the general block's 70 × 53 m / three
  floors. Only general reference massing is implemented, not internal process,
  plant access or the other block's unknown dimensions.
- I&M official branch directory:
  <https://www.imbankgroup.com/ke/atms-branches/branches/> confirms **Panari Centre,
  Mombasa Road**. <https://mapcarta.com/32809016> supplies a Panari hotel area point
  **[-1.32867, 36.85591]**, not the bank's precise unit.
- Historical toll guide, dated **2022-05-11**:
  <https://www.kenyans.co.ke/news/75502-nairobi-expressway-list-all-toll-stations-and-guide-entranceexit-points>
  identifies Southern Bypass entries near NextGen and Airtel and exits toward
  Likoni Road / DTB. This is area context, **not current turn guidance**. No exact
  ramps, booths or lanes are acquired or generated from the text. A service-centre
  article mentioning opposite GM is not substituted for a toll-plaza location.
- AGL: <https://www.aglgroup.com/en/transport-logistique-afrique/kenya> confirms the
  company and lists a Nairobi office on **Airport North Road**. Its exact site in
  the user's described corridor remains unresolved. A directory distribution
  centre elsewhere and the Syokimau SEZ are **not moved next to Sameer**.
- Logistics candidate: <https://www.signaturelandscapes.co.ke/project/12> confirms
  a named **Mombasa Road Logistics Park** landscaping project, and tenant
  <https://africasafaritrips.com/contact/> lists a “Kifaru Unit” there. Neither
  establishes a point/footprint or confirms it is the user's intended place.
  **AGL and this candidate remain unplaced in the research panel.**

### Implementation, geometry and checks

`tools/corridor_district.js` creates the optional reference group. Its bounded
placement audit checks **entire oriented envelopes** against all rendered road
ribbons, existing source-building plans and the Sameer reference compound.
Published/derived reference points remain separate from any landward display-only
adjustment. Actual prepared data requires zero adjustment: approximately 27.2 m
clearance for NextGen and 39.1 m for Lab (minimum of road / existing-mass distances,
**not real surveyed setbacks**). Impossible placement fails instead of modifying
source geometry. The detached toll assembly has no geographic placement claim.

Two independent layers separate district models and research labels. Existing
source building counts remain **107 corridor + 137 CBD**; these new reference
masses do not inflate source counts. The optional district can be absent without
breaking the original corridor/CBD studies; unavailable focus choices are disabled.
Pending-site entries use text nodes, not untrusted HTML. No source arrays, driving
links, collision geometry, vehicle/manufacturing code or global lighting changed.

Validation:

- **231 Python tests / all 31 JavaScript suites passed**, including six new
  compiler tests and new JS placement/render-envelope/gate checks.
- Chromium batches **04, 05, 06 and 07 passed**: all existing source-building
  cameras plus seven district/gate/toll cameras; independent layers; day/night,
  mobile; stable geometry allocations; missing optional district fallback;
  no external browser dependencies; exact unchanged `/world` responses.
- Reviewed NextGen frontage, gate opening and unplaced toll assembly screenshots;
  adjusted camera angles/labels so references do not obscure the relevant shapes.
- UI typecheck/build, 2/2 CTests, offline preview preparation and
  `git diff --check` also passed.
- Evidence: ignored `data/generated/construction-batch07/`, including audit JSON.
- Preview choices: `?focus=nextgen`, `lab-allied`, `im-panari`, `sameer-gate`,
  `toll-airtel`, `toll-nextgen`, `toll-assembly`. Default remains Sameer.

**Still not complete:** precise AGL / Logistics Park placement, surveyed lab /
bank / mall footprints, actual Sameer main-entrance coordinates, and mapped toll
booth/approach geometry. These gaps are surfaced rather than filled with fake map
features.

## 12. Batch 08 — Sameer appearance and Airtel route research (2026-12-04)

### Current appearance decision — previous model preferred

The user rejected the Batch08 Sameer appearance revision and requested the previous
model. The active scene returns to five taller tan office blocks (22 m artistic
body height), projecting low showrooms, vertical blue glass bays and flat roof
canopies. The new glazed lower podium, raised upper offices, glass mullion grids
and sloped caps are removed. The approved gate, perimeter, footpath, drain/gabions,
placement and minimum road clearance remain unchanged; Airtel research and its
12 source traces remain active. Regression tests now assert the restored flat
geometry and office/showroom heights instead of the rejected 21 m design.

The following appearance-review notes describe the **superseded experiment**, not
the active model. Research references are retained without treating their photos
as surveyed dimensions.

### Superseded Sameer photo review, not a height survey

The owner describes five blocks with a **maximum of seven floors**, not seven
floors on every block, and supplies no measured building heights:
<https://sameer-group.co.ke/real-estate/business-park/>. The May 2008 planned
six-floor main-building description at
<https://www.itworldcanada.com/article/kenya-to-have-a-business-park-in-18-months/2905>
is historical design context, not an as-built survey.

Reference photographs at <https://classic-mouldings.com/our-projects/sameer-park/>
and the street-view photographs in
<https://www.skyscrapercity.com/threads/mombasa-rd-sameer-business-park-25million-u-c.911644/>
informed fewer repeated upper office rows, a substantial glazed lower section,
vertical glass bays, tan framing and sloping roof edges. These images were viewed
as references only; they are not embedded or redistributed in the game. Local
reference downloads stay ignored under `data/raw/references/sameer-review/`.

The authored frontage now uses three lower glazed bands and three upper office
bands. **Bands are visual divisions, not certified floor counts.** The lower
podium is 9.6 m high; upper offices start at 9.6 m with their sloping body reaching
20.65 m. Sloping cap vertices span 19.8–21.0 m; full-height glass bays reach 20.6 m.
**The 21 m roof peak is artistic, not a measured or inferred real-world height.**
The approved road-aligned reference placement, 14 m gate opening, fence, footpath,
gabions and drain remain unchanged. Minimum rendered-road clearance is still
2.8662392701820782 m, a model-envelope audit rather than a surveyed setback.

### Airtel / Parkside: named context versus acquired geometry

- Airtel's office directory identifies Parkside Towers, Mombasa Road:
  <https://www.airtel.africa/our-offices-1>. It supplies no internal road plan.
- A June 2026 temporary footbridge-work diversion report mentions Likoni and
  Enterprise toward the GM area:
  <https://www.kenyans.co.ke/news/124191-kenha-announces-24-hour-closure-mombasa-road-nairobi-expressway-section>.
- Another June 2026 temporary plan mentions Hillocks, Maasai and Southern Bypass
  Link Road:
  <https://www.standardmedia.co.ke/national/article/2001550704/kenha-to-close-sections-of-waiyaki-way-and-mombasa-road-for-footbridge-works>.
- The historical 2022 toll-area account in section 11 remains area context only.

These reports are **not current directions** or evidence for assigning road
names to unnamed source lines. The cached detailed-highway extracts inspected
cover other areas; no suitable internal Parkside road plan was found.

`data/sources/nairobi_airtel_routes.json` selects twelve complete simplified
LineStrings from the existing pinned GitHub major-road mirror. SHA-256
`9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037` is checked
before compilation. Six retain their source name **Southern Bypass** (gold);
six remain **unnamed primary** (blue). `tools/build_airtel_routes.py` validates
the allowlist, bounded coordinates/classes and research register using the
existing approach compiler. Source commit/URL provenance remains in the generated
source record; raw and generated geometry remain ignored.

Each original line is rendered independently in `airtelRoutes`, with no inferred
joins, widths, grade separation, ramps, lanes, toll booths or legal turns. Complete
source lines are retained, including bypass sections extending beyond the immediate
Airtel frontage. A small shared display lift prevents z-fighting; it is not road
elevation. This is an inspectable **horizontal trace study, not new driveable roads**.
The source building/road inventories remain 107 corridor buildings, 137 CBD
buildings, 62 base road features and 153 CBD street pieces.

Open `/south-corridor?focus=airtel-routes`, select individual traces from the
Airtel selector, or use `?focus=trace:way/336024448`. The independent layer can be
hidden; missing optional trace data disables its controls without breaking Sameer.
**Unfinished:** Parkside internal circulation/entrances/parking, detailed plans for
the named surrounding streets, current legal turns, surveyed elevations and exact
toll/ramp connections. These are not fabricated. AGL / logistics placement remains
unresolved as documented in section 11.

### Validation

- **236 Python tests and all 32 JavaScript suites pass.** New synthetic compiler
  tests cover source preservation, SHA failure and invalid inputs; renderer tests
  check all twelve exact line buffers, no invented edges, source immutability,
  true sloping roof vertices, full 21 m envelope and preserved clearance.
- Chromium batches **04–08 pass**, including every new trace camera, Sameer
  day/night/gate, isolated layer, mobile width, stable geometry allocations,
  absent-trace fallback, no external browser dependencies and unchanged `/world`.
- UI typecheck/build, **2/2 CTests**, offline preview preparation and
  `git diff --check` pass. No vehicle, manufacturing or global-lighting changes.
- Visually reviewed Sameer day and Airtel trace overview screenshots; evidence
  and audit JSON are ignored under `data/generated/construction-batch08/`.

## 13. Batch 09 — bulk Mombasa Road construction (2026-12-04)

### Scope and bulk research decision

The user requested bulk research **before** construction along Mombasa Road,
followed by the southern, eastern and Thika Road parts of Nairobi. This pass
extends the existing scene rather than replacing approved landmarks or calling
unknown areas vacant. Sameer's preferred office/showroom model, gate, fence,
footpath, gabions, drain and 2.8662392701820782 m modelled road clearance are
unchanged. No vehicle, manufacturing, driving topology or global lighting changes.

The bulk inventory checked the eight pinned landmark/cache files and the existing
major-road mirror. The broad high-rise cache supplies only **four unused building
plans** in the approved Imara/Cabanas extension bounds; the other inspected caches
largely cover different areas. It would be misleading to fill the industrial
strip with made-up warehouses labelled as source buildings. Instead this pass
combines those four exact plans, a much larger road-trace selection, and six
explicitly artistic landmark reference models researched together.

### Landmark research register

All published points are representative locations, not acquired building corners,
entrance coordinates or parcel boundaries. Model orientation follows the nearest
retained Mombasa Road guide for display, **not a surveyed real-world bearing**.
Reference photographs informed motifs only; photos are not embedded or licensed
for redistribution. Ignored working copies are in
`data/raw/references/mombasa-bulk/`.

| Reference | Identity / location evidence | Implemented reference motif and limits |
|---|---|---|
| Capital Centre | Owner <https://capitalcentre.co.ke/> confirms Mombasa Road; OSM-derived representative point <https://mapcarta.com/W95636755> at [-1.31641, 36.83468] | Low-rise retail wings and long gabled covered arcade informed by interior reference photos. Exterior envelope, bearing, heights and proportions are artistic, not an acquired mall plan. |
| Eka Hotel | Owner <https://ekahotel.com/contact/> confirms Southern Bypass interchange; <https://www.expertafrica.com/kenya/nairobi/eka-hotel/google-map> publishes 1°19′28.3″S, 36°50′41.5″E | Two low-rise room wings, cream walls and framed entrance. Photograph <https://www.expedia.com/Nairobi-Hotels-Eka-Hotel-Nairobi.h5197520.Hotel-Information>. Four visual bands and all dimensions artistic. Historical room/floor descriptions are not treated as a current survey. |
| Ole Sereni | Owner <https://ole-sereni.com/contact-us/>; representative point <https://mapcarta.com/32591554> at [-1.32709, 36.84562] | Original Ole Sereni, **not Emara**: stone-coloured wings, red-brown entrance frame, dark glazing, overhanging roofs. Photo reference <https://hotelolesereninairobi.all-hotels.com/>. Height, plan and band counts artistic. |
| Panari Hotel / Centre | Owner <https://www.panarihotels.com/hotel-nairobi/contact-us/>; representative point <https://mapcarta.com/32809016> at [-1.32867, 36.85591] | Blue-glass tower, pale vertical core, podium glazing and horizontal bands. Reference <https://www.trip.com/hotels/nairobi-hotel-detail-754799/the-panari-hotel/>. Twelve visual bands are artistic; no exact I&M unit or surveyed hotel plan is asserted. Existing bank remains an area marker. |
| The Boma Nairobi | Owner <https://www.theboma.co.ke/the-boma-nairobi/> confirms Red Cross Road / Bellevue; published point <https://www.coordinatesfinder.com/coordinates/58969-the-boma-nairobi> [-1.324356, 36.833639], broadly corroborated by <https://www.travelmyth.com/Nairobi/Hotels/The-Boma-Nairobi_tmid219542> | Blue-glass slab, pale shading bands, entrance canopy and glazed roof dome, based on owner exterior photo <https://www.theboma.co.ke/the-boma-nairobi/location.html>. This is **not Boma Inn**; all dimensions and room divisions artistic. |
| Southfield Mall | Owner <https://www.southfieldmall.co.ke/about> confirms Airport North Road and describes a four-storey concept; OSM-derived representative point <https://mapcarta.com/W663223937> [-1.32881, 36.89063] | Tall columns, broad canopy, retail glazing and projecting terrace bands. Reference <https://www.tripadvisor.com/Attraction_Review-g294207-d16857552-Reviews-Southfield_Mall-Nairobi.html>. Owner page mixes proposed-design prose and differing area/parking figures; these are not promoted to as-built surveyed dimensions or a parking layout. |

Two additional cameras/labels have **no invented model geometry**:

- **Cabanas / Airport North approaches:** bus-stop area point
  <https://mapcarta.com/N6208217427> [-1.33559, 36.89323]. It is not a mapped
  interchange boundary or proof of a ramp connection.
- **Imara Daima railway station area:** Kenya Railways confirms the station in
  <https://krc.co.ke/nairobi-commuter-rail-service/>. Published OSM node-history
  point <https://www.openstreetmap.org/node/242166302/history>
  [-1.3283403, 36.8742201] supplies location context only. No tracks, platform,
  service frequency, timetable or entrance is drawn from the prose.

### Retained geometry and bounded pipeline

`data/sources/nairobi_mombasa_bulk.json` is an explicit allowlist, not a runtime
web search or automatic nearest-name assignment. `tools/build_mombasa_bulk.py`
verifies both input hashes, unique bounded identities, classes, finite coordinates,
complete source rings/nodes, ground-level buildings, source levels, reference
URLs/status and bounded artistic envelopes. Existing base/Airtel road IDs and
base building IDs cannot be reintroduced. The preview launcher automatically
compiles the extension as part of `tools/build_nairobi_corridor.py`; it requires
no new raw download beyond already pinned inputs.

- **117 complete simplified road LineStrings** from the pinned
  `gflexx/Angani-Labs-Geo-Data` mirror, commit
  `81414c26b31af76fad4c96c917c9355c3beb0af5`, `roads_major.geojson`, SHA-256
  `9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037`.
  Every vertex, source name and independent feature identity is retained. Source
  node IDs, road widths, access, grades and connectivity remain null/unknown.
  The new selection includes source-named Mombasa Road, Nairobi Expressway,
  Airport North Road, Outer Ring, Old Mombasa Road, ICD Road and further airport /
  bypass context. Names are taken from source tags, not assigned from articles.
- **42 of these pieces** (25 source-named Mombasa / Nairobi–Mombasa and 17
  Expressway) also receive optional visual ribbons using the existing artistic
  A8 convention: 9 m ground width / 8 m Expressway width / uniform 8 m deck
  elevation. This is **not acquired grade separation or a current lane plan**.
  Primary connectors stay widthless horizontal lines; no ramp geometry, joins or
  legal turns are inferred. A slight depth-buffer offset prevents coplanar display
  flicker without moving source vertices.
- **Four complete building plans:** ways 1053938558, 1054658299, 1063520737 and
  1319873095 from the pinned `960a9cbb0900242ffc2f69d803563e0312c721bb.json`
  landmark source. SHA-256
  `1bc2e818d0c4fcfcb1353c3b33317fedecab9f60aa1b2e0bf2cc7148b71735c9`.
  Original rings, node IDs, tags and timestamps are retained. Heights remain
  artistic 3.2 m per source-tagged level; unnamed buildings stay unnamed.
- No geometry enters the driving graph: `mapPlacement`, `navigationReady` and
  `collision` remain false; `connectionPolicy` is `none-no-inferred-joins`.
- Source totals are **111 corridor + 137 CBD building plans** (248), with old
  inventories kept separate for compatibility. The 117 new traces do not replace
  the existing 62 base roads, 12 Airtel study traces or 153 CBD street pieces.
  Six new artistic references do not inflate source-building counts.

### Rendering, clearance and inspection

`tools/corridor_bulk.js` provides six distinct reference compositions, shared
instanced box parts, flat-shaded pitched roofs, a glazed Boma dome and selective
local night-window panels. Winding accounts for either side of the road-aligned
frame. Local night-window intensity follows the existing day/night slider;
existing landmark materials and global illumination are not changed.

The bounded placement audit reuses `corridor_district.place` against existing
road ribbons, a **9 m display-only guard band** around new widthless connector
traces, source-building plans, the Sameer compound and other reference envelopes.
The connector guard band is a spacing aid, **not an asserted road width**. Every
actual mesh/instance vertex is tested inside its audited envelope. All six
published reference points need **zero display shift** with current prepared
inputs. Minimum artistic-envelope clearances (not real-world setbacks):

| Reference | Modelled keep-out clearance |
|---|---:|
| Capital Centre | 33.40 m |
| Eka | 40.54 m |
| Ole Sereni | 51.99 m |
| Panari | 51.94 m |
| The Boma | 472.48 m |
| Southfield | 45.49 m |

Large numbers reflect **sparse available source coverage**, not vacant property
or absence of local roads/buildings. Missing geometry remains missing.

Open `/south-corridor?focus=mombasa-bulk`, or use `capital-centre`, `eka`,
`ole-sereni`, `panari`, `boma`, `southfield`, `cabanas`, `imara-station`. Three new
selectors inspect landmarks/areas, all new road traces and all four building plans.
Five independent layers separate traces, artistic A8 ribbons, source buildings,
landmark models and labels. Reset works for individual traces and source buildings.
Absent optional bulk data hides its controls without breaking the earlier scene.
All GPU geometry/material resources use the scene's idempotent disposal path.

### Validation and next bulk passes

- **244 Python tests / all 33 JavaScript suites pass.** Eight new offline synthetic
  compiler tests check source preservation, SHA failures, duplicate/existing IDs,
  geometry, levels, bounds, evidence, classes and reference limits.
- New JS fixtures exercise all six reference types without external data. Tests
  additionally inspect prepared-data line buffers, A8-only ribbons, every actual
  rendered vertex, both roof windings, source immutability, layer isolation,
  optional fallback and complete idempotent geometry/material disposal.
- Chromium batches **04–09 pass**. New coverage visits six models, two areas, all
  117 trace selectors and four building cameras, checks reset, five independent
  layers, preferred Sameer preservation, day/night, mobile width, stable GPU
  allocations, missing-bulk fallback, zero external browser requests and exact
  unchanged `/world` responses.
- UI typecheck/build, **2/2 CTests**, offline preview preparation and
  `git diff --check` pass. Screenshots were visually reviewed; the pitched-roof
  winding and coplanar ribbon display artifacts were corrected during review.
- Evidence stays ignored under `data/generated/construction-batch09/`.

**Not a finished Mombasa Road district:** low-rise industrial/warehouse plans,
local streets, compound access, detailed interchange elevations, precise toll
ramps and legal turns are still incomplete. AGL and the tentative Logistics Park
site remain unplaced. This batch does not manufacture that coverage.

Next research/construction queue (planning topics, **not inferred road links**):

1. Southern city — South C / Madaraka / Langata approaches; inventory the existing
   southern cached footprints before requesting another bulk source.
2. Eastern city — Imara / Embakasi / Outer Ring surroundings; use the retained
   Airport North / ICD traces as context while acquiring actual local plans.
3. Thika Road / northeastern city — separately inventory source geometry and
   research the Pangani–Muthaiga–Kasarani–Roysambu landmark areas before building.
   No straight-line link from this corridor, or implied completed city coverage.


## 14. Batch 10 — construct roads from retained map alignments (2026-12-04)

The user's clarification was to **construct roads with the data already at hand**,
including researched map/satellite perspectives where available, rather than
leave mapped roads as thin study lines pending surveyed widths. This update
supersedes the **display-only restrictions** of sections 12–13, not their source
precision or provenance limitations. No fresh satellite imagery was acquired in
this pass; construction uses the existing pinned map alignments and prior research.

### Built, not merely traced

- **All 117 bulk road pieces** now have paved surfaces, shoulders and edge paint,
  including Airport North/South, Outer Ring, Old Mombasa, ICD, Eastern Bypass and
  unnamed source pieces. The earlier 42 A8/Expressway ribbons are upgraded to the
  same treatment; **75 previously trace-only connector pieces** are now surfaced.
- **All 12 Airtel/Southern Bypass pieces** are also constructed: six source-named
  Bypass pieces and six unnamed primary-corridor pieces. Total: **129 constructed
  pieces**, of which **87 were previously trace-only**. These are source pieces,
  not a claim of 129 unique streets or completed local coverage.
- Dark rough pavement has original procedural fine grain with distance filtering.
  Shoulders and warm off-white edge paint are batched per extension, while asphalt
  retains a mesh/source identity per piece. There is no centre-lane count inferred
  from the paint. Disconnected pieces remain disconnected triangles, including
  inside the combined shoulder and edge-paint buffers.
- Constructed layers default **on**, coloured evidence-line overlays **off**.
  Both can be toggled independently; selectors and reset remain available.

### Explicit construction defaults, not source measurements

| Display profile | Pavement width | Display top |
| --- | ---: | ---: |
| Source-named Mombasa / Nairobi–Mombasa or other trunk piece | 9 m | 0.12 m |
| Primary / unnamed connector piece | 6 m | 0.12 m |
| Source-named Southern Bypass piece | 7 m | 0.12 m |
| Source-named Nairobi Expressway piece | 8 m | 8 m |

Each side has an artistic **0.5 m shoulder** and **0.10 m edge stripe**, inset
0.18 m from the pavement boundary. The Bypass profile overrides the general trunk
profile. Ground heights are a flat presentation datum; Expressway height is the
existing uniform artistic convention, **not researched flyover heights or a
verified vertical alignment**. Crossings can therefore look like joins or at-grade
crossings without establishing either. No missing ramps, road links, entrances,
legal turns, terrain, lane counts or current access permissions were invented.

The source coordinates, simplified vertex sequences, properties, IDs and unnamed
identities remain intact. Source `widthM`, `elevationM` and `sourceNodeIds` remain
null; authored dimensions live only in `displayAssumptions` / construction profiles.
Manifests and compilers now explicitly permit this separated visual construction.
Pinned input hashes and acquisition/replacement rules are unchanged. This is still
an isolated visual scene (`mapPlacement`, `navigationReady`, `collision` false),
not an addition to the playable driving graph.

### Clearance and rendering checks

The six bulk reference envelopes are checked against all constructed bulk and
Airtel pavement/shoulders as well as the earlier roads, with a 9 m minimum display
guard band. This exposed a conflict between the coarse Ole Sereni reference model
and a newly surfaced Bypass piece. The authored reference model now has a clearly
reported **163.23 m display adjustment**, clearing retained road envelopes by at
least **3.70 m**. A bounded optional lateral search (180 m maximum displacement)
allows this display placement; the published representative point stays intact.
This is **not** the actual building location or surveyed setback. The other five
bulk reference models keep their previous zero-shift placements.

The approved Sameer office/showroom, flat roofs, gate, fence, footpath, gabions and
drainage are unchanged. Regression geometry checks also verify every new pavement
plus shoulder clears the approved Sameer assets by at least 2 m. Its original
frontage clearance audit remains **2.866239 m**, with zero display shift.

Visual review caught positive polygon depth bias hiding narrow road triangles
beneath the datum on distant Airport North coordinates. Layered **negative** depth
bias fixes disappearance and pavement/shoulder striping without altering alignments.
A browser pixel regression now checks visible pavement, not just mesh counts:
Airport North contributes **20,367 dark road pixels** versus **0** with constructed
bulk surfaces off at the same camera (reference Chromium viewport).

### Validation

- **244 Python tests**, all **33 JavaScript suites**, native **2/2 CTests**, offline
  preview preparation, and `git diff --check` pass.
- Expanded synthetic/prepared JS construction checks cover every surface vertex,
  width/top profile, upward normal, shoulder/stripe span, triangle isolation,
  Sameer clearance, source immutability and complete idempotent GPU disposal.
- Chromium batches **04–10** pass. Batch 10 checks 117 + 12 constructed counts,
  defaults/toggles, five individual road cameras, visible-pavement pixels, adjusted
  Ole Sereni clearance, preferred Sameer preservation, shader compilation,
  day/night/mobile, stable geometry allocations, no browser errors or external
  requests, and an unchanged driving world.
- Screenshots and audit remain ignored under `data/generated/construction-batch10/`.

Open `/south-corridor?focus=bulk-road:way/39519111` for Outer Ring or
`/south-corridor?focus=bulk-road:way/24717220` for Airport North; choose
`airtel-routes` for the constructed Bypass surroundings. This does not complete
missing local streets, industrial footprints or interchange engineering; the next
geographic queue remains southern city → eastern city → Thika Road.


## 15. Batch 11 — surrounding source buildings and the Thika side (2026-12-04)

The user requested faster construction of the buildings underlying/surrounding
our existing landmarks, then a move to the Thika side of Nairobi. This pass reuses
the available source inventory in bulk, rather than authoring hundreds of guessed
building plots or waiting for surveys. The existing Mombasa-area selection already
uses nearly all eligible nearby plans in this cache. It cannot support a truthful
dense low-rise industrial district without a new footprint source. The useful
remaining nearby supply is the Upper Hill backdrop, followed by northeastern
Nairobi. **Thika side means Nairobi's northeastern approaches, not Thika town.**

### Constructed inventory

| Region | Retained source plans | Constructed buildings | Withheld plans | Constructed road pieces |
| --- | ---: | ---: | ---: | ---: |
| Upper Hill / southern skyline | 52 | 49 | 3 | 8 |
| Thika-side / northeastern selection | 301 | 301 | 0 | 147 |
| **Additional total** | **353** | **350** | **3** | **155** |

- `data/sources/nairobi_neighborhoods.json` pins explicit way allowlists and six
  source-footprint-anchored area views. `tools/build_nairobi_neighborhoods.py`
  validates and compiles these into the optional `neighborhoods` corridor section.
- The source-plan prisms preserve each complete footprint, source ID, nodes and
  tags; no polygon rescaling, footprint relocation or fabricated infill is used.
  The selection includes unnamed apartments as unnamed apartments, not invented
  landmark identities. It is **high-rise-biased sparse coverage**, not a complete
  ground-level neighborhood or a count of buildings inside hotel/mall compounds.
- **12** plans have valid metre-valued source height tags, used with explicit
  source-tagged/non-survey status. The other **341** use the existing artistic
  3.2 m per source-tagged level convention. For example, the source `height` value
  `10 floors` is not interpreted as ten metres. Original malformed tags remain
  preserved as evidence. Floor-band spacing follows the chosen height/level count.
- Walls use shared natural-tone, original procedural materials, with glass-style
  treatment only for source-tagged glass buildings. These are construction masses,
  not researched recreations of every named tower's detailed silhouette.
- Additional roads retain complete simplified source pieces separately. They
  include Thika, Murang'a, Kiambu, Outer Ring, Northern Bypass and other eastern
  context pieces fully within the bounded selection. Pavement, shoulders and edge
  paint use section 14's explicit artistic profiles. **No grade separation,
  junction topology, local street, turn permission or straight-line connector is
  inferred.** Gaps at the selection boundary remain gaps rather than clipped or
  invented continuations. Some simplified crossings will look at-grade despite
  missing vertical evidence.

### Sources and bounded selection

No additional raw map download or satellite acquisition was needed. The retained
947-building cache and major-road mirror were inventoried first:

1. Denzy7/HKNA_VFR_Landmarks, commit
   `a4118f4ebb3ff061e011ab027be257d0e521316c`,
   `source/osm/cache/960a9cbb0900242ffc2f69d803563e0312c721bb.json`, SHA-256
   `1bc2e818d0c4fcfcb1353c3b33317fedecab9f60aa1b2e0bf2cc7148b71735c9`.
   The input retains its dated Overpass snapshot metadata and OSM/ODbL attribution.
2. gflexx/Angani-Labs-Geo-Data, commit
   `81414c26b31af76fad4c96c917c9355c3beb0af5`, `roads_major.geojson`, SHA-256
   `9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037`.
   Original snapshot date remains unknown; simplified lines have no node topology
   or measured widths/elevations.

Complete source rings/lines must fit within the fixed validation envelopes:
Upper Hill `(-1.32, -1.285, 36.80, 36.835)` and northeastern selection
`(-1.29, -1.19, 36.83, 36.91)` (south, north, west, east). Previously selected
southern, bulk and CBD building/road identities are excluded. Construction-tagged,
elevated-layer, building-part, incomplete and invalid rings are not silently
promoted to completed ground buildings. Raw and generated geometry remain ignored;
only the small manifest, tools, tests and documentation are tracked.

Area-name research is context, not a replacement for footprint evidence:

- [ICPAK contact](https://www.icpak.com/contact-us/) was fetched and confirms
  **CPA Center, Ruaraka, Thika Road**. The camera is anchored to retained
  source-tagged ICPAK way `267398323`, not a newly guessed entrance.
- [Mi Vida contact](https://mividahomes.com/contact-us/) was fetched and confirms
  Garden City / Exit 7 context. The camera uses source-tagged Mi Vida way
  `1076277078`; it does **not** claim the Garden City Mall footprint, sales-office
  unit, internal drives or parking.
- [Published Muthaiga Square map](https://mapcarta.com/W667221174) corroborates
  named way `667221174` and Murang'a Road context. This is still a source-plan
  mass rather than a researched multi-wing architectural recreation.
- Safari Park's [official fact sheet](https://www.safaripark-hotel.com/assets/images/VM-93391716986937.pdf)
  was found in research as future context; no hotel compound geometry is imported.
  **Garden City Mall, TRM, Safari Park and Kasarani sports complex** remain the
  next named-landmark research queue, not guessed models in this batch.

### Conflict handling and preservation

The renderer audits incoming source footprints against earlier source buildings,
the stadium, approved Sameer assets, district/bulk reference envelopes and retained
road display envelopes including shoulders. Bounding-box pruning avoids testing
far-away pairs. A source plan within 0.35 m of a conflicting envelope is retained
in the compiled data but **withheld from construction with an explicit reason**:

- `way/700080907` and `way/700080910`: conflict with road display envelope
  `way/680308725`.
- `way/1559175440`: overlaps existing source plan `way/101987533`.

All three have **zero display shift**, as do the 350 rendered new plans. The audit
is available as `corridorStudy.neighborhoods.audit`; selection lists contain only
constructed buildings, so an inspection camera never silently promises a hidden
building mesh. Existing Sameer layout, gate/fence/path/gabions/drainage, its
2.866239 m frontage clearance and zero shift, and all earlier bulk landmark
placements remain unchanged. New road surfaces also clear those approved
reference envelopes and Nyayo's retained outline in geometry regression tests.

### Preview and validation

Use **Surrounding buildings → Thika side** near the top of the preview sidebar:

- `/south-corridor?focus=thika-side-residential-cluster` — dense retained apartment
  cluster at the southern end of the northeastern selection; no estate identity
  invented.
- `?focus=thika-side-muthaiga`, `thika-side-ruaraka`, `thika-side-garden-city` —
  source-anchored northeastern area views.
- `?focus=upper-hill-skyline` or `upper-hill-hospital-backdrop` — southern skyline
  backdrop, not additional hospital building plans.

Six area views, 350 per-building inspections and 155 per-road inspections support
camera reset. Five independent layers separate Upper Hill buildings/roads, Thika
buildings/roads and neighborhood labels. Day/night, mobile, geometry view and the
existing no-data fallback are preserved. No new remote browser assets are used.

- **250 Python tests / all 34 JavaScript suites pass**. New offline source fixtures
  exercise complete geometry, pin checks, exclusion/duplicate/bounded IDs, heights,
  levels, ground-building restrictions, area-camera binding and source immutability.
- New renderer tests inspect every rendered source-plan vertex and height,
  explicit withheld conflicts with zero relocation, all 350 prepared building
  meshes / 155 road pieces, protected-model clearances, unchanged earlier layouts,
  layer isolation, optional fallback and complete idempotent GPU disposal.
- Chromium batches **04–11 pass**. Batch 11 inspects every new building and road
  selector, all six area views, reset, five layers, ICPAK day/night, mobile,
  stable geometry allocation, absent optional data, no errors/external requests,
  preferred Sameer preservation and unchanged `/world` responses. Parallel broad
  regression/native runs exceeded their initial command window; completed audits
  were checked and remaining cases rerun individually. No partial run is counted
  as a pass without a completed result.
- Native **2/2 CTests**, offline preview preparation and `git diff --check` pass.
- Visually reviewed screenshots/audit stay ignored at
  `data/generated/construction-batch11/`. No source imagery or real geometry is
  embedded in test fixtures or added to Git.

This is accelerated **source-backed construction massing**. Low-rise/industrial
infill around the Mombasa landmarks, complete Thika-side local streets, vertical
interchange engineering and the next iconic landmark reconstructions remain
incomplete. No vehicle, manufacturing system, global lighting or driving graph
was changed.

## 16. Batch 12 — JKIA / National Park / CBD / Thika references and weather

The next construction and documentation ledger is now maintained separately in
[`nairobi_landscape_and_weather.md`](nairobi_landscape_and_weather.md), covering
source-backed park/runway/street geometry, five explicitly artistic area-reference
models, unresolved Thika river/flyover geometry, a detached streetscape engineering
kit and the shared stochastic weather presentation. Approved Sameer is unchanged.
See that ledger for batch-12 source hashes, research, limitations and measured
verification; the batch-11 results above are historical, not evidence for new work.


## 17. Batch 14 — southern roads → roundabouts → Thika Highway

Continued in the requested order with 40/17/115 additional independent source road
pieces. Previous/Next phase controls, ten detailed views and source-road selection
are live. City Hall receives a small artistic safe inset; Haile decoration remains
withheld at the existing Expressway display envelope. Town views show retained
approaches, not invented town construction. See the [ongoing source, implementation,
uncertainty and validation ledger](south_roundabouts_thika.md). Approved Sameer and
the driving world remain unchanged; flyover engineering is still unresolved.
