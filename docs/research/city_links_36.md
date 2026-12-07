# City-linking continuity and city seam review — batch36

Ledger opened 2026-12-04 before implementation. User said “continue” after the
Nairobi35 first finish. Continue in delivery order: city links first, beginning
with Nairobi–Mombasa and covering the existing six corridor studies.

## Scope and non-negotiable gates

This batch makes missing links **inspectable**, not magically connected. Reuse
only the pinned Angani major-road export and the existing exact-node Nairobi/
Mombasa source cities. The simplified corridor export has OSM way IDs but no
OSM node IDs/direction/access/bridge/terrain evidence; its earlier approximate
snapped path selection is not construction-ready topology. Do not promote it
into a driving route or pave over gaps. Do not move/smooth/round/snap source
vertices, add endpoint connectors, invent tunnel/flyover levels or remove old
exclusions. Preserve35/34 surfaces, all earlier inventories, palms, source city,
driving world and approved Sameer.

## Planned checks

- Reproduce the six earlier gap-preserving skeletons from pinned bytes.
- Bind **each retained skeleton edge** to original source row(s), segment index,
  source way ID and orientation. Preserve multiple owners instead of selecting
  an arbitrary source identity. Reject any invented/unattributed edge.
- Record each ordered part transition separately, with original endpoints,
  geodesic separation and explicit unjoined status. Lengths describe selected
  source geometry occurrences, not trip distance. Do not double-count recurring
  parts as newly acquired roads; report unique source edges separately.
- Compare acquired Nairobi/Mombasa endpoints to original canonical-city node/
  edge geometry, not rounded XY reprojected as exact survey coordinates. Distinguish
  identical coordinate contacts, common way IDs, nearest-point/projection leads,
  and true source-node seams (unavailable on the corridor side).
- Missing city extracts stay missing. No proximity threshold or matching road
  name/way ID is permission to join. Physical/legal driving gates stay blocked.
- Add a bounded no-external-assets review with separate source-part paths, gap
  endpoint markers, city seam evidence, original source inspection and safe
  deep links. **Never draw straight gap connector lines.**
- Synthetic tests for tiny gaps, reversals, ambiguous owners, corrupt inputs,
  false coordinate/way-ID seams and absent cities; pinned reproduction, browser
  desktop/mobile, native/UI/offline and previous road regressions before PR/merge.

## Source register

Angani major roads: `data/sources/kenya_major_roads_mirror.json`, repository
`gflexx/Angani-Labs-Geo-Data`, commit
`81414c26b31af76fad4c96c917c9355c3beb0af5`; roads SHA
`9fe8fb27ea85e289d713f0a9bab0e089a7da4be4e5b3f70fbf7c6e23754fa037`.
Simplified historical OSM-derived LineStrings, snapshot date unknown; retain
© OpenStreetMap contributors / ODbL-1.0 and derivative obligations.

Nairobi base/supplements and Mombasa mirror retain their existing manifests and
SHA pins. No outside application code/assets/new map data acquired. This is
engineering consistency review, not a survey, current traffic advice, legal
access determination or completed intercity construction.

## Implemented review and findings

`tools/audit_city_links.py` verifies the existing schema2 skeleton pins and
binds every retained pair of original vertices to all matching source row /
segment / way ID / direction occurrences. It never substitutes whole-way
identity for segment evidence. Bidirectional coordinate-edge uniqueness is a
geometric statistic, **not OSM node/way topology**. Zero-length and invented
retained segments fail. The source, retained-edge and city-edge budgets are
bounded. All inputs contribute to a stable full SHA-256; `--check-report`
rebuilds and compares, while `--require-ready` intentionally exits2.

| Study | Separate parts | Ordered boundaries | Edge occurrences | Unique coordinate edges | Retained occurrence km |
|---|---:|---:|---:|---:|---:|
| Nairobi–Mombasa (`coast`) | 48 | 47 | 404 | 404 | 455.003 |
| Nairobi–Nakuru (`rift`) | 33 | 32 | 212 | 205 | 134.127 |
| Nakuru–Kisumu (`western`) | 21 | 20 | 278 | 278 | 175.123 |
| Nakuru–Eldoret (`north-rift`) | 20 | 19 | 232 | 232 | 141.503 |
| Mombasa–Malindi (`north-coast`) | 5 | 4 | 117 | 117 | 113.198 |
| Kisumu–Eldoret | 21 | 20 | 241 | 239 | 127.222 |

Across studies: **148 parts, 142 boundaries, 1,484 edge occurrences, 1,418
unique coordinate edges, 186 original source rows**. Repeated selections across
studies/waypoints are not newly acquired roads. One retained Rift edge has
multiple original owners; both are retained in the inspector, not arbitrarily
attributed to a single way. Boundary separation is straight great-circle
endpoint separation, **not road distance or measured missing-road length**.
Nairobi–Mombasa's boundary separations span 17.575–2,510.539m. The earlier
snapped selection has not been replaced with verified topology.

### Ordered endpoint / canonical city evidence

Canonical lane node/way IDs select the original source segments; nearest-edge
comparisons use their original lon/lat, **not rounded runtime XY inverted to
geography**. Nairobi supplements pass existing hashes/allowlists and retain
all coordinate-refresh provenance. Search covers all canonical city source
edges and reports the deterministic nearest segment, not just a vertex.
Nearest city distances below use local equirectangular point-to-segment
projection at the endpoint; they are approximate and never survey accuracy.

| Study endpoint | Original [lon,lat] | Nearest canonical way | Approx. separation | Endpoint-owner way ID also in city? |
|---|---|---|---:|---|
| coast / Nairobi | [36.82196,-1.29548] | way/1062953400 | 15.939m | no |
| coast / Mombasa | [39.65736,-4.04077] | way/31020470 | 0.151m | way/31020470 |
| rift / Nairobi | [36.8152,-1.28178] | way/231934729 | 0.475m | way/1158814388 (not the nearest way) |
| north-coast / Mombasa | [39.67069,-4.04309] | way/26396713 | 0.492m | way/69250425 (not the nearest way) |

**No exact endpoint/canonical-node coordinate matches, and no verified
source-node seams.** Common way IDs are temporal/simplification review leads,
not necessarily the same source segment, direction, level or access. The other
eight endpoint reviews explicitly await city extracts for Nakuru/Kisumu/
Eldoret/Malindi; there is no synthetic city or guessed seam. Report labels
first/last ordered endpoints rather than pretending the closest vertex to a
city anchor is a road junction.

### Viewer and preservation

`/city-links#corridor=coast` opens a self-contained generated HTML/SVG review;
each corridor card in `/cities` links to its own study. Separate path per
retained part, point-only boundary markers, whole-corridor fit, part/boundary/
city-seam inspectors, keyboard-accessible finding buttons, layer toggles,
mobile layout and safe hash deep links. The inspector includes original source
properties, all ambiguous owners and city provenance. No external basemap,
font, texture or JS dependency. Payload escapes `<`, `>` and `&`; source strings
use textContent, never HTML interpretation. Distances and scale explicitly
approximate. No invented line is drawn between boundary or city endpoints.

No source-city, driving-world, tree/palm, Sameer, building or roadwork plan is
changed. New graph connections/surfaces/decks/drains: **0/0/0/0**. The unresolved
entering-Mombasa tunnel leads remain in the [Nairobi35 research](nairobi_roadwork_35.md);
no tunnel identification or geometry is claimed here.

## Reproduction / validation in progress

```sh
# Network only for already pinned source inputs missing from ignored storage:
python tools/run_preview.py --prepare-only --jobs 4
# Subsequent reproducible build without network:
python tools/run_preview.py --prepare-only --offline --jobs 4
python tools/audit_city_links.py --check-report
python tools/audit_city_links.py --check-report --require-ready  # expected exit2, BLOCKED
python -m unittest discover -s tests -p 'test_*.py'
# Optional, installed local Playwright/Chromium (no committed browser dependency):
node tests/construction_batch36_browser_smoke.cjs
```

Outputs: ignored `data/generated/city_links/review.{json,html}`. Offline HTML
opens without the server (its navigation links require the preview). The preview
launcher reproduces both the skeleton and review after the original city builds;
CI verifies the report against current inputs after preparation.

Initial local gates: **365 Python tests PASS** (including10 new synthetic audit
cases); native full build + **CTest2/2 PASS**; npm production build/typecheck and
unchanged committed UI bundle PASS; offline preview preparation PASS;
check-report PASS; require-ready **expected exit2** PASS. Tiny gaps, reverse
orientation, duplicate owners, recurring edges, coordinate-equal but unverified
contacts, matching way IDs, city-segment interiors, original coordinates,
invalid geometry/IDs/nonfinite values/budgets, altered canonical identities,
raw hash failures, immutable inputs, stale/tampered reports and text-safe HTML
are covered. Browser/all-JS/previous-city preservation outcomes will be recorded
below after completion; no claim of their result yet.

Input hash: `cf8be61d7558e387324b18ff395549e4490f823e0a655ac8078b1c349b5c6518`.
Report content hash: `6a2941aa86095c90f3d6611bfdea33a97f8864adefdf4f7e3bfe4ebb9a50c700`.
These are reproducibility checks, not security signatures or survey approval.

## Next construction gate

Acquire licensed complete node/way/restriction data covering the corridor towns
and Nairobi/Mombasa approaches. Reconcile mixed snapshots and independently
review each ordered transition and city seam. Do not simply bridge these142
boundaries, interpolate old simplified coordinates or promote shared way IDs.
Only after source-node, grade/deck, access, direction and independent geography
review should reviewed physical road runs/junctions be constructed. Drainage
needs a separate source/terrain audit. The tunnel needs a uniquely identified
as-built feature before portals/covered sections/decks can be modeled.

## Completed local regression record

- **365 Python tests PASS; all96 JavaScript suites PASS.** Native full build /
  CTest2/2, npm build/typecheck/unchanged UI bundle, complete offline preview
  preparation, pinned check-report, expected blocked gate, Python/JS syntax and
  `git diff --check` PASS.
- **Chromium36 PASS:** six corridors, all148 source-part inspections, all142
  boundary inspections, all12 seams, exact payload comparisons, keyboard Enter,
  deep links/invalid-hash fallback, marker controls, whole-fit and390px mobile
  layout without horizontal overflow. No `<line>`/connector geometry, no outside
  requests or page/console errors. Both canonical source-city responses and the
  driving world are byte-equivalent as parsed JSON before/after review.
- **Previous Chromium35/34/33 preservation PASS** on the same native server.
  Nairobi451 constructed road/path ways/484 references/2 displayed lamps and
  Mombasa141 runs/131 palms stay unchanged; invalid-evidence and missing-renderer
  fallbacks still preserve original source-city geometry. Approved Sameer is
  untouched; its existing clearance/geometry tests remain in the all-JS gate.
- Standalone no-renderer Nairobi35 and Mombasa34 preflights PASS.
- Screenshots and browser audit stay ignored under
  `data/generated/construction-batch36/`; prior preservation artifacts remain
  under their original batch directories. Browser tools are optional ignored
  `.cache/browser` npm dependencies; container NSS/NSPR libraries came from the
  same Chromium package's bundled archive, not OS or source changes.

This completes an **evidence/review batch**, not construction of continuous
intercity roads. CI/PR outcomes are recorded in the pull request after publishing.
