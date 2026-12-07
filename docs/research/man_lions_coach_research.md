# MAN Lion's Coach — Company & Technology Research

Grounding ledger for the MAN Lion's Coach work: company technology sourced from
MAN Truck & Bus press material, official datasheets and the bus press, mapped
onto what `tools/man_coach.js`, `data/vehicles/man_lions_coach.json` and the
`tools/man_manufacturing.js` parts factory ship. Written to be parsed by the
usual sweep tooling (mechanics terms × parts term pairs).

Sources: MAN Truck & Bus press releases (press.mantruckandbus.com), official
Lion's Coach datasheet (media.man.eu), Busworld 2023 coverage
(truckbusworld.com), MAN Georgia Lion's Coach brochure (man.com.ge),
Lectura specs, magyarbusz.info. Dated facts as published (2023–2025).

## 1. The product family

The Lion's Coach is MAN's intercity/touring coach, built on the integral
skeleton body (ECE R66.02 rollover). Four body variants share the 2,550 mm
width and 3,870 mm height (source: official datasheet, dimensions with mirrors
and roof pods):

| Variant | Length | Wheelbase | Turning circle | Max seats | Luggage | GVW |
|---|---|---|---|---|---|---|
| Lion's Coach 12.1 m (C, 2-axle) | 12,101 mm | 6,060 mm | 20,880 mm | 53 | 11.7 m³ | 19,700 kg |
| Lion's Coach 13.1 m (C, 2-axle) | 13,091 mm | 6,060 mm | 23,400 mm | 59 | 14.3 m³ | 20,600 kg |
| Lion's Coach 13.4 m (C, 3-axle) | 13,361 mm | 6,060 + 1,470 mm | 20,960 mm | 57 | 11.8 m³ | 25,530 kg |
| Lion's Coach L 13.9 m | 13,901 mm | 6,600 + 1,470 mm | 22,256 mm | 61 | 13.2 m³ | 25,530 kg |

385/65 R22.5 low-resistance tyres. 2+1 seating at 750–800 mm pitch; toilet,
kitchen, fridge and 11.7 m³ luggage capacity on the 12.1 m body.

**Our model** is the 12.1 m two-axle coach: `man_profile.js` publishes
`dimensionsMm [12101,2550,3870]`, `wheelbaseM 6.06`, `turningCircleM 20.88`,
`gvwKg 19700`, `seats 53`, `luggageM3 11.7` — every number verified against
the datasheet (update-everywhere sweep `3415201`).

## 2. Driveline — D 2676 LOH, Euro 6e

Vertical 6-cylinder inline diesel (R6), 12,419 cm³, common rail, turbo with
integrated retarder flange ("D26 coach engine"). Current power steps after the
Busworld 2023 update (D26 platform, ~2.5% lower fuel consumption):

- 324 kW (440 hp) / 2,250 Nm — 6-speed manual only
- 353 kW (480 hp) / 2,450 Nm — TipMatic 12-speed AMT or 6-speed automatic
- 382 kW (520 hp) / 2,650 Nm — TipMatic (TSV 1860 reference coach runs this)

Pre-2024 steps were 316/346/375 kW (430/470/510 hp). Euro 6e emissions level
(manufacturing publication update 2025-06-27 in our records). **Our model:
353 kW / 2,450 Nm with the 12-speed AMT** — the data JSON and the generated
`manufacturing-csv` both ship 353/2450; `man_profile.js` stages 324/353/382.

## 3. Transmission & chassis tech

- **MAN TipMatic 12-speed AMT** with touch-action column stalk (right of the
  wheel), EasyStart manoeuvring, intarder/retarder integration.
- **MAN VASC** (speed-dependent lowering of the air suspension): the body drops
  ~2 cm above 70 km/h, cutting drag and raising stability.
- **EBS9** electronic braking system with BrakeMatic, ESP, roll-out control.
- **MAN EfficientCruise 3** (predictive cruise, 3 km GPS lookahead) and
  **EfficientRoll** coasting; MAN EfficientCruise A (topographic shutoff).
- Independent front suspension, hypoid rear axle with planetary hub reduction.

## 4. The 2024 model-year update (Busworld 2023)

A new E/E platform with cybersecurity architecture carries:

- **12-inch digital instrument cluster** + **7-inch media display** with
  **MAN SmartSelect** turn-and-press controller on the console; new multifunction
  steering wheel with height/tilt adjustment.
- **Electric parking brake**: switch left of the driver; engages automatically
  when parked, releases automatically on move-off.
- **Full-LED headlamps and tail lamps** with new light signature.
- MAN EfficientLine passenger seats; QR-code seat control on the premium coach.

## 5. OptiView — digital mirror replacement

MAN OptiView replaces the main mirrors with **two cameras per side** feeding
**A-pillar displays with automatic brightness control**; no mirror arms on the
spec coach. Cuts blind spots, wind noise and drag; adds 360° views at low
speed. Our parts factory ships this as the **`optiview` batch** (21st part):
two camera pods per side on the A-pillars, lens faces, and A-pillar driver
displays — visual packaging grounded in the research, no live camera feed.

The conventional mirror study (`mirrors_wipers` batch) is kept alongside as a
variant — the actual TSV-style spec coach uses OptiView only.

## 6. Driver assistance — "13+ assistance systems"

Researched systems on the current Lion's Coach (MAN press): **OptiView**
(digital mirrors), **MAN BirdView** (360° camera, four HD cameras), **Lane
Change Support**, **Turn Assist** with three-stage A-pillar LED warning, **Lane
Return Assist**, **Traffic Sign Detection**, **Traffic Jam Assist** (stop-and-go
following), **SafeStop Assist** (incapacitated driver: controlled stop, interior
lights, unlock), **Driver Monitoring/AttentionGuard**, **High Beam Assist**,
**ACC Stop & Go**, **EBS + BrakeMatic**, **ESP** with roll control.

## 7. Reference fleet — TSV 1860 München team coach

The 2025 handover coach (press release 2025-09-02): Lion's Coach C 13.36 m
three-axle, **375 kW (510 hp)** D26, 12-speed TipMatic with retarder, 34
leather comfort seats with massage and QR control, OptiView, CornerEye,
tinted glazing. 2026 is "30 years of MAN Lion's Coach" (product anniversary
coverage).

## 8. Mapping to our parts factory (21 batches)

| Research fact | Factory batch | State |
|---|---|---|
| D2676 R6 Euro 6e + cooling pack | `powertrain` + `systems` | built (`buildD2676`, EC fan stage 2317 rpm) |
| Chassis frame + axles | `rolling_chassis`, `wheel ×6` | built (8-hole hubs, 24 meshes/tyre) |
| Integral skeleton body | `body_cage`, `body_shell`, `deck`, `roof`, `rear_body` | built |
| 2+1 seating, 41 places | `seat_double ×18`, `seat_rear`, `interior_trim` | built |
| Front identity + full-LED lamps | `fascia`, `lighting` | built |
| Door glazing + windscreen | `glazing`, `entry`, `climate` | built |
| Conventional mirrors (variant) | `mirrors_wipers` | built (massive housings 0.115×0.40) |
| **OptiView digital mirrors** | **`optiview`** | **built this pass** — camera pods + A-pillar displays |
| 12" cluster + 7" media + SmartSelect | `cockpit` | built (screens + ring + touchpad) |
| Electric parking brake switch | `cockpit` | built ('left parking brake switch') |
| TipMatic column stalk | `cockpit` | built this pass (touch-action stalk) |

Roadmap semantics stay pinned by tests: every batch partitions to finite
geometry, dependency order gates manufacture → check → install, and the
physical contracts (tyre pressure clamp, coil stiffness bounds, dashboard
JSON) remain covered by `tests/man_coach_tests.js` +
`tests/man_manufacturing_tests.js` + CLI `scenes/man_tyres.json`.
