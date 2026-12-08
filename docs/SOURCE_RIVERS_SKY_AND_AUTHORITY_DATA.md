# Rivers, sky, menu and road-authority evidence

This work continues the canonical **full uploaded Nairobi** viewer, not the
retired partial CBD/Thika/Sameer scenes. Source geography is still the pinned
upload. No road centerlines, widths, bridge grades, building heights, waterway
centerlines or polygon boundaries are replaced by authority narratives.

## Menu and river exploration

The scrollable menu is split into **Explore**, **Rivers**, **Sky & layers** and
**Evidence**, with a collapse/expand control and a mobile-height limit. Tab
navigation supports Left/Right, Home/End, keyboard focus and ARIA selection.
Existing source-place/tile/coverage and building search/evidence remain available.

The Rivers tab filters **currently loaded source reaches**, not the entire
river system. It lists original names, waterway class and way IDs, frames the
camera using a retained source vertex, highlights only that original way and
links to its original OSM record. Hidden/unloaded selections release the
nonphysical highlight. No disconnected reaches are joined.

`source_waterways.mjs` creates modest visual ribbons around the original
waterway edges, with a distance-faded ripple shader. A simple metre `width` tag
between 0.2 and 150 m is labelled **source-width-tag-unverified**. Otherwise the
explicit **illustrative-display-width-not-bank** defaults are 3 m for rivers,
1.3 m for streams, and 0.55 m for other mapped waterway classes. These are not
surveyed banks, dredging widths or project design dimensions. Ripple direction,
speed and colour are artistic: no river flow, quality or flood-level claim.
Mapped simple water polygons are unchanged. A water layer switch is independent
of the master mapped-details switch; the master can still hide all detail cover.

## Natural-looking ambient clouds and birds

`source_atmosphere.mjs` provides a soft procedural cloud field on a bounded sky
dome, with layered noise, restrained light/shade and day/dusk palettes. It is
**not a photograph, volumetric weather simulation, satellite feed or live weather**.
The **Skyline & sky view** button lowers the presentation camera so the sky is
visible rather than altering the approved default aerial view.

Twenty-four instanced birds use tapered, segmented wings, shader-driven flapping
and gliding, and two bounded flock patterns. They follow the view as ambient sky
presentation, not mapped wildlife, observed flight paths, species or population
estimates. There are no bird collisions or additions to source geography.
Clouds and birds cost one draw call each; waterway ribbons are batched per tile.

Clouds, birds, dusk and animation have separate controls. Animation defaults off
for `prefers-reduced-motion: reduce`, and pauses when the document is hidden or
the motion checkbox is off. The clock is delta-based, finite and capped to avoid
large jumps after a stalled frame. Water ripples share that clock. Toggling these
layers does not rewrite source records or change building geometry.

## Fetched authority and dataset evidence

Compact, manually reviewed metadata is tracked in
`data/sources/nairobi_authority_evidence.json`; the UI stages it under a content
hash. Original documents/maps are linked, not copied as map assets. Review date:
**2026-12-04**. Six records distinguish announcements, historical designs,
proposal-level engineering, restricted portal data and downloadable data metadata:

| Source | Evidence reviewed | What is NOT established |
| --- | --- | --- |
| [KURA, Ngong/Naivasha flyover announcement](https://kura.go.ke/news/construction-of-ngong-road-naivasha-road-flyover-underway/16175/) | Announcement dated 2024-09-16; project location/scope, NMT, lighting, drainage and landscaping | Current progress, deck profiles, surveyed ramps/supports; the announced July 2027 expectation is not proof of completion |
| [KeNHA, Athi River–Machakos Turnoff](https://kenha.co.ke/construction-of-the-second-carriageway-of-the-athi-river-machakos-turnoff-section-of-nairobi-mombasa-road-a109/) | Approximately 20 km project scope; Athi/Stony Athi river bridges and interchange/footbridge counts | Current condition or georeferenced structural geometry |
| [AfDB/KURA Outer Ring ESIA summary](https://www.afdb.org/fileadmin/uploads/afdb/Documents/Environmental-and-Social-Assessments/Kenya%20-%20Nairobi%20Outer-Ring%20Road%20Improvement%20Project%20%E2%80%93%20ESIA%20Summary.pdf) | June 2013 introduction and project-description design intentions | Current as-built inventory; a diagram/count is not a 3D alignment |
| [NEMA-hosted Nairobi Rivers ESIA](https://nema.go.ke/wp-content/uploads/2025/09/EIA-2345-Beautification-and-Rehabilitation-of-Nairobi-River-Basin_SR-3616-min.pdf) | June 2025 executive summary pp. ii–vii; proposed bridges, walkways, river works and explicit reference coordinates | Completed works, bank extents or bridge elevations; Annex 7 drawings have NOT been extracted/georeferenced |
| [KRB map portal](https://maps.krb.go.ke/kenya-roads-board12769/maps) | Inventory, condition, surface and capital-project catalogue; national-survey provenance and terms | Permission to reproduce portal vectors/tiles; portal terms restrict reproduction/transfer without consent. No portal data or imagery is imported |
| [World Bank / ENERGYDATA.INFO Kenya roads](https://energydata.info/dataset/kenya-roads-1) | KRB-provided network catalogue, release year 2017, catalogue update 2023-11-28; listed CC-BY-4.0 and GeoJSON/SHP resources | Resource archives have NOT been downloaded, hashed, CRS/schema checked, spatially matched or accepted as road geometry. This catalogue licence does not cover newer KRB portal data |

### Concrete authority coordinates now usable for review

The NEMA-hosted report's p. v River Flood Control Works table explicitly prints
seven proposed **interception-site** coordinates in the reviewed portion. They
are available as camera-only reference areas in Evidence: Kirinyaga road bridge,
two Globe round-about references, Chiromo interchange, James Gichuru bridge,
Kabasasiran bridge and Mau Mau informal-settlement area. Names retain the report's
context. These coordinates are **not surveyed bridge deck coordinates**, do not
create structures/pins/links and do not assert that proposed works exist. The
seven entries are not presented as the report's complete inventory.

The report's 14.5 m vehicle / 3 m pedestrian bridge widths and channel-widening
figures are **proposals**, not defaults applied to the map. To construct actual
flyovers, next inputs must establish reuse rights, dated/as-built status,
georeferenced alignments/CRS, source-feature matching, deck levels, vertical ramp
profiles, support positions and conflicts with mapped waterways/roads. Inventory
vectors and announcements can help cross-check identity, but cannot provide
missing vertical engineering by themselves.

## Verification and reproducibility

- `node tests/source_rivers_sky_tests.mjs`: immutable waterway inputs, independent
  centerline averages, width provenance, finite bounded bird poses, pause clock,
  and source-evidence/reference policy. Included in CI.
- `tests/source_rivers_sky_browser_smoke.cjs`: actual pinned Nairobi map, river
  source links/camera/filter/layers, six document/data reviews and seven camera
  references, real WebGL cloud/bird/water shaders, motion/reduced-motion,
  keyboard tabs, collapse and mobile, with no browser/GLSL errors.
- Actual building-focus and environment browser regressions also pass after
  adapting to the explicit menu tabs. Browser screenshots/audits stay ignored
  under `data/generated/source-rivers-sky/`.
- Python tooling: 442 tests pass (13 optional-input/native-CLI tests skipped in
  this fresh sandbox); surface/environment/shared-natural unit suites pass.
  The older `city_appearance_tests.js` needs separately generated historical
  city-network fixtures and was not run successfully in this fresh sandbox.
- Source pack restored from the pinned archive and independently reverified:
  original index digest, all 698 geometry tiles and the original verification
  receipt are retained. A compiler reporting omission was fixed: its verification
  result now emits `mappedPlaceIndexChecked` after it has checked that index,
  and serializes the original receipt field order. This reproduces the already
  pinned 425-byte verification receipt without relaxing or changing it.
- Content-addressed staging now includes atmosphere, waterways and the curated
  authority metadata. Dependency cache tests ensure all new dependencies affect
  the viewer entry digest.

No bulk road inventory archive, authority PDF, photograph, raw OSM or generated
city pack is committed. The generated full map remains a source viewer, not a
terrain-complete or drivable network. See `NAIROBI_FULL_MAP_VIEW.md` for rebuilding.

## Cloud/road follow-up

The menu now also includes **Roads**. Cloud rendering has been corrected to
far-depth-test behind opaque roofs, and a world-anchored illustrative cloud base
stays overhead. A separately source-checked five-way construction-tag index
adds historical evidence and optional eligible-fragment review overlays, not
live worksite claims. See [cloud/roof fix and road review](SOURCE_CLOUD_ROOF_FIX_AND_ROAD_REVIEW.md).
