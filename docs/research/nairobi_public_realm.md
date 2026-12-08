# Nairobi ground, road edges, leaves, drainage and pole work

> Upload update: the new `nairobi.osm.gz` is now available and fully
> inventoried separately. [Verified upload and integration gates](../NAIROBI_UPLOAD_AUDIT.md).
> The absent-upload notes below describe the earlier inspection; this existing
> public-realm scene still uses its original pinned CBD source.

## Source check and scope

The requested new Nairobi map was not present in `aura-fleet` or `maps-data` at
inspection. Initially `maps-data` listed the pinned Nakuru/Kisumu/Eldoret/Kakamega
archives and README, but no Nairobi archive. A later check found its default
`main` tree empty at **ae979621c97b2f85925b59d41c22d66ed2d83d66**
(`clear repository`). No existing source pins were moved or deleted. A new map
upload must be independently pinned, audited and compiled before it is adopted;
this pass does **not** claim to have consumed that not-yet-visible upload.

The work uses the existing Nairobi mirror SHA-256
`7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3`, its three
already verified supplemental inputs and unchanged local metre frame. The new
compiler reuses the existing SHA-checked source expansion. Its own small
integrity hash detects accidental payload changes, not source authenticity or
independent geography. Derived data and review images remain ignored.

## Visible construction changes

- `/nairobi`: replaced the pale uniform backdrop with a darker, irregular
  earth/mineral **artistic reference datum**, not a DEM or surveyed land cover.
  `/drive` and the south-corridor shared datum also use the warmer, darker base.
- Retained source ground polygons have distinct grass/garden/wood/soil materials.
  Known complete water polygons are excluded as holes where safely contained;
  partial intersections or intersecting holes withhold the entire area rather
  than invent clipping. Types use small distinct display elevations to avoid
  coplanar park/wood/garden flicker; these are not measured grades.
- Generic asphalt has bounded source-ID-stable shade variation. Charcoal versus
  lighter weathered appearance is art, **not mapped repair/burn/dirt evidence**.
- Raised kerb blocks are batched inside the *already accepted* shoulders, never
  down a road centreline. Original accepted surfaces, widths, nodes and indices
  remain unchanged. Other accepted and withheld/service approaches, paths,
  buildings, trees and known water protect crossings from new kerb detail.
  Short rejected blocks are decoration omissions, not road reconstruction.
- Accepted footpaths have visible raised sides. Source-tagged paving stones get
  metric tile joints; concrete gets its own finish. Unknown surface tags stay
  unknown rather than being silently relabelled as tile.
- Source tree positions/heights are retained. Broad layered crowns, fine
  compound leaves and narrower columnar foliage use three distinct original
  alpha-tested textures with mipmaps and instanced geometry. Known species tags
  can select a compatible form; unknown trees get deterministic **artistic
  archetypes, not invented species identities**. No automatic purple flowering
  is asserted. Conservative canopy guards withhold conflicting trees instead
  of moving them onto pavements or through buildings.
- Existing accepted mapped lamp positions now have tapered masts, bases,
  brackets and separate heads instead of ball-on-stick forms. The 6 m default
  is still artistic. There are no inferred wires or new powered point lights.
- Wetness changes shader uniforms reversibly, not source geometry or contact.
  Source surfaces and Sameer's approved frontage/roof/placement remain intact.

## Splitters and drainage: keep the distinction explicit

The current partial extract supplies **0 explicit traffic-island polygons,
0 drain/ditch ways and 0 power-pole nodes** to this new evidence layer. This is
missing mapping, **not an assertion that Nairobi lacks those features**. Three
lamp nodes are known separately; two are displayed and one remains a conflict
reference as before.

No parallel-road gap is turned into a guessed median. No continuous drainage
route, hydraulic gradient, sewer, outfall, crossing culvert or flood capacity is
inferred. Future explicit island/drain evidence is retained as nonphysical
review references until its dimensions and conflicts are checked.

`/nairobi-street-materials` is an **isolated, non-geographic asset study**: two
authored carriageways, a raised planted splitter, tiled footways, an open
channel/invert with separate walls and slotted grate bars, unpowered lamp forms,
and three foliage types. Five samples show clean, dirty, soil, tile and
charcoal/"charred" appearance. "Charred" is a colour/material study—not a claim
that any Nairobi parcel has burned. All dimensions are authored. It is not
engineering, drainage capacity, pedestrian-accessibility or road-safety
approval. The study is never attached to the city graph or a source coordinate.

## Ground/vegetation research

References informed material/asset vocabulary, not exact feature placement:

1. Nairobi Arboretum, **Trees**, https://nairobiarboretum.org/trees/ : describes
   Croton megalocarpus layered branches and dark upper/pale lower leaf surfaces;
   lists Podocarpus, Markhamia, jacaranda and other indigenous/exotic trees. Its
   arboretum inventory cannot identify every CBD street tree.
2. SWARA, **Restoring Nature along a Main Road in Nairobi**,
   https://swara.co.ke/restoring-nature-along-a-main-road-in-nairobi/ : local
   street-planting account with Croton, Prunus, Podocarpus and other species,
   different plants near rivers/slopes and attention to road setbacks. This is
   contextual evidence, not an inventory for the source CBD tree coordinates.
3. Kenya Ministry of Roads, **Road Design Manual, Part II: Drainage Design**,
   https://transport.go.ke/sites/default/files/2023-07/Part%202%20-%20Drainage%20Design.pdf :
   indexed urban chapter distinguishes kerbs, slotted drains, invert block
   drains and the wider catchment network. Search-indexed text was available;
   direct PDF retrieval returned HTTP 500. No uninspected dimensional tables
   or drainage design standards are claimed to have been implemented.
4. **Street Design Manual for Urban Areas in Kenya (2022)**,
   https://static1.squarespace.com/static/5babe62b29f2cc0c9b5103a5/t/6515b9e959090b0a34ba63b5/1695922680336/Kenya_Street_Design_Manual_2.1_2022_part1.pdf :
   indexed guidance separates street geometry from material/drainage design and
   stresses clear pedestrian space. This study does not certify compliance.

All new leaf/material imagery is procedural; no reference-site images are
redistributed. Existing road texture attribution remains in
`assets/environment/README.md`. OSM attribution and ODbL obligations remain.

## Reproduced results and verification

- Source evidence: **67** ground areas, **268** tree records, **20** complete
  water guards; **1** open/invalid water area deferred rather than repaired.
- Display: **65** ground areas (2 withheld for water-intersection review),
  **247** unchanged tree positions (21 withheld); illustrative forms are
  75 broadleaf / 86 compound / 86 columnar.
- **24,339** decorative kerb blocks, all inside existing shoulders, outside
  carriageway bodies; no inferred centre splitters or road connections.
- Existing roadwork remains **381** complete road strips / **70** paths,
  484 references; **2/3** lamp nodes displayed. Source indices, world data,
  navigation and collision gates are unchanged.
- **417 Python tests pass** (including compiler and launcher regeneration).
- JS checks cover source/integrity/frame guards, water exclusions, leaf shapes,
  exact shoulder/body containment, finite batches, material wet/dry stability,
  unchanged inputs and one-time disposal of shared resources. The material
  study checks include 48 separate grate bars and non-geographic placement.
- Actual Chromium/WebGL passes street/aerial/mobile, kerb/tree toggles, wet/dry
  divider/channel study, warmed reload, missing optional renderer fallback,
  city-switch cleanup and unchanged `/world` and Nairobi city payloads. Zero
  page/console/WebGL errors and external requests. Review artifacts:
  `data/generated/nairobi-public-realm-review/` (ignored).

Reproduce:

```sh
python tools/run_preview.py --prepare-only --jobs 2
python -m unittest discover -s tests -p 'test_*.py'
node tests/nairobi_public_realm_tests.js
node tests/nairobi_roadwork_tests.js
# Start preview, then with an installed Chromium/Playwright:
AURA_PLAYWRIGHT_MODULE=/path/to/playwright-core \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/nairobi_public_realm_browser_smoke.cjs
```

## Still needed from the new map / site evidence

Pin and audit the uploaded Nairobi extract; preserve full coverage using the
bounded ingestion backend if necessary. Review actual splitter islands,
carriageway separation, drain/inlet/outfall positions and grades, footway levels,
utility pole types and tree species. Do not raise runtime frame limits, join
parallel lines or turn this material workbench into fabricated mapped features.

## Follow-up: source barriers and researched asphalt wear

The same pinned map contains **12 ground-level barrier ways and 21 opening
nodes**. These were missing from the rendered public-realm layer. The compiler
now preserves their original IDs, ordered node lists, coordinates, tags and gate
membership. Open fence ways are not closed into invented polygons. Seven
elevated hedges remain deferred, alongside the previously deferred water area.

The renderer considers **121 original two-node edges**: **86 display**
(**18 masonry / 21 bars / 47 hedge**) and **35 remain references** because their
conservative envelopes conflict with known roads, paths, buildings or water.
It does not move a boundary to make it fit. Edges incident to gate nodes, or
within 1.5 m of retained openings, are withheld; synthetic gate tests exercise
that rule even though the real displayed subset needs no opening-specific
withholding. Unknown fence construction defaults to an illustrative bar form;
heights default to 1.35 m (0.8 m hedges) where no usable height is tagged. Neither
is a surveyed construction claim. No barriers become collision/navigation
obstacles. The source-boundary selector in the details drawer focuses a retained
segment. Chain-link diamond mesh and guardrail assets are also available in the
**isolated** workbench, but are not scattered across Nairobi without tags.
Mesh uses derivative-based cutout/fade rather than opaque solid panels.

### Asphalt reference and implementation

Read FHWA, *Distress Identification Manual for the Long-Term Pavement
Performance Program*, fifth revised edition (2014), asphalt chapter:
https://www.fhwa.dot.gov/publications/research/infrastructure/pavements/ltpp/13092/001.cfm

The chapter distinguishes longitudinal and transverse cracks, repeated-load
wheelpath fatigue (interconnected polygons predominantly below 0.3 m), larger
block cracking, patching, aggregate/binder loss (raveling), bleeding and polished
aggregate. Potholes are physical bowl-shaped losses with measurable depth, not
just a dark decal. These distinctions informed the **visual vocabulary only**;
no FHWA severity rating or current Nairobi condition survey is implied.

`tools/asphalt_wear.js` adds sparse source-seeded longitudinal/transverse cracks,
localized irregular fatigue cells, offset patches/seal edges and edge raveling
to the existing asphalt finish. Metre-based lateral/longitudinal coordinates
follow each original road strip; a uniform slider controls strength. Derivative
antialiasing/fading reduces distant crack shimmer. Tiny normal perturbation is
visual only. There is no displaced geometry, pothole depth, terrain tear,
changed grip, drainage calculation or changed contact/collision surface.
Charcoal patches represent artistic binder/material variation, **not mapped
fire or burn locations**. Asphalt is darker; retained source-road shade variation
remains. Existing CC0 photographic colour and normal projection, roughness,
wetness controls and attribution are retained. Other surface profiles are not
silently changed to damaged asphalt.

### Follow-up verification

- **419 Python tests pass**, including barrier/gate retention, elevated feature
  deferral, source validation and launcher regeneration.
- All `tests/*_tests.js` checks completed successfully across two batches (the
  first command hit its aggregate time limit near the end; the final three
  suites were run separately). Additional asphalt tests cover opt-in scope,
  shader hook ordering, source-stable seeds, uniform-only controls and wet/dry
  reversibility. Roadwork tests verify positions and indices remain unchanged
  when wear changes. Barrier tests check exact source edge positions, opening
  clearance, synthetic gate withholding, cutout shader and shared disposal.
- Actual Chromium/WebGL passes street/aerial/mobile, boundary focus, barrier /
  kerb / tree toggles, wear controls, wet/dry workbench, clean comparison, warmed
  reload, optional renderer fallback and city-switch cleanup. **No page,
  console or shader errors; no external requests; `/world` and source city
  payloads unchanged.** Screenshots inspected in the ignored review folder,
  including `mapped-boundary.png`, `street.png`, `divider-drain-study.png` and
  `clean-study.png`. This is a bounded illustrative preview, not photogrammetry.

Additional reproduction:

```sh
node tests/asphalt_wear_tests.js
```
