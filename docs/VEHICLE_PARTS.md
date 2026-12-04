# Real per-part vehicle geometry & showroom — Tourismo flagship

_Status: 2026-12-04 · built and verified on this branch. Follows the garage
production line ([MANUFACTURING.md](MANUFACTURING.md)): the plant now builds
**real shaped parts** — engine, framework, tyres, screens, steering, dynamic
doors, cockpit, dashboard, bonnet/engine hatches, headlights, front fascia,
side mirrors, driver deck, internal lighting, passenger seats and the cooling
system — grounded in **real reference photos** (workspace + collected online),
with **showrooms** in the garage. Physics and sound stay data-driven (below)._

## Brand packs (slice 2): Scania Touring HD + MAN Lion's Coach

`tools/vehicle_parts.js` now carries a `brandPacks` registry — one pack per
coach, each grounded in its own collected reference photos
(`assets/reference_blueprints/parts/{scania_touring,man_lions_coach}/`, 12 new
photos incl. official Scania press + MAN media shots). Research + sources:
[scania_man_brand_research.md](research/scania_man_brand_research.md).

| Distinct trait | Mercedes-Benz Tourismo | Scania Touring HD | MAN Lion's Coach |
|---|---|---|---|
| Front mask (`pack.nose`) | chrome-bar grille + star, swept lamps | **smooth full-width black mask**, wordmark bar, **slim LED DRL blades**, xenon projectors, mesh-slat intake | **ribbed vertical-slat grille**, chrome crest, shield badge, **black wings up the A-pillars**, angular lamps, side louvres |
| Cockpit (`pack.cockpit`) | two-spoke star wheel, free-standing cluster, angled MBUX display | **dark 4-spoke + round badge**, switch banks, phone handset + coiled cord, header display | **4-spoke with silver spokes + shield badge**, driver display **behind the wheel**, round shoulder vents, **two red knobs**, angled console screen |
| Engine (`pack.engine`) | OM 470 (10.7 L) | **DC13 (13.0 L)** — taller ribbed block, biggest turbo snail, SCR can | **D2676 (12.4 L)** — mid-size block, smaller turbo |
| Wheel | 295/80 R 22.5 (1.0435 m) | **315/80 R 22.5 (1.0755 m)** on Durabright-style alloy | 295/80 R 22.5 |
| Sound (`audio.exhaustNote`, researched displacement ordering) | 0.85 smooth | **0.70 deep DC13 growl** | **0.76 deep D2676 bark** |
| Glazing/side | chrome spears | **darkened glazing band** (dark beltline) | black mask trim |

In `/drive` all three casings assemble through the same real-body branch
(brand nose + roof dome + rear module + brand wheel-arch flares) and add the
**real underbody** (`buildUnderbody`): C-channel ladder rails + crossmembers,
fuel tank with straps + filler neck, battery boxes, air reservoirs, exhaust
line with SCR can + muffler + tailpipe, **driveshaft with U-joints and centre
bearing** to the differential, spare wheel, mudflaps — tank/battery/exhaust
sides flip per brand (`pack.fuelSide`). The animated cockpit gains brand
identity too (two-spoke star hub vs dark four-spoke badge vs silver-spoke
shield) and the digital cluster header shows the brand name.

## Engineer yard: the manufactured coaches on display + inspection pit

`createBrandShowcase` in `tools/engineer_yard.js` adds a **brand showcase
row**: the three manufactured coaches displayed **full-size** (13.1 m), each
built by the same `buildBrandDisplayCoach` pack assembly as the `/drive` body,
each with its reference-photo stand + label (MB · Scania · MAN) — next to it
an **inspection pit with real tools** (trolley jack, 4 axle stands, creeper,
toolbox with lid, drop light) for underbody work. The `/workshop` UI grows a
BRAND SHOWCASE section (focus camera + caption + brand photo per pad).

## Brand rears + decorative lighting + bigger sizes (slice 3)

- **Rear view fixed**: each coach's tail is now its own (`buildRearModule`
  brand key): Scania — full-width darkened glass band, slim LED tail blades,
  dark lower mask; MAN — curved glass with curtain rails, chrome trim band,
  big corner clusters, engine slats; Mercedes — louvred tail. All share the
  brake-light emissive (they light with the brakes) and amber indicators.
- **Outer decorative lights**: amber side-marker lamps along both skirt edges;
  Scania's twin chrome roof air-horn trumpets (its `hornStyle` sound was
  already the Scania twin-pneumatic — now the hardware is visible).
- **Scania black roof dome** (glossy, per press photos) via the roof brand key.
- **Bigger, real**: MAN Lion's Coach L at the real **13.901 m** (rig + spec +
  docs consistent), Scania at 13.7 m, Tourismo at 13.115 m; the chase camera
  pulls back (18.6 m, 7.8 m up, 54° fov) so the longer coaches read big.

## Pedal mechanics & brake/gas sound variants (slice 4)

- **`sim::ControlFeel`** (per vehicle, optional `controls` JSON): press and
  release slew rates for throttle and brake, brake-lamp threshold, hard-brake
  marker. The deterministic sim applies them as pedal slew clamps; the client
  mirrors them for input feel. Variants in the fleet: Mercedes 2.2/3.6
  (progressive EBS), Scania 3.0/4.6 (crisp Opticruise), MAN 2.6/4.1
  (TipMatic), city bus 2.0/3.4; defaults for the rest.
- **Graduated handbrake**: firm 0.70 park hold at a standstill, progressive
  drag (0.35→0.55) while creeping — pulling it at speed slows the coach
  without snapping; ratchet/release are one-shot synthesized events.
- **Every brake/gas edge has a sound, all synthesized from sim state**:
  treadle apply hiss (per brake voice), air release on pedal lift, stop-hold
  release, jake/engine-brake rasp on lift-off at revs, turbo blow-off flutter,
  gear-shift clunk (from the drivetrain shift counter), handbrake ratchet +
  release, ABS/squeal layer from deceleration. Nothing is scripted.
- **Divided windscreens**: Scania and MAN carry the two-piece screen with
  division beam + upper pane per the brand references.
- **Preview window**: shows the depot arrival — heavy service garage + the
  three manufactured coaches parked beside the spawn; restart the preview
  server after a session restore (processes do not survive snapshots).

## The original Tourismo per-part upgrade (slice 1)

`tools/web_preview3d.html` previously assembled the coach from a skirt box +
window-band box + roof-cap box. The Mercedes-Benz Tourismo (`mercedes_tourismo`
/ `touring_coach` casings) now assembles from the **shared parts catalogue**
`tools/vehicle_parts.js` — the SAME builders the garage showrooms display, so
what the engineer inspects in `/workshop` is literally what the vehicle is
built from in `/drive`:

| Part | Builder | Real-photo grounding | In-vehicle behaviour |
|---|---|---|---|
| Front fascia | `buildFrontNose` | Daimler press photo (fasci-1) | raked one-piece windscreen + wrap-around returns, dark header band, chrome-bar grille with 3-D star badge, twin-projector swept headlamps + LED strips (share the client's lights-on emissive), body-colour bumper, lower intake, fog blades, wiper shelf with **animated wipers** |
| Roof module | `buildRoofModule` | production photos | aero dome (geometry-space rotated/flattened half-cylinder), climate pod, service hatches |
| Rear module | `buildRearModule` | tail-lamp listing photos | curved tail, dark rear glass, segmented tail lamps (shared brake-light emissive), **engine-bay louvre slats**, valance |
| Wheel & tyre | `buildWheel` | 295/80 R 22.5 photos | radial tyre with tread shoulders, polished 10-spoke alloy, hub cap, valve stem; spec diameter 1.0435 m |
| Plug door | `buildPlugDoor` | open-door press photo | glazed upper section + smooth lower panel, chrome grab bar, rubber seal — **dynamic**, opens on the client's doors system (E/Q) |
| Cockpit | `buildCockpit` | official cockpit photo | curved dash shelf, **two-spoke wheel with star hub** (steering-animated), free-standing digital cluster (live canvas), angled MBUX-style centre display (live tiles texture), round vents, switch rows, sun visor |
| Passenger seat | `buildSeat` | saloon photos | bolstered squab/backrest, headrest, piping trim, folding armrests, footrest, pedestal rails — the saloon builder seats 55 |
| OM 470 engine | `buildEngineOM470` | repair-manual engine photos | block + ribbed valve cover, turbo + snail, intake piping, bell housing, alternator, oil filler |
| Cooling system | `buildRadiatorPack` | engine-bay photos | radiator cores + fins + shroud |
| Headlamp module | `buildHeadlampModule` | tail-lamp/lamp photos | twin projectors with chrome bezels + LED signature (showroom close-up) |

Guards keep the old generic geometry out of the way (no z-fighting): the
Tourismo branch skips the generic flat windscreen and the generic lamp boxes;
all other 23 fleet vehicles keep their existing builders.

## Garage showrooms (`/workshop`)

New **showroom hall** west of the training bay: eight rotating plinths, each
displaying one real part assembly with its **real reference photo** on the
photo wall behind it (served from `/blueprints/parts/mercedes_tourismo/…`),
labels, captions, and a showroom panel in the work-order page (focus camera +
caption + photo). Without the parts catalogue the hall degrades gracefully
(empty plinths), so headless yard tests still pass.

The production wing from the previous milestone is unchanged (chassis line →
marriage bay → acceptance centre), and the training work-order contract is
intact.

## Physics (already verified, unchanged by geometry)

- The Tourismo sim data is the researched real geometry: 6.09 m wheelbase,
  21.428 m turning circle (max steer 29.61°), 0.5218 m tyre radius,
  OM 470 torque/power ratings — certified by the production line
  (`AFC-001-mercedes_tourismo-b54b4e2c`, dyno ±3%/±4%, EAC weighbridge).
- `aura_sim_cli coach`: 0–80 km/h in 20.05 s, reaching 100 km/h in gear 8 —
  within the coach band; 271/271 C++ tests green after the client changes
  (the client is presentation-only; the deterministic sim is untouched).

## Sound system (procedural, not scripted)

The audio is **synthesized from sim state**, not sample playback:
`rust/aura_dsp` + `src/aura/audio/dsp_graph.cpp` synthesize the engine from
cylinder count/firing frequency (the OM 470's I-6 fires 3×/rev — the dyno
gate maps 29 Hz idle → 80 Hz rated), turbo whine from boost, gear-mesh whine
from ratios, road/surface noise, pneumatic brake release, air-door hiss and
the horn — all layered per the vehicle JSON `audio` flavour
(`cylinders: 6, turbo: true, exhaustNote: 0.85` for the Tourismo). The client
(`web_preview3d.html` AudioSys) renders these layers live from `/state`
telemetry; nothing is keyed to a recorded script.

## Files

- `tools/vehicle_parts.js` — the parts catalogue (builders + showroom kit +
  photo manifest).
- `tools/web_preview3d.html` — Tourismo assembly branch + script include.
- `tools/engineer_yard.js/.html` — showroom hall + panel.
- `tools/web_preview.cpp` — `/vehicle-parts.js` route + `/blueprints/parts/<vehicle>/<file>`
  photo route (traversal-blocked).
- `assets/reference_blueprints/parts/` — collected photos + `README.md`
  manifest (sources, rights policy).
- Tests: `tests/vehicle_parts_tests.js` (builders, pivots, kit, images on
  disk), `tests/engineer_yard_tests.js` (showroom plinths, budget 900).

## Honest limits

- The geometry is **original artistic interpretation** from photos: correct
  design language and proportions, not OEM CAD. No logos copied — the star is
  generic three-spoke chrome geometry and badges carry the livery company text.
- Reference photos are internal visual references; rights are not verified
  (see the parts README) — obtain permissions before any public shipment.
- Other fleet vehicles still use their existing casings; the parts treatment
  rolls out per-vehicle (Scania Touring next) in later slices.
- Cockpit textures render in the browser only; headless tests exercise the
  guarded fallbacks (verified: no `document` access at module load).
