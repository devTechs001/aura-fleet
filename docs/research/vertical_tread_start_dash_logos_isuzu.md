# Vertical tyre tread, engine start, wake-on-click dashboards, real Scania
# logos, Isuzu site/construction kickoff — research (2026-12-09)

User request: *"the tyre tread details (vertical not horizontal), add engine
start button, the dashboards to go on after some buttons click (to show
details), use real scania logos, move to isuzu site/construction"*.

## Tyre tread — vertical (lateral) grooves, not horizontal rings

- Drive-axle truck tyre design "commonly emphasizes block or lug elements …
  more transverse edges across the tread" for torque transfer and traction
  (Lander-Sky TBR tread guide). Open lateral grooves with tie-bar stabilised
  shoulders are the standard drive pattern at 315/80R22.5 (SEYOUN SYT788,
  NEOTERRA NT199 refs: "open lateral grooves", block-matrix lug rows).
- The user reads the current build (4 circumferential torus rings + 20 wide
  blocks) as horizontal banding. Fix: cut the horizontal rings, rebuild the
  4 `tyreTreadGroove` meshes as vertical lateral cut bars (20 cuts in the
  block gaps) and narrow the blocks so the vertical gaps dominate. Contract
  preserved: ≤44 meshes, tread ≤ r−.001, `tyreTreadGroove.length===4`,
  `wheelNut.length===10`, block name kept.

## Engine start button + dashboards wake on button clicks

- Real coaches: key/START push-button on the dash lights the cluster after
  ignition-on (scania-cockpit research doc 2026-12-08). The study page has
  `interact()` circuits (door/lights/dashboard:toggle) but no engine start
  and the screens paint from load. Add a proper `engine start` push-button
  (3D console + page button): first press wakes the cluster/HMI (dash goes
  on showing details), following presses toggle the engine-run state; the
  `dashboard:toggle` and mode dropdown also wake the dash. Day/night
  contracts (`setDashboardMode` accepts day|night, initial 'day') stay.

## Real Scania logos

- Real Scania identity: crimson/red shield field with a golden crowned
  griffin (the Scania griffin), plus the heavy letterspaced SCANIA wordmark
  (drawn as our own vector/canvas study — no copied artwork; the
  `oemVerified:false` study contract and pinned part names stay).
- Redraw `graphic()` canvas wordmarks with the real logotype feel (heavy
  caps, wide tracking, griffin glyph) and enrich the 3D `identity()` badge
  with a red field plate behind the gold crown/griffin tubes.

## Isuzu site/construction (next programme — kickoff this pass)

- Isuzu Giga 6×4 tipper (site/mining hauler) reference specs:
  - Engine 6WG1-TCG 15.7 L, 420–460 hp (309–338 kW), 2,256 Nm @ 1,800 rpm;
    alt 6UZ1 9.8 L 350–380 hp. Fast/MLD 12-speed or ZF 8-speed.
  - GVW 25,000–33,000 kg; payload 16,750–25,000 kg; curb 8,055–15,000 kg.
  - Wheelbase 3,985 + 1,370 mm (6×4 tandem); front axle 7,000–9,000 kg,
    rear 13,000–18,000 kg; 315/80R22.5, 10+1 or 11 tyres.
  - Dump body 5,600 × 2,300 × 1,500–1,600 mm (side 6 mm / bottom 8 mm,
    19.3–20 cbm; larger U-body 6,600 × 2,350 × 1,970 = 30.5 cbm); mid
    "T-style" lift Φ220 mm or front HYVA 157; tailgate with chain lock;
    ribbed/grid side panels; strong fender + mudflaps.
  - Overall ≈ 8,700–9,900 × 2,500–2,550 × 2,900–3,700 mm; Giga cab
    (VC61/VC66) flat roof + sleeper, chrome gill option.
- Kickoff deliverable: visual study module `tools/isuzu_construction.js`
  (6×4 tipper: cab, chassis, ribbed dump body, hydraulic ram, shared real
  wheels), tests pinning names/spec/envelope, interactive page + preview
  route `/isuzu`, research route. No drivetrain physics claimed
  (visualOnly study, honesty contract as the coach modules).
