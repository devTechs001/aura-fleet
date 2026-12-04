# Brand research — Scania Touring & MAN Lion's Coach (distinct look / feel / sound)

_2026-12-04 · phase-2 slice 2 · precedes the brand-pack code (`tools/vehicle_parts.js`
brand packs, `/drive` brand bodies, yard brand showcase). Sources listed inline;
conclusions preserved here so later phases don't re-search._

## Why the three coaches must not look alike

| Trait | Mercedes-Benz Tourismo M/3 | Scania Touring (Higer-built) | MAN Lion's Coach 2nd gen |
|---|---|---|---|
| Front mask | chrome-bar grille + central star, swept "eyebrow" lamps, soft curves | **full-width smooth black mask**, SCANIA wordmark strip, **slim horizontal LED DRL blades** (no grille), large dark lower intake | **tall ribbed/vertical-slat grille**, **black mask rising up the A-pillars**, angular swept lamps, lion badge on grille |
| Glass | green-tinted, curved one-piece screen | **darkened glazing** all round (brand signature) | black A-pillar mask makes the screen read as a visor |
| Side profile | skirt + chrome spears, roof dome | roof-mounted aero, high-decker 13.3/13.7 m | **side louvres ahead of door + behind front wheel** (engine bay vents), "smart edge" angular lines |
| Headlights | projector + LED strip, chrome bezel | **Xenon** headlamps + LED DRL + LED tails ([Scania AU brochure PDF](https://www.scania.com/content/dam/www/market/au/products/buses-and-coaches/Scania_TouringHD_13.3M_BusBrochure_FINAL_WEB.pdf)) | LED DRLs standard, **full-LED headlamps optional** (~50% more output than halogen), LED tails ([magyarbusz 30-years retrospective](https://magyarbusz.info/en/2026/08/17/three-decades-three-generations-man-lions-coach-turns-30/)) |
| Rear | curved tail, engine louvres, dark glass band | dark glazing band, LED tails | **black engine cover designed to read as continuous glass** |
| Cockpit | two-spoke star wheel, free-standing cluster, angled MBUX display | 4-spoke multi-function wheel w/ Scania hub, dark dash, switch banks right of wheel, phone handset on A-pillar, display high in header (press photo scania-touring-cockpit-dri-1) | **four-spoke wheel with silver spokes + lion insert**, 12" driver display **behind the wheel**, round vents in dash shoulders, centre stack w/ radio + two **red knobs**, angled console screen (MAN press render man-lions-coach-cockpit-dri-2) |
| Seats | 55 bolstered recliners | **59 Kiel reclining seats, 3-point belts, leather headrests** (UK spec sheet) | USB at every seat, LED floor strip, extended racks (Bus&Coach Buyer launch review) |
| Driver seat | — | **ISRI 6860 leather**, Stoneridge digital tachograph | more storage, heated side window, clearer switches |
| Tyres | 295/80 R 22.5 (dia ≈ 1.0435 m) | **315/80 R 22.5 Michelin on 9.00×22.5 Durabright aluminium rims** (dia ≈ 1.0755 m) | 295/80 R 22.5 class (dia ≈ 1.0435 m) |
| Engine | OM 470 LA — 10.7 L I6, 2200 Nm @1,100, 335 kW @1,600 | **DC13 163 — 13.0 L I6**, 2550 Nm @900–1,340, 368 kW @1,900 (500 hp, SCR); 410 hp/2150 Nm alt. spec | **D2676 LOH — 12.4 L I6 common-rail**, vertical rear mount; 440–500 hp, 2100–2500 Nm; Euro-6 further-developed |
| Gearbox | GO 250-8 (8-speed) | **GRS895R 12-speed overdrive, Opticruise 2-pedal**, Scania retarder | **TipMatic 12** (ZF AS Tronic derived), optional ZF EcoLife 6 |
| Axles | 6×2*4 tag (drive mid) | 6x2*4 **rear-steer** tag | 6x2*4 tag; rear axle ratio extended to 2.73:1 |
| Exhaust note basis | 10.7 L → smooth, higher timbre | 13.0 L → **deepest growl** of the three | 12.4 L → deep, slightly barkier than the MB |

Sim audio knobs (`src/aura/sim/vehicle_params.hpp AudioFlavour`: cylinders, turbo,
exhaustNote 0.5 deep → 1.5 raspy) stay **state-synthesized** — differentiation via
displacement-ordered `exhaustNote`: DC13 **0.70**, D2676 **0.76**, OM470 **0.85**
(researched displacement ordering, all turbo I6 → identical firing maths,
distinct timbre). No scripted samples.

## Underbody layout (pusher coach, common architecture; per-brand differences noted)

Grounded in [Skoolie pusher-conversion underbody survey](https://www.skoolie.net/threads/what-can-did-i-put-under-the-bus-tanks-storage-etc.659515/)
and the [Prevost X3-45 operator manual](https://prevostcar.com/sites/default/files/2022-03/x3_operator_manual_en_0_1.pdf)
(engine-compartment/curbside/DEF layouts):

- **Ladder frame**: two C-section rails + crossmembers run the length; everything
  below bolts to them.
- **Between the rails**: driveshaft(s) with **U-joints and a centre bearing** from
  gearbox to rear axle; exhaust line alongside (rear-engine coaches run it down
  one side, muffler + SCR/DPF cans before the tailpipe).
- **Left side (offside on most European pushers)**: fuel tank (400–700 L) behind
  the front axle; Scania spec confirms **500 L + 80 L AdBlue**.
- **Right side**: battery boxes (Scania: 2×230 Ah, 2×150 A alternators), air
  reservoir tanks for the pneumatic system, then spares/storage bays.
- **Forward of the rails**: air lines, power-steering lines, throttle/brake
  linkages (not usable space — that's why they hang visibly).
- **Rear**: engine compartment doors (curbside access: batteries, fuel filter,
  air fill, sump tank, DEF tank), radiator at the very tail.
- Spares: spare tyre often in a side/rear bay, mudflaps behind all wheels.

### Inspection tools ("real bottom with real tools")

Underbody work happens in an **inspection pit**: wheel-free jacks/axle stands,
trolley jack, creeper, toolbox, drop light — added to the yard beside the
brand display row so the underbody module can be "worked on" visually.

## Yard display decision

The user asked for **the manufactured vehicles to be displayed in the engineer
yard** as well: a **brand showcase row** (3 pads — Tourismo, Touring, Lion's
Coach) built from the *same brand-pack builders* the `/drive` bodies use, each
pad with its real reference photo panel and brand caption; plus the underbody
pit with tools. The 8-plinth Tourismo parts showroom from slice 1 stays.

## Rights note

Photos under `assets/reference_blueprints/parts/{scania_touring,man_lions_coach}/`
are internal visual references from public pages (Scania press/newsroom via
cision & scania.com; MAN media library & dealer listings; magyarbusz article
photos). Licences NOT verified; geometry built from them is original art —
no OEM meshes/logos copied (wordmarks/lion/star are generic stand-ins).
See `assets/reference_blueprints/parts/README.md` policy.

## Slice-3 addendum (2026-12-04): rears, decorative lighting, MAN L length

- **Rear designs** (grounded in new rear-view references
  `scania-touring-rear-tail-li-{1..3}.jpg` (Scania press/newsroom) and
  `man-lions-coach-rear-tail-li-{1..3}.jpg` (Wikimedia Commons R07/L photos)):
  - Scania Touring: full-width **darkened glass band**, slim **horizontal LED
    tail blades** across the corners, dark lower mask, wordmark bar,
    **glossy black roof dome** continuing over the tail (press photos),
    amber side markers low on the skirt.
  - MAN Lion's Coach: **large curved rear glass with curtain rails**, MAN bar
    high centre, **chrome trim band above the tail lamps**, large corner
    clusters (amber/red/clear segments), horizontal engine slats flanking the
    plate, dark valance.
  - Mercedes keeps the louvred tail (unchanged) + amber indicator segments.
- **Decorative exterior lighting/effects**: amber side-marker lamps along both
  skirt edges (always-lit emissive, as in the photos), Scania's twin
  pneumatic **roof air-horn trumpets** (chrome) visible at the roof front —
  the *sounds* were already per-brand (`hornStyle` rigs + selectable N-key
  styles); now the horn hardware is visible where the brand mounts it.
- **Bigger buses (real lengths)**: MAN moves from the C variant (13.361 m) to
  the real **L variant 13.901 m** — per the Bus & Coach Buyer launch review
  ("13.361m and 13.901m options on three axles"); rig shell + reference spec
  updated consistently; Scania already at its real 13.7 m; Tourismo at its
  real 13.115 m. Chase camera pulls back to 18.6 m / 7.8 m up with a 54° fov
  on 13.5 m+ coaches so the bigger bodies read as bigger.
