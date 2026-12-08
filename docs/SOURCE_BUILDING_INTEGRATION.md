# Building integration on the canonical full Nairobi upload

This continues the active source-baseline policy, not restoration of retired
Sameer/Thika, skyline studies or older landmark placements.

## Implemented

- **4,062 source-building camera entries**: 3,179 named retained buildings plus
  unnamed retained buildings with a source height tag. Search by name or original
  `way/ID` directly in the full map; up to 40 matches are shown per search.
- Selecting a result loads its existing source tile, frames that building and
  shows a nonphysical roof-outline selection. It does not add another model,
  replace its footprint, move a landmark or create a route.
- The evidence panel shows the original source ID/link, compiled height and its
  status, source levels/material tags, wall/roof colour status, and explicit
  facade/roof/ground uncertainties. Text is rendered with safe DOM text content.
- Retained inland source roof colours now drive roof appearance; supported
  building-material tags select an **illustrative** masonry/plaster/metal/glass
  finish family. Missing tags retain the approved varied natural palette.
  Source tags themselves remain unverified map observations, not surveys.
- Facade coordinates now use the actual wall normal and metre distances. Window
  patterns no longer stretch merely because a wall is diagonal in the map.
  Source-tagged levels also govern the visual floor rhythm when a height tag
  is present (for example, Times Tower keeps 30 source-tagged levels).
  Source positions, normals, indices, footprint rings and compiled heights do
  not change. Window/floor rhythm and generic facades remain labelled estimates.
- Camera/index and selection objects are disposed/reset on source-area changes;
  the evidence panel no longer covers the desktop navigation panel and is bounded
  on mobile. No additional per-building scene mesh is created for architectural
  enhancement: buildings remain batched for tile loading.

## Examples verified from this upload

- **Times Tower — `way/1579741701`**: current source height tag 140 m, source
  `building:levels=30`. Uses the new upload's record, not the older study's 134 m.
  Height is still explicitly `source-height-tag-unverified`.
- **Yaya Centre — `way/26772773`**: four source-tagged levels yield the existing
  labelled 12.8 m estimate. Its source wall and roof colour `#e7c26c` are retained.
  This is not a claim of an exact facade or measured building height.

Not every named building is renderable yet. The new upload's Britam Tower
`way/1413935255` and Kenyatta International Convention Centre `way/1577485374`
are logged as relation members needing polygon assembly. They were **not**
replaced with old guessed models, arbitrary heights or standalone outer rings.
Completing source relation/part/height handling is a subsequent integration gate.

## Data and verification

`build_county_models.py` now emits `buildingIndex` from the same serialized
building records. `--check` recomputes the full index against source-verified
models and rejects shifted anchors, changed names/IDs/heights or missing/extra
entries. Camera anchors are explicitly the mean of the retained footprint's
vertices—not a surveyed entrance or an inferred point-of-interest placement.

For this existing pack only index metadata/application assets were refreshed;
all 698 geometry tiles and 615,961 compiled building records remain unchanged.
The entire serialized source pack passed `--check` again. Compact manifest and
verification hashes and `buildingFocusViews=4062` are recorded in
`data/sources/nairobi_upload.json`. Large outputs remain ignored as before.

Checks completed:

- **442 Python tests pass**, including focus-index corruption rejection.
- Existing city-appearance and shared natural-presentation unit tests pass;
  new assertions cover source roof/material handling and diagonal metric UVs.
- Actual WebGL browser check visits Times Tower and Yaya in the real canonical
  map, verifies heights/source IDs/source links, checks no-result searching and
  mobile layout, with zero browser/GLSL errors.
- The separate modern-Three synthetic five-city shader/position regression passes.
- Current source-baseline browser retirement contract still passes; older scenes
  and geometry endpoints remain retired.

Browser test: `tests/source_building_focus_browser_smoke.cjs`. Local ignored
screenshots/evidence are in `data/generated/source-building-integration/`.
No new driving, terrain, relation assembly or surveyed architectural accuracy is
claimed by this building-presentation pass.
