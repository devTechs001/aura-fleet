# Nairobi source-geometry draft

Continuation delivered **3 December 2026**. This advances the Kenya work from
fictional oval cities to a reproducible, OSM-attributed **historical mirror
draft**. It is not a current, surveyed or navigation-ready city.

## What is now running

The preview uses source-shaped roads and simple building prisms rather than the
legacy `kenya_cities` blockout:

| Compiled content | Count |
|---|---:|
| Source nodes in the mirror | 14,564 |
| Source ways in the mirror, all types | 2,224 |
| Retained public-motor road ways | 581 |
| Directed road path segments | 1,720 |
| Accepted simple building footprints | 1,203 |
| Heights read from source `height` tags (unverified) | 16 |
| Heights inferred as 3.2 m × source `building:levels` | 84 |
| Unknown heights using explicit 9.6 m fallback | 1,103 |

The table records the original mirror alone. The initial December 4 supplement
added three building-only footprints (Afya Centre, National Archives, Times
Tower). The later [eastern CBD expansion](research/nairobi_eastern_cbd.md) adds
18 more building rings and 193 complete road/path ways, bringing the current
runtime to 1,224 source buildings and 2,128 directed road path segments.
The subsequent [architecture material pass](research/nairobi_architecture_materials.md)
explicitly admits the already-acquired grounded Hilton tower part, making
**1,225 runtime source buildings and 20 architecture views**, without changing roads.
The [manifest](../data/sources/nairobi_landmarks.json) pins all three caches.
All dates, licences and shared-node coordinate updates remain explicit; missing
low-rise blocks are not fabricated.

Counts describe the pinned input and compiler policy, **not an independently
verified census of Nairobi roads or buildings**. Data source:
[the pinned mirror file](https://github.com/drwjkirkpatrick-web/ascii-city/blob/6f27db9bafe1ad6e4c229e72b3bd40da6634c0a0/ascii_city/data/nairobi_osm.json).
The upstream repository describes the data as OpenStreetMap-derived. We have
not independently compared it to current OSM or a survey.

### Honest provenance

- Exact mirror commit and file SHA-256 are pinned in
  [`data/sources/nairobi_mirror.json`](../data/sources/nairobi_mirror.json).
- Retrieved on 2026-12-03; the data file's recorded Git commit date is
  2026-08-22. **Neither is the original OSM snapshot date**, which remains null.
- The mirror retains nodes, way node references, coordinates and tags, but
  **does not include restriction or multipolygon relations**.
- OSM data is attributed to **© OpenStreetMap contributors** and treated under
  [ODbL](https://www.openstreetmap.org/copyright). The mirror code's MIT license
  is not treated as a replacement license for the map database.
- Raw data, converted XML and compiled world stay under ignored `data/raw/`
  and `data/generated/`. The small manifest, compiler, adapter and synthetic
  fixtures are versioned. No external Python/JavaScript project code is run.

## Reproduce and open

```sh
# Python standard library only. Fetch the pinned CBD mirror, two building caches
# and eastern-road cache; verify each SHA-256 before compiling the mixed-date draft.
python3 tools/acquire_nairobi_draft.py --fetch

# Subsequent offline rebuild using the retained, hash-checked raw file.
python3 tools/acquire_nairobi_draft.py

cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j4
AURA_WORLD_FILE="$PWD/data/generated/nairobi_cbd_source_draft.json" \
  ./build/aura_web_preview
```

Open the live preview:

- `/`: 3D source-building prisms, existing player vehicle and driving controls.
- `/survey`: source map, provenance, uncertainties and layer controls. Click a
  road to inspect tags and outgoing links; click a building away from a road
  to inspect its height provenance and runtime geometry status.
- `/2d`: simple driving view, including the source footprint polygons.

Source-file drafts default to **zero AI traffic and autopilot off**. Legal
turns, gates, access, priorities, stop lines and signal timings have not been
reviewed. `AURA_TRAFFIC_COUNT=0..32` permits explicit controlled engineering
experiments; it does not make the data traffic-safe. Use the existing `G`
control to opt into the prototype's local lane follower, not an intercity
route planner. Invalid startup worlds now fail before opening a server.

The geographic query box recorded by the mirror is approximately
`[36.81, -1.29, 36.825, -1.28]` (west, south, east, north). Complete source ways
extend beyond it. A separately dated, explicitly allowlisted eastern CBD
[supplement](research/nairobi_eastern_cbd.md) now supplies roads and building
context around Afya and the OTC area. This is still incomplete CBD coverage,
not a city-wide Nairobi model. Shared node-coordinate refreshes are audited;
the base source does not acquire the supplements’ dates.

## Implemented construction

### Source-shaped buildings, not rectangle substitutions

The compiler emits `environment.sourceBuildings` for accepted simple closed
building rings. It preserves vertices in local metric coordinates and records
source ID, name, height and height provenance. The browser extrudes that ring,
and C++ uses the **same ring** for discrete circle-versus-polygon ground contact.

- Concave cut-outs remain free: an L-shaped building does not become its
  solid bounding box. AABB bounds are only a quick rejection test.
- Contact handles either winding, an outside circle touching an edge/corner,
  a vehicle centre inside the solid, and a centre on the boundary. The bridge
  responds along the polygon contact normal rather than ejecting the vehicle
  to an unrelated rectangle boundary.
- Invalid/self-intersecting/degenerate rings are not converted into boxes.
  Open rings, elevated structures and available multipolygon relation members
  are excluded from runtime solids while remaining inspectable source data.
- A valid `height` tag is used but remains unverified. `building:levels` uses
  a labeled 3.2 m/floor approximation. Missing/unsupported heights use a
  labeled 9.6 m default, not a fabricated landmark height.
- Generic extruded walls/roof caps deliberately do not invent authentic
  facades, entry doors, HVAC equipment or rooftop spires.
- The source draft disables the training world's invented distant ridges,
  woodland-floor patch and roadside grass dressing. A neutral flat base is
  explicitly a datum backdrop, not surveyed urban terrain or land cover.

Small nonzero source road links at gate/control nodes are retained down to the
1 mm output resolution and reported when under 25 cm. Missing-node gaps and
collapsed segments still fail; the pipeline does not repair them with guessed
straight roads.

### Limits that still matter

These buildings are **2.5D ground-level solids**, not full 3D Jolt meshes,
interiors, swept vehicle contacts, destructible structures, legal parcels or
collision-accurate overhangs. There is no vertical vehicle/building separation;
fast planar motion can still tunnel. The Godot demo's existing building renderer
has not been updated for source polygons: use the browser source view for this
slice, not the legacy Godot rectangular presentation.

The mirror lacks polygon relations, so missing courtyards/holes cannot be
recovered from it; a seemingly valid simple way can still be incomplete. No
road-deck elevations, bridge clearances, surveyed longitudinal profiles,
sidewalks, actual facades, reviewed traffic programs or authentic Kenyan sounds
have been added. Preserved waterways/POIs are still inspector metadata rather
than calibrated water mechanics or functional sites.

The authoritative reviewed Nairobi extract and **Mombasa acquisition remain
pending**. This mirror is a useful construction test input, not a substitute for
those release gates.

## Tests

```sh
ctest --test-dir build --output-on-failure
python3 -m unittest discover -s tests -p 'test_*.py' -v
node tests/source_mesh_tests.js
```

Coverage includes compiler height provenance, skipped relation/open/elevated
geometry, mirror checksum enforcement and offline conversion, unknown-date
preservation, invalid polygon rejection, concave contact and winding,
load/exposure through the bridge, and triangulation/world-axis bounds using the
**actual vendored Three.js**. CPU mesh tests verify a 64 m² L-shaped cap is not
filled as a 100 m² box. HTTP tests compare all 1,203 exported rings/heights with
the compiled input and verify that source drafts default to no AI/autopilot.
DOM smoke tests exercised real-draft loading/building inspection with a stubbed
canvas. None of these is a GPU render test or an independent geographic audit.

## Engineering-audit continuation

The acquisition now attaches a source-bound plan-view audit. In `/survey`, use
**Engineering audit** to filter findings, then select one to center it on the map.
The pinned draft produced 0 structural errors, **89 review / 180 informational
findings**; notably 23 road/building plan overlaps and 15 barrier nodes. These
are unverified review candidates, not automatically corrected map errors.
See [the audit report and limitations](WORLD_ENGINEERING_AUDIT.md). No traffic,
geometry, permissions or navigation-readiness claims were upgraded by this audit.

## Geographic-sunlight continuation

Acquisition now includes location/date-aware approximate geometric sunlight for
the browser. The fixed **2026-12-03 scenario date is not the unknown map date**;
UTC+3 and the declared Nairobi cell origin drive the sun. Core darkness follows
solar altitude; moon/sky exposure remain artistic. Source roads, barriers and
traffic review requirements are unchanged. See [usage, research and validation](GEOGRAPHIC_SUNLIGHT.md).


## Outer-county inspection expansion

The existing preview now has a [metro 360° atlas](METRO_360_ATLAS.md) at `/atlas`.
A separately pinned, local-evaluation road-inventory mirror extends displayed
alignment coverage through Nairobi, Kiambu and a limited Machakos subset. The
current CBD source prisms can be coordinate-overlaid. Inventory rights/snapshot
remain unresolved; no new drivable junctions, access permissions, road elevations
or outer-city buildings are inferred. This is distinct from this OSM draft's
authoritative runtime lanes/contact; do not add the two datasets' counts as
unique roads or use inventory crossings as new legal connections.

## Web-game starting scene

The acquired draft is now the default web-game world. See
[the Nairobi-first gameplay guide](NAIROBI_GAME_START.md) for the Kenyatta Avenue
authored start, candidate routes, artistic road texture fallback, shared contact
fixes, reproduction and limitations. None of this makes the mirror navigation-ready
or identifies a manufacturing parcel.
