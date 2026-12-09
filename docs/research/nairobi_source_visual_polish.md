# Nairobi source-map visual polish

Research and implementation: 2026-12-04. This pass targets **`/nairobi-map/`**, not the separate legacy `/drive` studies. It is an inspect-only visual layer, not photogrammetry, a driving-world build, surveyed architecture or a traffic/lighting design.

The subsequent [CBD meeting-point/government/cultural extension](nairobi_cbd_meeting_points.md) adds Afya Centre, Teleposta Towers, Nyayo House, Jamia Mosque and the three McMillan Library outlines, with an OTC area camera reference (not a matched building). The initial-set details and validation below record the first pass.

## References and how they were used

- [FHWA pavement surface-texture advisory](https://www.fhwa.dot.gov/pavement/t504036.cfm): distinguishes fine microtexture and larger macrotexture. Used to keep the aggregate fine and normal strength restrained rather than making pavement look like large rocks. It does **not** establish the material or condition of any Nairobi road.
- [FHWA Lighting Handbook, 2012](https://highways.dot.gov/sites/fhwa.dot.gov/files/2022-09/fhwa_handbook2012.pdf) and [TxDOT roundabout guidance](https://www.txdot.gov/manuals/des/rdw/chapter-14--alternative-intersections-and-intercha/14-4-roundabouts.html) (search excerpts): discuss approach visibility, central-island landscaping and illumination. Used only for the visual distinction between circulating pavement and a modest, low island. No claim of Kenyan design-code compliance, measured sight distances or lux levels.
- [BUILDesign: KICC](https://buildesign.co.ke/the-kenyatta-international-conference-centre/) (page read): terracotta tower, cylindrical form, podium and conical amphitheatre, rooftop viewing/helipad structure. These inform the material and part-based silhouette. Article floor counts differ from retained map tags; the sidecar does not silently substitute an article height.
- [TRIAD: Times Tower](https://triad.co.ke/times-tower/) (page read): central-core office tower, curtain wall and banking wing. TRIAD describes 35 levels; the active source model retains 30 levels / 140 m. Facade piers and crown bands are authored impressions, not measured elevations.
- [Business Daily: National Archives](https://www.businessdailyafrica.com/bd/lifestyle/society/iconic-national-archives-rise-from-hosting-banks-to-global-research-centre-6477574) (page read): rendered stone, classical columns, two upper floors, large windows and parapet. Used for pale masonry, inset openings, column rhythm and cornice bands. No signage, exact bay count or door carving is asserted.
- [User-supplied landmark overview](https://www.buyrentkenya.com/discover/most-iconic-buildings-in-nairobi-and-the-stories-behind-them) (page read): initial landmark selection, not a measurement source.
- The existing CC0 grass/asphalt photographs in `assets/environment/` were inspected. Their pinned origin, author and licence are recorded in [the asset README](../../assets/environment/README.md). These are **generic material samples**, not photographs of Nairobi or evidence of a Kenyan grass species. No article photographs were downloaded or redistributed.

## What renders

### Surfaces and grass

`source_city_materials.mjs` optionally receives a shared texture library before materials are created. Only explicitly asphalt-classified roads receive the asphalt photograph. Unknown/paved/dirt roads retain their existing, distinct material families. Green source areas receive the grass photograph only with `landuse=grass`, `landcover=grass` or `natural=grassland`; farmland, scrub and forest are not relabelled as lawn.

Colour maps use sRGB; normal maps use non-colour data. Metric world projection avoids tile-origin UV seams, mipmaps and capped anisotropy filter distance detail, and two offset colour samples reduce obvious repetition. The authored 0.8 m asphalt / 2.4 m grass repeats are visual choices, not measured material scans. A shared uniform makes photographic polish reversible without rebuilding roads. Source ribbons, vertices, widths and physics remain untouched.

Grass clumps have three tapered, bent blades with rooted colour variation and an explicit 220 m visibility cutoff. Deterministic sampling is bounded to 650 clumps per tile, at most 8,000 attempts, with area-local obstacle candidates. Samples stay inside source grass polygons and inside the owner cell, away from same-tile buildings, water and roads (including paths). This is not complete cross-tile clearance or a species/maintenance survey. No grass is scattered over the generic ground plane or through entire forests.

### Lamps

The existing mapped poles/arms/heads are retained. Each mapped lamp now also has a cheap instanced radial additive pool, enabled only in the dusk study and subject to the same mapped-lamps and detail-layer controls. Pools use the mapped head/arm anchor and estimated height, not invented roadside rows. **Zero new PointLights**, no shadows, lux, current operation or lighting-compliance claim. Instance geometry/materials are disposed with their tile.

### Roundabouts

The catalog contains 504 `junction=roundabout` ways. The sidecar retains 63 supported **closed, flat, single-way** cycles of bounded size. Multi-way cycles, construction/proposed roads, bridges, tunnels and elevated layers are deferred; no missing links are closed and no legal turns are inferred.

A source centreline cycle is not an island outline. The renderer therefore searches for a conservative inscribed low planting disc, subtracting the retained half-road-width and another 1.4 m of clearance, capped at 14 m radius. Same-tile building/water/green-polygon overlaps, other road/path crossings and owner-cell-edge uncertainty suppress the disc. Existing mapped green islands are not covered with a second disc. Kerbs and planting remain labelled **visual estimates**, not source boundaries. No paint arrows, truck-apron dimensions, lane changes or circulation connections are fabricated. These are bounded first-pass island studies, not a reconstruction of every Nairobi roundabout.

### Source-bound landmarks

| Landmark | Active source identity | Treatment / limitations |
|---|---|---|
| KICC | relation/21279654, Wikidata Q3272625 | Draw only its four `part` members: ways 123414928, 1553682723, 123414930 and 1396270912. Preserve source footprints, heights and min-heights; terracotta floor rhythm and conical amphitheatre study. The outline is not extruded as a duplicate solid. |
| Times Tower | way/1579741701, Q4384864 | Retain the canonical 44-point plan and 140 m height; authored inset facade, piers and crown bands. Do not bind to the older `/drive` Times ID. |
| National Archives | way/1585904862, Q6392606 | Retain canonical plan and inferred 9.6 m height; pale classical facade, columns and cornices. Omitted part way/78308386 is not introduced without resolving overlap. |
| Parliament | relation/3224460, Q110579137 | Assemble outer way/77397161 with inner way/239073971 as an actual courtyard hole; infer 12.8 m from four source levels. Do not also extrude its parent relation/21282473. Clock-tower footprint/height remain unresolved and are not invented. |
| OTC | unresolved | Deferred: Ronald Ngala's wavy building is not proven identical to the Racecourse/Tuskys map candidates. |

These are improved **source-envelope landmark studies**, not detailed replicas. Facade bay counts, glazing, column dimensions and roof profiles remain authored estimates. The source heights themselves are unverified map evidence. Existing inspection, camera search and height-colour mode still work for canonical buildings. A new `Sky & layers → Landmark studies` selector provides direct close-up views, including relation-backed KICC and Parliament. All four visual enhancements have separate switches.

## Data and resource safety

- `tools/build_source_city_polish.py` verifies the catalog checksum, receipt identity, source frame, cell size and pinned manifest. The result is `source_city_polish.json`, bound to the manifest digest and source receipt. Landmark relation membership and Wikidata identities are checked before extracting parts/rings. Missing identities produce no substitute architecture; mismatched identities fail.
- Runtime validation rejects stale bindings, wrong cities, unknown landmark profiles, invalid dimensions/coordinates and nonclosed roundabout node cycles.
- The canonical compiler's relation-member exclusions remain unchanged. This optional sidecar is not a rewrite of canonical building geometry.
- `stage_viewer_assets` content-addresses the sidecar URL and new module with the other dependencies. Native preview uses its existing `/environment/` endpoint; `serve_city_models.py` exposes only the four exact CC0 paths needed by this viewer.
- No source catalog, tile, manifest, receipt, verification report or committed UI bundle is changed. Generated JSON, screenshots and browser tooling stay ignored.
- Grass uses one instanced mesh per participating tile; lamp pools share a shader per details group; facade materials are shared. Grass/roundabout/architecture switches change visibility. Canonical landmark fallback batches are built once with their tiles; height-colour changes refresh both canonical batch roles. Tile unload disposes instance buffers and owned geometries, without disposing global shared materials.

## Reproduce and validate

```sh
# Stage the optional sidecar against an already verified canonical pack:
python3 tools/build_source_city_polish.py
# Full verified preview staging, including the sidecar:
python3 tools/build_nairobi_source_view.py --check --three-dir /path/to/three

node tests/source_city_polish_tests.mjs
python3 -m unittest discover -s tests -p test_source_city_polish.py -v
# Optional real-pack browser check (Playwright + Chromium installed locally):
AURA_PLAYWRIGHT_MODULE=/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/source_city_polish_browser_smoke.cjs
```

Validation performed:

- Canonical `--check` succeeded against all 698 tiles / 615,961 buildings with pinned manifest and verification digests unchanged.
- Python discovery: 509 tests, OK, 14 skips under the local optional-dependency configuration.
- New pure JS regression and source environment/material/road-works/furniture regressions passed. Of 104 CI-listed JavaScript commands attempted locally, 81 passed; 23 legacy `/drive` suites could not open missing ignored raw/generated fixtures (city-network, old corridor and Mombasa studies). Those failures were ENOENT, not reported as passing tests.
- Actual Nairobi furniture browser regression passed, including synchronized lamp/dusk switches, mobile, resource parity and stale-sidecar rejection.
- New actual Nairobi visual browser regression passed: four texture downloads; seven visible landmark components (five sidecar parts plus Times/Archives); close-up captures for all four landmarks; bounded grass/islands; restored geometry-count parity across repeated switches; dusk; mobile; unchanged manifest. A synthetic scene additionally compiled the photographic, instanced-blade and lamp-pool GLSL paths. No console/page/GLSL errors. Screenshots/audit are ignored under `data/generated/source-city-polish/`.
