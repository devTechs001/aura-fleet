# Thika findings → enhancement pilot

> **Current continuation (batch 16):** 10 provisional source pieces / five sections;
> 833 enhanced patches / 120 unchanged at display conflicts. New patch inspector
> and evidence outlines are live. The original four-piece pass is recorded below
> as batch-15 history; dimensions/roles remain estimates, not an exact survey.

## Scope agreed for this pass

Begin editing from the research, without presenting estimates as an exact current
reconstruction. Preserve approved Sameer, all source geometry, existing building
plans, road inventory, weather and driving physics.

## Implemented — batch 15

- Authored `data/sources/thika_enhancement_pilot.json` to explicitly select **four**
  retained Thika Road trunk pieces for a limited, reversible surface enhancement.
- Two provisional mainline candidates in the Muthaiga–Utalii approach use a historical
  **four-lane-per-piece** visual profile; two Kahawa-side candidates use **three**.
- These are **provisional road-role choices**, not source tags or surveyed current
  lane counts. Opposite source coordinate ordering is not legal travel direction.
- Lane width 3.5 m, shoulder 1 m, paint/dash dimensions and flat height are **display
  estimates**. No measured median, barriers, signs, speed limits or ramps are known.
- No automatic "all other lines are service roads" conversion: their roles remain
  unresolved. The simplified source excludes service-class roads, so new parallel
  service roads cannot honestly be drawn from it.
- Pangani, Muthaiga, Allsops/GSU and Eastern Bypass work is explicitly tracked as
  awaiting geometry/profile evidence; no generic flyover is placed at those names.

Implementation and verification results follow below.

Sources and precedence are in the [as-existing accuracy brief](thika_superhighway_exact_reconstruction.md).


## Implemented surfaces and retained evidence

| Source piece | Profile | Clear display patches | Conflicting patches unchanged |
|---|---|---:|---:|
| `way/231502886` | Four lanes × estimated 3.5 m = 14 m pavement | 46 | 7 |
| `way/512997816` | Four lanes × estimated 3.5 m = 14 m pavement | 47 | 6 |
| `way/97815369` | Three lanes × estimated 3.5 m = 10.5 m pavement | 117 | 30 |
| `way/231491309` | Three lanes × estimated 3.5 m = 10.5 m pavement | 111 | 15 |
| **Total** | Four provisional candidate pieces | **321** | **58** |

The clear independent patch lengths sum to about **6.315 km across four pieces**.
This is **not a continuous route length**, coverage percentage, lane-kilometres,
or a claim that 6.315 km of the complete highway is now exactly reconstructed.

`tools/thika_enhancement.js` retains source-centred positions and adds a reversible
surface overlay. The previous road meshes remain intact below it; turning the
**Thika pilot** layer off restores the earlier narrow study presentation. New
paint is above the new pavement and does not alter original source properties.
All asphalt, shoulder and paint triangles face up, with bounded batches and no
new remote imagery/textures or per-frame geometry allocation.

### Clearance and non-invention

- Separate independent patches are at most **20 m**, on original straight source
  segments. Original coordinate arrays, station arrays, IDs and properties are
  unchanged; no source line is snapped, smoothed, joined or relocated.
- **35 m endpoint** and **2 m bend** display holdbacks leave baseline geometry
  visible. These are conservative **artistic display boundaries, not engineered
  transition tapers**. They do not establish a real merge, junction or lane drop.
- Every widened pavement/shoulder patch is checked against existing source
  buildings, approved Sameer assets, reference envelopes, stadiums, constructed
  roundabout insets and all known road envelopes. Other pilot candidates use
  their wider estimated envelopes in this check. A conflict leaves that patch
  unchanged, never shifts a building or source carriageway to make it fit.
- No guessed median barriers, traffic arrows/direction, speed limits, BRT operation,
  service roads, road access rights, ramps, cuttings or flyover clearances.
- An initial Ruaraka-side candidate pair could not safely fit the wider display
  envelopes over most of its lossy supplied alignment. That trial was rejected;
  the source lines were not moved to force a four-lane road through the gap.
- The other **138 named road pieces remain role-unresolved**. **Zero service-road
  pieces are certified** by this pass. The UI makes this distinction explicit,
  rather than labelling everything alongside the pilot as a service road.

## Preview and integration

Refresh the preview and use **Open Thika lane pilot**. Six new choices cover two
section cameras and all four individual candidate pieces. Direct links:

- `/?focus=thika-pilot-four`
- `/?focus=thika-pilot-three`
- `/?focus=thika-pilot-road:way/231502886` (and the other three source IDs)

Two independent layers control enhanced surfaces/markings and estimate labels.
Original driving/collision data is untouched. Root southern-first and direct
`/south-corridor` Sameer defaults remain intact. The authored bounded plan is
served directly, so no new raw download or generated-data build step is needed.
Missing/incompatible optional pilot data produces a warning and leaves all
available earlier studies usable. No silent guessed-source fallback is used.

The multi-level junction list now identifies the distinct Pangani, Muthaiga,
Allsops/GSU and Eastern Bypass work items with their missing evidence. These are
**pending engineering tasks**, not newly constructed flyovers.

## Verification completed

- **281 Python tests PASS** (existing compilers and audit contracts unchanged).
- **39 JavaScript test files PASS**, including a new synthetic and full prepared
  pilot renderer suite: safe bounded dimensions/IDs/SHA binding, upward normals,
  source-centred patches, endpoint holdbacks, existing-building/road withholding,
  unchanged source JSON/old asset audits/inventory, isolated layers and disposal.
- C++ preview target rebuilt; **2/2 native CTest PASS** (52.52 s).
- **Chromium batch 15 PASS**: all six cameras, four source pieces, 321/58 patches,
  estimated-role wording, pending junctions, layer toggles, reset, stable geometry
  counts, night/mobile, optional-data fallback and new research route. Surface
  layer comparisons change **159,674 pixels** in the four-lane close view and
  **125,635** in the three-lane close view, proving actual visible enhancement.
- **Chromium batches 14 and 13 rerun PASS** with the pilot enabled: southern →
  roundabout → highway sequencing, earlier road selectors, river surface pixels,
  Kasarani and optional old-extension fallbacks remain working.
- Screenshot review completed for both lane profiles and mobile. No console/page
  errors or external browser requests. Approved Sameer remains 22 m body top,
  zero shift and 2.8662392701820782 m minimum clearance; `/world` JSON unchanged.
- `git diff --check` PASS. Generated screenshots/audits remain ignored.

## Still required before an exact/current reconstruction

Confirm the provisional road roles, current lane allocation and exact lane-change
stations using current detailed geometry and dated references in both directions.
Acquire measured widths/profiles, service/local road geometry and legal access,
then reconstruct terrain cuts, retaining walls, mainline/ramps, median furniture,
footbridges and signs section by section. Current BRT/footbridge work status is
still separate from historical design evidence. This pilot starts the visual
correction; it does **not** satisfy the exactness gates in the research brief.


## Batch 16 — continuation completed

Extending the provisional three-lane profile to explicit paired source pieces on
the KU-side, Ruiru southern and Juja southern approaches. The six added pieces
remain source-centred, estimate-labelled and clearance-gated. Current service
roads, ramps and vertical geometry are still not inferred. Patch-by-patch
inspection, conservative withholding evidence and reusable highlights are live
alongside the new section views. Results are recorded below.


### Added candidate pieces and clearance results

| Approach context | Retained source piece | Enhanced patches | Unchanged at conflicts |
|---|---|---:|---:|
| KU-side | `way/97816393` | 72 | 0 |
| KU-side | `way/184369608` | 72 | 0 |
| Ruiru southern | `way/169041727` | 138 | 32 |
| Ruiru southern | `way/231493242` | 141 | 30 |
| Juja southern | `way/233060431` | 44 | 0 |
| Juja southern | `way/363390669` | 45 | 0 |
| **This continuation** | **Six additional existing pieces** | **512** | **62** |
| **Cumulative** | **Ten existing pieces** | **833** | **120** |

The earlier four pieces retain their previous 321/58 results. All new profiles are
three lanes per candidate piece using the existing **estimated** 3.5 m lane width
and 1 m shoulders. Historical six-lane KU→Juja section descriptions support the
pilot scenario, not the precise contemporary role, dimensions or lane use of each
selected line. Geographic labels describe approach context, not surveyed junction
boundaries. No new road alignment, source-node join, legal turn or road direction.

Enhanced independent patch lengths total approximately **16.414 km across ten
pieces**, not a continuous highway distance or a completeness claim. Of the 142
named road pieces in the audited subset, **132 remain role-unresolved** and **zero
service-road pieces are certified**. These are classifications of the available
study subset, not the full highway asset inventory.

### New inspection tools

- **Previous / Next Thika section** steps through five bounded inspection areas.
  Fifteen section/road views cover five section cameras and ten individual pieces.
- **Patch clearance inspector** selects a candidate road, filters enhanced,
  unchanged/conflicting or all patches, then selects an individual patch. Empty
  filters are honest: no conflict is invented for a fully clear candidate piece.
- **Previous / Next patch**, reset and direct `?focus=` links preserve inspection
  selection. The evidence panel identifies the conflicting source road/building
  ID where present and states why the baseline display remains unchanged.
- Source-piece start/end stations and source segment index are shown. These are
  distances along **one independent source piece, NOT highway chainage**.
- A reusable **cyan selected-patch outline** is on by default. Optional **orange
  withheld-envelope evidence** is off by default. Both are explicitly nonphysical
  inspection aids—not kerbs, paint, construction barriers, obstructions or works.
- All 953 inspected patches have stable target IDs, e.g.
  `/?focus=thika-pilot-patch:way/231502886:46`. No geometry is recreated on each
  selection; one existing position buffer and draw range are updated for the cyan
  outline, and withheld boundaries use one batched line geometry.
- Surface/paint, labels, withheld evidence and selected outline have four distinct
  layer toggles. Leaving patch focus clears the selected outline, including when
  inspecting an existing source building or returning to Sameer.

Direct new area views: `/?focus=thika-pilot-ku`, `/?focus=thika-pilot-ruiru`,
`/?focus=thika-pilot-juja`. Southern-first root and direct Sameer defaults remain.

### Batch-16 verification

- **281 Python tests PASS**; **39 JavaScript test files PASS**. The expanded pilot
  suite checks all ten pieces, 833/120 counts, source-centred geometry, unchanged
  earlier asset audits, road/building conflict withholding and disposal. It also
  selects all **953 patches**, verifies highlight positions against the original
  patch envelopes, checks reused buffer identity, direct target metadata, clearing
  and exactly 120 withheld envelope outlines.
- **2/2 native CTest PASS** (112.93 s). No new native route or backend build step
  was required: the existing preview routes read the updated plan/JS/HTML files.
- **Chromium batch 16 PASS**: fifteen section/road views, section navigation,
  enhanced/withheld/empty filters, patch navigation/reset/direct links, visibly
  rendered evidence, independent layer control, mobile, optional-data fallback,
  approved Sameer and unchanged `/world` JSON. No console/page errors.
- Geometry-count stability is checked **after warming first-time GPU uploads**
  for all inspected views, then repeating the same inspection route twice. The
  first draft compared before that warmup and observed 100→118 uploaded geometries
  as previously unseen existing scenery entered the frustum. The corrected check
  verifies steady-state reuse; CPU buffer identity is tested independently.
- **Chromium batches 14 and 15 rerun PASS**: earlier ordered-road controls,
  four-/three-lane visible-surface comparisons, mobile/night, Sameer and optional
  fallbacks remain working. The final evidence-colour correction was followed by
  another successful batch-16 run and pilot renderer suite.
- Reviewed screenshots: Ruiru and Juja approaches, selected unchanged patch,
  withheld-envelope evidence and mobile. Evidence colours use explicit sRGB
  conversion with tone mapping disabled so cyan/orange remain distinguishable.
- `git diff --check` PASS. Raw geometry, generated audit JSON and screenshots stay
  ignored. No source geometry, approved building, weather or driving data changed.

Service roads, flyovers/cuttings, legal traffic topology, current BRT status and
measured dimensions remain subject to the exactness gates. This continuation
adds bounded visual coverage and inspectability, not a certified continuous route.
