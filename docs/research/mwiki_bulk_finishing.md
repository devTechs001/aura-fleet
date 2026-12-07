# Batch 20 — Kasarani–Mwiki bulk construction finishing

Implementation ledger: 2026-12-04. Continuation after pulling main to `0018e34`
(PR87). Restored local PR81 files were byte-identical to that earlier merged
commit; they were safety-stashed before fast-forwarding, not reapplied over newer
main. Backup retained locally as `Arena safety backup: restored earlier PR81 pull
before updating main`.

## Scope selected before implementation

Turn batch19's existing fictional corridor massing into more developed buildings:
roof parapets and terrace/service rooms, rooftop solar-panel illustrations,
road-facing balcony columns with rails, abstract shutter/glazed ground-floor
frontages, rainwater downpipes, and guarded service-yard candidates. Add bulk
inspection views and independent finishing layers. Do not add buildings merely
to inflate a count. Existing 473 fictional buildings and 13 acquired plans stay
where they were. New architectural details apply **only to fictional infill**.

`data/sources/thika_mwiki_finishing.json` is an authored appearance manifest, not
new map evidence. It pins the earlier normalized road/building source's SHA-256
and bounded construction parameters. No fresh survey or architectural imagery
was acquired for this pass; do not call these real balconies, businesses, solar
installations, legal plots or measured setbacks. Refer to
[kasarani_mwiki_construction.md](kasarani_mwiki_construction.md) for original map
provenance and research limits.

## Placement rules

- Preserve old source arrays, polygons, heights, pilot decisions and geometry.
- Derive each fictional building's orientation/dimensions from its retained
  rectangular audit footprint; choose the road-facing side by the nearest mapped
  Kasarani–Mwiki segment, not by an invented entrance/traffic connection.
- Roof details must stay within the parent envelope; leave the pre-existing
  central roof water tank clear. Full-width parapets remain inside the roof.
- Test balcony/frontage/downpipe envelopes against other known buildings,
  retained road ribbons, stadium/water/earlier scene keep-outs and street detail.
  Ignore only their own parent fictional body. Withhold conflicting details;
  never move an old source feature or base building to make them fit.
- Ground service pads are separately audited. They are fictional surface studies,
  not fences establishing real property lines, real driveways or operational yards.
- Finishing layers follow the parent fictional-infill visibility to avoid floating
  balconies/roof rooms when its bodies are hidden. Invalid/missing finishing data
  must leave batch19 and older scenes available.
- No changes to Sameer, weather, coach/manufacturing work pulled from main,
  real market placement, actual walkover placement, speed bumps or driving world.

## Implementation / validation

### Delivered inventory

| Detail | Constructed | Withheld |
| --- | ---: | ---: |
| Roof terraces, inset parapets / room / solar study | 473 | 0 |
| Balcony columns | 934 (4,194 individual floor units) | 12 columns |
| Abstract ground-floor frontage groups | 473 | 0 |
| Surface service-pad studies | 472 | 1 |

All 473 original fictional parent buildings remain in their original position.
The 13 acquired building plans receive no new architectural details. Withheld
columns/pads conflict with known envelopes; they are not claims about real
site access. Downpipes accompany the constructed frontage groups. Roof equipment
stays inset and avoids the pre-existing central tank.

Five finishing layers (roofs, balconies, frontages, yards, labels) have independent
switches, a master switch and parent-infill visibility gating. Twelve block
inspection groups cover every parent once; separate roof/street samples bring
the finishing view count to 14. Day/night and mobile views remain available.

The manifest pins parent-source SHA-256
`01c345fa63fbd48c63e1b2bd4de575d13508a9d4b18fa2a59325aec9eecb4bbb`.
The browser hashes the exact fetched source text before enabling this optional
pass. Missing/invalid finishing data or digest mismatch leaves the older scenery
available with a warning. No source-road arrays, plans or driving topology change.

### Rendering and regression correction

The first implementation put all instances for each material in a corridor-wide
batch. Its batch20 browser checks passed, but the longer batch19 tour hit the
300-second software-rendering timeout; that attempt was not counted as a pass.
Finishing now uses 250 m spatial buckets per layer/material, with conservative
bounds containing every rotated/scaled instance, and camera/shadow frustum culling.
The updated batch20 browser run passed in about 90 seconds, and a fresh batch19
browser run passed afterward. This is a sandbox observation, not a device FPS
claim. Allocation counts remain stable after repeated warmed camera tours.

### Validation performed

- `python -m unittest discover -s tests -p 'test_*.py'`: **281 passed**.
- Every `tests/*_tests.js`: **77 files passed**. The finishing test was rerun after
  spatial batching; it independently checks every instance corner against both
  bounds, in addition to placement guards, roof insets and safe disposal.
- Native `aura_tests` build and `ctest --test-dir build --output-on-failure`:
  **2/2 passed**.
- `npm run typecheck`, `npm run build`, committed UI-bundle cleanliness and
  `git diff --check`: **passed**.
- `tests/construction_batch20_browser_smoke.cjs`: **passed**, including 14 views,
  five layers/master/parent gating, navigation, day/night/mobile, warmed
  allocation stability, invalid-plan and SHA-mismatch fallback, retained
  Sameer/pilot/source assets, unchanged `/world`, and no browser errors.
- `tests/construction_batch19_browser_smoke.cjs`: **passed** after spatial batching;
  all 26 old targets, seven layers, pier gating, unresolved-market/unplaced-bridge
  labeling, mobile/night/fallback, warmed allocations and world retention checked.

CI now prepares pinned source inputs using `tools/run_preview.py --prepare-only`
and runs the batch19 and batch20 geometry tests; it does not claim browser
coverage without installing a browser. Generated map files and screenshots stay
ignored, not committed.

For a fresh local checkout:

```sh
python3 tools/run_preview.py --prepare-only
node tests/thika_mwiki_tests.js
node tests/mwiki_finishing_tests.js
```

With the corridor preview serving on port 8080 and Playwright/Chromium installed:

```sh
node tests/construction_batch20_browser_smoke.cjs
node tests/construction_batch19_browser_smoke.cjs
```

Optional browser overrides: `AURA_ENV_URL`, `AURA_PLAYWRIGHT_MODULE`, and
`AURA_CHROMIUM_EXECUTABLE`. Local sandbox Chromium also required its extracted
runtime libraries via `LD_LIBRARY_PATH`. Browser screenshots and audit output
are under ignored `data/generated/construction-batch20/`.

### Still unresolved

This pass adds no new geographic research. Actual Allsops pedestrian footprint,
current Roysambu market boundary and local as-built pier style remain unresolved.
The earlier approved Sameer model, weather and upstream coach work are retained.


## Subsequent ground-level continuation

Batch21 adds three separately audited detail layers and a rear sample without
changing the batch20 inventory above. The combined scene now has 15 finishing
views / eight switches. See [ground-detail ledger](mwiki_ground_details.md) for
the additional 473 entrance / 455 canopy / 473 rear groups, 18 new withheld
canopies, compatibility behavior and current validation.
