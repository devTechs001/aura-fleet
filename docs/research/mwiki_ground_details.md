# Kasarani–Mwiki ground-level detail continuation — batch 21

Implementation ledger: 2026-12-04. Continues the uncommitted batch20 finishing
pass without replacing it or altering retained map inputs.

## Scope before implementation

Add portal-framed entrance illustrations, shallow shaded frontage canopies and
rear service-door/louver/conduit studies to the existing fictional buildings.
Dark entrance panels and projecting reveals suggest a recess; there is no cut
through the solid parent mesh, fitted interior, operational door or access link.
No business names, market stalls, property boundaries or new building footprints.

Placement must withhold conflicts rather than move parents. Ground-detail audits
are separate from batch20 audits. Check against known source/building/road/street
obstacles and the finishing envelopes of other parents. Own frontage overlays
are intentional; canopy tops must remain below the first balcony slab. Rear
service studies must stop before the existing service-pad candidates. Parameters
are bounded in the existing appearance manifest. This is not new map evidence.

Use spatial instancing, the existing finishing master and parent-infill switch,
plus three independent detail layers. Retain all earlier inspection views and add
a rear inspection sample. Preserve approved Sameer, weather and driving topology.
Actual Allsops walkway footprint, current market boundary and local surveyed
pier style remain unresolved.

## Implementation / validation

### Delivered inventory

| Detail study | Constructed | Withheld |
| --- | ---: | ---: |
| Entrance portals, reveals, paired handles and dark backing | 473 | 0 |
| Shallow canopy / fascia / support groups | 455 | 18 |
| Rear door, louver, twin conduit and service-box groups | 473 | 0 |

These totals count detail groups, not extra buildings or real businesses. All 473
parent masses and 13 acquired source plans stay fixed. Batch20's 473 roofs,
4,194 balcony units, 473 frontages, 472 service pads and 13 previously withheld
detail groups are unchanged. The additional 18 withheld candidates are canopies,
checked against known obstacles and other parents' earlier finishing envelopes.

### Geometry / audit implementation

- `groundDetails` in `data/sources/thika_mwiki_finishing.json` bounds revision,
  entrance width (1.6 m), canopy depth (1.1 m), canopy top (3.12 m), rear projection
  envelope (0.42 m) and external clearance (0.35 m). These are artistic defaults.
  Missing configuration retains the original batch20-only appearance; invalid
  configuration rejects optional finishing through the existing fallback.
- `groundLayout` in `tools/mwiki_finishing.js` returns a **separate audit** without
  changing prior feature audits. It tests known keep-outs, road ribbons, source
  plans, other fictional parents, street details and other parents' finishing.
  New other-parent details are mutually guarded too. Its own frontal portal and
  shade overlap in plan but are vertically separated; own frontages are deliberate
  overlays. If an earlier frontage is withheld, its entrance/canopy cannot appear
  detached. There are no operational doors or cut-through interiors.
- Canopy top 3.12 m stays below the first balcony slab bottom (3.35 m). Rear groups
  stop before the existing pad envelope. Every new instance vertex is checked
  against its audited local width/depth/height, not just its nominal center.
- Three new layers (`mwikiFinishEntries`, `mwikiFinishShade`, `mwikiFinishRear`)
  use batch20's spatial instancing, finishing master and parent-infill gating.
  Independent choices survive hiding/showing the parent. No floating details.
- Original 14 finishing views remain. `/?focus=mwiki-finish-rear` adds a fifteenth
  view. Its camera corridor is selected clear of other known building bodies /
  keep-outs, rather than moving buildings to make room for the eye. A first rear
  screenshot revealed foreground occlusion; the corrected camera and screenshots
  were checked again. This is an inspection convenience, not legal access.
- The original parent-source SHA pin remains unchanged. No source coordinates,
  driving links, weather, upstream coach features or approved Sameer change.

### Executed validation

- `node tests/mwiki_ground_details_tests.js`: **PASS**; configuration bounds,
  independent source/body/street/prior-detail/new-detail polygon separations,
  individual transformed instance envelopes, canopy/balcony heights, rear-pad
  gap, covering-blocker fixture, missing-frontage fixture, clear rear camera,
  unchanged earlier audits/layers, legacy configuration and disposal.
- All `tests/*_tests.js`: **78 test files PASS**.
- Python discovery: **281 tests PASS**.
- Native CTest: **2/2 PASS**.
- UI typecheck/build, committed UI bundle cleanliness and `git diff --check`:
  **PASS**.
- Extended `tests/construction_batch20_browser_smoke.cjs`: **PASS** on Chromium,
  now covering batches20/21: 15 views, eight layer controls, master/parent gating,
  new detail counts/rear view/research route, missing-ground-config compatibility,
  invalid-plan and source-digest fallback, repeated warmed allocation stability,
  night/mobile, unchanged Sameer/pilot/mapped assets and driving world, no browser
  errors. Fresh street/roof/rear/night/mobile screenshots were generated and
  street/rear screenshots visually inspected.

The older batch19 Chromium tour also **PASS** against the updated scene: all
26 targets, seven original layer controls, pier/deck gating, market / unplaced
bridge labeling, night/mobile/fallback, stable warmed allocations and retained
Sameer/pilot/driving world.

CI's prepared-source construction step now runs the original Mwiki geometry,
batch20 finishing and batch21 ground-detail tests. Generated maps, audits and
screenshots remain ignored. The test requires prepared inputs, not a fabricated
fallback world:

```sh
python3 tools/run_preview.py --prepare-only
node tests/thika_mwiki_tests.js
node tests/mwiki_finishing_tests.js
node tests/mwiki_ground_details_tests.js
# With the corridor preview and Playwright / Chromium available:
node tests/construction_batch20_browser_smoke.cjs
```

Geometry audit: ignored `data/generated/construction-batch21/geometry-audit.json`.
The extended browser test keeps its screenshots and audit under ignored
`data/generated/construction-batch20/` (including `rear.png`). Browser paths can
be overridden with `AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE` and
`AURA_ENV_URL`; the sandbox browser also uses its extracted library path.
