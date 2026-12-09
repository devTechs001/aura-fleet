# Cloud/roof occlusion fix and source-road construction review

## Cloud bug and correction

The transparent sky dome previously used `depthTest: false`. Three renders
transparent objects after opaque geometry, so a low `renderOrder` alone did not
stop clouds painting over the upper parts of tall buildings.

Clouds now **depth-test at the far depth plane**, with depth writes disabled.
Opaque roofs, facades and road geometry therefore win the depth test regardless
of the dome's apparent distance. This is an actual occlusion fix, not hiding the
cloud toggle or recolouring buildings.

The cloud pattern also samples a world-anchored illustrative overhead layer,
with a 1,800 m minimum display base and at least 1,200 m clearance over the
highest building height represented by the loaded/global camera index. These
heights are above the **flat display datum**, not surveyed sea-level elevations
or measured weather. The cloud base is not lowered as tiles unload. Near-horizon
clouds fade; cameras above the illustrative layer suppress it rather than
projecting clouds onto top-down roofs. Existing source heights are unchanged.

`tests/source_cloud_roads_browser_smoke.cjs` includes a real-WebGL occlusion
regression: render an opaque tall-building fixture with clouds off and on, then
compare the building pixels in street and aerial views. There are **zero changed
opaque building pixels** in both views; clouds independently change sky pixels
in the upward-looking view. This synthetic fixture verifies rendering only.
The same test separately exercises the actual pinned Nairobi road viewer.

## Roads menu and actual construction-tag evidence

A new **Roads** tab supports searching nearby loaded source road fragments by
name or original way ID, framing the camera, and inspecting source class,
compiled width/width status, surface/material family and original node interval.
Search is bounded to 60 displayed fragment matches. Highlights use the original
source centerline; they do not add connections, curbs, physical lane markings or
navigation permissions. Old selection evidence is cleared on unload/navigation.

The small tracked file `data/sources/nairobi_road_construction_index.json` is
independently extracted from the pinned uploaded-source SQLite catalog. It
contains only review metadata, original node IDs, retained-node camera anchors,
original tags and conservative grade status—not replacement road geometry.

The actual upload contains **five highway ways** with a positive construction
class/tag:

| Source way | Source context | Viewer treatment |
| --- | --- | --- |
| 56052355 | Balozi Drive, `construction=yes`, `layer=1` | Grade-deferred, camera only |
| 373271582 | County Road, `highway=service`, `construction=unclassified` | Existing flat source-fragment review only |
| 501395797 | `highway=construction`, `check_date=2022-02-15` | Existing flat source-fragment review only; old date shown |
| 693611427 | `highway=construction`, `construction=service` | Existing flat source-fragment review only |
| 881142923 | Kangawa Road, bridge/layer tags; note says finished but not connected as of February 2022 | Grade-deferred, camera only; historical note retained; **no invented connection** |

These are **unverified source tags**, not five active construction projects.
The extract snapshot date is unknown. The menu does not claim current progress,
closures, safe passage or a functioning road network. Authority proposals remain
in the Evidence tab and are not silently converted to as-built geometry.

An optional amber **dashed review overlay** highlights only existing rendered
fragments of the three eligible flat ways. It defaults off and is explicitly
labelled as a review graphic, not lane paint, a worksite layout, barriers,
equipment or diversions. A fragment must match the full source way's node-ID
interval; modified/unrelated fragments are rejected. The two graded ways cannot
receive an overlay. Their camera selections turn the review overlay off.

In addition, `/nairobi-map/` exposes all **1,011 grade-deferred highway ways**
across the whole upload in `data/sources/nairobi_road_review.json` (`#roadGradeReview`
in the **Roads** tab, matching Nakuru, Eldoret, Kisumu, and Kakamega): 718
bridge-tagged, 77 tunnel-tagged, and 216 layer-only ways (`geometryAdded: false`),
each using its retained middle source node as a camera-only anchor with no
invented bridge deck, ramp, support, tunnel portal, or connection.

## Reproduce / verify

With the unchanged pinned source catalog available:

```sh
python3 tools/build_source_road_construction.py --check
python3 tools/build_nairobi_road_review.py --check
# Rebuild only the compact review indexes, if intentionally required:
python3 tools/build_source_road_construction.py
python3 tools/build_nairobi_road_review.py
node tests/source_cloud_roads_tests.mjs
node tests/nairobi_road_review_tests.mjs
python3 -m unittest discover -s tests -p 'test_source_road_construction.py' -v
python3 -m unittest discover -s tests -p 'test_nairobi_road_review.py' -v
# Running real source viewer + configured Playwright/Chromium:
node tests/source_cloud_roads_browser_smoke.cjs
node tests/nairobi_road_review_browser_smoke.cjs
```

The index builder checks the original catalog digest and source identity before
reading. `--check` rejects a changed sidecar without overwriting it. Runtime
validation binds its receipt to the viewer's source receipt, rejects duplicate
IDs and inconsistent grade/count policy, and keeps other cities separate.
No generated tile, source manifest/verification receipt, source coordinate,
compiled road width or building height is changed by this work.

The new dependencies and review JSON are content-addressed by
`stage_viewer_assets()`. Python synthetic tests cover exact tag/node retention,
old notes/dates, non-road building construction exclusion, negative tags,
source-pin rejection and grade deferral. JS tests cover clearance policy,
source immutability, fragment matching, bounded road search and receipt/grade
rejection. Browser checks cover actual road inspection, a source-tagged flat
way, the deferred Kangawa bridge note, optional overlay, mobile and cloud
occlusion, with no browser/GLSL errors. Ignored audits/screenshots are under
`data/generated/source-cloud-roads/`.
