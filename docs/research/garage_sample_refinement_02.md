# Supplied-sample production refinement — pass 02

6 December 2026. Builds on [pass 01](garage_parts_refinement_01.md) in the **existing** Production list and shared procedural builders. This is a visual-model refinement, not a validated coach design, OEM CAD, service manual, or approval certificate.

## Evidence applied

| Local evidence | Observed / stored information | Implementation and limits |
|---|---|---|
| `assets/reference_blueprints/10_mercedes_tourismo_teal_red_piping_seats.jpg` | Teal seat centres, dark wings, red piping, belts | Teal leather-look insert material and two red back-panel piping lines, preserving rounded cushions, stitch geometry, belt study, tray and original seat envelope. Photo does not establish upholstery material, Kiel identity or belt performance. |
| `assets/reference_blueprints/parts/mercedes_tourismo/mercedes-benz-tourismo-coach-cockpit-dri-1.jpg` | Two-spoke wheel with controls, raised instrument hood, round vents, grouped side switches and cup recess | Original dashboard now includes side console, ten switch markers, cup rim/recess and six wheel keys. Previous hood, static screens, vents, climate controls and USB recesses retained. Switch functions and exact fit unknown; no claim of Basic/Comfort/MBUX reproduction. |
| `assets/reference_blueprints/34_coach_roof_racks_lights.jpg` and `09_executive_blue_saloon_racks_and_monitor.jpg` | Rack shelves/front lips/supports, overhead passenger vents/reading units, ceiling light lines and front monitor | Twin shelves/lips/supports, service pods with paired vent rings/vanes and call-key markers accompany existing diffused light rails/reading lamps. Three generic monitors now share housing/face tilt through a parent hinge and cross-pin. Number/spacing of units, lighting output and monitor quantity are illustrative, not a 55-seat service-unit BOM. |
| `assets/reference_blueprints/32_coach_open_door_entry.jpg` | Glazed door, seals, grab rail and entry treads | Existing door gains a sectioned three-tread stepwell, anti-slip surfaces, nosings, step lamps and grab rails behind the leaf. Tread dimensions, emergency operation and accessibility are unverified. |
| `data/manufacturing/reference_specs.json`, Mercedes entry | 13.115 × 2.55 × 3.68 m envelope; front-drive 6.09 m, drive-tag 1.35 m; 295/80 R22.5 nominal diameter 1.0435 m; 55 seats; front door nominal 770 mm; electro-pneumatic disc brakes, independent front axle | Existing chassis datums preserved and tested against the stored data. Default door **leaf study** reduced from generic 1.3 m to 0.770 m nominal datum; this does not establish clear opening. Added dampers, EBS block markers, brake hoses, two air reservoirs/straps, battery box, harness trunks and rail gussets are generic packaging details, not dimensions/routing provided by the data. |

The chassis remains an illustrative twin-rail construction study, **not a measured Tourismo integral structure**. Attachment details, member sections, tank locations, line routing and suspension kinematics are not OEM information. Stored data is a reference ledger with its own source/market limitations; no values were changed here. In particular, 55 seats remains the plan; the separately researched maximum 59 is configuration-dependent, not automatically achieved by these seat models.

## Cooling and other parts

The cooling pack replaces its obscuring solid shroud with an open ring and adds a nine-blade static fan/hub, end tanks, hose stubs/clamps and isolated mounts. These are original generic construction details, **not derived dimensions from the supplied car engine-bay picture** or a verified OM 470 cooling circuit. No fan rotation, coolant simulation or thermal performance is implemented. Existing headlamp bowls/lenses/DRL/indicator/fins remain from pass 01, without validated photometry.

The supplied truck exploded/UV artwork, passenger-car engine/cluster photos, and operator skin layouts are not dimensional coach mechanical evidence. They have not been traced into structural geometry or repurposed as OEM drawings. No logos, watermarks, image pixels or operator liveries were copied into generated surfaces. Rights to the original reference photos remain unverified; original files and marks are retained. Clear rights before redistribution.

This pass does **not** complete every part. Framework, floor datum, windscreen, arch panel, fascia, engine, wheels and detached brakes retain earlier work. Gearbox and wiring/pneumatics entries remain explicitly labelled bench proxies, not detailed internals/circuits. No new management workflow, manufacturing rules, safety approvals or full-vehicle mechanism animation is implied.

## Integration / performance

- Same 19 Production entries, 12 showroom plinths, production gates, bulk planner and saved lots.
- Source links in the existing Production detail panel open supplied photos separately from external supplier context. `/reference-specs.json` serves the stored ledger; `/parts-reference-notes` serves this document.
- Chassis, lighting, screens, doors and cooling now use stable inspection close-ups, like seats/cockpit/headlamps; overview restores the labels and reference panels. The showroom lighting kit is a suspended 3.8 m section, while the shared builder still accepts full saloon lengths. Monitor and cooling-pack bases clear the plinth; default angles show screen faces and the fan side. Evidence links scroll into view in the existing panel.
- Added static rack geometry is batched by material; semantic feature counts survive in `userData.detailCounts`. At 9.5 m: 18 service pods, 36 vent rings, 18 call markers. These are sample spacing, not seating capacity. No extra dynamic lights, canvas dependencies or external assets were added.
- Chassis remains below 120 geometry objects; lighting below 60 at 9.5 m; cockpit below 80; entry/cooling below 50 each. Existing builder return shapes and cockpit steering handle remain intact.

## Validation

`tests/sample_parts_refinement_tests.js` checks local source-file existence, immutable Production sample links, stored axle/door datums, overrides, semantic feature counts, coherent monitor parenting, finite geometry/matrices, bounded mesh counts, and unchanged capacity/list sizes. It runs in CI alongside the previous parts tests. Browser coverage in `tests/sample_parts_refinement_browser_smoke.cjs` checks all eight refined inspections, live evidence URLs, overview restore, mobile containment and unchanged production/lot state. Test execution results are recorded after the browser review below.


### Executed results

- Preview C++ target rebuilt successfully with the two evidence routes.
- `sample_parts_refinement_tests`, previous `parts_refinement_tests`, `vehicle_parts_tests` and `engineer_yard_tests`: passed.
- `bulk_parts_tests`, `bulk_lots_tests`, `ui_tests`, `ui_bundle_tests` and `npm run typecheck`: passed.
- Final eight-inspection browser smoke after camera/plinth polish: passed (168 s). Covers sample links/images, JSON ledger, notes route, texture creation, geometry clearing the plinth, overview restore, mobile width and no progress/lot mutation. Browser screenshots reviewed; untracked captures remain in `.cache/sample-refinement/`, not a new production asset set.
- Existing 19-target Production browser smoke: passed (part of a 227 s combined browser run), including keyboard activation and proxy labelling.
- `git diff --check`: passed. No new C++ unit-suite run was needed for the static route/visual-builder pass; the preview target was compiled and the new routes exercised live.

The live preview remains open on port 8080; use **Production** to inspect the same parts in place. No commit or push performed.
