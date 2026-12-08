# MAN Lion’s Coach — chassis, fascia, roof, rear and driver-deck reconstruction

Revision: `man-reconstruction-v4`. Work log: **4 December 2026**.

## Scope and evidence hierarchy

Continue the existing **12.101 m, two-axle, European LHD diesel** project. This is not the TGX truck, the three-axle Lion’s Coach C, or the electric E. The selected legacy catalogue powertrain (480 hp / 353 kW / 2,450 Nm, D2676, 12-speed TipMatic) is unchanged. Adding a MY24-inspired workplace does **not** establish that every selected historical engine/trim/option was sold together as a particular MY24 vehicle.

Published envelope and wheelbase remain in `tools/man_profile.js`: **12.101 × 2.550 × maximum 3.870 m; 6.060 m wheelbase**. The existing overhang split, track, tyres, compartment dimensions and 41-place passenger layout remain project assumptions. No OEM CAD or chassis sectional drawing was obtained.

### References consulted

1. [MAN official base diesel data sheet](https://media.man.eu/is/content/MAN/man-bus-datenblatt-lions-coach-enpdf). Authority for the selected envelope, wheelbase and catalogue specifications; **not** detailed fascia, chassis, roof or cockpit measurements. Manufacturer maximum 53 seats is not the project's fitted 41 places.
2. [MAN Lion’s Coach comfort / driver workplace](https://www.man.eu/global/en/bus/coaches/the-man-lion_s-coach/comfort/man-lion_s-coach-comfort.html). Supports separate **12-inch instrument cluster**, **7-inch media display**, multifunction wheel control islands and SmartSelect's main/submenu rings, touch surface and palm support. Screen diagonals are nominal; bezel sections, camera position and dashboard surfaces are authored estimates.
3. [MAN Busworld Digital Award article, 13 October 2023](https://press.mantruckandbus.com/corporate/prized-busworld-digital-award-for-smart-cockpit-in-man-and-neoplan-buses/). Supports MY24 digital workplace and truck-derived electronics adapted to buses. The photograph named `P_Bus_MAN_LionsCoach_MY24_Cockpit-01` actually shows a driver/passenger lifestyle scene: **it was visually checked and rejected as dashboard-detail evidence**. Its name alone is not proof of visible dashboard geometry.
4. [Transbus — Lion’s Coach generation introduced in 2017](https://www.transbus.org/construc/man_lionscoach2018.html). Front and rear photographs visually reviewed. Supports broad front black mask, silver grille wings, angular corner lamps and black rear treatment. The rear photograph is an **R10 longer variant**: use generation styling only, not base-model compartment lengths, lamp coordinates or measurements. Old 2011 R07 and game-mod thumbnails were excluded.
5. [Revista Viajeros search reference — MY24 feature / centre-stack crop](https://revistaviajeros.com/noticia/18637-especial-man-lions-coach-my24). The returned image `infoentretenimiento-1000x454.webp` was visually reviewed: separate display, circular vents, grouped rockers, climate knobs, hazard key and SmartSelect/palm rest. The page fetch redirected to another article URL while returning MY24 text; use this as **secondary visual guidance only**, not a verified measured fitment or a full-driver-deck survey. It does not establish exact switch assignments.
6. [MAN technical data](https://www.man.eu/global/en/bus/coaches/the-man-lion_s-coach/technology-and-specifications/man-lion_s-coach-technical-data.html). Family powertrain and option context only; newer family maxima do not replace the selected base data. OptiView is a mirror-replacement option, not proof that simultaneous conventional arms plus cameras are normal production fitment.

Reference thumbnails are local research scratch under ignored `.cache/`; no downloaded manufacturer/press imagery has been added to Git or used as a texture. The mesh, lettering and illustrative digital-screen artwork are independently authored.

## Reconstruction decisions

| Assembly | Implemented | Still unmeasured / not established |
|---|---|---|
| Integral underbody packaging | Perimeter sills, floor outriggers, front cradle and independent-arm proxies, rear axle datum, existing air springs/dampers and rear driveline | Material grades, joining, actual load paths, suspension kinematics, steering linkages, ground clearance, service access and strength. Not a roadworthy rolling chassis. |
| Front fascia | Curved sampled skin, raked wraparound windscreen, black apron, shield intake, swept silver wings, lamp pockets and DRL traces, round low fog lenses, badge and blank plate recess | Exact panel section, optical internals, regulatory visibility and aero. |
| Roof | Longitudinal crowned skin, drip channels, two exterior hatch studies and a rounded HVAC fairing with top/side intakes | Hatch positions/sizes, emergency-egress certification, HVAC supplier/capacity and installation. Existing cage bows lowered below the skin; this is visual packaging, not structural redesign evidence. |
| Rear | Curved cap, black service apron, distinct rear glazing, engine-hatch shut-line, corner lamp traces, side cooling-bank recesses and slats | Variant-specific hatch/vent/lamp positions, engine cooling performance, real registration or OEM surface sections. |
| Driver deck | Lower footwell, nonslip ribbing, contrasting transition treads, wraparound cluster hood, raised right console, media bezel, round vents, climate/rocker grouping, SmartSelect support, steering shroud and accelerator | Ergonomic reach, seat-eye geometry, knee/crash clearance, homologation, switch mapping and exact production trim. Driver is hidden in dedicated HMI/deck inspection to avoid obstructing the controls. |

### Browser-review corrections

- Coarse polygon overlays originally penetrated the curved base skins. Face polygons are now subdivided in their `(z,y)` domain **before** projection to the cap, not just triangulated between distant corners.
- The original cockpit camera looked through a saloon seat. Dedicated cockpit inspection isolates deck/cockpit/entry, uses a wider lens and frames both display centres.
- The right console originally fell below the high saloon landing. Its working surface and controls were raised; geometric tests check that the media display, climate fascia and palm support are not buried in the console.
- The shared windscreen effect used an XY-facing plane. It is now built around a local origin, rotated to the coach's **x-forward** axis and positioned at the front glass. Duplicate static parked wiper sketches were removed. The moving weather/wiper rig is owned by `mirrors_wipers`, not the driver's dashboard kit.

## Shared assemblies, inspection and compatibility

`tools/man_coach.js` remains the **single geometry donor** for both `/man-coach` and the manufacturing artifacts/installed assembly. New renderables have explicit manufacturing ownership. `setReconstructionView()` supports assembled/chassis/roof/deck/fascia/rear visual filters; invalid names are rejected. The studio exposes new **Chassis / running gear**, **Roof / HVAC** and **Driver’s deck** buttons. Switching back restores visibility without changing the order or moving geometry. The factory keeps its own installed-only assembly inspection; the studio-only filter is not used to reveal factory stock.

The manufacturing inventory already contained **21 batches** before this work. UI totals/progress now derive from `F.parts.length`; the stale 20-batch HTML text and existing manufacturing browser expectations are corrected. No batch IDs, quantities, prerequisites, storage keys or factory save schema changed. Therefore `man-study-v3` profile/order compatibility remains intact; `geometryRevision` separately identifies this surface update. Existing saves still represent visual stock/check status, not an engineering inspection of new surfaces.

### Known remaining limits

This is a visibly more detailed **continuing reconstruction**, not photoreal OEM CAD. Side sheets and glazing remain relatively simple, detailed lamp optics/tyre/suspension geometry need further work, and there are no validated roof drains, emergency hatch kinematics or structural joints. The pre-existing conventional-mirror and OptiView reference kits remain separate teaching samples; **a production-correct mutually exclusive fitment selector is not implemented in this pass**. No production configuration approval should be inferred from the assembled teaching kit inventory.

## Validation

Run from the repository root:

```sh
node tests/man_coach_tests.js
node tests/man_reconstruction_tests.js
node tests/man_cabin_tests.js
node tests/man_manufacturing_tests.js
node tests/man_bench_tests.js
node tests/coach_identity_details_tests.js
node tests/driver_life_tests.js
```

All seven passed locally. The identity-detail test now checks the real animated MAN wiper blade/pivot instead of the removed duplicate static sketch. The new Node test is added to CI. It checks explicit owners, finite vertices/normals, dense curved overlays, catalogue axle datums, roof envelope, footwell/control-stack separation, x-forward working wipers, invalid modes, reversible isolation, driver visibility after animation, and idempotent disposal.

```sh
AURA_ENV_URL=<same-origin-preview> \
AURA_PLAYWRIGHT_MODULE=<playwright-module> \
AURA_CHROMIUM_EXECUTABLE=<chromium-path> \
node tests/man_reconstruction_browser_smoke.cjs
```

The dedicated-page browser smoke passed locally with Chromium/SwiftShader: all new studio views; both HMI centres in camera; working door and steering; mobile layout; all **21** UI manufacture/check/install batches; 41 places; 100% progress; save/reload; unrelated localStorage sentinel retained; **zero page/HTTP/shader errors**. Screenshots were reviewed during iteration, not accepted on test success alone. Screenshots/dependencies remain under ignored `.cache/`.

Browser coverage used a static same-origin route adapter for the real HTML/JS/assets. The native C++ route addition has not been compiled or end-to-end exercised here; starting the native game still requires its georeferenced runtime world. The existing full manufacturing smoke's `/workshop` / native `/state` section was **not** rerun; the new smoke explicitly covers dedicated MAN pages only. No city/source geometry or native driving world was changed.
