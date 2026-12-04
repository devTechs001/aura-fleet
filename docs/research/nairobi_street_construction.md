# Nairobi street construction — source-context pass (4 December 2026)

## Preview error: reproduction and repair

The session began at `89e6c80` without a running preview, `build/` or ignored
Nairobi source inputs. Fetched full Git ancestry and fast-forwarded the **current
Arena branch** to `origin/main` (`f45dff5`); no branch switch or unrelated-history
merge. Restored the pinned inputs and rebuilt the C++ preview.

Actual Chromium reproduction then exposed two independent runtime regressions in
the pulled frontend:

1. `flushInputImmediate` used `stateNow.class`, but `stateNow` only exists as a
   parameter of `update`. The input loop runs before state/vehicle creation too.
   Use `state?.class` and guard assignment to initially-null `vehParts`.
2. `buildVehicle` passed undefined `lampB` to the new vehicle-parts catalogue.
   The local material is `lampMatB`; pass that exact instance so the lamp-control
   system and part meshes share it.

`tests/preview_input_tests.js` executes the actual inline functions/material
wiring, including before state or rig creation and after catalogue replacement.
Browser tests collect console errors, not only page errors: the render loop
catches these exceptions internally, so page-error-only checks miss the failure.

### Restore-safe startup

```sh
tools/run_preview.sh                 # pinned data restore, incremental build, serve
tools/run_preview.sh --offline       # prohibit downloads, fail if inputs/tools missing
tools/run_preview.sh --prepare-only  # verify/regenerate + build, do not start a server
```

`tools/run_preview.py` replaces the previous HTML-mtime-only build decision.
Always verify/recompile retained source inputs and let CMake check C++/header/
CMake dependencies. Fetch pinned inputs only when required files are absent;
corrupt retained inputs fail verification rather than being silently replaced.
When CMake is missing, install CMake/Ninja into ignored `.cache/preview-tools`,
not the global Python environment. Do not suppress acquisition/compiler errors
or attempt a server boot after a failed prerequisite. Respect explicit
`AURA_WORLD`/`AURA_WORLD_FILE` selections without unnecessarily fetching Nairobi.
The native server retains its `0.0.0.0` binding, same-origin API and configurable
`AURA_WEB_PORT` (default 8080). A stopped sandbox still needs a process restart;
no repository file can keep a server running through a sandbox teardown.

## Research register and construction consequences

The following pages were fetched and read on 4 December 2026. They inform visual
vocabulary and uncertainty, **not new geographic coordinates, widths, current
lane counts, signal timing or permissions**. No third-party imagery was copied.

| Source | Useful evidence | Applied / withheld |
|---|---|---|
| [Nairobi City County, walkway programme, 15 May 2026](https://nairobi.go.ke/making-nairobi-work-governor-sakaja-delivers-safer-cleaner-and-more-accessible-walkways-for-city-residents) | Reports cabro, Victorian-style LED lighting, benches/linger areas, ramps and drainage around Moi Avenue, Tom Mboya, Kencom and Ambassador | Supports pedestrian-first streetscape research. Retain acquired footways and original paving shaders. The article does not locate individual lamps, benches, ramps or drains, so no such inventory is invented. |
| [KURA, ITS Phase I press release, 27 Nov 2024](https://kura.go.ke/wp-content/uploads/2024/11/press-release-on-NAIROBI-ITS.pdf) | 25 junctions, proposed March 2025–February 2027 programme; includes Moi/Kenyatta and Koinange/Kenyatta | Road layouts may be undergoing change. Historical source roundabouts are explicitly labelled historical, not replaced with guessed current signals. No signal phases or new legal turns. |
| [NMK, Nairobi Gallery operator page](https://museums.or.ke/nairobi-gallery/) | Gallery beside Nyayo House at Kenyatta/Uhuru; Victorian natural-stone columns, niches, friezes/pediments, smooth plaster, octagonal dome hall | Source-bound warm plaster/masonry and a shallow cornice. No dome or entrance invented without an identified subfootprint/elevation. |
| [NMK heritage-tour guide](https://museums.or.ke/wp-content/uploads/2023/12/Heritage-Tour.pdf) | Identifies Gallery, Kipande House and their Kenyatta Avenue context | Confirms identities, not architectural dimensions. Existing source IDs bind each new model and tag. |
| [The Standard, 12 June 2024](https://www.standardmedia.co.ke/business/amp/did-you-know/article/2001497037/why-some-buildings-on-kenyatta-avenue-have-a-distinctive-design) | Kenyatta Avenue stone/brick/concrete frontages; blue-stone Kipande and library references | Original stone courses, window-reveal/arch graphics and cornice. Clock-tower placement remains withheld. |
| [McCrow's Nairobi archive](http://www.mccrow.org.uk/EastAfrica/Kenya/Kenya.htm) | Captioned Town Hall/Mitchell Cotts, Delamere/Kenyatta, Government Road/Moi, New Stanley and Hardinge bus-stance references, with named photographers/postcard credits | Historical interpretation only. Captions mix street aliases/dates, so do not treat them as a current alignment survey. No copied photos/textures. |

Low-authority travel/aggregation search results disagreed on boulevard lane
counts and geography. They were **not** used to change runtime roads. Primary
KURA programme documentation takes precedence over secondary completion-date
claims. A programme announcement is not evidence of an as-built intersection.

## Implemented source-bound construction

### Road sides

- `tools/nairobi_streetscape.py` reads only the already pinned CBD mirror.
  **268 mapped tree positions** survive the road-clearance filter (two omitted,
  not moved). Trunks and crowns are original simplified artwork; default height
  4.8 m and crown proportions are explicitly artistic, not a species survey.
- **93 accepted source wall/fence/hedge segments** add roadside/plot-edge context.
  Missing nodes reject the entire source polyline. Known gate/entrance endpoints
  omit adjoining segments, keeping gaps. Private/elevated/bridge/tunnel features
  are excluded. Road-overlapping segments are omitted, not shifted or bridged.
- Default wall/fence height 1.3 m, hedge 0.8 m; tagged heights remain unverified,
  display is capped at 3 m. These are visual props, **not new collision barriers**
  or claims about access rights. Tree and boundary source identities are retained.
- Shared instance batches (at most five draws) keep the added context bounded.
  Caps: 400 trees, 600 boundary segments; no per-tree lights or random filler.

### Existing roads, junctions and roundabouts

- Road ribbons receive a normalised edge attribute for subtle dusty-edge colour/
  roughness variation **inside the existing pavement**. No displacement, white/
  yellow edge-line invention, altered width, grip or collision.
- **Five complete roundabout source circuits** can be inspected. Segmented rings
  join only exact endpoint-node identities in degree-two components; missing,
  open, branched or invalid circuits are not closed with a chord. All original
  source vertices and constituent way IDs are retained.
- Their centreline rings are **not island boundaries**. No circular landscape
  disk, median, kerb radius, lane markings or guessed bridge deck is inferred.
- **24 named source-node junction studies** use at least three distinct source
  neighbours and two named roads in the main CBD street corridors. No proximity
  snapping, new motor graph edges or inferred turn permissions.
- The new **Street / junction study** selector provides a camera and opt-in cyan
  source-alignment overlay, clearly not road paint. The original three
  source-connected driving-study overlays remain available and unchanged.

### Landmark frontages

New entries use **existing** source building rings, not newly guessed sites:

| Model/tag | Source way | Envelope policy |
|---|---|---|
| Kipande House · main envelope | 274786676 | Stone/arched-window abstraction, same ring and inferred source-default height; clock tower unresolved |
| Nairobi Gallery | 434721209 | Source one-level envelope at inferred 3.2 m, original warm-plaster/stone treatment; dome unresolved |
| Nairobi City Hall · main block | 241193505 | Source main-block ring and inferred default height, civic facade; no clock tower or Annexe conflation |

All cornices stay within the existing ring and top height. Together with the
previous seven landmarks this gives **ten** source-bound models, tags and camera
entries. These are stylised architectural studies, not replicas or measured
facades. Unresolved roofs/towers remain documented acquisition tasks.

## Invariants and validation

- Original 1,720 directed motor paths, source corners, adjacency, zones, bridges,
  spawn, original building footprints/heights and three driving scenarios remain
  unchanged. No new intercity link or Mombasa/Nairobi West flyover construction.
- Source provenance remains the unknown-date mirror plus the separately dated
  three-building supplement; no claim that old street geometry is current.
- Raw/generated OSM data and browser review screenshots remain ignored, with
  OSM attribution and ODbL provenance preserved.
- Offline tests: `test_nairobi_streetscape.py`, `test_preview_launcher.py`,
  `preview_input_tests.js`, expanded `nairobi_detail_tests.js` and existing suites.
- GPU integration: `nairobi_streetscape_browser_smoke.cjs` plus driving,
  scene-recovery and day/night lighting regressions. Screenshots go to ignored
  `data/generated/nairobi_streetscape_review/` for visual review.

### Recorded results

Release build and **2/2 CTest targets** passed. **181 offline Python tests** and
all JavaScript CPU suites passed. Real C++/Chromium checks passed for the new
streetscape, driving/source-node geometry, boot/helper fault recovery and
night → morning → day lighting; no browser/GLSL errors. New scene counts:
268 mapped trees, 93 boundary segments in five instance batches, 10 landmarks/
name tags, 5 closed source roundabouts and 24 source-node junction studies.
The 1,109 road meshes remain unique (1,106 textured, source-height error 0).
Screenshots of the roundabout, City Hall/Parliament junction and heritage
frontages were visually reviewed. The visible gaps/unknown terrain and original
roadway/grade limitations are retained rather than disguised as surveyed land.
The default launcher bootstrap was also run successfully with `--prepare-only`,
including automatic local CMake/Ninja installation and an incremental build.

### Follow-up: eastern CBD coverage

See [Afya, OTC and Farmers Building research](nairobi_eastern_cbd.md) for the
subsequent source-backed expansion. The earlier “unchanged graph” claim above
applies to this street-construction pass only: the follow-up intentionally
extends the graph using pinned complete source ways and audits three small
shared-node coordinate updates. No proximity connectors are introduced.
