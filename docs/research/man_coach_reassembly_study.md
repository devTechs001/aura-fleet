# MAN Lion's Coach — proper assembly, chassis & bodywork redo (2026-12-08)

Scope (user order): "proper assembling / redo the whole chassis / remove the
passengers / redo whole body works designs and all" on the MAN Lion's Coach
construction arena (`/man`, `man_manufacturing.*` + `man_coach.js`).

## Research (before look edits)

Sources:

1. MAN Lion's Coach brochure — https://mtc-man.com/web/wp-content/uploads/2015/07/lions-coach.pdf
   - "unique ride characteristics ... low-friction hypoid driven axle and the
     multi-arm all-independent suspension with front anti-roll bar"
   - "air suspension with large-capacity bellows and ECAS ride-height control"
   - TipMatic automated transmission; ESP standard; MAN BrakeMatic EBS.
2. MAN press, UITP MENA 2018 (3rd-gen Lion's Coach) —
   https://www.bus.man.eu/kw/en/man-world/man-in-kuwait/press-and-media/MAN-Truck-and-Bus-showcases-all-new-MAN-Lion_s-Coach-at-UITP-MENA-Transport-Congress-and-Exhibition-2018-326272.html
   - "new MAN bus design language at the front, rear and sides"
   - **"LED main headlights and taillights with strip-form brand-specific
     daytime running light which also functions as a turn indicator"** — the
     signature the redo models: continuous strip DRL/indicator, not round dots.
   - "new generation shock absorbers and optimized vehicle configuration",
     "20% improvement in aerodynamics".
3. MAN Lion's Coach 3rd generation — https://all-andorra.com/2018-man-lions-coach-green-colour/
   - lengths 12,101 / 13,091 mm (2-axle) and 13,361 / 13,901 mm (3-axle);
     width 2,550 mm; height 3,870 mm; D26 + increased axle ratio i=2.73.

## Redo contract (what changes, what is pinned)

- **Passenger figures removed** from the coach/arena: TransitScene runs with
  `boarding/seated/pedestrians = 0` (the driver at the wheel stays — Touring
  Driver). Seats, aisle and entry stay as kitted hardware.
- **Whole chassis redo**: researched running gear — deep C-section frame rails
  with rivet rows, crossmembers, ECAS large-capacity air bellows + new-gen
  shock absorbers at both axles, multi-arm independent front suspension
  (upper + lower links), hypoid drive axle with differential carrier and
  propshaft. All existing pinned names keep their kits (`man_reconstruction_tests`).
- **Bodywork redo**: LED strip-form lamp signatures front and rear (research 2),
  restyled rear lamp stacks, mask/wing/sweep refinements; the pinned name →
  kit-ownership contract and the smooth-edge/tint contracts are preserved.
- **Proper assembling**: installing a kit in the arena now ASSEMBLES it — the
  kit's parts fly into the assembly bay along eased paths (real install motion,
  station order via the existing dependency chain), instead of just appearing.
- `geometryRevision` bumps `man-reconstruction-v8` → **`man-reconstruction-v9`**
  (chassis + bodywork redesign invalidates stale geometry claims); the test
  pin moves with it. Bounds/identity pins unchanged: wheelbase 6.06, envelope
  x ±6.05 / y ≤ 3.87 / z ±1.275, 6 wheels, 2 steer pivots, dense sheets >1000
  verts, dark tint, exhaust out the LEFT flank behind the rear axle.
