# Nairobi building-colour correction

## Scope

The user's observation that Nairobi looked almost entirely blue exposed two
separate presentation defaults:

- `/nairobi` and `/cities?city=nairobi` assigned **every** generic building at or
  above 45 m the same blue-grey wall and high-rise family.
- `/drive` and `/south-corridor` used blue-grey procedural windows covering about
  42% of a generic wall, even where wall swatches were warm neutrals.

## Changes

- Twelve bounded fallback swatches: cream, sand, terracotta, ochre, sage, pale
  stone, dusty rose, off-white, taupe, muted olive, warm plaster and grey stone.
  A source-ID hash chooses the swatch, not iteration order, camera or time.
- Generic construction high-rises use three facade families instead of one.
  Height does not establish the actual building use or facade material.
- Ordinary masonry windows occupy about 29% of the wall, using charcoal/bronze
  and dusty neutral reflections. Dedicated curtain-wall/landmark styles remain
  distinct; blue glass is not banned where it is intentionally specified.
- Existing `building:colour` / `building:color` tags take precedence and remain
  explicitly unverified source colours. Glass material tags retain glass styling.
- The drive viewer replaces only old *artistic* generic palette metadata at
  render time, so cached/generated older worlds do not retain the old fallback.
- Source-plan bulk, neighborhood and southern-corridor buildings share the
  deterministic palette. Special landmark palettes remain authored separately.
- Sameer's approved office/showroom uses an explicit `sameer-approved` facade
  style retaining its previous colour, window proportions and glazing shader.
  No asset dimensions, roofs, placement, gates or frontage layout change.
- Mombasa's existing palette and shader appearance are unchanged.

All fallback colours/window layouts are **artistic, not a facade survey**. No
source footprints, heights, roads, contact/collision data, navigation gates or
source receipts are changed. The main construction renderer still batches
buildings; the shared facade renderer still caches by appearance, not source ID.
Shader program cache keys include the revised design/city to avoid stale reuse.

## Reproduction and checks

```sh
python tools/run_preview.py --prepare-only --jobs 2
python -m unittest discover -s tests -p 'test_*.py'
node tests/nairobi_building_colours_tests.js
node tests/nairobi_detail_tests.js
node tests/landmark_material_tests.js
node tests/city_appearance_tests.js
node tests/city_skyline_tests.js
```

Optional real-WebGL check against a running preview:

```sh
AURA_PLAYWRIGHT_MODULE=/path/to/playwright-core \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/nairobi_colours_browser_smoke.cjs
```

Browser review images/audit are ignored under
`data/generated/nairobi-colour-review/`, not committed binary deliverables.
The browser check covers Nairobi street/aerial/mobile, the Sameer camera, drive
landmarks, console/WebGL errors and unchanged driving-world payload.
