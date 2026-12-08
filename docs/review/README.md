# New Look Review — geometry-accurate renders (2026-12-07)

Software-rasterised renders of the **actual built meshes** from the live
builders (`tools/vehicle_parts.js`, `tools/scania_irizar.js`) — the same code
the preview runs. Regenerate with `node tools/render_review.js` (flat shading,
painter's algorithm; no GPU needed).

## Vehicle colour pipeline chart

| File | Shows |
|---|---|
| `vehicle_color_pipeline.png` | Every fleet paint: authored sRGB swatch vs what the old r128 pipeline displayed (wash toward white — the “mostly whitish vehicles” defect) vs the decoded pipeline (true colour). Regenerate with `node tools/vehicle_color_review.js`; numbers in `docs/research/vehicle_color_pipeline.md`.

## City colouring scheme chart

| File | Shows |
|---|---|
| `city_color_scheme.png` | City individuals & effects - window-glow flavours, lamp lens/glow/pool, beacon, fascia, LED boards, sky tint, flock, doors, grass: authored sRGB vs the old double-gamma wash vs the decoded true colour, with each value's sink type. The additive lamp pool is a bare-ShaderMaterial display-space sink - kept as authored. Regenerate with `node tools/vehicle_color_review.js`; audit in `docs/research/city_color_scheme.md`.

## Mercedes-Benz Tourismo (heavy presence pass)

| File | Shows |
|---|---|
| `tourismo_front34.png` | Hero: heavy split windscreen (42 mm mullion, 26–27 mm seals), massive mirrors, deep grille fascia + chrome blades + star, strong wheels, nose-low/tail-high stance |
| `tourismo_side.png` | Full profile: roof rails + AC-pod louvres, glazing band, 8-hole heavy alloys, amber markers, stance bias |
| `tourismo_rear34.png` | Rear side fully covered — backed quarters, corner skins, upper closure to the roof; engine hatch + vent blades + tail lamps |
| `tourismo_front_close.png` | Heavy screen mullion + header band + both massive mirror housings |
| `tourismo_wheel_close.png` | 8-lightening-hole alloy, thick bead lip, double sidewall ribs, heavy hub/nuts |

## Scania-powered Irizar

| File | Shows |
|---|---|
| `scania_front34.png` | i8-class mass: swan-neck mirror pair, raised condenser crown, smooth black mask |

Renders are study output, not OEM imagery; geometry is original/research-based
design study work throughout.

## MAN Lion's Coach (review pass)

| File | Shows |
|---|---|
| `man_front34.png` | i8/vision mask front, massive angular mirror pair (0.115 × 0.40 m housings), heavy 85 mm screen division beam, pearl body on strong wheels |
| `man_driver.png` | Shared touring driver at the wheel through the windscreen cutaway: MakeHuman anatomical head, warm skin, gripping hands with fingers/nails on the leather rim, uniform, seat belt |

MAN underperformers fixed in the review pass: mirror set scaled to the massive
bar, windscreen division/seals thickened, leather stitched handwheel rim,
seat nudge buttons with mm/° readouts, and the shared pneumatic tyre pressure
service (clamped [0.40, 1.45], body squat + sidewall bulge) in the studio.

## Driver character (all coaches)

`tools/touring_driver.js` is the shared realness driver, posed on each coach's
own steering controls (MAN studio, and the drive-experience cockpits for the
Mercedes Tourismo, Scania Irizar and MAN): MakeHuman CC0 anatomical head/eyes
with photographic albedo in three skin tones (see
`assets/characters/driver/CREDITS.md`), procedural skin-pore and cloth-twill
texture detail, hands with palm/thenar/knuckles/fingernails, two-bone arm IK
with a reach clamp, and `driver_life` motion (breathing, blink morphing, gaze
cues, steering-follow). In cockpit/dash views only the head hides — the real
hands stay on the rim. The Scania studio keeps its own posed driver.

`man_passengers.png` shows the saloon in cutaway: seated passenger figures
(shared real head geometry, walk/sit poses from `passenger_figures`), a
boarding walker moving at the researched 1.2 m/s, and kerb pedestrians in the
0.77–1.3 m/s comfortable band. The bus wait runs the researched Dueker dwell
(`passenger_flow`: 5.136 + 3.481B − 0.04B² + 1.701A − 0.031A²) with pneumatic
door hiss/motor/beep sounds (`transit_sfx`), and the economy panel uses
`transit_economics` — 2026 Kenya coach fares (Nairobi–Mombasa KSh 1,200
Regular / 2,500 VIP, KSh 450 minimum).

`gle_front34.png` / `gle_rear34.png` show the Mercedes-Benz GLE 450 4MATIC
(W167) built from researched dimensions — 4924 x 1947 x 1797 mm, wheelbase
2995, tracks 1680/1726, ground clearance 205, wheels 275/50 R20, M256 I6
376 hp / 500 Nm, 9G-Tronic, 4MATIC — with the three-pointed star, LED
signature, panoramic roof and five-twin-spoke wheels. `traffic_lineup.png`
shows the civilian traffic fleet (compact, sedan, SUV, GLE hero, pickup, van,
minibus, truck) at researched class proportions with BASF 2024 global paint
colours (white 34 / black 22 / gray 17 / silver 8 / blue 7 / red 4 %) and
ETS2-style per-vehicle variety. Traffic behaviour follows the researched IDM
(Treiber): class speeds 120/80/50 km/h, time-gap 1.0-1.8 s, and density peaks
at 08:30 / 17:00 with 3.5x night truck share.

`rain_windscreen.png` shows heavy rain on the windscreen with the real wiper
mid-sweep: researched flakes (Gunn-Kinzer terminal velocities 4-9 m/s,
Marshall-Palmer sizes), droplets and run-down streaks cleared by the blade,
and the FMVSS-104 sweep rates (38/56 cycles/min, INT pauses 2-20 s). Cabin
acoustics (`cabin_acoustics`) follow the researched isolation: closed screens
cut airborne rain/traffic noise ~22 dB (a half-open gap costs +5-8 dB) while
engine drone keeps a structure-borne floor (SAE 2009-01-2138) — closing all
screens makes the interior ~14 dB quieter in the studio readout.

The studio **Cruise AI** panel plans the coach through every road situation
from researched design limits: AASHTO Green Book lateral-comfort curves
(unbalanced lateral acceleration 0.17 g at 32 km/h falling to 0.10 g at 113
km/h, curve balance e + f = V²/15R, design braking 3.4 m/s² with look-ahead)
set corner and roundabout-entry speeds; HCM 2010 give-way rules (critical gap
4.98 s, follow-up 2.61 s, entry capacity A·e^(−B·Vc)) govern roundabout and
unsignalised-junction gaps; wet surfaces derate the comfort limit 0.7. The
same engine runs as `tools/cruise_ai.js`, `aura::sim::CruiseAi` with the
`runCruise` CLI scenario (straight 80 → corner R80 → roundabout R20 → exit),
and the shared `lat_g` telemetry column.
