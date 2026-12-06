# Explore the coach

The workshop now has an interactive, assembled touring coach—not just individual parts on display plinths.

Latest: [Reference-led driver lounge — pass 09](research/coach_driver_lounge_09.md): rebuilt curved dashboard with grouped, clickable controls; no driver-deck glass; dark leather/cognac floor and trim; automatic animated passenger content and speakers; top-hung folding/adjustable/heated mirrors; gold nut covers and wrapped rear lower edges. The [pass-08 exterior fit](research/coach_exterior_fit_08.md) remains underneath this refinement.

## Play

Open the workshop and select **Explore coach** at the top right.

| Control | In-game action |
|---|---|
| Front detail / 3D badge | Inspect the continuous curved nose, tapered headlamps and raised, bevelled star badge |
| Roof / rear-top lighting | Steady, animated arrival or off for front/rear position lamps and side-roof/crown ribbons |
| Cockpit underside / Side exhaust | Inspect enclosed front belly and stair tub, or the heavy side-exit exhaust |
| Roof detail | Inspect the smooth graphite roof, curved front blend, pod, smoked inlays and continuous shoulders |
| Window curtains | Animated open/wrapped, halfway-open (default) and closed/privacy positions; no curtain crosses the doorway |
| Wheel-arch lights | Toggle six warm casing-following light guides independently |
| Smart boarding | Secure park, select N, kneel, open the middle entry and enable guide lighting; cabin display shows local readiness. Switch off to close and restore normal height |
| Exterior | Orbit the complete coach, with a clear backdrop |
| Driver’s seat | Sit behind the dashboard and steering wheel; the driver-seat mesh hides to keep the view clear; the control panel moves left on desktop |
| Complete driver cab | Diagonal view of the dedicated driver chair, fitted console, steering and pedals |
| Rear lounge bench | Inspect the single full-width continuous rear seat |
| Air suspension / body level | Normal, raised/lowered, front-low, rear-up, combined rake, passenger-side kneeling or manual front/rear heights |
| Suspension bounce test | Apply an impulse and watch the spring/damper body settle while tyres remain grounded |
| Full driver deck | Inspect the continuous curved dash, shaded digital binnacle, right media console, inlaid floor, dark/cognac leather and working tactile controls |
| Passenger media | Auto non-repeating scene rotation, or scenic / route preview / lounge / safety; screens-off pauses content |
| Instrument page | Driving overview, climate/media, nominal tyre-pressure/service demo and parking surround schematic |
| Roof mirrors | Fold/unfold the top-hung arms, adjust main-glass angle and toggle heater indicators |
| PA / attention chime | Nine-second passenger-screen banner; a chime plays only with opt-in sound, volume and mute respected |
| Reading lights / Cabin mood | Reading lenses under the cabin master; warm, soft and night-rest fill intensity |
| Retarder | Cycle local demonstration levels 0–3 on the instrument display |
| Pneumatic middle-door lever | Actual clickable 3D entry lever, separate from the R/N/D transmission selector |
| Rear / engine | Inspect the rear screen, LED lamps and opening central service hatch |
| Manufacture → bench inspect → assemble | Create one of fourteen detached finishing kits, inspect it, then fit that same geometry; fitted revision increments without changing Production or saved lots |
| Underbody / exhaust | Low inspection view of rails, crossmembers, tanks, battery enclosure, air lines and exhaust; open belly guards and use Cutaway for visibility |
| Entry ribbons / Open belly guards | Independently switch the illuminated entry nosings/jambs or expose underfloor systems |
| Wheel touch keys | Twelve clickable illuminated keys for volume/mute, lights, door, wipers, screens, cluster page, local phone/horn indicators |
| Dual drive tyres | Low-angle close-up of the actual paired drive tyres |
| Dashboard input | Choose touch or physical presentation; 3D rockers/rotaries remain clickable in both modes |
| Open drawers | Slide out two open-top cockpit drawers |
| Gear / Parking brake / Service brake | Animate levers, show R/N/D, reversing lamps and service-brake lighting; vehicle stays stationary |
| Engine access | Lift the rear service hatch without hiding the bumper and upper rear |
| Temperature / Fan / Audio level | Change the displayed climate setpoint, fan level and opt-in idle audio level |
| 3D cockpit controls | In Driver’s seat/Full driver deck/Complete driver cab, tap wheel keys, climate keys, screen tiles or physical rockers/knobs; tap key, levers or drawer fronts |
| Walk the aisle | Enter the furnished passenger cabin |
| W / S or aisle slider | Move along the passenger aisle |
| Drag / scroll | Adjust the view and zoom |
| Luggage bay | Focus the lower-body luggage compartment |
| Middle door / Middle entry view | Open the single central passenger door; inspect five lit steps, handrails and a clear passage |
| Luggage hatches | Smoothly open/close both lower luggage doors |
| Wipers / Wiper speed / Wash + wipe | Linked pantograph sweep, intermittent/low/high, timed washer jets and cycle-completing park |
| Headlights | Illuminate the headlamp lenses and enable two ground-directed spotlights |
| Cabin lights | Switch the overhead/ambient emission and cabin fill light independently |
| Hazards | Blink the front and rear indicator lamps while the side markers remain steady |
| Deploy screens | Fold the three passenger monitors down or stow them overhead |
| Cutaway view | Remove the exterior roof, glazing, window frames and lower shells to inspect the interior |
| Engine idle | Animate engine vibration and accessory pulleys; the cluster changes between 0 and 650 rpm |
| Idle sound | Optional synthesized engine hum; starts only after opting in and mutes when leaving exploration |
| Steering slider | Turn the steering wheel and both front road wheels |
| Night shift | Use the existing night mode to see the lights |
| Back to yard / Escape | Return to the workshop; regular panels, markers and scene visibility are restored |

## Cabin and presentation

- **55 passenger places plus a separate dedicated driver chair**: 25 paired units in cognac quilted upholstery with charcoal bolsters, belts, armrests and back trays, plus one continuous five-place rear bench.
- Thirteen main row stations hold 50 places, with the two right-side places at the middle entrance omitted; shared two-seat bases replace isolated seat mounts. One uninterrupted rear cushion/back/headroll provides the final five places.
- Driver floor at 0.98 m, passenger aisle at 1.37 m and passenger platforms at 1.52 m; patterned carpet beneath the seats and along the aisle, illuminated carpet edges, quilted leather walls, curtains, decorated headliner and window/roof-edge trim.
- Passenger service units with overhead luggage racks, reading lights and vents.
- Three monitors face down the saloon, sharing a reusable animated texture with scenic, journey-preview, lounge and safety programmes plus PA overlays.
- Eight road tyres: two front, four on the dual drive axle and two tag; axle beams, differential, air springs, engine and external gearbox.
- Glass/metal shields protect seats beside the middle entry. Driver-deck glazing has been removed; low leather bulkheads flank the open cockpit aisle. The door has a solid lower panel and dark upper glazing, with an external handle and entry identification.
- A reference-led curved dark dashboard, hooded instruments and integrated right media console, eight rockers, rotary controls, eight technology keys, opening drawers, independent gear/brake/door levers, microphone, sockets and stitched steering. The parked speed remains zero; engine-idle state drives the displayed rpm.
- A lower frame cradle keeps the playable luggage compartment clear of the inspection model’s intersecting crossmembers and oversized external tank props.

The existing Mercedes showcase coach is enhanced in place; there is no second copy to manage and no replacement production workflow. Exploration temporarily hides distant workshop geometry/markers to focus on the coach, then restores previous visibility on exit.

## Implementation

`AuraVehicleParts.buildCoachExperience(THREE)` returns the assembled group, interactive handles, an independent state getter/setter and an elapsed-time animation update function. It wraps the existing display builder and shares the parts catalogue.

The 50 paired passenger places use **33 instanced component batches**, each retaining 55 logical slots with the rear five hidden; a single continuous bench supplies the final five places. This avoids 55 separate high-detail hierarchies and avoids double-counting rear seats. The instance template uses lower tessellation; the detached seat close-up retains its existing quality. There are fewer than 850 geometry-bearing objects in the interactive coach. Lighting adds two non-shadow-casting headlight spots and one cabin point light.

Door/hatch/monitor motion uses exponential interpolation. Wipers and hazard flashing use elapsed time, with bounded deltas after background pauses. Steering is clamped. State snapshots are copies; invalid controls are rejected. Dashboard textures redraw only when their displayed state changes. Passenger media reuses one canvas texture, capped at five simulation updates per second with bounded non-repeating programme history. Pantograph blades stay parallel as their paired arms rotate; switching off completes the current cycle before parking. Audio uses local Web Audio oscillators, a low-pass filter and a ramped gain; nothing is downloaded or autoplayed.

The controls and cameras are integrated into `tools/engineer_yard.html`. The **24-part Production list, 19 showroom studies, manufacturing gates, garage progress and saved lots remain unchanged** by exploration.

This is a stationary interactive game coach. W/S moves the camera along the aisle, not the vehicle. It does not replace the existing driving simulator, implement collision-based pedestrian walking, stream live route data, or simulate engine/drivetrain dynamics in the workshop. The idle sound is procedural, not a recorded OM 470 sound pack.

## Current finish and suspension

The vehicle now uses an obsidian/champagne/cognac palette rather than blue. The front has a rounded fascia and lower chin, two curved tinted windscreen panes with a central seal, a 240 mm shorter nose and tapered three-pointed-star badge. The middle door is a rounded bonded-glass leaf. Front/middle/rear roof crowns and light ribbons, a raised curved rear spoiler treatment and a real rear window aperture complete the exterior refinement.

A six-support spring/damper model moves the sprung body in heave, pitch and roll independently of the grounded wheels. Height controls and a bounce test are playable in the workshop. Front wheels use unequal inside/outside steering angles, with a counter-steered tag. This stationary suspension model does not replace the city driving physics. Camera anchors follow the body when viewing the interior.

## Research

[Reference-led driver lounge — pass 09](research/coach_driver_lounge_09.md) records the reviewed dashboard photographs, manufacturer cockpit and mirror-system references, new floor/leather/controls/media/speakers, roof-mounted mirror logic, gold hardware, rear-wrap details and local-tech boundaries. It explicitly supersedes earlier driver-glass and lower-mirror styling.

[Continuous styling and smart boarding — pass 07](research/coach_continuous_styling_07.md) records the unified nose/headlamps, raised badge, dark glazing, roof/rear consistency, protected solid-bottom entry, animated curtains, wheel-arch lights and transport-tech additions.

[Manufactured finishing kits — pass 06](research/coach_manufactured_finishing_06.md) documents the manufacture-before-fit bench, engine/exhaust/underbody kits, split tinted screen, inward wipers, styled rear lamps, touch steering/climate keys, partition, entry lighting and roof inserts. It supersedes pass 05’s single-pane choice.

[Luxury seating, driver cab and suspension — pass 05](research/coach_luxury_seating_and_suspension_05.md) records the paired-seat/continuous-bench choices, black/warm palette, current glazing and roof styling, suspension equations and sourced versus custom details.


[Driver deck, dual tyres and wiper research — pass 04](research/coach_driver_deck_and_wipers_04.md) records the official dashboard equipment, manufacturer pantograph reference, custom layout choices, floor elevations and animation behavior.

## Verification

- `node tests/coach_finishing_tests.js`: detached manufacture/assembly, actual replacement/disposal, controls, split glazing/opposed wipe, lamp state and bounded geometry.
- `tests/coach_finishing_browser_smoke.cjs`: real UI manufacture/inspect/assemble for seven kits, actual canvas wheel-key click and unchanged Production/saved lots.

- `node tests/coach_experience_tests.js`: 55 seat transforms and instancing, state validation/copying, smooth/reversible controls, parked wipers, flashing hazards, steering, lighting, screen hinges, finite animation and bounded geometry.
- `tests/coach_experience_browser_smoke.cjs`: all ten views, keyboard and slider movement, animated controls, driver-seat visibility, day/night lighting, mobile controls, exit/return to part inspection and no progress/lot mutation.
- Existing catalogue, garage, parts-refinement, bulk planner, saved-lot and UI regressions are retained.

### Executed results

- New `coach_experience_tests.js`: passed; also added to CI. The original pass measured 725 geometry-bearing objects. The richer pass remains below the same 850-object limit through additional static batching; current counts are checked by the Node suite.
- Existing completion/catalogue/garage/refinement/bulk/saved-lot unit tests: passed. UI and UI-bundle tests, TypeScript typecheck and whitespace checks passed.
- Final interactive browser smoke: passed. Verified eight views, 55 seats, smooth door/hatch controls, changing wipers, steering, lighting/screens/cutaway, W/S and slider movement, mobile containment/usable exit, and return to Production without progress/lot mutation.
- Existing 24-target Production browser regression passed afterwards (300 seconds combined with the screenshot-bearing interactive smoke).
- Reviewed exterior, luggage, driver, saloon, cutaway and night captures. Fixed low-FPS animation timing, overhead visor placement, driver-seat obstruction, mobile navigation interception, intersecting baggage props and overly high-detail seat instances. Distant workshop objects and markers are hidden only while exploring.
- Idle audio is opt-in, muted on exit/backgrounding, and has browser-unavailable fallback handling. No acoustic fidelity comparison or human listening test was performed; it is a simple synthesized idle effect.
- The existing preview server remains open on port 8080. Browser screenshots are local ignored captures in `.cache/coach-experience/`, not new game assets. No commit or push performed.

### Pass 04 — driver deck, dual tyres and working wipers (6 December 2026)

- **Completed:** touch/physical input modes, eight live rockers, three rotary controls, two sliding open-top drawers, clickable key/gear/parking lever, sockets and stitched leather-look wheel/console.
- **Completed:** eight real road tyres with four on the drive axle, running-gear detail, single clear middle entrance with five lit steps, 55-seat revised layout and lower driver floor.
- **Completed:** installed engine/external gearbox, opening rear service hatch, Nairobi rear display, upper/segmented/reverse/brake lighting, original exterior roof ribbons and matching ceiling inlays.
- **Completed:** parallel four-bar wipers, low/high/intermittent, timed washer spray and complete-cycle park.
- **Node:** experience suite plus nine catalogue/completion/yard/refinement/bulk/lot/UI regression suites passed. TypeScript typecheck, inline-script syntax and whitespace checks passed.
- **Final browser:** expanded eight-view experience suite passed, including actual projected 3D rocker/touchscreen pointer clicks, climate/fan/audio controls, drawers, gear selection, service access, washer, mobile navigation and no progress/lot mutation. Existing 24-target Production browser suite passed in the same final run (534 seconds combined).
- **Budget:** 823 geometry-bearing objects in the headless model, below the original 850 limit; 55 passenger instances in each seat-component batch. Browser-only canvas labels add a small amount of geometry. Static batching includes radiator, gearbox, roof art, inner-wheel hardware and fixed console pieces.
- Reviewed final driver/deck, rear service-bay, middle-entry and dual-tyre screenshots. Preview remains live on port 8080; captures are ignored local files under `.cache/coach-realism-final/`. No commit or push performed.


### Pass 05 — continuous bench, luxury finish and suspension

- Replaced five separate rear seats with one full-width continuous cushion/back/headroll; retained 55 passenger places using 25 paired units plus the five-place bench.
- Added patterned carpet, warm ribbon lighting, cognac quilting, seat emblems, matching cabin leather and a fitted dedicated driver chair/cab. Driver-deck lateral bounds are tested inside the body.
- Rebuilt the experience fascia and windscreen, improved the glazed middle door, added a real rear window and raised curved rear crown, and decorated front/middle/rear roof sections. Black/champagne replaces blue.
- Added grounded-wheel, six-support spring/damper suspension: raise/lower, front-low/rear-up, kneeling, manual axle-height settings and bounce settling; added Ackermann-style front angles and counter-steered tag.
- **Verified:** eleven Node suites, typecheck, inline JavaScript syntax and whitespace checks passed. Expanded ten-view experience browser smoke and 24-target Production browser smoke passed (570 seconds combined). Focused final cab/bench camera review passed.
- **Budget:** 716 geometry-bearing objects headlessly, below the same 850 limit; static batching offsets the richer cabin/suspension. Preview remains live on port 8080. No commit or push performed.

### Pass 06 final verification — 6 December 2026

- All **12 targeted Node suites passed**: finishing, experience, luxury/suspension, completion, vehicle catalogue, engineer yard, parts refinement, sample refinement, bulk parts, saved lots, UI and UI bundle.
- TypeScript typecheck, extracted inline-script syntax check and `git diff --check`: passed.
- Existing full experience browser regression: passed after the finishing changes, including driver/touch/physical inputs, ride-height/bounce controls, mobile and unchanged saved state.
- New finishing browser regression: passed twice, including the final screenshot-bearing run. All seven kits were manufactured and assembled using the real UI, and a real canvas tap operated the steering mute key. No browser page errors.
- Final existing Production browser regression: passed for all 24 inspection targets, keyboard/mobile interaction and unchanged progress.
- Reviewed final captures in ignored `.cache/coach-finishing-06-final/`: engine/exhaust bench, unobstructed full dashboard, underfloor systems, rear lamps/service hatch, lit middle entry and split-screen/shortened-front exterior. The partition remains visible in the complete-cab view but is hidden in close Driver/Deck views to avoid blocking the controls.
- Node geometry count: **781**, below the 850-object limit. Existing 55 passenger places, eight tyres, single middle door and bounded driver-cab width retained.
- Preview `/workshop?panel=production` on port 8080 returned HTTP 200. No new C++ rebuild/full road-driving test was required or performed in this JavaScript finishing pass. Changes remain on the current working branch; no commit/push performed.

### Pass 07 final verification — 6 December 2026

- **13 targeted Node suites passed**: continuity, finishing, experience, luxury/suspension, completion, catalogue, yard, both refinement suites, bulk parts, saved lots, UI and UI bundle. The finishing suite now exercises all nine manufactured kits. TypeScript, inline-script syntax and whitespace checks passed.
- **New continuity browser suite passed**: front/roof/rear/cab/entry views; wrapped/half/closed curtain controls and animation; arch-light toggle; Smart boarding/door/kneeling/UI state; manufacture-before-fit for shields/divider and curtains; mobile and unchanged Production/garage/saved lots.
- **Existing full experience browser suite passed**: touch/physical/canvas controls, drawers/gear/wipers/screens, seating, grounded-wheel suspension, ride modes/bounce, mobile, exit restoration and unchanged progress.
- **Existing 24-target Production browser regression passed**: inspection targets, labels, keyboard/mobile behaviour and unchanged progress.
- Final roof/cab/rear visual-review smoke passed without page errors. Reviewed final images of curved grille/headlamps/raised badge, curtain states, protected solid-bottom entry, conformal smoked roof inserts, unobstructed cab with translucent divider and the sealed rear service surround. Captures remain in ignored `.cache/coach-continuity-07-final/`.
- Review corrected cap triangles cutting through the curved grille, a roof-front seam, buried roof inlays, an overly close status display and gaps around the rear hatch. An initial full-resolution software-rendered roof screenshot timed out; the successful screenshot review explicitly used a reduced render pixel ratio. The existing full experience/Production browser regressions used their normal settings. No claim of hardware FPS measurement is made.
- Final Node model: **808 geometry-bearing objects**, approximately **586,000 stored vertices**, nine finishing kits, 55 passenger places, eight tyres, one middle door. Existing 850-object budget retained.
- Preview remains live on port 8080 at `/workshop?panel=production`. No C++ rebuild/road-driving test was needed or performed for these experience-only JavaScript changes. No commit or push performed.

### Final verification — exterior fit pass 08

- **14 targeted Node suites passed**, including the new exact-glazing-seam/opaque-closure/wheel-hardware test; TypeScript, inline JavaScript syntax and `git diff --check` passed.
- New exterior browser smoke passed: live three-mode roof animation, both new inspection views, twelve manufacture selections, actual manufacture/assembly of enclosure/mirrors/running gear, three browser-generated name decals, mobile layout and unchanged garage/Production/lots.
- Full experience browser regression passed, including real 3D switch/touch interaction, wipers, doors/drawers/hatch, steering, suspension/bounce/settling, cabin lighting/screens, mobile and unchanged saved state.
- Production browser regression passed all **24 part targets**, keyboard/mobile checks and unchanged progress.
- An initial concurrent full-resolution software-browser run timed out waiting for a button to become stable. The successful full experience/Production rerun used opt-in `AURA_SOFTWARE_REVIEW=1` (reduced renderer pixel ratio and longer action wait); assertions and production UI behaviour were not bypassed. No hardware frame-rate claim is made.
- Visual captures reviewed: dense split screen and folded wipers, both mounted mirrors, closed lower front, side exhaust, unobstructed rear tyre openings, deep closed rear lamp sockets and full roof. Low-angle review prompted rounded nose/quarter closure skins and narrower inboard dashboard mouldings so they cannot protrude through the tapered sides.
- Final Node model: **827 geometry-bearing objects / 670,314 stored vertices**, below the existing 850-object / 800,000-vertex limits. Six wheel-end brakes serve eight tyres, including the shared dual drive pairs. Twelve local manufacture-first kits; 55 passenger places plus driver; one middle door.
- Preview remains live at port 8080, workshop route. No C++ rebuild or road-driving test was required/performed for this JavaScript exterior pass. No commit or push performed.
- Final post-fit corner capture passed with no page errors; reviewed `.cache/coach08/cockpit-bottom-final.png` confirms the nose/quarter gap is closed and both dashboard mouldings remain hidden behind the side skin.

### Final verification — driver lounge pass 09

- **15 targeted Node suites passed**, including the new driver-lounge suite, exact exterior-fit/closure tests, all fourteen-kit replacement/disposal checks and all retained cabin, suspension, catalogue, Production, bulk-lot and UI suites. TypeScript, extracted inline-script syntax and whitespace checks passed.
- **Driver-lounge browser smoke passed**: no driver glass, real service/surround/media selectors, animated shared texture updates, roof-mirror fold/aim/heater controls, reading/mood/retarder/PA state, sound remaining opt-in, a real canvas click on the pneumatic door lever, manufacture/assembly of dashboard/trim/mirrors, gold-cap count, mobile and unchanged saved Production/lots.
- **Full coach browser regression passed**: real physical-rocker and touchscreen clicks, doors/drawers/levers/hatch/wipers, steering, light/screen controls, suspension/bounce/settling, aisle navigation, mobile and unchanged progress.
- **Production browser regression passed all 24 targets**, keyboard/mobile checks and unchanged progress. The combined browser chain exited successfully. Software-browser validation used the existing reduced-pixel-ratio review option; no hardware frame-rate or audible-chime listening claim is made.
- **Visual review passed with no page errors**: full deck, complete cab, roof-hung mirrors/front, rear lower wrap and animated passenger saloon. Final recaptures reviewed the darker low-glare dashboard with curved instrument hood and correctly oriented floor signature, plus the gold nut covers. Captures remain ignored under `.cache/coach09/`.
- Final model: **791 geometry-bearing objects / 766,144 stored vertices**, within the 850 / 800,000 limits; fourteen manufacture-first kits, 55 passengers plus driver, eight tyres, six wheel-end brake/hub positions and one middle passenger door.
- Preview workshop returned HTTP 200 and remains live on port 8080. No C++ rebuild or road-driving test was required/performed for this JavaScript cockpit pass. Work remains on the active branch, without a commit or push.
