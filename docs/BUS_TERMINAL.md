# Nairobi CBD · Central Bus Station driving scene

## Start and controls

Open **`/drive`** (alias `/bus-station`). When the pinned Nairobi source catalog is
compiled (`tools/build_nairobi_cbd_drive.py`, automatically invoked by
`tools/run_preview.py` when the catalog is present), the current manufactured
Mercedes-Benz Tourismo spawns inside **Nairobi Central Bus Station** (`way/125299163`,
Temple Road / Hakati Road) at **Bay B01** (`x = 1287.44, y = -11.70`, left-hand
lane `2928` on `way/693744690`), with neutral selected, doors closed, engine
running, and parking brake applied. (When no city catalog is available offline,
`/drive` falls back cleanly to the compact standalone fixture in
`data/scenes/cbd_terminal.json`.)

- **`Depart`**: closes doors, releases the parking brake, selects **`D`**, and
  applies a pull-away pulse to roll smoothly out of Bay B01 toward the Temple Road
  and Hakati Road exits (`way/693744691`).
- **`▲ Accel`** / **WASD** / **Arrows**: acceleration, service brake, and steering
  (pressing `▲ Accel` / `W` / `↑` from `N · PARK` with doors closed automatically
  releases Park and engages **`D`**).
- **`D` / `N` / `R` / `Park`** (`[P]` / `[R]`): direct gear and parking-brake
  controls.
- **`Auto CBD`**: multi-segment left-hand CBD cruise router across connected
  Nairobi CBD streets; any manual pedal/steering input hands control back immediately.
- **`Reset`**: returns the coach to Bay B01 in `N · PARK`.
- **`Info` (`[M]`) & `HUD` (`[H]`)**: compact non-blocking top status/camera pills
  and single-row bottom dock (`< 6%` viewport area), with a collapsible Info drawer
  and minimal-HUD toggle.
- **`C` / `Shift+C`**, **`1`–`9` / `0`**, **`View ▸`**, and **`#cameraSelect`**:
  switch across all **14 camera views**:
  - **Interior & mirror**: Driver windscreen (`driver`), Driver instrument
    cluster (`dash`), Passenger cabin saloon aisle (`cabin`), Right mirror
    kerb & bay line (`mirror`).
  - **Coach-tracking exterior**: Chase (`chase`), Front look-back (`front`),
    Rear low follow (`rear`), Left driver flank (`left`), Right door & kerb
    (`right`), Overhead street & bay (`overhead`), and 360° Orbit (`orbit`,
    canvas drag + scroll wheel + accessible rotate/zoom/center buttons).
  - **Fixed station angles**: Station · CBD aerial (`station`), Bay B01
    boarding kerb (`platform`), and Ticket hall · station apron (`hall`).
- After ~1.05 s without input/heartbeat requests, the server watchdog cuts
  throttle/steering and applies service braking.

## Integrated Nairobi CBD network & station construction

`tools/build_nairobi_cbd_drive.py` compiles `data/generated/nairobi_cbd_drive_world.json`
and `data/generated/nairobi_cbd_drive_scene.json` from the pinned Nairobi OSM
catalog (`data/sources/nairobi_upload.json`):

- **Finished CBD road network**: 5,978 left-hand physics lanes and 2,014 visual
  street segments (`236` named streets), 2,178 shared-node multi-way junction
  aprons with zero gaps, 1,607 trimmed urban kerb runs, 978 dashed centerlines,
  26 zebra crossings, 4 roundabout islands, and 27 3D bridge/flyover decks with
  cosine ramps, parapets, and piers.
- **5,267 pinned Nairobi CBD buildings** (spatial-chunked for frustum culling) with
  collision footprints and landmark studies (KICC, Times Tower, Afya Centre,
  Jamia Mosque, Holy Family Basilica).
- **Authored 12-bay Central Bus Station** seated inside OSM parcel `way/125299163`
  with seamless asphalt forecourt/gate throats onto Temple Road and Hakati Road,
  Ticket & Waiting Hall, cantilevered central shelter canopy, parcel office,
  dispatch gate kiosk, 11 parked display coaches, and 64 passengers/marshals plus
  2 luggage trolleys on protected platforms.

## Provenance and realism boundary

Road centerlines, parcel `way/125299163`, circulation loop `way/693744690`,
station exits `way/693744691`, and surrounding CBD building footprints come from
the pinned OpenStreetMap Nairobi upload (`[-1.286389, 36.817223]` origin). The
12-bay internal terminal architecture, canopies, bay markings, untagged building
heights, and scripted passenger/trolley animations are **authored visual/gameplay
elements (`Not a surveyed replica`)**. Retired legacy city endpoints (`/world`,
`/nairobi`, `/south-corridor`) remain blocked, and canonical `/nairobi-map/`
source tiles and receipts remain unchanged.

## Implementation and validation

- `tools/build_nairobi_cbd_drive.py`: compiles the integrated Nairobi CBD +
  Central Bus Station physics world and compact 3D scene bundle.
- `tools/cbd_terminal.html` & `tools/cbd_terminal.js`: compact non-blocking HUD,
  spatial-chunked CBD + 12-bay station renderer, 14-camera rig, and single-flight
  control/telemetry loop.
- `tools/web_preview.cpp`: chunked/query-fallback HTTP request parser, `depart`
  pull-away action, `autoDrive`, multi-lane CBD `Autopilot` router, and safety
  watchdog.
- `tests/source_building_tests.cpp`, `tests/cbd_terminal_camera_tests.cjs`,
  `tests/cbd_terminal_browser_smoke.cjs`, and `tests/nairobi_full_map_browser_smoke.cjs`:
  **321 C++ tests passing**, **12 Python launcher tests passing**, **14 camera unit
  checks passing**, and full Playwright browser smoke suites passing with zero
  console or WebGL errors.
