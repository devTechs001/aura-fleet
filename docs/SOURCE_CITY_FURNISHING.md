# Source-city views, paths and furnishing pass

This presentation pass applies across all five pinned whole-source city views (**Nairobi**, **Nakuru**, **Eldoret**, **Kisumu** and **Kakamega**). It is not a declaration that any of these cities is fully surveyed, fully furnished in reality, or driving/walking ready.

## Explore → Camera view

- **Elevated neighbourhood**: orbitable local context.
- **Street-eye**: chooses a nearby retained road/path edge, or the currently selected loaded road fragment. Camera and look target are interpolated on that single original source edge. Eye height is an explicitly illustrative **1.7 m**. Degenerate/very short edges are skipped; if there is no suitable edge within 250 m, the viewer asks for another source-road selection instead of inventing one.
- **Top-down plan**: camera-only change around the current target.
- **Selected building · roof / facade**: frames a selected retained building using its compiled source footprint/height. Select a searchable building or landmark first. This does not add roof structures, interiors or surveyed architecture.

These are rendered 3D camera views, **not street photographs/panoramas**, a collision-constrained walkthrough, surveyed camera poses, legal access information or routing. Roads/paths remain flat pending reliable terrain/grade information. Manual orbit/pan/zoom remains available. Returning to a source place resets the camera to a normal elevated inspection view.

## Roads → source paths

The whole-extract road search now has a way-group selector: all rendered ways, paths/footways/steps/cycleways/pedestrian ways, or other highways. Original distinct way IDs remain distinct. The existing nearby-fragment and full-map source-evidence inspection is preserved.

- **Nairobi (`/nairobi-map/`):** 4,165 distinct rendered path-class ways, within 76,412 searchable rendered highway ways.
- **Nakuru:** 269 distinct rendered path-class ways, within 7,318 searchable rendered highway ways.
- **Eldoret:** 265 distinct rendered path-class ways, within 8,412 searchable rendered highway ways.
- **Kisumu:** 573 distinct rendered path-class ways, within 8,812 searchable rendered highway ways.
- **Kakamega:** 7,566 distinct rendered path-class ways, within 49,105 searchable rendered highway ways.

These counts exclude grade-deferred/non-rendered ways; Nakuru has 274 path-class source ways before such deferrals. A `steps` tag is not measured stair elevation.

**Highlight exact mapped path surfaces** overlays the existing per-edge source ribbons with a restrained visual tint. It uses the original nodes and compiled widths; it creates no new sidewalks, road connections, kerbs, ramps, stair treads or pedestrian network. The slight raster-layer lift only avoids z-fighting with the original surface. Original road meshes and serialized geometry remain unchanged.

## Sky → Mapped furnishings

`source_furnishings.json` is derived from the checksum-verified source catalog and bound to the exact model manifest. It retains original node IDs, coordinates and tags. Its source-kind search has a 100-option display cap; refine by type/name/source ID when needed. Selecting a record moves the camera and shows source tags and presentation policy.

| Source nodes | Nairobi | Nakuru | Eldoret | Kisumu | Kakamega | Presentation |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| bench | 153 | 2 | 1 | 13 | 0 | Illustrative seat/back/support geometry at mapped anchor |
| waste_basket | 86 | 8 | 0 | 0 | 0 | Illustrative bin and lid at mapped anchor |
| bus_stop | 395 | 6 | 6 | 6 | 11 | Blue reference symbol, not an asserted physical bus-stop sign/shelter |
| drinking_water | 2,191 | 1 | 0 | 5 | 12 | Reference symbol, not an invented tap/fountain/borehole structure |
| crossing | 373 | 112 | 98 | 117 | 73 | Reference symbol, **not painted road markings**, ramps, signals or traffic-control semantics |

Bench/bin forms are unmeasured estimates, including orientation. Grade-tagged nodes remain references. No unsupported furniture, invented locations, fabricated timetables, implied working status or collision is added. Existing gate/opening source records remain unchanged; a point does not establish gate orientation or a surveyed opening width.

The same optional layer adds sparse **boundary frames** along existing retained `barrier=wall/fence` ways: original source segments and vertices, with explicitly estimated **1.4 m** vertical extent. These are 3D illustrative frames, not surveyed wall/fence panels, inferred roadside fences, inserted gate gaps or terrain-following construction. Original boundary lines remain in the source-detail layer. Mapped boundaries with unsupported grades/relations continue to follow the original compiler's deferral policy.

The layer can be disabled independently. The master mapped-details switch also hides furniture forms/reference symbols/frames. Instancing is used for repeated furniture parts; per-tile resources are disposed on unloading. Visibility switches do not rebuild geometry or create lights.

## Buildings and retained limitations

Both cities use the shared natural facade/roof-material presentation on original building footprints. No footprint, source tag or compiled building height was altered in this pass. Default heights/materials remain labelled estimates. Source-name/tagged-height search and click inspection remain available; the name index is not a claim that every building is named or has a searchable landmark identity.

“Furnishing pass complete” means the implemented supported source-based presentation and controls have been reviewed, **not that the real city or model is complete**. Terrain, detailed roofs/interiors, measured architecture, relation assembly, bridge/tunnel engineering, reliable crossing paint, utility wiring, collisions, restrictions and routing remain unfinished. Missing source tags are not evidence of missing real-world infrastructure.

## Derivation, staging and validation

`tools/build_source_furnishings.py` checks catalog identity/checksum and the pinned manifest digest (`index.json` or `manifestFile`) when available; it creates a derived sidecar rather than changing map tiles. All five build/check entry points (`build_nairobi_source_view.py`, `build_nakuru_source_view.py`, `build_eldoret_source_view.py`, `build_kisumu_source_view.py`, `build_kakamega_source_view.py`) generate it after source-model verification. Staging fingerprints the final module and sidecar URLs. Browser validation rejects mismatched source/manifest IDs, malformed coordinates, unsupported forms, readiness flags and inconsistent counts. Landscape derivation accepts only the five explicitly supported source receipts (`nairobi-upload-xml`, `nakuru-bbbike-xml`, `eldoret-bbbike-xml`, `kisumu-bbbike-xml`, `kakamega-bbbike-xml`) and cannot relabel another city.

Validation includes synthetic source derivation, camera/path pure tests, source/count/grade rejection, dependency-cache tests and actual full-city browser checks in `tests/source_city_furnishing_browser_smoke.cjs` and `tests/nairobi_landscape_furnishing_browser_smoke.cjs`. The browser checks cover all four cameras, path filtering/highlight, conservative traffic-calming bumps and reference markers, source furniture inspection, master/layer visibility, warmed resource stability, mobile layout, unchanged manifests and no browser/GLSL errors. Screenshots/audits stay ignored under `data/generated/` or `.cache/`.

The native server compiles with `/eldoret-map/` and `/eldoret` routes, `AURA_ELDORET_MAP_DIR`, an `eldoret` start alias and a canonical source-view chooser entry, alongside existing Nakuru/Nairobi routes. Like the existing native launcher, it still needs its normal source-world runtime setup. The independently tested standalone source-city previews below do **not** require the driving world; no legacy world is generated as a fallback.

```sh
python tools/build_nairobi_source_view.py --check
python tools/build_nakuru_source_view.py --check
python tools/serve_city_models.py --directory data/generated/nakuru_source_models_v1 --port 8082
# Separate terminal/process:
python tools/build_eldoret_source_view.py --check
python tools/serve_city_models.py --directory data/generated/eldoret_source_models_v1 --port 8084
```

Keep raw archives, catalog/model packs, optional browser/build dependencies and screenshots ignored. Only compact source receipts, application code, documentation and tests belong in Git.


### Recorded validation for this pass

- Full Python suite: **459 tests, 14 skipped**, no failures.
- Native application/tests compiled; **317 native tests, 0 failures**.
- Shared source-material/environment/menu/road-search/landscape/camera tests passed.
- Full actual Nakuru source-view regression and the two-city furnishing/camera browser check passed, including Eldoret’s farthest retained tile.
- Nakuru/Eldoret whole-source verification passed with original source geometry and pinned manifest/verification receipts conserved.

The camera target-radius limit is derived from retained tile extents when needed, so Eldoret’s distant source references are not silently blocked by the previous fixed 150 km camera radius. This changes camera reach only, not map geometry or coverage claims.
