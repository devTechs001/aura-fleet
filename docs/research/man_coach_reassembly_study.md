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

## Bodyworks redo · part 2 (2026-12-19) — shell / roof / luggage / glazing / deck

Sources (continued):
4. MAN press kit 2017 (Automotive World) —
   https://www.automotiveworld.com/news-releases/man-lions-coach-not-just-economically-appealing/
   - "new, distinctive MAN design language at the front, rear and sides. The
     designers focused on **clearly separating the functional areas** of the
     driver's cockpit and passenger compartment, the **luggage compartment**
     and the drive unit."
   - "New materials ... increase ... ease of use, for example, when opening and
     closing the **luggage compartment lid**"; luggage volume 11.7–14.3 m³.
5. Bus & Coach Buyer (pre-Busworld 2017) —
   https://www.busandcoachbuyer.com/man-developments-unveiled-pre-busworld-event/
   - "smart edge" design; 20% more aerodynamic; same four functional zones.
6. transbus.org Lion's Coach (nouveau) —
   https://www.transbus.org/construc/man_lionscoach2018.html
   - LED headlight projectors; the rear face is **painted black** ("face arrière
     peinte en noire"); R07 specs: 12.101 m, WB 6.06 m, H 3.87 m, W 2.55 m —
     matching the model pins exactly.

Redo decisions (pins preserved: name→kit owners, well/pass/door/headroom
clearance volumes, roof/HVAC envelope, dense-sheet counts, tint):
- **Luggage**: real compartment LIDS — proud rounded panels per bay with
  continuous seal gaps and flush handles (research 4/5), replacing bare seam
  marks. Pinned names 'luggage seam'/'luggage handle' stay as lid hardware.
- **Shell**: functional-area break lines — the character crease becomes the
  segmenting belt edge between the passenger zone and the luggage zone, with a
  second break line under the glazing band (research 4).
- **Roof**: flatter crown centre with tighter edge roll (side-view photos 6),
  unchanged envelope.
- **Glazing/deck**: seal/reveal polish only — their geometry is clearance-pinned
  by the entry-well and aisle-headroom contracts.

## Bodyworks redo · part 3 (2026-12-19) — deck / glazing (the last two kits)

Sources (continued):
7. MAN Lion's Coach interior page —
   https://bus.man.eu/iq/en/coaches/man-lions-coach/interior/LionsCoach_Interior.html
   - "**completely flat floor** ... designed to provide maximum moving space";
     standing height **2,000 mm**; "indirect lighting ... continuous warm white
     LED strips"; tinted glass roof hatches with integrated **UV filtering**.
8. MAN press kit 2017 (cited above) — "an integrated LED strip light now
   illuminates the **floor area in warm white**"; the optimised **heated driver's
   window with virtually invisible heating wires** (0.02 mm diameter, laminated
   option; UV filter film admits only 1% UV).
9. Wikipedia (Lion's Coach) — high-deck floor type, two doors; 3rd-gen lengths
   12.101/13.091/13.361/13.901 m confirmed again.

Redo decisions (pins preserved — entry-well/door/aisle-headroom clearances,
tint colors, name→kit owners):
- **Deck**: flat floor language — warm-white floor LED strips along the aisle
  edges (research 7/8), anti-slip tread inserts on the slabs and mid-entry
  bridge, and edge nosings on the front landing and driver platform. All
  additive, inside the existing slab footprints (well volume untouched).
- **Glazing**: rounded-corner pane silhouettes (smooth-edge mandate) for the
  saloon bands, entry panes and quarter glasses — the rounding only pulls
  silhouette corners inward, so door-clearance boxes hold — plus the heated
  driver's-window wire study (research 8) on the driver quarter glass.
