# Nairobi outer-county road expansion and 360° atlas

Delivered **3 December 2026**. This expands the existing simulator's engineering
workspace from a small CBD source draft to a **source-derived metropolitan road
inspection atlas**. It does not turn an incomplete inventory into a surveyed,
connected, legal or fully drivable road network.

## What you can use now

Open **`/atlas`** on the existing C++ preview server, or follow **Metro 360° atlas**
from `/survey` / the 3D driving command menu. The atlas is a mode of the existing
preview, not a replacement simulation backend. `/drive` opens the existing 3D
vehicle simulator, `/2d` its simpler view, and `/survey` the source-world inspector.

- **360° city-scale camera**: free azimuth orbit, near-horizontal to overhead
  pitch, pan, 25 m–120 km camera range, network framing and north-up plan view.
  The north indicator rotates with the camera, not always up on screen.
- **Place views**: Nairobi CBD, Kiambu, Ruiru/Thika Road, Thika, Kikuyu, Limuru
  and Mlolongo approaches. These are approximate author-selected camera targets,
  not surveyed town centers, town boundaries or promises of complete coverage.
- **Road search and inspection**: search source name/reference, frame matching
  geometry, click a centerline, inspect original inventory properties. Matching
  named pieces are not asserted to form one connected/legal route.
- **Full-detail cells**: load source detail near the camera target, with bounded
  cache/point/cell budgets. The initial overview uses **25 m geometric
  simplification**, explicitly labeled; tours require the full source part.
- **Source-part camera tours**: choose a feature part, set camera speed, orbit
  while moving along it. The tour **stops at its endpoint**. It never inserts a
  line across a gap, infers a junction or commands the vehicle/autopilot.
- **Coordinate-aligned 3D CBD buildings**: when the current simulation world is
  the Nairobi source draft, the existing **1,203 source-building prisms** overlay
  through declared frame transforms and the same shared Three.js prism builder.
  Unknown/inferred heights retain their existing limitations. No random outer-
  city blocks, fake skyscrapers or guessed flyover elevations are substituted.
- Clear source/license/coverage indicators, original attribute details, draw/line
  counters, layer controls, keyboard/touch controls and missing-data/WebGL errors.

### Controls

Drag = orbit; right-drag / Shift-drag = pan; wheel = zoom. On touch, drag orbits,
pinch zooms and two-finger translation pans. Focus the canvas for arrow-key pan,
`+`/`−` zoom and `F` fit. Auto orbit is optional. Plan view restores north-up.
Full 360° means all-around camera azimuth, **not street-level photography/VR**.

## Reproduce

```sh
# One pinned public DATA file; checks SHA-256 before replacing local input.
python3 tools/build_kenya_atlas.py --fetch
# Later offline rebuild:
python3 tools/build_kenya_atlas.py

# Optional but needed for the CBD source-building overlay:
python3 tools/acquire_nairobi_draft.py --fetch

cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j4
AURA_WORLD_FILE="$PWD/data/generated/nairobi_cbd_source_draft.json" \
  AURA_START_VIEW=atlas ./build/aura_web_preview
```

`AURA_START_VIEW=atlas` is optional: it opens the atlas at `/` for this preview;
`/drive` still opens the original simulator. Without it, `/` is unchanged.
`/atlas` works in either mode. The atlas does not alter player position, AI,
traffic/access permissions, physics or the selected simulation world.

Generated atlas files live under ignored `data/generated/kenya_atlas/` and raw
input under ignored `data/raw/`. The default preview reads that generated folder;
operators can set `AURA_ATLAS_DIR` to another locally built atlas directory.
Browser requests accept only simple generated JSON filenames, not arbitrary
filesystem paths. No external map-tile service is required at runtime.

## Actual acquired coverage — not nationwide data

Manifest: [`data/sources/nairobi_metro_inventory.json`](../data/sources/nairobi_metro_inventory.json).
Input: a third-party KRB-themed road-inventory GeoJSON mirror, pinned to commit
`682b52a92d15f82e7c4824476d6736494d1224fc`, SHA-256
`c14800dbe8512ac59a47349410052b63757052293581b246386df01840afa508`.
Research/review references and source extents:
[metro expansion accuracy research](research/metro_expansion_accuracy.md).

| Acquired content | Count |
|---|---:|
| Source inventory features (not unique roads or directed lanes) | 32,207 |
| Features tagged Nairobi | 17,925 |
| Features tagged Kiambu | 14,010 |
| Features tagged Machakos (limited subset) | 272 |
| Original source coordinate positions | 681,498 |
| Detail positions after local mm projection | 681,498 |
| Overview positions after 25 m simplification | 111,896 |
| Whole-feature ownership detail cells | 41 |
| Collapsed parts discarded | 0 |

The acquired geometry spans approximately 58 × 47 km around the metropolitan
area, **not the full extents of these counties**. County values are source
attributes, not independently reviewed administrative-boundary overlays.
Kajiado, Murang’a and Mombasa are explicitly marked **awaiting source**, not
connected to this atlas by fictional straight roads. The planned acquisition
scope and approximate views are in
[`nairobi_metro_expansion.json`](../data/worlds/nairobi_metro_expansion.json).

### Important provenance / rights gate

The mirror does not establish a data license, original survey provenance or
geometry snapshot date. All its `Year` attributes say 2023; that alone does **not**
establish a 2023 map snapshot, current road condition or legal classification.
The separate World Bank/KRB 2017 dataset has its own published license; that
license was **not copied onto this unrelated mirror**.

**Local evaluation only; redistribution is not approved.** Raw/derived source
geometry is not committed. Both manifest and atlas index set
`redistributionApproved:false`; acquire permission or a verified licensed
replacement before public release/bundling. The viewer's software and synthetic
tests do not grant rights to the source data. This also remains independently
unverified geography; coordinate preservation is not positional accuracy review.

## Alignment and construction contract

- Validate declared CRS84 coordinate order (longitude/latitude), finite Kenyan
  coordinates, unique `OBJECTID`, source checksum, geometry type and work budgets.
- Project to the same named 1:1 local equirectangular frame used by the CBD draft
  (origin −1.286389, 36.817223; east/north axes, metres). This is a bounded local
  approximation, **not survey-grade Kenyan cadastral control**. Inputs beyond
  the supported metro frame must be regionally partitioned, not compressed.
- Preserve each feature's original properties and separate multipart identities.
  Complete features are assigned to 8 km ownership cells by bounding-box center:
  **no clipping/snap/intersection/connection creation**. Actual feature bounds can
  extend beyond their ownership grid cell. Cells are not county boundaries.
- Generation-addressed overview/detail files are published before the index, so
  readers never mix generations. A failed validation leaves an earlier index
  intact. Unreferenced old generation files may remain after source/plan changes.
- Full detail preserves projected source positions rounded to a local millimetre.
  This precision is not an accuracy claim; GPU float precision is separate.
  Overview simplification is visual LOD, not physics or routing authority.
- The atlas uses fixed inspection lighting, not the driving view’s weather or
  geographic sunlight presentation. Display centerline strokes at a flat
  **unknown-elevation datum**. Line thickness
  is not carriageway width. Crossings are neither automatically connected nor
  automatically grade-separated. Bridges are not lifted to invented heights.
- Overlay source-building coordinates only when the current world declares a
  compatible 1:1 east/north source frame. No guessed offset, rotation or scale
  alignment. Different source epochs can still disagree and require review.
- Default local detail budgets: at most 6 nearby cells / 350,000 source positions;
  at most 8 detail files cached, deduplicated in-flight fetches. Budget-limited
  coverage is reported. Up to 5,000 source prisms are accepted for this slice.

**Drivable road/AI coverage is not expanded by drawing this atlas.** The inventory
lacks verified topology, access, direction/turn restrictions and vertical geometry.
It is deliberately not compiled into invented bidirectional simulation lanes.
The existing Nairobi source world's 1,720 directed paths and draft physics keep
working, with source traffic/autopilot off by default. Its audit remains separate.

## Validation and unfinished work

- **250 C++ tests / 50 tooling tests passed; 2/2 CTest targets passed.**
- Synthetic tests cover projection/axis order, original properties, multipart
  gaps, unique ownership, simplification endpoints, invalid CRS/coordinates/IDs,
  empty/collapsed geometry, checksum rejection, atomic build failure behavior,
  deterministic generation, 360° camera poses, bounded zoom/pitch/detail selection,
  frame transforms, no-gap source-part tours, and county/name filtering.
- The real atlas script runs with synthetic fetches, DOM/WebGL stubs and actual
  Three.js scene/camera/geometry math: checks source overlay, safe text insertion,
  detail loading, tour stopping, filter races, missing-data and WebGL failure UX.
- Live HTTP compared **all 32,207 source features / 681,498 detail positions and
  every original property** across all 41 served cells against the pinned input.
  Asset routes and path traversal rejection passed. Two offline rebuilds produced
  byte-identical index SHA-256
  `bacbf2e1c71a04192f9ba45c691e950fb4a2b0d8a39e33ba9e065555953d5a61`.
- Legacy deterministic replay stayed `b40816dfca919c63` in both runs.
- **No GPU-rendered visual playtest, frame-rate certification or independent
  geographic/survey review is claimed.** The atlas shows render counters, but
  CPU/stub tests do not establish WebGL performance or visual correctness.

Next construction gates: resolve source rights/provenance, acquire reviewed
complete extracts for adjoining counties/Mombasa, compare alignment with
independent references, acquire licensed DEM/vertical datum and outer-city
building footprints, author decks/ramps/lane and junction geometry, then validate
access/controls/traffic and shared collision authority before expanding driving.
Authentic facades, Kenyan audio and full 3D vehicle/building/terrain collision
remain unfinished; no photorealistic outer-county city construction is claimed.
