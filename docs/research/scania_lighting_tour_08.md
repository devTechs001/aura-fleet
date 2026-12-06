# Scania / Irizar development 08 — lighting, interior tour and live mirrors

Research and implementation date: 2026-12-06. Original procedural design, not OEM CAD or electrical/door/lighting compliance evidence.

## References consulted before implementation

1. [Irizar 2026 UK i8 technical catalogue](https://www.irizar.com/images/Experience/Birmingham%202026/UK_2026_irizar_catalogo_Tecnico_i8_ENG.pdf), driver/passenger/equipment sections. Supports night-mode HMI, individual LED lighting, optional USB/220V per pair, inside/outside LEDs, optional perimeter loading/unloading lights, front LED headlamps and dark privacy glazing. Some equipment is optional, market/chassis dependent. Its integral MX/ZF drivetrain is **not** used as evidence for this Scania model.
2. [Scania-hosted Irizar i8 brochure](https://www.scania.com/content/dam/www/market/ie/brochures-and-docs/bus-and-coach/Irizari8.pdf), “A symphony for the senses”, driver/HMI and exterior sections. Roof LED lighting, capacitive switches, quick-access body-system controls, full-LED headlamps and rear roof/spoiler/camera integration informed the layered layout. Not proof of the exact pictured coach specification.
3. [Bus & Coach Buyer — A worthy winner?](https://www.busandcoachbuyer.com/worthy-winner/), Mark Williams, 16 January 2018; fetched full exterior/interior section. DAF-based 14.07 m i8 Integral road test: concealed curtain rails, gloss-black touch service panels, locker-edge strip LEDs, automatically illuminated stairs and stainless nosings/grab rails. That test coach explicitly had **no textile panel finishes**; the requested leather/quilted ceiling here is a **custom design**, not an OEM claim. Its 900 mm stairwell is not silently transferred to our narrower project doorway. Its powertrain and capacity are not Scania evidence.

## Implemented package

### Layered lighting

- Long indirect coves at ceiling/cant rail, rack valance, wall skirt and aisle edge, plus illuminated ceiling ribs and per-row reading diffusers.
- Independent ambient, reading, exterior loading and socket-indicator controls; warm, violet lounge, dim night and bright boarding presets; bounded ambient dimmer.
- Real, distance-limited light spill in the scene (two ambient fills, stair, dashboard and three exterior courtesy fills), plus headlamp spot beams. No shadow-map overhead from these lights. Low-power mode disables spill/spotlights while retaining visible diffusers.
- Automatic entry and puddle lighting when the door is opened, including when the saloon master is off. Reading and ambient lamps respect the master. Dashboard ribbon/key backlighting follows day/night mode. Existing saloon diffusers are connected to the revised circuits, not left as permanently lit duplicates.
- White loading strips/courtesy lamps are a parked inspection feature; no claim of road-legal decorative exterior lighting or electrical simulation.

### Fit and interior details

- A narrow fitted surface bridges each fascia edge to the side return, including the front-right seam.
- Door leaf gains fitted painted stiles; threshold seal, closed risers and connected top landing replace the former open stair/landing gap. Four steps turn rearward as they rise, with closed supporting volumes, continuous formed handrails, door-jamb/landing mounting feet and recessed nosing lights. The right structural pillar and lower cage rail are relocated/terminated at the jamb instead of crossing the doorway. The handrail path clears the actual translated dashboard. This is not a certified ergonomic/accessible stair design.
- Two transparent framed side screens separate the cockpit and raised deck behind the driver/front seat bays. **A 640 mm central passage stays clear**. This is not front driver-deck glass or a pane across the aisle.
- Dark grain-leather padded ceiling panels, diamond-pattern stitching and wrapped cant rails; coordinated dark fabric pleated curtains on concealed rails.
- Thirty-six curtain leaves traverse from gathered to closed with bounded animation. Twelve wall USB/AC accessory panels and power indicators. Indicators can be switched; there is no live AC/DC electrical model.
- Two shaped, clear-coated transparent headlamp outer lenses, extrusion/bevel thickness and perimeter gaskets enclose the projector clusters.

### Functional front deck

Six labelled backlit keys operate ambient, reading, loading lights, curtains, socket indicators and scene cycling. Four existing left multiplex keys now have actual body-system actions rather than dummy labels. The new key bank is parented to the translated cockpit, so its faces/backlights sit on the console rather than floating behind it. Both physical ray-picked controls and accessible HTML controls invoke the same per-coach state. Existing three door/cabin/headlamp switches and four HMI keys are retained. Drivetrain selectors remain parked-inspection props, not road-driving controls.

### Interior preview / tour

Six named stops: entry/stairs, front controls, leather ceiling, saloon, curtains/outlets and rear triple bench. The tour uses the **assembled body**; it does not silently remove the shell or glass. Camera positions stay along the clear central passage. Smooth hold-and-glide progression, play/pause, previous/next, stop selector and exit are available on desktop/mobile. Reduced-motion preference starts paused; tab hiding pauses playback. It is a presentation camera, not collision-based walking or a road camera.

### Live mirror rendering

`scania_live_mirrors.js` reflects the current viewer position/direction across the mirror plane and renders the **current scene** into two side-specific WebGL render targets. Projective shader sampling maps those views to the four existing main/wide-angle convex meshes. It is not a static picture, prerecorded camera view or copied main screen. A world-space clip plane excludes geometry behind the reflective plane; mirror faces are temporarily hidden to prevent self-feedback. Renderer targets, clip planes, viewport/scissor, XR, shadows and visibility are restored even if a render fails.

- Economical: 128×192 targets, up to six alternating side updates/second (about three per side).
- Higher detail: 256×384 targets, up to twelve alternating updates/second (about six per side).
- Updates are culled for hidden shells, rear-facing/back-side views and offscreen mirrors.
- Off restores the original static convex-glass material. GPU targets/shaders are explicitly disposed on quality changes/disposal.
- **Optical limitation:** planar view-dependent reflection is projected onto convex geometry. It is not physically traced curved-mirror magnification or a separately calibrated wide-angle lens.
- Live rendering is enabled in `/scania-coach`. Factory reference samples/shared-campus distant models retain static materials to avoid rendering dozens of extra scenes. Their mirrors are still manufactured from the same geometry. Factory samples and the distant assembly also default to diffusers-only (spill lights off) to keep the multi-model campus usable; the full light-spill quality is available in coach inspection.

## Manufacturing and isolation

Still **26 kit categories**; the revised details belong to the existing lighting, interior trim, entry, glazing, cockpit, body side and fascia kits. `irizar-study-v8` / `irizar-factory-v6`; earlier geometry/QC orders are visibly rejected instead of silently approved. No Mercedes runtime, production records, driving physics or storage migrations.

## Validation

`tests/scania_experience_tests.js` checks independent circuits, master/door interactions, curtains at both bounds, actual deck/landing overlap, the clear glass passage, physical deck targets, lens/seam geometry, factory visibility, bounded/reduced-motion tour state, reflection math, throttling, shader/target lifecycle and renderer restoration on errors.

`tests/scania_experience_browser_smoke.cjs` drives the actual UI, ray-picks a physical deck button, exercises the tour including mobile/reduced motion, and reads real mirror framebuffer pixels before/after reflected scenery changes. Page errors **and shader errors** are checked. Results are recorded in `docs/SCANIA_IRIZAR.md` after execution.
