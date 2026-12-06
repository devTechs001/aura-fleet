# AuraFleet Manufacturing & Assembly — the garage production line

_Status: 2026-12-04 · built and verified on this branch. Research sources:
[vehicle_manufacturing_research.md](research/vehicle_manufacturing_research.md)._

The engineer's garage (`/workshop`) is now a fictional manufacturing-plant prototype:
the original inspection/fabrication/stores/QC training yard **plus a
production wing** with the facilities from the vehicle manufacturing
engineering plan. The pipeline is implemented twice, from one plan: a
deterministic C++ production line (the physics authority) and the browser
work order (the interactive garage view). The browser checks the precomputed C++ results, after its own garage-commissioning checklist.

## Continue building existing parts — refinement pass 01 (2026-12-06)

The same Production list now exposes enhanced leather-look seats, dashboard
and headlamp studies in their original garage locations. Source links accompany
the three entries. No new lot-management feature or checklist step is added.
[Research and exact modelling/validation scope](research/garage_parts_refinement_01.md).

## Vehicle parts directly in Production (2026-12-06)

Open **Production → Vehicle parts · production list**, or
`/workshop?panel=production`. Nineteen entries follow the existing production
sequence: frame, chassis, floor, fascia, windscreen, wheel arch, engine,
gearbox, axles/suspension, brakes, wheels/tyres, wiring/pneumatics, interior
lighting, screens, doors, seats, cockpit, cooling and headlamps. Each entry
focuses its existing visual study without leaving Production or advancing the
22-step checklist. Gearbox and harness entries explicitly identify simplified
bench proxies. Missing geometry disables its inspection control rather than
inventing a completed part. The preview landing page now opens this list;
`?panel=bulk` still opens the separate optional planner and saved-lot workflow.

The direct-list browser smoke checks all 19 targets, keyboard activation,
mobile containment and unchanged production/garage/saved-lot state:
`tests/production_parts_browser_smoke.cjs`. The part registry is covered by
`node tests/engineer_yard_tests.js`; standalone floor/frame/arch browser checks
now use the corresponding entries in the Production list.

## Saved local manufacturing lots — batch 02 (2026-12-06)

**Workshop → Bulk parts → Saved lot workflow ↓** now freezes a plan into a
browser-saved simulation lot. Release it, record supplier-labelled receipts,
stage fabrication, mark QC accepted/rejected and return held units through
rework. Lot closure requires all lines accepted. Same-origin reloads restore
the record; JSON export, explicit deletion, stale-tab blocking, corruption
backup and save-failure handling are included.

These are **user-recorded simulation actions**, not measured inspections,
server stock or actual assembly. The separate 22-step C++ order, certificates,
commissioning and fleet ownership remain unchanged. One active lot and one
writer tab are supported. [Workflow and exact persistence limits](BULK_MANUFACTURING_LOTS.md).

## Bulk parts planning increment (2026-12-06)

**Workshop → Bulk parts** (`/workshop?panel=bulk`) adds source-specific
Mercedes M/3, Scania UK 2024 and MAN three-axle C quantity profiles, 1–100-coach
batches and downloadable partial BOMs. Published capacity is not an approved
seat layout. Six detached generic brake modules, four seat samples, four wheel
samples and one cooling pack can be inspected; brake-component separation is
reversible. Counts, geometry and kits contain labelled assumptions.

This increment **does not execute production or change the existing C++ report,
commissioning, stock, driving seats or certificates**. The planner remains independent of the batch-02 local saved simulation
workflow above; neither is real bulk manufacturing. [Research, source distinctions and limits](research/bulk_vehicle_parts_and_seating.md).

## Current prototype and commissioning (2026-12-04)

The `/workshop` starts with all ten facilities *already modelled*. **Training** and **Production** open one panel at a time; close them with the same buttons to clear the view. **Back to driving simulator** opens `/drive`. Commission
these in order using **Commission next facility** before the Mercedes order can
advance. This is a session checklist, not a construction animation, a permanent
facility upgrade, or a mapped factory. Resetting the garage resets the order;
leaving the page loses both. The separate four-step training work order remains
optional.

The browser requests a **read-only, precomputed** Mercedes report from
`/manufacturing.json`. It advances only in order and only when the corresponding
server step reports a pass; missing, mismatched, rejected, or unevaluated
reports block progress. Click a step or **Build next piece** to review its log.
The server evaluates its complete sample order independently: a browser click
does not manufacture a part or execute a fresh test. The CLI also runs without
this browser commissioning checklist. A passing checklist or deterministic
certificate is game-prototype evidence, **not real vehicle homologation**.

Significant work remains: actual progressive geometry/part assembly and saved
fleet ownership, Mombasa logistics, validated asset/skin licensing and
vehicle-specific photorealistic models, real-time tri-axle dynamics and
calibration, chassis FEA, beam optics, water leaks, vision, noise, thermal
faults and a Nairobi–Mombasa test drive. Many existing inspection gates use
assumptions or proxies, and the steering geometry is a tuned bicycle-model
approximation, not a measurement of the actual steering hardware. Do not use
this simulator or its certificates for vehicle manufacture or road legality.

## How to run it

Open `/workshop` directly, or choose **3D engineer’s garage** from the map or driving start screen. To make the garage the preview landing page, start the server with `AURA_START_VIEW=workshop tools/run_preview.sh` (`/drive` opens the source-derived Nairobi draft after setup). The launcher also restores the pinned Mombasa draft and rebuilds the `/cities` index; `--offline` requires both inputs to be present.

```sh
./build/aura_sim_cli manufacture                        # production order 001 (Mercedes)
./build/aura_sim_cli manufacture scania_touring         # order 002
./build/aura_sim_cli manufacture man_lions_coach        # order 003
./build/aura_web_preview                                # then open /workshop
curl "localhost:8080/manufacturing.json" | python3 -m json.tool
```

The CLI prints the whole 22-step run with each verification measurement and
ends with the AuraFleet certificate. `/manufacturing.json?vehicle=<id>` runs
the identical pipeline server-side and returns the evidence as JSON for the
workshop page.

## Production orders

| Order | Vehicle | Certificate (this build) |
|---|---|---|
| 001 | Mercedes-Benz Tourismo M/3 (16 RHD) | computed from the current build log |
| 002 | Scania Touring HD 13.7 m (6x2\*4) | `AFC-002-scania_touring-c27401cb` |
| 003 | MAN Lion's Coach C R08 (3-axle) | `AFC-003-man_lions_coach-1f6f0fac` |

Certificates are deterministic (FNV-1a over the ordered build log): the same
vehicle definition + reference data always produce the same id, so CI can
assert them. A production order **cannot start** without a researched
reference spec — the line refuses unverified vehicles by design.

## The 22-step line (one piece at a time)

**Phase 2 — component manufacturing & verification (steps 01–10).** Each
piece is built and verified before the next is staged:

1. **Chassis & frame** (mixed-model chassis line) — wheelbase/tag spacing vs
   the drawing, turning circle `r = W/tan(δmax)` vs the published circle
   (Tourismo: 6.09 m wheelbase → 21.43 m circle), shell envelope ±1%.
2. **Body shell** (U-shaped welding shop, four numbered stations) — parts
   inventory (panels/doors/mirrors/holds/wheels/windscreen/screens), seat
   count, and the **mass plan**: sim mass within 12% of kerb + full saloon.
3. **Engine** (dyno cell) — a virtual dynamometer sweeps the data-driven
   torque curve: peak torque ±3% and peak power ±4% vs the rated figures
   (OM 470: 2,200 Nm @1,100 rpm, 335 kW @1,600 rpm), plus the 4-stroke
   firing-frequency map for the procedural audio engine.
4. **Gearbox** (transmission bench) — ratio count (GO 250-8 = 8 speeds),
   final drive, reverse ratio, governed top-speed estimate 90–145 km/h.
5. **Axles & suspension** (axle bay) — brake-torque adequacy for a ≥ 5 m/s²
   stop (friction-limited front, torque-limited rear), tilt-table threshold
   ≥ 0.45 g, full-air ECAS on integral spaceframes.
6. **Wheels & tyres** (friction-circle rig) — Pacejka peak μ swept at nominal
   load (≥ 0.9 long / ≥ 0.7 lat), tyre size vs drawing (295/80 R 22.5 =
   1.0435 m), per-axle capacity utilization ≤ 105%.
7. **Wiring & pneumatics** (harness shop) — dual air gauges, brake/horn
   voices bound.
8. **Interior & seats** (trim shop) — seat count vs spec, laden CG height
   (mass plan) → rollover threshold ≥ 0.45 g.
9. **Dashboard** (cockpit cell) — speedo/tach/fuel/coolant bound before the
   shell closes.
10. **Paint & livery** (dust-free paint booth) — film build 120–180 μm,
    panels primed/sealed, liveries wrapped.

**Phase 4 — final assembly marriages (steps 11–16, Assembly Stations 01–03).**
Strictly ordered: axles onto chassis → engine & gearbox hoisted at the
marriage point → painted body lowered onto the rolling chassis → wiring &
pneumatics bound to brake-pressure telemetry → interior fit-out (glazing
bonded, seats, climate) → fluids, air pressure and first start.

**Phase 5 — multi-stage acceptance (steps 17–22).**

17. **Weighbridge (Kenya)** — rigid-beam statics with ECAS-style tandem
    share: per-axle loads vs manufacturer limits (7.5/12.6/5.75 t) **and**
    the EAC Vehicle Load Control Act, 2016 (8 t steer, 10 t single axle, 18 t
    tandem, 56 t GVW, 5% axle tolerance). The gate also computes the
    **Kenya-legal passenger trim** (the Tourismo's full 55-seat saloon
    weighs in at ~18.3 t and passes all figures).
18. **Dark room** — beam aim 1.0% drop inside the 0.5–1.5% band, lamps and
    cluster verified without blinding oncoming AI traffic.
19. **Rain chamber** — full-spray cycle: bonded glazing + door/hold seals
    watertight.
20. **Squeak & rattle track** — seven surface types, panel alignment ≤ 2 mm.
21. **AI vision scan** — badges, panel lines, livery completeness.
22. **Road homologation** — the REAL `VehicleSim` on a deterministic fixed
    grid (200 Hz): governed speed ≥ 75 km/h reached, full-ABS stop ≥ 4.5
    m/s² average, steady corner ≤ 0.45 g (accelerometer-frame `Fy/m`),
    speedometer vs wheel-ground speed ≤ 3%. Pass → certification.

## Files

- `src/aura/rt/manufacturing.hpp/.cpp` — `ProductionOrder`, the 22-step plan,
  verification gates (in `aura_rt`; uses the sim stack for the dyno, tyre rig
  and the road run).
- `data/manufacturing/reference_specs.json` — researched manufacturer data
  (three vehicles) + EAC load law + mass-plan loading model. `0` fields are
  *not published by a verified source* and skip their spec comparison.
- `apps/aura_sim_cli/main.cpp` — `manufacture [vehicleId]` command.
- `tools/web_preview.cpp` — `/manufacturing.json` API (read-only, no live
  vehicle/career mutation).
- `tools/engineer_yard.js/.html` — the garage: training yard (unchanged
  contract) + production wing (10 facilities: chassis line, U-shaped body
  shop, paint booth, dyno cell, axle & tyre bay, fit-out hall, marriage bay
  with the 6x2 body-in-white, weighbridge, dark room & rain chamber, rattle
  track & QA gate) + the interactive work order.
- `tests/manufacturing_tests.cpp` — 10 test groups: gates, geometry, dyno,
  rejection/rework, friction rig, weighbridge statics + EAC law,
  certification, determinism, Scania/MAN orders.
- `tests/engineer_yard_tests.js` — plan/session gates, facilities, prop
  budget (520), four bounded lamps.

## Facility notes

- The production wing extends the yard apron east (x ≈ 10…120) with its own
  bounded lamp pool: **four workshop lamps total**, superseding the two-lamp
  pool recorded in [NAIROBI_STREETS_AND_LIGHTING.md](NAIROBI_STREETS_AND_LIGHTING.md).
- The coach body-in-white in the marriage bay carries the 6x2 layout: three
  axles, six wheel ends, glazing band, skirt band — it is the visual target
  of the marriages.
- The garage stays a fictional yard: `geolocated:false`,
  `drivableConnection:false`, no wallet/career mutation; the work order is a
  training mirror of the C++ line, not a live repair session.

## Verification (this branch)

- `./build/aura_tests`: **271/271** (10 new manufacturing groups).
- `ctest`: 2/2 (unit suite + offline Python world pipeline).
- `aura_sim_cli vehicles`: 24/24 definitions valid (updated Mercedes/Scania/
  MAN data included).
- CI scenario smokes: determinism, brake, accel, grade, drive, replay-check
  all pass.
- All Node CPU suites pass (`tests/*.js`); the Playwright workshop smoke is
  extended for the production flow and runs where a browser is provisioned.

### Supplied-sample refinement (pass 02)

The existing Production models now incorporate sample-informed chassis systems, overhead racks/service lighting, cockpit controls, entry steps, hinged monitors and cooling details. See [evidence, scope and limits](research/garage_sample_refinement_02.md). These remain procedural visual studies; gearbox and harness bench proxies are not completed assemblies.

### Coach parts and finishes (pass 03)

Production now has **24 inspection entries / 19 showroom studies**. This pass adds lower luggage hatches, a rear assembly, wipers, side markers and cabin trim; upgrades commercial wheels, engine details, flooring, screen cards and driver controls; and replaces gearbox/harness bench-only targets with detached external/routing studies. Luggage and wipers have reversible display-pose controls. See [evidence, validation and remaining limits](research/coach_parts_completion_03.md). These are original visual studies, not OEM parts, certified systems or a complete fitted coach.

### Interactive coach experience

Choose **Explore coach** in the workshop for a furnished 55-seat cabin, driver and aisle views, smooth doors/luggage hatches, moving wipers, headlights, cabin lights, hazards, folding screens, steering and optional engine-idle sound. [Controls and implementation](COACH_EXPERIENCE.md). Exploration leaves production and saved lots unchanged.

### Local coach finishing bench (pass 06)

Explore coach now offers seven **manufacture → bench inspect → assemble** replacement kits. A pending manufactured part is required before fitting; this uses the actual detached geometry, not a display proxy. It remains an experience-local workflow: no saved-lot quantities, checklist gates or garage progress change. [Kit list, controls and implementation](research/coach_manufactured_finishing_06.md).

Pass 07 adds manufacture-first **entry shields/driver divider** and **adaptive curtain/track** kits (nine total), plus continuous styling and Smart boarding. [Implementation and validation](research/coach_continuous_styling_07.md).

Pass 08 adds the **cockpit enclosure/wheel wells**, **fitted mirrors** and **grounded wheel-brake/retaining hardware** kits (twelve total). The enclosure guards follow Open belly guards; hardware remains grounded through suspension changes and replaces through the same actual-part workflow. Side-exit exhaust and closed rear sockets refine the existing kits. [Research, implementation and checks](research/coach_exterior_fit_08.md).

Pass 09 adds **curved dashboard mouldings** and **driver lounge trim/speakers** kits (fourteen total). Dashboard moulding replacement leaves its working electronics/controls mounted. The mirror kit now uses roof-hung fold/aim/heater assemblies; gold covers belong to the grounded running-gear kit. Driver-deck glass is removed from both entry-guard and partition assemblies, retaining the protective middle-entry screens. [References, functionality and validation](research/coach_driver_lounge_09.md).

### Driver systems / pass 10

The Explore coach gains an adjustable air-seat/steering station and attached stalks; supported leather door keys; brake/entry/gear inhibits; dynamic simulated instruments; independent lighting circuits; Wi-Fi/HVAC equipment controls; an assembled complete interior and slow 90-second interior/exterior camera tours. Real passenger video accepts a local file or direct browser-playable CORS URL, synchronized through one player with explicit Play and opt-in audio. Fourteen manufacture-first replacement kits, 55 passengers plus driver, eight tyres and one middle passenger entry remain unchanged. See [experience guide](COACH_EXPERIENCE.md) and [research/implementation](research/coach_driver_systems_10.md).

The driver-access follow-up adds a real hinged driver door and matching body/glazing aperture, with attached leather card/controls and park/neutral interlocks. It does not add a second passenger entry. Replacement deck/partition trim preserves the opening; the fourteen-kit workflow is retained.

Coach showcase pass 11 adds door-linked driver steps, opt-in instrumental music and vehicle effects, assembled interior/exterior tours, rounded rear screen/glass and a sealed lower engine apron/belly. Driving gets damped coach body response, frame-independent controls and once-per-snapshot sound effects; see [experience guide](COACH_EXPERIENCE.md).

Pass 12 reuses the assembled coach in the main Nairobi driving scene through `tools/coach_drive.js`. It consumes authoritative driving telemetry without advancing any manufacturing state. Driver stairs are a recessed well with a hinge-attached lower plug, shared between yard and city; no new kit or saved-data format is introduced.

Pass 13 makes the current garage assembly the sole live fleet source: yard, parked terminal coach and city driver share `buildCurrentVehicle`, and garage/city use `AuraCoachSystems` audio. Old live vehicle/world selectors and mixed generic parts/sound fallbacks are retired. Historical part studies and simulation fixtures remain offline/reference-only; Production gates, saved progress and lots are unchanged.


Pass 14 keeps the factory unmirrored and explicitly LHD (driver left / middle passenger entrance right) regardless of road traffic side. Garage steering is a visible ±450° rim/±29.6° nominal front-wheel bench test with independent seat/column adjustment; it cannot drive the exhibit. Door closure interlocks follow the physical animation. The city still uses the existing authoritative C++ tyre/brake/drivetrain model, with explicit direction selection and neutral free-rev corrections—not a wholesale physics replacement. Historical fixtures remain offline and no lot/save schema changes are required.

Pass 16 changes road contact/input response and audio, not factory gates or saved lots. The current factory revision is `assembled-coach-v16`; the visual handwheel has ±180° hard stops, while front road-wheel steering retains the configured nominal ±29.6° Ackermann geometry. Fixed LHD, 55 passenger places plus driver, eight tyres and fourteen replacement kits are unchanged.

## Scania / Irizar adjacent wing (development 03)

`/scania` opens a separate local visual production order beside the existing Mercedes coach yard. `/workshop?site=scania` renders the same wing in the shared yard; Campus overview shows the brand-separated plots. The Scania catalogue covers 22 component/kit categories, with required quantities, geometry checks, installed dependencies and a progressive assembly bay. Passenger seating is **22 manufactured double modules + one rear triple bench = 47 provisional places**, plus driver, not a single-seat product line.

This order uses only `aura.scania.irizar.factory.v1`. It does not reuse or overwrite Mercedes evidence, C++ certification, saved lots or career state, and it does not release a road-driveable Scania. Mercedes car/truck and other-brand sites are reserved expansion plots, not implemented vehicle lines. See [Scania workflow](SCANIA_IRIZAR.md) and [sources/design decisions](research/scania_irizar_manufacturing_03.md).

The large-coach revision uses an i8-class 14.98 m envelope with selected 500 hp DC13 / 12-speed Opticruise reference specification, 315/80 R22.5 reference wheels, raised roof crown, custom split glass and coordinated Scania finish choices. Double modules have aisle-only rests; the custom rear triple has end rests, with no centre arms. Revision `irizar-factory-v2` invalidates previous geometry-check evidence without touching Mercedes storage. See the Scania research note for sourced values versus project assumptions.

### Scania finishing kits (development 05)

Development 05 order: **25 kits**, revision `irizar-factory-v3`. Manufacture the sculpted rear cap, rear LED harness and tailored interior trim independently before checking/installing them. The mirror kit now has curved swan-neck roof arms, larger aerodynamic housings and main/wide-angle convex glass. All seat palettes use dark grain leather, not white/ivory. A rear harness bench test becomes available after manufacture; it changes the reference sample only, not fitted stock. Rear-light and interior-control tests remain visual, not physical compliance checks.

### Scania comfort/deck/cockpit revision (development 06)

The existing double/triple upholstery, deck and cockpit kits now use reference-informed contoured seat volumes, bounded headrest/recline inspection, a recessed anti-slip driver deck and continuous curved dashboard with day/night HMI demo. Manufacture the batch before using the new seat-sample sliders or cockpit day/night bench test. These sample mechanisms do not install stock or change the fitted coach. Kit count stays 25; order revision is `irizar-factory-v4` so stale geometry/QC evidence is rejected.

### Scania body-fit, cameras and surface finishing (development 07)

Current order: **26 kits**, revision **`irizar-factory-v5`**. The new four-camera visibility kit requires installed body skins and air/electrical systems. Its four mounted pods and simulated mounted-view definitions share the same model as coach inspection. Reworked glazing/wipers, curved mirrors, sealed plug/swing entry, continuous filleted roof/rear lip and carpeted/polished deck remain separately manufactured existing kits. Updated geometry/QC evidence requires a fresh order; previous `v4` and earlier orders are rejected, without changing Mercedes saves. `/scania-coach` provides a four-view camera selector; it is a 3D simulation, not recording or a live external video service. See [development 07 details](SCANIA_IRIZAR.md#body-fit-and-finishing-revision-07).

### Scania layered lighting / interior-tour revision (development 08)

Still **26 kit categories**, order **`irizar-factory-v6`**. Existing trim, lighting, glazing, entry, cockpit, fascia and body-side kits gain the new leather ceiling, traversing curtains, outlets, layered/perimeter lights, framed side partition, connected stairs and outer headlamp lenses. Lighting now requires body skins as well as deck/electrical installation; revised interior trim also requires electrical systems. Coach inspection has a six-stop enclosed tour and live mirror rendering with quality options; distant reference benches remain static. Earlier `v5` geometry/QC saves are rejected rather than silently transferred. [Research and implementation](research/scania_lighting_tour_08.md). Mercedes storage and the 47-place grouped seating layout are unchanged.

### Scania cockpit / closed-floor revision (09)

26 kit categories, order **`irizar-factory-v7`**. The re-lofted dashboard, multifunction steering controls and tilt belong to the cockpit kit; insulated undersides, closed footwell liners/bulkheads and forward infills belong to the deck kit. Geometry/QC from prior revisions is rejected. The inspector keeps the shell assembled for interior presets and adds dedicated floor/underside cameras. [Research and fit checks](research/scania_cockpit_floor_09.md).

### Scania touch deck / entry automation / speaker revision (10)

Still 26 kit categories, order **`irizar-factory-v8`**. Additional console keys and microphone cradle belong to `cockpit`, the door station/call bezel to `entry`, and eighteen fitted speaker models to `interior_trim`. Samples and installed parts use the same builders. Parked automation and opt-in local audio are inspection features, not CAN/door certification or stock installation shortcuts. [Research and controls](research/scania_smart_controls_10.md).

### Driver / steering revision (11)

Order **`irizar-factory-v9`** invalidates prior geometry/QC snapshots. The original posed driver and telescopic steering refinements belong to `cockpit`, not a new kit or passenger place. Still 26 categories / 47 passenger places, no Mercedes runtime registration. [Driver and steering details](research/scania_driver_steering_11.md).

### Human texture / design revision (12)

Geometry **`irizar-study-v12`**, order **`irizar-factory-v10`**: anatomical head/eyes and local skin albedos plus a shaped uniform remain within `cockpit`. Still 26 categories / 47 passenger places; no extra character kit or Mercedes registration. Old geometry/QC evidence is invalidated. [Research and licensed asset provenance](research/scania_human_texture_12.md).
