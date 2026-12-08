# MAN construction / manufacturing arena — development 15

**6 December 2026.** Continues [MAN baseline / driver revision 13](driver_life_man_13.md) and [supplied-sample cabin revision 14](man_samples_14.md).

Routes: **`/man`**, `/man-construction`, `/man-manufacturing`; independent design inspector **`/man-coach`**; actual shared yard **`/workshop?site=man`**. `AURA_START_VIEW=man` opens the construction arena at `/`. All browser assets use the same origin.

> This is a **fictional visual production/training campus**, not a reconstruction of MAN’s Ankara factory, a real bill of materials, an engineering manufacturing plan or a certified bus. The local order represents visual batches and kit installation, not a purchase, real manufacturing, material test, safety approval or road release.

Latest surface work: [reference-led chassis, fascia, roof, rear and driver deck](man_reconstruction_17.md). Current inventory is **21 batches**; older 20-batch descriptions below are historical.

## 1. Continued research and what it supports

### Current primary source: production-site identity

[MAN: Production sites](https://www.man.eu/corporate/en/about-man/production-sites/productionsites.html), accessed 6 December 2026, identifies **Ankara** as a MAN/NEOPLAN coach/intercity production location. Its introductory network description distinguishes that role from Starachowice’s city-bus/chassis production and the company’s engine/component sites.

This supports keeping a coach-production context separate from the supplied TGX truck-cab UV layout. It **does not** supply a current Lion’s Coach production sequence, facility CAD, precise jig coordinates, material processes or machine specifications. No real factory site plan or manufacturer artwork is copied into the scene.

### Historical secondary source: process categories only

[Bus & Coach Buyer: “MAN’s remodelled Ankara plant”](https://www.busandcoachbuyer.com/mans-remodelled-ankara-plant/), **9 April 2015**, accessed 6 December 2026; read the Ankara plant sections and the following quality/audit discussion.

The historical factory tour describes skeleton sections on jigs, structural measurement, corrosion protection, sealing/panelling/painting, mechanical and electrical assembly, interior finishing and quality/audit checks. It discusses several MAN/NEOPLAN vehicles and also introduces **Lion’s Intercity**, which is **not** the selected Lion’s Coach.

**Use:** general inspiration for distinct body-jig, coating, mechanical, upholstery and checking areas. **Do not import:** 2015 output/lead times, employee counts, measured tolerances, dip-tank quantities, chemical formulations, machine ratings, exact station counts or the Intercity’s engine/dimensions as current Lion’s Coach facts. The illustrated crane and booth have no claimed industrial capacity or safety validation. The scene does **not** simulate cathodic dip chemistry or verify corrosion resistance.

The project’s chassis-first dependency graph is a deliberately simplified assembly game. It is **not** asserted to reproduce the integral-coach factory’s actual sequence. No welding/adhesive specification, frame material grade, bolt torque, axle load or lifting procedure has been inferred from the article.

### Vehicle and sample evidence retained

The selected **12.101 m, two-axle, diesel LHD catalogue study** remains unchanged in published envelope/wheelbase and selected 480 hp D2676 LOH / 12-speed TipMatic figures. Unverified overhangs, tyres/track, door positions, frame dimensions, seat pitch, bodywork and detailed kinematics remain assumptions. See the source ledger in `tools/man_profile.js` and revision 13/14 research for manufacturer documents and the March 2026 seat-option distinction.

The user-provided saloon/seat/entry/roof samples remain generic visual references, not measured MAN drawings. The truck UV layout is still excluded. No sample image is projected onto a bus surface or used as an upholstery texture.

## 2. Model development needed before a construction line

The independent MAN model now exposes explicit **part ownership** rather than pretending an entire finished bus is one manufactured asset:

- Added project frame crossmembers, air-spring/damper packaging, a body cage with longerons/posts/roof bows, an external six-cover D26 study, AMT/output/cooling proxies, air reservoirs, protected electrical trunk and junction box, underfloor luggage shelves/bulkheads and supply ducts.
- Body-cage lower rails and posts respect the assumed right-side entries; no solid rail is intentionally run across a boarding opening. These are not verified OEM frame sections or crash structures.
- The passenger seats are grouped into **18 physical two-place modules**, each with a common crossrail, plus **one five-place rear group** with its own shared rail. There is no single passenger-seat production item.
- Passenger lateral placement/armrests and shared rails were tightened to stay inside the padded cabin walls and leave the central aisle. Regressions check the model’s module bounds; they do not establish statutory aisle/evacuation/accessibility compliance.
- Glazing, doors, lamps, mirrors/wipers, deck, cockpit, roof and trim carry separate ownership, including mixed-parent lamp meshes and ceiling lights.
- `partition()` rejects an unowned renderable or unknown part tag. It never silently classifies unknown geometry as manufactured body stock.

The profile revision is now **`man-study-v3`**. The independent inspector remains a **reference design**, never evidence of installed inventory. Its palette/comfort controls do not change factory orders.

## 3. Twenty project kit batches

These are intentionally small visualization groupings, **not MAN’s real BOM**. Dependency order is topologically checked.

| Kit | Required quantity | Installed after |
| --- | ---: | --- |
| Rolling frame / suspension | 1 | Start |
| Reference wheel / tyre | 6 | Rolling frame |
| D26 / TipMatic external package | 1 | Rolling frame |
| Air / electrical routes | 1 | Rolling frame |
| Body cage / bows | 1 | Rolling frame |
| Saloon / lower driver deck | 1 | Body cage |
| Luggage bay set | 1 | Deck |
| Side skins / coating | 1 | Cage + luggage |
| Rear cap / vents | 1 | Side skins + powertrain |
| Front mask / grille | 1 | Side skins |
| Windscreen / side glass | 1 | Side skins + rear cap |
| HVAC / ducts | 1 | Cage + systems |
| External roof | 1 | Cage + HVAC |
| MAN cockpit / driver seat | 1 | Deck + systems |
| Double-seat module | **18** | Deck |
| Five-place rear bench | **1** | Deck |
| Racks / headliner / cabin trim | 1 | Deck + HVAC + systems |
| Lighting / reading set | 1 | Systems + side skins + interior trim |
| Both entries / steps / rails | 1 | Deck + side skins |
| Mirrors / parked wipers | 1 | Side skins + glass |

Seat arithmetic: **18 × 2 + 5 = 41 project passenger places**. Six physical tyre meshes mean front singles and rear duals, not six axles. The catalogue’s 53-seat / 11.7 m³ maxima are not claimed as this model’s installed capacity or measured luggage volume.

## 4. Manufacture → check → install

`tools/man_manufacturing.js` owns the definitions, order state, geometry partition, representative bench samples, assembly visibility and reusable site builder.

1. **Manufacture required batch** sets the complete quantity for that kit. A second batch cannot silently duplicate stock; partial batches are not supported in this first workflow.
2. **Check reference geometry** requires the made quantity, matching kit/profile/factory revisions, a non-empty finite reference sample and the right sample-place count. This is **only a geometry check**, not a test of every real item or of materials, welding, pressure, electrics, paint, braking or restraint safety.
3. **Install checked batch** requires every prerequisite kit. Installed quantity leaves the available count and the corresponding meshes/lights become visible in the bay. Nothing is fitted on a fresh/reset order.

The benches always retain **reference samples, not stock**. The wheel bench shows one representative wheel, not six. The double-seat bench shows one two-place module, not all 18. The rear bench shows five places. Samples are cloned from the same original MAN geometry and materials, not unrelated display props or Scania parts.

The assembly owns all six tyres and 19 seat groups. Only its installed renderables are shown. The gantry, booth, signs and benches are site equipment, not vehicle kits. There is no automatic road-unlock, paid order, external inventory or server-side action.

### Specification and persistence

- MAN-only storage key: **`aura.man.lions-coach.factory.v1`**.
- Order revision: **`man-factory-v1`**, matched with profile **`man-study-v3`**.
- The three project upholstery palettes are selectable **before the first batch**. They lock once manufacture starts, so a checked batch is not silently recoloured by a late configuration change. Resetting this MAN order unlocks its palette while retaining the last selected palette.
- Reload/restore validates vehicle/schema/revisions/palette, exact kit count and record fields, supported whole-batch quantities, check/install flags and installed prerequisite closure. Invalid restores are rejected atomically rather than partially applied. No migration of old Scania/Mercedes records is attempted.
- JSON parse/storage failures leave an in-memory order with a visible warning. Writes are limited to the MAN key. Export downloads the current MAN JSON snapshot. **Reset MAN only** is confirmed and touches neither Mercedes nor Scania.
- This is local browser storage, not authenticated inventory, cloud synchronization or a tamper-proof manufacturing system. A JSON geometry report is not a cryptographic/safety certificate.

## 5. Construction arena and shared-campus integration

The **same** `buildSite()` is used by the dedicated arena and the actual shared yard.

- Fictional MAN centre **`[150, 0, −184]`**, apron **90 × 74 project metres**. It does not overlap the existing Mercedes or Scania plots, the reserved Mercedes car/truck plot, or the reserved other-brand plot. Those reservations remain unchanged.
- An open-front hall/canopy, chassis/body locating jig, coating/finish enclosure, gantry and assembly pad, incoming/quarantine pad, final geometry-check pad, 20 sample benches, boundaries, lane markings and a short L-shaped campus service connection.
- The service link runs south of the reserved other-brand plot and joins the south-east edge of the existing Scania campus instead of silently replacing that reserved pad.
- Dedicated controls: **Inspect bench**, **Next uninstalled**, **Assembly bay**, **Arena overview**, **Campus context**, pointer selection of bench bases, orbit, wheel/pinch zoom and a mobile **Hide panels** full-scene mode.
- Dedicated **Campus context** shows labelled neighbouring *envelopes only*. **Shared campus** opens the real Mercedes yard with the full reusable MAN/Scania site builders, loading each order under its own key. The yard’s campus camera now includes the southern MAN apron.
- Existing Scania remains **26 kits / 47 places**; its order revision is unchanged. Mercedes remains the live runtime vehicle. There is still no MAN road-driving, ADAS, steering-circle, braking or type-approval validation.

## 6. Validation scope

`tests/man_manufacturing_tests.js` is an explicit CI suite. It covers:

- Twenty kit definitions, topological prerequisites, six tyres and grouped 41-seat arithmetic.
- Every non-empty finite kit sample, explicit renderable ownership and representative sample selection.
- Passenger module lateral fit and shared frames; an empty initial bay and progressive installed-only visibility.
- Wrong kit/revision reports, duplicate operations, unknown/prototype IDs, palette lock, quantity tampering, invalid dependencies, strict/atomic restore, independent orders and reset.
- Twenty distinct bench materials, bounded bench placement, non-overlapping plot extents, construction facilities, script order/routes and disposal.

The browser smoke `tests/man_manufacturing_browser_smoke.cjs` drives the actual buttons through all 20 kits, checks premature seat installation is blocked, captures progressive/complete assembly, reload/palette-lock/reset/isolation/mobile behaviour, and visits `/workshop?site=man` to verify the same MAN order and geometry in the actual shared Mercedes/Scania yard. Page/shader errors are recorded. No claim of pass is made until the run completes.

### Recorded local results — 6 December 2026

- **35 workflow JavaScript suites passed**, including the new MAN manufacture/order/geometry suite. After the final ownership guard, seat-fit and camera/zoom changes, all 35 were rerun successfully.
- TypeScript typecheck and Vite production build passed; no committed UI bundle changed.
- **281 Python tests** and **2/2 CTest targets** passed. The C++ preview rebuilt with the MAN arena, UI-script, research and start-view routes.
- The full actual-browser manufacturing smoke passed twice. The final run exercised every kit via UI buttons, blocked premature seat fitting, verified empty/progressive/complete geometry, restored and reset the MAN order, checked palette locking, preserved the Scania order byte-for-byte and the Mercedes sentinel, and tested 390px mobile/panel controls.
- `/workshop?site=man` loaded the **same complete 20-kit / 41-place order** at the new MAN plot alongside the existing Scania site; the server’s live vehicle remained `mercedes_tourismo`.
- Final arena/bench/progressive/complete/mobile and actual shared-campus screenshots were inspected locally. Close assembly/bench views hide billboard signs that would obscure geometry. Shared-campus camera range, fog and wheel zoom were expanded so the southern MAN site is visible rather than fogging out at the wider overview distance.
- **No page/shader errors** in the final browser run. `git diff --check` passed.

These results validate this local visual implementation; they do not demonstrate remote CI success, manufacturer drawing fidelity or any physical/safety certification. Screenshots, browser dependencies and compiled outputs remain ignored local artifacts.

## Continued bench and inspection work — development 16

[Bench exercises and assembly inspection](man_bench_16.md) preserve the existing
20-kit order and save revisions while adding temporary, manufactured-sample
controls and installed-only cutaway/isolation/explosion. Hierarchical samples
replace flattened display meshes so joints can move without changing the donor,
installed model or order. These exercises do not add a physical acceptance gate.
