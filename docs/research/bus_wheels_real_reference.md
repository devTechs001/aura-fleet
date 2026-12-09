# Real bus wheels — Mercedes Tourismo / MAN Lion's Coach / Scania Irizar (2nd pass)

User correction (2026-12-08): *"the wheel are even faker research on buses
wheels (mercedes, scania, man)"* — the first dressing pass (protruding tread
blocks + a flange ring floating at 0.615r) read as gear teeth. This pass
rebuilds the shared `buildWheel` from photo references.

## Photo references (image-search/, 2026-12-08)

- `man-lion-s-coach-wheel-alcoa-polished-ri-1.jpg` (alcoawheels.com) —
  mirror-polished Alcoa rim close-up: deeply concave dish, LARGE round vent
  holes, smooth rolled edges everywhere, chrome dome hub cap with badge.
- `man-lion-s-coach-wheel-alcoa-polished-ri-2.jpg` (wikiwand, MAN Lion's
  Coach Supreme rear wheel) — the full real wheel: polished dish, **10 large
  round vent holes**, **10 rounded chrome nut caps on a mid-radius circle**,
  **big polished dome hub cap (MAN badge)**, **bright rolled rim flange right
  at the tyre bead**, matte smooth sidewall with raised lettering; tread
  nearly invisible from the side.
- `295-80-r22-5-bus-tyre-tread-pattern-clos-1.webp` (grandstonetyre) —
  295/80 R22.5: tread blocks are CUT INTO the crown (recessed grooves, flat
  surface between them) — the silhouette from any angle stays circular.
- Scania Irizar PB photos (autoline): dark wheel houses, standard polished
  22.5" coach rims — same vocabulary as MAN/Mercedes.

## Real-world numbers

- 22.5×8.25 rim → rim/bead radius 0.28575 m (the Scania fit code already
  targets exactly this: `ratio=.28575/(wheelR*factor)` with dish factor .585,
  bead-lip factor .59 — those factors are a live contract).
- 295/80 R22.5 (Tourismo): Ø1023.5 → r 0.52175 (pinned), section width 295 mm.
  315/80 R22.5 (MAN/Scania): r ≈ 0.538 (pinned).
- 10×M22 studs on ~335 mm PCD → nut circle radius ≈ 0.167 m ≈ r×0.32.
  Vent holes sit on a circle between the nut circle and the flange ≈ r×0.44.
- Tyre bulge contract (man_coach/scania_irizar): `hollowTyreCasing.scale.x =
  1+bulge*0.55`, bulge ∈ [0,0.30] → width ×1…1.165. Base profile must
  therefore be ~295/1.165 ≈ 255–290 mm wide (half-width ≈0.13–0.145), NOT the
  0.17 half-width of the first pass (which inflated to a balloon 400 mm tyre).

## Rebuild recipe (buildWheel)

1. Sidewall: smooth bulged lathe profile (bead ±0.105 → max swell ±0.145 at
   ~0.75r → shoulder in to tread band ±0.105 at full r). No teeth.
2. Tread: 4 recessed dark circumferential grooves (keep `tyreTreadGroove`) +
   20 shallow tread blocks (`tyre tread block — project pattern`, MAN name
   pin) protruding ≈1 mm — definition from the gaps, silhouette stays round.
3. Rim: `ventilatedWheelDish` (keep type, `ventilationHoles:8`, outer radius
   r×0.585 = contract) — polished alloy, 8 large round holes at r×0.44.
   `wheelBeadLip` tori moved to r×0.59 (the Scania factor!) at the bead —
   these ARE the bright rolled rim flange; drop the bogus `polishedRimFlange`.
4. Hub: polished dome cap (`wheel hub cap` / `wheelHubCap`) + 10 rounded
   chrome nut caps (`wheel stud — project pattern` / `wheelNut`, count pin
   10) on the r×0.32 circle.
5. Sidewall rib lines (`tyreSidewallRib`) nudged proud of the bulge so they
   read as subtle raised sidewall rings; valve stem kept.

Pinned contracts preserved: `commercialWheelStudy` userData, `hollowTyreCasing`,
`ventilatedWheelDish`+8 holes, `wheelBeadLip`@0.59, `wheelNut`×10, `wheelHubCap`,
`wheelValve`, `wheel.hub` return, MAN names + owner 'wheel'. Bench pin
`wheel bench sample` updates 45 → 44 (24 shared + 20 blocks, no flange) and
`finite(wheel.group,·)` budget updates with rationale (strict n<max assert).
