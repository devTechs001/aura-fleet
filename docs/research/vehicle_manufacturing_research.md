# Vehicle manufacturing research — the garage production line

_Status: 2026-12-04 · Researched before any manufacturing code was written,
per the engineering plan ("do comprehensive research of the vehicle first …
finish constructing the garage first, then start manufacturing one piece at
a time")._

This file pins the **real-world engineering facts** behind the AuraFleet
manufacturing system (`src/aura/rt/manufacturing.*`,
`data/manufacturing/reference_specs.json`, the `/workshop` production wing).
Published reference figures are linked below; several gate thresholds and simulated measurements are engineering assumptions or proxies, not sourced measurements. Facts
without a verified source are **not encoded** — their gates fall back to
internal-consistency checks and are marked `0`/"unpublished" in the data.

For the current Mercedes-only work, see the focused [M/3 layout and build
research](tourismo_m3_layout_and_build.md), including the sourced axle datum
schematic, drawing availability, known project discrepancies and a staged
part-by-part plan. The procedural vehicle and factory workflow are not OEM
builds or evidence of real-world certification.

## 1. Production vehicle 001 — Mercedes-Benz Tourismo M/3 (16 RHD)

The fleet's Mercedes coach (`data/vehicles/mercedes_tourismo.json`) is the
**Tourismo M/3 (16 RHD)**, the 13.115 m tri-axle high-deck variant. Verified
figures (Mercedes-Benz Buses facts sheet and technical brochure):

| Item | Value | Source |
|---|---|---|
| Length / width / height (incl. A/C) | 13,115 / 2,550 / ~3,680 mm | S1, S3 |
| Wheelbase front axle → drive axle | 6,090 mm | S1, S3 |
| Wheelbase drive axle → trailing axle | 1,350 mm | S1, S3 |
| Overhang front / rear (M/3) | 2,890 / 2,785 mm | S3 |
| Turning circle (M/3) | 21,428 mm | S1 |
| Tyres | 295/80 R 22.5 | S1, S3 |
| Seats (standard, driver + 55) | 1/55 (max 59 passengers) | S1, S3 |
| Engine | Mercedes-Benz OM 470, 10.7 L (10,677 cm³) in-line 6, Euro VI | S1, S3 |
| Power ratings | 265 / 290 / 315 / 335 kW at 1,600 rpm | S1, S3 |
| Torque ratings | 1,700–2,200 Nm at 1,100 rpm | S1, S3 |
| Transmission | Mercedes-Benz GO 250-8 PowerShift, 8-speed automated | S2, S3 |
| Steering | ZF 8098 Servocom; front axle ZF independent wheel suspension | S3 |
| Trailing axle | ZF independent wheel suspension (actively steered RAS) | S3 |
| Brakes | Electro-pneumatic EBS, pneumatic disc brakes on all axles, ABS/ASR/BAS | S2, S3 |
| Retarder | Secondary water retarder (SWR) | S2 |
| GVW max permissible (3-axle M/3) | 24,750 kg | S2 |
| Axle loads max permissible | front 7,500 kg · drive 12,600 kg · trailing 5,750 kg | S2 |
| Fuel / AdBlue tanks | 480 L (260 left + 220 right) / 40 L | S2 |
| Doors | 2 outward-swinging; door 1 internal width 770 mm | S2, S3 |
| Kerb weight (16 RHD, dealer-listed) | 13,698 kg | S4 (dealer listing — weaker source, flagged) |

**Version and calibration note (checked 2026-12-04):** The current
[Mercedes-Benz UK facts page](https://www.mercedes-benz-bus.com/gb/en/models/tourismo-rhd/facts-tourismo-rhd.html)
confirms the dimensions, tyre size, OM 470 ratings and actively steered tag
axle above, but lists ZF TraXon 2 Coach / EcoLife transmissions rather than
GO 250-8. The simulated GO 250-8 configuration is a historical variant, not a
claim about the current specification. A contemporary Mercedes press account
of the [Tourismo M (2017)](https://media.daimler.com/marsMediaSite/en/instance/ko/Vehicle-profile-Mercedes-Benz-Tourismo-M.xhtml?oid=19885023)
lists the 315 kW/2,100 Nm OM 470 with GO 250-8. The simulated 335 kW/2,200 Nm
and GO 250-8 combination needs a source confirming that exact combination;
do not treat it as an authenticated individual vehicle configuration.

The simulator's 29.6° steering parameter is an **effective bicycle-model
tuning value**, derived by matching the published turning-circle diameter.
The current manufacturer sheet separately lists a maximum front wheel angle of
54° and an actively steered tag. The bicycle model cannot reproduce the
vehicle's swept envelope or multi-axle steering geometry, and its effective
angle is not the actual road-wheel lock. Tyre radius is calculated from the
nominal tyre marking, not a measured loaded rolling radius.

### Derived engineering checks (encoded as gates)

- **Steering geometry:** minimum turning radius from the planar model,
  `r = W / tan(δmax)`, is tuned to the published 21.428 m circle; this is not a validation of real steering geometry.
- **Tyre size:** 295/80 R 22.5 ⇒ outer diameter 0.5715 + 2·(0.295·0.80) =
  1.0435 m (rim 22.5 in = 0.5715 m; sidewall 0.236 m).
- **Engine identity:** peak torque 2,200 Nm at 1,100 rpm; peak power
  335 kW at 1,600 rpm. The production dyno gate re-derives both from the
  data-driven torque curve (`P = T·ω`) and rejects the engine on deviation.
- **Firing frequency (audio bridge):** 4-stroke I6 fires 3 times per rev →
  55 Hz at 1,100 rpm, 105 Hz at 2,100 rpm — mapped to the DSP engine layer.

## 2. Production vehicles 002 / 003 — Scania Touring HD & MAN Lion's Coach

**Scania Touring HD 13.7 m (6x2\*4, steered tag)** — Scania UK brochure:

- Scania DC13 163 Euro 6 (SCR): 302 kW (410 hp) at 1,900 rpm, 2,150 Nm at
  900–1,340 rpm (S5) — the fleet JSON torque curve is corrected to this.
- Scania GRS895R 12-speed Opticruise; 6x2\*4 rear-steer chassis; Scania
  AM700D independent front suspension; Michelin 315/80 R 22.5; 13.7 ×
  2.55 × 3.80 m; 59 seats + courier (or 55 + wheelchair); 500 L fuel +
  80 L AdBlue; doors 1-1-0 (S5).

**MAN Lion's Coach L (3-axle)** — MAN technical data sheet:

- MAN D2676 LOH 12,419 cm³ in-line 6 common rail (Euro VI, HVO-capable):
  rated 353 kW (480 hp) or 382 kW (520 hp); max torque 2,450 or 2,650 Nm (S6).
- MAN TipMatic 12-speed automated (EcoLife 6-speed optional); 13,901 ×
  2,550 × 3,870 mm; wheelbase front/rear 6,600 / 1,470 mm; turning circle
  22,256 mm; permissible total weight 25,530 kg; up to 61 seats (S6).

## 3. Kenya weighbridge law (axle-load gate)

Kenya enforces the **East African Community Vehicle Load Control Act, 2016**
(Kilosahihi summary of the Act; KeNHA enforcement reporting):

- Single steering axle (2 conventional tyres): **8,000 kg**
- Single axle, 4 conventional tyres: **10,000 kg**
- Tandem group, 8 conventional tyres: **18,000 kg**
- Tridem group, 12 conventional tyres: **24,000 kg**
- GVW cap **56,000 kg** (≤ 7 axles, bridge formula applies); **no tolerance
  on GVW**
- **5% tolerance** on the axle figures (steer axle allowable 8,400 kg etc.)
- Every vehicle ≥ 3,500 kg must stop at designated weighbridges (s. 8(1));
  overloads are charged under s. 17 and prosecutable under the Traffic Act
  s. 58 (S7, S8).

No single axle inside a tandem/tridem group may exceed the single-axle limit
(Second Schedule note 3) — the weighbridge gate applies this note to the
drive axle of 6x2 coaches. A fully-laden Tourismo at GVW 24.75 t would push
its drive axle past the Kenyan 10 t single-axle figure, so the gate also
computes the **Kenya-legal passenger trim**; the coach's standard 55-seat
saloon (~18.3 t all-up) passes all EAC figures.

## 4. Factory process research (the garage facilities)

Real coach plants that ground the garage's stations:

- **Daimler Buses / EvoBus network** (S9, S10): bus bodies-in-white are
  manufactured in the Mannheim Bodyshell Center and receive **cataphoretic
  dip priming** there; shells travel by rail to **Neu-Ulm** for final
  assembly and painting. Neu-Ulm is the coaches' center of competence;
  complete bodyshell construction for all plants moves to Holýšov (Czech
  Republic) from 2028. Touring-coach chassis are produced in Sámano, Spain.
- **Yutong, Zhengzhou** (S11): pre-delivery chain = 4 cataphoretic dip
  facilities (16-stage automated process: degrease → rinse dips → activation
  → phosphatisation → rinses → electro-coat → UF dips → final DI dip),
  19-stage paint process with 20 seven-axis painting robots, then **six
  inspections, whole-vehicle inspection, shower test, wheel alignment and a
  road test**; test track with banked section, skid pan, steep inclines and
  brake test areas; component lab runs shower chambers, −70/+130 °C thermal
  cycling, multi-axis vibration benches and a 100,000 km rolling-road
  worst-case rig. The finishing line moves every 20 minutes on a takt signal.
- **Karosa Axer build doc** (S12): skeleton welded from chassis, side
  sections, roof and front section; whole skeleton degreased/zinc-phosphated
  then cataphoretically dipped; three-coat paint (cataphoresis → filler →
  acrylic topcoat); **every bus undergoes a leakage/tightness test using a
  water jet in a special cabin**; glazing adhesive-bonded; ECE R66
  rollover-protection framing.
- **HLE / Collins body shops** (S13, S14): station-by-station assembly with
  signed check sheets gating every move; laser-cut steel, powder-coat on
  structural parts, certified welders stitch-welding a tube cage; harness
  shop builds wiring looms to length on full-size boards; **minimum 15
  minutes under full spray in the rain booth with a person inside hunting
  leaks, every single bus**, followed by a road test with hard braking and
  acceleration; body shell lifted onto the chassis at final assembly.

### Garage station mapping (Phase 1–6 of the engineering plan)

| Plan phase | Garage facility | Verification gate |
|---|---|---|
| Facility & hub | Nairobi Industrial Area plant (`/workshop` production wing) | — |
| Engine (dyno) | Dyno cell | torque/power curve vs OM 470 rating |
| Headlights | Dark room | beam aim band + lamp inventory |
| Tyres | Friction-circle rig | Pacejka peak μ at nominal load, capacity |
| Body/chassis | Mixed-model chassis line + U-shaped welding shop | geometry vs spec, FEA proxy, parts inventory |
| Seats | Trim shop | seat count, laden CG → rollover threshold ≥ 0.45 g |
| Dashboard | Cockpit cell | instrument cluster completeness |
| Paint | Dust-free paint booth | primer/seal state, livery wrap, thickness band |
| Marriage | Assembly hall gantry | ordered gates (axles → engine → body → wiring → interior → fluids) |
| Level 3 | Weighbridge · rain chamber · rattle track · vision scan · road loop | EAC axle law; leak-free seals; panel alignment ≤ 2 mm; VehicleSim braking/handling run |

## Sources

- **S1 — Mercedes-Benz Buses, Tourismo facts:** https://www.mercedes-benz-bus.com/en_GB/models/tourismo-rhd/facts.html
- **S2 — Mercedes-Benz Buses, Tourismo technical data PDF (facts-tourismo-rhd-gb-en):** https://www.mercedes-benz-bus.com/content/dam/mb/models/tourismo-rhd/facts-tourismo-rhd/facts-tourismo-rhd-gb-en.pdf
- **S3 — "The new Tourismo" technical information brochure (07/2018):** https://www.buildersbuses.net/public/MB-NTO-2-EN-07_18.pdf
- **S4 — Autoline dealer listing, Tourismo 16 RHD (kerb weight):** https://autoline.info/-/sale/coach-buses/Mercedes-Benz/Tourismo-16-RHD-13-Meter--25072215405754087900
- **S5 — Scania UK, Touring HD 13.3/13.7 m specifications PDF:** https://www.scania.com/content/dam/www/market/uk/pdf-files/new-b-c-brochures/ScaniaTouring13.3m13.7mspecifications.pdf
- **S6 — MAN Truck+Bus, Lion's Coach L data sheet:** https://media.man.eu/is/content/MAN/man-bus-datenblatt-lions-coach-l-enpdf
- **S7 — KiloSahihi, "Axle Load Limits in Kenya and East Africa" (EAC Vehicle Load Control Act, 2016 tables):** https://www.kilosahihi.com/guides/axle-load-limits-kenya
- **S8 — Pulse Kenya, "KeNHA reports 99% axle-load compliance" (EAC limits, Traffic Act penalties):** https://www.pulse.co.ke/story/kenha-reports-99percent-axle-load-compliance-how-kenya-regulates-heavy-trucks-2026111215502714762
- **S9 — Sustainable Bus, "Bodyshells in Czech Republic, e-buses in Mannheim, coaches in Neu-Ulm" (Daimler Buses production network):** https://www.sustainable-bus.com/news/daimler-buses-works-council-mannheim-neu-ulm/
- **S10 — Mercedes-Benz Blog, "Bus History Part X" (Mannheim bodyshell center, cataphoretic dip priming, Neu-Ulm final assembly/paint, Sámano chassis):** http://benz-adji.blogspot.com/2008/10/mercedes-benz-blog-trivia-mercedes-benz_30.html
- **S11 — Bus & Coach Buyer, "Yutong – straight down the line" (dip priming stages, 19-stage paint, shower test, wheel alignment, road/test track):** https://www.busandcoachbuyer.com/yutong-straight-line/
- **S12 — Karosa Axer technical document (welded skeleton, cataphoresis, water-jet leak cabin):** https://wikibus.blob.core.windows.net/sources1556/Karosa%20Axer.pdf
- **S13 — High Level Bus (HLE), "How We Build It" (station check sheets, harness shop, rain booth ≥ 15 min, road test):** https://highlevelbus.com/why-hle/how-we-build-it/
- **S14 — HutchPost, "A Day In The Life: Collins Bus" (cage welding → skin → paint booth → body lifted onto chassis):** https://hutchpost.com/posts/393eee19-c48b-4daf-98db-dd4e36f48c87

## Honesty notes

- Dealer-listed kerb weight (S4) is weaker than manufacturer data and is
  flagged as such; where kerb mass is unpublished (Scania, MAN) the
  weighbridge gate runs on the sim working mass instead.
- Scania Touring wheelbase/turning circle and MAN axle-limit figures were
  **not found in a verified source** and stay `0` — the chassis and
  weighbridge gates skip their spec comparison instead of guessing.
- The garage remains a fictional yard: no mapped Nairobi parcel, no road
  link, and no live career-vehicle mutation (production orders certify the
  *definition* for fleet purchase, exactly like the training order never
  touched the live vehicle).
