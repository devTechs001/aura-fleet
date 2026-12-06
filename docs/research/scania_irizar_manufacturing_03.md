# Scania / Irizar works — research and manufacturing decisions

Research date: 2026-12-06. This is a fictional adjacent workshop campus, not a claimed Scania or Irizar factory location. The user explicitly selected **two-seat and three-seat modules**, not two-/three-axle variants.

## Sources read

1. **Scania UK, Scania Irizar i6 / i6S / i8 for travel operations**, September 2022 brochure in January 2023 directory. Read manufacturer brochure, including chassis/body partnership, driver area, customisation and specifications.
   https://www.scania.com/content/dam/www/market/uk/bus---coach/january-2023-brochures/21MC075-Irizar-i6-i8-Sept-22-Digital.pdf
   - Scania/Irizar is a chassis/powertrain/body partnership, not a Scania Touring/Higer body renamed Irizar.
   - Seating is standard Irizar or customer choice; body, trim and operational configuration vary.
   - Scania chassis suspension, drivetrain and rear-steer options must not be inferred merely from a front photograph.
2. **Australasian Bus & Coach, “Wish upon an Irizar – i6S”**, 2 January 2019. Both extracted article chunks read.
   https://www.busnews.com.au/wish-upon-an-irizar-i6s
   - Reports V-shaped frontal design, changed driver control panel and wider access steps for that generation/market.
   - Describes a welded body cage followed by protective coating, then paint; this informs the body-jig → skin/finish → installation workflow, not invented welding specifications.
   - Seats are customer choice with supplier collaboration; reports recline, USB integration and seatback tables.
   - Discusses multiplex electronics and integrated Hispacold climate duct design. These motivate separate harness and climate benches, not a pretend working Actia/Hispacold control implementation.
3. **Irizar, i6S Efficient technical specifications**, UK 2026 catalogue. Read manufacturer catalogue first chunk (body/driver/passenger/equipment), not its integral drivetrain pages as a Scania specification.
   https://www.irizar.com/images/Experience/Birmingham%202026/UK_2026_irizar_catalogo_Tecnico_i6S_ENG.pdf
   - Body envelope/configuration varies with country/chassis; width 2.55 m; stated length range 10.8–14.9 m and body/climate heights depend on configuration.
   - Lists individual headrests, tables, footrests, belts, reading lights, and optional USB/220V per pair of seats.
   - Distinguishes multifunction HMI, multiplexing, climate control and lighting as equipment systems.
   - This is contemporary equipment context, not proof that supplied image 03 depicts an i6S Efficient, nor authority to substitute an integral DAF/ZF powertrain for the Scania project.

The older irizar-experience.com PDF URL redirected to a generic experience landing page; it was **not** used as a successfully read PDF. The current manufacturer catalogue above was read instead.

## Decisions implemented

### Separate sites on one campus

The existing Mercedes coach yard stays at its existing coordinates and retains its production evidence, career integration and lot storage. The new Scania/Irizar wing is centred at `[64, 0, -106]`, beside the south boundary of the Mercedes production apron. Its apron is 88 × 66 study units with a short service/walking connection to the old plot. The full shared yard renders this same Scania site, not a separately invented Scania factory model.

The Scania page uses a simplified neighbouring Mercedes envelope for campus orientation; the link opens the full existing yard. Separate reserved plots identify **Mercedes cars/trucks** and **other brands**. Those are future sites: no claim of implemented Mercedes car/truck models or manufacturing lines and no reactivation of retired legacy vehicles.

### Seats are modules, not scattered single-seat production items

- **Double:** shared transverse frame, two pedestals, shared feet/arms and USB point, two cushion/back/headrest positions, recline-pivot, belt, table and footrest studies.
- **Triple:** its own wider shared three-place frame, three upholstered positions and the corresponding fittings.
- Cabin: **22 doubles (44 places) + one rear triple (3 places) = 47 provisional passenger places**, plus a separate single driver seat.
- The triple sits across the rear end. It is **not** a narrow 3+2 layout forced into a 2.55 m body, and it does not block the working longitudinal aisle ahead of the rear row.
- We found no source proving this exact custom triple bench is an OEM Irizar option. It is clearly an original user-requested module, not an approved supplier seat/restraint/anchorage design.

### Distinct body and complete modelled component coverage

The original crowned front skin has a V sweep, recessed intake/blades, swept lamp cassettes, eight projectors, separate DRL tubes, tow covers and a small lozenge insert. No Mercedes star, Mercedes front builder or Scania truck grille is reused. The exact same fascia builder is used on the coach and in the manufacturing parts sample.

The 22 production categories cover rolling chassis/suspension, wheels, engine, transmission, cooling, aftertreatment/exhaust, air/multiplex loom, body cage, decks, luggage compartments, cockpit/driver seat, double seats, triple bench, HVAC/ducts, cabin trim/lighting, roof/headliner, body skins/rear closure, glazing, fascia, mirrors, wipers, and entry/stairs. A part may be a kit (e.g. complete lighting package) rather than every bolt being a separate order item.

New visible geometric studies include the body cage, ribbed transmission/bellhousing, radiator/fan/hose, SCR canister/tailpipe, air tanks, harness/junctions, HVAC/ducts, divided luggage bays and pantograph wipers. Scania chassis, wheel and DC13 external geometry remain shared Scania-oriented packaging studies. Distinctness does not mean fabricating a different engine or tyre solely for brand differentiation.

## Production semantics and scope

The Scania visual manufacturing order is independent of the C++ Mercedes 22-step certification pipeline. It has explicit **manufacture batch → geometry/quantity check → install** actions. Installation requires checked stock and installed prerequisite kits. The assembly bay reveals only installed kits. Parts on benches are permanent labelled **reference samples, not stock**.

Checks validate non-empty finite geometry and completed required quantities, not weld strength, electrical continuity, pressure, crashworthiness, dynamics or roadworthiness. Completion does not register a driveable Scania, award career money or mark a C++ vehicle certified. No road release exists yet.

Persistence uses only `aura.scania.irizar.factory.v1`, with schema, vehicle/revision, quantities, state booleans and installed dependency validation. It never reads/writes the Mercedes order or saved-lot keys. Export is local JSON; no upload. Invalid saved state is rejected visibly; unavailable storage leaves a session-only order with an export reminder.

## Remaining work

The pictured coach identity remains unconfirmed. Development 04 selects an i8-class 15 m envelope and the brochure-supported 500 hp DC13 / 12-speed Opticruise specification; exact chassis code, axle geometry and mass remain unconfirmed. Overall body shape, driver ergonomics, seat pitches, underbody coordinates and fascia are original visual approximations. This work is not a purchased OEM CAD model. Further work should refine glass curvature, entry sealing, component mounting/routing and opening luggage mechanisms before integrating a selected drivetrain, dynamics, audio and road interlocks. Reserved Mercedes car/truck and other-brand plots need their own researched vehicles and workflows rather than copied coach kits.


## Development 04 — large i8-class revision (2026-12-06)

This section supersedes earlier unselected size/powertrain/armrest decisions above. We are not claiming every Scania is larger or heavier than every Mercedes coach.

### Sources re-read and selected facts

- **Scania UK September 2022 i6/i6S/i8 brochure** (source 1 above), powertrain and specification pages: i8 three-axle lengths 13.2 / 14.1 / 15.0 m, width 2.55 m, height 4.0 m. DC13 offered on 6×2*4 only. Selected **500 hp (368 kW) at 1800 rpm**, **2550 Nm at 925–1340 rpm**; **12-speed gearbox with Scania Opticruise and retarder**. This is an automated manual, not the separate six-speed ZF Ecolife alternative. Exact gearbox code, ratios and final drive have not been selected. Other published DC13 ratings are 370 / 410 / 450 hp, not interchangeable with this selection. Front/rear tyre sizes include 295/80 and 315/80. The chosen geometry is not an OEM chassis drawing. Axle capacity figures must not be summed and called a gross vehicle weight.
- **Irizar i8 technical specifications, 2022**, read for body/interior rather than powertrain:
  https://irizar.co.uk/wp-content/uploads/2022/10/Irizar-i8-Technical-Specifications-EN.pdf
  Lengths include **14.98 m**, width **2.55 m**, height **3.98 m**. **Central arm rest: optional.** This supports choosing no centre arms, not claiming all real coaches lack them. Describes swivelling controller/joystick, quick menu buttons and colour touch screen, HMI camera/GPS/media/telephone/climate, dashboard fridge and individual LED/air outlets; USB/220V per pair and three-point belts are optional. Modelled MMI, controller, screen, fridge lid and retarder/selector distinguish this cockpit. The brochure's **DAF MX / ZF integral-vehicle** drivetrain pages are deliberately NOT used for the Scania chassis selection.
- **CBW, Scania Iriza i8 press release, November 2016**:
  https://cbwmagazine.com/scania-iriza-i8-press-release/
  Confirms Scania-powered i8 at 13.22 / 14.07 / **14.98 m**, super high deck approximately 3.98 m including climate unit, central entry and configurable 2+2 / 2+1 / 1+1 layouts. Does not prove our custom 47-place seating, LHD/entry combination or split screen.
- **Bus & Coach Buyer, “A worthy winner?” January 2018 road test**:
  https://www.busandcoachbuyer.com/worthy-winner/
  Exterior/body styling reference for V forms and raised central roof crown. The tested vehicle is DAF-integral, so do not import its drivetrain specifications into Scania. Its fitted armrests illustrate that trim varies; the official optional-centre listing is the basis for our no-centre configuration.
- **Michelin X LINE ENERGY Z coach tyre data page**:
  https://www.michelinb2b.com/wps/b2bcontent/PDF/X_LINE_ENERGY_Z_315_datapage.pdf
  `315/80 R22.5`: **1075 mm unloaded outside diameter**, **315 mm width**, **497 mm loaded radius**, **351 mm minimum dual-centre spacing**, published maximum tyre speed 120 km/h. Reference geometry, not proof of an OEM-selected tyre or vehicle operating approval. Model uses radius .5375 m and .315 m casing width, drive dual centres .36 m, proper outward rim orientation and 22.5-inch rim diameter. No tread/casing load deformation or tyre-pressure recommendation. Approved rim width and load-pressure choices require actual wheel/axle loads and fitment approval; the model does not prescribe them. Tyre speed rating is not a vehicle speed limiter or recommendation.

### What changed in geometry and behaviour

The shell now measures about 14.98 m end-to-end; the condenser crown tops out around 3.99 m. The model extends decks, body cage, skins, rack/duct runs and passenger spacing, moves the cockpit/entry/front axle, and revises drive/tag coordinates without uniformly scaling the complete vehicle. The assumed axle centres are front +5.21, drive −3.58, tag −5.13 m. Seat-module size remains .49 m transverse pitch; longitudinal row pitch is about .955 m. These coordinates are project packaging, not verified Scania wheelbase data.

The window line rises at the rear shoulder; the front includes a custom divided screen, curved V fascia and closing side returns rather than the Mercedes body. **No reliable source verified a factory i8 split windscreen.** It is intentionally retained as a custom user-requested two-piece design, labelled unverified rather than presented as standard i8 glazing. This is i8-inspired procedural geometry, not a replica CAD body.

For each double, one hinge/rest is at the aisle edge (+z on the left bank, −z on the right). There are no centre/contact-point rests and no window-edge rests. The requested rear triple has end rests only. Its shared frame and belt anchorage remain a custom study, not a certified OEM seat assembly.

Three Scania-only finishes recolour painted body/fascia/crown and cabin upholstery/inserts/trim together, including manufacturing reference samples: Atlantic Pearl, Burgundy Graphite and Glacier Cobalt. These are original palettes, not named OEM paint codes. The finish preference is independently persisted under `aura.scania.irizar.flavour.v1`. No Mercedes body, save, live driving behaviour or audio is substituted.

The factory still has 22 complete kits and the same 47-place module count. The production-order revision is bumped to `irizar-factory-v2`: old geometry/QC evidence is rejected visibly, not carried into this revised build as if it were rechecked. Storage namespace remains Scania-only. No kerb/GVW is invented; appearance is larger/heavier-looking but physical mass comparison is not established. Road physics, exact chassis/gear ratios, luggage opening mechanisms, entry seals and physical manufacturing validation remain future work.


## Development 05 — rear body, lights, dark leather and mirrors

The user's latest direction is applied **parts first**, using shared component builders for the manufacturing samples and completed design. The factory expands from 22 to **25 kits**, adding `rear_body`, `rear_lighting` and `interior_trim`; mirror and upholstery kits are revised in place. Order revision `irizar-factory-v3` rejects stale 22-kit geometry/QC evidence rather than manufacturing new parts automatically.

Rear cap, engine hatch, vents, V sculpture, bumper/plate details and the separate lamp/loom assembly are original procedural parts, not sourced OEM CAD. Red running/stop, amber indication, white reverse/plate and upper clearance functions are visually separated. The factory reference harness can be exercised after manufacture; the check remains a finite-geometry/quantity check, not homologated photometry, real wiring continuity or electrical testing. Coach rear running/brake/reverse/hazard/off modes are explicit inspection states; rear hazards blink, no road state is inferred.

All palettes now have dark grain-leather-look seats (saddle/graphite, charcoal/plum, navy/cobalt), not white/ivory. Fine-grain bump texture, piping and diamond stitching are original generated assets. Materials are not a claim of a specific leather supplier. Upholstered sidewalls, walnut reveals, valances, pleated curtains, reading/air consoles and ceiling coffers are part of the revised interior; existing Irizar literature already supports personalised trim, individual light/air and optional USB equipment. No new manufacturer specification is asserted for the custom decorative work.

Roof-mounted mirrors now use curved swan-neck arms, mounting feet, larger streamlined shells and two convex glass surfaces per side. The surfaces face rearward and are static reflective-looking materials, not live rendered mirrors or verified fields of view. Mirror projection/vehicle-width approval, mount strength, heated/folding mechanisms and photometric compliance are not established. The user explicitly requested the larger curved style; it is not labelled an OEM part number. Mercedes body, materials, physics, lights and saves are not altered.


## Development 06 — modern comfort seating and first reference-led deck/dashboard

Research performed before implementation on 2026-12-06:

1. **Irizar, 2026 UK i8 technical catalogue**, driver-focused and passenger experience pages:
   https://www.irizar.com/images/Experience/Birmingham%202026/UK_2026_irizar_catalogo_Tecnico_i8_ENG.pdf
   Lists optional new i8 seats, adjustable headrests, extra padding, centre arms and footrests; individual air/LED equipment; wood-effect floor. Describes the updated centre HMI, vehicle-status/diagnostics and commercial-navigation functions, multimedia and day/night dashboard option. These support the design direction, not exact Scania-chassis switch positions or a claim that diagnostic data exists in this simulation. Its integral-vehicle DAF/ZF powertrain pages are not substituted for the selected Scania DC13/Opticruise specification.
2. **Kiel, Avance X Bus English brochure**, published in the September 2025 directory:
   https://kiel-seating.com/wp-content/uploads/2025/09/AvanceX_Bus_ENG.pdf
   Read the Luxury/Comfort descriptions and product overview. Reference features: full-leather luxury upholstery, a movable/height-adjustable headrest, 450 mm cushion width, backrest adjustment, optional cushion-linked recline, table/net/footrest, optional USB/three-point restraint. The aisle arm is foldable; wall and centre arms are optional. The wider **VIP 2+1** version is not copied into our 2+2 layout. Supplier weights and compliance approvals do not transfer to our custom seat geometry or rear triple.
3. **Irizar UK, Euro Bus Expo announcement, 2024-11-12**:
   https://irizar.co.uk/irizar-uk-celebrate-success-at-euro-bus-expo/
   Describes a displayed i8 with full-leather extra-padded seats and an updated cockpit/steering wheel/keys/HMI with a night-mode option. This is evidence of available trim/controls, not identification of our pictured vehicle.
4. **Visual references reviewed**: Kiel's AVANCE X LUXURY product image from https://www.kiel.com.pl/siedzenia-autobusowe/siedzenia-autobusowe-transport-miedzymiastowy/ and Irizar's undated i8 gallery dashboard photo at https://www.irizar.com/images/01-productos/i8/i8-galeria.jpg (linked from the i8 product page). The latter is a body/interior layout reference and is not asserted to show a Scania or a particular model year. Downloaded reference images remain ignored under `.cache/scania-reference-06/`; no manufacturer artwork or photograph is shipped as a project asset.

### Decisions implemented

- Original curved-volume seat pads replace the flat block cushion/back/headrest: waterfall thigh edge, pressure-relief centre cushion, lumbar pad, tapered side support, winged headrest, softer upholstery seams and rear grab/pocket detail. Seat cushion width remains **450 mm**, transverse centres **490 mm**, and the 22 doubles / rear triple arrangement is unchanged. Dark leather grain and aisle-only arms are retained.
- Additional recline is limited to **0–8°** for doubles, headrest travel **0–70 mm**. These are chosen inspection/packaging limits, not OEM adjustment measurements. Back/headrest mechanisms, table/handle and shoulder-belt geometry move together. The rear triple back remains fixed to preserve rear bulkhead clearance. No certified comfort rating, crash performance, restraint approval or foam-force simulation is claimed.
- Existing manufacturing kits `deck`, `cockpit`, `seat_double` and `seat_triple` are revised, rather than creating loose single-seat stock. The factory sample comfort controls and dashboard day/night test require manufacture first and do not alter installed geometry or stock status.
- The dedicated deck builder includes the raised saloon, recessed lower LHD footwell, ribbed anti-slip mat, a protected transition edge, seat mounting channels, wood-effect runners and flush service covers. The four entry stairs remain their own entry kit. The approximately 500 mm saloon/driver level difference and local shapes are project packaging, not measured OEM step dimensions or an accessibility approval.
- The separate cockpit builder lofts a continuous wraparound fascia, with a hooded instrument area, satin reveal, left multiplex pod, physical body controls, centre HMI/quick keys, swivel controller, vents, fridge/shelf, multifunction wheel, retarder/DNR study and a suspended driver-seat base. Left-hand drive is retained; no Mercedes cockpit or live physics is replaced.
- HMI pages Overview / Climate / Media / Status and the dim Night mode are working visual inspection interfaces. The parked cluster stays **0 km/h / N / PARK / IGNITION OFF**. Temperatures are illustrative setpoints; diagnostics are explicitly a demonstration with no live vehicle bus, fault reading or real navigation. Camera/telephone capabilities in the reference are not falsely represented as implemented hardware.
- **25 kits remain**, order revision **`irizar-factory-v4`**, rejecting earlier geometry/QC evidence. The expanded Deck / dash camera is key **7**, with inspection-only comfort/HMI controls on the coach page. All Mercedes saves/runtime behaviour remain isolated.
