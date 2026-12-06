# Manufactured finishing kits — pass 06

Implemented 6 December 2026 in the existing **Explore coach** experience. This pass supersedes pass 05's single panoramic windscreen: the requested design is now **two tinted curved panes with a central sealed divider**. The 55 passenger places plus driver, eight tyres, single middle entry, suspension, drawers and existing Production/saved-lot workflows remain.

> [Pass 07](coach_continuous_styling_07.md) extends this seven-kit baseline to nine kits, with entry shields/divider and adaptive curtains, and further revises continuous surfacing, lamps, glazing and boarding technology.

## Research and design direction

- [Daimler Truck, Tourismo 2024 upgrades, 16 September 2024](https://www.daimlertruck.com/en/newsroom/pressrelease/mercedes-benz-tourismo-the-even-safer-more-comfortable-more-economical-and-more-user-friendly-high-decker-53259803), re-read for this pass: describes redesigned full-LED tail lamps with a recognisable signature, curved front light rods, and infotainment improvements. The game uses an original C-shaped rear light guide with separate brake/reverse elements and sequential amber cells; these are creative styling, not a traced production lamp or exact OEM circuit.
- The same article and [pass 04 research](coach_driver_deck_and_wipers_04.md) support a touchscreen alongside physical controls and a multifunction driver interface. The game retains both input modes and now adds genuine clickable wheel keys and climate switchgear.
- [DOGA bus/coach wiper systems](https://www.doga.es/market-sector/wiper-system-division/bus-coach/), researched previously, informs the parallel-link appearance. The opposed sweep, centre-divider clearance and screen shape are original game geometry, not a claim about exact Tourismo wiper tooling.
- [Pass 05](coach_luxury_seating_and_suspension_05.md) records the official M/3 dimensions, 55-place reference, air suspension and luxury seating sources. Those datums and the previously supplied engine/parts references are retained.

The split screen, shortened nose, partition, roof accents, engine plumbing and underfloor packaging are custom game design. No new OEM CAD, wiring schematic or exhaust routing drawing was acquired. This pass prioritises distinguishable parts and playable inspection/assembly rather than claiming every mechanical interface is a measured reproduction.

## Manufacture first, then assemble

In **Explore coach → Manufacture → bench inspect → assemble**, select a finishing assembly:

| Kit | Manufactured geometry |
|---|---|
| Engine service pack | Existing inline-six engine plus cradle, isolation mounts, air-filter canister and retaining rings, intake hose, charge-air/coolant pipes, expansion reservoir/cap, heat shield and clipped loom |
| Exhaust / SCR / hollow outlet | Aftertreatment case, retaining bands, heat shield, sensors, downpipe, tailpipe, flexible hangers and visibly hollow polished outlet |
| Underfloor systems + belly guards | Distinct dark rails, alloy crossmembers, strapped fuel tank, battery enclosure/latches, two air reservoirs, air line, electrical harness and removable fastened belly guards |
| Curved rear LED lamp pair | Sculpted black carriers, red C-guides, brake strips, reverse lenses and four sequential indicator cells per side |
| Leather multifunction steering wheel | Dark leather-look rim, warm seam, satin spoke edging, split lower spoke, airbag pad, three-pointed-star badge and twelve illuminated, labelled touch keys |
| Climate / demist / touch keys | Temperature−/+, fan and step-light keys, demister vent rings, illuminated inlay, document pocket and readable control legend |
| Cockpit partition + stair ribbons | Curved top rails, vertical separating posts, smoked panels and leather kick sections; central aisle gap; five illuminated stair nosings and two entry-jamb ribbons |

**Manufacture on bench** creates a detached new subassembly without removing the fitted one. The bench normalises its display size for inspection; drag/orbit and zoom remain available. **Assemble manufactured part** stays disabled until a pending part exists. Assembly moves that same geometry into its fixed vehicle mount, resets the display transform and increments the fitted revision. Old geometry and owned materials/textures are disposed; engine pulley handles are rebound. Re-manufacturing a pending kit disposes the previous pending copy.

The coach's initial build also calls each factory before fitting its output and records the manufacture/assemble order. This is a **local finishing bench**, not a replacement for Production accounting: it does not consume saved-lot stock, alter production gates, certify a vehicle or persist revisions after reload. Existing 24 inspection entries and 19 plinths remain intact.

## Finishing and controls

- The nose/fascia is set back **240 mm** relative to the previous pass. Screen base, cowl, curved corners, badge, headlamps and lower chin form a shorter front instead of a protruding nose.
- Two neutral-smoked curved panes share the screen rake, black perimeter and central mullion. Side and quarter glazing receive stronger neutral tint. The procedural three-pointed-star badge remains on fascia and wheel.
- Wiper arms now use **opposite signed rotations**. Both carriers sweep toward the centre and return, while the blades remain parallel. Their end positions stay on their respective sides of the centre seal. Intermittent/low/high, wash and cycle-completing park remain.
- Rear tail guides follow headlights, brake strips follow service brake, reverse lenses follow R and amber cells sequence with hazards. The upper brake bar and rear service hatch remain.
- Twelve wheel keys: volume−/+, mute, passenger screens, cabin lights, cluster page, headlights, hazards, door, wipers, phone and horn. Wheel keys work in either dashboard input mode; touchscreen/physical rocker mode rules remain unchanged for the existing console controls.
- Menu cycles overview/comfort/service cluster pages. Phone is a local hands-free **demo indicator**, not a real call. Horn gives a short visual cluster indication, not an unsolicited sound. Mute gates the existing opt-in idle audio; nothing autoplays.
- Dedicated temperature−/+, fan and entry-light keys share the HTML controls' state. Setpoints/fan levels update the cluster when appropriate. These are simulation controls, not a thermodynamic HVAC model.
- **Entry ribbons** switches the five stair-edge lights and jamb ribbons independently of cabin lighting. The aisle remains open between the partition panels. Partition geometry is hidden only in the close Driver/Deck camera views so its posts do not obstruct the controls; it stays fitted/visible in the complete-cab/exterior views.
- **Underbody / exhaust** provides a low inspection view. **Open belly guards** removes the guard skins to expose components; use Cutaway to remove the body sides for a clearer inspection.
- Roof refinement adds smoked flush inserts and swept champagne shoulders between the existing front/middle/rear crowns. These are decorative roof inserts, not open skylights through the cabin shell.

## Implementation and verification

`tools/vehicle_parts.js` defines detached `coachFinishingFactories` and the experience-local workshop. `experience.fabrication` provides `manufacture`, `assemble`, `showPending`, `pendingPart`, `list`, `history`, `records`, `hide` and `update`. The bench remains outside the sprung-body payload, so body-level controls do not move an off-vehicle part.

Static details are batched by material. The coach has **781 geometry-bearing objects under Node**, below the existing 850-object budget; browser-only text faces add twelve wheel-key labels and the switchgear legend, also below budget. No additional dynamic lights or downloaded textures are introduced.

- `tests/coach_finishing_tests.js`: seven manufacture-before-fit pairs; assembly gated on pending stock; same-geometry transfer, revision, disposal, transform reset and engine handle rebinding; split panes, opposed wipe/centre clearance; twelve wheel keys and climate controls; lamp state, guards, finite transforms, 55 places/eight tyres and geometry budget. Added to CI.
- `tests/coach_finishing_browser_smoke.cjs`: manufactures/inspects/fits all seven kits through the real UI, taps the rendered steering mute key through the canvas, visits finishing views, checks opposed wipers/mobile containment and verifies unchanged Production/garage/saved-lot state.
- Existing experience and suspension suites continue to cover seat count, bounded cockpit, eight tyres, middle door, reversible animations, wipe park, suspension settling, rake/kneel and fixed-step invariance. The former single-pane expectation is intentionally updated to two panes and one mullion.
- Final validation results and screenshot review are summarised in [Explore the coach](../COACH_EXPERIENCE.md).

Preview remains on port **8080**, `/workshop?panel=production`. Generated review captures stay in ignored `.cache/`; no commit or push is needed to preserve the working changes.
