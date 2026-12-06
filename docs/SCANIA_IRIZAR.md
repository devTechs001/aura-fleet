# Scania-powered Irizar — development 12: anatomical human head, skin and steering

## Open it

- **`/scania`** or **`/scania-manufacturing`**: Scania/Irizar parts, stock, checks and assembly.
- **`/workshop?site=scania`**: the same Scania site inside the existing Mercedes yard scene.
- **Campus overview** in the Mercedes yard: see both sites and reserved expansion plots.
- **`/scania-coach`**: full design inspection, separate from order progress.
- `AURA_START_VIEW=scania` makes the manufacturing site the preview root; `AURA_START_VIEW=scania-coach` opens finished-design inspection directly.

The user selected a Scania-powered Irizar coach, not the Touring/Higer body or a Scania truck. Existing supplied image `03_scania_irizar_6x2_stealth_touring_coach.jpg` remains the appearance reference. The exact pictured generation/chassis has not been identified; new research provides design/equipment context, not proof of identity. See [sources and decisions](research/scania_irizar_manufacturing_03.md).

## Adjacent, brand-separated campus

The Scania plot is centred at `[64,0,-106]`, next to the existing Mercedes coach production apron, connected by a short fictional service/pedestrian strip. It has its own blue structural palette, sign, boundary, body jig, coating/paint cell, gantry, assembly lane and **26 parts/kit benches**. The shared yard and dedicated Scania view use the same site/parts builders. In the dedicated view, the neighbouring Mercedes site is represented by a simplified envelope; the Mercedes link opens the actual full yard.

Separate plots are reserved for **Mercedes cars/trucks** and **other brands**. They are clearly marked reserved, with no fabricated claim of implemented vehicles or re-enabled legacy truck/car models.

## Manufacturing workflow

Select a part from the list or click a physical bench:

1. **Manufacture required batch** creates the required quantity in this local Scania order.
2. **Check manufactured batch** verifies complete batch quantity and a non-empty finite modelled sample.
3. **Install checked batch** requires its prerequisite kits to be installed. Only installed parts appear on the assembly-bay coach.

The inspector shows required, made, available, checked and installed quantities. Batch duplication, premature checks and dependency violations are blocked. Benches retain **design reference samples, not stock**. Bench colours indicate not made / manufactured / checked / installed. The sample is display-scaled to its plinth; Inspect part on bench focuses it and hides overlapping bench labels.

The order covers:

| Part / kit | Required |
| --- | ---: |
| Rolling chassis, suspension and brake packaging | 1 |
| Wheel/tyre | 8 |
| DC13 external engine package | 1 |
| Transmission and output | 1 |
| Radiator/fan cooling package | 1 |
| SCR/exhaust package | 1 |
| Air reservoirs and multiplex loom | 1 |
| Irizar body cage | 1 |
| Raised cabin/lower driver deck | 1 |
| Lower luggage compartments | 1 |
| LHD cockpit and driver seat | 1 |
| Double-seat module | 22 |
| Triple-seat rear bench | 1 |
| HVAC and ducts | 1 |
| Cabin ambient/reading lighting package | 1 |
| Roof/headliner | 1 |
| Body side skins | 1 |
| Sculpted rear cap / engine hatch / bumper | 1 |
| Rear LED lighting / protected loom | 1 |
| Tailored leather cabin trim | 1 |
| Custom split screen/saloon glazing | 1 |
| Irizar V fascia | 1 |
| Mirror pair | 1 |
| Four-camera visibility kit | 1 |
| Wiper pair | 1 |
| Entry door/stairs/landing kit | 1 |

These are complete modelled kit categories, not a claim of a bolt-by-bolt procurement BOM. Geometry QC is not physical strength/pressure/electrical/dynamics testing. This local order is not the C++ Mercedes certification pipeline and completion does not unlock Scania road driving, award career funds or certify a vehicle.

## Grouped seating and unique body parts

Development 03 supersedes the earlier 48-single-seat study:

- **22 doubles + one rear triple = 47 provisional passenger places**, plus the separate LHD driver seat.
- Passenger seat manufacture has no single-seat product. Modules have shared transverse beams, two supports, mounting feet, aisle-side arms (no centre arms) and USB sockets, with individual cushion/back/headrest, belt, recline-pivot, folded table and footrest studies.
- The three-place module is a rear bench, not a 3+2 arrangement obstructing the lengthwise aisle.
- Regression tests verify that modules stay inside the side-skin envelope and doubles leave a central aisle. This is not an approved restraint/anchorage design or verified OEM capacity.

The crowned fascia uses an original V sweep, recessed intake blades, swept lamp cassettes, eight projectors, DRL tubes, tow covers and lozenge insert. It is not the Mercedes fascia or Scania Touring front renamed. The same fascia builder supplies the installed coach and manufacturing sample.

Other original visible parts now include cage posts/roof bows, ribbed transmission/bellhousing, cooling pack/hose, SCR/tailpipe, harness junctions/air reservoirs, HVAC/ducts, divided luggage compartments and wiper arms. Appropriate existing Scania chassis/engine geometry and generic commercial wheel geometry are reused without Mercedes bodywork or badges. Wheel dishes face outward, including the proper left/right orientation.

## Coach inspection

`/scania-coach` retains assembled, chassis-only, separated-body and cabin-cutaway views. The cabin has carpet, grouped leather-look seating, racks, reading pods, curtain proxies, warm strips and saloon lighting. The lower LHD driver deck includes a distinct wraparound MMI console, labelled camera/navigation/media/telephone/climate quick keys, swivel controller, dashboard fridge lid, retarder stalk, Opticruise selector and a four-spoke bounded handwheel (±180°), parked instrument display, selector and pedals. Instruments show `0 km/h / N / PARK / IGNITION OFF / STUDY`, not fabricated road telemetry.

The right entry has four ascending steps, landing and rail; its door animates to bounded open/closed angles. The right skin/glazing and deck leave a real geometric opening. Cabin/headlights and entry respond to HTML controls and the three ray-picked dashboard switches. Engine geometry is below the passenger floor.

Camera keys **1** exterior / **2** driver / **3** aisle / **4** rear / **5** mirrors / **6** leather detail / **7** deck/dashboard / Escape exterior; drag to orbit outside or look inside. Scroll/pinch zooms outside. Focused inputs retain their normal keys. The cutaway explicitly removes shell/headliner only for inspection. It is not an automatic road camera mode.

The selected large i8-class envelope is now **14.98 × 2.55 × 4.00 m**, with a Scania **500 hp / 368 kW / 2550 Nm DC13** and **12-speed Opticruise with retarder** reference specification. Axle coordinates, drivetrain placement and chassis mounting remain project packaging assumptions. The triple bench is an original requested module, not a falsely labelled OEM option. The nominal dimensions exclude protruding mirrors/camera units; trim and bevel tolerances are measured separately. Exact chassis selection, physical mounting/routing, drivetrain/dynamics/audio and live road-door interlocks remain to be developed.

## Large-coach revision (04)

- The shell measures approximately **14.98 m long** and **3.99 m high** in geometry. Longitudinal rails/decks/racks, wheel openings, front/rear returns and seat positions were revised; wheels and seat modules are not enlarged by uniformly scaling the complete bus.
- Approximately **955 mm row pitch**, retaining 22 doubles plus the rear triple. This is a custom long-pitch 47-place study, not the i8's maximum capacity.
- Raised front-half condenser crown, rising rear window shoulder, rear V trim, original front V fascia, black glazing and a custom two-piece vertically divided front screen. **OEM split-screen fitment has not been established.**
- `315/80 R22.5` reference geometry: 1075 mm unloaded diameter, 315 mm casing width, 22.5-inch rim diameter and 360 mm modelled drive-dual centres (above the reference's 351 mm minimum). Loaded-radius geometry/deflection and wheel-width approval are not implemented; no inflation pressure is prescribed.
- Three linked exterior/interior finishes: **Atlantic Pearl / saddle–graphite leather**, **Burgundy Graphite / charcoal–plum leather**, and **Glacier Cobalt / navy–cobalt leather**. Choose a finish in the factory catalogue or coach inspector; the factory samples, installed assembly and subsequent shared-yard load use it. Mercedes materials are not modified.
- Double modules have **one armrest facing the aisle**, with no arm at the adjoining-seat centre or window edge. The custom rear triple has two end rests, none between places. Irizar lists a central armrest as optional, not universally absent.
- No exact kerb/GVW or greater mass than Mercedes is asserted. This is a larger/heavier-looking visual design, not a validated Scania dynamics change. Published power/torque anchors are recorded in `tools/scania_profile.js`; its optional interpolation helper is illustrative, not an OEM dyno map. Internal gearbox ratios/code remain unselected.

## Parts-first finishing revision (05)

The production line now has **25 kits**. Three new, independently manufactured/checked/installed kits are `rear_body`, `rear_lighting` and `interior_trim`. The revised mirror pair and double/triple upholstery are manufactured through their existing kits. The full design inspector is a reference preview; it does not populate factory stock or bypass installation dependencies.

- **Rear body kit:** crowned cap, V sculpture, vented engine-service hatch, latches, shaped bumper, plate recess and reflectors. Rear glazing remains a separate glazing item.
- **Rear LED harness kit:** paired red C-tail signatures, brake segments, upper stop strip, amber indicators, white reverse lamps, top clearance/plate lamps and protected loom. Factory **Bench-test rear lamps** is enabled after manufacture and changes only the reference harness. It does not install anything or count as a physical electrical certification.
- **Leather:** every palette now uses dark brown, charcoal or navy leather-look upholstery, including driver trim; no white/ivory leather option. A deterministic fine-grain bump texture, lower leather roughness, contrast piping and diamond stitches replace flat pale seat finishes. Grouped frame dimensions, aisle-only double armrests and rear triple end rests are unchanged.
- **Interior:** upholstered wall bolsters, walnut reveals, stitched rack valances, pleated curtains, individual air nozzles, reading lenses and ceiling coffers. Warm ceiling/coffer/aisle strips and reading lenses follow the cabin-light switch.
- **Mirrors:** a manufactured pair of larger aerodynamic housings on curved roof-mounted swan-neck arms, with mounting feet, painted spines and separate main/wide-angle convex glass. Glass is static geometry/material, **not a live reflected camera feed**. The projections are custom packaging, not an approved vehicle-width envelope.

The coach inspector provides rear, mirror and leather close-up presets plus rear lamp tests: running, brake, reverse, hazards and off. These tests are inspection states, not live driving telemetry. Hazards blink on the rear circuit only. Turning cabin lights off does not alter rear lamps, and changing exterior paint never recolours red/amber/white safety lenses.

The order revision is **`irizar-factory-v3`**. Earlier 22-kit orders cannot be silently restored as a checked 25-kit build; they are rejected visibly. Mercedes saves and live vehicle behaviour remain unchanged.

## Reference-led comfort, deck and dashboard revision (06)

Research first: Irizar's 2026 i8 catalogue and 2024 cockpit/extra-padding announcement, plus Kiel's 2025 Avance X Luxury/Comfort brochure and product image. See the research note's development 06 section for URLs and which features are optional. This is an original procedural design, not a supplier seat or chassis-specific cockpit replica.

- **Comfort modules:** genuinely curved soft pad volumes, waterfall cushion edges, centre inserts, lumbar/side bolsters, winged headrests and rear table/grab/pocket details. Retains 450 mm cushion width, 490 mm centres, dark grain leather, aisle-only double arms and rear triple end arms.
- **Inspection adjustments:** doubles have 0–8° extra recline; all passenger headrests lift 0–70 mm. The rear triple back stays fixed for bulkhead clearance. Sliders are under **Seat comfort & dashboard tests** in the coach inspector. Factory **Manufactured seat sample** sliders are enabled only after making the selected double/triple batch. These are custom bounded visual mechanisms, not validated supplier adjustment ranges or comfort certification.
- **Deck:** raised saloon, recessed lower driver footwell, anti-slip mat/ribs, transition safety edge, mounting channels, wood-effect runners and flush service covers. Entry stairs remain in the entry kit.
- **Dashboard:** continuous lofted curved shell and hooded parked cluster, satin reveal, left multiplex pod, physical keys, centre HMI, swivel controller, vents, storage/fridge, wheel/retarder/selector/pedals and suspended driver seat. See **Deck / dash · 7**, or driver view **2**.
- **HMI:** functioning Overview / Climate / Media / Status demo pages and Day / dim Night modes. Body-control keys still operate the entry/cabin/headlights. The cluster remains parked; no live diagnostics, route guidance, HVAC or media playback is claimed. Factory **Bench-test dashboard day / night** changes the manufactured reference cockpit, not fitted stock.

The revised **deck, cockpit and two passenger module kits** remain part of the existing 25-kit production order. Revision **`irizar-factory-v4`** invalidates older geometry/QC evidence rather than silently approving changed parts. No Mercedes runtime or storage changes.

## Storage and isolation

Scania progress uses only **`aura.scania.irizar.factory.v1`** with a vehicle/revision/schema identity and strict quantity/boolean/dependency validation. Invalid saved state is rejected visibly. The order can be exported as local JSON. Storage failures leave session progress available and display an export reminder. Reset affects only this Scania order. Revised geometry uses order revision **`irizar-factory-v10`**; older `v1`/`v2`/`v3`/`v4`/`v5` geometry/QC evidence is rejected rather than silently reused. The finish preference uses only **`aura.scania.irizar.flavour.v1`**, independently of order state. Storage denial falls back to a session finish with a visible notice.

Mercedes career, manufacturing evidence and saved lots remain untouched. Retired vehicles/world selectors remain excluded from the live fleet.

## Body-fit and finishing revision (07)

- **Windscreen:** compound-curved split panes, centre/boundary rubber seals and screen-following divider-park wipers. A common surface function aligns the upper glass to the curved roof brow. Front returns and saloon/entry infills close the former corner gaps.
- **Mirrors:** rounded housings with distinct main/wide-angle convex glass, retaining beads, collars and swept necks seated in body mounting feet. Glass is a static material—not live reflected scenery.
- **Passenger entry:** radiused lower panel and glazing, matched jamb/header, continuous leaf and fixed-aperture seals, handle and two visible articulated hinge links. The door plugs outward 55 mm before its bounded outward swing; links remain joined throughout inspection animation.
- **Roof/rear:** continuous rounded shoulder-to-crown section, thin inner return, side drip reveals, softened condenser crown, swept rear accents and an integrated aero tail lip. Body skirts, door edges, cabin fittings and exposed trim use small bevels/radii rather than raw box corners.
- **Visibility cameras:** a new independent **four-camera kit**, with physical front/rear/entry/cabin pods, mounting pads, necks, hoods and lenses. Manufacture/check/install it after body sides and air/electrical systems. In `/scania-coach`, **Onboard visibility cameras** switches to each mounted viewpoint. These are simulated 3D scene views; no real cameras, video recording or road telemetry. Reset camera or an inspection preset restores orbit/look controls.
- **Floor/surfaces:** woven procedural aisle and under-seat carpets, bound edges, matching flush service covers, polished wood-effect runners/inlays and softened clear-coated painted surfaces. Driver mat and stair treads remain anti-slip-looking rather than glossy.

The current study is `irizar-study-v7`; production order **`irizar-factory-v5` has 26 kits**. Older checked orders are visibly rejected because the geometry and camera-kit contract changed. The same original builders supply factory samples, the shared yard and coach inspection. Mercedes storage/runtime and the existing 22 doubles + rear triple (47 places) remain unchanged.

## Lighting, tour and live reflection revision (08)

Reference-led equipment/design decisions are recorded in [lighting/tour research](research/scania_lighting_tour_08.md). Inside the coach inspector:

- **Start interior tour** opens a six-stop assembled-cabin preview, with pause/play, previous/next, named stop selector and exit. Reduced-motion starts paused. The tour never automatically removes the body/glass.
- **Ambient lighting / front deck systems** provides warm/lounge/night/boarding presets, ambient dimmer, separate reading and exterior loading circuits, socket indicator power and animated curtains. Step/puddle lamps automatically follow door opening. Night mode also dims the dashboard ribbon and backlit keys.
- **Preview environment** switches between day/dusk/night for inspecting actual light spill and headlamp beams. Low-power diffusers-only mode is available.
- Six labelled physical front-deck keys and four left multiplex keys now operate real per-coach body-system state; existing door/cabin/headlight/HMI controls remain. Wall USB/AC accessory panels are visual equipment, not simulated live mains outlets.
- Quilted dark leather ceiling panels, stitched wrapped cant rails and 36 pleated curtain leaves on concealed tracks refine the saloon. Transparent framed side screens behind the driver/front bays leave the central 640 mm passage clear; they do not put a glass wall across the aisle.
- Front-right fascia/side join is bridged; the door has fitted stiles, a weather-sealed threshold, closed stair risers, continuous handrails and a top landing that actually overlaps the raised deck. The headlamps now have shaped transparent outer lenses and perimeter seals.
- **Mirrors · 5** shows view-dependent live scene reflections. Economical/higher-detail/off settings control two GPU targets and update frequency; off restores static fallback. This is real render-to-texture, but planar optics projected on convex meshes—not physically traced curved magnification. Distant factory/shared-yard samples remain static to avoid rendering dozens of extra scenes.

Current study **`irizar-study-v8`**, **26 kits**, order **`irizar-factory-v6`**. New details are manufactured through existing lighting, trim, glazing, entry, cockpit, fascia and body-side kits. Lighting installation now also requires body skins. Earlier geometry-check orders are rejected visibly. Mercedes and its saves are unchanged.

## Cockpit and enclosed-floor revision (09)

[Research and design details](research/scania_cockpit_floor_09.md). New sculpted dual-level dashboard, stitched instrument hood, larger driver-facing HMI and three-spoke leather multifunction wheel. Four wheel keys share the working HMI/ambient/reading/night dispatcher; steering-column tilt is bounded to 15–40° independently of steering rotation.

**Interior view error fixed:** Driver, Aisle, Leather and Deck cameras retain the assembled shell and headliner instead of automatically cutting them away. New physical underside panels, footwell liners, front bulkheads and fitted forward-floor sections close the cockpit/deck from below and alongside the staircase. Use **8 / Floor underside** or **9 / Cockpit–stairs** to inspect. Explicit Cabin cutaway is still available separately. The enclosed six-stop tour and four onboard views are retained.

Current geometry is **`irizar-study-v9`**, order **`irizar-factory-v7`**, still 26 kits. Earlier checked geometry is rejected; Mercedes saves/runtime are unchanged.

## Human texture / design refinement (12)

The driver now uses an **anatomical MakeHuman CC0 head/neck and fitted eyes**, with three locally served photo-based skin albedos, instead of layered face spheres. The uniform has a shaped ring-lofted torso, fabric collar and subtle twill surface detail. **Meet the driver** / appearance controls show the changes; first-person head exclusion, rim grips and steering remain functional. Local texture status and failure fallback are visible.

This is a synthetic anonymous character, not a real person's scan or a claim of full-character photorealism. The body/hands and assisted regrip remain procedural. [Research/design and limits](research/scania_human_texture_12.md) · [asset provenance/licence](../assets/characters/driver/CREDITS.md).

Current geometry **`irizar-study-v12`**, order **`irizar-factory-v10`**; still 26 kit categories and 47 passenger places. Old geometry/QC snapshots are rejected.

## Posed driver and enhanced steering (11)

Use **Meet the driver** for the original seated character, or **Focus steering wheel** for first-person controls. Navy/stone uniforms, three complexion choices and driver visibility are independent controls. Hands use articulated placement on the rim through tilt/reach changes; first-person views hide the head. Character remains procedural, not a photoreal scan or motion-captured driver.

The stitched three-spoke wheel now has contoured grips, satin roundel, stalks and a telescopic collar. Column reach is 0–80 mm; tilt remains 15–40°. Browser steering is rate-limited, with ±540° handwheel travel, inside/outside front-wheel differentiation and geometry-linked opposite tag steering about the fixed drive axle. Drag the 3D rim, hold Left/Right (pointer or Enter/Space), use the slider or explicitly Centre. No automatic parked self-return. These are custom low-speed inspection settings, not factory steering specifications or tyre-force driving physics.

At revision 11, geometry **`irizar-study-v11`**, order **`irizar-factory-v9`**; still 26 kits / 47 passenger places. [Geometry, interaction and character limitations](research/scania_driver_steering_11.md).

## Responsive touch / door automation / speakers (10)

[Research and decisions](research/scania_smart_controls_10.md). **Focus touch console** opens a supported 12-key illuminated body-system bank; **Focus door station / 0** shows five door-side keys. A separate exterior call key opens the entry and latches a passenger request. The accessible touch pad uses 48-pixel buttons; physical picking has bounded touch/mouse tolerance, drag/pinch/cancel rejection, rear-panel/hidden-target filtering and press/active feedback. On mobile, Focus hides the sidebar so fingers can reach the 3D panel; **Show controls** restores it.

Boarding / Travel / Night coordinate curtains, lighting and dashboard mode. Timed door closing is optional and off by default: eight seconds after full opening, inhibited by Hold or the explicit simulated-obstruction toggle. Obstruction while closing reopens. Manual disables timed closing. These are parked demonstration controls, not real sensors or a road door controller.

**18 fitted speakers**, grille/ring detailing and a microphone cradle accompany opt-in Web Audio: original synthetic boarding bell, local-file playback, volume/mute and a driver/saloon stereo balance preview. No audio autoplay, uploaded music, actual microphone capture or claim of eighteen output channels. At revision 10, geometry **`irizar-study-v10`**, order **`irizar-factory-v8`**, 26 kit categories; prior geometry/QC orders are rejected, Mercedes remains separate.

## Validation

Revision 11: **30 Node suites, 281 Python tests, 2 CTest targets and builds passed**. Chromium driver/steering, smart deck/door/audio/mobile and complete manufacturing/shared-yard regressions passed. [Details and limitations](research/scania_driver_steering_11.md).

Revision 10: **29 Node suites, 281 Python tests, 2 CTest targets, TypeScript/Vite and C++ preview build passed**. Final Chromium touch/door/audio/mobile workflow passed without page/shader errors; see [revision 10 research and validation](research/scania_smart_controls_10.md).

Development 09: **28 workflow-targeted Node suites, 281 Python tests, both CTest targets, TypeScript and UI build passed**, with the C++ preview rebuilt. Three Chromium workflows passed: cockpit/floor, lighting/tour/live mirrors, and the complete 26-kit manufacturing/shared-yard flow. Checks include all assembled interior presets, floor underside rendering, a physical steering-wheel night key, bounded tilt, actual deck-key picking, curtain travel, reduced-motion/mobile tour controls, mirror framebuffer changes and Mercedes isolation; no page/shader errors. Geometry regressions additionally exclude stair/tyre intersections and sample manufactured floors from above and below. Visual inspection prompted the inboard stair reroute and sealed wheelhouse liners; the initial mobile check was corrected to wait for the actual renderer resize.

Development 08: **27 workflow-targeted Node suites, 281 Python tests, both CTest targets, TypeScript and UI build passed**; C++ preview rebuilt. The new Chromium experience workflow passed scene/dimmer/circuit controls, curtain travel, the enclosed guided tour, mobile/reduced-motion controls, an actual ray-picked deck key, animated entry and mirror framebuffer changes after reflected scenery changes. It checks shader errors as well as page errors. The existing coach and complete 26-kit manufacturing/shared-yard Chromium regressions also passed. Final fit tests additionally enforce an unobstructed cage aperture, console-parented keys and handrail/landing mounts.

Development 07: **26 workflow-targeted Node suites, 281 Python tests, both CTest targets, TypeScript and the UI build passed**; the C++ preview was rebuilt. Both Chromium coach/factory workflows passed, including all four mounted camera views, full 26-kit manufacture/check/install, persisted order, mobile controls and shared Mercedes yard. A final focused browser pass checked the entry view, camera reset, mounting bracket and open/closed door; exterior/rear/mirror renders were re-inspected after fitting the front/rear roof headers. New geometry tests cover screen/roof alignment, actual header closure, finite rounded skins, articulated hinge endpoint continuity, mounted mirrors/camera directions and woven carpet/polished runners. No physical/OEM compliance or live video capture is claimed.

Development 06: **25 CI-targeted Node suites, 281 Python tests, both CTest targets and TypeScript passed**, and the preview rebuilt successfully. Chromium exercised the modern seat/cockpit pages, bounded comfort sliders, day/night HMI, physical cabin switch, deck camera, and factory sample tests before the full 25-kit workflow/shared yard. Geometry regressions check all adjustment extremes for aisle/skin/rack clearance, reclined-row separation and rear bulkhead clearance, plus lower/raised floor metadata and instance-isolated dashboard state. The initial browser checks exposed an input/fieldset assertion mismatch and a driver-view framing issue; the test now checks the disabled child input and the camera/control framing was corrected.

Development 05: **25 CI-targeted Node suites, 281 Python tests, both CTest targets, TypeScript and both Chromium smokes passed**. Regressions cover all 25 kits, rear/cabin/mirror artifact visibility before and after manufacture/check/install, stale-order rejection, no-white grain-leather materials in every palette, rear circuit isolation/blinking, curved arms and convex glass. Browser checks exercise the post-manufacture rear-harness bench test without installing it, all 25 kit installations, rear brake/reverse/hazard/off controls, rear/mirror/leather close-ups, mobile camera navigation, persistence, shared yard and Mercedes isolation. An initial mobile-test attempt looked for a deliberately hidden assembly control while in the leather camera; the test now returns to Exterior first, and the full rerun passed.

Development 04: **all 25 CI-targeted Node suites**, **281 Python tests**, both CTest targets, the rebuilt C++ preview and TypeScript check passed. Both Chromium smokes passed again, including all 22 factory kits, actual shared yard, revised geometry, ray-picked switches, mobile layout, three finishes, reload persistence and Mercedes isolation. New Node checks measure the 14.98 m shell / roof height, unchanged module size, increased row pitch, armrest bank orientation, drive-dual spacing, power/torque anchors, palette instance isolation and required cockpit/body features. This is not the complete generated-world Node test set.

Development 03 baseline:

- **20 targeted Node suites** passed, covering Scania and existing coach/current-fleet/parts/yard behavior.
- **281 Python tests** passed.
- **Both CTest targets passed**, plus the C++ preview build and TypeScript check.
- Complete inline scripts parse; `git diff --check` passes.
- New regressions cover 22 populated artifact categories; shared double/triple frames and counts; aisle/body fit; finite geometry; distinct fascia; premature manufacturing/check/install rejection; all installation dependencies; progressive visibility; complete 47-place order; independent state; invalid identity/quantity/dependency restore; separate neighbouring plots; and no Mercedes runtime registration.
- Actual Chromium tests passed the manufacturing UI through all 22 installed kits, reload persistence, Mercedes-storage isolation, real ray-picked bench selection, assembly/fascia/campus views, mobile list/inspector switching and the actual shared Mercedes/Scania yard scene. The Mercedes live vehicle remained `mercedes_tourismo`.
- Separate Chromium coach checks passed entry animation, ray-picked dashboard lighting, handwheel centring, cutaway/driver/aisle views, keyboard presets and mobile layout, without page errors.

Development 01's broad Node run encountered an unrelated missing generated `nairobi-south-corridor.json` prerequisite; this is not represented as a full-Node-suite pass. Physical touch hardware, a road-driveable Scania and physical/OEM manufacturing validation are not claimed.

Run browser tests with a preview running and Playwright/Chromium available:

```sh
AURA_ENV_URL=http://127.0.0.1:8080 node tests/scania_manufacturing_browser_smoke.cjs
AURA_ENV_URL=http://127.0.0.1:8080 node tests/scania_irizar_browser_smoke.cjs
```

Optional `AURA_PLAYWRIGHT_MODULE` and `AURA_CHROMIUM_EXECUTABLE` select local installations. Generated validation images/logs remain under ignored `.cache/`; no downloaded third-party images or browser binaries are committed.


## Driver life and MAN handoff — revision 13

The inspector driver now has deterministic breathing, eyelid blinks, small head/posture movement, three character styles and explicit greeting/mirror/instrument/entry reactions. Opening the door also requests an entry glance. Use **Pause driver motion** or **Reduced driver motion**; OS reduced-motion changes are respected. Animation does not sense people, move the hands off the wheel, change vehicle steering or replace the existing IK/first-person visibility rules.

The **MAN research studio** link opens `/man-coach`: an independent 12.101 m, two-axle Lion’s Coach packaging study. It is not an Irizar rebadge, manufactured stock, completed MAN factory or road-ready vehicle. Both source-backed values and remaining assumptions are documented in [revision 13 research](research/driver_life_man_13.md). Scania remains 26 manufacture-first kits / 47 project places; no save revision change is required.

## Neighbouring MAN construction arena — revision 15

MAN now has its own `/man` visual production line and a separate plot in
`/workshop?site=man`. Its **20 kits / 41 project places** and MAN-only save key do
not alter this Scania line’s **26 kits / 47 places**, dependencies or save
revision. Existing reserved plots are retained. See [MAN scope and factory
research](research/man_construction_15.md); neither line grants real road release.

## Requested finish details — development 17

The Scania/Irizar study now includes a visible rear exhaust outlet, original
stylized crowned-bird shield with separate Scania/Irizar wordmarks/name badges,
a ceiling-mounted static passenger TV, and spindle covers for the existing parked
wipers. These belong to existing exhaust/fascia/rear-body/trim/wiper kits; no new
stock or save format is introduced. See [scope and assumptions](research/coach_details_17.md).
The logo is a simplified original study, not an official vector asset, and the
TV does not play video. MAN development continues independently in the same revision.
