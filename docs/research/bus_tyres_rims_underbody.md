# Bus tyres, rims and structured bottoms — research for the shared coach wheels

User direction (2026-12-08): *"improve the tyres more natural, real rim
look/feel, heavy weight tyres, defined treads, add a bottom well natural
structured bottom over to all buses"*.

## Tyre facts (researched)

- Tourismo runs 295/80 R22.5 (r 0.52175 m — pinned); Scania/MAN run 315/80
  R22.5 (r ≈ 0.538 m — pinned). Both are heavy-vehicle sizes: tall, thick
  sidewalls (80 % aspect), wide flat tread bands.
- New heavy-tyre tread depth ≈ 14–16 mm with deep circumferential grooves;
  the shared `buildWheel` already has 4 groove inlays (`tyreTreadGroove`) but
  no blocks — "defined treads" = real block relief on top of the grooves.
- Coach fleets (incl. the MAN Team Edition history) fit polished Alcoa
  aluminium rims — a bright machined dish, visible flange ring, 10-stud nut
  circle and a central hub cap. The shared wheel already pins `wheelNut` ×10,
  `wheelHubCap`, `ventilatedWheelDish`, `wheelBeadLip` — this pass polishes
  the rim read (bright flange ring) around those pins, and names the hub cap
  and nuts so the MAN name pins resolve into the shared wheel (the MAN-local
  duplicate dressing is removed).

## Structured bottoms (researched)

Real pusher-coach underbodies (already modelled in `buildUnderbody`/the
finishing-workshop underfloor kit: C-channel rails, crossmembers, fuel tank
with straps, battery box, air reservoirs, air lines) are the **outermost
read from below**. The current `removableBellyGuard` plates sit at y≈0.275 —
*below* the rails (y≈0.37) — so a flat guard plate hides the whole
structure, which reads as an unnatural flat bottom. Fix: recess the guards
to y≈0.525 (behind/above the structure), narrow them, and let the rails,
crossmembers, tanks and an underslung spare + belly stringers form the
visible structured underside. MAN receives matching belly crossmembers and a
recessed pan inside its pinned `rolling_chassis` kit (all names new).

## Contracts preserved

- `hollowTyreCasing`, `ventilatedWheelDish` + `ventilationHoles:8`,
  `wheelBeadLip`, `tyreTreadGroove`, `wheelHubCap`, `wheelNut` ×10,
  `wheelValve`, `wheel.hub` return, `commercialWheelStudy` group userData —
  all unchanged (pinned in `vehicle_parts_tests`, `coach_completion_tests`,
  `ui_bundle_tests`, and referenced by the tyre-pressure bulge traverse and
  the Scania wheel-fit scaling).
- New names: `tyre tread block — project pattern` (shared), hub cap/nut names
  reused by the MAN pins; MAN bench wheel sample count updates deliberately
  (55 → 45: shared 24 + 20 tread blocks + 1 flange, MAN-local 31 removed).
