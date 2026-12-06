# Existing garage parts — leather, dashboard and headlamps

Research and implementation date: **2026-12-06**.

## Scope: improve the parts, not the workflow

This pass enhances the **existing builders and existing showroom plinths** in
the same garage. Open **Production → Vehicle parts** and select:

- **Passenger seats · leather trim**
- **Driver deck & dashboard**
- **Headlamp module**

There are still 12 original showroom items and 19 Production-list entries.
No second garage, replacement production list, supplier system or new lot
workflow was added. Existing commissioning, saved lots and the C++ checklist
are unchanged. This is the first refinement pass on these three assemblies,
**not completion of every part or an OEM-faithful vehicle**.

## Research findings and modelling decisions

### Leather seating: feature evidence, not a copied seat

Kiel's manufacturer catalogue distinguishes AVANCE X VIP (wider **2+1**,
full-leather upholstery and padded armrests), LUXURY (full-leather upholstery),
COMFORT (optional leather cushion/back panels and leather head piece), and
BASIC (fabric with a leather head piece). Features vary by model; tables,
magazine nets and integrated three-point belts are described as standard or
optional depending on the variant. This does **not** establish that any one
of those seats is fitted to our Tourismo, or that a VIP seat fits its existing
seating arrangement. [1](https://kiel-seating.com/en/bus-seats/intercity-transport/)

**Applied to the existing generic seat:**

- Softened actual cushion, backrest, headrest, bolster and armrest geometry,
  replacing the former sharp boxes while retaining the approximate envelope.
- Warm cognac leather-look centre panels, contrasting dark trim, a subtle
  original procedural micrograin bump map and restrained non-metallic gloss.
- Batched dashed panel stitching, headrest wings and visible hinge details.
- A static shoulder ribbon, lap ribbon, buckle and release-button detail.
- A folded rear tray, magazine-pocket shell, footrest and separate metal rails.

These are **original generic visual details**, not an AVANCE replica or a
claim about factory-installed Tourismo leather. The procedural grain is
repeatable and uses no photographed upholstery. The cushion dimensions,
stitch pitch, foam construction, leather grade, belt routing, anchorages and
material properties are unverified. Tray, armrest and hinge shapes do not
provide working mechanisms. No ergonomic, fire, restraint or crash approval
is implied. Seat counts, pitch and the existing M/3 capacity configuration
have not changed; a wider VIP/2+1 layout has not been installed.

### Dashboard: avoid mixing model generations

2017 Tourismo launch reporting distinguishes **Basic Plus** and **Comfort
Plus** on left-hand-drive versions and describes their common multifunction
wheel and colour TFT instrument display. It does not establish the exact
switch positions or the previous model's free-standing MBUX-style screen.
[2](https://www.autocarpro.in/news-international/mercedes-benz-premieres-tourismo-deck-touring-coach-25060)

The old manufacturer comfort URL now redirects to a newer Tourismo page
promoting **Multimedia Cockpit Interactive**. That newer page is not evidence
for an older Basic Plus/Comfort Plus reconstruction. The historical report is
therefore retained as dated context, not combined with the newer cockpit as
if all equipment belonged to one build.
[3](https://www.mercedes-benz-bus.com/no_NO/models/tourismo-rhd/comfort-and-design/comfort.html)

**Applied to the existing cockpit builder:**

- A rounded dashboard crown and softened lower panel, replacing the oversized
  cylindrical shelf.
- A separate instrument surround and anti-glare brow.
- Display graphics only on front faces, rather than wrapping across every
  face of a box. Speed/RPM labels are corrected and marked as a static study.
- A generic centre-screen face with its own surround, placed beside the cluster.
- Round vent rings and vanes, climate-knob markers, a hazard-key shape,
  storage-front/latch details and USB-shaped recesses.
- Wheel plane and column placement made more coherent; the exposed steering
  group remains available to existing code. Spokes no longer extend past the rim.

The interface is now explicitly described as an **original static dashboard
study**, not a verified MBUX, Basic Plus, Comfort Plus or current Interactive
cockpit. Control geometry, location, dimensions and graphics are artistic.
The static readout is not live simulation telemetry, the buttons are not wired
switches, and there is no electrical, visibility or ergonomic validation.

### Headlamps: separate the construction layers

HELLA's R 80 brief describes a **plastic housing and reflector, polycarbonate
cover and aluminium heat sink**, with separate connectors and variants for
left- and right-hand traffic. Its published ratings, dimensions, approvals
and part numbers belong to those HELLA products, not to our visual assembly.
[2](https://www.hella.com/press/assets/media_global/1575_Brief_info_90mm_LED_Module_HELLA_EN.pdf)

**Applied to the existing headlamp module:**

- Rounded dark housing, two separate reflector bowls and light-source discs.
- Convex transparent lens shapes plus a separate clear outer cover and gasket.
- Illustrative optical-shield detail, segmented DRL shapes and an **amber**
  direction indicator (replacing the previous red brake-material proxy).
- Seven rear heat-sink fins, mount tabs, fastener shapes and a connector with
  two pin details.
- The reference image now uses front-fascia context rather than a rear-lamp photo.
- The existing Mercedes front-nose builder also gains two small clear convex
  lens caps at its existing lamp positions; axle/body datums are unaffected.

The standalone twin-module enclosure is **not a measured HELLA R 80 or a
Tourismo headlamp**. Its lens/reflector form, shell, fin arrangement, gasket,
fasteners and material shader settings are illustrative. The shield does not
produce a validated cutoff; the generic mesh has **no validated traffic
handedness, light distribution, thermal performance, sealing or approval**.
A display glow is not a road beam or a headlamp compliance test. No real
vehicle conversion or lamp replacement is recommended by this model.

## Integration and inspection

- `tools/vehicle_parts.js` updates `buildSeat`, `buildCockpit`,
  `buildHeadlampModule`, the existing material factory and two front-nose lens
  details. All original public builder interfaces remain available.
- Seat changes appear on the original passenger-seat plinth and the four
  existing bulk sample seats. Dashboard/headlamp detail appears on their
  original showroom/brand-kit builders. The full running coach interior has
  **not** been replaced with these seat/dashboard studies.
- `tools/engineer_yard.js` retains the existing parts and reference photos,
  exposes label sprites for close-up visibility, and adds source links and
  specific refinement notes to the existing three Production entries.
- `tools/engineer_yard.html` frames these three items at useful scale and pauses
  the selected turntable. Oversized scene labels and wall photo panels are
  temporarily hidden for a clean close-up; **Yard overview** restores them.
  The reference photo remains available in the Production panel.
- All new part dimensions and original procedural textures remain labelled as
  artistic. No OEM CAD, commercial model or newly downloaded texture is used.
- Same existing simulation boundaries: inspecting a part does not commission,
  build, certify, change saved inventory or modify vehicle seating capacity.

## Verification

Passed:

```sh
node tests/parts_refinement_tests.js
node tests/vehicle_parts_tests.js
node tests/engineer_yard_tests.js
node tests/bulk_parts_tests.js
# Live workshop + Playwright/Chromium:
node tests/parts_refinement_browser_smoke.cjs
```

The new unit test checks rounded geometry, finite coordinates/normals, material
separation and deterministic grain pixels, belt/trim details, dashboard
subassemblies, wheel orientation, lamp lenses/fins/connector/amber indicator,
safe missing-canvas fallback and unchanged builder/showroom interfaces.

The live test checks the actual three enhanced meshes and leather texture in
the existing Production panel, paused close-ups, source links, restoration of
labels/photos, narrow-screen containment and unchanged garage/checklist/lot
state. Software-rendered screenshots of the seat, dashboard and lamp were
reviewed in the real garage. They are visual checks, not approval of physical
engineering fidelity. Tooling and scratch screenshots remain in ignored
`.cache/`; no browser binary is added to Git.

## Continue on the same parts list

Next refinement candidates are the existing doors/seals and mirrors, cooling
hoses/fan/shroud and engine accessories, followed by interior lighting and
screens. Detailed wiring and gearbox internals still remain simplified
bench proxies. Each should be researched and enhanced in place; none needs a
new production-management panel. A truly accurate coach still requires
variant-matched drawings, licensed reference assets and validated geometry.
