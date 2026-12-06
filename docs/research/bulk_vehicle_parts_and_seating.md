# Bulk vehicle parts & maximum seating — batch 01

Research / implementation date: **2026-12-06**.

> **Batch-02 update:** a [saved local lot workflow](../BULK_MANUFACTURING_LOTS.md)
> now adds frozen plans, supplier-labelled receipts, fabrication and QC records,
> reject/rework states and guarded closure. It is browser-local user-recorded
> simulation, not server stock or measured QC. The batch-01 research and visual
> study limits below remain unchanged.

## Delivered scope — batch 01

Open **`/workshop?panel=bulk`**, or **Workshop → Bulk parts**. The workshop
landing page `/` now opens the **Production vehicle-parts list** when started
with `AURA_START_VIEW=workshop`; use `?panel=bulk` for this optional planner. The ordinary `/workshop` entry retains its closed
panels and overview.

This increment continues the existing manufacturing studies with:

- A detached six-unit **generic disc-brake sample**: annular friction faces,
  an illustrative ventilated gap and vanes, bell, ten-position bolt circle,
  pads and caliper. **Separate brake components** is reversible.
- Four existing shaped seat samples, four wheel samples, and one existing
  cooling-pack sample, on four separate display platforms. Buttons focus each
  sample. These are **not the number of parts in the selected lot**.
- A pure browser-side **partial bill-of-materials planner**, with 1–100
  coaches per batch, three vehicle/source profiles, configuration selection,
  passenger-seat totals, per-line quantity basis, and downloadable JSON.
- Source links and limits embedded in the planner, also available at
  `/bulk-parts-research`.

**This is planning and visual construction, not completed bulk manufacturing.**
It does not change the 22-step C++ report, commissioning state, certificates,
vehicle physics, driving geometry, ownership, stock or saved production.
The selected seating option changes quantities, not a cabin mesh or an
approved seating plan. Leaving the page loses planner selections; the planner
JSON export is its record. Batch 02 separately persists a frozen local lot;
there are still no real supplier orders, material purchase prices, lead-time
estimates or persistent server lot scheduling.

## 1. Source ledger and exact seating distinctions

Sources were searched and their content retrieved on 2026-12-06. Public web
references may change; no source photo, PDF or proprietary drawing is imported
as a model or texture. This is an original procedural study, not OEM CAD.

### S1 — Mercedes-Benz Tourismo technical facts

[Manufacturer technical facts PDF](https://www.mercedes-benz-bus.com/int/en/models/tourismo-rhd/facts-tourismo-rhd.pdf)

Use the **M/3 column**, not M/2 or L. It lists:

- M/3 length **13.115 m**, width **2.550 m**, height **3.680 m**.
- Standard seating **1/55**; maximum **passenger capacity 59**. The planner
  counts 55 passenger seats plus a separate driver as its standard profile.
  The 59 option is labelled a **published capacity study**, not a verified
  59-seat drawing. Do not add a courier place without layout evidence.
- **295/80 R22.5** tyres, three axle stations, pneumatic disc brakes on all
  axles, independent front suspension, driven axle, and an actively steered
  independent trailing axle. The generic brake study is not a reconstruction
  of the fitted brake or an active simulation of these systems.
- Two doors; driver seat and optional wheelchair space are separate entries.
- Family comparison only: the **13.935 m L** column lists 59 standard seats
  and a maximum passenger capacity of **65**. That is **not** the M/3 maximum.

The current facts list ZF transmissions, whereas the existing project sample
uses the historical GO 250-8 choice. Nothing here verifies that older engine /
transmission combination against a specific vehicle's build sheet. See the
[existing M/3 dossier](tourismo_m3_layout_and_build.md).

### S2 — Scania Touring HD 13.7 m, UK April 2024

[Manufacturer specification sheet](https://www.scania.com/content/dam/www/market/uk/pdf-files/Scania_Touring_13.7_Spec_Sheet_April_24.pdf)

This is a **specific UK configuration**, not a universal maximum for every
Touring, model year or market. The sheet states:

- **13.7 × 2.55 × 3.80 m**, **6x2*4 rear steer** chassis.
- **59 + courier seat or 55 + wheelchair**.
- 59 Kiel reclining passenger seats, three-point belts, separate driver and
  guide seating sections, cassette wheelchair lift and destination signs.
- **315/80 R22.5**, 9.00 × 22.5 rims and a spare wheel/tyre.
- Scania AM700D independent front suspension; disc brakes and EBS / ABS;
  38 kW roof A/C, two 230 Ah batteries and two 180 A alternators.
- DC13 163 at 302 kW and 2,150 Nm; GRS895R 12-speed transmission.

The planner offers 59 passengers + courier, or 55 passengers + one wheelchair
space. It retains one courier seat in the accessible quantity plan as an
**explicit assumption**; the capacity line alone does not establish that
seat's presence in that alternative. Wheelchair spaces are not counted as
manufactured passenger seats. Driver is always separate.

The four wheel samples scale to the arithmetic nominal diameter for this
source's 315 tyre; the existing generic rim width, mesh detail and seat are not
Scania-specific replicas. The driving model and existing production reference
are unchanged. Do not assume every older Scania visual or simulation parameter
matches this UK 2024 sheet (other project references use different tyres and
powertrain ratings).

### S3 — MAN current MEA technical page

[Manufacturer technical data](https://www.man.eu/mea/en/bus/coaches/the-man-lion_s-coach/technology-and-specifications/man-lion_s-coach-technical-data.html)

The retrieved current regional page explicitly distinguishes:

| Variant | Listed nominal length | Maximum passenger seats |
|---|---:|---:|
| Lion's Coach | 12.1 m | 53 |
| Lion's Coach C, **two axles** | 13.1 m | 59 |
| Lion's Coach C, **three axles** | 13.4 m | **57** |
| Lion's Coach L | 13.9 m | 61 |

The planner uses the **three-axle C / 57** profile, matching the existing
manufacturing reference's seat count. Earlier launch coverage gives different
without-toilet maxima (including 59 for the tri-axle C and 63 for L); do not
merge those historical configurations into this current regional profile.
The source used here does **not verify tyre size**: the planner says
**Unverified**, and shows a generic 0.522 m radius wheel sample without claiming
it is the fitted MAN tyre.

**Existing asset mismatch remains:** the project's earlier brand-showcase
MAN geometry was extended to represent the 13.901 m **L**, while the production
reference identifies a three-axle **C**. This planner does not relabel that
showcase or establish matching geometry. It uses detached generic samples and
shows its own profile name. A future variant reconciliation needs separate
vehicle IDs, dimensions, powertrains, seating layouts and reference gates.

## 2. Partial BOM: facts versus allowances

All profiles here are three-axle coach planning studies. Counts below exclude
scrap, rejects, service stock and optional hardware unless stated. A kit is one
conceptual assembly, **not a complete count of its constituent parts**.

| Assembly | Per coach | Basis / unresolved work |
|---|---:|---|
| Passenger seat assemblies | 55 / 59 / 55 / 57 | Selected published seat count or capacity study; no pitch or fit verification |
| Driver seat | 1 | Separate planning allowance; never included in passenger count |
| Courier seat | 1 for Scania only | S2 59-seat version; accessible retention is assumed |
| Three-station axle set | 1 | Front + drive + tag; these are **not interchangeable** brand parts |
| Wheel-end brake assembly | 6 | Two wheel ends × three axles; not eight brakes for eight tyres |
| Road tyres, excludes spare | 8 | Assumed two front + four dual-drive + two tag; confirm actual build |
| Spare wheel and tyre | 1 | Explicit in S2; allowance for other profiles |
| Engine assembly | 1 | Match actual vehicle rating, emissions and build year before procurement |
| Transmission assembly | 1 | Variant-specific; count does not imply compatibility |
| Cooling-pack kit | 1 | Concept allowance; not a count of individual heat exchangers |
| Passenger door assembly | 2 | Two-door planning arrangement; detailed hardware unresolved |
| Electrical / pneumatic kit | 1 | Concept complete-vehicle kit; wire lengths and fitting counts unknown |

Formula: **batch quantity = per-coach quantity × integer coach count**.
For 10 standard M/3 coaches: **550 passenger seats**, 10 driver seats,
60 wheel-end brake assemblies, 80 road tyres, 10 spares and 10 axle sets.
Switching to the 59-capacity study gives **590 passenger seat assemblies** as
a planning estimate only. It does not modify the existing 55-seat vehicle.

No aggregate “total parts” number is shown: adding whole kits to individual
assemblies would suggest a misleading complete manufacturing inventory.
Air-spring counts, glass/panel cuts, bolts, bushings, wiring lengths, fluids,
material grades, tolerances, torque settings and part numbers remain unknown.

## 3. Geometry and engineering limits

The newly authored brake has two annular extruded friction faces with actual
central openings, 24 illustrative bridging vanes, a cylindrical bell, a
10-position bolt-circle detail, two pads and a simplified caliper. Its 0.22 m
outer radius, other dimensions, materials, fasteners and ventilation pattern
are **artistic assumptions**, not measurements or a brake sizing calculation.
The exploded pose is a display separation, not a repair/disassembly procedure.

Nominal arithmetic unloaded tyre radius:

`r = (rim inches × 0.0254 + 2 × section width metres × aspect ratio) / 2`

- 295/80 R22.5 → **0.52175 m**.
- 315/80 R22.5 → **0.53775 m**.

This is not a loaded rolling radius, pressure specification, clearance check or
proof of wheel/rim compatibility. Four wheel samples are displayed regardless
of the eight-tyre planning allowance. The small scene is fixed in size even for
a 100-coach batch. Seats and cooling geometry reuse the earlier generic
builders, with their existing fidelity limitations.

**Capacity gates still needed:** seating drawing, service/crew definitions,
seat pitch and aisle widths, emergency exits, wheelchair and lift access,
belts and anchorages, actual kerb mass and axle distributions, baggage load,
GVW, Kenyan market approval / inspection and applicable operating licence.
Manufacturer catalogue capacity alone proves none of these. No new claim of
homologation, brake performance or road-legal seating is made.

## 4. Files and verification

- `tools/bulk_parts.js`: sourced profile ledger, pure validated plan builder,
  detached brake geometry and fixed-size sample display. Browser global plus
  Node export; no persistent storage or production mutation.
- `tools/engineer_yard.js`: places samples on the manufacturing apron.
- `tools/engineer_yard.html`: accessible labelled controls, live totals, quantity
  basis details, model changes, sample cameras, JSON download and sources.
- `tools/web_preview.cpp`: explicit JavaScript and research-document routes.
- `tests/bulk_parts_tests.js`: all profiles/layouts, batch boundaries, invalid
  values/IDs, quantities, JSON serialization, finite bounded geometry, rotor
  opening and reversible separated view.
- `tests/bulk_parts_browser_smoke.cjs`: live model/layout/input interactions,
  invalid quantity blocking, JSON download content, inspection and separation,
  mutually exclusive panels, mobile width and unchanged production sessions.

Verified in this environment:

```sh
node tests/bulk_parts_tests.js
node tests/vehicle_parts_tests.js
node tests/engineer_yard_tests.js
npm run typecheck
./build/aura_tests  # 275 tests, 0 failures
# Live preview running; requires local Playwright + Chromium dependencies:
node tests/bulk_parts_browser_smoke.cjs
```

The C++ preview server builds successfully; all **275 C++ tests pass**. Existing
UI seam and committed-bundle wiring tests also pass. The live-browser test passed with
software-rendered Chromium; the actual workshop brake sample was visually
reviewed. Browser tools were installed only in ignored `.cache/`; no runtime
dependency or generated browser binary was added to Git.

### Workshop-only preview, without downloading city inputs

```sh
# If CMake is installed normally:
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --target aura_web_preview -j 4
AURA_WORLD=legacy AURA_START_VIEW=workshop ./build/aura_web_preview
# Open port 8080, or /workshop?panel=bulk
```

The active preview uses this **explicit legacy test-world setting** behind the
workshop; Nairobi source maps have **not** been restored or substituted. The
workshop is a fictional manufacturing yard regardless of the drive world.
Use the existing `tools/run_preview.sh` workflow for the full sourced-city
preview when map inputs are available.

## 5. Manufacturing follow-up

1. Reconcile model-year / regional variant IDs and the MAN C versus L asset.
2. Obtain approved seat layouts, rights-cleared dimensional references and
   genuine component part numbers / compatibility data.
3. Batch 02 implements a local simulation of receipts, inspection/reject state
   and saved lot progress. Real inventory and measured production execution
   remain future work; see the linked workflow document.
4. Add vehicle-specific seat mounts, glazing, electrical/pneumatic routing,
   cooling connections and validated clearances as separately evidenced work.
5. Validate load and capacity gates for the chosen market without presenting
   prototype checks as real vehicle certification.
