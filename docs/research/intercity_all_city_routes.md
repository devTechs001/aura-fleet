# Intercity routes: all-city research expansion

Research review: 2026-12-04. Follows the [first gap-review pass](intercity_connection_first_pass.md).

## Scope and result

The user requested routes to every city, not just a choice between two initial
corridors. The expanded, checked-in catalogue is
[`data/worlds/kenya_intercity_routes.json`](../../data/worlds/kenya_intercity_routes.json).
It covers Nairobi, Nakuru, Mombasa, Malindi, Kisumu, Eldoret and **Kakamega** (which
already has a city-source pack but was missing from the old six-city catalogue).
City origins are approximate frames; corridor endpoints prefer pinned settlement
identities, which are recorded separately in the generated report.

The generated preview contains **21/21 unordered city pairs**, **15 corridor
studies**, **11 admitted research legs**, **4 withheld/failed studies**, and **201
finite-graph research combinations**. Both orientations are exposed for study,
**not** verified legal driving directions. All no-repeat-city chains in this
small curated graph are enumerated; chains may reuse physical road segments,
include long detours, or share most of their geometry. These are not 201
independently researched itineraries, optimal routes, or distinct physical roads.
“All possible” does not mean every local road or every path in Kenya.

**No roads are constructed, gaps bridged or navigation enabled.** Every catalogue
leg, chain and pair remains `drivable: false` and `navigationReady: false`.
The expanded studies now have a **regional 3D overlay and 2D map**, opened within
the existing city/map interfaces or directly at `/intercity`. Local city source
geometry and the simulation's driving topology are unchanged. The legacy
`/city-links` six-corridor source-edge audit keeps its geometry and has links to
both expanded modes. The earlier static evidence preview on port 8080 remains
available; the integrated native preview is running on port 8081.

## Added corridor families and extraction findings

Selected fragment lengths are **not trip distances**. A failed segment means this
simplified-source extraction could not produce that study segment, not that the
physical road does not exist. The approximate graph snap is not a physical join.

| Study | Review sequence | Parts / boundaries | Research-graph admission |
|---|---|---:|---|
| Nairobi–Mombasa | Athi River, Emali, Makindu, Mtito Andei, Voi, Mariakani | 48 / 47 | Yes, discontinuous |
| Nairobi–Nakuru upper | Limuru, Kinungi, Naivasha, Gilgil | 33 / 32 | Yes, discontinuous |
| Nairobi–Nakuru escarpment | Mai Mahiu, Naivasha, Gilgil | 31 / 30 | Yes, discontinuous |
| Nairobi–Kisumu south Rift | Mai Mahiu, Narok, Bomet, Sotik, Litein, Kericho, Ahero | 48 / 47 | Yes, discontinuous; exact Kaplong junction unresolved |
| Nakuru–Kisumu | Mau Summit, Kericho, Ahero | 21 / 20 | Yes, discontinuous |
| Nakuru–Eldoret | Mau Summit, Timboroa | 20 / 19 | Yes, discontinuous |
| Kisumu–Eldoret Nandi study | Chavakali, Kapsabet | 18 / 17 | Yes, discontinuous; map-selected alignment |
| Kisumu–Kakamega | Vihiga, Chavakali | 12 / 11 | Yes, discontinuous |
| Kakamega–Eldoret Nandi study | Chavakali, Kapsabet | 13 / 12 | Yes, discontinuous |
| Kakamega–Eldoret Webuye study | Webuye, Turbo | 7 / 6 | No: Webuye–Turbo and Turbo–Eldoret segments fail selection |
| Nakuru–Kakamega | Timboroa, Kapsabet, Chavakali | 22 / 21 | No: Timboroa–Kapsabet selection fails |
| Mombasa–Malindi coast | Mtwapa, Kilifi | 5 / 4 | Yes, discontinuous |
| Nairobi–Malindi Kaloleni study | inland trunk, Mariakani, Kaloleni, Kilifi | 46 / 45 | Yes, discontinuous; exact Mavueni junction unverified |
| Nairobi–Malindi Garissa study | Thika, Mwingi, Garissa, Bura, Hola, Garsen | 0 / 0 | No: required Bura settlement anchor absent |
| Nairobi–Malindi Tsavo study | Voi, Sala Gate | 0 / 0 | No: protected-area access and missing Sala Gate anchor |

Across all selected studies: **324 separate parts, 311 unjoined boundaries**.
Overlapping legs are counted separately; these totals are not unique physical
road defects. Each boundary's geodesic separation and every chain's city-join
separation are downloadable. Even exact city-coordinate contacts are not legal
turn, shared OSM-node, bridge-height or access proofs. No connector geometry is
published at city joins.

## Evidence and interpretation

The catalogue records evidence URLs, evidence type, review date and limits for
every study, with links rendered beside each corridor:

- [KeNHA A8 / A8 South disclosure](https://kenha.co.ke/document/3rd-disclosure-on-the-project-development-phase-for-nairobi-nakuru-mau-summit-a8-road-and-nairobi-maai-mahiu-a8-south-ppp-road-project/)
  and [2018 KeNHA RAP hosted by AfDB](https://www.afdb.org/sites/default/files/kenya_-_nairobi-nakuru-mau_summit_highway_-_p-ke-db0-030_-_rap.pdf)
  distinguish the upper and Mai Mahiu corridor families. A project notice does
  not prove proposed widening is built.
- [KeNHA A12 project](https://kenha.co.ke/ibd-busia-kisumu-kericho-a8-mau-summit-228-07-km-a12/)
  supplies Mau Summit–Kericho–Kisumu naming context.
- [KWS Kakamega Forest directions](https://kws.go.ke/park/kakamega-forest-national-reserve/)
  support regional Nakuru/Timboroa/Kapsabet and Eldoret/Kapsabet access context.
  Its quoted reserve distance is **not** copied as a city-to-city distance.
  Chavakali/Vihiga review sequences are source-map candidates, not a claim that
  KWS surveyed the exact city-centre itinerary.
- [ECG Kakamega–Webuye project](https://www.ecgsa.com/project/kakamega-webuye-road-a1/)
  and [Capital FM's 2016 KeNHA report](https://www.capitalfm.co.ke/news/2016/02/kenha-says-roads-rehabilitation-works-western-coast-ongoing/)
  support western corridor and Mariakani–Kaloleni–Mavueni context. They do not
  establish present-day surface, exact lanes, junctions or access.
- [KeNHA Mombasa–Mtwapa–Kilifi](https://kenha.co.ke/mombasa-mtwapa-kilifi/)
  documents the coast corridor family, not completion of all proposed works.
- [2023 Narok alternative reporting](https://www.kenyans.co.ke/news/88758-kenha-closes-busy-mai-mahiu-highway-after-developing-dangerous-cracks)
  is historical route context. No historical closure is labelled active now.
  Sotik/Litein are pinned map review anchors. The only source settlement named
  Kaplong is an unrelated village at `[35.66078, -0.48314]`; it is deliberately
  **not** used as the Bomet/Sotik-area junction.
- [Mombasa–Garissa overview](https://en.wikipedia.org/wiki/Mombasa%E2%80%93Garissa_Road)
  provides lower-confidence regional context, not current condition/access proof.
- [KWS Tsavo East](https://kws.go.ke/park/tsavo-east-national-park/) was available
  as a search excerpt; the full page fetch returned HTTP 500. That supports only
  limited Sala-access context, not a public Voi–Sala through-route. This option
  is withheld regardless of whether a future source supplies an anchor.

These sources supply **research context, never drawn road coordinates**. All
geometry comes solely from the verified, commit-pinned OSM-derived Angani major
roads dataset. Attribution and ODbL remain visible. Snapshot date is unknown.
No future-dated traffic/diversion reports are used as current evidence.

## Reproduction and safeguards

```sh
python3 tools/acquire_major_roads.py --fetch  # explicit acquisition, if needed
python3 tools/build_intercity_network.py
python3 -m http.server 8080 --bind 0.0.0.0 --directory data/generated/intercity_review
python3 -m unittest discover -s tests -p 'test_intercity*.py'
```

Generated files (ignored, not committed):

- `data/generated/intercity_corridor_geometry.json`: separately pinned schema-2
  extracted geometry, checked with the existing corridor loader.
- `data/generated/intercity_review/index.html`: all-pair expandable study lists,
  evidence links, failed/withheld alternatives and gap-preserving corridor SVGs.
- `data/generated/intercity_review/review.json`: original source way-ID sets,
  mapped settlement IDs/coordinates, part boundaries, city joins, evidence,
  catalogue digest and every finite-graph chain.

The expanded builder does not change `corridor_geometry.json`, city contexts,
or model packs. It verifies source hashes on load, rejects any extracted edge
absent from the original source, retains separate geometry parts, refuses to
silently skip required review-town anchors, and excludes failed/withheld legs
from chain enumeration. Source way IDs can have multiple owners for coincident
segments; their union is provenance, not unique node topology.

Synthetic regression tests cover parallel alternatives, cycles, complete
unordered pairs, reversed geometry endpoints, exact and unmatched city joins,
withheld/missing anchors, input immutability, source membership, catalogue
validation, escaping and non-drivable flags. An optional real-source integration
test verifies all 21 pairs and that SVGs contain exactly one polyline per part.

## Integration into 3D views and maps

`/intercity` uses the exact same generated `review.json`, not a new authored road
network. `intercity_view_core.js` projects longitude/latitude into a regional
kilometre frame around `[37.5, -1.8]`. This is an approximate display projection,
not a new source-city frame, surveyed distance system or earth-curvature model.
The regional frame is deliberately separate from each local city's source frame.

- **3D orbit:** Three.js `LineSegments` for original consecutive vertex pairs,
  orange point markers at unjoined boundaries, and city reference points. A
  flat **50 km reference grid** is a camera aid, not terrain or road surface.
- **2D map:** one independent SVG polyline per source part; no paths or lines
  across gaps or city joins. The SVG visibility attribute is explicitly toggled
  (SVG elements do not reflect the HTML `hidden` property).
- **Controls:** all 21 city pairs, per-pair combinations, all 15 individual studies
  including blocked ones, original-part zoom, fit selection, whole-network
  overview, context/gap/city-label toggles, orbit/plan, pan, wheel/pinch zoom and
  keyboard-accessible camera buttons. Selected blocked fragments use a separate
  reference colour and retain their failed/withheld evidence.
- **Evidence:** source links, fragment lengths, gaps, unmatched city joins and
  blocked status remain beside the view. Reversed study combinations do not
  become legal direction claims. City markers prefer pinned settlement anchors
  and otherwise label approximate origins; they are not road-join proofs.
- **Existing views:** a shared `intercity_panel.js` button opens an accessible
  dialog with the regional viewer. Closing/Escape returns focus to the launcher
  and unloads the iframe. Canonical city 3D, the 2D source template, `/cities`,
  regional/atlas and terminal/driving templates expose it. Source-city HTML served
  from older staged packs also receives the app-only script in the response;
  on-disk source files, model/index bytes and receipts are never rewritten.
- **Serving:** the native C++ host serves exact allowlisted `/intercity*` assets.
  `serve_city_models.py` exposes the same paths under the same origin for local
  source-pack previews. There are no browser-side localhost URLs or new external
  libraries/CDN requests; the existing repository Three.js asset is reused.
- **Fail closed:** missing/bad source pins prevent launch; missing report data
  shows an error rather than substitute roads. If WebGL cannot start, a visible
  warning switches to the working 2D source map. Neither rendering mode loads
  route geometry into simulation, lane meshes or navigation.

```sh
# No local Nairobi model pack required for this explicit regional-only start.
AURA_WEB_PORT=8081 python3 tools/run_preview.py --intercity --offline
# Omit --offline on first acquisition/toolchain restoration.
```

The normal source-city launcher also prepares the verified route report; its
existing canonical-Nairobi checks remain in force. `--terminal` retains its
map-independent behaviour and does not acquire regional inputs. Other missing
city packs remain acquisition requirements: the region viewer does not fabricate
local city geometry. Restaging a local city updates application code only.

## Validation in this checkout

- Full Python suite: **546 tests run, 14 skipped, no failures**.
- Focused Python intercity suites: **29 tests passed**, including pinned-source
  geometry, same-origin asset serving/MIME/no-store, offline acquisition gates,
  explicit launch mode and source-index immutability during asset restaging.
- Pure JavaScript geometry: **8 tests passed**, covering projection, independent
  parts, exact segment/endpoint counts, immutability and rejection of driving
  claims, invented endpoints and withheld legs in combinations.
- Native preview compiled successfully; C++ suite: **322 tests, 0 failures**,
  including active regional-start policy and preserved retired-city guards.
- Real headless Chromium/SwiftShader smoke: **WebGL 3D initialized**, all 21 pair
  controls exercised, blocked alternatives excluded, original-part zoom, exactly
  324 independent visible SVG polylines / 622 boundary endpoints, gap toggles,
  city dialog open/close/unload/focus, mobile layout and visible 2D fallback passed.
  Screenshots were inspected; they are ignored generated artifacts, not source.
  This does not validate rendering the absent full local-city model packs here.
- HTTP checks cover `/`, both view URLs, JS/CSS/JSON and research routes on port
  8081, with expected MIME types and zero added connectors. The explicit regional
  root opens the region viewer, not a missing local city.
- `git diff --check` passed.

Regression commands after source acquisition:

```sh
python3 -m unittest discover -s tests -p 'test_intercity*.py'
node tests/intercity_view_tests.js
BASE_URL=http://127.0.0.1:8081 node tests/intercity_view_browser_smoke.cjs
```

The browser test needs a separately installed Playwright/Chromium environment;
no browser binaries, screenshots or testing package dependencies are committed.

## Remaining work before actual coach connections

Acquire full road-node extracts for the corridors and approaches, resolve every
source gap and town ambiguity, and verify independent route alignment. Then
compile legal direction/turn/access/vehicle restrictions, exact joins and grade
separation, bridges/ferries, terrain and dated conditions. Source-supported
choices are not permission to invent junctions, bypasses or park through-access.
Only after those gates can route construction and runtime driving be considered.
