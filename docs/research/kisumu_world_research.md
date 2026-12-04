# Kisumu — world research (accuracy-first)

Research session date: 2026-12-04. Facts from public sources (Wikipedia/encyclopaedic
summaries, county profiles, climate datasets, 2019–2026). Planning context, **not**
a verified city survey; geometry comes from the corridor skeleton / future extract.

## Identity & location

- Kenya's **3rd city**; ~422,000 (2025 estimate). Capital of Kisumu County, western
  Kenya's trading, banking and university hub, and the country's principal **inland
  port** on Lake Victoria.
- Northeastern shore of the **Winam Gulf** (Kavirondo Gulf), a shallow arm of Lake
  Victoria; ~320 km NW of Nairobi, ~24 km south of the equator. Catalog origin
  `[-0.0917, 34.768]`.
- Elevation **~1,131 m**.

## Road network character

- Lakeport/transit orientation. Road links (per public summaries): **B1** east from
  **Ahero** to **Kericho → Nakuru → Nairobi** (~350 km to Nairobi); **A1** south
  through Ahero to Kisii and north to Kakamega/Kitale; **B2** to **Eldoret** via
  Kakamega/Kapsabet. (Some summaries loosely call the Nakuru link "A104"; the
  Nakuru–Kisumu leg is the B1/Kericho alignment.)
- **Standard Gauge Railway does not reach Kisumu** — passengers change to road at
  Naivasha or Nairobi. Freight/passenger lake ferries serve Uganda/Tanzania.
- Corridor connections now extracted: to Nakuru (`western`, ~175 km via Mau Summit +
  Kericho); transitively to Eldoret via Nakuru. A 450 km **Lake Victoria ring road**
  has been reported under construction (status unverified — do not model as built).

## Topography, climate, hazards (world-build implications)

- **Tropical rainforest climate (Af)**: ~23 °C mean, no true dry season, ~1,350 mm/yr
  (April wettest ~180 mm, Jul–Aug driest ~70 mm). Lake-influenced humidity 60–80%.
- **Flood-prone low ground**: the flat **Kano Plains** behind the shore flood in
  heavy rain; Nyando, Sondu Miriu, Kibos and Awach rivers reach the lake here.
- **Lakeshore alignment** is the key QA item: shoreline, pier/ferry, and inundation
  zones need verification before any water/terrain is built. Treat the shoreline as
  dynamic, not a fixed edge.

## Building / urban form notes

- Lakefront core, Kondele, central markets, and the Kibos industrial area. Flat,
  humid, dense urban fabric near the gulf; sprawling residential + irrigation
  schemes (Ahero, West Kano) on the plains.
- No source-derived building footprints yet (see status below).

## Data-source status (honest gate)

- **Corridor skeleton: available** from the pinned ODbL `roads_major.geojson`
  (Kisumu reaches Nakuru, and thus the network, through extracted polylines).
- **Full city street + building extract: NOT acquired.** No complete OSM extract for
  Kisumu was found on a reachable host. Geofabrik/HOT/HDX/WFP national extracts
  exist but their hosts are outside the sandbox allowlist and were not downloaded.
- Manifest `data/sources/kisumu_mirror.json` is in `awaiting-licensed-source`.
  Acquire by pinning a licensed extract (Mombasa/Nairobi pattern) and running
  `tools/acquire_city_draft.py` once it exists. Lakeshore alignment + flood-plain
  review are required before terrain/water construction.

## Context-map update (2026-12-04)

[Offline context maps](../CITY_CONTEXT_MAPS.md) now use five additional pinned
Angani layers: water bodies, railways, protected areas, dams and airports.
They provide sourced geographic context, not a detailed street/building map.
The corridor extractor now retains disjoint source parts (schema 2). Earlier
"connected"/"reaches" wording above refers only to approximate snapped topology
and endpoint proximity, **not source continuity**. No straight-line gap filling
or intercity driving is enabled. The complete city OSM extract is still blocked.
