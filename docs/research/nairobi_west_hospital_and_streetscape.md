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
