# Continuous rear bench, luxury cabin and air suspension — pass 05

Research and implementation: **6 December 2026**. This pass refines the existing Explore coach vehicle. The 55-place capacity, eight road tyres, single middle passenger door, and Production/saved-lot workflows are retained.

> Historical pass: [pass 06](coach_manufactured_finishing_06.md) supersedes the single-pane screen described here with a split tinted screen, shorter fascia and opposed inward wipers, and adds the finishing kits. The seating and suspension work remains in use.

## Research and design decisions

| Reference | Findings used | In-game implementation |
|---|---|---|
| [Mercedes-Benz Tourismo technical data — official PDF](https://www.mercedes-benz-bus.com/int/en/models/tourismo-rhd/facts-tourismo-rhd.pdf), chassis and seating tables | ENR electronically controlled air suspension; raising/lowering system; optional kneeling; independent front suspension; actively steered independent trailing axle on M/3; air-sprung GRAMMER driver seat or optional ISRI with pneumatic system and three-point belt | Grounded wheels and a separately sprung body; front/drive/tag support pairs; height/kneeling controls; visible bellows, dampers and links; unequal inside/outside front steering angles and counter-steered tag; dedicated tall-backed driver chair with belt and air-base detail |
| [Daimler Truck — Tourismo Safety Coach M/2, 3 December 2018](https://www.daimlertruck.com/en/newsroom/pressrelease/mercedes-benz-tourismo-safety-coach-m2-the-safety-expert-among-high-deck-touring-coaches-41945196) | Curved Comfort Plus cockpit; leather multifunction wheel; quilted diamond-pattern Softline seating; black upholstery with pebble-coloured bolsters and contrast piping; star inlay; roof dome blending into luggage shelves | Warm cognac quilt pattern, charcoal bolsters, matching cabin wall finish, tapered three-pointed-star emblems, warm piping, fitted console and complete driver-cab view |
| [Bus & Coach Buyer — Building on success, 5 October 2017](https://www.busandcoachbuyer.com/building-success/) | Paired/double-seat references and sockets; contrasting tan/black composition-leather treatment; Comfort Plus waterfall brightwork; photographed aerodynamic rear spoiler | Two-seat units on shared mounting bases rather than isolated chairs; warm/black palette and waterfall-style trim inspiration; a raised curved rear crown |
| [Bus & Coach Buyer — Tourismo shows versatility, 28 June 2017](https://www.busandcoachbuyer.com/tourismo-shows-versatility/) | More curved front and under-front panelling; rear break-away styling; electronically levelled suspension; 150 mm seat podiums above the aisle | Smoother mask/bumper/chin, curved glazing, raised rear roof treatment and retained aisle/platform step |

The brochure hosted at `starbus.it` was also found in search, with warm-grey/Piano black/Mocha oak trim descriptions, but the PDF fetch failed. It is supplementary context, not the sole evidence for an implemented feature.

### Why two-seat units, not arbitrary three- or four-place benches?

A conventional **2+2 coach arrangement means two paired units across the aisle**, not four unconnected single chairs or one four-wide bench blocking the aisle. The references support double-seat fittings. They do not establish that every Tourismo uses three- or four-place units.

The game now has **25 visibly joined two-place units (50 places)**, plus the requested **one continuous five-place rear bench**. The central right-side passage stays clear. This is the user's custom 55-place game layout, not a claim that the complete layout is a factory seating plan.

## Seating, carpet and leather decoration

- Paired units share an upholstered lower base, crossmember and pedestal. Seat backrests remain individual, as appropriate for reclining coach seats.
- The rear bench has **one uninterrupted 2.38 m cushion**, one continuous upholstered back and one full-width headroll, with five belt positions. It is not five separate seat meshes pressed together.
- The existing logical seating array still holds 55 positions. Each seat-component instance batch has 55 slots, with the rear five scaled to zero; the continuous bench supplies those five places. This avoids accidentally rendering 60 places.
- The leather inserts are explicitly changed from the earlier teal sample palette to **cognac**, with charcoal bolsters, quilted diamond stitching, padded headrest inserts and star emblems. The detached sample-based catalogue seat keeps its own existing finish.
- Patterned woven-look carpet lies under the seat platforms and along the aisle. Champagne borders and warm light ribbons frame the carpet; the middle-door gap remains uncarpeted and clear.
- Side-wall upholstery is quilted leather-look with warm wood/metal borders and illuminated pelmets. Carpet and quilting textures are procedurally drawn original pixels, not downloaded upholstery photographs.
- Cabin ribbons follow the cabin-light control; exterior roof accents follow the headlight control.

## Exterior and driver-cab refinement

**Palette:** champagne body, obsidian/charcoal roof and fascia inserts, cognac leather, warm metallic piping. Neutral glazing replaces the blue tint. This is a custom livery, not an asserted factory paint code.

**Front:** the experience-only front mask is rebuilt with rounded, crowned bumper and upper surfaces, inset grille, twin projector shapes per side, swept DRL tubes, lower intake/louvres, fog-light recesses, registration surround and a sculpted chin. The windscreen is one broad curved panoramic pane with dark perimeter bands and small side seals, replacing the heavy central rod and narrow split panes. Glazing contours remain original approximations.

**Door:** a rounded, full-height bonded-glass leaf, open frame geometry, lower kick panel and grab rail replace the box-like divided leaf. Its existing outward-opening animation and five entry treads remain functional.

**Windows/rear:** neutral side glazing receives upper/lower belt decoration. A real aperture through the upper rear shell holds a tinted rear window and the existing destination display. The lower rear remains a ventilated service hatch, not an implausible glass engine cover.

**Roof:** a raised swept rear crown, rounded middle climate pod, front crown and curved light ribbons enhance the back/middle/front. The rear crown is custom styling inspired by the referenced rear spoiler, not copied aerodynamic tooling or a claimed drag improvement.

**Mercedes emblem:** the badge builder now draws a ring and **three tapered rays**, with raised centre facets. The previous crossed rectangular bars are gone. This is a procedural rendering of the Mercedes-Benz three-pointed-star mark, not a downloaded official badge asset; it does not imply affiliation.

**Complete driver area:** a dedicated chair replaces the passenger-seat copy: pneumatic-base shape, deep squab, tall back, lumbar pad, head restraint, two arms, belt and buckle. The driver-side console/cup/switch positions are brought inboard. The entire cockpit geometry is tested inside ±1.25 m laterally (measured bounds approximately −1.246 to +1.060 m), within the 2.55 m body. The chair stays visible in **Complete driver cab**; only the close Driver/Deck inspection views hide it to avoid camera obstruction.

## Suspension and physics

### Controls

- Normal ride height.
- Raise or lower the whole body.
- Front low.
- Rear raised.
- Front low + rear raised.
- Passenger-side kneeling.
- Manual front/rear height sliders, clamped to −80…+120 mm.
- Suspension bounce test, followed by automatic settling.

Raise/lower and ENR are sourced Tourismo features. Independent front/rear stance presets, exact heights and the bounce button are **game inspection tools**, not a statement that Mercedes supplies these exact dashboard modes. The tyres are not resized or lifted off the ground to create the stance.

### Model

The workshop uses a three-degree-of-freedom rigid sprung body: **heave, pitch and roll**. Six spring/damper supports act at the front, drive and tag axle stations. The body rotates about a longitudinal centre located at the average axle station; a payload transform preserves all public component coordinates.

For support `i`:

```
y_i = heave + pitch * x_i - roll * z_i
v_i = heaveVelocity + pitchVelocity * x_i - rollVelocity * z_i
F_i = staticPreload - stiffness * (y_i - requestedHeight_i) - damping * v_i
```

Gravity acts on the body. Vertical support forces and their pitch/roll moments are integrated with semi-implicit Euler at substeps of at most **1/120 second**. API frame deltas remain capped at 0.25 seconds. Height changes therefore accelerate and settle instead of snapping or merely interpolating an angle. The bounce test applies a bounded velocity impulse.

Game-tuned parameters: **13,500 kg** sprung mass, **85,000 N/m per support**, **20,000 N·s/m per support**, approximate body inertias and equal static support preload. These are not measured Tourismo suspension coefficients or axle load distribution. The tag station follows the same rigid-body pitch line and therefore moves slightly more than the drive station in rear-up mode.

Bellows, damper rods/sleeves and suspension links update between grounded axle anchors and moving body anchors. Front steering uses unequal Ackermann-style inside/outside angles; the tag counter-steers. Interior cameras follow the sprung-body pose.

This is a meaningful **stationary workshop suspension model**. It does not replace the city driving simulator, simulate tyre contact patches or unsprung wheel hop over road meshes, model pneumatic valve flow/compressor pressure, or provide OEM handling validation.

## Verification

- `tests/coach_luxury_suspension_tests.js`: paired and continuous-bench geometry/counts; no inherited blue seat colour; carpet ribbons; actual door/rear-window openings; star visibility from the front; bounded cockpit; six bellows/dampers; raised/raked/kneeling poses; grounded wheels; bounded manual controls; bounce settling; 30 Hz versus 120 Hz invariance; finite poses after capped pauses. Added to CI.
- Existing experience, completion, catalogue, yard, refinement, bulk/lot and UI suites remain in place.
- The expanded browser suite visits **ten views** and tests raise/rake/kneel, bounce, manual heights, real 3D switch/touchscreen clicks, all previous controls, mobile exit, and unchanged Production/saved-lot state.

### Executed results

All **eleven Node suites** passed, along with TypeScript typecheck, inline-script syntax and whitespace checks. The expanded experience browser smoke and existing 24-target Production browser smoke both passed (**570 seconds combined**). A subsequent focused cab/bench camera review also passed without browser errors.

Final headless geometry count: **716 objects**, below the existing 850 limit, using 33 seat-component instance batches. Static wheel hardware and the rebuilt fascia are batched to offset the richer cabin and dynamic suspension detail. Final cabin/cab/bench, exterior, rear and stance captures were reviewed. The workshop preview remains live on port 8080; local captures stay ignored under `.cache/coach-luxury-05-final/`.
