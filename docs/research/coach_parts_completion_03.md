# Coach parts and finish expansion — pass 03

6 December 2026. This pass continues the existing Production garage; it does not introduce a second manufacturing workflow. It extends [pass 02](garage_sample_refinement_02.md) with 24 inspection entries and 19 showroom samples. The stored manufacturer-reference ledger, 55-seat M/3 plan, axle datums, bulk/saved-lot accounting and production gates are unchanged.

## Changes and where to inspect them

| Production entry | Added/refined detail | Evidence / limitations |
|---|---|---|
| Front fascia | Existing crowned bumper and shaped grille retained; fog lenses, tow-cover markers, sensor markers, lower lip, linked twin wipers | Supplied front-fascia photo 1 establishes visual cues only. Sensor markers are not working detection systems. |
| Windscreen | Shared curved split panes, UVs, narrow black frit bands and seals | The split remains the earlier original study, **not verified Tourismo glazing**. No glass thickness, optical quality, breakage, homologation or seal fit validated. |
| Wipers (new direct entry) | Spindles, arms, parallel links, carriers, rubber edges and washer-nozzle markers; parked/swept display toggle | Front photos show twin arms. Geometry is original; poses do not validate contact, swept/washed areas, washer plumbing or visibility. Existing driving-client wiper handles remain exposed. |
| Rear (new direct entry) | Rounded lower valance, rear shell/cap, visible louvre slats/shadow, hatch seams/latch, segmented lamps, lens ribs, reflectors and plate lamps | Supplied rear-lamp photo 1 is a detached marked lamp, with unverified fit/generation. It is **not** a full rear-body blueprint. |
| Lower luggage bay (new direct entry) | Under-deck compartment cutaway with floor/ceiling/bulkheads, top-hinged hatches, seals, handles, thresholds, tie rings and internal lamp markers; open/close display toggle | Generic original lower-body packaging, distinct from the already-present overhead luggage racks. The photo catalogue does not establish internal dimensions. No luggage litres, load rating, gas-strut mechanism, accessibility, locks or door clearances validated. |
| Wheels/tyres | Hollow lathed tyre section instead of a solid cylinder, tread groove inlays, sidewall ribs, commercial dished annulus with ten real ventilation openings, bead lips, hub cap, hex nuts and valve | Supplied commercial wheel photo shows ventilation apertures/dish and ribbed tread. Nominal radius retained; no branding copied. Stud/vent count, rim width/bead interface, pressure/load rating and loaded rolling radius are illustrative. |
| Engine | External sump, fuel rail and six injector-line markers, pulley/belt spans, filter canisters, isolated feet | Generic inline-six construction. The catalogue's `mercedes-om470-bus-coach-engine-rear-com-1.png` is visibly a **CLAAS OM470/471 LA service-page extract**, not verified coach CAD. Its printed maintenance steps were not performed or incorporated as instructions. Filename is not proof of a Tourismo configuration. No internals, valid accessory routing or service procedure supplied. |
| Transmission | New detached external casing, ribs, bell housing/bolt markers, output flange/shaft, selector module and mounts | Replaces the prior bench-only inspection target, not the existing dyno prop. Original external study, **not a GO 250 reproduction**, cutaway gear train or shift simulation. |
| Wiring/pneumatics | New detached distribution-box/loom sample with branches, connector latches/clips and sample air tubes/unions | Replaces the prior bench-only inspection target. Not an actual wiring diagram, fuse schedule, EBS circuit, pressure-rated fitting or line-routing plan. |
| Floor/finish | Satin brown floor-look surfaces, fine plank joints, metal edge strips and seat-track markers | Original procedural finish. Existing 1.370 m aisle / 0.150 m platform rise remain intact. No claimed real wood species, coating, slip/fire performance or seat anchorage strength. |
| Driver deck | Warm original inlay, thumb grips and pedal study, in addition to prior hood, controls, cup recess, side console and wheel keys | Generic layout, not confirmed Basic/Comfort/MBUX. Existing steering handle preserved. |
| Interior lights | Speaker-slot details added to batched rack/service pods | Supplied saloon/rack images remain appearance references. No new dynamic lights or photometry claims. |
| Passenger screens | Static original Aura welcome card and status LED, coherent housing/face hinge | Canvas card safely falls back under Node/unavailable canvas. **Not live journey information**, certified signage or a media player. |
| Doors | Hinge covers, request-button marker and threshold brush added to prior glazed leaf, seals/drive/stepwell | Nominal 770 mm leaf datum remains, not a measured clear aperture or accessibility claim. |
| Cabin finish (new direct entry) | Leather-look lower side panels, warm original decorative bands, curtain folds/rails, headliner/access panel and ambient strips | Generic cabin finish sample; supplied saloon photos provide context. Materials, flame resistance, attachment strength and emergency-egress compliance unverified. |
| Side lights (new direct entry) | Horizontal amber marker lenses and dark backing gaskets | Short sample, not an approved lamp count/spacing/homologation scheme. |
| Side styling | Narrow original warm accent and lower rub strip | No copied operator livery, logos, skin templates, watermarks or contact details. |

## Assembled display and shared builders

The M/3 showroom coach now uses thin side shells with actual wheel-arch cutouts and a lower luggage aperture rather than one solid rectangular skirt. A closed generic luggage unit occupies the illustrative under-deck opening. The detached unit opens for inspection. This does not validate packaging/interference or luggage capacity. Other brand displays keep their existing body construction.

Shared fascia, rear, wheel, engine, wiper, cockpit and side-detail builders also serve existing callers. The new detached trim, harness and transmission samples are **not** automatically installed as operational systems in the driving client. The assembled showroom is a simplified body display, not a complete 55-seat fitted interior. The floor remains a short datum/finish sample, not a full-coach floor plan. No claim that every coach fastener, hose, enclosure, legal feature or mechanism is complete.

## Workflow and performance

- Same Production panel, manufacturing step order, QC/checklist gates and saved lots.
- Five additional entries: rear, lower luggage, wipers, side lights and cabin finish.
- Transmission and harness entries now inspect original detached external/routing studies, rather than bench props. They are still not OEM-validated assemblies.
- Existing gallery expands to 19 plinths in a dynamically sized hall. Bases compensate for negative local extents so tyres, consoles, monitor faces and cooling details clear the plinth.
- All showroom selections use stable close-ups; overview restores panels/labels/rotation.
- Wiper and luggage pose controls change only display transforms; manufacturing/garage/lot state is unaffected.
- Floor and frit details are batched by material using the existing helper. Mesh budgets remain bounded, without extra dynamic lights, image downloads or copied textures.

## Reference rights and verification limits

Original files and marks are retained. Rights to reference photos are unverified; clear rights before redistribution. Pictures establish visual cues, not dimensions, part identity, tolerances, mechanical interfaces or approvals. Manufacturer data remains in `data/manufacturing/reference_specs.json` with its separate provenance. The illustrative QC torque values are not OEM service instructions.

## Verification

Executed on this branch:

- Preview C++ target configured and built successfully, including `/parts-completion-notes`; the route was exercised live.
- `coach_completion_tests.js`: passed. Covers actual rim ventilation apertures using ray intersections, hollow casing, bounded nominal tyre radius, body/luggage/arch openings, lower-bay placement, wiper handles, engine/rear/trim details, floor datums, external transmission/harness semantics and finite bounded geometry.
- Existing `vehicle_parts_tests`, `engineer_yard_tests`, `parts_refinement_tests`, `sample_parts_refinement_tests`, `bulk_parts_tests`, `bulk_lots_tests`, `ui_tests` and `ui_bundle_tests`: passed. Catalogue/list assertions intentionally updated for the added studies; geometry budgets and manufacturing gates retained.
- `npm run typecheck` and `git diff --check`: passed.
- Final `coach_completion_browser_smoke.cjs`: passed (229 s with selected fresh screenshots). All 24 entries / 19 plinths, readable static monitor textures, procedural floor texture, above-plinth bounds, keyboard/reversible luggage and wiper poses, live evidence notes, overview restoration, mobile layout and unchanged garage/production/lot state verified. A previous screenshot-heavy run completed assertions but hit its wrapper limit during teardown; a subsequent no-screenshot run and final selected-screenshot run both exited successfully.
- Existing `production_parts_browser_smoke.cjs` (now 24 targets) and eight-target `sample_parts_refinement_browser_smoke.cjs`: both passed again after the final geometry/angle changes (133 s combined with the Node regression commands).
- Reviewed screenshots of front, wheels, luggage, rear, floor, engine, trim, monitors and transmission. Corrected hidden lower extents, open-bay viewing angle, floating rear cap, vent orientation, gearbox bolt/bell relationship and overly dark screen materials. Captures remain under ignored `.cache/coach-completion/`, not committed assets.
- No new full C++ unit-suite or full driving-client road test run in this visual/route pass. Driving-client shared handles are covered by existing catalogue tests; that is not a substitute for vehicle validation.

Live preview remains open on port 8080, starting in the workshop. No commit or push performed.
