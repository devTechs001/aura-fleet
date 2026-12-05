# South → roundabouts → Thika Highway — batch 14

The requested order is explicit in the preview: **southern corridor first,
roundabouts second, Thika Highway third**. The live root now opens the southern
pass; Previous/Next phase buttons move through that order. Earlier Thika river,
stadium, park, JKIA and Sameer views remain available.

## Source-backed additions

No new remote data was required. The existing pinned OSM-derived major-road and
settlement mirror is reused: `gflexx/Angani-Labs-Geo-Data`, commit
`81414c26b31af76fad4c96c917c9355c3beb0af5`, ODbL, with hashes in
`data/sources/kenya_major_roads_mirror.json`. These are **lossy historical lines**,
not a current street grid, lane survey or complete through-route.

`data/sources/nairobi_ordered_roads.json` explicitly allowlists:

1. **40 southern pieces** inside longitude 36.65–36.94 / latitude −1.43–−1.30:
   Magadi Road, Southern Bypass, the two available short Langata pieces, Forest
   Line context, source-named Mombasa/Expressway pieces and unnamed corridors.
   This does **not** fill the missing Langata alignment between short stubs.
2. **17 circulating roundabout pieces**: Globe and Ruiru Bypass. Existing Haile,
   Bunyala, Nyayo and City Hall pieces are reused rather than duplicated.
3. **115 Thika Highway approach pieces** through the bounded Nairobi → Ruiru →
   Juja → Thika area: names `Thika Road`, `Thika Rd`, `Meru-Nairobi Highway` and
   `Ruiru Entry Off Thika Road` are retained, not renamed wholesale.

Every complete supplied LineString, property set, stations, SHA, source URL and
provenance survives compilation. IDs already present across the corridor, CBD,
Airtel, bulk, neighborhood and landscape batches are excluded. All **172** new
pieces currently construct without known-building conflicts. New source widths,
source heights, legal turns, source node IDs and junction topology remain unknown.
Visual widths/shoulders/paint and default heights reuse documented artistic
construction defaults; this is not a new physical/drivable network.

### Town approach cameras (not town construction)

Source settlement nodes are matched by exact ID, name and `place=town`:

- Ongata Rongai: `node/44931662`
- Ruiru: `node/1847281563`
- Juja: `node/6346928877`
- Thika: `node/1141424596`

The mirror also contains other places named Ruiru and Rongai; they are **not**
substituted by name. These points select the nearest retained phase-road approach camera. The exact
source town point, approach way ID and camera offset distance are retained in
debug targets and disclosed in the view evidence; no connector is inferred.
No buildings,
entrances or road connectors are fabricated to fill those towns.

## Roundabout construction and restraint

The pinned Denzy7/HKNA_VFR_Landmarks detailed road cache (as in batch 12) provides:

- City Hall Way `way/4741907`: one closed source-node loop.
- Haile Selassie: six retained detailed ways forming an exact source-node cycle.

The compiler orders only by **identical original endpoint node IDs** and checks
that shared nodes have identical coordinates. No tolerance snapping, guessed
closure or legal turns are added. A closed road centreline is still **not an
island boundary**; `islandFootprint` and `legalTurns` remain null.

A small low-planting/kerb reference is considered only strictly inside the source
cycle, with a 7 m centreline margin, radius capped at 8 m, and clearance against
all known road and building/reference envelopes. The dimensions/colours/planting
are artistic, not a reconstruction of a real traffic island.

- **City Hall:** constructed artistic inset, radius about **6.954 m**. No mapped
  road surface or building is moved; no monument, signs or fountain is invented.
- **Haile:** inset **withheld** because its central patch intersects the existing
  Expressway display envelope `way/1053752439`. No guess about pier positions,
  under-deck clearance or vegetation clearance overrides that conflict.
- **Bunyala, Nyayo, Globe, Ruiru Bypass:** inspection cameras and retained road
  pieces only. The pass does not acquire source-node cycles/island surveys for
  these sites, so it does not place guessed islands or decoration there.

## Implementation / isolation

- Compiler: `tools/build_ordered_roads.py`; output is ignored generated JSON.
- Renderer: `tools/ordered_roads.js`; five independent layers separate southern
  surfaces, new roundabout road pieces, highway surfaces, artistic inset and labels.
- Any known building/reference conflict withholds the new full road piece rather
  than shifting/trimming source geometry. Existing approved Sameer, source buildings,
  park/runway, Thika waterways and Kasarani remain unchanged.
- Pure scenery only: no modifications to collision, grip, weather, driving graph,
  route finding, source access restrictions or flyover physics.
- The neutral flat study datum extends to show the longer highway approach area;
  it is not invented geographic terrain or land-cover evidence.

## Verification

Current validation against the new ordered pass:

- **274 Python tests PASS**, including seven synthetic ordered-compiler tests for
  phase order, SHA checks, unchanged complete source geometry, duplicate/existing
  IDs, strict source-node cycles, open/elevated rejection and exact town identity.
- **38 JavaScript test files PASS**, including full prepared-model checks for
  40/17/115 surfaces, unchanged source JSON/earlier asset audits, independent layers,
  conservative all-blocked withholding and idempotent disposal.
- **2/2 native CTest PASS** (94.21 s); C++ preview target rebuilt successfully.
- **Offline prepare_cities PASS**, recompiling all nine ordered city/study commands
  including source verification. Missing settlement input now prevents an offline
  restore from silently proceeding to an unusable town-reference build.
- **Chromium batch 14 PASS**: root/Previous/Next ordering, all 172 road selectors,
  ten roundabout/approach views, five independent layers, visible inset, day/night,
  mobile layout, stable geometry counts, optional-data fallback and ledger route.
  No page/console errors or external requests; driving `/world` JSON unchanged.
- **Chromium batches 12 and 13 rerun PASS** with the new pass enabled: old surface
  visibility checks, optional extension fallbacks, rain/pause/reduced motion,
  rivers/Kasarani and approved Sameer are preserved. Batch 12 needed a separate
  longer tool timeout after the initial combined browser command timed out; its
  standalone rerun completed successfully in 121.6 s.
- **Screenshot review completed:** southern retained approach, City Hall inset,
  Haile withholding, highway approaches and mobile. The first mobile review found
  low ground surfaces occluded by a huge datum triangle in software rendering.
  Subdividing the neutral ground and scaling the camera near plane fixed it;
  repeated desktop/mobile checks and old far-surface pixel checks pass. No source
  surface/landmark was moved to hide that rendering issue.
- `git diff --check` PASS. Raw inputs, generated JSON and screenshots remain ignored.

Each phase camera shows a useful retained approach rather than shrinking all
roads to near-invisible lines across its full geographic extent. All phase extent
bounds remain in debug targets; every individual piece remains selectable. Town
views likewise focus an actual retained road near the source point, not blank
terrain at a point where no town building data has been acquired.

## Remaining work

Current ramp/flyover profiles, bridge supports, traffic engineering and actual
roundabout island surveys are still missing. Detailed local streets, southern
access, and building/campus plans along Thika Highway need additional licensed
sources. Blank spaces remain unknown, not vacant land. This pass does not claim
all southern roads, roundabouts or the highway are complete or continuously drivable.


## Follow-up — user requests the highway exactly as it exists

The [Thika as-existing accuracy brief](thika_superhighway_exact_reconstruction.md)
now takes precedence for **accuracy claims and future Thika reconstruction**.
Existing source-piece counts remain valid inventory, not evidence of exact lane
geometry, current junction engineering or a continuous drivable Superhighway.
No scenery was changed solely to resemble an unsupported generic highway.
