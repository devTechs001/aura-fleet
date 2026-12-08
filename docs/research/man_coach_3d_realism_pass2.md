# MAN Lion's Coach — 3D realism pass 2: wheel, arch, glazing and door detail

Scope note: additive polish only (improve-not-rework). No pinned name, kit owner or
ledger value changes except the deliberate `geometryRevision` bump v5 → v6.

## Tyre and wheel numbers (researched)

- Project tyre is 315/80 R22.5 (frozen MAN ledger): section width 315 mm,
  aspect ratio 80 %, rim diameter 22.5 in = 571.5 mm.
- Theoretical outer radius = 571.5/2 + 0.80 × 315 = 537.75 mm. The ledger pins
  `tyreRadiusM = 0.5375` m (0.5 mm inside the theoretical radius — consistent).
- Typical new heavy-vehicle tread depth ≈ 14–16 mm; the study casing uses
  ~11 mm visual block relief so the shared `buildWheel` lathe profile stays
  untouched (Scania/Mercedes share `tools/vehicle_parts.js`).
- 22.5 in truck/bus wheels commonly carry 10 stud positions. Real patterns vary
  (10 × 285.75 mm or 10 × 335 mm PCD etc.); the MAN study studs are an explicit
  **project pattern** (`wheel stud — project pattern`, unmeasured), sitting on a
  project PCD of 0.30 × tyre radius between the hub cap and the shared
  ventilated dish (8 vent holes at 0.44 × radius).
- Tread blocks: 20 per wheel, tangential boxes on the shared hollow casing —
  `tyre tread block — project pattern`, unmeasured pattern and pitch.

## Arch, glazing and door surfaces (unmeasured project surfaces)

- Wheel-house backing disc (r ≈ 0.70 m, dark) sits body-fixed just inboard of
  the outer wheel face; a visual depth device only — no measured liner claim.
  It is placed in the body shell group so front-wheel steering cannot turn it.
- Glazing beltline seals: ~50 mm strip heights under/over the saloon glazing
  band (band bottom y = 1.82 m, top y = 3.14 m on the project body). Right side
  is segmented to the door-separated panes exactly like the existing glass.
- Glazing pillar reveals: ~50 mm vertical trims at the right-side pane
  boundaries (x = −5.74, −1.23, −.37, 4.22 m, project body coordinates).
- Plug-door details: polished grab handle (~320 mm), drop seal and a stainless
  kick plate at step level on each leaf (`entry` kit via the door pivot).

## Contracts

- All new meshes join existing kits by inheritance or explicit tag: wheel parts
  → `wheel` (pivot), arch backing → `body_shell`, seals/reveals → `glazing`,
  door details → `entry` (door pivot). `man_manufacturing.partition` still owns
  every renderable; no kit list change.
- `geometryRevision` v5 → v6 with the deliberate test-pin update plus a new
  name/owner pin block in `tests/man_reconstruction_tests.js`.
- Tyre-pressure contract untouched (clamp [0.40, 1.45], kPa = 850 × scale,
  `hollowTyreCasing` bulge traverse unaffected by the added tread blocks).
