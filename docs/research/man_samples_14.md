# MAN Lion’s Coach: continued research and supplied-sample refinement — 14

**Accessed 6 December 2026.** Continues [development 13](driver_life_man_13.md). Route: `/man-coach`. `AURA_START_VIEW=man-coach` now selects this studio at `/` without changing the default driving world or other start modes.

This is an original **parked visual/packaging study**, not measured manufacturer CAD, an exact seat-family replica, a certified passenger layout, an operating drivetrain or a completed MAN production line. The 12.101 m, two-axle diesel baseline and its published engine/wheelbase data remain unchanged.

## Research added in this pass

### A. MAN seating options, March 2026

Primary source: [MAN Lion’s Coach seating options](https://www.man.eu/content/dam/man/countries/doc/bw-master/bus/broschueren/lions-coach/man-bus-lionscoach-variants-en.pdf/_jcr_content/renditions/original./man-bus-lionscoach-variants-en.pdf), cover “Every seat a favourite”; footer **“As of 03/2026”**. Read both chunks, including the final equipment overview rather than relying only on product prose.

The source distinguishes ComfortLine Basic / BasicPlus / Select / Top and StyleLine BasicPlus / Select / Top. It describes contouring, textile/leather or synthetic-leather combinations, piping or stitching, armrests and optional passenger accessories. These are **different choices**, not one standard seat with every feature.

| Feature | Evidence handling | Implementation |
| --- | --- | --- |
| Adjustable backrest | Standard across listed families in the overview | Bounded illustrative recline; not a measured MAN range |
| Two-point belt | Standard across listed families | Visible lap-belt/buckle study, not restraint/anchor validation |
| Height-adjustable headrest | Overview marks optional on Select/Top; not universal | Chosen project feature; maximum 65 mm travel is an assumption |
| Automatic cushion tilt | Optional in overview despite broader descriptions | **Not implemented or claimed**; cushion stays fixed |
| USB | Optional in overview despite broad “integrated USB” prose | Chosen project bezel/slot; no electrical charging simulation |
| Folding tray | Optional in overview | Folded tray detail only; no functional tray/food-service claim |
| Expandable aisle seats / footrests / three-point belts | Optional choices | Not implemented or silently declared standard |
| Contrast piping / bolster upholstery | Family- and option-dependent | Original sample-led palette, **not an OEM trim code** |

**Conflict rule:** where promotional paragraphs sound more general than the explicit standard/option table, record the overview’s more conservative classification. No source provides the model’s exact seat dimensions, pivot points, adjustment limits, approved 41-place arrangement or upholstery licensing.

### B. MAN comfort page: racks, lighting, headroom and controller construction

Primary source: [MAN Lion’s Coach comfort](https://www.man.eu/global/en/bus/coaches/the-man-lion_s-coach/comfort/man-lion_s-coach-comfort.html), both chunks.

The page explicitly describes continuous **warm-white indirect LED strips**, tinted roof hatches, **2,000 mm standing height**, a flat floor, luggage racks, adjustable headrests, USB and passenger service sets. These support *feature categories*, not the detailed coordinates/geometry in this project. The study retains its unverified 1.49 m passenger-floor datum. The ceiling and its hatch/handle/light undersides are positioned above a nominal two-metre central-aisle envelope, with an automated geometric regression. This is not an accessibility, evacuation, roadworthiness or regulatory clearance certificate.

The SmartSelect description specifies a **large bottom rotating ring**, **smaller selector ring**, top touchpad and thumb-ball support. The original single-cylinder placeholder is now a layered controller study with these distinct elements. No touch handwriting, real media, proprietary firmware or physical detent mechanism is simulated.

### C. Resolving the C3 mass extraction issue without guessing

Primary source: [MAN Lion’s Coach family brochure](https://www.man.eu/content/dam/man/countries/doc/bw-master/bus/broschueren/lions-coach/man-bus-lionscoach-en.pdf/_jcr_content/renditions/original./man-bus-lionscoach-en.pdf), technical-data section in chunk 1.

Development 13 correctly withheld the three-axle C’s mass after its individual-sheet parser returned `2,530 kg`. The separate family brochure explicitly supplies **25,530 kg permissible total weight** for the **C three-axle** entry as well as for the L. The C3 comparison metadata now records `25530` with `massSource: 'brochure'`. This is **independent OEM text corroboration**, not visual verification or silent repair of the original sheet, and not a value copied from the L merely because it seemed plausible. The selected 12.101 m base still has **19,700 kg permissible total mass**; neither figure is kerb mass.

The family brochure’s printed footer is `D112.597 · pe01/2023`; the publicly served material and newer comfort/seating pages are not an immutable, VIN-specific build record. Exact model year/equipment fitment remains explicitly unproven.

## Provided samples: what was actually used

The original image bytes remain untouched in `assets/reference_blueprints/`. Photos are inspected as **generic design references** only: no tracing, photo projection, extracted upholstery texture, copied logo/livery or inferred dimensional measurement. Labels/filenames are not proof of manufacturer/model/provenance. Original rights caveats in that folder still apply; local preview display is not a redistribution licence.

| Sample | Observed cues | Result / constraint |
| --- | --- | --- |
| [09 — executive blue saloon](../../assets/reference_blueprints/09_executive_blue_saloon_racks_and_monitor.jpg) | Contrast headrests; open overhead storage; front passenger monitor | More shaped seat/headrest study, genuinely open rack shelf and retaining edge; monitor is offset away from the central aisle. No claim that this photograph is MAN |
| [10 — teal seats / red piping](../../assets/reference_blueprints/10_mercedes_tourismo_teal_red_piping_seats.jpg) | Textile centre; dark side bolsters; contrasting edge; armrest-release detail | Procedural textile and leather grain, contoured original cushions/bolsters, restrained piping and release details. Explicitly another-brand styling cue, not MAN seat geometry |
| [12 — onyx saloon](../../assets/reference_blueprints/12_vip_onyx_leather_coach_and_palm_lakeside.jpg) | Restrained dark upholstery and warm indirect coves | Optional **Onyx** project palette and warm cove/reading lighting. No assumption that the image proves real equipment or dimensional validity |
| [32 — open coach entry](../../assets/reference_blueprints/32_coach_open_door_entry.jpg) | Glazed leaf; closed tread/riser faces; handhold; higher passenger deck | Closed risers/nosings, side liners, grab rail and upper landing; project door coordinates and hinged animation remain unverified |
| [34 — roof/racks/lights](../../assets/reference_blueprints/34_coach_roof_racks_lights.jpg) | Rack retaining edges; underside service sets; roof-hatch surrounds; monitor | Open shelf/lip/rail, vent rings/reading lenses, closed headliner and two hatch details. Exact count/placement is project-authored |
| [15 — MAN TGX truck UV layout](../../assets/reference_blueprints/15_man_tgx_euro6_exploded_parts_uv.jpg) | Truck doors/cab/front layout | **Excluded** from Lion’s Coach geometry. A MAN badge does not make it a coach drawing |

The **Provided samples → model decisions** panel shows the five relevant original previews, their limitations, and a separately labelled excluded-truck link. It does not present the photos as a new asset pack or cleared textures.

## Geometry and controls delivered

### Original passenger-seat study

`tools/man_cabin.js` is separate from Scania components. It creates **41 project passenger places** (18 double groups + five rear places) with waterfall cushions, a textile insert, separate leather-like bolsters, piping, headrest wings, pedestal/undertray, armrests, lap belt/buckle, rear handle, optional folded tray and USB detail. All material grain is deterministic authored `DataTexture` noise/weave; no sample-image pixels are used.

The five rear backrests stay fixed. Other backrests have **0–0.20 radians extra recline** above the study’s initial angle; headrests have **0–65 mm lift**. These are custom visualization ranges, **not sourced MAN travel or ergonomic validation**. Automatic cushion tilt and lateral expansion are not modelled. All seat and material states are instance-local. Palette IDs are validated, including prototype-key rejection.

Three project palettes—**Atlantic textile**, **Onyx warm**, **Sandstone**—are clearly not OEM trim codes. Lighting and gathered curtains can be toggled. The seat-detail preset isolates one passenger seat so the camera is not blocked by the row ahead; other presets restore all 41 seats.

### Closed cabin and boarding fit

- Separate headliner/shoulder panels, hatch surrounds/handles, warm coves, aisle guides, reading lenses, actual local light spill and two open rack shelves with retaining lips/rails.
- Passenger service sets include vent rings and reading lenses. Curtains are pleated meshes, not flat coloured wall cards. Gathered curtain locations skip the right-side entries.
- The right-side mid-entry **actually cuts through the deck**. Door glass, side trim, sill and saloon window meshes no longer pass through the access opening.
- The two omitted right-side seat groups were moved to align with the mid-entry gap (rows at x = −0.38 and −1.23 m), preserving 41 places without seats intersecting that illustrative access volume.
- Entry steps have closed risers and contrasting nosings, with side liners and a grab rail; the front upper landing joins the saloon-side platform. These are simple project steps/hinged doors, not verified plug-door/step mechanisms.
- The floor datum, exact seat/door layout, clearances outside the regression volumes, tyre specification, overhang split and surface curvature still need actual manufacturer drawings. A finite mesh or empty test volume is not a safety approval.

New presets: **Inside saloon**, **Seat detail**, **Entry / steps**. Existing exterior/cutaway/cockpit controls remain; state changes do not create manufactured inventory or enable driving. Mercedes and Scania manufacturing records/save revisions remain unchanged.

## Validation

`tests/man_cabin_tests.js` is an explicit CI suite. It covers source/sample classification, the March 2026 option semantics and C3 corroboration, 41 seats, bounded comfort with fixed rear backs, palette rejection/instance isolation, real deck/window/trim/seat access openings, nominal central headroom, light/curtain/headliner controls and texture disposal.

`tests/man_cabin_browser_smoke.cjs` covers real saloon/seat/entry/cockpit presets, recline/headrest controls, palette/light/curtain state, five local sample images, the excluded truck link, mobile width and HTTP/page/shader errors. Screenshots/logs are local ignored validation artifacts. Results are recorded after running, not inferred from code inspection.

### Recorded local results — 6 December 2026

- **34 workflow Node suites passed**, including the new MAN cabin suite and existing driver/manufacturing suites.
- TypeScript typecheck and Vite production build passed; committed UI bundle unchanged.
- **281 Python tests** and **2/2 CTest targets** passed; the updated C++ preview built successfully.
- MAN cabin browser smoke passed: saloon, isolated seat, entry and cockpit; comfort/palette/light/curtain controls; five actual sample images and excluded-truck link; 390px mobile; **no HTTP, page or shader errors**.
- After final cushion/headrest shaping, both MAN Node suites were rerun and passed; a fresh actual-browser check of the root MAN preview, seat detail and Onyx saloon also passed. Final screenshots were inspected locally.
- `git diff --check` passed. These are **local** results, not a remote CI run, a verified OEM fit or safety certification.

## Construction-area continuation — development 15

[MAN construction arena 15](man_construction_15.md) supersedes the earlier
“no production line yet” scope: there is now a **local visual 20-kit order and
fictional assembly site**, not real inventory or road release. Original seat
geometry is grouped into 18 shared-frame double modules and one five-place rear
bench. Lateral placement and armrest/rail bounds were tightened to fit inside the
padded walls and leave the project central aisle. No OEM dimensional or
statutory-clearance claim is added.
