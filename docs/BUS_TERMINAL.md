# Nairobi Coach Terminal — construction manual

_The guide ("manual") for how the spawn-side bus terminal is built, in the
project's construction terms. Follow it when extending or rebuilding. Built
2026-12-04; feature branch merged via the terminal PR._

## 0. What it is

The player spawns on a Nairobi lane and **starts at a polished coach
terminal** — modelled on the NMS **Green Park Terminal** with the
long-distance context of **Machakos Country Bus**, grounded in cited sources
([research](research/nairobi_bus_terminal_research.md)). The three
manufactured coaches (Mercedes-Benz Tourismo 13.115 m, Scania Touring HD
13.7 m, MAN Lion's Coach L 13.901 m) stand nose-in at the bays.

## 1. Boot procedure (why the preview sometimes shows nothing)

The Arena preview serves whatever `aura_web_preview` has open **while the
process runs**. Session restores kill background processes and drop
`build/` — so after a restore the window shows nothing and "takes time to
respond" until rebuilt. One command repairs everything:

```sh
tools/run_preview.sh          # self-healing boot
```

The launcher now verifies/regenerates the Nairobi draft first (fetching pinned
inputs only when absent), restores missing CMake/Ninja into ignored local cache,
then always runs an incremental CMake dependency check before starting the
server on `${AURA_WEB_PORT:-8080}`. It does not swallow setup errors.
`--offline` prohibits downloads; `--prepare-only` verifies/builds without serving.
See [the street-construction repair record](research/nairobi_street_construction.md)
for the `stateNow` and `lampB` runtime fixes and launcher regression tests.

Manual equivalent:

```sh
export PATH="$HOME/.local/bin:$PATH"
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build -j 4
python3 tools/acquire_nairobi_draft.py --fetch
AURA_WEB_PORT=8080 ./build/aura_web_preview
```

The server retains a boot fallback but reads `tools/web_preview3d.html` on
each page request; reload after client-only edits. Restart after C++ or loaded
world/metadata changes. Static routes already send
`Cache-Control: no-store, no-cache, must-revalidate`, so a browser reload
never serves a stale client.

## 2. Site survey (how the terminal is placed)

1. Read the scenario spawn: `w.scenario.spawn = { lane, s }`.
2. Sample the lane at `s` and `s+4` with `AuraWorldGeometry.lanePoint`
   (`a0`, `a1`) — giving the lane **tangent** `t = (a1-a0)/|a1-a0|` and
   **normal** `n = perp(t)`, plus the road elevation `a0[3]`.
3. The terminal occupies the strip **+7..+23 m lateral** of the lane edge,
   spanning **+0..+62 m along-lane** — never crossing the carriageway, so
   spawn traffic is unobstructed.
4. Everything derives from `(a0, t, n, yaw, elev)` — no absolute world
   coordinates anywhere. The helper `P(s, o)` maps (along, lateral) → world.

## 3. Component schedule (the "bill of materials")

| # | Component | Geometry | Count | Notes |
|---|---|---|---|---|
| 1 | Cabro apron | 62 × 0.08 × 30 box, light grey | 1 | polished paving |
| 1b | Coach lane | 60 × 6.2 dark asphalt strip | 1 | internal circulation |
| 2 | Coach bays | 14.2 × 4.6 pads + white lines + stop bars | 3 | `bays[]` returned for coaches |
| 3 | Passenger sheds | roof 9 × 3.2, 8 posts, 2 benches | 4 | grey-and-blue per Green Park |
| 4 | Terminal hall | 18 × 4.4 × 7.2, glass front, green fascia, departures screen, sign sprite | 1 | ticketing + business centre |
| 5 | Garden beds | 4.6 × 1.5 planter + hedge | 10 | "Green Park" |
| 6 | Solar masts | pole 7.2 m + panel + lamp | 4 | solar lighting |
| 7 | Entry control | boom barrier (8.4 m arm) + 6 bollards | 1+6 | one entrance |
| 8 | Boda/taxi rank | 2 umbrellas + pads | 2 | off the exit side |
| 9 | The fleet | brand-pack display coaches, nose-in | 3 | rotation `yaw+π` against the stop bar |
| 10 | Service garage | `buildHeavyServiceGarage` | 1 | kept behind the terminal |

Prop budget: the terminal adds ≈ 110 meshes — inside the scene's decorative
budget; each piece is a plain primitive (box/cylinder/cone), no textures
except the two canvas sprites (hall sign).

## 4. Construction rules ("constructor's terms")

- **One builder, one return contract**: `buildNairobiCoachTerminal(a0, tx2,
  ty2, nx2, ny2, depYaw, elev0) → { group, bays }`. No hidden globals.
- **Deterministic**: positions come only from the lane geometry; no random
  placement, no time-dependent layout.
- **Off-lane placement**: the carriageway strip (±3.4 m of the lane
  centreline) stays clear.
- **Headless-safe**: the only DOM use is the sign sprite, guarded by
  `typeof document !== 'undefined'`; the whole call site is wrapped in
  try/catch so a decorative feature can never break the boot.
- **Brand coaches via the shared catalogue**: the bays hold
  `AuraVehicleParts.buildBrandDisplayCoach` outputs — the same builders the
  `/drive` bodies and the engineer-yard showcase use. Guarded for absence of
  the catalogue.
- **userData conventions**: `T.userData = { type: 'busTerminal',
  geolocated: false, drivableConnection: false }` — consistent with the yard
  showrooms (this is decorative, not a surveyed feature).
- **Restart after C++/world edits**; reload after client-only edits (HTML is read per request).

## 5. Verification checklist

- [ ] `node --check` both client script blocks (CI does this via the node
      suites' load path; locally: extract `<script>` blocks → `node --check`).
- [ ] All node suites PASS (14/14) — they cover the parts catalogue, yard,
      world geometry and boot guards.
- [ ] C++ 273/273 + ctest 2/2 (the terminal is presentation-only; the sim is
      untouched).
- [ ] Server smoke after boot: `/` 200, `/world` 200, `/state` 200,
      `/vehicle-parts.js` 200; the client contains
      `NAIROBI COACH TERMINAL` and `buildNairobiCoachTerminal`.
- [ ] Reload the preview window after the boot — no stale client is possible
      (no-store headers), so if the window is still empty the process is not
      running: rerun `tools/run_preview.sh`.

## 6. Extending the terminal

- More bays: extend the `b` loop (step +15.5 along-lane), keep the apron
  length in step with the last bay.
- Long-distance sacco row: clone the shed group with company-name sprites
  (Machakos-style ticketing sheds) — keep the sprite canvases guarded.
- Timetable data: wire the departures screen to `/state` (it is already a
  canvas-able material) — but keep it decorative until a route schedule
  source exists (honest-data rule).
