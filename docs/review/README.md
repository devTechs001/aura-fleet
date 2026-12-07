# New Look Review — geometry-accurate renders (2026-12-07)

Software-rasterised renders of the **actual built meshes** from the live
builders (`tools/vehicle_parts.js`, `tools/scania_irizar.js`) — the same code
the preview runs. Regenerate with `node tools/render_review.js` (flat shading,
painter's algorithm; no GPU needed).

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
