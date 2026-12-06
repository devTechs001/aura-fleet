# Driver character motion and MAN Lion’s Coach study — development 13

Research accessed **6 December 2026**. Route: `/scania-coach` (driver), `/man-coach` (MAN). This revision adds parked character animation and **starts**, rather than finishes, a separate MAN vehicle. Neither is a driving/autonomy certification.

## 1. Driver: life without claiming cognition

`tools/driver_life.js` is a deterministic, instance-local animation controller. It drives the existing CC0 synthetic head and original uniform body; no new third-party assets, identifiable person, camera permission, network API, microphone, face tracking or recording.

- Small chest expansion about its own centre and millimetre head/collar displacement model breathing.
- Bounded head yaw/pitch produce subtle idle gaze/posture changes. Three profiles—attentive professional, welcoming host, calm on break—adjust timing/amplitude, not intelligence or mood inference.
- Irregular deterministic blinks deform a feathered region of the existing eyelid mesh. The eyeballs are hidden only at near closure. This is a lightweight deformation, not a production facial rig; normals are not recomputed during the blink.
- Explicit greeting/nod, mirror-check, instrument-check and entry-look cues are available in the driver controls. Opening the door requests an entry glance; the acknowledgement key requests a greeting; toggling dashboard illumination requests an instrument glance. These are scripted event reactions, not detection of passengers or traffic.
- No waving, standing, speaking, walking, lip sync or fabricated mocap. Hands remain on the wheel and retain the existing steering/column inverse kinematics. Animation does not alter steering targets.
- **Pause driver motion** freezes animation. **Reduced driver motion** immediately restores the neutral pose/eyelids and suppresses cues. Operating-system reduced-motion preference is read and watched, including in the manufacturing/yard uses; a preference listener is removed on driver disposal. Hidden inspector tabs suspend the timeline instead of catching up with a jump.
- First-person head exclusion and driver visibility continue to work independently. No new manufacturing kit or save migration: Scania remains 26 kits / 47 project passenger places.

Geometry and texture provenance is unchanged: [human-texture revision 12](scania_human_texture_12.md), [CC0 credits](../../assets/characters/driver/CREDITS.md).

## 2. MAN research method and exact scope

**Selected baseline:** European left-hand-drive, diesel **MAN Lion’s Coach, two axles, 12,101 mm**, using the currently accessible base data sheet and the modern SmartSelect cockpit literature. This is a catalogue-based study, **not a claim that every option was installed on one identified VIN/model year**. The data-sheet artwork filename contains `20230918`; the online family brochure and model-year update establish the newer cockpit context. Documents can change at the same URL; no immutable manufacturer revision or type-approval drawing was available.

Why this variant: the base data sheet directly specifies length, width, height, wheelbase, turning circle and permissible total mass, without the three-axle C sheet’s ambiguous parsed mass. The 13.091 m C, 13.361 m C and 13.901 m L are explicitly retained as alternatives, not blended into the model. The 2025 TSV 1860 vehicle is a **510 hp / 34-seat custom C**; the electric Lion’s Coach E is another vehicle altogether.

### Primary-source ledger

Only OEM documents support the numeric baseline. Images found on Pinterest or game-mod sites were rejected as dimensional evidence and are not shipped. The repository’s MAN TGX exploded diagram depicts a **truck**, not this coach, and is not used. Manufacturer photos/PDF artwork are linked, not redistributed as textures or purported free CAD.

| ID | Manufacturer source | What it establishes |
| --- | --- | --- |
| S1 | [Base two-axle data sheet](https://media.man.eu/is/content/MAN/man-bus-datenblatt-lions-coach-enpdf) | 12,101 × 2,550 × 3,870 mm; 6,060 mm wheelbase; 20,880 mm turning circle; 19,700 kg permissible total; D2676 LOH; 440/480 hp options; 53/11.7 maxima |
| S2 | [Coach C two-axle sheet](https://media.man.eu/is/content/MAN/man-bus-datenblatt-lions-coach-c2-enpdf) | Distinct 13,091 mm / 7,050 mm wheelbase / 23,400 mm circle / 59-seat maximum variant |
| S3 | [Coach C three-axle sheet](https://media.man.eu/is/content/MAN/man-bus-datenblatt-lions-coach-c3-enpdf) | Distinct 13,361 mm / 6,060 + 1,470 mm axle spacing / 20,960 mm circle / 57-seat maximum variant |
| S4 | [Coach L sheet](https://media.man.eu/is/content/MAN/man-bus-datenblatt-lions-coach-l-enpdf) | Distinct 13,901 mm / 6,600 + 1,470 mm axle spacing / 22,256 mm circle / 61-seat maximum variant |
| S5 | [Technical data](https://www.man.eu/global/en/bus/coaches/the-man-lion_s-coach/technology-and-specifications/man-lion_s-coach-technical-data.html) | D26 family, gearbox distinction, variant capacities, catalogue assistance functions |
| S6 | [Comfort and driver’s workplace](https://www.man.eu/global/en/bus/coaches/the-man-lion_s-coach/comfort/man-lion_s-coach-comfort.html) | 12-inch digital instrument display; separate 7-inch media display; SmartSelect turn/push/touch control; two steering-wheel button islands |
| S7 | [Lion’s Coach brochure](https://www.man.eu/content/dam/man/countries/doc/bw-master/bus/broschueren/lions-coach/man-bus-lionscoach-en.pdf/_jcr_content/renditions/original./man-bus-lionscoach-en.pdf) | 440/480/520 hp family; adjustable multifunction wheel; left-side electric parking-brake switch; cockpit architecture and assistance limitations |
| S8 | [Model-year 2024 update, published 24 Jan 2025](https://press.mantruckandbus.com/corporate/international-success-story-man-lions-coach-awarded-coach-of-the-year-in-spain/) | New electronics/SmartSelect cockpit and Euro 6e D26 update. Marketing consumption improvements are not a fuel model |
| S9 | [TSV 1860 delivery, 2 Sep 2025](https://press.mantruckandbus.com/corporate/fresh-lion-power-on-wheels-tsv-1860-munich-receives-new-man-lions-coach/) | Particular 13.36 m, 375 kW/510 hp, 34-seat team coach. Configuration-specific counterexample to mixing family maxima and installed capacity |

**Extraction caution:** S3 returned `2,530 kg` for permissible total mass. This is not credible as a coach gross mass and appears to have a missing digit. The original PDF was not independently visually verified, so **C3 total mass is deliberately withheld**, not silently repaired by borrowing S4’s 25,530 kg.

### Selected published parameters, with semantics

| Parameter | Value / source | Interpretation |
| --- | --- | --- |
| Nominal body length / width | 12.101 / 2.550 m, S1 | Not a mirror-to-mirror envelope |
| Overall height | maximum 3.870 m, S1 | Catalogue max, not surveyed ride height |
| Axles / wheelbase | two / 6.060 m, S1 | No steered tag from the Scania study |
| Turning circle | 20.880 m, S1 | **Diameter/circle, not radius**; displayed as reference, not a simulated achievement |
| Permissible total mass | 19,700 kg, S1 | Not kerb mass, axle load or payload |
| Engine selected | D2676 LOH straight-six; 12,419 cm³; 353 kW / 480 hp; 2,450 Nm, S1 | One sheet-supported output step; no invented torque curve or RPM points |
| Gearbox selected | 12-speed TipMatic Coach automated manual, S1/S5 | Not the optional six-speed EcoLife automatic; no invented ratios |
| Maximum seats / luggage | 53 / 11.7 m³, S1 | Manufacturer maxima, not simultaneously proven installed values |

### Project assumptions—visible in the UI and profile

`tools/man_profile.js` separates the selected published parameters, variant comparison, sources and assumptions. Null fields explicitly preserve unknown kerb mass, axle loads, engine map and transmission ratios.

The independent geometry uses an assumed **2.710 m front / 3.331 m rear overhang split**, whose sum plus the published wheelbase equals the nominal length. There is no claim that these individual overhang values were measured from a manufacturer drawing. **315/80 R22.5 reference tyres**, 0.5375 m unloaded radius, 2.16 m track, dual-wheel spacing, body curvature, lights, conventional mirror fitment, entry/step coordinates, cockpit placement, floor height and seat pitch are **unverified project packaging**. The wheel mesh is generic reusable geometry, not an OEM wheel specification.

The 41-place demonstrator contains 18 double groups plus five rear places. A gap on the right is reserved for the illustrative service/entry area. This is **not a certified seat plan**, accessibility assessment, evacuation test, luggage-volume computation or an attempt to force the 53-seat maximum into unmeasured geometry.

Steering is parked, bounded project geometry with a fixed rear axle and inner/outer differentiation. ±32° centre steer and ±540° wheel travel are assumptions. There is no road physics, rear steering, kinematic path test against the published circle, moving tyre rotation or steering-ratio validation. Door travel is an illustrative hinged animation, not measured plug-door kinematics.

## 3. What is implemented for MAN

- An independent module and route, **not** `Scania.build()` with badges changed. It imports only the MAN profile and reusable generic wheel/material helpers.
- Separate two-axle frame/engine packaging, six tyre meshes (dual rear), open wheel-arch side skins, single front windscreen study, rear service ventilation, roof/HVAC envelope, luggage seams, mirrors, lamps and right-side entries.
- Independently authored lower driver platform and dashboard, 12-inch cluster reference, separate 7-inch media reference, SmartSelect controller and left parking-brake switch. Screen content is illustrative, not functioning vehicle/CAN software. The driver seat is hidden only in the close cockpit inspection preset to avoid camera occlusion.
- Exterior/front/side/rear/cabin/cockpit presets, removable shell/roof, dimension datum box, door/steering controls, orbit/zoom/pinch, mobile layout and in-page manufacturer source ledger.
- **No MAN production order/installed stock** yet. Mercedes and Scania sites, records and save revisions remain untouched. The reserved campus plot remains reserved. This research studio does not unlock a fabricated MAN manufacturing line.

## 4. Validation and next accuracy gates

Automated tests cover deterministic idle/cues/blinks, invalid inputs, pause/reduced motion/hidden timeline, eyelid deformation and neutral reset, first-person exclusion, instance isolation, existing steering hand contacts; MAN source/variant contracts, immutable dimensions vs assumptions, six tyres/two axles/41 seats, separate cockpit, bounded control inputs, door/cutaway/disposal and same-origin routes. Both suites are explicit CI steps.

The browser smoke covers actual four driver textures, character selection/cue/pause, OS reduced-motion changes; MAN exterior/cutaway/cockpit, open doors, steering/centre, 390px mobile and console/shader errors. Screenshots are ignored validation artifacts, not checked-in binary deliverables.

Before any high-fidelity/road-ready claim: acquire and verify dimensioned manufacturer body/axle/door drawings and exact model-year configuration; verify tyres/track/overhangs/axle loads; validate cockpit ergonomics and seat/aisle/emergency-exit clearances; replace the packaging surfaces with referenced bodywork; validate steering/door kinematics and systems individually. The independent MAN factory workflow is a subsequent task, not represented as completed here.


### Recorded local results (6 December 2026)

- All **33** explicit workflow JavaScript suites passed, including both new suites.
- TypeScript typecheck and Vite production build passed; no committed UI bundle changed.
- All **281** Python tests and **2/2** CTest targets passed; C++ preview and unit-test targets built successfully.
- Combined new driver-life/MAN browser smoke passed, including OS reduced-motion changes and 390px mobile, with no page/shader errors.
- Existing driver/steering browser regression passed: all four local textures, uniform/skin/visibility, first-person head exclusion, reach/tilt/full lock, actual 3D rim drag, keyboard/pointer hold/release and mobile portrait, with no page/shader errors.
- Final MAN-specific visual check passed after correcting the lower cockpit floor, wheel-dish orientation and close-view camera; exterior/cockpit/mobile screenshots were inspected locally.

These are local validation results, not a remote CI run or road/safety approval.

## Continued research — development 14

[MAN sample refinement 14](man_samples_14.md) adds the March 2026 seating-option
brochure and a sample-to-feature ledger, then develops the independent cabin.
It also resolves the earlier **withheld C3 permissible mass** using an explicit
C3 entry in the separate OEM family brochure: **25,530 kg**. This supersedes the
revision-13 withheld-value note without claiming the original sheet parser was
correct or altering the selected base coach's 19,700 kg value.
