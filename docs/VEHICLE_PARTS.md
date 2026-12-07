# Real per-part vehicle geometry & showroom — Tourismo flagship

_Status: 2026-12-04 · built and verified on this branch. Follows the garage
production line ([MANUFACTURING.md](MANUFACTURING.md)): the plant now builds
**real shaped parts** — engine, framework, tyres, screens, steering, dynamic
doors, cockpit, dashboard, bonnet/engine hatches, headlights, front fascia,
side mirrors, driver deck, internal lighting, passenger seats and the cooling
system — grounded in **real reference photos** (workspace + collected online),
with **showrooms** in the garage. Physics and sound stay data-driven (below)._

A [marketplace asset review](research/coach_asset_marketplace_review.md) tracks
model fit, usage restrictions and the gates for replacing the procedural coach.
No marketplace asset is integrated yet.

## Existing-part refinement pass 01 (2026-12-06)

The original `buildSeat`, `buildCockpit` and `buildHeadlampModule` are enhanced
in place: cognac leather-look pads with micrograin and stitches, a static belt
and buckle, a reshaped hooded dashboard, and separate lamp reflectors, clear
lenses, gasket, rear fins and connector details. Two clear lens caps also refine
the existing Mercedes front fascia. No extra showroom or production workflow
was added, and the coach's seat count/physics remain unchanged.

Select the same parts in Production for stable close-up views and source links.
These are researched generic construction studies, not OEM parts, restraint
engineering, working dashboard electronics or validated lamp optics. The
complete running interior has not been replaced. [Evidence, modelling changes,
limits and tests](research/garage_parts_refinement_01.md).

## Direct Production-list placement (2026-12-06)

Existing visual studies are now indexed directly under **Production → Vehicle
parts**, in manufacturing-step order (19 entries). Engine, brakes, tyres,
seats, cockpit and cooling no longer require opening the optional bulk planner.
Gearbox/harness items focus explicitly labelled simplified bench props. This
change adds navigation, not new geometry or completed manufacturing. Inspection
keeps Production open and leaves all production and saved-lot progress unchanged.

## Bulk parts sample and seating research (2026-12-06)

**Workshop → Bulk parts** adds an original detached generic disc-brake study:
annular friction faces with actual central openings, illustrative ventilation
vanes, bell, bolt circle, pads and caliper. Six samples share a display station;
the separated-component pose is reversible and is not a repair procedure.
Existing seat/wheel/cooling builders supply additional fixed-size samples.
All new brake dimensions and fit remain unverified; this is not OEM geometry.

A 1–100-coach partial-BOM planner distinguishes **55 standard / up to 59 M/3
passengers**, **59 + courier / 55 + wheelchair for the UK 2024 Scania**, and
**57 maximum for the current MAN MEA three-axle C**. Other market/model-year
figures are not silently combined. Selections change planning quantities, not
cabin geometry or manufacturing evidence. [Source ledger, tyre dimensions,
MAN C/L mismatch, assumptions and tests](research/bulk_vehicle_parts_and_seating.md).

## Tourismo M/3 chassis and finish refinement

The workshop showroom now includes an independently inspectable **M/3
chassis study**. Its front, drive and trailing stations follow the published
longitudinal datums; separate front and tag wheel-end groups replace the prior
mislabelled two-axle rigid-front study. The support rails, suspension links,
brakes, lateral spacing and materials are generic visual placeholders, not an
OEM integral chassis or functional mechanism. It is not installed on the
vehicle and does not simulate tag steering. The accompanying production photo
is context, not a photograph of this chassis.

Mercedes parts use a restrained procedural clearcoat in the showroom and on the
drive model's painted surfaces; reflections depend on scene lighting and the
existing synthetic environment. CSS refines the existing Preact/legacy
workshop controls and preserves keyboard focus and reduced motion. The
[research dossier](research/tourismo_m3_layout_and_build.md) distinguishes
55 standard seats from the published maximum passenger capacity of 59; the
seat configuration and physics were not changed without a verified layout.

## Tourismo floor datum sample, third piece (2026-12-04)

A separate short aisle-and-platform sample is available via **Production →
Inspect Mercedes floor datum study**. Its aisle top is at the nominal 1.370 m
road datum and its platform tops are 0.150 m above that. Its dimensions in plan,
thickness, material and stand are illustrative; it is not a measured floor,
door or wheel-arch construction. It is independent of both the frame and the
simulated production state, and is not installed on the driving coach. Source
and engineering limits are in the [M/3 dossier](research/tourismo_m3_layout_and_build.md).
Unit tests check the elevations and workshop wiring; the new live-browser smoke
requires browser dependencies and has not been run in this environment.

## Tourismo detached wheel-arch study

A single visual wheel-arch panel and reference wheel can be inspected through
**Production → Inspect Mercedes wheel-arch study**. The opening is actual cut
geometry; the wheel uses the arithmetic nominal 0.52175 m radius of a
295/80 R22.5 tyre. Opening radius, clearance, surrounding panel and wheel pose
are illustrative—not a measured M/3 profile, clearance or engineering design.
The sample is not fitted to the coach, does not change physics or session
progress and cannot establish safe wheel travel or manufacture. See the
[M/3 dossier](research/tourismo_m3_layout_and_build.md#detached-wheel-arch-panel-study).

## Tourismo framework study, second piece (2026-12-04)

An independently inspectable framework study sits on the workshop chassis line.
Open **Production → Inspect Mercedes frame study** to focus it. The original
procedural geometry is split into rear, centre and front groups, with
longitudinal members and conceptual transverse hoops. It fits within the
published M/3 envelope and uses the 1.370 m aisle height as a datum; this is
not evidence that the real frame members sit at that height. Member spacing,
profiles, materials, joints, apertures and structural behaviour are unknown
and represented as placeholders. It is **not OEM geometry, a welding plan,
rollover validation or an assembled driveable chassis**.

This is a static visual component, separate from the precomputed production
checklist and the vehicle in `/drive`. Inspecting it does not build a physical
part or advance the order. Unit and workshop-browser tests check its bounds,
section groups and inspection control. An isolated software-rendered image was
also reviewed; it is not an approval of the actual vehicle's shape.

## Tourismo axle-and-wheel construction, first piece (2026-12-04)

The M/3 now has front, drive and trailing visual wheel pairs at the
manufacturer-derived longitudinal datums (6.090 m front-to-drive, 1.350 m
drive-to-tag). The workshop uses those same datums and lateral wheel axes; the
drive view uses the six rig parts and keeps the visual propshaft on the drive
axle. Wheel-arch accents follow the positions. Unit, parsed-rig and live
workshop/drive scene tests pass. The lateral track and wide drive-tyre proxy are
not measured, the tag does not actively steer, and physical wheel wells and
actual three-axle dynamics remain unfinished. The full evidence and limits are
in [the M/3 research dossier](research/tourismo_m3_layout_and_build.md).

## Original Tourismo front fascia study (2026-12-04)

The first original part is an in-progress front fascia for the Tourismo M/3.
It uses an independently drawn tapered dark grille, bright blades, shaped lamp
outlines, projectors and a curved, raked panoramic windscreen with a dark seal.
The glass is double-sided and has its own material for cockpit transparency.
Its grille, lamps and screen proportions are visual estimates based on the
reference photos, not measured production parts or copied textures.

The drive view previously skipped the generic screen and lamps without adding
the Mercedes nose at all. It now installs the same front builder as the
workshop and registers its screen, lights and wiper pivots with the existing
client systems. The workshop fascia was also offset in vehicle coordinates;
it is now centred on its own plinth. The Mercedes front is still a simplified
prototype, not a complete realistic coach or an authentic operator skin.
The side, roof, rear, interior and transitions need further work and visual
review. This step changes Mercedes only; no marketplace model was used.

Verification: `node tests/vehicle_parts_tests.js` and
`node tests/engineer_yard_tests.js` check geometry and showroom construction;
`tests/tourismo_front_browser_smoke.cjs` checks that the workshop and running
vehicle contain the shared front and that the screen and wipers are registered.

## Tourismo finish and limits (2026-12-04)

The original Mercedes side study now has fine cargo-door seams, handles and
window seals in both the showroom and the driving model. Display dimensions
use each manufacturer's researched nominal length and height. These are
procedural approximations informed by reference photography, not licensed OEM
skins or a photogrammetric 3D model. The existing reference images are used as
references only; no image is projected onto the coach. Accurate real-operator
skins and a fully faithful vehicle require appropriately licensed texture/mesh
assets and a reviewed mapping of the relevant vehicle configuration.

## Tourismo finish studies (2026-12-04)

**Diamond Silver** is the default unbranded, solid finish. **Viper Green
Study** is a free second solid-colour option under **Menu → Skins** in `/drive`.
Both replace the generic side graphic with the same paint material used by
other body panels. RGB values are visual approximations, not sampled or
verified OEM paint codes; the plate and cabin are fictional. Existing custom
wraps remain available at their original indices.

Reference evidence: [Mercedes-Benz Buses Tourismo model page](https://www.mercedes-benz-bus.com/int/en/models/tourismo-rhd.html)
shows a silver Tourismo and the M/3 variant; [Bus & Coach Buyer 2017 launch
coverage](https://www.busandcoachbuyer.com/tourismo-shows-versatility/) reports
a Viper Green metallic launch coach, and [its road-test coverage](https://www.busandcoachbuyer.com/building-success/)
identifies the green demonstrator as **M/2, two axle**, not M/3. Our green
M/3 is therefore a colour study, not a recreation of that particular vehicle.
[Wikimedia Commons: 2017 Tourismo II M/3](https://commons.wikimedia.org/wiki/File:2017_Mercedes_Tourismo_II_M3.jpg)
by hugh llewelyn is CC BY-SA 2.0 and provides a candidate reference for an
older generation, not proof of the newer body style. These are web references,
not imported textures; rights to manufacturer photos, marque/trademarks, and
real operator liveries still require separate review. No source image was
embedded or projected on the model. Authentic operator skins require a
licensed, correctly oriented artwork set and UV/geometry work.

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

## Parts polish (slice 13): textures + curved detail

`makeMaterials` gains procedural canvas textures (browser-only, silent
degradation under node, no external assets): brushed-metal roughness on
engine/alloy parts, seat fabric weave, tyre circumferential tread bands,
grille slats. Geometry detail: wheels get a rim dish step + **10 hex wheel
nuts**; the Scania lamp module gets a curved glass lens cover over its
projector array; MAN's LED segments gain convex emitter dots. All keys and
counts unchanged elsewhere — existing tests still hold.

## Rendering realism pass (slice 10): how the parts are lit

Phase A of the agreed realism plan: ACES filmic tone mapping + sRGB output,
a procedural PMREM sky environment (no external assets), PCFSoft sun shadows
that follow the player via the existing solar module, and per-surface
`envMapIntensity` in `makeMaterials` (chrome 0.9, glass 1.0, paint 0.55,
tyres matte). Material keys are unchanged, so every part builder in this
document renders with real reflections and soft shadows without any geometry
edits. Phase B (UI modularization + TS/Preact panels) and phase C (FSM
production line, torque/QC depth) follow.

## Interior systems (slice 9): saloon subsystems as parts

`buildDoorAssembly` — the plug door with its full hardware (leaf seal loop,
guide rail, rocker + motor + gearbox drive, ECU, status light, emergency
release); `buildInteriorLightingKit` — twin ceiling light lines with LED
strips + diffusers, per-row reading lights, driver dome, step lamp;
`buildPassengerScreens` — drop-down ceiling monitors with IR audio pods.
The Parts showroom now shows **12 part studies** (4×3 plinth grid), and the display
coaches carry the lighting + screens inside the glass band so the saloon
reads through the windows. Interior systems are shared across brands (real
coaches use common suppliers); brand-distinct parts live in each brand's 9-item kit.

## Mercedes engineering set (slice 8): the trilogy complete

The M/3 `buildMercedesChassis` is a **visual-only** front/drive/tag study
using published longitudinal axle datums; its rails, suspension and mounting
are not OEM geometry. `buildMercedesMirrors`, the lamp and cockpit parts remain
visual approximations. At the user's request `buildMercedesWindscreen` now
shares the curved **vertically split** glazing study used by the front fascia.
The split, seals and proportions are design choices, not verified Tourismo OEM
glazing or physical manufacturing instructions. Both panes share a material so
cockpit transparency works consistently. The standalone split-screen study is
selectable in the parts showroom; the front assembly and drive model use the
same shape. Other brand glazing is unchanged.

## MAN engineering set (slice 7): chassis, lamps, mirrors, windscreens

The same one-brand-at-a-time pass for the Lion's Coach — `buildManChassis`
(ladder rails, **rigid I-beam front axle** on radius/link arms with kingpin
knuckles, drag link + trapeze tie rod, air-sprung drive axle, **steered tag
axle** 6x2*4, air lines), `buildManLampModule` (full-LED array with heat-sink
fins), `buildManMirrors` (angular arms wired into the /drive body),
`buildManWindscreen` (divided panes module), and the cockpit column with the
**TipMatic selector lever**. The MAN brand showroom now also carries **9
manufactured parts** — every front-end component visibly distinct from the
Scania's (beam axle vs IFS, LED segments vs xenon rings, TipMatic vs
Opticruise).

## Scania engineering set (slice 6): chassis, lamps, mirrors, windscreens

The parts-manufacturing programme continues per brand, Scania first —
`buildScaniaChassis` (ladder rails, **AM700D-style independent front
suspension** with wishbones/coils/anti-roll bar, steering box + drag link +
tie rod, drive axle with diff/air bellows/discs, **rear-steer tag axle**
per 6x2*4, air lines along the rails), `buildScaniaLampModule` (bi-xenon
close-up part), `buildScaniaMirrors` (high-mount arms wired into the /drive
body), `buildScaniaWindscreen` (divided two-pane module), and the cockpit
gains its steering column with stalks, Opticruise selector and retarder
lever. The Scania brand showroom now carries **9 manufactured parts**.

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
| Front fascia | `buildFrontNose` | Daimler press photo (fasci-1) | raked, vertically split conceptual windscreen + seals (not verified OEM), chrome-bar grille with 3-D star badge, twin-projector swept headlamps + LED strips (share the client's lights-on emissive), body-colour bumper, lower intake, fog blades, wiper shelf with **animated wipers** |
| Roof module | `buildRoofModule` | production photos | aero dome (geometry-space rotated/flattened half-cylinder), climate pod, service hatches |
| Rear module | `buildRearModule` | tail-lamp listing photos | curved tail, dark rear glass, segmented tail lamps (shared brake-light emissive), **engine-bay louvre slats**, valance |
| Wheel & tyre | `buildWheel` | 295/80 R 22.5 photos | radial tyre with tread shoulders, polished 8-hole heavy alloy, thick bead lips, heavy hub cap, valve stem; spec diameter 1.0435 m |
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
  (the certificate changes with the build log; dyno ±3%/±4%, EAC weighbridge).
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

### Supplied-sample refinement (pass 02)

The existing Production models now incorporate sample-informed chassis systems, overhead racks/service lighting, cockpit controls, entry steps, hinged monitors and cooling details. See [evidence, scope and limits](research/garage_sample_refinement_02.md). These remain procedural visual studies; gearbox and harness bench proxies are not completed assemblies.

### Coach parts and finishes (pass 03)

Production now has **24 inspection entries / 19 showroom studies**. This pass adds lower luggage hatches, a rear assembly, wipers, side markers and cabin trim; upgrades commercial wheels, engine details, flooring, screen cards and driver controls; and replaces gearbox/harness bench-only targets with detached external/routing studies. Luggage and wipers have reversible display-pose controls. See [evidence, validation and remaining limits](research/coach_parts_completion_03.md). These are original visual studies, not OEM parts, certified systems or a complete fitted coach.

### Interactive coach experience

Choose **Explore coach** in the workshop for a furnished 55-seat cabin, driver and aisle views, smooth doors/luggage hatches, moving wipers, headlights, cabin lights, hazards, folding screens, steering and optional engine-idle sound. [Controls and implementation](COACH_EXPERIENCE.md). Exploration leaves production and saved lots unchanged.
