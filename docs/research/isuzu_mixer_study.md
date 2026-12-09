# Isuzu Giga 8×4 transit mixer — study research (2026-12-09)

Programme: *Isuzu site/construction* (continuation of the Giga 6×4 tipper
kickoff, request "next"). The concrete transit mixer is the classic site
sibling of the tipper; this doc pins the reference facts for a visual study
module before any code.

## Reference vehicle

Qingling-Isuzu **GIGA VC61 8×4 concrete mixer** (QL5310U2TDHY-class sheet,
qinglingisuzu.com) + CL5311GSJB2 8×4 380 hp 14 cbm sheet
(isuzu-commercialtrucks.com) + a Giga 8×4 460 hp mixer chassis sheet
(made-in-china, QL5400 class) + a Giga 6×4 mixer sheet listing drum numbers
(QL5250U1QDZY, bryant/made-in-china). Product sheets only — body equipment
(mixer superstructure) is bodybuilder-built (CIMC-class / Qingling), exactly
as real Giga mixers ship.

## Frozen study spec (visualOnly, oemVerified:false)

- Engine 6UZ1-TCG50 9.84 L, **380 PS (278 kW)**, Euro 5/SCR (alt sheet:
  6WG1-TCG51 15.7 L 460 PS / 338 kW). Transmission ZF 8-speed (8F/2R).
- **8×4**, 12 rolling wheels + spare: 2 steer axles (singles) + 2 drive
  axles (duals). GVW **31,000 kg**; curb ≈17,000 kg (14 cbm body sheet);
  axle loads 6,500 / 6,500 / 18,000 (two-axle group).
- Wheelbase **1,850 + 3,280 + 1,370 mm** (VC61 sheet; 9,410 × 2,540 ×
  3,055 mm overall, front/rear overhang 1,370 / 1,540). Tyres 315/80R22.5
  or 12R22.5 — same ~1.07 m rolling diameter; study radius .5375 m.
- Drum (6×4 Giga mixer sheet, same top builder family):
  **geometric 15–16.8 m³, mixing ≈10 m³, obliquity 12°**, filling ≈60 %,
  discharge ≤2 m³/min. Drum diameter across builders 2.10–2.45 m
  (heavyquipmag/desimachines) — study belly Ø 2.30 m.
- Hydraulics: PTO-driven pump (Sauer/Eaton-class) → motor + planetary
  reducer at the **drum head** (Bonfiglioli/PMP/ZF-class). Two rear support
  rollers under a roller track band (20 of 21 surveyed units use two).
- Water tank 400–500 L (chinatruckpart: 400–800 L) — wash-down; pump
  3.5–6 bar. Mounted on the chassis side.
- Overall ≈9.4 × 2.54 × 3.06 m (VC61) — taller than the tipper (drum).

## Anatomy (heavyquipmag, desimachines, sourcebyspec, SANY, chinatruckpart)

- **Drum**: pear / truncated-cone steel shell, open at the **rear** (raised
  end), closed head at the front. Axis incline ~12–15° with the opening up
  (retains the load; gravity assists retention, the screw does discharge).
- **Two internal helical blades (flighting)** run the full length: one
  direction folds material inward/down to mix; reversed they act as an
  Archimedean screw that walks the concrete out the chute. Shell shows
  stiffener rings + spiral weld seam; blades wear, so shells get rebuilt.
- **Charging**: hopper funnel at the top rear, above the opening; batching
  plant conveyors pour into it.
- **Discharge**: collecting funnel under the opening → **swivel chute**
  (some output hoppers rotate 270° and lock; CL sheet) → folding extension
  sections stored on the frame side. Chute at ~25–30° descent.
- **Drum head drive**: gearbox + hydraulic motor at the front end (nearest
  the cab); subframe (3.9–6.7 m) spreads drum load along the chassis rails.
- **Ladder + platform** at the rear for inspection of the opening; controls
  (drum speed/direction) at the rear and in the cab.
- Tailgate/light bar, underrun bar, mudguards over each steer axle and the
  tandem, water tank + wash pump block, air tanks, exhaust silencer — same
  Giga truck furniture as the tipper.

## Study deliverable (this pass)

`buildMixer(T,P,options)` in `tools/isuzu_construction.js` (programme module,
keeps `/isuzu-construction.js` route and page): Giga cab, 8×4 chassis with
12 shared real wheels, tilted drum assembly (lathe shell + spiral weld bead +
internal flighting at the opening + head drive + 2 support rollers + track
band), feed hopper, swivel discharge chute with folding extension, 400 L
water tank, ladder/platform. Interactions: `setDrumSpin(rpm)` clamped
−10…18 (agitation 2–6, mixing 12–18, discharge reverse — spec speeds),
`setChuteSwing(0…270)` and `setChuteFold(0…1)` clamped, NaN→0. Programme
page gains a machine switcher (Tipper | Mixer) — tipper controls untouched.
Contract tests extend `tests/isuzu_construction_tests.js`: frozen spec +
names + 12 wheels + WB 1.85/3.28/1.37 + envelope + clamps + page wiring.
No drivetrain physics claimed (visualOnly honesty contract unchanged).
