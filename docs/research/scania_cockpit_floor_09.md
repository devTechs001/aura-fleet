# Scania / Irizar — cockpit redesign and closed-floor inspection (09)

Research checked 2026-12-06. This extends [the lighting/tour package](scania_lighting_tour_08.md); it is original procedural geometry, not OEM tooling or a certified conversion.

## References checked before the redesign

- [Scania-hosted Irizar i8 brochure](https://www.scania.com/content/dam/www/market/ie/brochures-and-docs/bus-and-coach/Irizari8.pdf), **The driver is our focus / Feel the future in your hands**: strategically positioned instrument/navigation screens; quick-access buttons and joystick; central touchscreen handling body/media/climate functions; adjustable steering and seat; 12.32-inch virtual instrument display. Used for layout/functional hierarchy, not exact screen dimensions or a chassis-specific CAD replica.
- [Irizar UK 2026 i8 technical catalogue](https://www.irizar.com/images/Experience/Birmingham%202026/UK_2026_irizar_catalogo_Tecnico_i8_ENG.pdf), **Driver-focused design**: updated centre HMI, body-system functions, dashboard night mode and optional multifunction leather steering. Passenger/equipment sections describe individual LEDs, optional USB/220V per pair and perimeter loading lights. Integral MX/ZF powertrain tables are not evidence for the Scania drivetrain.
- [Bus & Coach Buyer, A worthy winner?](https://www.busandcoachbuyer.com/worthy-winner/), Mark Williams, 2018-01-16: contemporary i8 layout/interior context. This is a DAF-based integral test, not proof of our Scania configuration. The requested leather ceiling remains a custom treatment.

## Actual changes

- Re-lofted, closed dual-level dashboard with a returned lower knee edge, rounded upper lip, driver-side instrument hood, stitched hood surround, windscreen demist slots and enclosed centre console. Driver-facing cluster and enlarged centre HMI retain parked display semantics and functional body/HMI keys.
- Three-spoke leather touring wheel with flattened lower rim, stitched seam, thumb grips, satin spoke surrounds and padded hub. Four physical wheel keys operate HMI home, day/night dashboard, ambient and reading circuits. They are ray-picked using the same dispatcher as accessible HTML controls.
- Bounded steering-column tilt, 15–40 degrees, independent of steering rotation. Shape, dimensions and tilt limits are custom inspection choices, not a claimed Scania/Irizar production steering system.
- Closed cockpit belly pan, insulated passenger floor underside, support ribs, side/centre footwell liners and front bulkheads. A stepped forward-footwell planform fills voids alongside the entry staircase without laying a slab across the entry treads. The first two treads stay ahead of the front tyre before turning inboard; closed wheelhouse arches/inner liners isolate the wheels from the cabin. Landing and handrails are refitted to the new path, and the new body-system key bank sits above the floor on its own housing. Driver mat/steps retain non-gloss anti-slip finishes.
- All ordinary interior camera presets now retain **assembled shell and headliner**. Previously these presets invoked cutaway mode, making the studio ground appear where glazing/body should have enclosed the interior. The explicit **Cabin cutaway** button is still available for deliberate inspection.
- Dedicated **8 / Floor underside** and **9 / Cockpit–stairs** cameras inspect both sides of the actual manufactured floor geometry. The tour and onboard camera views also keep the enclosure assembled.

## Manufacture and regression scope

26 kit categories retained. Dashboard/steering details belong to `cockpit`; floor sandwich and liners to `deck`; existing stair, glazing, lighting and trim kits remain separately checked/installed. `irizar-study-v9` / `irizar-factory-v7` rejects older geometry/QC evidence without modifying Mercedes data.

New tests ray-cast down onto the manufactured deck at driver, landing, forward footwell and aisle positions, and upward onto actual closed undersides. Browser checks assert shell/headliner visibility in every interior preset, render underside/floor views, physically click the multifunction wheel's night key, exercise tilt and check mobile/page/shader errors. Live-mirror framebuffer, lighting/circuit, curtain, tour and manufacturing tests remain in the regression set.

Validation completed: 28 workflow-targeted Node suites, 281 Python tests, both CTest targets, TypeScript/UI build and rebuilt preview passed. Cockpit/floor, lighting/tour/live-mirror and factory/shared-yard Chromium workflows passed without page/shader errors. Screenshots/logs stay in ignored `.cache/`; downloaded references and browser binaries are not shipped.
