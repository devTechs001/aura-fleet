# Nairobi architecture: form and material pass

Date: 2026-12-04. This follows the eastern CBD expansion, not a new road survey.

## User correction and scope

The user corrected “femers” to **Farmers Building** and identified Farmers and
OTC in the recent area behind Afya Centre. Preserve that intended neighbourhood.
Area confirmation is not permission to relocate a landmark to a guessed parcel.
The existing OTC source-ring candidate is retained, not silently renamed or moved.

This pass improves all source-building wall materials, adds four source-backed
architecture views, and creates separately inspectable Co-operative House and
Farmers proportional models. Those two reference models are **not** inserted
into real-map parcels, road geometry, navigation or collision footprints.

## Preview technology and how to open

Run `tools/run_preview.sh` (or `--offline` once inputs/tooling are retained).
The server binds `0.0.0.0:8080` and is exposed as the Arena live preview.

- `/drive`: native **C++** simulation/server, with **Three.js / JavaScript /
  WebGL** rendering in the browser. This is not a purely C++ renderer. The
  browser consumes the C++ world/state endpoints; there is no second browser
  service calling localhost.
- The Architecture view selector now has **20 source-backed studies**.
- Click **Co-op & Farmers · form/material lab** in the driving study panel, or
  open `/architecture-studies`. This isolated local-coordinate model viewer
  supports model selection, drag/slider orbit, zoom, reset and day/night.
- `/architecture-research`: this note, served by the same C++ server.

## Material changes

`source_building_mesh.js` now adds a `facadeUV` attribute, measured along actual
source edges and in vertical metres. This fixes compressed/stretched patterns
on diagonal and curved plans. The extra attribute does not modify any vertex,
source ring, height, collision or road coordinate. Normal alignment disambiguates
corner vertices; distance accumulates along the perimeter, not an arbitrary
world x/z axis. Synthetic tests include a 12–16–20 diagonal wall.

Original procedural materials now separate:

- Afya's mint floor bands/piers and recessed dark-green glazing;
- OTC's light horizontal fascia and shadowed openings on its existing rounded
  source outline (no invented cylindrical replacement);
- Times Tower's cooler glazing versus light structural bands;
- Hilton's cream circular-tower grid and warm roof trim;
- Anniversary's blue-grey glazing/concrete contrast;
- heritage masonry and arched/recessed openings;
- ordinary surrounding blocks' muted, stable palettes rather than one repeated
  stretched texture. These generic colours are artistic, not surveyed paint.

Materials include per-pane variation, subtle masonry grain, shaded reveals,
window-dependent roughness and restrained masked night occupancy. Source floor
counts are exported explicitly by C++ to `/world`, so browser materials can use
`heightM / floors` rather than silently losing that data and using one fixed
storey rhythm. Shader cache keys include style, storey pitch and light flavour.
Teleposta parts use the same metre-based facade system. KICC retains its sourced
fluted plan, angular glazing rhythm and roof envelope, with terracotta variation.
No facade photographs, bank logos or proprietary texture atlases are bundled.
These remain reference-informed abstractions, not photogrammetric replicas.

## Additional city architecture

The previously acquired base contains the **Hilton circular tower** as
`way/239055333`, tagged `building:part=yes`, 22 levels and 80 m. It was absent
from runtime because it is not tagged as a whole building. An explicit
`sourceGeometry: grounded-building-part` allowlist now admits that complete ring:

- require a closed valid ring, all nodes, ground-level tags, explicit valid
  height and local extent;
- reject duplicates, elevated parts and overlaps (contained vertices or crossing
  edges) with accepted solids;
- preserve source tags, ring, tagged height and base provenance;
- do not promote arbitrary building parts globally.

The source body is not replaced by a cylinder. An artistic roof band stays
inside its exact existing height/ring. The identity is corroborated by the
already-pinned Denzy7 source README, which explicitly identifies this way as
Hilton; no upstream scripts or scenery models are executed/imported.

Three additional already-present source buildings gain architecture views:
Anniversary Towers (`way/100763946`, tagged 80 m), Corner House
(`way/577491382`, 19 source levels) and International House
(`way/239056076`, tagged 65 m). Shapes/heights remain source-backed, materials
are artistic. Runtime now has **1,225 source buildings**, with **2,128 directed
lanes unchanged**. Existing buildings, roads, spawn and all five routes remain
unchanged; the single addition is the already-sourced Hilton part.

## Co-operative House reference model

References consulted 2026-12-04:

- [Nation: Kenya's top buildings](https://nation.africa/kenya/news/named-kenya-s-top-15-buildings--827344)
  records the Haile Selassie Avenue building's bell-bottom silhouette, architect
  Zevet Kenya, 1981 completion and renovation history. Published floor counts
  differ (27 in this article versus 25 elsewhere).
- [Standard: founder's historical account](https://www.standardmedia.co.ke/business/news/article/2001314497/meet-man-under-whose-watch-cooperative-bank-building-was-built)
  describes the 25-storey bell-bottom building.
- Visual reference: [zug55, Haile Selassie Avenue](https://www.flickr.com/photos/zug55/52434528386)
  and [prondis_in_kenya, Co-operative Bank Building](https://www.flickr.com/photos/prondis_in_kenya/4941471278).
  Reference-only thumbnails are ignored locally; no photographs are redistributed.
- [SkyscraperPage](http://skyscraperpage.com/cities/?buildingID=24007) lists
  272 ft / about 83 m but explicitly calls the height unconfirmed. No drawing
  or mesh is copied. The local study labels 83 m **reported/unverified**.

The authored study has the characteristic outward-flaring lower glazing plane,
dark blue-green glass, fine mullions, pale end walls and roof band. Its local
width/depth, flare breakpoints and subsidiary core are illustrative proportions,
not measurements. It is clearly labelled **not map placement**. None of the
approved ODbL extracts establishes a reviewed Co-op tower ring, so this pass does
not fabricate a map footprint from the architectural photo or bank-branch point.

## Farmers reference model

- [KIPS tenant directory](https://www.kips.ac.ke/our-campuses/) names KTDA Farmers
  Building on Tom Mboya Street, second and ninth floors.
- [Tysons letting-agent reference](https://www.tysons.co.ke/property/ktda-farmers-building-moi-avenue/)
  shows a deeply recessed concrete grid and taller service/lift core. Its Moi
  Avenue address and seven/eight-floor description do not resolve the modern
  Tom Mboya footprint identity. The photograph is reference-only, not a texture.
- [SKYDB](https://www.skydb.net/building/123377850/ktda-farmers-building/), fetched
  2026-12-04, lists Tom Mboya Street and 12 floors, with a 2020 record date.

The separate study develops a recessed concrete window grid with real-depth
sunbreakers and a taller service core. The 43 m local model height, wing layout,
fin counts and proportions are authored, not measured or asserted current facts.
Your spelling/area correction is recorded in the construction brief. Conflicting
historical map labels are not transplanted onto an unnamed nearby building.

## Other acquisition leads deliberately not used

The pinned `fredabila/game-studio@3bf7f54c6850e01a41521db1c614b1e70a15f1da`
contains ODbL-attributed compressed Nairobi footprints. Research found that it
uses an undocumented local-grid transformation, has no per-building OSM IDs,
and includes estimated heights. Do not guess its projection or identify a bank
by nearest centroid. It was inspected only; no geometry, shader code, roads or
estimated heights were imported from that game. The historical NairobiCBD RAR
remains a research lead, not a current footprint authority (see the prior note).

## Validation

Offline synthetic coverage includes edge-metre facade coordinates, finite UVs,
unchanged source objects, distinct shader/cache configurations, source-bound
new landmark envelopes, isolated model bounds and fail-closed source-part
admission (including crossing-edge overlaps).

Optional real GPU suite: `tests/nairobi_materials_browser_smoke.cjs`, with the
same `AURA_PLAYWRIGHT_MODULE`, `AURA_CHROMIUM_EXECUTABLE` and `AURA_ENV_URL`
conventions as the existing suites. Captures and reports stay under ignored
`data/generated/nairobi_material_review/`. It checks the city and isolated
studies, explicit scope labels, mobile layout, day/night and browser/GLSL errors.

### Recorded results

- **192 Python tests**, all **17 JavaScript CPU suites** and **2/2 native CTest
  targets** passed. Final CTest duration: 56.20 s.
- Real C++/Chromium checks passed for the 20-view city and the isolated Co-op /
  Farmers viewer, including day/night controls, mobile overflow, exact Hilton
  ring/80 m envelope, exported 22-floor value, 1,236 facade-coordinate meshes,
  finite attributes and zero browser/GLSL/console errors or external requests.
- The existing lighting regression passed with 3 mapped + 31 artistic fixtures,
  the four-light pool and night → morning → midday dimming unchanged.
- Compared served worlds before/after: all **1,224 existing building rings,
  heights, names and height statuses**, all **2,128 lanes** and the complete
  five-route scenario are unchanged. The single source addition is Hilton's
  previously omitted grounded part.
- Co-op, Farmers and Afya captures were visually reviewed. The study viewer uses
  tone mapping to avoid washing out concrete/glass. Materials are still authored
  abstractions; no claim of a photorealistic or fully reconstructed city.
- Preview remains live on port 8080. Inputs, reference thumbnails, downloaded
  research, browser packages, compiled worlds and captures remain ignored.

## Preview crash report: resource sharing and recovery follow-up

The user subsequently reported a preview crash. The C++ server was still running
and `/drive` returned HTTP 200; a fresh Chromium session loaded without errors.
The exact user-side failure was **not reproduced**, so it is not attributed to a
proven GPU/driver exception. Inspection did uncover a material-allocation
regression: the facade cache key serialized source IDs and other per-building
metadata instead of appearance alone. Actual source-wall material count was
**1,236**, even though only a small appearance palette was needed.

The cache now keys only style, colour, shader-precision storey pitch and lighting
flavour. Current real-browser counts are **58 source-wall materials**, including
landmark-specific ones, with **27** shared generic facade materials. No rings,
heights, landmarks, roads or scene content were removed for this reduction.

The main preview now also:

- caps default drawing buffers at 1.6 million pixels and pixel ratio 1.5,
  recalculating on resize rather than allocating unbounded retina/4K buffers;
- supports `?graphics=low`: no multisample antialiasing, pixel ratio at most 1,
  and at most 900,000 drawing-buffer pixels;
- handles WebGL context loss with a visible HTML error and a lower-graphics
  reload button, suspending rendering rather than logging errors every frame;
- resumes after browser context restoration and preserves a usable retry path
  if scene loading had already failed;
- shows initialization failures instead of silently leaving a blank canvas.

Added `preview_graphics_tests.js` and the real-GPU
`preview_graphics_browser_smoke.cjs`. **192 Python tests**, all **18 JavaScript CPU
suites**, and actual Chromium forced context-loss/restoration + lower-graphics
reload checks passed. The GPU test also exercises a 3× device pixel ratio,
4K resize budgets and all 20 landmarks, with no page/GLSL errors. The existing
scene-boot retry tests pass with the updated material-helper compatibility check.
The preview server was restarted on port 8080; users must reload the preview tab
to receive the updated client code.

## Iconic-landmark refinement (batch41)

`/architecture-studies` retains its Co-op default and Farmers option, and now
also supports `?model=kicc`, `?model=britam`, `?model=times` and
`?model=cooperative`. The four iconic models are reference-informed proportional
studies with source/confidence notices, not surveyed as-built replicas. Co-op's
lower flare is now curved rather than a single coarse slope. Source-bound KICC
and Times presentation is also refined in driving and mapped Nairobi; the city
adapter is pinned-source-ID/SHA gated, with generic-prism fallback. See
`docs/research/iconic_landmarks_41.md` (`/iconic-landmarks-research`) for the
research, roof-height evidence, placement limits and release gates. Sameer and
the corrected Farmers neighbourhood remain unchanged.
