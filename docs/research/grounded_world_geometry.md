> Historical fictional-world review. The training worlds and their GPU demo
> are now removed; shared mechanics remain native test fixtures. Current GPU
> checks use `tests/nairobi_game_browser_smoke.cjs` against Nairobi, not invented
> forests/bridges. [Removal audit](../LEGACY_WORLD_REMOVAL.md).

# Grounded trees, terrain, roads, flyovers and rivers

> Follow-up: [Nairobi-first gameplay and shared terrain contact](../NAIROBI_GAME_START.md)
> supersedes this PR41 implementation snapshot where noted below. The game now
> starts in Nairobi, synthetic grading runs in C++ and is shared with contact,
> and the four listed training-map findings have been quarantined (invalid
> successor links and empty overpasses removed, not replaced with invented roads).


Reviewed 2026-12-04. This is a correction to the **fictional training-world
presentation**, not a survey, Kenyan highway design approval or replacement of
source-map geometry. Existing asset/data provenance is retained; no external
models, textures, inferred intercity links or new geographic features are added.

## Research applied

- [World Agroforestry: Acacia tortilis](https://apps.worldagroforestry.org/treedb/AFTPDFS/Acacia_tortilis.PDF),
  botanical-description/ecology sections retrieved: spreading flat-topped or
  rounded crowns supported by developed boles, small paired leaflets and rough
  bark. Country-level distribution is explicitly **not** evidence that a tree
  belongs at every local site. This informed broadleaf silhouette/foliage, not a
  claim that every game tree is this species. Conifer-kind assets retain a
  separate layered branch silhouette. These are procedural trees, **not scanned
  or photogrammetric real-tree assets**.
- [FHWA interchange design promptlist](https://highways.dot.gov/field-offices/missouri/interchange-design-promptlist),
  retrieved introduction/checklist: plan alignment, grade, visibility, ramps,
  route continuity and clearances require separate checks. A convincing-looking
  elevated deck alone is not a functioning interchange. This is historical US
  guidance, not Kenyan design criteria or current compliance certification.
- [US Forest Service stream simulation, chapter 5](https://www.fs.usda.gov/biology/nsaec/fishxing/publications/PDFs/AOP_PDFs/Chapter5.pdf),
  site-assessment introduction retrieved: road/channel plan alignment,
  longitudinal profile, channel cross sections, banks and crossing structure
  must be considered together. Hence the channel cross-section and terrain are
  now reviewed together, rather than layering a flat ribbon over arbitrary
  hills. Real crossing design still requires site surveys and hydrology.
- Existing [river/pavement research](living_environment_and_infrastructure.md)
  and [tree wind/terrain study](terrain_grass_and_sky.md) remain applicable.

## Diagnosed defects and corrections

### Floating hills / terrain contact

The game had **two independent hill systems**: a heightfield and four scenic
ridge planes. The ridge planes combined X and Z rotations, rotating sheets of
land out of the ground. They were independent of both road and tree placement.
Removed those sheets; relief now comes from one continuous heightfield.

`tools/world_geometry.js` creates a bounded, synthetic site-grading layer over
existing terrain samples. It does not overwrite input JSON or simulation DEM
metadata. Roads remain at their established base datum; terrain is not raised
under an elevated deck. Broad cut/fill transitions surround roads and building/
service pads; narrower depressions form riverbeds. Grid refinement is capped at
262,144 vertices (125,316 in the training world). Boundary relief fades into the
surrounding flat datum rather than leaving an exposed hanging sheet.

Trees/rocks and grass use the **same triangle-matched terrain sampler** as the
rendered mesh. Roots penetrate slightly and root flares cover small local gaps.
External cameras are kept above the sampled terrain; menu scenic viewpoints
now follow actual tree/river/flyover locations rather than stale coordinates.
Also fixed an initialization race: telemetry could arrive before `/world`,
construct ungraded terrain, then cache it permanently before trees existed.
Terrain now waits for world metadata. The browser regression deliberately delays
`/world` while telemetry loads first.

Small injected test grids and the independent terrain studio remain raw grid
studies. Source-draft mode does not run synthetic site grading at all.

**Boundary:** this is visual site grading. The planar player has not become a
free-driving, terrain-raycast vehicle. Ground and riverbed contact physics,
slope failure, DEM engineering and material volume conservation are not added.

### Trees

`tools/tree_mesh.js` replaces solid cone/icosahedron crowns and disconnected
boughs with tapered branch segments, forks, root flares and leaf-cluster cards
with real transparent negative space. Deterministic variants share branch and
foliage geometry; foliage density reduces with distance. Broadleaf variants
include spreading and rounded crowns; conifer-kind branches are layered along
the stem. Existing trunk collision radius is preserved by the root scale.

Local CC0 bark material is reused. Leaflet texture is generated locally from
paired clusters. Subtle shader motion affects foliage, not the collision trunk.
No real-world species inventory, scan, seasonal growth or biome mapping is
claimed. Foliage cards represent clusters, not leaf-for-leaf botanical models;
alpha-tested foliage still has LOD transitions and device-dependent aliasing.

### Roads / expressway / flyovers

- `world::roadElevationAt` is the shared bridge/flyover height/grade query for
  the player, AI presentation, vehicle contact separation and the web exporter.
  It replaces four copies of bridge vertical-alignment math. Existing authored
  cosine profiles are retained; no new real-map geometry is inferred.
- `/world` lane points are now `[east,north,station,height]`; earlier tuple
  fields remain compatible. Web roads no longer calculate their own competing
  bridge profile. Bridge polylines now include the exact final endpoint.
- Fixed the lane-station sampler returning a three-element tuple where callers
  expected height in element 3. Crossing/marking placement uses the corrected
  four-element result.
- Road ribbons and offsets use bounded miter joins to preserve width around
  bends without producing hairpin spikes. Paved shoulders and edge lines use
  the same station/height samples. Gantries follow road height.
- Thick deck slabs replace one-sided underside ribbons. Barrier beams use
  full 3-D endpoint orientation rather than a level box along a sloping ramp.
  Bridge fascia/rails follow their actual polyline instead of a separate
  straight decorative arch and a second, differently sampled surface.
- The training world's bridge rails were only 2.75 m from center on a 14 m
  highway and a 7 m rural road, placing barriers inside the drawn carriageway.
  Corrected these two **synthetic** `railOffset` values to 8.35 m and 3.95 m;
  physical containment and drawn rails read the same authored value. Bridge
  fascia spans the rails; the highway value includes its paved shoulders.
  No surveyed/source-map bridge geometry is changed.
- Flyover pier candidates intersecting another road or river are omitted.
  Nine retained piers in the training world pass this geometric exclusion.
  This is a placement check, not a validated span length or structural design.
- Corrected mirrored heading signs for roadside terminal, garage/depot,
  toll, construction and zebra objects. With east/north/up mapped to
  east/up/**south**, a positive map heading uses positive Three Y rotation
  for a local +X-forward object. Plane markings use the corresponding local
  Z rotation after their ground-plane rotation.

**Not a completed expressway redesign:** lane topology, traffic direction,
merges, junction splitting, superelevation, collision parapets and stopping
sight-distance design still need distinct work. Slab segments are an approximate
sampled mesh, not a bridge structural analysis; tight joints and intersections
can still require authored geometry.

### Rivers

Water follows the existing centerline **point order**, resampled by distance
without moving the source points. Shared lateral frames bound corner joins.
The river now has bed, waterline and outer-bank cross sections attached to the
graded terrain, with upward-facing geometry; fine-grid clearance prevents
terrain triangles from covering the water. Water remains at the synthetic
-0.38 m datum and the visible bed at approximately -1.5 m; these are game
presentation values, not surveyed levels or the variable simulated hydraulic
depth. Current-directed normal animation, river wash sound and planar current
forces from the prior pass are retained.

**Remaining limits:** horizontal water surface, fixed-width channels, constant
synthetic bed depth, no physical bank collision/buoyancy, no downstream water
surface profile, no mass-conserving flood footprint or erosion. Flood telemetry
is not a flood-inundation mesh. Ford visual depth/road profile and bank overlaps
at pathological hairpins still need dedicated treatment. No claim of full fluid
physics or agreement between visual and simulated depth is made.

## Read-only road topology audit

Run:

```sh
python3 tools/audit_world_alignment.py tests/fixtures/worlds/alignment_loop.json
```

References in this format are **runtime lane array indices**, not `lane.id`
labels. The audit reports problems; it never bridges gaps with invented roads.
At the PR41 baseline it identified (subsequently quarantined; current audit is clean):

| Finding | Existing authored data |
| --- | --- |
| Disconnected successor | lane index 9 -> 4: 781.025 m endpoint-to-start gap |
| Disconnected successor | lane index 11 -> 4: 300 m endpoint-to-start gap |
| Elevated demonstration without a crossed road in its deck window | lane 0, “South highway interchange”, stations 260–365 |
| Elevated demonstration without a crossed road in its deck window | lane 11, “Central chord overpass”, stations 520–680 |

These are **not repaired or certified interchanges** by a rendering change.
Resolving them needs explicit synthetic junction/ramp design and reference
remapping (or surveyed geometry in a real-map build). The valid city-east
flyover crossing can be inspected through **Menu → Highway Flyover**. Use
**Forest Road** for tree contact and **River Bridge** for channel/crossing views.
The scenery improvements do not imply the graph issues have disappeared.

## Validation and reproduction

- `node tests/world_geometry_tests.js`: actual Three.js CPU geometry; bounded
  miter joins, station/height tuples, grade/channel contact, finite branch/
  foliage buffers, deterministic generation, clear pier placement and 3-D beams.
- C++ road-alignment regression: all training-world lanes sampled against the
  bridge export query; analytic grade checked by finite differences; exact
  bridge endpoints included. **257 C++ tests passed, zero failures.**
- `python3 -m unittest discover -s tests -p 'test_*.py'`: **147 tests passed**,
  including three read-only topology-audit cases and inline-script syntax.
- Historical GPU review (test now removed with its fictional-world product):
  with ignored Playwright/Chromium selected by the environment variables at the
  script's top. Verifies roots, all road meshes, pier clearance, open channels,
  finite buffers, metadata-arrival ordering, source gating and four real-scene inspection views. Generated
  captures/reports stay ignored in `data/generated/grounded_world_review/`.
