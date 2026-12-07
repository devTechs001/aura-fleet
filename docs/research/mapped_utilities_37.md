# Mapped Mombasa utility poles — batch37

Ledger opened 2026-12-04 before implementation. Continue the user's city-links,
poles, pathways and drainage work after merged batch36. Do not turn the six
fragment studies into connected roads by snapping/interpolating their gaps.

## Corridor acquisition follow-up

Searched GitHub repository/code indexes for Kenya PBF/OSM, Mombasa original
extracts and corridor towns. No new complete licensed node/way/restriction
extract was acquired. Inspected repository metadata/trees, not application code
execution. Negative search results are not proof that a dataset does not exist.

- `Morgan-Gicheha/osm-engines-with-kenya-pbf-file`, commit
  `3aaf56159955ffa99c4d57e9f61636a648aae293`: complete recursive tree contains16
  small source/configuration files, no stored Kenya PBF; no repository licence
  reported. Name is not evidence of a downloadable extract.
- `villefridus-ii-gitau/kenya-maps`: no GitHub releases returned; recursive HEAD
  tree has build scripts but no PBF/OSM/manifest/release data artifact. Readme
  reports a separate local/offline routing build, not source bytes acquired here.
- [`NjokiM/kenyaciv`](https://github.com/NjokiM/kenyaciv): indexed readme describes ignored raw PBF and simplified
  motorway–secondary output. Not adopted as original node-level topology.
- [`ewangila/Kenya_HealthAccess`](https://github.com/ewangila/Kenya_HealthAccess): indexed readme explicitly excludes large raw
  geospatial binaries from Git. Not adopted; model/snapped accessibility results
  are not source junctions or legal navigation.

Keep batch36 source-node, access and grade gates blocked. A user-supplied/licensed
complete extract or immutable reachable mirror is still needed for city linking.

## Next bounded source-backed work

Use only the pinned historical Mombasa mirror already approved by earlier city
batches. SHA-256 `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`,
repository `Verdshy12/HOOD`, commit
`f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557`,
© OpenStreetMap contributors / ODbL-1.0. Snapshot/completeness/current condition
unknown. Strip edit user/UID/changeset metadata; keep map IDs, tags and original
coordinates. Raw and generated evidence remain ignored.

The retained source has **8 `man_made=utility_pole` nodes, 0 street-lamp nodes,
0 drain/ditch ways**. These are source counts, not ground inventories. All36
walking ways (16 paths,16 footways,2 pedestrian,2 steps) already belong to the
batch29 source-pathway review; do not overlay duplicate path meshes or flatten
its bridge/steps/incline references. Existing3 Nairobi lamps remain separate.

Planned pole display: exact mapped XY, unshifted; conservative footprint checks
against canonical building polygons, all canonical road-source envelopes,
previously reviewed pathway geometry, water guards and unchanged131 artistic
palms. Whole pole withheld on conflict; no offset search or shrinking to pass.
Height/form defaults explicitly illustrative, no inferred distribution network,
overhead wires, transformers, luminaires, emitted light or electrification claim.
Unknown grades/access remain unknown; no road-network or simulation edits.

Publish as an optional `/cities` Mombasa layer with source-node inspector,
independent layer visibility, deep links and explicit no-drain-source status.
Invalid/missing optional evidence or renderer must preserve all previous layers.
Document counts and validation results below as implementation proceeds.

## Implemented source binding and geometry policy

`data/sources/mombasa_utilities.json` is the bounded authored selection/form
plan. `tools/build_mombasa_utilities.py` SHA-verifies the raw mirror, enumerates
all mapped utility nodes (no arbitrary subset), strips editor metadata and
rebuilds the existing batch28 full highway/water guard context. Full evidence
hash includes policy, source, views, points, original tags/coordinates, guard
records and inventory counts. Runtime verifies this hash before creating the
optional layer. It is a corruption/reproduction check, not a security signature.

Guard inventory is **1,171 complete source highway ways**:1,119 canonical
motor-road ways,36 original walking ways and16 private service ways excluded
from the canonical motor graph. The last16 remain **guards only**, not public
roads or constructed surfaces. Runtime checks full canonical source edge/node
coverage (within the original compiler's2mm rounding tolerance), exact previous
walking geometry and unchanged water guards. All original lon/lat and projected
coordinates remain retained, with zero display shift. No source edge is cropped
or interpolated. A missing/moved guard fails rather than becoming open space.

At each pole a0.2m half-width square is tested against all3,498 canonical
building polygons,2 original water guards and131 unchanged artistic palm
footprints, with0.4m minimum separation. Test full existing estimated road/path
ribbon quads, pedestrian-area interiors and conservative endpoint-capped
centreline distance. Road widths use the earlier Mombasa profile+1.6m envelope;
residential/living-street widths use the prior local profile+0.8m; walking guards
use at least3m or the previous walking envelope if wider. **These envelopes are
artistic/conservative, not measured road reserves.** Do not move poles, change
those profiles, shift obstacles or retry a reduced footprint to pass a conflict.
No pole is inserted under a grade-unknown road merely because it is mapped.

### Result:3 displayed supports,5 source references

| Original source node | Original [lon,lat] | Result |
|---|---|---|
| 9967412187 | [39.6661958,-4.0712652] | symbolic support at mapped XY |
| 9967455054 | [39.6657048,-4.0654796] | symbolic support at mapped XY |
| 9967495842 | [39.6651798,-4.0623258] | reference: way/44502296 envelope |
| 9967495843 | [39.6651687,-4.0625381] | reference: way/44502296 envelope |
| 9967495844 | [39.6651715,-4.0626913] | reference: way/44502296 and way/96228573 envelopes |
| 9967495845 | [39.6651754,-4.0628601] | reference: way/44502296 envelope |
| 9967495846 | [39.6651197,-4.0635814] | symbolic support at mapped XY |
| 9967495847 | [39.6651557,-4.0649971] | reference: way/31020065 envelope |

Independent accepted-envelope checks: minimum building gap18.3356955563m,
water258.7215751678m, palm250.8571429722m, road4.7899836235m,
path303.4552613162m. These are distances to the **retained/estimated display
geometry**, not measured clearances on the ground or utility safety setbacks.

Supports use one instanced upright cylinder draw,6m high with0.12/0.15m top/base
radii. Height/material/cross-section/flat base datum are symbolic defaults, **not
observed pole models**. No head/arm/cable/transformer, emitted light or invented
utility connection. Five conflict points are nonphysical cross markers, off by
default; selecting a reference enables its marker layer. Three cluster views,
eight source-node inspections, layer toggles, cross-group focus and
`/cities?city=mombasa&utilities=node%2F9967412187` deep links. Text-only original
evidence inspector; no imported editor usernames/UIDs. Metadata strings never
become HTML. Disposal handles geometry, material and instanced mesh resources
once; switching cities removes both physical-symbolic and reference overlays.
Invalid/missing evidence, renderer or prior guard context gives a visible warning
and no substitute utility geometry; all previous source layers remain.

### Explicitly unchanged / unavailable

- Prior36 Mombasa walking ways, including withheld bridge/floating/steps/incline
  sections; no duplicate pathway mesh or new crossing/accessibility claim.
- All Mombasa125 arterial source selections,131 palms,141 staged road runs,
  neighbourhood/link/loop inventories and original source-city/driving worlds.
- Nairobi381 road ways/70 pathways/2 displayed lamps and approved Sameer.
- City-link study remains148 parts/142 unjoined boundaries; no corridor repairs.
- **0 new wires,0 new lights,0 drains/ditches,0 new path meshes,0 new graph links**.
  Source drainage count0 is incomplete mapping, not an absence claim. Drainage
  reconstruction requires mapped channels/culverts plus grade/outfall evidence.
  Both entering-Mombasa tunnel leads remain unresolved; no portals/decks built.

## Reproduction and regression gates

```sh
python tools/run_preview.py --prepare-only --jobs 4  # initial pinned restoration
python tools/run_preview.py --prepare-only --offline --jobs 4
python tools/build_mombasa_utilities.py             # offline, hash-verified
python -m unittest discover -s tests -p 'test_*.py'
node tests/mombasa_utilities_tests.js
# Optional local Playwright / Chromium, paths configurable by AURA_* variables:
node tests/construction_batch37_browser_smoke.cjs
```

Raw data and compiled `data/generated/mombasa-utilities.json` are ignored. The
preview launcher rebuilds the evidence offline and CI runs the dedicated JS
geometry/guard/integrity regression. Optional browser tooling lives in ignored
`.cache/browser`, no committed package dependencies. Outputs/audits/screenshots
stay under ignored `data/generated/construction-batch37/`.

Initial **370 Python tests PASS**, including5 new synthetic cases. New dedicated
JS guard/clearance/geometry/integrity/disposal test PASS. npm production build /
typecheck / unchanged committed UI bundle PASS; full offline preparation PASS.
Full JS/native/browser/preservation results will be recorded after completion.

Evidence SHA-256:
`5d476e6d8451ea046b05a5e29b1d595b60f9bf9149e090b01b8cd40b6f57e889`.

Rejected-lead commit metadata for reproducibility (no data adopted): Kenya Maps
`286b6694fd3369582c18995a13dc474c7d886143`, kenyaciv
`1f70631ae945ae957218a6759ac69b3532c8b4b8`, Kenya HealthAccess
`a79246cd8b42c5e16b0f7a3a8ef1059ee3b74557`. Only Morgan/Maps repository trees
were inspected; kenyaciv/HealthAccess dispositions above rely on indexed readme
statements plus current commit metadata, not downloaded raw extracts.

## Completed local regression record

- **370 Python tests and all97 JavaScript suites PASS.** New source/geometry
  cases cover exact source selection and coordinates, immutable inputs, missing/
  duplicate/nonfinite/nonlocal points, original canonical/path/private/water
  guard coverage, whole-point conflict withholding, area/endpoint guards,
  near-threshold clearances, unchanged palm context, corrupt full evidence,
  invalid policy/frame/views, finite instances and idempotent disposal.
- Full native build / **CTest2/2 PASS**. npm build/typecheck and unchanged
  committed UI bundle PASS. Full offline preview preparation, current corridor
  check-report and intentionally blocked require-ready gate PASS. Standalone
  Nairobi35/Mombasa34 no-renderer preflights PASS; syntax/diff checks PASS.
- **Chromium37 PASS:**8 exact node inspections,3 visible symbolic supports,
  5 reference points, three cluster views, independent visible layers, deep links,
  cross-group focus/URL clearing,390px mobile/no horizontal overflow, stable
  warmed geometry over repeated focus/city changes, five corrupt-evidence
  fallbacks and missing optional renderer. Original Mombasa JSON and driving
  world are unchanged before/after; no page/console errors.
- **Earlier Chromium36/35/34/33 all PASS** on the same native build: all six
  city-link studies and148/142/12 review items; Nairobi finish; Mombasa staged
  road runs/link strips, palms, paths and earlier source construction. No changes
  to approved Sameer; its existing geometry/clearance tests pass in the full JS
  regression. Counts are consistency results, not geographic/safety certification.
- Browser/geometry audits and screenshots remain ignored under
  `data/generated/construction-batch37/`. Final committed-code Chromium37 rerun
  and hosted CI outcomes are recorded in the pull request after publishing.

The physical intercity/drainage/tunnel gates remain blocked; completing this
bounded mapped-pole batch does not satisfy those unresolved source requirements.
