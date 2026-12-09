# Nairobi city surface: research and rendering fix

Implemented 2026-12-04 in the actual `/nairobi-map/` viewer, not the separate driving scene.

## Diagnosis

The previous broad ground plane used the natural-city palette's **0x514b3d dark brown** for every unmapped patch. That made urban blocks, yards and plazas read as one continuous soil field. It was not based on a ground survey or land-cover dataset. The shader also multiplied surfaces by `sin(x*.13)*sin(z*.17)`, producing a recognisable repeating checker/mottle at city scale. Several non-photographic surface families used tile-local coordinates, resetting grain/joints between tile frames.

The canonical map contains roads, buildings and selected vegetation/water geometry, but not a complete urban ground-cover map. Replacing the brown with universal asphalt, grass, satellite imagery or guessed subdivision geometry would merely introduce a different unsupported claim.

## Research read and decisions

- [OpenStreetMap `landuse` documentation](https://wiki.openstreetmap.org/wiki/Key:landuse), fetched: describes the **primary use of an area**, not its physical paving material. Residential/commercial/retail/industrial areas therefore receive restrained **context tints**, not asphalt textures or asserted imperviousness.
- [OpenStreetMap `surface` documentation](https://wiki.openstreetmap.org/wiki/Key:surface), fetched: describes the physical surface of a feature. Actual material families on supported parking and pedestrian polygons are selected only from retained surface tags. A parking amenity without a material tag remains `parking-unknown`; `surface=paved` does not establish asphalt.
- [Three.js texture manual](https://threejs.org/manual/en/textures.html), fetched: mipmaps/minification filtering avoid distance flicker and texture dimensions have GPU-memory cost. Existing mipmapped/anisotropic CC0 material samples are reused; no new high-resolution imagery or texture set is downloaded.
- [Three.js texture colour-space example](https://threejs.org/manual/en/textures.html): colour textures use sRGB. The existing colour/non-colour separation is retained for photographic colour and normal maps.

These references inform tag semantics and rendering technique, not current Nairobi ground conditions. The source catalog itself supplies every new polygon. No aerial/satellite image, live map tile, inferred road link, land-cover classification, legal-access status or measured terrain elevation is imported.

## Implemented fix

### 1. Neutral unknown ground

For Nairobi only, the unclassified base becomes a muted warm-neutral **0x96958a**, visibly distinct from asphalt and mapped vegetation. It means **unknown/unmapped context**, not surveyed concrete, bare earth or lawn. Other source cities retain their existing base palette.

The periodic checker signal is removed from shared surface materials. A low-amplitude blend of smooth aperiodic value noise at two metric scales replaces it. Existing derivative-based fine-grain fading, photographic mipmaps and capped anisotropy remain. All surface families now use model-to-world coordinates, so concrete joints and generic grain do not reset at tile origins or swim when the camera-following ground plane is repositioned. No displacement or geometry subdivision is introduced.

### 2. Whole source-bound context and ground-area polygons

`source_city_polish.json` now includes **1,474** accepted source ways with **16,521 original plan vertices**, projected once into the manifest's existing source frame:

| Family | Count | Meaning |
|---|---:|---|
| Residential | 637 | Subtle land-use context only |
| Commercial | 63 | Subtle land-use context only |
| Retail | 27 | Subtle land-use context only |
| Industrial | 164 | Subtle land-use context only |
| Parking, material unknown | 543 | Mapped parking extent; no asphalt assertion |
| Pedestrian area, material unknown | 18 | Mapped area; no paving-family assertion |
| Explicit asphalt | 10 | Retained surface tag |
| Explicit concrete | 2 | Retained surface tag |
| Explicit paving-stone family | 4 | Retained surface tag |
| Explicit earth/dirt family | 5 | Retained surface tag |
| Explicit gravel family | 1 | Retained surface tag |

The compiler accepts only closed, simple, bounded, whole ways. `valid_footprint` checks the original rings without fixing or simplifying them. It excludes buildings/parts, covered/elevated/underground/structured parking, unsupported surface tags and **all relation-member ways**; relation holes must not become accidental solid fills. Current deferrals: **10 relation members**, **162 unsupported/elevated cases**, **1 open/unbounded way**. No inferred parking bays, curbs, sidewalks or missing parcel subdivisions are added.

Source surface tags select physical-looking families only for accepted parking and pedestrian areas. A residential polygon with `surface=asphalt` still gets residential context rather than treating every garden in the area as asphalt. Explicit grass/other unsupported parking surfaces are deferred instead of painted as hardscape.

### 3. Stable rendering and bounded resource cost

`tools/source_city_surface.mjs` validates the sidecar and batches the whole accepted set into **11 meshes/material families**, independent of tile loading. This avoids partial-polygon popping when a large source way crosses a tile edge; no tile clipping or invented boundary vertices are required. Source triangle vertices are original ring vertices, with triangulation only for rendering.

Context lies below ground-area finishes, which lie below existing mapped vegetation/water, road ribbons and building masses. Material depth bias follows that same hierarchy (base 4, context 3, ground-area finish 2, vegetation/water material 1, ordinary roads/buildings 0). Underlays test existing depth but do not write depth between overlapping coplanar areas. Fixed family order resolves overlapping context deterministically without fighting or rebuilding meshes. These are rendering biases, not terrain/elevation edits.

A **Mapped land-use context & parking surfaces** switch under **Sky → Reference-informed finish** changes only visibility. The master mapped-details switch also hides the added underlay. Repeated toggling keeps geometry allocations stable. Global underlay resources have explicit disposal support. Shared photographic textures are reused, not reloaded or disposed by per-area materials.

The accepted-sidecar budget is 2,000 ways, 512 vertices per way and 200,000 input vertices total. Unknown styles, wrong source-frame binding, duplicate IDs, non-finite/out-of-range coordinates, changed source classifications and exceeded budgets are rejected. The new helper and rewritten parent module are content-addressed, with transitive viewer cache invalidation covered by regression tests.

## What remains unchanged / unfinished

- Canonical building/road vertices, widths, heights, names, source catalog, receipts and tile/manifest files are untouched.
- Existing mapped grass, forest and water remain separate source layers. No vegetation is fabricated over unknown ground.
- The ground is still **flat**. This is not a terrain, drainage, flood, slope, soil, paving-condition or photogrammetric reconstruction.
- Relation-based surface polygons, holes, unclassified areas and current ground condition remain incomplete.
- No collision, legal access, navigation, lighting operation or engineering-readiness claim is added.

## Tests and reproduction

```sh
node tests/source_city_surface_tests.mjs
node tests/source_environment_tests.mjs
node tests/source_city_polish_tests.mjs
node tests/source_menu_dropdown_tests.mjs
python3 -m unittest discover -s tests -p test_source_city_polish.py -v
python3 -m unittest discover -s tests -p test_city_preview_cache.py -v
python3 tools/build_nairobi_source_view.py --check --three-dir /path/to/three

# Optional real pinned-pack browser check:
AURA_PLAYWRIGHT_MODULE=/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/source_city_surface_browser_smoke.cjs
```

Unit tests cover classification/non-assumption rules, relation/open/self-intersecting/elevated exclusions, deterministic source-coordinate derivation, immutable input, shader world coordinates and removal of the checker expression, depth layering, bounded batching, malformed bindings, disposal and helper cache propagation. Existing CBD, Mombasa Road, Thika and menu unit regressions pass.

The initial actual-pack browser audit passed: **1,474 polygons / 11 batches**, every rendered triangle centroid inside its original source plan, stable layer-toggle geometry counts, CBD and Sameer views in day/dusk, unchanged manifest, mobile layout and no page/console/GLSL errors. Machine audit/screenshots stay ignored under `data/generated/source-city-surface/`; no generated datasets or images are added to Git.

### Final validation

- Full Python discovery: **516 tests, OK (14 optional-dependency skips)**.
- Final staged browser run passed after the depth-priority adjustments: all 1,474 source polygons / 11 batches, source-plan containment, stable toggles, day/dusk, mobile and no page/console/GLSL errors.
- Existing main-menu browser regression also passed (KICC, amphitheatre, neighbours, corridor, inspector loading and source-reference behaviour).
- Canonical source-map `--check` succeeded. Independently recomputed SHA256/byte counts match the pinned manifest, verification report, source catalog and **all 698 tiles**.
- `git diff --check` is clean. Research/generated audit artifacts remain within existing ignored storage conventions.

## Follow-up: user-selected mostly grey / selective tiles

The user selected **Mostly grey, some tiles** for the ground beneath and around buildings. The Nairobi unclassified base is now cool-neutral **0x969c9f**, with similarly restrained grey urban-context, unknown-parking and pedestrian palettes. Source-tagged dirt/gravel, asphalt, mapped grass and water keep their distinct families. No tiled apron, parcel or sidewalk is fabricated around individual buildings.

Only mapped `highway=pedestrian` + `area=yes` polygons with `surface=paving_stones`, `surface=concrete:plates` or generic `surface=paved` receive the new quiet square-joint treatment. This is **three existing accepted source ways**: /95505359, /1171087467 and /1171087468. The 17 pedestrian areas without a surface tag do not receive invented tile layouts. The explicit paving-stone parking family retains its previous source-family treatment; unknown parking and urban land-use context do not receive the new pedestrian tile pattern.

Additional research:
- [OSM surface=paved](https://wiki.openstreetmap.org/wiki/Tag:surface%3Dpaved), fetched: this tag can mean paving stones, concrete, bitumen or asphalt and does not identify a precise material. The generic-paved polygon's square joints are therefore **user-requested visual styling**, not a correction of source material or evidence of real tiles.
- [Bradstone textured concrete paving](https://www.bradstone.com/homeowner/product/textured-concrete-paving), fetched, and its indexed technical description: grey textured finishes, including 450/600 mm modules and narrow joints. Used as generic finish-scale reference, **not** as a Nairobi supplier, installed product, specification or compliance claim. No product images or prices are redistributed.

The authored 0.60 m square rhythm and fine joints use world coordinates, tiny per-tile tonal variation and derivative-based distance fading. No tile meshes, raised seams, shadows, physical joints or additional textures are added. The underlying surface classifications/tags remain unchanged, including `pedestrian-unknown` for generic `paved` where the exact material is unknown.

The same 1,474 source polygons now occupy **12 material batches**; three pedestrian polygons share a separate finish batch. Source footprints and all original triangle positions remain unchanged. Regression checks cover the mixed-finish gates, unpatterned unknown/parking/asphalt/dirt areas, neutral/cool-grey palette, shader path, fine-joint fade and resource disposal. The actual-pack browser check also renders an actual paved pedestrian polygon in a separate temporary close-up to exercise its shader, in addition to the regular city overview, layer toggles, day/dusk and mobile checks.

Follow-up validation: surface/mixed-finish, surface-family, environment, polish, CBD, Mombasa Road and Thika JavaScript regressions passed; the 9 sidecar/compiler and 3 preview-cache Python tests passed. Actual-pack browser passed with 1,474 source polygons / 12 batches / 3 selectively tiled areas, source containment, a close-up of the tile shader, stable layer toggles, day/dusk/mobile and no page/console/GLSL errors. Pinned manifest, verification, catalog and all 698 tile SHA256/byte counts were independently rechecked and remain unchanged.
