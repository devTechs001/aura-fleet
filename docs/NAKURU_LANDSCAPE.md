# Nakuru vegetation, street lamps and traffic calming

This extends the pinned whole-extract `/nakuru-map/` source view. It does **not** claim current conditions, a complete inventory of Nakuru, or drivable/collision-ready roads. The supplied snapshot date remains unknown.

## What is visible

In **Sky → Mapped detail layers**, vegetation polygons, forest/woodland, individual mapped trees and lamps have separate reversible controls. **Vegetation, lamps & bumps · Nakuru** adds whole-extract type/name/tag/source-ID search, a bounded result list, camera selection and original-tag inspection. It does not substitute named landmarks or nearby guessed infrastructure.

| Retained source records | Count | Display |
| --- | ---: | --- |
| Vegetation polygons | 84 | Original whole rings, flat cover materials |
| Forest/wood (included above) | 18 | 6 `landuse=forest`, 12 `natural=wood`; subtle illustrative tonal shading inside the rings |
| Individual trees | 470 | Existing exact mapped anchors, estimated trunks/crowns |
| Street lamps | 5,271 | Existing mapped anchors and estimated pole/head forms |
| Traffic-calming nodes | 124 | 109 bump, 5 table, 3 mini_bumps, 3 yes, 2 rumble_strip, 2 hump |
| Traffic-calming ways | 2 | Original source references, not a reconstructed cross-road extent |
| Eligible raised calming forms | 106 | Source-aligned **visual estimates**, without collision or vehicle effects |
| Reference-only calming features | 20 | Amber source-anchor dots and evidence, no built bump geometry asserted |

Other green polygons: 47 grass, 11 farmland, 6 parks and 2 scrub. These counts are **features**, not canopy area, vegetation density or population estimates. There are no forest/wood/scrub/grassland multipolygon relations in this extract; unsupported source-detail relations remain deferred by the existing compiler. Source `traffic_calming=no/none/false/0` is excluded, not shown as an obstacle.

## Vegetation coverage and streaming

The original whole polygons are not clipped, expanded or repopulated with guessed forest trees. Forest shading is a procedural material study, not detected canopy or tree locations. The separate 470 mapped tree nodes remain the only individually represented tree locations.

A large polygon's owner is the tile of its first source node, which may be several kilometres from the camera. The viewer now considers derived polygon bounds when retaining vegetation-owner tiles, including when the camera is inside a large forest. This retains whole existing source geometry instead of reconstructing fragments. Additional cover-owner residency is capped at **eight distinct tiles** beyond the normal neighbouring-tile window/hysteresis. Very dense overlapping source coverage can exceed that cap; this is not a geographic-completeness guarantee. Bounds are conservative streaming tests, not replacement polygon shapes.

Cover selection frames the derived bounds centre. Large polygons intentionally extend beyond the local inspection view; no camera extent is an administrative boundary. The exact first-source-node anchor, original IDs and tags remain available in evidence.

## Street lamps

This is not a new synthetic street-light network. All 5,271 lamp locations were already in the pinned detail pack. Source heights between 0.5 and 20 m are now usable, fixing the previous rejection of explicit **1 m** tags (e.g. `node/12151418573` and `node/12151418576`). Source values are still **unverified source tags**, not surveyed dimensions. Invalid/unsupported units or out-of-range values use the labelled 6 m illustrative fallback.

Dusk changes scene lighting and lamp-head emission only. **No point lights**, illumination certification, electrical network, working/broken status or operating schedule is asserted. Mast and lamp-head shape remain illustrative even where source lamp-type tags are retained for inspection.

## Conservative bump forms

A node gets a raised illustrative form only when:

- `traffic_calming` is `bump`, `hump` or `table`;
- exactly one source highway way contains it, without duplicate node occurrences;
- that parent is a supported road class, not a footpath or construction way;
- neither the calming node nor parent has unresolved bridge/tunnel/layer tags;
- the node has source neighbours on both sides, enough local length and a near-straight local alignment;
- its owner tile exists; at rendering time the retained parent road fragment must also be present and agree on source node and compiled parent width.

Heading follows the adjacent original source nodes. No road association is guessed by proximity. Width is a labelled visual estimate: 85% of the compiled parent width, capped at 20 m and never wider than its parent. Parent width may itself be inferred or an unverified source tag. Illustrative along-road lengths are 0.8 m for bumps, 2 m for humps and 3 m for tables; height is 0.10 m. None of these calming nodes supplies surveyed height/width in this extract. Rounded/ramped profiles and muted material are presentation choices, not construction specifications or actual paint.

Ambiguous membership, absent parent roads, endpoints/tight bends, unsupported types and unresolved grades stay references. Both source ways (`way/1372752556`, `way/1373635681`) remain references because their mapped traces do not establish a complete raised cross-road shape. A missing/mismatched loaded parent also falls back to an amber anchor marker, never a guessed road.

## Reproduction and provenance

```sh
python tools/build_nakuru_source_view.py --check
# Also available after a verified source pack exists:
python tools/build_nakuru_landscape.py
```

The main build/check path verifies the original archive, catalog, models, committed preview digests and road review before deriving/staging the landscape sidecar. Standalone landscape derivation verifies the catalog checksum, source identity, pinned manifest digest when available and every input tile's bytes/hash. The sidecar is `data/generated/nakuru_source_models_v1/landscape_features.json`; it and generated screenshots are ignored, not committed as source truth.

The sidecar binds to the exact manifest SHA-256 and source ID/commit/gzip/XML checksums. Application staging publishes content-addressed sidecar and module URLs, so new tabs cannot combine an old sidecar URL with a new application build. The browser rejects mismatched identities, malformed records, dimensions, readiness flags or count ledgers. This adds a derived source index and optional presentation, **not a replacement pack or altered pinned receipt**. Original `index.json`, `verification.json`, tile geometry, building heights and road centre lines/widths remain unchanged.

## Validation

- Synthetic Python tests: deterministic derivation; exact nodes/tags/rings; bump/hump/table support; ambiguous, grade, unsupported, endpoint and tight-bend deferrals; `no` exclusion; reference ways; unchanged source pack; source/catalog/tile mismatch rejection.
- Pure JS tests: sidecar identity/schema/count/dimension rejection, capped whole-extract search, polygon/forest switches, short source lamp heights, source-aligned rendering transforms, reference markers, missing-parent fallback, bounded cover-owner streaming and immutable inputs.
- Asset staging tests: dependency and sidecar content changes produce new module/sidecar URLs.
- Actual full Nakuru browser test: `tests/nakuru_landscape_browser_smoke.cjs` checks counts, search, large forest owner-tile loading, 1 m lamp evidence, dusk/toggles, raised/reference selection, master-layer control, warmed GPU resource stability, mobile layout, unchanged manifest and absence of browser/GLSL errors.
- Full pinned source verification passes: 163,852 buildings, 8,620 road fragments, 52,752 edges and all existing detail counts conserved.

Optional browser dependencies stay outside version control. Set `AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE`, `AURA_NAKURU_MAP_URL` and any required runtime `LD_LIBRARY_PATH` for the browser smoke script. Browser screenshots/audit are under ignored `data/generated/nakuru-landscape-review/`.
