# Geographic sunlight for Kenya source worlds

Delivered 3 December 2026. The source-world browser preview can now use a
**location/date-aware approximate geometric sun**, rather than the same fixed
06:00–18:00 sun arc at every location. The existing simulation, vehicle physics,
clock, cockpit and weather paths are retained.

## What changed

- Core C++ computes solar direction from latitude, longitude, scenario calendar
  date, elapsed game days and a fixed civil-time UTC offset. It uses the NOAA
  fractional-year approximation; research, conventions and the independent
  reference are recorded in [the research note](research/geographic_sunlight.md).
- Geographic altitude drives the existing darkness, gameplay visibility and
  automatic-headlight / AI-night-speed paths. Color, exposure and twilight ramps
  are artistic tuning, **not photometric sky radiance or measured visibility**.
- Browser sun disc and directional light consume that core direction. Mapping
  is ENU → Three.js `(east, up, -north)`. The light's target follows the player,
  preserving its solar direction away from the world origin. Direct sunlight
  becomes zero below the geometric horizon.
- The clock/minimap area identifies the scenario date/offset, geographic sun
  and **stylized moon**. `/state` exposes direction, altitude, azimuth and local
  calendar date. Moon telemetry now explicitly identifies its legacy model.
- Nairobi acquisition opts into this model and recomputes its engineering audit
  fingerprint. Its original OSM date remains null. No roads/buildings/permissions
  or readiness claims are changed by the astronomy configuration.
- Worlds without `daylight` retain stylized behavior. Explicit `stylized` is
  also supported. Invalid geographic settings fail world loading before the
  preview server starts. Legacy replay determinism is preserved.

## Run

```sh
python3 tools/acquire_nairobi_draft.py --fetch
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j4
AURA_WORLD_FILE="$PWD/data/generated/nairobi_cbd_source_draft.json" ./build/aura_web_preview
```

Open `/` in the live preview. Existing morning/noon/afternoon/evening/night
presets set **civil clock hours**, not guaranteed astronomical sunrise/sunset.
Dynamic mode advances the clock and date. Source traffic/autopilot remain off
by default; this is still an unreviewed engineering draft. `/survey` retains
its source provenance, audit markers and review queue.

The tiny `tests/fixtures/geographic_sun.json` can be used offline instead. It is
a **synthetic test road**, not Nairobi source geography.

## World authoring contract

Add this top-level section to a compiled local world, then regenerate its audit:

```json
"daylight": {
  "model": "geographic",
  "latitudeDeg": -1.286389,
  "longitudeDeg": 36.817223,
  "utcOffsetHours": 3,
  "date": "2026-12-03",
  "dayLengthS": 600,
  "dateStatus": "authored-scenario-not-map-snapshot"
}
```

The date is deliberately **fixed authored scenario input**. It is not a lookup
of today's date, a live observation, the map snapshot date, or the data retrieval
date. Nairobi's mirror snapshot is still unknown even though the simulation has
a scenario date. Do not copy this date into `geo.source.date`.

- `date` is strict Gregorian `YYYY-MM-DD`, initial year 1900–2100. Valid leap days
  are accepted. Elapsed local midnight crossings advance that date; UTC can
  legitimately lie on the previous/next date or year.
- Latitude is −90..90 degrees, longitude −180..180 degrees (east positive).
  UTC offset is −14..14 hours, local minus UTC, and may be fractional.
- `dayLengthS` is real seconds per game day, optional (600 default), finite and
  in `(0, 1e9]`. The existing hour override changes time of day, not elapsed
  scenario days. Reloading/switching vehicle retains the bridge clock while
  reloading the world's model/configuration; create a fresh bridge/server for
  a fresh scenario clock/date.
- Missing required geographic values, nonnumeric coordinates/offset, impossible
  dates, unknown models and invalid cycle lengths fail loading. Configuration
  assignment is atomic; no partially applied settings on error.
- `{"model":"stylized"}` opts out; no section also opts out. Arbitrary worlds
  are not silently assigned a timezone or date based on a city name.

```sh
python3 tools/audit_world.py data/generated/nairobi_cbd_source_draft.json \
  --report data/generated/nairobi_cbd_audit.json --fail-on-errors
python3 tools/audit_world.py data/generated/nairobi_cbd_source_draft.json \
  --check-report data/generated/nairobi_cbd_audit.json
```

The pinned Nairobi draft still produces **0 detected structural errors / 89
review / 180 informational findings** under the existing plan-view checks.
Adding lighting settings changes the input fingerprint, not those findings:
`76954318eb630ba0ced08ff3e7741c44a6e063989c5bb4c09ffeed463fe2c479`.
The earlier fingerprint in the audit delivery notes refers to the pre-sunlight
configuration and must not be reused for this new world.

## Numerical observations, not field measurements

For the declared Nairobi origin on the fixed 2026-12-03 scenario day, UTC+3:

| Civil hour | Geometric altitude | Azimuth (clockwise from north) |
|---|---:|---:|
| 06:00 | −4.76° | 112.14° |
| 08:00 | 22.99° | 113.37° |
| 12:00 | 68.58° | 165.45° |
| 18:00 | 5.77° | 248.00° |
| 19:00 | −8.12° | 247.54° |

These are **model outputs**, not published Nairobi station observations or
survey validation. Unlike the old sine, the noon sun need not be at its daily
peak at exactly 12:00. Geographic darkness ramps from 0 at +3° altitude to 1
at −6°; ambient sky colors blend over −12°..+6°. Those thresholds are authored
exposure choices. Effective headlights update on the next simulation frame,
using the existing cockpit behavior, not in the HTTP handler itself.

Independent cross-check: at the pinned pvlib/NREL SPA Golden, Colorado example,
our geometric altitude is 40.097871° vs reference 39.872046°, and azimuth
194.477187° vs 194.340241°. The tests allow 0.5° at that one example. This is
not a worldwide accuracy bound and is not SPA precision.

## Limits and unfinished work

- No atmospheric refraction, horizon dip, terrain/building occlusion of the
  sky, survey-grade ephemeris, real irradiance, eclipse, DST rules or automatic
  timezone lookup. Use a reviewed fixed offset for each scenario.
- One cell-origin solar location is used throughout the cell. This does not
  implement moving geodetic lighting over an entire streamed country.
- The supported local calculation calendar is 1900–2100. If a very long run
  leaves that range, solar telemetry becomes `valid:false` and the HUD reports
  it unavailable; the artistic fallback must not be treated as astronomy.
- The moon's clock arc and 30-game-day phase remain **stylized**, not an
  astronomical lunar position/phase. Its presentation is intentionally not
  negated from the new geographic sun vector. Stars/clouds remain artistic.
- This is not a shadow-map or complete atmospheric-scattering renderer upgrade.
  Correct shared sun direction is necessary but does not add accurate occlusion
  shadows, contact shadows or exposure-calibrated lighting by itself.
- Core darkness reaches Godot through the shared bridge, but the Godot demo has
  not been upgraded to render the geographic sun vector. Use the browser for
  this presentation slice. Source polygons there still have their documented
  2.5D/discrete-contact limits.
- Existing streetlight/headlight thresholds have not gained hysteresis. Weather
  seasonal calendars remain separately authored regional presets; enabling
  geographic sunlight does not silently enable or realign regional weather.
- A state hash now includes geographic astronomy configuration, clock and sun
  direction (even without a player). This is not a complete save/replay format;
  preserve world configuration and exposure/clock state for session restoration.

## Validation

- **250 C++ tests / 39 tooling tests passed; 2/2 CTest targets passed.**
- Reference example, Kenya/Mombasa seasonal directions, unit vectors, polar
  finiteness, timezone-equivalent instants, leap/year/midnight boundaries,
  malformed configuration, legacy reload, darkness/headlights, weather controls,
  repeatability and geographic state-hash sensitivity are covered.
- Actual vendored Three.js CPU tests verify cardinal axes, unit mapping and
  player-relative directional-light targets; inline browser scripts parse.
- Reacquired the same hash-pinned Nairobi mirror; confirmed source date remains
  null, scenario date is explicit, audit counts unchanged and new fingerprint
  roundtrips. HTTP checked all listed sample hours and the sunlight JS route;
  malformed-date startup failed without opening a server.
- Legacy CLI determinism remains bit-identical: `b40816dfca919c63` twice.
- No GPU screenshot/rendered visual QA or independent geographic review is
  claimed. Reviewed complete Nairobi/Mombasa sources, DEM/decks, authored traffic
  controls, authentic assets/audio and full 3D collision remain future gates.
