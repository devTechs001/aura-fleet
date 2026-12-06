# Obsidian exterior / glazing and lower-body fit — pass 08

6 December 2026. Extends the same Explore coach, keeping 55 passenger seats plus driver, eight tyres including dual drive fitment, and one middle passenger door. No new passenger door, saved-inventory mutation or replacement of the Production workflow.

## Research and design decisions

- Official **Tourismo Safety Coach 15 RHD test vehicle**, 16 September 2024: https://www.daimlertruck.com/en/newsroom/pressrelease/safety-coach-mercedes-benz-tourismo-15-rhd-test-vehicle-in-detail-53260033 — curved Comfort Plus cockpit, new LED head/tail lamps, alloy wheels and contrasting arrow decoration informed a more coherent dashboard crown, restrained livery and lamp treatment. The physical mirrors, split screen, custom hardware and Obsidian identity here are original game geometry, not an exact reproduction of the test vehicle or MirrorCam.
- Mercedes-Benz **Dances with the wind**: https://www.mercedes-benz-bus.com/en_DE/brand/omnibus-magazin/dancing-with-the-wind.html — search-index excerpts described domed, nearly jointless glazing, flush driver glass, front-overhang floor cladding and optimized mirror arms. The direct fetch redirected to the general News & Stories listing, so this is recorded as search-excerpt guidance, not a successfully retrieved full article. It informed the continuous corner/roof join and covered lower front.
- Official Tourismo technical sheet: https://www.mercedes-benz-bus.com/int/en/models/tourismo-rhd/facts-tourismo-rhd.pdf — existing M/3 dimensions, 6.09 m front/drive wheelbase and nominal 295/80 R22.5 radius are retained. This reference does not establish our single-door or custom dual-tyre layout as OEM. The requested split glazing and opposed wipers remain deliberate custom choices.

## Glazing, deck and wipers

`coachGlazingPoint(dims,t,u)` is the single front-glazing datum. Both split panes now use 64 × 40 subdivisions, subtle doming and softened corner offsets. The two front side panes are genuine ruled **3D** meshes: every row of their front edge meets the windscreen edge exactly. Their bottom edge also meets a newly formed opaque side quarter; there is no planar front-side pane ending short of the raked screen. Continuous rubber/satin seals cover the shared corner, and the roof blend terminates on the same upper edge across its complete width.

The new enclosure kit includes a curved, raised dash crown with demister slots and a fitted curved apron visible through the windscreen. Opposed pantograph wipers deploy from the lower windscreen/cowl divider and fold horizontally back onto that divider when parked; washers, speeds, intermittent mode and completed-cycle parking remain functional.

## Covered cockpit, stairs and tyres

Three additional actual **manufacture → inspect → assemble** kits bring the total to twelve:

1. **Cockpit tub + belly / wheel-well covers**: full-width front-overhang pan ahead of the steer tyre envelope, narrower inboard driver-well pan, toe bulkhead, lower cheeks, closed stair risers/kick casings and rear footwell closure. Six depth-enclosed upper wheel-well shells remain open below for the tyres, with flexible mudflaps. Belly guards can be opened to inspect systems.
2. **Aerodynamic side mirrors + wide-angle glass**: curved mounted arms, sealed rounded housings, separate main/wide-angle reflective faces and mounting pins on both sides. These are installed, not merely offered as an unrelated catalogue part. Reflections use the existing filtered scene environment rather than expensive live render-to-texture cameras.
3. **Brake rotors / calipers / axle fastenings**: six instanced wheel-end brake positions (each dual pair shares one brake/hub), retaining collars, axle saddle clamps/U-bolts, anti-roll drop links, flex hoses and front tie rod. This kit stays on the grounded chassis while the body rises/kneels; front hardware uses the same Ackermann-style steering angle as the visible wheels, and tag hardware follows the tag steering.

The obsolete straight lower-skirt strip and old cargo seam/handle decoration were hidden on the experience body. These crossed the rear tyre openings and were the visible line through the wheel area. Existing actual luggage hatches remain functional. Tyres use a darker restrained finish with a shallow tread bump instead of a bright moulded stripe.

## Exhaust and rear lamp closure

The manufactured exhaust keeps its silencer/SCR/shield assembly but routes through a heavier curved side pipe. A 170 mm nominal outer-diameter hollow polished tip exits the **left side**, ahead of the rear corner, rather than projecting from the rear face. This is a custom visual installation, not a claimed OEM exhaust specification.

Each rear lamp has a deep perimeter socket, opaque backing and sealed outer red-tinted cover. An inward ray through each opening must reach an opaque back, not the interior. The animated red tail/brake guides, amber sequential indicators and reverse cells remain individually controlled. Headlamps use neutral-warm emission rather than blue-white; rear red is deeper with less washed-out pink. Duplicate legacy rear stacks and old marker draw objects were removed from the experience only.

## Finish and animation

The body is reflective dark graphite, with black roof, champagne detailing and cognac cabin. Original **AURA OBSIDIAN / SIGNATURE TOURING / 55** side decals and front OBSIDIAN name are generated from canvas, not external assets. Livery ribbons sit above every wheel opening and stop at the middle entry.

**Roof / rear-top lighting** offers steady, animated arrival and off modes. Twelve instanced front/rear position cells sequence during arrival; the front/rear/middle roof ribbons and both long side-roof shoulders animate in the same state. These are local workshop show/arrival effects, not a claim of road-approved signalling. No extra dynamic point lights or mirror scene renders were introduced.

A rounded dense corner skin also closes the lower nose-to-quarter gap identified in the low-angle review. The existing dash crown and knee mouldings are narrowed inboard to avoid protruding through the newly tapered quarters.

New inspection cameras: **Cockpit underside** and **Side exhaust**. All existing controls, manufacture-first replacement/disposal, curtain modes, suspension, boarding and Production protections remain.

## Checks

- `tests/coach_exterior_fit_tests.js`: exact front/side/roof datums, quarter-panel seam, higher glazing density, mirror faces, lower/stair/well enclosure counts, removable guards, rear socket/back/cover and opaque-ray closure, side tip orientation, removal of tyre-crossing strip, six grounded wheel-end brake assemblies serving eight tyres with matching steering, folded/divider wiper park and deployment, animated roof modes, warm headlamps and finite/bounded geometry.
- `tests/coach_finishing_tests.js` now manufactures/replaces/disposes all twelve kits.
- `tests/coach_exterior_fit_browser_smoke.cjs`: real lighting selector/animation, new cameras, all three new kit UI replacement gates, browser-only name decals, mobile width and unchanged Production/garage/saved lots.
- Node model: **827 geometry-bearing objects / 670,314 stored vertices**, within existing 850 / 800,000 budgets. Text decals add three browser-only faces.

Browser outcomes and final visual review are recorded in the main [coach guide](../COACH_EXPERIENCE.md). Generated captures remain ignored under `.cache/coach08/`.
