# Driver deck, dual tyres and working coach controls — pass 04

Research checked **6 December 2026**. This pass enhances the existing workshop showcase/Explore coach experience. It does not add a separate coach or change Production quantities, receipts or saved lots.

## Research that informed the implementation

### Touch and traditional dashboard controls

[Daimler Truck, 16 September 2024 — Tourismo equipment update](https://www.daimlertruck.com/en/newsroom/pressrelease/mercedes-benz-tourismo-the-even-safer-more-comfortable-more-economical-and-more-user-friendly-high-decker-53259803):

- Coach Infotainment Series uses a **7-inch cockpit monitor on the right control panel**.
- It supports touchscreen operation alongside traditional **buttons and rotary knobs**, plus voice control. The multifunction wheel supports volume/phone controls.
- The release describes larger **21.5-inch passenger monitors**, multimedia inputs, navigation, optional powered luggage flaps, revised LED lighting and several transmission choices, including PowerShift eight-speed and ZF EcoLife 2.

Implemented: right-side touchscreen, a separate labelled eight-rocker switch bank, three usable rotary knobs, leather-look multifunction wheel, ignition key, sockets and shared-state touch/physical modes. The screen redraws on relevant state changes, not every frame. Voice recognition, streamed navigation and a transmission dynamics model are not implemented. Console dimensions and placement are original game geometry, not an OEM scan or a measured 7-inch reproduction.

### Wiper mechanism

[DOGA — Bus & Coach wiper systems](https://www.doga.es/market-sector/wiper-system-division/bus-coach/) distinguishes simple-arm tandem systems, pantograph systems for twin/large windscreens, traditional linkage systems and synchronized smart-motor systems with configurable sweep and speed.

Implemented: an original **parallel four-bar/pantograph** animation. Each side has two equal arms at fixed spindle separation. The carrier is translated by the arm displacement rather than rotated with the arm, keeping its blade parallel to itself. This is a generic bus/coach mechanism inspired by the manufacturer description, not a claim about the exact factory Tourismo linkage.

For arm length `l = 0.56 m`, angle `a`, and spindle spacing `0.09 m`, the moving carrier uses `y = l cos(a)`, `z = l sin(a)` with equal arm rotation. Its x offset and blade slope follow the illustrative glazing rake. Both mechanisms remain synchronized.

- Low: phase rate 3.8 radians/second; high: 6.3 radians/second.
- Intermittent: a complete low-speed cycle followed by a 1.7-second parked dwell.
- Switching off finishes the current cycle and stops at park; it does not snap or reverse halfway through the stroke.
- Wash: a timed 2.8-second wash/wipe request, visible spray jets early in the cycle, then a complete return to park unless continuous wiping is enabled.
- These timings, wipe angle and linkage dimensions are game tuning. Washer jets are visual; rain, water-film clearing and motor loads are not simulated.

## User-directed custom coach layout

The single middle door, rear destination screen, roof pattern and expanded cabinet treatment are **custom Aura coach choices**, distinct from the researched production equipment.

### Eight road tyres — actual geometry

- Front: two single tyres.
- Drive axle: **four tyres**, two per side.
- Tag axle: two single tyres.
- Total: **eight**, excluding spare.

The added inboard wheels are complete wheel/tyre geometry, not a widened outer tyre. Drive-pair lateral centres are ±1.13 m and ±0.80 m: approximately 0.30 m tyre width with a 0.03 m visible gap. The existing nominal 295/80 R22.5 envelope is retained. The dual fitment is the requested game configuration; the sources above do not establish an exact Tourismo wheel-offset specification.

A dedicated **Dual drive tyres** camera makes this fitment inspectable. Axle beams, a drive differential housing, rear air-spring shapes and a propeller shaft accompany the wheels. The existing OM 470 visual engine and an external transmission casing are installed at the rear. Gear selection moves the lever and changes dashboard/reversing-light state; the workshop coach remains stationary.

### One middle entrance, clear passage, still 55 seats

- One animated passenger leaf, centred longitudinally at x = 0; no front or rear passenger leaf.
- 0.90 m leaf inside a 0.98 m shell aperture.
- Five illuminated treads, handrails and an actual opening through lower body/glazing.
- Lower right-side floor/trim is segmented around the passage. Luggage moves forward into a separate 2.0 m bay (x = 0.65–2.65 m), rather than intersecting the stairs.
- Two right-side seats give way to the passage. A five-seat rear bench replaces the previous three-seat rear row: **50 seats among the 13 main row stations + five rear = 55**, plus the separate driver.
- Adjacent right-side row centres move to x = ±0.82 m to keep their backs/cushions out of the opening.

Game floor top elevations: driver **0.98 m**, passenger aisle **1.37 m**, passenger seat platforms **1.52 m**. The driver sits distinctly lower; small front risers connect to the aisle. These are scene layout values, not measured OEM floor datums.

### Full driver deck and rear treatment

- Extended padded/leather-look console, warm piping/inlay, stitched wheel seam, thumb keys and sculpted knee casing.
- **Two independently modelled open-top drawers** travel 0.40 m towards the driver; cabinet sides/back remain in place. Drawer fronts are clickable.
- Animated gear joystick (R/N/D), parking lever and inserted ignition key. These are also clickable in the 3D deck views.
- Touchscreen tiles and physical rockers operate the same local state. Switching input mode does not reset anything.
- Three rotary controls change temperature setpoint, fan level and audio level. They update the displayed state; cabin thermodynamics are not simulated. Audio stays opt-in and its level also controls the procedural idle effect.
- Rear destination screen, segmented LED signatures, upper clearance markers, reversing lamps, service-brake strip and front roof markers. Hazards blink front and rear; reversing lamps respond to R and the service-brake strip to the separate service-brake control.
- Central rear service hatch opens while bumper, upper body and lamps remain in place.
- Original warm-metal roof chevrons conform to the curved exterior roof; matching ceiling inlays sit below the headliner.

## Implementation and verification

Builders remain in `tools/vehicle_parts.js`. Rich-deck, decoration and pantograph helpers are private to the experience; existing detached catalogue builders keep their tested interfaces and geometry budgets. `buildBrandDisplayCoach` accepts an optional `middleEntry` layout, leaving its default display unchanged.

The public experience has copied state snapshots, validated enums/numbers, bounded elapsed deltas, smooth drawers/doors/levers and a shared `interact(object, uv)` path for 3D controls. Static inner wheels, radiator, transmission, roof art and fixed console detail are batched. All 55 passenger seats remain instanced. Geometry is tested below the existing **850-object** limit, including invisible retained rear-study pieces.

Automated checks cover actual aperture rays, 8-wheel/4-drive counts, passage-seat clearance, lower driver floor, drawers, gear/brake/key/rotary state, rear lights, four-bar endpoint equations, low/high/intermittent/wash/park behavior, state rejection, finite geometry, mobile controls and unchanged Production/lot state. Browser checks include **real pointer clicks** on a projected physical rocker and touchscreen tile, not only direct setter calls.

See [Explore the coach](../COACH_EXPERIENCE.md) for controls and executed test results.

### Executed results

Final model: **823 geometry-bearing objects, 55 passenger seats, eight road tyres**. Experience unit tests and nine existing regression suites passed, as did typecheck, inline JavaScript syntax and whitespace checks. The final eight-view browser smoke and the existing 24-target Production browser smoke both passed (534 seconds combined). Final cockpit/drawer, rear service-bay, middle-entry and dual-tyre captures were reviewed. The live workshop on port 8080 returned HTTP 200 after verification.
