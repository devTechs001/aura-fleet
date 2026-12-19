# MAN construction works — TGS site studies (2026-12-09)

User request: "continue with man construction (use research tool, procedures
and all, refer first to [the standing orders of ops])". Research-first pass
for the MAN construction programme: machines 1–2 = 8×4 site tipper and 8×4
transit mixer, mirroring the Isuzu site works programme structure.

## Sources

- Truckpages (Nov 2026): Kingscote Haulage MAN TGS 8×4 muckaway tippers —
  D26 12.4 L Euro VI OBD-E **440 PS (324 kW)**, 12-speed TipMatic, NN cab
  (2,240 mm wide), 8 mm chassis rails, steel suspensions, hypoid rear axles,
  N3G, 15 m³ Hardox body (5 mm floor / 3.2 mm walls / 4 mm headboard),
  Hyva wetkit **front-end tipping cylinder**, electric front-to-rere sheet,
  onboard weigher, 360° CCTV, DVS/FORS.
- MAN official TGS specifications: D2676 12.4 L (up to 540/480/440 PS
  Euro 5), D2066 10.5 L (440/400/360/320 PS); cab range TM/TN (2,280 ext
  length) and NN (1,880), all **2,240 mm wide**; tunnel 280 mm.
- TruckScout24 TGS 41.510 8×4: **510 PS (375 kW)**, 12 gears auto, GVW
  **41,000 kg**, WB **4,300 mm**, tyres **385/65R22.5 front + 315/80R22.5
  rear**, tank 400 l, body 15–19 m³ steel, total length **8,450 mm**, width
  2,550 mm; second unit: 9,400 mm / 19 m³ Meiller / WB 5,000 mm.
- vanvliet/pktrucks MAN TGS 41.400 BB CH 8×4 concrete mixer: **D2066LF06
  10.5 L 400 PS (294 kW)**, 16-speed manual (MAN 16.25 OD / ZF 16 S 223 OD),
  flange PTO, **10 m³ EM10R drum** (S355 5 mm drum, S420 MC spirals), ZF
  P5300 drum gearbox, Bosch Rexroth pump/motor, water tank 500 l, GVW
  41,000 kg, length **9,100 mm** × 2,500 × 3,950, tyres 315/80R22.5.
- Werktuigen Euromix EM12R on TGS 41.400: nominal 12 m³, geometric drum
  class ≈17 m³, **obliquity 11.3–12°**, D2066LF41 400 PS, axle spacing
  1,795 + 2,505 + 1,400 mm.
- 1cars TGS overview: D2066 torque table — 400 PS = **1,900 Nm**, 440 PS =
  2,100 Nm; 2nd-gen TG (2020): D26 430/470/510 PS + 12-speed TipMatic; model
  code convention: first number = GVW tonnes, second = PS.

## Study contract decisions

- Machine 1 `man_tgs_tipper`: TGS 41.510-class 8×4, D2676 510 PS (375 kW)
  with the researched 440 PS D26 tune labelled; NN-style day cab; twin
  steer axles (385/65R22.5 singles) + driven tandem (315/80R22.5 duals) =
  12 wheels; 18 m³ class steel muckaway body with vertical ribs; Hyva
  front-end tipping cylinder (NOT mid-mount — Kingscote spec); tipper
  clamp 0–55° like the Giga study.
- Machine 2 `man_tgs_mixer`: TGS 41.400-class 8×4, D2066 400 PS (294 kW),
  1,900 Nm; 16-speed manual; EM10R 10 m³ drum, S355 5 mm, S420 MC spirals,
  obliquity 11.5°, rear discharge + extension chutes; 500 l water tank;
  ZF P5300 drum drive; 12 wheels 315/80R22.5.
- RHD (Kenya fleet rule — never mirror LHD); visual-only, oemVerified:false;
  shared real wheel study (P.buildWheel, r=.5375); smooth big-radius edges;
  MAN wordmark badges (real lettering, not abstract marks).
- Programme structure mirrors `tools/isuzu_construction.js`: one module,
  `build()` = tipper, `buildMixer()` = mixer; site hauler (machine 3) later.
