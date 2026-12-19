# Isuzu Giga 6×4 site hauler (tractor + tipper semi-trailer) — study research (2026-12-09)

Programme: *Isuzu site/construction*, machine 3 ("continue" after the mixer
merged). The site haulage combination completes the haulage story: the 6×4
tipper does short site work, the tractor + tipper semi-trailer hauls
aggregates over the road to the site. Research first, then code.

## Reference tractor — Isuzu Giga VC61 6×4 tractor head

Sources: isuzukd.com VC61 10-wheeler tractor sheet (same VC61 family as the
mixer study) + isuzuvehicles.com Giga 6×4 tractor sheets + mytippertruck
QL4250 sheet.

- Engine **6WG1-TCG51 15.681 L** inline-six, **460 PS (338 kW)**, Euro 5/VI
  (VC61 sheet also lists 6UZ1 380 PS and 6WG1-TCG52 420 PS options; the
  520 PS TCG62 is the top option). Torque **2,060–2,250 N·m @ 900–1,300 rpm**
  (sheets differ by variant; study keeps the range, not one invented number).
- Transmission ZF16S2230TO / ZF16S2530TO **16-speed manual** (12-speed AMT
  option on newer sheets).
- **6×4**, 10 wheels (2 steer axles single… no — 1 steer axle single + 1
  drive tandem duals = 10 wheels), front track 2,065 / rear 1,875.
- GVW **25,000 kg**; curb 8,850–9,280 kg; **GCW 48,900–49,000 kg**;
  axles 7,000 front / 18,000 tandem.
- Wheelbase **3,385 + 1,370 mm**; OAL **6,895 × 2,540 × 3,720–3,970 mm**
  (high-roof cab; the study uses the shared flat-roof cab ≈2.95 m and says
  so); front/rear overhang 1,370 / 770 mm.
- **90# fifth wheel (3.5 in)**, saddle to ground **1,357 mm** (QL4250
  sheet); 600–800 L aluminium fuel tank; tyres 12R22.5 / 295/80R22.5 /
  315/80R22.5 by sheet — study keeps 315/80R22.5 (.5375 m) for fleet share.

## Reference trailer — 3-axle U-body tipper semi-trailer (24 cbm class)

Sources: SUNSKY 24CBM sheet, Youcan 24CBM U-shape sheet, Yuchai 3-axle
sheet, truckinchina dump-semi sheets.

- **24 cbm U-body** (yuchai: 23–35 cbm band; 24 is the Kenya-common size —
  SUNSKY notes East Africa/Tanzania/Kenya use). Body ≈7.4 × 2.48 × 1.4–1.8 m,
  side 4 mm / floor 6–8 mm high-tensile (BS700MC/T700/Q345).
- Overall 8,150–9,060 × 2,500–2,600 × 3,145–3,450 mm; kingpin to rear ≈6.9 m
  on the 8.6 m trailer (kingpin setback 1.7 m over the tractor catwalk).
- **3 × FUWA/BPW 13 t axles**, bogie spread ≈1.31 m; suspension 8–10-leaf
  mechanical (air option); tyres 315/80R22.5 ×12 + spare = 13.
- **HYVA hydraulic front hoist** (A-frame over the chassis, body hinged at
  the rear) or mid-mount; **JOST 2 in (90# 3.5 in) kingpin** + JOST/SAF
  landing gear 30 t; tare ≈9,200 kg, payload ≈30,000 kg, trailer GVW
  45,000 kg (60 t-rated hoist variants exist).
- Rear-dump tailgate with chain locks; side markers, rear light bar, mud
  flaps, spare-wheel carrier behind the bogie.

## Study deliverable (this pass)

`buildHauler(T,P,options)` in `tools/isuzu_construction.js` (programme
module, keeps the `/isuzu-construction.js` route): shared Giga cab on a
short 3385+1370 tractor chassis with **fifth-wheel coupling, suzie coils,
catwalk, 800 L tank**; coupled 3-axle U-body tipper semi (kingpin plate,
landing gear, twin main beams, ribbed U-body, HYVA A-frame hoist with
barrel + rod, rear body hinge) on 22 shared real wheels total. Interaction:
`setTrailerTip(0…55°)` clamped, NaN→0 — the trailer body tips from its rear
hinge like the tipper study. Page: third machine tab "Giga 6×4 site hauler"
with the tip control. Contract tests extend `tests/isuzu_construction_tests.js`
(spec pins, names/counts, tractor WB chain 3.385/1.37, bogie spread 1.31,
22 wheels, combination envelope, tip clamp, page wiring). No drivetrain or
articulation physics claimed (visualOnly honesty contract unchanged).
