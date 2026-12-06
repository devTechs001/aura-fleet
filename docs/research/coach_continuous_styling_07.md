# Continuous surfacing, protected entry and connected boarding — pass 07

Implemented on the existing Explore coach model, 6 December 2026. Retains **55 passenger places + driver, eight tyres and one middle passenger door**. No extra front/rear passenger door is introduced. The existing driver controls, suspension, manufacturing gates and saved-lot workflow remain.

## What changed

### Front, nose and badge

- A **single continuously curved front skin** replaces the separate rounded upper/lower boxes. All fascia rows share the same longitudinal curvature function, so the upper grille, lower intake and lower nose read as one surface.
- Grilles, thin brightwork and headlight covers bend to that same surface datum. Wide triangles are adaptively bisected before bending; this prevents a flat grille cap cutting behind the convex paint skin. Tests cast rays into the upper/lower grille to catch paint bleed-through.
- New **teardrop/boomerang light housings**, convex projector lenses, bent LED signatures and curved lower corner air blades replace the rectangular lamp boxes. This is original modern coach styling, not an exact OEM headlamp reproduction.
- The larger, high-contrast front badge has **extruded, bevelled three-pointed rays** inside a rounded chrome ring, backed by a dark disc. The rear also receives a small raised badge. The mark remains procedural geometry rather than a downloaded image.
- A fitted cowl shelf bridges the dashboard-to-windscreen/fascia space. The side-quarter curve and roof-front blend meet the existing split-screen datums more consistently.
- **Front detail / 3D badge** is a new close-up camera, with **Roof detail** for top-surface inspection.

### Glazing, roof and rear

- The windscreen remains split, with opposed inward wipers. Both panes now use a substantially darker neutral smoke tint; side/quarter glazing shares the same black/green-neutral direction instead of a pale/blue treatment. Interior views remain available for inspecting the cabin.
- Paint receives smoother clearcoat and lower roughness. The workshop generates a small original softbox reflection environment from canvas pixels, filtered once through PMREM. Chrome and glazing can reflect these strips without downloading any environment photograph. Upholstery and tyre tread remain matte.
- The roof retains the raised rear crown, but removes the scattered exterior chevron pattern. Continuous shoulder lines and a curved front blend make the graphite roof treatment more coherent; the climate pod is lowered into its saddle. Existing interior ceiling inlays remain.
- The rear has a rounder lower valance/diffuser, a sealed service surround with a real hatch aperture and a bevelled service skin, retaining the opening hatch, C-shaped lamps, brake/reverse/hazard behaviour and destination display.

### Protected doorway and driver divider

The middle door now has a **solid lower panel approximately 0.91 m high** and **glazing only above the waist**. The opening in its frame and upper pane genuinely start above the solid base; a full-height transparent sheet is not left floating over it. A satin waist/low strip, external handle and original ENTRY / AURA CONNECT label make the door easier to identify.

Two glass-and-metal protective screens flank the entry, at longitudinal positions ±0.52 m, protecting the adjacent seat pairs. They have padded lower sections, upright metal posts and rounded top handrails. The central passenger aisle and 900 mm stepwell remain open.

A separate **translucent, curved-top driver-deck divider** sits to the driver's right. Its frost-like material distinguishes it from the much darker exterior windows and separates the driver workplace from the adjacent deck without becoming an opaque wall.

These new pieces form an **Entry seat shields + translucent driver divider** kit in the existing local manufacture/inspect/assemble workbench. It is manufactured before fitting, just like the pass-06 assemblies.

### Adjustable curtains and cabin consistency

**Window curtains** has three states:

- **Open / wrapped at pillars**: narrow gathered drapes, visible tiebacks.
- **Halfway open**: default, leaving the middle of each window bay open.
- **Closed / privacy**: both drapes meet across each bay.

Pleated panels use a shared instanced mesh with actual fold geometry and a warm neutral fabric. Width/position changes are animated, not just visibility swaps. Tiebacks appear only when gathered. The right-side bays stop either side of the door, so a curtain never crosses the entry. Shared tracks, leather/piping and existing carpet/light ribbons keep the saloon's styling coherent. The former static end-only sample curtains are removed from this experience, not the detached catalogue sample.

The **Adaptive pleated curtains + tracks** kit is also manufactured and assembled through the workbench. The workbench now has **nine** kits; its revisions and parts remain local to exploration and do not consume saved-lot inventory.

### Lighting and transport technology

- Six warm light guides follow the outer **wheel/tyre casings**, one per outer axle position. **Wheel-arch lights** switches them independently. They follow the body arches rather than rotating with the tyre or changing the eight-tyre count.
- **Smart boarding** is a local game macro: selects N, secures park, enables cabin/step lights, requests passenger-side kneeling and opens the middle door. A doorway halo and a cabin **AURA CONNECT / LOCAL SIM** display show boarding/door/park/gear/curtain state.
- Switching Smart boarding off closes the door and returns to normal ride height. Manual incompatible changes to gear, park, door or body-height mode cancel the active indication; it does not falsely continue showing boarding readiness after an override.
- The route card is deliberately local and original. It does **not** call a transport API, count real passengers, imply live navigation, add payments or claim autonomous driving. The coach remains stationary in the workshop. This is an experiential transport-tech addition, not a simulated electric powertrain retrofit.

## Implementation

`tools/vehicle_parts.js` adds experience-only surface, raised-badge, entry-shield, curtain and connected-finish helpers. `tools/engineer_yard.html` exposes curtain/boarding/arch-light controls, the two new cameras, two new manufacture-first selections and the original-pixel reflection environment.

`experience.connected` contains the arch-light handles, halo, readiness display and rear badge. `experience.fabrication` still owns the actual fitted/pending kits. Curtain updates receive elapsed time through the same workshop update path, including after replacement. Controls remain in copied/validated experience state.

Static components continue to be batched. The Node build has **808 geometry-bearing objects**, below the existing 850-object cap, and approximately **586,000 stored vertices**. Adaptive rather than uniform bending subdivision avoids unnecessary detail in narrow bevel strips. Browser-only text adds a small number of faces without changing the budget. There are no additional dynamic lights.

## References and scope

This pass is predominantly original styling based on the user's requested direction. It reuses the supplied sample provenance and research already recorded in [pass 04](coach_driver_deck_and_wipers_04.md), [pass 05](coach_luxury_seating_and_suspension_05.md) and [pass 06](coach_manufactured_finishing_06.md). In particular, the previously reviewed official Tourismo 2024 article informs curved LED signatures and modern infotainment; the roof, shields, smart boarding macro and headlamp outlines here are custom game design, not sourced manufacturer specifications.

## Validation

- `tests/coach_continuity_tests.js`: common fascia curvature/outward normals, grille non-intersection, shiny finish, extruded badge, dark tint, solid-bottom/upper-glass door, protective screens/aisle gap, three animated curtain states and door gap, six arch lights, boarding controls/overrides, manufacture-first replacement for both new kits, finite transforms and bounded geometry/vertices. Added to CI.
- `coach_finishing_tests.js`: updated from seven to nine actual manufacture/assemble kits; replacement/resource disposal and original controls retained.
- `tests/coach_continuity_browser_smoke.cjs`: real curtain selector and animated states, smart boarding/kneel/door synchronization, new camera views, arch-light switch, manufacture/fit of both new kits, mobile layout and unchanged garage/Production/saved-lot state.
- All 13 targeted Node suites, TypeScript typecheck, extracted inline-script syntax and whitespace checks passed after the final geometry changes.
- Final browser and visual-review results are recorded in [Explore the coach](../COACH_EXPERIENCE.md).

The preview remains at port 8080, `/workshop?panel=production`. Generated review images are ignored `.cache/` files, not committed image assets.
