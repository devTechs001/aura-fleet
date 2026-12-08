# Eldoret — world research (accuracy-first)

Research session date: 2026-12-04. Facts from public sources (Wikipedia/Britannica,
county profiles, driving guides, 2019–2026). Planning context, **not** a verified
city survey; geometry comes from the corridor skeleton / future extract.

## Identity & location

- Kenya's **5th city** (granted city status 15 Aug 2024); ~475,716 (2019 census).
  Capital of Uasin Gishu County, the North Rift's agricultural and transport hub, and
  internationally Kenya's **athletics capital** (high-altitude training base).
- **Uasin Gishu Plateau**, west of the Great Rift Valley; ~315 km NW of Nairobi.
  Catalog origin `[0.5143, 35.2698]`.
- Elevation **~2,085–2,200 m** (airport 2,116 m; nearby highlands exceed 2,700 m).

## Road network character

- On the **A104 (Mombasa–Uganda road)** and the **A1 (Nakuru–Eldoret–Malaba)**.
  Nairobi → Eldoret is A104 to Nakuru (~165 km) then A1 north (~150 km), ~315 km
  total, fully paved.
- Key highland waypoints: **Molo** (~2,400 m), **Timboroa** (~2,700 m — highest
  major road junction in Kenya, frequently below 10 °C / foggy in long rains),
  then a gradual descent through wheat country into Eldoret.
- Corridor connections now extracted: to Nakuru (`north-rift`, ~142 km via Mau
  Summit + Timboroa); transitively to Kisumu via Nakuru. The **A104 continues
  northwest to Webuye/Malaba** (Uganda border) and the **B2** branches to Kitale.

## Topography, climate, hazards (world-build implications)

- **Subtropical highland (Cfb)**: moderate–cool; daytime rarely >30 °C, nights in
  single digits °C May–Aug. Equable year-round due to altitude. Warm season driest,
  cool season wettest.
- **Flat plateau** (~2,085 m) gently falling east to the **Kerio Escarpment** and
  west to the **Sosiani Valley**; Sergoit/Ndalat hills are the only prominent
  relief near town. Grain basket: maize, wheat, pyrethrum, barley.
- High-altitude **fog/mist** on the Timboroa section in long rains — a visibility
  hazard worth modelling for the corridor, not the city core.

## Building / urban form notes

- Commercial core on the A104 (Uganda Road); Moi University and University of Eldoret
  on the fringes; Eldoret International Airport ~14 km out. Mid-rise CBD, expanding
  suburbs, transit depots (Uganda-bound freight).
- No source-derived building footprints yet (see status below).

## Data-source status (honest gate)

- **Corridor skeleton: available** from the pinned ODbL `roads_major.geojson`
  (Eldoret reaches Nakuru, and thus the network, through extracted polylines).
- **Full city street + building extract: NOT acquired.** No complete OSM extract for
  Eldoret was found on a reachable host. Geofabrik/HOT/HDX/WFP national extracts
  exist but their hosts are outside the sandbox allowlist and were not downloaded.
- Manifest `data/sources/eldoret_mirror.json` is in `awaiting-licensed-source`.
  Acquire by pinning a licensed extract (Mombasa/Nairobi pattern) and running
  `tools/acquire_city_draft.py` once it exists. Current junction/bypass source
  (e.g., the Eldoret SURPASS works) must be reviewed before any interchange is built.

## Context-map update (2026-12-04)

[Offline context maps](../CITY_CONTEXT_MAPS.md) now use five additional pinned
Angani layers: water bodies, railways, protected areas, dams and airports.
They provide sourced geographic context, not a detailed street/building map.
The corridor extractor now retains disjoint source parts (schema 2). Earlier
"connected"/"reaches" wording above refers only to approximate snapped topology
and endpoint proximity, **not source continuity**. No straight-line gap filling
or intercity driving is enabled. The complete city OSM extract is still blocked.


## Acquisition and construction follow-up

The user-provided full BBBike XML/gzip is now pinned and independently audited.
A verified full-source cell pack and 21,335-model initial 3D view are available;
see [Eldoret city construction](eldoret_city_construction.md) and
`data/sources/eldoret_bbbike.json`. Earlier no-source findings above are historical,
not the present acquisition state. Terrain, architecture, the 66 restriction
relations and runtime driving remain unvalidated/gated.
