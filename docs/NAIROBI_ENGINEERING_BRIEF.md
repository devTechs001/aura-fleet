# Nairobi manufacturing, road layout and landmark handoff

Reviewed **4 December 2026**. Audience: world/road engineer, environment artist,
vehicle-factory gameplay engineer. Machine-readable companion:
`data/worlds/nairobi_construction_brief.json`.

## 1. Manufacturing location: choose the district, not somebody else's plant

**Planning recommendation: Industrial Area, Nairobi, with the Enterprise Road /
Mombasa Road interface as the first acquisition and access-review area.**

Evidence: Isuzu's own international directory lists **Isuzu East Africa Limited,
Enterprise Road, Industrial Area, Nairobi** [S1]. This makes the corridor a
credible automotive/industrial reference. It does **not** identify land available
to this game project, convey ownership, authorize entry, or make Isuzu's plant
our factory. Do not copy a private production floor or brand the player's
factory as an existing business without permission.

**Engineering decision now:** use Industrial Area as the preferred district for
factory planning. **Still unresolved:** exact parcel, gate, usable yard extent,
road connection, legal truck access, utilities, terrain and permissions. The
structured brief deliberately has `parcel: null`, `gateLatLon: null` and
`drivableConnection: false`. The CBD Kenyatta Avenue start stays a road start.
No factory spawn or invented access link is added by this change.

### Required engineering package

1. Acquire a licensed, complete street/building/land-use extract covering the
   chosen Industrial Area cell **and adjacent CBD access cells**, including
   Enterprise Road. Keep source IDs and restriction relations; preserve gaps.
2. Identify a candidate plot and ownership/permission evidence. Record boundary
   source, date and accuracy. Verify whether industrial/assembly use is allowed.
3. Survey the gate and its public-road tie-in: carriageway and verge widths,
   sidewalk continuity, junction visibility, turning permissions, levels,
   overhead cables, culverts and drainage outfalls. Do not snap a gate to the
   nearest road just because it is close.
4. Check swept paths for the largest planned coach, tractor/semitrailer and
   transporter: gate return radii, opposing traffic, trailer cut-in, queue
   storage, fire/service circulation and safe pedestrian separation. No fixed
   yard dimensions are claimed from the current evidence.
5. Review road/rail crossings, flood/drainage risk and utility capacity; identify
   who maintains each access street. Do not model rail crossings as flat road
   intersections without source/control evidence.
6. Author a **fictional/player-owned assembly yard on the approved plot**:
   receiving → parts storage → assembly → inspection → dispatch. Internal layout
   is explicitly gameplay design, not a copy of a real manufacturer.
7. Only release the factory spawn when its entrance graph edge, collision,
   heightfield, traffic rules and truck swept-path tests agree.

### Candidate access research, not navigation

Haile Selassie Avenue, Landhies Road, Lusaka Road, Enterprise Road and Mombasa
Road are **names to inspect/acquire**, not a certified ordered itinerary.
Current runtime coverage is the small CBD extract; it does not establish a
continuous factory delivery route. No straight-line CBD–factory connection is
permitted. See `KENYA_CITY_CONSTRUCTION.md` for the same intercity rule.

## 2. Road structure research and implementation

### Nairobi–Thika Superhighway

The African Development Bank's project completion report [S2, relevance/design
and output tables] describes a historical six/eight-lane main carriageway,
access control, service/slip roads, interchanges, pedestrian facilities,
drainage and lighting. It records changes between design and construction;
**do not apply one cross-section to the entire corridor**. The report is a
historical project reference, not a December 2026 condition survey.

The design discussion gives 48.9 km; output tables report approximately 50.38 km
completed and additional service/slip roads. These are different reporting
measures, not interchangeable geometry lengths. Never resize a centreline to
force a headline length.

[Illustrative section families](assets/thika_section_study.svg) distinguish a
3+3 from a 4+4 mainline, separate service roads, median and pedestrian edges.
**Widths, barriers, gradients, setbacks and interchange positions in the diagram
are not surveyed and must not be imported into a runtime map.**

| Component | Engineer's modeling rule |
| --- | --- |
| Main carriageways | Separate directional alignments and section-specific lanes; no universal eight-lane strip |
| Service/slip roads | Separate source paths and nodes; local accesses enter service roads where evidence supports it, not arbitrary mainline driveways |
| Interchanges | Review Pangani, Muthaiga, GSU, Kasarani, Githurai, Ruiru/Eastern Bypass and Thika individually; no generic cloverleaf stamped everywhere |
| Decks/underpasses | Require road/structure levels, ramp profiles and clearance checks; a plan-view crossing is not an at-grade junction |
| Pedestrians | Source-linked footpaths and footbridges; stairs/ramps need their own elevations and accessible circulation |
| Water/drainage | Crossfall, channels, culverts and outfalls require evidence; no random ditch or decorative river underneath a bridge |
| Road appearance | Local asphalt aggregate, restrained white paint, physical shoulders/verges and lighting; appearance is separate from legal lane use |

**Current deliverable:** researched construction specification, not a newly
reconstructed/drivable Thika corridor. The metro inventory has unresolved
redistribution rights and lacks lane/elevation/access evidence. Do not promote
it from `/atlas` inspection into runtime through-driving. Acquire continuous,
licensed source cells and verify joins before extending the CBD graph.

### CBD: Kenyatta Avenue, Moi Avenue, City Hall Way, Harambee Avenue

The pinned historical mirror is the geometric reference [S3]. Preserve its
separate carriageways, one-way paths, service/parking lanes, exact source bends
and endpoint node identities. A common street name does not mean its separated
paths should be merged. Lane and width defaults remain in the provenance;
never label `lanes × 3.5 m` as a measured carriageway width.

Visible changes in the actual game:

- **130 source footway/pedestrian features** are imported for public-realm
  presentation (road overlaps conservatively clipped), rather than disappearing at the motor-road filter. Ground-level
  simple geometry only. Unknown width uses a clearly labelled **artistic 2 m**
  ribbon. Unknown paving appearance is an artistic local-texture fallback.
  Crossings, private/covered paths, bridges, tunnels and elevated ways are not
  automatically paved. Missing nodes are never joined by a chord. Paving
  triangles overlapping motor carriageways are conservatively removed; this is
  not a reconstructed crossing or a continuous accessible-walkway certification.
- **28 simple source green polygons** break up the neutral backdrop, including
  source park/grass/garden areas. They remain flat, below the road datum; no
  invented forest, soil relief, curb collision or new vehicle sinking layer.
- **111 source lane segments qualify for paint review**, based on explicit
  multi-lane, one-way asphalt tags. The renderer draws separators only on long
  enough interior portions, leaving junction ends unpainted. Dash length, line
  width and appearance are artistic, not a surveyed/current marking inventory.
  No arrows, signal phases, bus bays, barriers or legal turns are inferred.
- Motor graph, source road points, widths, collisions, route studies and start
  are unchanged. This is a source-bound visual layout pass, not a current-road
  reconstruction or blanket widening of the CBD.

Contemporary pavement conditions can differ. A dated condition/marking survey
is still required before claiming current curb lines, gray/black cabro patterns,
bus-stage arrangements, parking orientation or crossing legality.

## 3. Architecture: recognizable structures, source-bound placement

No website photograph or third-party 3-D model is bundled. Models are original
procedural abstractions using the already acquired footprint geometry and local
materials. Consult photo references; obtain rights before redistributing them.

| Landmark | Evidence used | In-game structure / limits |
| --- | --- | --- |
| KICC tower | Source way **1396270912**, fluted/star-like ring and **105 m source height**; BUILDesign describes cylindrical tower, terracotta facade and rooftop helipad [S3,S4] | Retain exact source fluted footprint; terracotta window bands and restrained circular crown. Crown kept within the ring and within 105 m. Window rhythm and crown profile are visual tuning, not measured elevations. |
| KICC Amphitheatre | Source way **123414930**; `roof:shape=cone`, `roof:height=25`; operator describes African-hut inspiration and second/third-floor location [S3,S5] | Exact source ring and conical roof with radial seams. Base height is still the compiler's **inferred 9.6 m**, plus **25 m unverified source roof height**. No claim of exact total height or structural plans. |
| Teleposta Towers | Parent way **101987509**; source parts **1189974687–1189974690**. External context identifies 120 m tower on Kenyatta Avenue [S3,S6] | Draw the source tower and stepped podium parts separately, replacing the erroneous single tall extrusion of the whole complex. Source-tagged tower height 120 m; low parts inferred from explicit source levels at 3.2 m/level where height absent. Source color tags inform materials; window/mullion patterns remain artistic, not a measured facade. |

KICC sources disagree on storey counts (28/32/33 and different counting
conventions). Do not "resolve" this by inventing extra floors. Source 105 m is
retained; the window-band spacing is explicitly artistic. Teleposta authorship
also varies across secondary references; this brief makes no authorship claim.

### Documented next landmarks—not inserted at guessed locations

- **Times Tower:** Triad Architects [S7] documents an office tower, banking wing,
  atrium and separate car park. Its page calls it 35 levels, while secondary
  reports use other counts. No confidently identified source footprint/part
  set is available in this small extract, so no arbitrary tower is added.
- **City Hall:** Business Daily [S8] describes neo-classical entrance, columns,
  white-lime-plastered walls, dressed-stone clock tower and tiled roofs. Existing
  source wings remain; clock-tower subfootprint/orientation/roof evidence is
  missing, so a tower is not placed at the wing centroid.
- **Britam / UAP / GTC:** wider-city skyline targets outside this CBD coverage.
  Acquire footprint, height, orientation, roof and facade references first.

### Collision contract

Landmark detail does **not** mutate source building rings or motor graph.
Conservative existing 2-D parent-footprint contact remains for Teleposta; spaces
between detailed parts are not newly walkable. The KICC roof is a visual roof,
not a landable helipad or a 3-D collision/structural-engineering model.

## 4. Files, reproduction and acceptance

```sh
python3 tools/acquire_nairobi_draft.py --fetch  # once, pinned + checksum verified
python3 tools/acquire_nairobi_draft.py          # subsequent offline rebuild
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j4
./build/aura_web_preview
```

Open `/drive`: use **Architecture view** for KICC tower, Amphitheatre and
Teleposta. **Driving view** restores chase camera. The **Manufacturing & road
engineering brief** link opens this handoff at `/nairobi-engineering`.

- `tools/nairobi_presentation.py`: compiles visual-only source-bound metadata;
  refuses changed/missing required landmark parts instead of guessing.
- `tools/nairobi_detail.js`: geometric detail; retains source placement/envelopes.
- `tests/test_nairobi_presentation.py`: no graph mutation, missing-node gaps,
  private/elevated path gating, part containment/height failures, no inferred paint.
- `tests/nairobi_detail_tests.js`: CPU tests of actual Three.js landmark geometry,
  envelopes, unchanged source, path normals, datum and road-overlap clipping.
- `tests/nairobi_architecture_browser_smoke.cjs`: real C++/Chromium gameplay and
  architecture selector, source public realm, models, geometry/shaders and screenshots.
- Raw/derived source geometry remains ignored under `data/raw`, `data/generated`.
  Commit the compact brief, tools, tests and documentation only.

### Validation of this handoff (4 December 2026)

- Release C++ build and both CTest targets passed; **158 Python tests** passed.
- All JavaScript CPU/stub suites passed, including the new landmark geometry test.
- Actual C++/Chromium architecture check: **130 imported footway features**, **28
  green polygons**, **82 segments with rendered lane-study paint** (111 eligible;
  short/junction-end portions excluded), three inspected landmark models, no
  non-finite geometry or browser/GLSL errors, and no external asset requests.
- Nairobi source-start regression passed: 1,109 unique pavement meshes, every
  authored road corner preserved, source-node-only joins and three route overlays.
- Road-material GPU regression passed for all 12 profiles, dry/wet and desktop/mobile.
- Screenshots are local review artifacts under ignored
  `data/generated/nairobi_architecture_review/`; not third-party imagery or
  authoritative architectural survey products.

## Archive-led follow-up

See [Nairobi streets, archives and landmark lighting](NAIROBI_STREETS_AND_LIGHTING.md)
for the subsequent McMillan Library portico, source/artistically distinguished
street fixtures, warm facade treatment and continuous night/dawn dimming. The
validation counts above record the initial three-landmark pass; the follow-up
adds a fourth landmark without changing motor geometry or factory-site status.

## Sources consulted

- **S1 — Manufacturer directory:** https://imit.co.th/worldwild.php?gid=1
- **S2 — AfDB project completion report, Nairobi–Thika Highway Improvement:** https://www.afdb.org/sites/default/files/documents/projects-and-operations/kenya_-_thika_highway_improvement_project.pdf
- **S3 — Existing pinned source manifest / scope:** `data/sources/nairobi_mirror.json`, `docs/NAIROBI_SOURCE_DRAFT.md`. Source date unknown, independently unverified mirror; absent restriction and multipolygon relations.
- **S4 — BUILDesign, KICC architectural composition:** https://buildesign.co.ke/the-kenyatta-international-conference-centre/
- **S5 — KICC operator, Amphitheatre:** https://kicc.co.ke/amphitheater/
- **S6 — Construction Kenya, skyline context (not a source for plan geometry):** https://www.constructionkenya.com/8330/tallest-buildings-kenya/
- **S7 — Architect's project page, Times Tower:** https://triad.co.ke/times-tower/
- **S8 — Business Daily, City Hall architectural account:** https://www.businessdailyafrica.com/bd/lifestyle/society/neo-classical-city-hall-stands-tall-more-than-half-a-century-on-as-seat-of-power-2137808

## Eastern-landmark / workshop follow-up

The December 4 follow-up in [streets and lighting](NAIROBI_STREETS_AND_LIGHTING.md)
adds three separately sourced building rings: Afya Centre, Kenya National Archives
and Times Tower. The previous Times Tower deferral above records the earlier
acquisition state: its source-bound main ring is now available, while unsourced
subparts/elevations remain unresolved. Seven landmarks now have name tags and
camera views. Roads and existing landmark envelopes remain unchanged.

`/workshop` is a separate fictional engineer manufacturing-yard sandbox with
inspection, fabrication, parts and quality-control stations. It does not resolve
the mapped Industrial Area parcel (`parcel: null`) or create a driveable access
link. Its work order is an interactive training checklist, not a repair to the
live simulation vehicle. OTC and the Mombasa Road / Nairobi West flyover expansion
are still acquisition/review tasks; do not fill their gaps with straight roads.
