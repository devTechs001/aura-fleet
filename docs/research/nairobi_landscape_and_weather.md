# Nairobi expansion — batch 12 (2026-12-04)

## Construction ledger / evidence boundaries

This is a **visual construction study**, not a new drivable route release. Existing
Sameer geometry is preserved. No simulation grip, collision, lane joins, entrances,
turn rules or road names are inferred from approximate area coordinates.

| Work | Implemented | Still not acquired / not claimed |
|---|---|---|
| JKIA | Runway 06/24 from pinned OurAirports row 237261: both geographic endpoints and database width retained; one additional Airport South Road source piece; explicit artistic curved terminal-area model | Terminal footprints, apron/taxiway plans, full access-road topology, measured grades, verified current runway width |
| National Park | Complete 116-coordinate source boundary (115 unique polygon corners), flat savanna surface and 240 sparse artistic acacia references | Survey/legal boundary, fence, internal safari roads, gates, terrain heights, wildlife population/locations |
| CBD | 254 complete additional source street pieces retained; 235 CBD pieces plus one airport piece constructed; 19 CBD road-width conflicts withheld without moving buildings | New iconic-building plans and current legal turns; intersections are not synthesized |
| Thika institutions | Five total area-reference models including JKIA: researched candidates GSU Ruaraka, Uhai Neema Hospital, Utalii College/Hotel area, KCA University | User confirmation that these are the intended camp/hospital/college/university; actual building/campus plans |
| Thika rivers/flyovers | Historical river-crossing research; detached generic channel/flyover construction kit | Geographic channel lines, current ramp/deck profiles and exact bridge structures |
| Bumps/roundabout decoration | Detached 3.66 m / 76 mm half-cosine hump, 6 m / 100 mm hump example, planted/curbed decorative island, generic grade-separated deck over channel | No invented placement on real roads/roundabouts; no new physical hump locations |
| Weather | Bounded gust-varying local precipitation, drizzle/showers/heavy/storm settings, opt-in stochastic lightning, distance-delayed thunder in driving view | Not observed weather, a forecast, a deterministic replay or a new vehicle-grip model |

Implementation counts above are from the prepared renderer audit, not total
coverage of Nairobi. Raw/generated/cache/build products remain ignored; source
manifests, acquisition/compiler code, tests and this ledger are the durable work.

## Source ledger

### Geography

- `data/sources/kenya_major_roads_mirror.json`: gflexx/Angani-Labs-Geo-Data,
  commit `81414c26b31af76fad4c96c917c9355c3beb0af5`, OSM-derived ODbL.
  National Park `relation/21601065`, `protected_areas.geojson` SHA-256
  `0ad4768393453b257f7b7a20ed9730820d58d3812c4280698c70e684726f396a`.
  Retain **the entire ring**, without simplifying, closing gaps or discarding holes.
  This mirror is simplified and historical, not a current cadastral source.
- The airports layer does **not** contain JKIA. Wilson, Moi Air Base, Tatu and the
  GSU airstrip must not be renamed JKIA.
- OurAirports [data terms](https://ourairports.com/data/): Public Domain, no
  accuracy/fitness guarantee. `davidmegginson/ourairports-data`, commit
  `21987acd95a115b5eed0238bf2a7efc07dbfd767`, `runways.csv` SHA-256
  `a0d5a133724eac1b111995bb6c0e9aa7d67f93db4c11f85db1fea14d208390e0`.
  HKJK row 237261: 06 endpoint lon/lat `(36.91640090942383, -1.327589988708496)`,
  24 endpoint `(36.9463005065918, -1.305709958076477)`, width 148 ft = **45.1104 m**.
  Some secondary sources report 60 m: this conflict is disclosed rather than
  silently overriding the pinned database. Endpoint span is rendered directly;
  database length/elevations remain provenance, not a measured terrain profile.
- Additional CBD streets come from the already pinned Denzy7/HKNA_VFR_Landmarks
  Overpass road cache in the manifest. Full original node IDs, tags, coordinates,
  stations, source URL, hash and snapshot date survive compilation. Examples:
  Parliament Road, Harambee Avenue, City Hall Way, Posta, Taifa, Mama Ngina,
  Wabera, Muindi Mbingu and River Road. Two rejected candidate ways:
  `4775761` (Pate Bay Road: repeated internal nodes) and `1236549930`
  (Haile Selassie Exit: elevated bridge; must not be flattened into a street).
- Existing roads are excluded by source ID across corridor/CBD/bulk/Airtel/
  neighborhood datasets. New road surfaces conflicting with existing source-plan
  buildings or approved artistic assets are **withheld**, never shifted or trimmed.
  The 19 withheld pieces remain inspectable with their conflict reason.

### Identity / representative points (not footprint evidence)

| Reference | Identity/context evidence | Position evidence / caveat |
|---|---|---|
| JKIA terminal area | [KAA](https://www.kaa.go.ke/airports/jkia/): airport off Mombasa Road, terminals 1A–1E and separate T2 | [Terminal 1B OSM-derived POI](https://mapcarta.com/N30695864), -1.33037, 36.924; point used for artistic terminal-area massing, not as a building corner |
| GSU Ruaraka candidate | [GSU contact](https://www.gsu.go.ke/contact-us): Ruaraka off Thika Super Highway (subsequent fetch returned HTTP 500; retain as research, not a verified compound) | [Directory](https://kenya.worldplaces.me/view-place/34756648-gsu-headquarters-ruaraka.html), -1.24709, 36.86607; low-confidence area point. Generic non-operational exterior blocks only, no security or internal layout |
| Uhai Neema candidate | [Official contact](https://runeemahospital.org/contact/), opposite Safari Park | [OSM-derived way 667231411 representative point](https://mapcarta.com/W667231411), -1.22719, 36.88498; polygon not acquired |
| Utalii candidate | [Official directions](https://utalii.ac.ke/contact-us/), off Thika Road past Utalii Hotel, Utalii/NYS stage | [Combined College/Hotel directory area](http://wikimapia.org/13539428/Kenya-Utalii-College-Hotel), 1°15′33″S 36°51′16″E; cannot separate college buildings from hotel from this point |
| KCA candidate | [IAU WHED](https://whed.net/institutions/IAU-024047): main campus Thika Road, Ruaraka | [OSM-derived way 267388416 representative point](https://mapcarta.com/W267388416), -1.25297, 36.86038; campus polygon not acquired |

[Kenya Wildlife Service](https://kws.go.ke/park/nairobi-national-park/) describes
open plains/riverine habitats and a 117 km² park. This informs broad savanna
appearance, **not** exact tree positions, terrain or animal placement.

### River/flyover uncertainty

The AfDB-hosted [July 2007 Thika Highway ESIA](https://www.afdb.org/sites/default/files/documents/environmental-and-social-assessments/thika_highway_esia_study_full_report-.pdf)
identifies Nairobi River at Globe (approx km 0), Mathare near Muthaiga (2.8),
Gitathuru at Utalii (4.5), Ruaka near Kenya Breweries (7.6), and further crossings.
This is a historical project description, **not current geographic channel data**.
Do not label every crossing “Thika River,” conflate Thika Superhighway with the
Nairobi Expressway, or treat old chainages as bridge coordinates. A searched
River-Life-Atlas repository had no usable geometry/license; it was not imported.
The UNPLACED kit at local `(18000,1000)` east/north is a detached engineering
example. Its curves, river width and pier spacing are artistic, never a substitute
for source-backed Thika construction.

## Weather implementation / safety

`tools/natural_weather.js` is a shared presentation-only module. Production uses
fresh `Math.random`; tests inject an RNG. It never changes authoritative rain,
wetness, friction or regional-climate state.

- 700 low-mode / 2000 normal streak capacity; camera-local volume, varying drop
  lengths/fall speeds, smoothly approaching stochastic gust targets, wind drift.
- Rain presets 0 / .12 / .4 / .9 / 1. Gust variation modifies visible precipitation
  only. Existing vehicle tire spray is preserved.
- Lightning hazard is `1-exp(-dt*(rain-.6)*.12)` for rain >= .65, only when opted in.
  Random 4–10 s refractory interval prevents rapid flashing; it is not a repeating
  storm timeline. Bolts/branches are bounded to 128 segments, no full-screen white
  overlays. Reduced-motion preference always suppresses lightning.
- Thunder delay is strike distance / 343 m/s; at most four events queued. The
  driving AudioSys noise burst has distance attenuation/filtering. Existing audio
  startup gesture/mute controls remain authoritative. The construction study is
  explicitly silent and links to driving for thunder audio.
- Explicit motion pause plus hidden-tab/disabled/dry-state cancellation; no queued
  thunder burst on resume. Delta time capped at .1 s, no wall-clock catch-up.
- Study weather is separate from driving weather and starts dry/lightning off.
  Drive presets still call the existing environment endpoint, preserving grip.
- GPU buffers/materials are reused; page-hide disposal is idempotent. Park trees
  and kit detailing are instanced with shared materials, not per-frame allocations.

## Verification ledger — completed for this batch

- **259 Python tests pass**, including eight new network-free compiler fixtures
  and the expanded launcher restoration/offline-runway checks. Source byte
  checksums, complete boundaries, no discarded holes, original node IDs,
  duplicate/existing road exclusions, closed ground roads, bridge/tunnel rejection,
  runway identity/width bounds and unconfirmed candidate status are exercised.
- **All 36 JavaScript test files pass**. New renderer tests verify all 236 road
  meshes / 19 conflicts, every park corner and runway endpoint transform, 240
  bounded tree references (two instanced forked-trunk/crown meshes), true-size
  hump heights, unchanged source JSON/approved Sameer, isolated layers and complete
  idempotent resource disposal. Weather tests cover seeded test streams, differing
  random strike schedules, cooldown, delayed/bounded thunder, dry/disable/pause
  cancellation, reduced-motion suppression, finite buffers and no catch-up.
- **Chromium construction batches 10, 11 and 12 pass** against the real C++ server.
  Batch 12 checks every one of the 255 source-road selectors and all 13 new views,
  withheld conflict reasons/reset, seven isolated layers, night/mobile, four rain
  intensities/pause/reduced motion, optional-source fallback, unchanged `/world`
  and Sameer. No browser errors or remote asset requests.
- **Real driving weather browser smoke passes**: all four wet presets, low-mode
  capacity, paused presentation without changing authoritative rain, reduced-motion
  lightning suppression, dry cancellation. An explicitly injected TEST-only
  strike renders real WebGL line geometry and dispatches exactly one delayed real
  WebAudio thunder source through the existing gesture-started AudioSys. Production
  randomness is not seeded or overridden. This validates audio-node dispatch,
  not a human listening/recording quality assessment.
- **2/2 native CTests pass** after building `aura_tests`; the first attempt found
  that binary not yet built, rather than a failed physics assertion.
- **Offline preview preparation passes**, restoring all generated studies from
  existing verified inputs without downloading. The JKIA input is required
  explicitly; corrupt existing sources fail checks rather than being refetched
  or silently replaced. `git diff --check` passes.

Browser testing caught and fixed a new control being initialized before the
page's `$` helper. Screenshot review also caught distant park/runway depth
striping that geometry-only tests missed: layered negative polygon depth bias
now preserves the surfaces. The full-park camera fits the complete boundary,
large-area fog is distance-scaled, and **actual screenshot pixel tests** assert
that >94% of sampled park/runway interiors remain visible rather than striping
into the neutral ground. No source geometry was moved to solve a render issue.

Generated screenshots and JSON audits are intentionally ignored:
`data/generated/construction-batch12/` and `data/generated/natural-weather/`.
The park/runway and northern acacia detail were visually reviewed after the
render correction. No real source geometry or reference photographs were added
to test fixtures or Git.

### Reproduce

```sh
./tools/run_preview.sh --offline --prepare-only  # after one online restore
python3 -m unittest discover -s tests -p 'test_*.py'
for f in tests/*tests.js; do node "$f"; done
cmake --build build --target aura_tests aura_web_preview -j4
ctest --test-dir build --output-on-failure
# With the server running and optional Playwright/Chromium installed:
node tests/construction_batch12_browser_smoke.cjs
node tests/natural_weather_browser_smoke.cjs
```

Browser runners accept `AURA_ENV_URL`, `AURA_PLAYWRIGHT_MODULE` and
`AURA_CHROMIUM_EXECUTABLE`; the first defaults to the local test server. Actual
browser-facing application requests remain same-origin, never sandbox localhost.
This workspace used cached CMake on `PATH` / its Python module directory on
`PYTHONPATH`, Playwright, and Chromium with SwiftShader; optional downloaded test
tools stay in ignored cache/temp storage.

### Next construction gates

1. Confirm which Thika-side camp, hospital, college and university were intended.
2. Acquire licensed terminal/campus/building plans or complete OSM polygons before
   replacing approximate artistic area references with site reconstruction.
3. Acquire geographic river lines and current Thika flyover/ramp grade profiles;
   do not attach the detached kit to guessed coordinates.
4. Source actual hump positions and roundabout island boundaries before placing
   the dressing/physics examples onto real map roads.
5. Extend verified JKIA access/taxiways, park roads/terrain and iconic CBD buildings.
   This batch does **not** claim those remaining items complete.


## Continuation — Thika-side batch 13

The subsequent [Thika construction ledger](thika_side_construction.md) records a
new pinned ODbL waterway source, retained Mathare/Gitathuru/Ruiruaka/Karura lines,
culvert suppression and the first Kasarani Stadium source-outline model. These
replace part of the earlier “river geometry unacquired” gap, **not** the remaining
unknown river grades, flow/width measurements or flyover profiles. Batch-12 counts
and verification above remain the historical results for that batch.

## Batch43 fine-tuning follow-up

Ground-clipped streaks, short-lived bounded local impacts, shared material
moisture response, source-foliage dampness and improved generic-tree motion are
implemented in the existing preview/modules. Existing unplaced flyover-kit
geometry receives the shared concrete finish; no surveyed flyover plans or new
mapped ramps are claimed. Ground sampling is not roof/deck shelter occlusion.
Lightning stays nonscripted, opt-in and reduced-motion safe. Full boundaries and
observed checks: [environment43 ledger](environment_realism_43.md).
