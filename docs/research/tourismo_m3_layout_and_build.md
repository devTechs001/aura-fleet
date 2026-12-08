# Mercedes-Benz Tourismo M/3: layout and build research

Research date: 2026-12-04. Scope: **only the third-generation Tourismo M/3
(16 RHD), 13.115 m, three axles**, introduced in 2017. Here “RHD” is the
manufacturer's high-deck model designation, not proof of steering-wheel side.
The layout below is a digital modelling reference, **not a shop drawing, OEM
repair manual, manufacturing instruction or safety certification**. We have
not located an authorized, fully dimensioned body/structure drawing or a
vehicle-specific bill of materials.

![Original schematic of the Tourismo M/3 envelope and axle datums](tourismo_m3_reference_layout.svg)

The diagram is an original **datum schematic**, not a traced body outline. It
shows published and derived dimensions, not a real panel, frame or tyre shape.

Latest custom-coach response/cockpit follow-up: [progressive pull-away and open knee-bay refit](mercedes_heavy_cockpit_18.md). This does not change the published envelope or establish a new OEM variant.

## 1. Source set and drawing availability

| Source | What it establishes | Limit / rights |
|---|---|---|
| [Mercedes-Benz Tourismo facts PDF](https://www.mercedes-benz-bus.com/gb/en/models/tourismo-rhd/facts-tourismo-rhd.pdf), pp. 2–4 | Four variants, M/3 dimensions, axles, cabin heights, suspension, brakes, capacities and outline illustrations. | Current published configuration; not a dimensioned structural drawing. No permission to redistribute its imagery assumed. |
| [Mercedes-Benz “The new Tourismo” technical brochure, 07/2018](https://www.buildersbuses.net/public/MB-NTO-2-EN-07_18.pdf), pp. 2–5 | M/3 identified as 16 RHD C 410.560-13 in this market, dimensions and turning-circle schematic; historical powertrain tables. | German-market example; seating and legal weights vary. Not a fabrication drawing. Hosted by a third party. |
| [CCvision Merc_807](https://www.ccvision.de/en/car-special-cloud/Merc_807) | Explicitly identifies **Tourismo M/3 16RHD, from 2017**; shows front, back, left and right outline previews and lists AI/EPS/CDR/DXF. | Commercial, €24 shown when checked; pricing and rights may change. The vendor warns 2-D curves and glass can be inaccurate and original dimensions must be checked. Not purchased or imported. |
| [Hum2D 2017 Tourismo blueprint](https://hum2d.com/clipart/mercedes-benz-tourismo-rhd-bus-2017-blueprint/) | Lists front/back/two side/top images and vector options. | Page does **not** establish M/3 or axle configuration. License and correct variant need confirmation; not acquired. |
| [Bus & Coach Buyer 2017 launch report](https://www.busandcoachbuyer.com/tourismo-shows-versatility/) | Specifically captions a 13.1 m M/3 photo; describes third-generation structure and exterior. | Editorial photography, not an orthographic or measured drawing; rights not cleared for distribution. The green launch example is M/2, not M/3. |
| [Motor1 launch material, 2017](https://www.motor1.com/news/149431/2017-mercedes-tourismo-rhd-debut/) | Launch photographs and republished manufacturer description, including front collision guard and 480 L two-sided tank behind front axle. | Vehicle/photo variant must be identified individually. Images are references only, not game textures. |
| [Bus & Coach Buyer Hoşdere visit, 2015](https://www.busandcoachbuyer.com/mercedes-benz-takes-gas-route-citaro-ngt/) | Historical factory-stage description and photos of shell, dip, seat and engine installation. | **Predates the 2017 generation**; supports a plausible plant workflow, not an exact 2017 M/3 work instruction. |

Reference photos already in `assets/reference_blueprints/parts/` are not
verified for redistribution. No image, logo, vendor outline, texture or
marketplace bus model is incorporated by this research. An individually
licensed M/3 orthographic set or measurements of an actual M/3 are still
needed before calling the surface shapes accurate.

## 2. Pinned envelope and axle datums

[2018 brochure](https://www.buildersbuses.net/public/MB-NTO-2-EN-07_18.pdf),
M/3 column; [current manufacturer facts](https://www.mercedes-benz-bus.com/gb/en/models/tourismo-rhd/facts-tourismo-rhd.pdf).
Values are nominal, not construction tolerances. Height includes A/C in the
2018 sheet; other equipment, ride height and measurement methods matter.

| Datum | Value |
|---|---:|
| Body length, width, height | 13.115 × 2.550 × approximately 3.680 m |
| Front overhang | 2.890 m |
| Front → drive axle | 6.090 m |
| Drive → trailing axle | 1.350 m |
| Trailing axle → rear end | 2.785 m |
| Nominal tyre | 295/80 R 22.5; arithmetic unloaded diameter 1.0435 m, **not measured rolling diameter** |
| Centre aisle / driver floor above road | 1.370 / 0.910 m |
| Seat platform above aisle / aisle headroom | 0.150 / approximately 2.014 m |
| Front-door clear width / first-step height | 0.770 / approximately 0.355 m |
| Luggage compartment | approximately 9.9 m³ without stated deductions |

Check: 2.890 + 6.090 + 1.350 + 2.785 = 13.115 m.

For the current renderer's convention (`+x` forward, vehicle centre at 0,
road at y=0, lateral centre at z=0), the longitudinal datum conversion is:

| Position | Distance from rear end (m) | Centre-origin x (m) |
|---|---:|---:|
| Rear end | 0.000 | -6.5575 |
| Trailing axle | 2.785 | -3.7725 |
| Drive axle | 4.135 | -2.4225 |
| Front axle | 10.225 | +3.6675 |
| Front end | 13.115 | +6.5575 |

The brochure's 2.550 m exterior width is **not** the wheel-centre track or
frame-rail width. Tyre deflection, exact axle track, body section profiles and
attachment locations were not found in the sources above. Do not infer them
from this schematic. The 2018 German brochure gives rear-door clear width
590–650 mm depending on seating, whereas the currently published table lists
900 mm for M/3; treat as a configuration/version conflict, not an interchangeable
universal dimension.

## 3. Body, structure and parts: what is actually supported

- **Structure:** the 2017 launch account describes a higher-strength carbon
  steel body structure and full-shell cataphoretic corrosion protection. The
  launch material describes an annular frame system meeting R66.02. It does
  **not** publish rail cross-sections, hoop spacing, weld design or a CAD
  skeleton. A simple two-rail ladder is not evidence of the actual shell.
- **Exterior:** the 2017 report describes a more curved front, under-front
  panelling and a rear aerodynamic break-away edge; the M/3 photo is a useful
  visual reference, but perspective does not provide measured section curves.
  The current procedural grille, lamps, windshield, body sides and seams are
  hand-authored studies, not validated against a dimensioned M/3 body.
- **Axles:** the current facts list ZF RL 82 EC independent front suspension,
  Mercedes-Benz RO 440 drive axle and independently suspended actively steered
  trailing axle, plus electronically levelled air suspension. The 2017 launch
  report instead names RL 75 E at the front: do not silently mix those versions.
- **Braking:** pneumatic discs on all axles, EBS, ABS and secondary water
  retarder are listed; the rendering and simplified physics are not proof of
  an actual vehicle's braking performance.
- **Powertrain and tanks:** 2018 M/3 brochure specifies an OM 470, with multiple
  ratings. The 2017 press text says the 480 L double fuel tank is behind the
  front axle and the 40 L AdBlue tank is on the right behind that axle. Tank
  **geometry, exact mounts, plumbing and clearance** remain unverified.
  The GO 250-8 in the simulation is a historical choice; the current sheet
  lists different transmission options. The precise simulated engine/gearbox
  combination is not yet verified for an individual M/3.
- **Interior:** nominal floor, step and headroom values above are sourced.
  Exact seat pitch, bulkheads, luggage-door divisions, glazed door outlines,
  mirrors, dashboard variant and upholstery depend on chosen specification.
- **Safety:** Front Collision Guard is described as a transverse member and
  energy-absorbing components with a movable driver workplace. Exact geometry,
  materials and validated performance are not public in these sources. Any
  representation is visual only; do not claim R66.02 or crash compliance.

## 4. Project state after the first construction piece

The first piece is a **visual axle-and-wheel layout**, not a finished chassis:

- Both Mercedes definitions now use the nominal 13.115 m shell and contain
  front, drive and tag wheel pairs at rear-origin x=10.225, 4.135 and 2.785 m.
  The drive view uses these exact positions, aligns its wheel-arch accents to
  them, and associates its visual propshaft with the drive rather than tag.
- The workshop display uses the same published longitudinal datums, turns
  its wheel assemblies laterally and places their detailed faces outboard.
  Wheel radius is the arithmetic 0.52175 m from the tyre marking.
- The lateral positions are **visibility placeholders**, not measured track
  widths. The drive-axle tyre is still one wide proxy per side, not verified
  dual tyres; there are no properly cut wheel wells or validated hub geometry.
  Front/tag suspension is not a model of real control arms or air springs.
- The added tag wheels roll visually but remain fixed in steering. The real
  M/3 has an actively steered trailing axle; the game's existing two-axle
  bicycle physics, wheel loads and rear-road input have not been extended to
  simulate it. Do not claim correct swept path, dynamics or tyre loads.
- The chassis/underbody remains a visual ladder-rail proxy, not a sourced
  integral annular structure. Some generic chassis, tank and drivetrain parts
  are also added separately in the driving view, so duplicated or conflicting
  geometry needs inventory before rebuilding the structure.

Checks: `tests/vehicle_parts_tests.js` checks both vehicle definitions and the
workshop datums/orientation; `tests/rig_tests.cpp` checks the parsed rig;
`tests/tourismo_axles_browser_smoke.cjs` checks the live workshop and driving
assemblies and matching arches. These tests verify construction and placement,
not OEM geometry or real-world performance. A separate software-rendered
screenshot attempt timed out; the latest axle layout has not been visually
approved from a screenshot.

### Second piece: workshop framework study

`buildTourismoFrameStudy` in `tools/vehicle_parts.js` constructs a separate
front/centre/rear ring-and-rail visual study, displayed at the chassis line in
`/workshop`. It stays within the published envelope and marks the 1.370 m aisle
datum; its beam locations, sections, joints, mounting points and apertures are
**unverified placeholders**. It is not an OEM structure, safety model or
manufacturing procedure. It is not attached to the driveable vehicle or the
session-only production evidence. The separate test
`tests/tourismo_frame_browser_smoke.cjs` verifies its workshop inspection path
and that inspection leaves the production count unchanged. Unit tests check
that its subgroups and bounds are finite. A standalone software render was
inspected, not a dimensional validation against OEM drawings.

### Third piece: isolated floor-height sample

The [2018 M/3 brochure](https://www.buildersbuses.net/public/MB-NTO-2-EN-07_18.pdf),
dimensions and weights table, specifies approximately 1,370 mm road-to-aisle
floor, 150 mm platform height above aisle, approximately 910 mm road-to-driver
floor, and approximately 355 mm first-step height at door 1. It also specifies
an approximately 2,014 mm standing height in the aisle and 770 mm internal
width for door 1. The [current Mercedes data](https://www.mercedes-benz-bus.com/gb/en/models/tourismo-rhd/facts-tourismo-rhd.pdf)
independently lists the same nominal aisle, pedestal, entry-height and front
opening figures for M/3. Measurements are nominal and depend on configuration
and vehicle ride height, not fabrication tolerances.

For a fixed road datum of y=0 the illustrative aisle surface is y=1.370 m,
and the platform top is y=1.370 + 0.150 = **1.520 m**. The approximately
0.910 m driver floor and 0.355 m first step are not placed in this study:
we lack their position, tread count, plan shape and transition geometry. The
2.014 m headroom is a clearance value, not a complete ceiling profile.

`buildTourismoFloorStudy` creates a short, detached sample with an aisle and
two raised platforms. In `/workshop`, **Production → Inspect Mercedes floor
datum study** focuses the sample on its display stand. Only the nominal top
heights are source-backed; the 2 m sample length, 0.65 m aisle and platform
widths, slab thickness, material, extent and stand are arbitrary display
choices. It has no door or wheel-well apertures, structure, attachments,
seat mountings, or validated accessibility/clearance. It does not connect to
the frame, the driving vehicle, or the simulated production checklist.
Further floor work is blocked on a measured floor plan, usable sectional
geometry, openings and attachment details for the selected configuration.

`tests/vehicle_parts_tests.js` checks the actual top heights, finite meshes
and separate platform sides; `tests/engineer_yard_tests.js` checks the workshop
object and control wiring. `tests/tourismo_floor_browser_smoke.cjs` exercises
inspection and session counts when browser dependencies are available; it was
not run in this environment. These are software checks, not a fit or safety
validation.

### Detached wheel-arch panel study

`buildTourismoWheelArchStudy` makes a single open-bottom, curved panel sample
beside a reference wheel, independently inspectable from **Production → Inspect
Mercedes wheel-arch study**. The sample is detached from the frame and the
vehicle: it does not alter the drive body, axle positions, physics, garage
commissioning or production evidence. The existing [2018 brochure](https://www.buildersbuses.net/public/MB-NTO-2-EN-07_18.pdf)
lists 295/80 R 22.5 tyres for M/3; the arithmetic **unloaded nominal** radius
is 22.5 × 0.0254 / 2 + 0.295 × 0.80 = **0.52175 m**, not a measured rolling
radius. The 0.650 m semicircular opening radius, vertical sides, panel envelope,
reference-wheel positioning and paint are arbitrary visual study parameters.
They do not establish wheel travel, steering clearance, tyre deformation,
opening shape, inner liner, fixings or actual M/3 dimensions. Obtain licensed
model-specific drawings and engineering review before fitting, fabrication,
or structural or safety claims. The browser and unit tests check the open
cutout and inspection behaviour only, not vehicle fit.

### Configuration conflicts to resolve before engineering the vehicle

The 2018 German example states 24,000 kg maximum gross weight and 11,500 kg
maximum drive-axle load, while the current facts sheet lists 24,750 kg and
12,600 kg respectively. Limits depend on market, configuration and date; axle
limits cannot simply be added to determine permissible vehicle gross weight.
The simulation currently uses the latter pair in its description, but a
specific vehicle has not been established. The 2018 M/3 minimum turning circle
is approximately 21.030 m, while the current sheet lists 21.428 m. Neither is a
validated result for the simplified two-axle simulation; the real M/3 tag
actively steers. The simulation's `trackWidthM` is 2.55 m, which matches body
width, not a verified wheel track. Treat this and other unsourced mass, inertia,
tyre and control parameters as simulation assumptions pending vehicle-specific
data; do not derive engineering sign-off from them.

### M/3 seating and exterior finish review

The [current Mercedes facts table](https://www.mercedes-benz-bus.com/gb/en/models/tourismo-rhd/facts-tourismo-rhd.pdf)
separately lists **1/55 standard seating** and **59 maximum passenger capacity**
for the M/3. The [2018 brochure](https://www.buildersbuses.net/public/MB-NTO-2-EN-07_18.pdf)
also lists 1/55 as standard. Passenger capacity is not a verified 59-seat floor
plan: neither source specifies the seat count, pitch, door, toilet or luggage
arrangement for that maximum configuration. Retain the existing 55-seat game
configuration until that layout and local requirements are confirmed. The
procedural saloon is not yet a verified 55-seat plan either. The larger 13.935 m
Tourismo L is a different model, not a reason to stretch the M/3.

[2017 M/3 launch reporting](https://www.busandcoachbuyer.com/tourismo-shows-versatility/)
describes a more curved front, under-front panelling, shaped mirror arms and a
rear break-away edge. [Contemporary launch coverage](https://www.keybuses.com/article/daimler-unveils-new-look-tourismo)
describes a body-colour front mask with optional chrome, while the current
[manufacturer page](https://www.mercedes-benz-bus.com/gb/en/models/tourismo-rhd.html)
describes aerodynamic surfaces and swage lines. Photographs are visual cues,
not dimensioned profiles. RGB colours, clearcoat and procedural reflections in
the prototype are art-direction choices, not factory paint codes or measured
optical properties; the sky environment is a synthetic reflection, not a live
reflection of nearby vehicles or buildings. Headlight outlines, joins,
curvature and panel gaps still require comparison against licensed orthographic
M/3 views or measurements.

### Split windscreen study

The user specified a **vertical** division between left and right curved
panes. This is a user-directed styling
concept, not evidence of an actual Tourismo M/3 OEM configuration; the uploaded
split-glazing references are not identified as Tourismo drawings. Both curved
panes, their gap, divider and perimeter seals are procedural estimates. The
same geometry is used in the standalone showroom part and assembled fascia;
cockpit transparency remains linked across both panes. This does not establish
material specifications, glazing approval, dimensions, tolerances, visibility,
wiper coverage, mounting or structural safety. Obtain model-specific licensed
drawings and qualified engineering before any physical manufacture.

The separately inspectable M/3 chassis study in the showroom now marks front,
drive and trailing stations using the published longitudinal datums, with
separate illustrative wheel-end groups for front/tag and a driven-axle marker.
The current facts sheet lists an independent front and actively steered,
independently suspended trailing axle, but our links, air-spring locations,
track width, brakes and ladder-style support geometry remain placeholders. The
rear tag does not steer and the chassis study is not fitted to the drivable
coach. No physical fabrication, suspension kinematics, structural integrity,
swept path or vehicle handling is validated.

## 5. Factory workflow: reference, not a claim of real manufacturing

The 2015 Hoşdere visit reports substructure segments and front/rear frames
being brought together, followed by front, rear and roof assembly in large
jigs; corrosion pretreatment and cathodic dip; paint and inspection; then
line assembly, driveline, glazing/interior, seats through the front screen
opening, and finishing checks including a water test and road testing. This
report predates the target generation. It is a **historical plant overview**,
not a validated workstation sequence, weld schedule, coating specification or
shop-floor procedure for our simulated M/3. A current manufacturer procedure
would be needed before claiming otherwise. The garage's commissioning and
production checklist are simulated evidence gates, not real manufacturing,
inspection or homologation.

## 6. Proposed one-piece-at-a-time digital order

Do not advance to other vehicle brands until the Mercedes has been reviewed.
Each item requires a matching source/configuration, a separately inspectable
part, dimensional/fit checks, and workshop + drive regression where relevant.

1. **Datum and axle layout (first visual pass done):** the six wheel positions,
   nominal radius and workshop orientation are in place. Wheel-well cutouts,
   measured lateral track, proper duals, suspension and tag steering remain.
2. **Integral skeleton study (initial visual piece):** separate
   front/middle/rear framework groups now exist in the workshop. Their shape,
   cross-sections, joints and openings remain approximations until source
   drawings or measurements are obtained; assembly remains outstanding.
3. **Floor, door apertures and wheel arches (partial):** separate aisle/platform and wheel-arch samples are in the workshop. Front-step
   geometry, actual floor plan, door apertures and wheel-arch profiles still
   require evidence.
4. **Front, side and rear outer panels:** use verified M/3 front/side/rear
   references, match openings and joins, then review contour in all views.
5. **Suspension, wheels, brakes and steering:** distinguish front, driven and
   steered trailing systems; prototype and test behaviour separately.
6. **Drivetrain and auxiliaries:** source precise mounting and component
   shapes before positioning; avoid inventing tank or exhaust geometry.
7. **Glass, doors, interior, seats and finishing:** configure to one vehicle;
   do not label a colour study as a real licensed operator livery.
8. **Assembly and validation:** check dimensions and fits against evidence;
   inspect in workshop and drive, check interaction and regressions, and
   document what still differs. No simulated step grants real certification.
