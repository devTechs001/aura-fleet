# Driver fit, lighting circuits and source-video system — pass 10

Reviewed 2026-12-06. Original game-scale geometry; extends the pass-09 curved driver lounge without restoring the removed driver-deck glass. The middle-entry shields remain.

## Reference → implementation

- [ISRI Brisbane: NTS2 6860/875 bus/coach seat](https://isribrisbane.com.au/product/nts2-6860-875-r-h-bus-coach/) lists **230 mm horizontal adjustment**, approximately **110 mm pneumatic height adjustment**, adjustable backrest, integrated head restraint / three-point belt, air suspension and optional armrests. Applied the published travel limits to the chair sliders; retained the dedicated tall chair and belt, added bolted fixed rails, expanding air base and a reclining back/head/lumbar group. The leather trim and column adjustment ranges are original design choices, not a claim that this is a supplied ISRI seat.
- [routeone: Tourismo Access test drive](https://www.route-one.net/test-drives/test-drive-mercedes-benz-tourismo-access-12-3m/) describes a spacious adjustable seat/wheel station, chunky column stalks, wheel-mounted controls, a sometimes-too-low handbrake, and a **five-step retarder**. Applied a reachable supported lever console, attached column stalks, actual hub-to-bulkhead connection and stages **0–5**. This article covers a different two-axle Access variant: it is used for cockpit features, not proof of the custom coach's dual-drive layout or dimensions.
- [Bendix SD-23-7541, archived by NHTSA](https://static.nhtsa.gov/odi/tsbs/2025/MC-11018265-0001.pdf) describes the commercial air-disc architecture: axle anchor/torque plate, carrier and floating caliper on two stationary guide pins. Added six carrier brackets and twelve guide pins, updated using the same wheel-end transform as each rotor/caliper. The drive pair still shares **one brake per wheel-end**, mounted inboard; steering affects the front installation. This is a visual mounting study, not a Bendix replacement part specification.
- [Daimler Tourismo driver/media reference](https://www.daimlertruck.com/en/newsroom/pressrelease/safety-coach-mercedes-benz-tourismo-15-rhd-test-vehicle-in-detail-53260033), retained from pass 09, informs the separated driver climate and grouped multimedia controls. The new router, cabin access point, source-video circuit and graphics are original.

## Geometry / attachment review

Both seat and hub use the same lateral datum, **z = −0.54 m**. Default chair base moves from x=4.05 to **3.95 m**, increasing space between cushion and rim. Fore/aft range is ±115 mm; seat lift 0–110 mm, back recline 0–12°. Column reach ±45 mm and tilt ±6.9° are bounded illustrative adjustments. The default shaft rises at approximately 54° to the floor, giving a more coach-like wheel rake and additional cushion/knee clearance. A continuous shaft terminates at the actual moving wheel hub at every setting; collar, two stalks and hub move together. A separate rotor pivot spins the wheel around its own normal for steering, without tipping the wheel plane or rotating the fixed column/stalk collar. Driver-eye view follows fore/aft and height adjustments.

The outboard leather door card now has a pull, pocket, satin waist and supported switch plate. All four mounted keys, the technology tray and the gear/park pedestal have backing geometry; they no longer rely on a camera angle to appear attached. Door trim is fixed; the passenger entry remains the one opening middle door. Stair treads retain the closed tub and get recessed anti-slip detail.

## Behavior

- R/D engagement needs engine on, middle entry closed, and park or service brake held. N remains available. Opening the entry needs either brake; park cannot be released with entry open. Ignition off selects N and resets throttle. Rejected actions leave state unchanged and explain the reason in the control status.
- Independent gear, park and pneumatic door-lever animations; attached wiper and six-position retarder stalks. Retarder is a staged control demonstration, not stationary braking physics.
- Simulated idle/throttle RPM, gradual coolant warm-up, engine hours/fuel use, air pressure, charging voltage and cooling response; clock uses local browser time. Speed stays zero. Cluster redraw is throttled to 2 Hz and reuses one canvas/GPU texture.
- Separate dashboard, front-top, side-top, rear-top, mirror-entry and floor-ribbon switches. Arrival mode animates enabled roof circuits. Floor strips and ceiling pelmets have independent material batches; reading lamps remain under cabin master. Mirror downlight lenses follow the folding mirror mount.
- Wi-Fi switches the router/access-point indicators; cooling/fan/setpoint influence simulated cabin temperature. No internet hotspot is created and no real vehicle telemetry is read.

## Complete interior and slow showcase

**Isolate complete interior** hides the exterior / running gear while retaining the furnished cabin, driver station, ceiling trim, TVs, luggage racks/service units, curtains, stairs and middle-entry shields. Door leaf hides while stairs remain visible. **Slow interior tour** follows a continuous 90-second camera rail through cockpit, aisle, rear lounge and an overhead return. Pause/resume and return-to-previous-view are explicit controls. Reduced-motion preference starts it paused. Hiding the tab suspends motion. Exiting restores saved visibility and the previous camera; no Production or saved-lot state is touched.

This is a real-time animated view, not an exported video file.

## Real passenger video

`tools/coach_media.js` connects one browser video element and one `THREE.VideoTexture` to **all three TV faces**, including emissive maps. Choose a local file (never uploaded), or load a direct HTTP(S) video URL; HTTPS is required from a secure page. Press **Play on TVs** explicitly. Playback audio starts muted and requires a separate enable checkbox; volume and master mute apply. Pause, built-in-programme restore, source replacement, screen-off, hidden-tab and leaving-Explore behavior are handled. Source replacement revokes local object URLs and disposes old GPU textures.

Use a browser-supported MP4/WebM codec. Remote servers must permit CORS and seeking as needed. YouTube/watch-page embeds, DRM manifests, arbitrary capture devices and transcoding are not supported. There is no invented external subscription service. Built-in scenic/route/lounge/safety content remains available when the source is cleared. Wi-Fi is not required for a local file.

## Verification

- New `coach_driver_systems_tests.js`: attachment endpoints at all column limits; independent normal-axis steering spin; rim/cushion and instrument-hood clearance at adjustment extremes; seat ranges/fixed rails; gear/door/brake inhibits; six-position retarder; engine/cooling telemetry; circuit isolation; carrier/pin counts and shared source maps.
- New `coach_driver_systems_browser_smoke.cjs`: fit/reset, invalid gear UI, cluster texture reuse, interior isolation/tour pause/restore, actual local WebM and intercepted direct URL decoding/playback, synchronized screen maps, audio consent/mute, screen-off pause, fallback, unsafe URL rejection, mobile overflow and unchanged local state.
- Small original `tests/fixtures/coach-test-pattern.webm` is a synthetic codec fixture, not passenger programme content.
- Existing coach, workshop/parts and Production checks retained; old gear tests now explicitly satisfy the new brake/entry/ignition conditions.

Final run results are recorded in the experience guide once verification completes.

## Follow-up: opening driver access door

The previous door card was fixed. It now belongs to a **forward-hinged driver access leaf**, opening outward by about 70°, separate from the single middle passenger entry. This is an original custom-coach access design, not a claim about the production Tourismo's door layout.

The visible body and side glazing are actually cut across x=3.68–4.96 m and y=1.16–3.49 m on the driver's side. The front wheel arch and lower enclosure stay intact below the raised sill. A matching painted lower leaf, tinted upper pane, perimeter rails, fixed jamb/header/sill, two hinge pins/straps, latch case and inside/outside handles complete the opening. Side trim, waist pipes and the relevant window pillar no longer bridge it. The saloon curtains stop before the opening; the door section of the gold livery stripe moves with the leaf rather than hanging across the entry. The common aperture cut also runs in replacement deck-trim and partition factories, so reassembly cannot silently restore a fixed wall.

The leather card, padded armrest, pocket, pull, switch plate and all four door-mounted keys share the leaf's hinge transform. They remain attached when opening, orbiting the camera, adjusting the seat or moving the sprung suspension. The fixed dashboard technology tray is still a separate console, not part of the door.

Use **Driver door / access** for an exterior inspection angle, then toggle **Driver door**, click the exterior handle, or use the inside pull/latch. Opening requires **N + parking brake**. Gear engagement and park release remain blocked until the driver leaf has physically closed, not merely until its checkbox is cleared. Middle passenger-door controls are unchanged and independent. Complete-interior mode retains the driver-door assembly.

Added `coach_driver_door_tests.js` (also in CI): opaque/glazed closed leaf, actual ray-clear opening across multiple body/glass samples, attached moving keys, independent middle entry, reversible eased hinge, safety/latch timing, manufactured trim retaining the opening, sprung-body attachment and bounded finite geometry. `coach_exterior_fit_tests.js` now verifies retained shared glazing edges geometrically rather than relying on the old uncut pane's vertex indices.

Added `coach_driver_door_browser_smoke.cjs`: actual projected exterior-handle click; HTML/3D state synchronization; independent doors; gear and park guards; cab camera changes; isolated interior; mobile close and unchanged saved state. Optional `AURA_SCREENSHOT_DIR` records closed/open/exterior/interior views.
