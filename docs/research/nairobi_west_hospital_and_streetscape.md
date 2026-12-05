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
