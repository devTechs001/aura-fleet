# MAN TGS 6×4 site hauler (tractor + tipper semi-trailer) — study research (2026-12-19)

Programme: *MAN site works*, machine 3 ("more" after the Lion's Coach bodywork
pass). Mirrors the Isuzu programme position (machine 3 = Giga site hauler,
`docs/research/isuzu_site_hauler_study.md` — whose trailer research this study
reuses for the semi-trailer). Research first, then code.

## Reference tractor — MAN TGS 26.510 6×4 truck tractor

Sources: Autoline TGS 26.510 listing (2021 unit, D2676LF78), MAN TGS spec
sheet (man.eu datenblatt), Trucking "MAN range driven" road test.

- Engine **D2676LF78 12.4 L inline-six, 510 PS (375 kW)**, Euro 6 [2];
  sheet lists the D2676 family at 382 kW (520) / 353 (480) / 324 (440) PS
  for the TGS semi-trailer chassis [1].
- Torque **2,600 Nm @ 930–1,350 rpm** (510 hp tune, road test [3]).
- Transmission: 8-speed manual on the listing; **TipMatic 12-speed** automated
  is the fleet-common fit [3] — study states TipMatic 12 with the manual as
  the sheet option.
- **6×4** (BPW axles on the listing); wheelbase **3,300 + 1,400 mm**;
  tyres **385/65R22.5 front + 315/80R22.5 rear** (duals on the driven
  tandem); GVW F1 28,000 / F2 26,000 kg class.
- Overall **6,875 × 2,550 × 3,393 mm** (day-cab unit); NN/TM cab family,
  2,240 mm wide [1]. Kipphydraulik (tip hydraulics) fitted on the listing —
  the tractor is spec'd for tipping-trailer work.

## Reference trailer — 3-axle U-body tipper semi-trailer (24 m³ class)

Reused verbatim from the Isuzu hauler study (brand-neutral trailer suppliers):
24 m³ U-body (4 mm sides / 8 mm floor study plate), HYVA front-hoist A-frame
tipping cylinder with rear body hinge, JOST 2 in / 90# kingpin, 30 t landing
gear, 3 × 13 t axles with 1.31 m bogie spread, 315/80R22.5 ×12, rear-dump
tailgate with chain locks, side markers, spare-wheel carrier behind the bogie.

## Study deliverable

`buildHauler(T,P,options)` in `tools/man_construction.js` (programme module,
keeps the `/man-construction.js` route): shared MAN cab study (cabCommon:
'MAN letter bar', 'MAN front wordmark' identity pins) on a 3.30 + 1.40 tractor
chassis with **fifth-wheel coupling, suzie coils, catwalk, fuel/air tanks**;
coupled 24 m³ U-body tipper semi (kingpin plate, landing gear, twin main beams,
ribbed U-body, HYVA A-frame hoist, rear body hinge) on **22 shared real wheels**
(10 tractor + 12 trailer). Interaction: `setTrailerTip(0…55°)` clamped, NaN→0 —
the trailer body tips from its rear hinge like both earlier machines. Page:
third bay "Machine 3 · TGS 6×4 site hauler" with the trailer tip control.
Contract tests extend `tests/man_construction_tests.js` (spec pins, 22 wheels,
tip clamp, hardware name pins). Renders: `man_hauler_front34.png`,
`man_hauler_tipping.png`.
