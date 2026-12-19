# Full uploaded Nairobi map in the natural source view

> **Subsequent policy change:** older guessed/partial scenes, including the
> former driving and Sameer/Thika presentations, are now retired from the active
> app. Keep labelled visual estimates on source geometry. See
> [current baseline policy](SOURCE_BASELINE_POLICY.md); route-preservation notes
> below describe the earlier milestone, not the current active navigation.

## What is live

`/nairobi-map/` serves the full-upload **source presentation**, not only the older
CBD extract. `AURA_START_VIEW=nairobi-full` also opens it at the preview root.
The map menu links to `/drive`, which now serves a **separate authored CBD bus
station sandbox**, not this source map or the retired small CBD draft. The old
`/south-corridor` and `/nairobi` pages remain retired. No browser-side localhost
calls or separate-service assumptions are needed. See [terminal setup](BUS_TERMINAL.md).

The uploader receipt remains `data/sources/nairobi_upload.json`, pinned to
`maps-data` commit `3f0f87677e6a195b5035346560db4a4c9519d989`. It now contains a
compact `sourcePreview` verification receipt, not generated geometry in Git.

## Coverage and rendered records

The entire original normalized source remains in the unchanged SQLite catalog:
4,056,275 nodes, 708,219 ways and 1,859 relations. No smaller geographic extract
was substituted and no nodes were moved to fit a single-world radius.

| Compiled output | Count |
| --- | ---: |
| Supported geometry tiles, 2 km owner cells | 698 |
| Whole building-ring models | 615,961 |
| Original-node road fragments | 83,279 |
| Original road edges represented | 493,418 |
| Additional source-detail records | 11,000 |
| Named source-place camera destinations | 357 |

Detail records: 3,073 green/park/land-cover plans, 343 water plans, 1,081 mapped
boundaries, 542 waterways/drains/ditches, 1,155 tree locations, 740 lamp locations,
1,933 utility locations, 1,775 openings/gates and 358 place nodes (one unnamed).
Their source IDs, tags and original point/node sequences are retained and checked.

**Full source does not mean a mesh for every OSM element.** The source's 834
node-owner cells include unsupported/source-only geometry; 698 cells have
supported rendered records. Source relation members extending beyond the core
area are retained even where no supported mesh can be constructed. No road gaps
are bridged or new connections fabricated to make these counts look complete.

## Appearance and access

- Uses the approved shared natural daylight, inland facade families and surface
  materials. Source building colours/material tags are retained where present.
- Whole source footprints and height statuses are preserved. **611,623 buildings
  still use the explicitly inferred 9.6 m default**, 3,367 use source-tagged levels,
  and 971 use unverified source height tags. The upload does not supply surveyed
  heights for most buildings; colour/facade variety does not fix this evidence gap.
- Green/water polygons are flat source-plan fills. Boundaries/waterways are
  symbolic lines; mapped trees, lamps, utilities and gates are point symbols.
  They are not finished physical walls, drainage channels, species-specific
  trees, functioning lights or surveyed electrical networks.
- Use **Mapped place**, **Any source tile**, or the clickable **coverage grid** to
  explore beyond the initial CBD. The grid represents retained tile availability,
  not a road map or administrative boundary. Gold indicates loaded tiles.
- A one-cell neighbourhood is requested, loading two tiles concurrently. A small
  two-cell retention margin allows panning; distant tiles are disposed. Browser
  checks observed nine loaded tiles, not 615,961 buildings simultaneously loaded.
- Existing navigation/collision flags remain false. This is not yet a drivable
  full-Nairobi network, and the approved detailed Sameer/Thika models remain in
  the corridor rather than being silently replaced or claimed integrated here.

## Explicit deferrals

All 616,311 building-tagged ways are accounted for: 615,961 models, 330 relation
members needing polygon assembly and 20 open/invalid/elevated rings. In addition,
900 multipolygon and 38 building relations are logged for future assembly rather
than guessed into standalone outer polygons.

1,011 bridge/tunnel/layer-tagged road ways are withheld from flat road rendering
and indexed as camera-only review anchors in `data/sources/nairobi_road_review.json`
(718 bridge-tagged, 77 tunnel-tagged, and 216 layer-only ways; 405 named ways,
including Nairobi Expressway viaducts, Mugi Road / 87 Junction Underpass, and the
two grade-deferred construction-tagged ways `way/56052355` Balozi Drive and
`way/881142923` Kangawa Road). Validate or regenerate with
`python3 tools/build_nairobi_road_review.py --check`.
There are 562 detail deferrals: 255 relation-polygon members, 306 unresolved-grade
ways and one non-simple/nonclosed polygon. The earlier full-source audit's 5,572
unresolved relation members remain a source limitation. Source damage/wear,
terrain, legal access, turn restrictions and present-day conditions are not
established by this preview. Old detailed CBD enhancements are accessible through
its link; this full-source milestone does not claim all of those physical assets
have been merged into the larger tiled renderer.

## Build and verify

Large inputs, SQLite files and the approximately 273 MiB generated viewer stay
ignored under `data/raw/` and `data/generated/`. They are not Git deliverables and
may need recreation in a new sandbox. Keep the pinned source receipt and original
archive; do not rebuild an existing catalog or overwrite an existing model output.

With the pinned upload at `data/raw/nairobi-upload/nairobi.osm.gz`, create the
catalog **only if absent**:

```sh
python tools/osm_disk_catalog.py data/raw/nairobi-upload/nairobi.osm.gz \
  --source-manifest data/sources/nairobi_upload.json \
  --output data/generated/nairobi_upload_source.sqlite \
  --report data/generated/nairobi-upload-source-audit.json
```

The input file is pinned by compressed/XML hashes and record counts in the
receipt. Its repository/commit/path are also recorded there; do not replace it
with a different similarly named Nairobi file.

Using a local Three.js **0.180.0** package (the session used
`.cache/natural-view/node_modules/three`):

```sh
python tools/build_county_models.py \
  --catalog data/generated/nairobi_upload_source.sqlite \
  --source-manifest data/sources/nairobi_upload.json \
  --output data/generated/nairobi_upload_models_v1 \
  --three-dir .cache/natural-view/node_modules/three

python tools/build_county_models.py \
  --catalog data/generated/nairobi_upload_source.sqlite \
  --source-manifest data/sources/nairobi_upload.json \
  --output data/generated/nairobi_upload_models_v1 --check

python tools/build_nairobi_source_view.py --check

AURA_START_VIEW=nairobi-full ./build/aura_web_preview
```

`tools/build_nairobi_source_view.py --check` verifies the serialized tile pack,
the pinned `index.json` / `verification.json` digests, `nairobi_road_review.json`
and `nairobi_road_construction_index.json`, then derives and content-fingerprints
whole-upload `landscape_features.json` and `source_furnishings.json` without
modifying any pinned geometry receipt.

The disk compiler now has explicit receipt profiles for Kakamega and this Nairobi
upload. No identity/global-profile monkeypatch is used. It stages atomically,
checks every serialized building/road/detail against the original catalog,
checks complete eligible road-edge accounting and named-place positions, then
promotes the output. Asset paths are content-fingerprinted; the C++ endpoint
rejects traversal and limits reads to viewer asset directories/types.

To update **only application assets** in an already verified geometry bundle,
call `build_nakuru_models.stage_viewer_assets(output)`; this does not recompile
or validate changed source geometry. Any manifest metadata change requires a
fresh `--check` before refreshing the compact receipt's hashes.

## Verification performed

- Full source build and initial serialized verification: **124.2 seconds,
  203,576 KiB peak compiler RSS** on this sandbox. Not a universal browser-memory
  guarantee. A subsequent complete `--check` passed after adding the place index.
- Real modern-WebGL browser check on `/nairobi-map/`: CBD, Karen and a supported
  tile more than 30 km from the source frame; bounded loading, source-detail
  toggle, mobile layout and zero browser/GLSL errors. Initial CBD region loaded
  29,126 buildings and 1,565 detail records across nine tiles.
- Real C++ root/base-path test, simulator/corridor/CBD availability and malformed
  map asset/traversal rejection passed. The web-preview binary rebuilt successfully.
- **438 Python tests and 310 native tests pass; all 118 JS unit-suite files and
  the source-surface module test pass.** The full JS run was split after the
  first command reached its time budget; remaining suites completed separately.
- Offline Python tests cover explicit receipt identity, unchanged source geometry,
  detail coordinates/counts and deferrals, rehashed corruption, relabel rejection,
  place provenance and dependency cache fingerprints.
- Browser test: `tests/nairobi_full_map_browser_smoke.cjs`. The separate
  `natural_city_presentation_browser_smoke.cjs` is a synthetic five-profile shader
  test, **not** the evidence used to claim the real Nairobi map is available.

No full-world driving, terrain/DEM, bridge engineering, full fleet behavior or
relation reconstruction acceptance is claimed by these checks.

## Source-building integration follow-up

The canonical map now has **4,062 searchable retained building views**, source
roof/material finish handling and metric facade coordinates on angled walls.
The source geometry/compiled heights and all 698 geometry tiles are unchanged.
See [building integration, examples and verification](SOURCE_BUILDING_INTEGRATION.md).


## Environment presentation

Mapped trees and lamps now have instanced illustrative forms, with independent
layer switches and a labelled dusk lighting study. Source-tag surface families
also provide metric road/path material finishes and mapped-cover variation.
Original source positions, road ribbon vertices/widths and building heights are
unchanged. There are no inferred roadside tree rows or new physical lights.
Flyover/grade-separated geometry remains deferred: reviewed layer tags do not
establish deck elevations or ramps. See the [environment scope and evidence review](SOURCE_ENVIRONMENT_REFINEMENT.md).

## Whole-upload landscape, traffic-calming and furnishing parity

`/nairobi-map/` now derives and serves the same checksum-bound Sky sidecars used
across the other four source cities (`Nakuru`, `Eldoret`, `Kisumu`, `Kakamega`)
while keeping the pinned `index.json` (`1762a65fc2f47cbd907b471404db0fe25e66ae2cba135b670e572ee756836483`)
and `verification.json` (`4c6a27f8a4423a25f2fad29f79e92f2f77096b1a93644d348597796ae0c508d9`)
digests unchanged:

- **`landscape_features.json`** (`5,045` whole-upload records): `3,073` vegetation
  polygons (`1,990` `forest`/`wood`), `1,155` tree nodes, `740` street lamps, and
  `77` `traffic_calming` features (`49` conservative source-aligned `bump`/`hump`/`table`
  forms on unambiguous flat parent ways + `28` reference-only markers where parent
  roads or grades are ambiguous).
- **`source_furnishings.json`** (`3,198` whole-upload records): `153` `bench` and
  `86` `waste_basket` illustrative 3D forms (`illustrative-form`), `2,191`
  `drinking_water`, `395` `bus_stop` and `373` `crossing` reference markers
  (`reference-symbol`), plus `1.4 m` boundary frames along retained `barrier=wall/fence`
  ways (`1,081` mapped boundary ways) and `4,165` distinct rendered path-class ways.
- All forms and untagged dimensions remain visual estimates (`collision: false`,
  `navigationReady: false`, `constructionReady: false`, `pointLights: 0`), verified
  end-to-end by `tests/nairobi_landscape_furnishing_browser_smoke.cjs`.


## Reference-informed visual finish

The source-map viewer has optional photographic asphalt/grass materials, mapped
lamp dusk pools, conservative source-loop roundabout insets and source-bound
KICC, Times Tower, National Archives, Parliament, Afya Centre, Teleposta Towers,
Nyayo House, Jamia Mosque and McMillan Library studies. Find switches and
landmark close-up views under **Sky & layers**. These are labelled artistic
estimates, not photogrammetry, collision geometry or driving connections.

See [research, source identities, limitations and validation](research/nairobi_source_visual_polish.md).
The optional `source_city_polish.json` is staged from the verified catalog;
canonical manifests, tiles and receipts remain unchanged. OTC has an approximate
area camera reference, but its building footprint and Parliament's unresolved
clock-tower geometry remain deferred. See the [CBD extension notes](research/nairobi_cbd_meeting_points.md).

The **Mombasa Road corridor** extends the studies to Parkside/Airtel's mapped
podium and tower, five separate Sameer campus buildings, Panari, NexGen Mall,
and distinct lower Ole-Sereni / Emara components. **Sky → Landmark studies**
has direct camera choices; Explore search includes common aliases. Sameer's
parcel is camera-only, and Panari retains its source's inferred **9.6 m** height
rather than adopting conflicting floor counts. See the
[corridor evidence, source IDs and validation](research/nairobi_mombasa_road_landmarks.md).

**Main-menu landmark shortcuts:** the always-available **Landmarks · jump to
view** dropdown (above building search) groups **KICC & neighbours** (KICC,
its amphitheatre, Times Tower and Parliament), the other CBD studies, the
Mombasa Road corridor and camera-only area references. It uses readable common
names, lists only available source destinations, and stays synchronized with
the existing Sky landmark selector. This adds navigation only, not new geometry.

The **Thika Road · A2 corridor** menu group includes Garden City, TRM, Mountain
Mall, Kasarani Stadium / Moi International Sports Centre and Safari Park.
TRM and the POI-associated Mountain Mall building retain their default inferred
9.6 m canonical envelopes. Kasarani uses its source building multipolygon with
the inner opening kept clear and an explicitly inferred 9.6 m canopy study.
Garden City (a named mall area without a building tag) and Safari Park (a hotel
POI) are labelled **camera references only**, not invented building complexes.
See the [Thika Road source identities and limitations](research/nairobi_thika_road_landmarks.md).

## City ground surface

Nairobi's generic dark-brown ground and periodic checker/mottle have been
replaced with a neutral unclassified base and world-stable, subdued grain.
**1,474 exact source ground/context polygons** are rendered in 12 batches:
land-use tints remain context only, while parking/pedestrian material families
require source surface tags. Existing mapped vegetation, water, roads and
building geometry remain separate and unchanged. Toggle the added underlay at
**Sky → Mapped land-use context & parking surfaces**. This is still flat ground,
not satellite imagery or surveyed terrain. See the
[research, diagnosis, safeguards and checks](research/nairobi_city_surface_fix.md).

The user-selected ground finish is **mostly neutral grey**, with subtle square
joints only on the three accepted pedestrian polygons explicitly tagged as
paved/paving stones. Tile scale and layout are illustrative; untagged pedestrian
areas and unknown parking stay plain, and no building aprons are invented.
