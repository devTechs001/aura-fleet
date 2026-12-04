# Nakuru — world research (accuracy-first)

Research session date: 2026-12-04. Facts below are from public sources
(Wikipedia/County resilience strategy, Kenya Geographic, travel/logistics write-ups,
2019–2026). They are planning context, **not** a verified city survey; the
corridor skeleton and any future extract remain the geometry source of truth.

## Identity & location

- Kenya's **4th city** (granted city status Dec 2021); ~570,000 city / ~2.2 M county
  (2019 census). Administrative hub of the former Rift Valley region.
- Floor of the **Great Rift Valley**, ~160 km NW of Nairobi on the **A104
  Nairobi–Nakuru–Eldoret Highway**. Catalog origin `[-0.3031, 36.08]`.
- Elevation: CBD ~1,700 m; surrounding uplands ~1,850 m; **Menengai Crater** (dormant
  caldera, northern boundary) peak ~2,160 m; Lake Nakuru floor ~1,759 m.

## Road network character

- The A104 is the spine: Nairobi → (Kikuyu escarpment ascent) → **Limuru** →
  **Flyover/Soko Mjinga** (~2,700 m, highest A104 section) → 800 m descent to
  **Naivasha** → valley floor → **Gilgil** (garrison town) → **Nakuru**.
- Within the city, matatus, boda bodas and tuk-tuks dominate; outer estates
  (Maili Sita, Pipeline) have unpaved roads that fail in the rains.
- Corridor connections now extracted (see `rift_western_corridors.md`): to Nairobi
  (`rift`, ~134 km), Kisumu (`western`, ~175 km via Mau Summit + Kericho), Eldoret
  (`north-rift`, ~142 km via Mau Summit + Timboroa).

## Topography, climate, hazards (world-build implications)

- **Subtropical highland (Cwb)**: 14–26 °C, cool evenings year-round; long rains
  (Mar–May) and short rains (Oct–Dec), ~950–1,500 mm/yr.
- **Volcanic soils + active fault lines**: storm-water flooding in low-lying
  informal settlements; documented **sinkholes** at London, Kiamunyi, Ngata.
- **Lake Nakuru level rise since 2010** has inundated shoreline infrastructure —
  relevant if a lake-edge slice is built; treat the shoreline as dynamic, not fixed.
- Menengai Crater is a strong natural landmark for skyline/orientation.

## Building / urban form notes

- CBD around **Kenyatta Avenue** and the Nakuru–Nairobi Highway: banks, malls
  (Westside, Naivas HQ), markets, lodges. Mid-rise commercial core, expanding
  suburbs, industrial sites at the Naka/Nakuru areas.
- No source-derived building footprints yet (see status below).

## Data-source status (honest gate)

- **Corridor skeleton: available** from the pinned ODbL `roads_major.geojson`
  (Nakuru reaches Nairobi/Kisumu/Eldoret through extracted polylines).
- **Full city street + building extract: NOT acquired.** No complete OSM extract
  for Nakuru was found on a reachable host (github.com / codeload / api.github.com).
  Geofabrik/HOT/HDX/WFP national extracts exist but their hosts are outside the
  sandbox allowlist and were not downloaded.
- Manifest `data/sources/nakuru_mirror.json` is in `awaiting-licensed-source`.
  Acquire by pinning a licensed extract (Mombasa/Nairobi pattern) and running
  `tools/acquire_city_draft.py` once it exists. Rift Valley **elevation/DEM** is
  required before any grade or terrain is built.

## Context-map update (2026-12-04)

[Offline context maps](../CITY_CONTEXT_MAPS.md) now use five additional pinned
Angani layers: water bodies, railways, protected areas, dams and airports.
They provide sourced geographic context, not a detailed street/building map.
The corridor extractor now retains disjoint source parts (schema 2). Earlier
"connected"/"reaches" wording above refers only to approximate snapped topology
and endpoint proximity, **not source continuity**. No straight-line gap filling
or intercity driving is enabled. The complete city OSM extract is still blocked.


## Road-construction readiness audit (2026-12-04)

[Readiness report and reproduction](../NAKURU_ROAD_READINESS.md) now audit a 20 km
circle using pinned major-road/railway data and the three corridor approaches.
It selects 75 road features and 54 railway LineStrings: 11 exact-coordinate
contact components (not source-node topology), 14 near-fragment candidates and
9 road/rail plan-intersection segment pairs. No audited road tags for lanes,
width, direction, access, surface or grade separation are supplied. No candidates
are joined and no road surfaces are constructed. The city extract manifest stays
`awaiting-licensed-source`; source research was refreshed without finding a
complete licensed Nakuru OSM extract on the reachable hosts.

## Detailed source follow-up (2026-12-04)

[Candidate dispositions and exact pins](nakuru_road_candidates.md) record a small
98-row Nakuru OSMnx CSV with some lane/direction tags, but missing original
junction IDs and restriction relations, tiny coverage and unresolved licence
evidence. A second candidate is clipped zoom-13 vector-tile context, not an OSM
source graph. Neither was adopted. An offline hash-bound CSV inspector now
reproduces counts without converting geometry into roads or connecting fragments.
