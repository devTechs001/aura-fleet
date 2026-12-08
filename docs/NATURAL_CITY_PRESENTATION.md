# Shared natural city presentation

> **Subsequent policy change:** older guessed/partial scenes, including the
> former driving and Sameer/Thika presentations, are now retired from the active
> app. Keep labelled visual estimates on source geometry. See
> [current baseline policy](SOURCE_BASELINE_POLICY.md); route-preservation notes
> below describe the earlier milestone, not the current active navigation.

## Approved direction

The user selected the `/nairobi` source-city presentation as the visual baseline:
natural lighting, building colour/facade variation, retained building heights and
road surfaces. Apply this direction to other source cities; refinements follow.
This supersedes the earlier pause only for this presentation work, not permission
to remove more features or fabricate network geometry.

## Implemented

- `city_appearance.js` now owns the shared daylight settings. The current
  Nairobi/Mombasa viewer and the full-source tiled viewer consume these settings:
  sRGB output, ACES filmic mapping, exposure 1, warm directional light intensity 2
  and hemisphere intensity 0.8. The natural sky remains `#c8dcdf`.
- Nakuru, Kisumu, Eldoret and Kakamega use the same inland visual families as
  Nairobi: varied warm/earth-toned walls, charcoal/bronze/olive glazing, metric
  facade bays and restrained surface texture. Mombasa retains its coastal family.
  These are illustrative finishes, not observations of real facades.
- The tiled viewer now supplies facade UV/style/source-height attributes to that
  shared shader instead of plain coloured extrusions. Heights, footprint positions,
  normals, tile projection/coverage and source-cell loading logic are not replaced.
  Roofs remain simple flat caps; this is not detailed architectural reconstruction.
- Tiled views use a muted brown reference plane, replacing the yellow-green plane.
  Existing textured road families remain separate: asphalt, concrete, pavers,
  gravel, dirt, construction, generic paved and unknown. No surface tag is
  promoted into verified current road condition. No new roads or junctions added.
- Mombasa's scene datum now uses the same existing ground material path as Nairobi.
  The plane is still an artistic support datum, not terrain, shoreline or dry land.
- Natural scenes now visibly link back to **Simulator & menus** and
  **Sameer · Thika**. `/drive`, corridor studies and `/cities` engineering inspection
  remain available. No old fictional worlds or guessed bridge supports restored.
- The tiled asset stager fingerprints the shared appearance dependency as well as
  materials and the viewer entry module. New HTML cannot silently combine an old
  appearance module with a new loader. Existing unversioned aliases remain.

## Scope and availability

The common viewer code is switched for all four inland tiled-city identities.
Previously generated/static city bundles need **asset restaging/rebuilding** to
pick up this code. This session has no staged full-city Nakuru/Kisumu/Eldoret/
Kakamega model bundles; therefore this change does not claim those cities have
been recompiled, served live, or joined to the simulator. Existing source-city
catalogue `awaiting-source` entries describe that older small-scene pipeline,
not proof that the larger separately acquired sources do not exist.

Nairobi and Mombasa were checked on the live C++ preview. The new full Nairobi
upload remains runtime-integration-pending. Do not relabel another city's tiles,
clip full extracts, rewrite source heights to mimic towers, or change receipt
identity to force a city into the smaller viewer.

## Validation

- 431 Python tests pass, including dependency fingerprint/cache regression.
- Existing city appearance, scene-camera and colour-conversion JS tests pass.
- New `natural_city_presentation_tests.js`: all four inland profiles use the
  shared family and settings without changing input heights/footprints.
- New `natural_city_presentation_browser_smoke.cjs`: modern Three 0.180.0 compiles
  the actual tiled viewer/facade shader for all four identities, preserves source
  heights and positions through profile and diagnostic toggles, and emits no
  browser/GLSL errors. **Uses explicitly synthetic tiles**, not real city coverage.
- Actual live `/nairobi` and `/mombasa` render with their source counts and new
  simulator/corridor links; zero browser errors. Screenshots are local/ignored in
  `data/generated/natural-city-presentation/`.

The earlier unresolved coach neutral-RPM test remains unresolved; presentation
work does not establish full vehicle, collision or navigation readiness.

### Follow-up: full Nairobi source view

The full new Nairobi upload now also uses this tiled presentation at
`/nairobi-map/`. It is compiled and live, not just a synthetic profile test.
See [full map integration and limitations](NAIROBI_FULL_MAP_VIEW.md). The other
cities' asset-restaging limitations above remain unchanged.
