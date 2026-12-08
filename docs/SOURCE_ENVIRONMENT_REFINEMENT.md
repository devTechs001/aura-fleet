# Source-map environment refinement

This presentation pass applies to the canonical full uploaded Nairobi map at
`/nairobi-map/`. It does not restore the retired authored Sameer/Thika scenes,
make the map drivable, or change the pinned source geometry.

## Implemented

- Road and path ribbons retain exactly the same source-edge vertices, segment
  count and compiled widths. Source surface tags select asphalt, concrete,
  generic paved, pavers, gravel, dirt or construction materials. Missing/unknown
  surfaces remain unknown: a path is not automatically dirt and `paved` is not
  automatically asphalt.
- Metric material grain, subtle broad colour variation and ribbon-edge dust
  improve the surface study. Paver joints and concrete joints are artistic
  patterns, **not a surveyed paving layout or observed wear**. Derivative-based
  distance fading limits distant grain/joint aliasing. No curbs, lane markings,
  stairs, junction connectors or road shoulders are added.
- Exact retained simple green/water polygons receive restrained surface finishes;
  forest/wood, farmland and other mapped green cover use distinct illustrative
  palettes. No trees are scattered across polygons. The support plane is still
  flat visual ground, not terrain, a shoreline or a dry-land mask.
- The extract's **1,155 mapped tree nodes** and **740 mapped lamp nodes** now have
  lightweight instanced forms, loaded only with their owner tiles. Every form
  stays at its original local source XY. Tree crowns, trunks and lamp-head shapes
  are illustrative; no roadside rows or missing vegetation are invented.
- Simple positive metre `height` tags are used where within display safety bounds
  (trees 1–60 m; lamps 2–20 m), labelled `source-tag-unverified`. Otherwise the
  displayed height is a labelled 6 m estimate. Crown diameter uses
  `diameter_crown` / `crown_diameter` tags within 1–30 m, otherwise a 3.8 m estimate.
  These parser limits are display policy, not a claim about real tree/lamp sizes.
  Crown vertical extent is capped relative to the displayed tree height.
- Independent tree/lamp layer controls and a **dusk lighting study** are available.
  Dusk changes scene lighting and lamp-head emissive appearance, not live weather,
  time, power state or measured illumination. There are **zero new point lights**,
  no simulated light spill and no collisions attached to these forms.
- Tile unloading releases shared detail geometries/materials once and explicitly
  disposes instance resources. Content-addressed detail modules also version their
  material dependency, preventing stale nested imports after an appearance change.

## Flyover evidence review — not a geometry reconstruction

Review of the pinned source catalog found **1,011 highway ways** deferred by the
existing bridge/tunnel/nonzero-layer gate. Among these, 718 have a `bridge` key,
77 a `tunnel` key and 913 a `layer` key (overlapping sets). None has a `height`,
`min_height` or `ele` tag; seven have `incline`, and one has `maxheight`.
`maxheight` is a clearance restriction, not a deck elevation. Layer order is not
metres, and an incline alone does not establish surveyed endpoints or supports.

Examples retained in the catalog include source way `24966570` (Thika Road,
`bridge=viaduct`, `layer=1`) and `40350410` (Mombasa Road, `bridge=yes`, `layer=1`).
They are **not rendered as guessed ground-level ribbons or invented flyover
meshes**. Deck heights/profiles, ramps, supports, junction engineering and grade
connections remain deferred. This is a documented evidence boundary, not a claim
that flyovers have been completed. Full catalogs and omission records remain intact.

## Validation

```sh
node tests/source_city_materials_tests.mjs
node tests/source_environment_tests.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
./build/aura_tests
# With a running canonical source-map preview and Playwright/Chromium configured:
node tests/source_environment_browser_smoke.cjs
node tests/source_building_focus_browser_smoke.cjs
```

The dependency-free environment unit test independently reproduces the old ribbon
vertex equation, asserts byte-equivalent coordinate arrays and unchanged source
inputs, and checks dimension provenance, presentation controls and shared disposal.
The browser test uses the actual source-map viewer, compiles all surface shaders
with real Three/WebGL, verifies exact instance anchors and instance disposal,
checks day/dusk/layer controls and region changes, and checks mobile width and
browser/GLSL errors. Its small synthetic shader scene is only material/lifecycle
coverage, not evidence of new source features. Screenshots/audit are ignored under
`data/generated/source-environment/`. Building integration regression still checks
actual Times Tower and Yaya source records; no old landmark models are substituted.

The source catalog, tile/index/verification receipts, footprints, source road
centerlines, compiled road widths, source heights and source counts are unchanged.
No large generated assets are committed by this presentation pass.
