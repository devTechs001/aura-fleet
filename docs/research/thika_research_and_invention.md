# Thika — research and authorized invention (batch 17)

Research date: **4 December 2026**. The user explicitly requested continuing,
researching and inventing. Invention is now allowed as a **separate fictional
concept layer**, not retroactive permission to label guessed features as the
existing highway. Sameer and all source geometry remain protected.

## Research gathered during this pass

| Source | What it supports | What it does not establish |
|---|---|---|
| [ITDP, Enhancing the viability of BRT in Nairobi](https://africa.itdp.org/enhancing-the-viability-of-bus-rapid-transit-in-nairobi/), body date 15 March 2022 | Planning principles: pedestrian/station access, level boarding, cycle parking/tracks, passing lanes and adequate footpaths | Not an as-built station inventory, current operating BRT system or licence to reuse article photos/renderings as textures. Search date metadata differs; the fetched article body supplies the stated date. |
| [Kenya News Agency, quoting KeNHA engineers](https://www.kenyanews.go.ke/kenha-calls-for-new-approach-to-managing-thika-superhighway/), 11 August 2026 | Bus bays, shelters, lighting, drainage and controlled access discussed; formal roadside stations proposed outside the operational road reserve | No approved concept site, measured parcel or certified available land for this model. |
| [Kenyans.co.ke report of Kihunguro notice](https://www.kenyans.co.ke/news/129249-kenha-announces-month-long-closure-thika-superhighway-service-lanes-kihunguro), 9 November 2026 | Reports scheduled Thika-bound service-lane closure 15 November–20 December 2026 for footbridge pre-assembly/hoisting; also describes planned bus-bay/climbing-lane improvements | Secondary reported programme, not our site observation, completed bridge or proof of current diversion geometry. Its lead image is captioned August 2025, not a current works survey. No construction-completion date is inferred. |
| [NaMATA BRT corridor page](https://namata.go.ke/brt_corridor), undated | Search excerpt describes Line 2 planning, including dedicated lanes, 13 intermediate stations and conversion of 10 footbridges | Direct fetch failed. Excerpt only; no current status, site dimensions or BRT operation certified. |

These themes guide the fictional design; none is a source for its actual shape,
quantities, placement or dimensions. No third-party application code, textures or
photographs are imported.

## Authored design — completed

`data/sources/thika_concept_spaces.json` separates the research registry from two
invented sites: **Concept A, mobility garden** and **Concept B, shaded rest pocket**.
Existing source roads anchor only their broad context, not a real bus-stop identity
or parcel boundary. Entire spaces are fictional, independently switchable, and
labelled **INVENTED / NOT AS-BUILT**. The implementation and checks are recorded below.


## Batch 17 — implementation ledger

Two **120 × 40 m fictional demonstration spaces** are now built in an isolated
`thikaConcept` layer, with a separate `thikaConceptLabels` layer. Persistent camera
titles and the status banner still disclose fiction when world labels are hidden.

| Invented space | Context only | Result |
|---|---|---|
| Mobility garden | Source piece `way/97816393`, station 700 m along that supplied piece | Constructed at the first authored trial offset, 60 m; no known display-envelope conflict |
| Shaded rest pocket | Source piece `way/233060431`, station 420 m along that supplied piece | Constructed at the first authored trial offset, 60 m; no known display-envelope conflict |

Stations are **source-piece distances, not highway chainage**; source direction is
not a legal travel direction. Offsets are authored, not property setbacks. Both
sites are detached from the highway. No connector, entrance, turn permission,
service road or driving waypoint was added.

### What was invented

- A detached 6 m internal demonstration aisle with illustrative paint; Concept A
  includes a **static, fictional display bus**, not traffic simulation or a stop.
- A 2.4 m footpath and 2 m cycle strip; cycle stands, benches, litter bins and a
  tiny anonymous pavilion. These dimensions are authored, **not certified access
  or accessibility compliance**.
- Solar-panel canopies, smaller shade structures, planters and tree clusters.
  Panels have no generation or power-budget simulation.
- Pole luminaires and canopy emissive strips follow the existing day/night slider;
  these are visual materials, not a measured photometric design or dynamic light
  cast onto the ground.
- Planted drainage demonstration strips with illustrative grates, **no hydraulic
  sizing, catchment model or real outfall**.

The measured-looking dimensions describe authored geometry only. The research
informed themes, not site identification, geometry, exact quantities or approval.
All assets are generated from local primitives; no external image requests or
third-party textures were added.

### Placement and isolation safeguards

`tools/thika_concepts.js` validates the fiction flags, source SHA, unique context
pieces and bounded site dimensions/stations/offsets. It retains all source arrays.
Each entire authored footprint is checked with a 2 m display margin against known
road ribbons (including pilot lane/shoulder estimates), retained building and
stadium footprints, prior constructed insets and supplied Thika waterway display
strips. It tries 60 m, then 85 m. If both conflict, site geometry and its world
label are withheld; the camera target remains a clearly disclosed context view.
Tests exercise first-choice, fallback and fully withheld cases.

**This is deliberately incomplete collision evidence**: the scene does not map
every parcel, utility, tree, structure, floodplain, reserve boundary or access
restriction. Passing does not establish vacant land, title, permission, current
conditions, safe access or engineering feasibility. No real site is asserted.

### Explore

Use the **Batch 17 · fictional design laboratory** selector near the top of the
corridor sidebar, or open:

- `/?focus=thika-concept-hub`
- `/?focus=thika-concept-green`

The two FICTIONAL checkboxes control geometry and labels independently. Existing
Thika pilot/road layers remain independent. An unavailable or incompatible optional
concept JSON shows a warning and leaves the earlier scene usable. The new routes
serve the local JS, plan and this research ledger through the existing C++ preview.

### Validation completed

- **281 Python tests PASS.**
- **All 40 JavaScript test files PASS**, including the new
  `tests/thika_concepts_tests.js`: input rejection, source/context validation,
  bounded geometry, fallback/withheld placement, retained source/pilot/Sameer
  records, unaffected old layer child counts and idempotent resource disposal.
- Preview C++ rebuild **PASS**; **2/2 CTest PASS**.
- **Chromium batch 17 PASS**: both visible sites, direct focus, selector, independent
  toggles, day/night, mobile, optional-data fallback, no page/console errors,
  unchanged 833 enhanced / 120 withheld pilot patches, approved Sameer and driving
  world JSON unchanged.
- **Chromium batches 16 and 13 PASS** after integration: full pilot inspector and
  prior waterway/Kasarani display functionality preserved.
- Screenshots reviewed for both concepts and night/mobile. World labels moved
  outside the site envelope so they do not cover the new structures.
- `git diff --check` and JS/inline HTML syntax checks **PASS**.

Reproduce unit/browser checks from the repository root:

```sh
node tests/thika_concepts_tests.js
node tests/construction_batch17_browser_smoke.cjs
```

The browser test needs Playwright/Chromium, an active preview (default port 8080),
and on this sandbox the existing `LD_LIBRARY_PATH`, `AURA_PLAYWRIGHT_MODULE` and
`AURA_CHROMIUM_EXECUTABLE` settings. Generated screenshots/audits remain ignored in
`data/generated/construction-batch17/`; they are not source assets.

## Still intentionally unresolved

Exact current highway widths, legal lane/turn roles, service-road connectivity,
interchange levels and bridge clearances remain the source-backed reconstruction
backlog. This fictional pass does **not** resolve any of those engineering facts.
Approved Sameer retains its previous form, 22 m body top, zero display shift and
2.8662392701820782 m existing model clearance. Weather and driving implementation
were not changed.
