# Cloud controls and named-building tags

The shared source-city viewer now exposes cloud appearance and independent travel controls in **Sky**. Fair-weather, cumulus, overcast and wispy studies change density, scale, softness and stretch; cover and shading can be adjusted separately. Preset changes ease in while animation runs, and apply directly when paused. Zero cover removes the cloud layer. Travel speed (0–3×), direction (map east/south/west/north), and slow shape evolution are independent of birds and water. Travel uses integrated offsets so changing speed/direction does not reset its phase. Reset restores the default cloud controls without overriding the global motion/reduced-motion setting.

These remain a single procedural overhead layer, not volumetric clouds, live weather or measured cloud altitude. The existing far-depth test, horizon suppression and minimum 1,200 m illustrative clearance above loaded/indexed building heights remain unchanged. The global animation switch pauses cloud drift/evolution, birds and water; hidden pages pause simulation and resume with a bounded timestep.

## Building name tags

**Explore → Iconic building name tags** toggles the scene labels (on by default). A nearby selector provides camera/inspection access even when a tag is hidden. The curated Nairobi selection uses source IDs, then reads names directly from the retained manifest and roof anchors from the loaded building footprints/heights:

- Times Tower; Teleposta Towers; Bunge Tower; 88 Nairobi Condominium Tower
- CBK Pension Towers; Social Security House; Kenya Commercial Bank Plaza
- Nyayo house; Anniversary Towers; Yaya Centre
- Kenya National Archives; All Saints Cathedral

Spelling/case is preserved. This is a small presentation selection, not an authoritative or exhaustive landmark register. No KICC or Britam Tower label is substituted onto another building; unsupported relation buildings are still deferred. Other cities receive only matches actually present in their own source index, not Nairobi labels at guessed locations.

Only loaded records are eligible. Labels are projected above each source roof, culled outside the camera or beyond 4.5 km, ray-tested against loaded building meshes, kept away from the menu/evidence/footer and one another, and limited to eight desktop/four mobile tags. Layout/visibility updates are bounded to 5 Hz. DOM text is assigned through `textContent`; tag buttons support keyboard focus and invoke existing source-building inspection with the original way link. Turning labels off immediately hides them. Labels do not modify map data, geometry, heights or source readiness.

## Checks

```sh
node tests/source_cloud_labels_tests.mjs
node tests/source_cloud_roads_tests.mjs
node tests/source_rivers_sky_tests.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
# Against the staged pinned map (set browser dependency paths for your environment):
AURA_NAIROBI_MAP_URL=http://127.0.0.1:8080 node tests/source_cloud_labels_browser_smoke.cjs
AURA_NAIROBI_MAP_URL=http://127.0.0.1:8080 node tests/source_cloud_roads_browser_smoke.cjs
```

The new actual-map browser smoke checks all 12 exact source names, label visibility/click/inspection/toggle, four presets, custom controls, reduced-motion, directional travel, pause/reset, and mobile bounds, with no browser/GLSL errors. Local screenshots and its JSON audit are under ignored `data/generated/source-cloud-labels/`. The cloud/roads browser fixture additionally checks that enabling clouds changes no opaque roof pixels. Fingerprinted asset staging is handled by the existing viewer/atmosphere dependency chain; no source-model rebuild is required.

Validation of this change: 445 Python tests passed (13 skipped); new pure cloud-control tests and existing source environment/material/river/sky/cloud-road suites passed. All three actual-WebGL browser smokes (new controls/tags, roof/roads, rivers/sky) passed with no browser/GLSL errors. The roof fixture retained zero changed opaque building pixels in street and aerial views.
