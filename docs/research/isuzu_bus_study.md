# Isuzu bus study — modern largest-seater with a tough look (2026-12-09)

User direction: *"the modern largest seater, research with tougher look / the
tough, strength, research first"* — the Isuzu bus for the fleet lineup must be
the modern LARGEST-SEATER Isuzu, styled/studied for toughness and strength.
Research first, then code.

## Candidate comparison (what "largest seater" resolves to)

- **Isuzu Erga** (heavy route bus, J-Bus): 10.5–11.3 m, capacity 60–80 with
  standees but only ~29–40 SEATS (route layout); 6HK1 240–280 PS; flat-faced
  city workhorse. Largest by total crush load, not by seats.
- **Isuzu Gala SHD** (heavy rigid tourist coach, J-Bus): **12 m Super High
  Decker, 55–60 SEATS** (49 standard + 11 retractable per the Japan.GREEN
  charter layout sheet; EVERY sheet: "up to 55 people"). THE largest pure
  seater in the Isuzu line = **the study vehicle**.

## Reference vehicle — Isuzu Gala SHD 12 m

Sources: everycar.jp KL-LV774R2 export sheet (Gala SHD exported to DR Congo
— the African heavy-duty service context), Japan.GREEN charter layout sheet
(49+11 = 60 seats), Wikipedia Gala/S'elega (J-Bus build; the modern 2nd gen
is the Hino S'elega twin), truck/chassis sheets below.

- **Dimensions 12,000 × 2,490 × 3,740 mm** (SHD). Luggage 10.2 m³ (SHD
  sheet). Step entrance, **front door only**. RHD (fleet convention).
- **Engine 8TD1 15.68 L V8 diesel — 480 PS (353 kW) @ 2,000 rpm, 1,863 Nm
  @ 1,200 rpm** (the genuinely Isuzu engine; the modern 2nd-gen twin runs
  the E13C 12.9 L 460 PS — both recorded). 6-speed manual / AMT.
- **Seats: 60 (49 + 11 retractable)** — the largest-seater claim, pinned.
- 4×2 rigid, two axles; coach tyres 295/80R22.5 or 315/80R22.5 by market
  (the Lion's Coach study proves 315/80R22.5 on 12 m coaches) — study keeps
  the shared 315/80R22.5 wheel geometry (.5375 m).
- Wheelbase ≈6.0 m; front overhang ≈2.45 m (deep windscreen), rear ≈3.55 m.
- **Tough-service context**: the Gala SHD runs heavy intercity/charter duty
  and is actively exported to African fleets (DR Congo sheet: "robust design
  … trusted for reliable transportation", V8 480 PS for full loads over long
  journeys) — the strength story is real, not decorative.

## Tough-look study cues (from the strength brief + earlier bus-look research)

- SHD proportions: window band HIGH above a deep solid flank — the strong
  high-decker shoulder line; squared roof edge with aero crown + roof AC pod.
- Heavy face: deep windscreen between THICK A-pillars, big steel bumper block
  with stone-guard valance, low fog lamps + light clusters, bold ISUZU
  wordmark (letterspaced study — no OEM artwork), destination band above.
- Strength details: 2 chunky rub rails per flank, wheel-arch flares, engine
  cover with louvre slats at the rear, heavy mirror arms (truck-style 2-arm),
  mudflaps, roof gutter rails, luggage bay doors with latch bars.
- Standing realism rules still apply: smooth large-radius paint transitions,
  dark tinted glazing band, no bright framed trim, real wheel/tyre study.

## Correction pass (2026-12-09): "not that bus — a coach, modern coach"

User rejected the utilitarian SHD look of the first pass (destination box,
flat face, louvred engine cover, bolt-on flares): *"not that bus,, a coach
modern coch iuzu bus"*. The study is restyled to the **modern Gala coach
language** — the 2nd-gen Gala is the rebadged **Hino S'elega** (2005–2025,
Good Design Award; 3rd gen 2026 keeps the identity with "functional beauty"
aerodynamics):

- **Flowing curves** — smooth rounded surfaces, no framed/sharp utilitarian
  trim (matches the standing smooth-edge bus-look research).
- **Accent pillar extending from the front grille to the side** — the
  signature styling element (elegant-car-export design summary): a dark
  accent sweeping from the grille corner up the A-pillar and continuing as
  a side strip along the flank.
- **Three vertically aligned taillights** — the European-inspired rear
  signature (three stacked lamp elements per corner).
- Modern coach details: wrap-around tinted glazing on darkened pillars,
  sculpted smooth bumper + slim intake, LED lamp eyebrows, flush luggage
  doors with slim handles, smooth wheel-arch trim lines (no bolt-on
  flares), roof-mounted AC condenser (S'elega sheet), aero roof trailing
  edge. The strength brief stays as muscular stance + heavy mirror arms,
  not boxy utility.
- Modern powertrain pin: **E13C 12.9 L inline-six, 460 PS (338 kW)**
  (RU1E 12 m sheet) · 6-speed AMT · WB **6.5 m** (RU1 sheet, corrected
  from the first-pass 6.0). The 8TD1 V8 480 PS remains the recorded
  1st-gen option.

## Study deliverable (this pass)

`tools/isuzu_bus.js` — `build(T,P,options)` (visualOnly, oemVerified:false)
with the frozen spec above + named contract parts; interaction
`setDoor(0…1)` clamp (front plug door) + `setHeadlights(on)`. Page
`tools/isuzu_bus.html` (orbit + spec + door/lights controls) at the new
preview route `/isuzu-bus` (+ `/isuzu-bus.js`, `/isuzu-bus-research`); menu
links ("Isuzu bus works") across the works/studio menus. Contract suite
`tests/isuzu_bus_tests.js`: spec pins (seats 60, 12 m, V8 480 PS), pinned
names/counts, 6 wheels, WB 6.0, envelope bands, door clamp, page wiring.
Review renders: front34, side, face close, wheel close. No drivetrain
physics or interior claimed.

---

## Assembly flow pass (2026-12-09) — parts manufacturing first, then assembly

User direction: "start with parts manufacturing then assemble" — the coach
experience must run in real factory order: manufactured parts kitted on the
floor first, then assembled station by station.

Real bus assembly line order (LinkedIn "Bus Assembly Production Process";
CKD/SKD bus assembly line process sheet):

1. **Chassis assemblies** — engine, clutch, transmission, front/rear axle,
   suspension mounted to the chassis/body (chassis line, parts from below).
2. **Skirt & floor** — skirt, wood floor, cable laying, floor laying.
3. **Interior trim** — roof/side-wall interior trim panels, instrument panel.
4. **Driver window then passenger door** — doors on their own door line.
5. **Glazing** — front/rear windshield glass, then side window glass.
6. **Front/rear bumper then headlamps**.
7. **Seats** — passenger seats, driver seat (some plants fit seats on the
   trim line; sequence varies by plant).
8. **Power-on inspection, commissioning, rain test, delivery.**

Study stage contract (8 stations, mirrors the line): chassis & drivetrain →
axles & suspension → skirt/floor & luggage bays → body shell & caps →
interior trim & dashboard (+ seats, per trim-line practice) → passenger door
→ glazing → bumpers, lamps, trim & wheels. Interior parts (frame rails,
engine, gearbox, driveshaft, axles, floor, dash, seats) are modelled as
manufactured parts visible in the kitted view; they sit inside the body in
the assembled coach.

---

## Accuracy pass (2026-12-09) — verified powertrain and seat figures

Cross-checked against sources (Wikipedia S'elega + Gala infoboxes; everycar.jp
KL-LV774R2 sheet; Hino E13C datasheet FS2848):

- **8TD1** (1st-gen Gala option): 15.68 L V8, **480 PS (353 kW) at 2,000 rpm,
  1,863 Nm at 1,200 rpm** — confirmed (everycar sheet).
- **E13C** (2nd-gen RU1E 12 m): 12.9 L inline-six OHC, **460 PS (338 kW)** —
  confirmed (Wikipedia). E13C family truck tune (E13C VG, Hino NZ datasheet):
  480 PS (353 kW) at 1,800 rpm, **2,157 Nm at 1,100 rpm** — labelled as
  family/tune figure, not the coach tune.
- **Transmission**: Wikipedia infoboxes list **6-speed manual** for both
  S'elega and Gala; AMT appears on modern Hino heavy duty. Spec label now
  reads "6-speed manual (Gala sheets) · AMT on modern".
- **Wheelbase**: RU1/2 = **6.5 m** (long) / RU3/4 = 6.2 m (short) — confirmed.
- **Doors**: 1 (front door only), step entrance — confirmed.
- **Seats**: sheet claim 60 = **49 fixed + 11 retractable** — the study model
  now carries 49 'passenger seat row' + 11 'retractable seat' + driver seat
  (2+2, 15 rows) so the parts count matches the claim.
