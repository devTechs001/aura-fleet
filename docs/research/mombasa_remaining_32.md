# Mombasa remaining-source / service-access audit — batch 32

Ledger opened 2026-12-04. Local-only work: no push, PR, hosted CI or deployment.
Batch31 is retained, including its independently validated source loops. No
changes to any previous selection inventory, approved Nairobi/Sameer, vegetation,
source-city graph or driving. Document findings as the audit proceeds.

## Scope and first reconnaissance

Audit only; **no new pavement or route permissions**. Reuse the already acquired,
SHA-verified historical OSM-structured mirror, not a new/current extraction:
https://github.com/Verdshy12/HOOD/blob/f1a354f3dedf3d9d3cdfbdb2d1bf38f668945557/data/routes/mombasa.json

SHA-256 `249830ba1226adec68f94bb78be331d7c695c9285eadf34e78a38563b9907158`.
© OpenStreetMap contributors / ODbL-1.0. Snapshot date, present completeness,
independent verification and current operation remain unknown. No new third-party
code/assets or external evidence acquired in this pass.

The raw source contains **1,171 highway ways**, not the 1,119 ways retained by the
existing source-city lane compiler. Do not conflate source selection, historical
surface acceptance or runtime lane inclusion with public/legal access.

Earlier disjoint source selections (batches26–30) cover **851 ways**. Batch31
revisits two existing batch30 records; it must not count them twice. The remaining
**320 ways** are **276 service** plus **44 link-class** ways (16 trunk_link,
15 secondary_link,13 tertiary_link). The new audit accounts for all 320, not just
service ways; the 44 links cannot be silently lost at this gate.

Initial service-tag inventory: 255 access tags absent,16 private,3 permit,
2 customers. No service way carries a width tag. Named streets, source-node
connections, `surface=paved` and absent access tags do not grant permission.
Two service ways carry layer=-1; no physical grade geometry may be inferred.
Source service subtypes:266 absent,4 driveway,4 parking_aisle,2 spur. Some ways
also carry railway metadata; preserve it without inferring operational railway.

## Bounded implemented gate

- Exact source IDs, nodes, tags, original geometry, lengths and source-sector bins.
- Exact partition against all five earlier source selections, with no overlap,
  omitted raw highway, invented closure or translated geometry.
- Conservative, multidimensional access/conditional/grade/railway flags, no
  automatic public/drivable result for any tag combination.
- Shared source node memberships are provenance only, not new graph edges,
  junction turns or grade compatibility. Proximity alone creates no membership.
- Generated detailed audit JSON/Markdown ignored with raw/generated data.
- Deterministic, fail-closed local compiler tests with synthetic fixtures and
  optional reproduction against the pinned raw input. No CI configuration change.

Results and remaining gates follow.

## Final source-only results

| Source class | Ways | Original projected length m | Absent access tags | Restrictive access tags | Width-tagged ways |
| --- | ---: | ---: | ---: | ---: | ---: |
| service | 276 | 30805.554 | 255 | 21 | 0 |
| trunk_link | 16 | 384.276 | 16 | 0 | 0 |
| secondary_link | 15 | 289.255 | 15 | 0 | 0 |
| tertiary_link | 13 | 172.200 | 13 | 0 | 0 |

**31,651.284 m** of original projected source line geometry audited. These are
source-line lengths, not surveyed route distances or newly constructed surfaces.
All **320 remain `reference-only-source-audit`**; zero new surfaces, verified
public roads, graph edges or navigation/collision objects.

Service review flags overlap (do not sum them as mutually exclusive counts):

- **21** carry restrictive source access:16 private,3 permit,2 customers.
- **255** have no access evidence. Missing tags do not establish public access.
- **276** have no source width tag. No estimated width is assigned by this audit.
- **2** carry unresolved own-grade tags; **10** share source nodes with a
  grade-tagged way. That is not grade compatibility or a crossing design.
- **8** are already closed source ways. Closure is preserved, never manufactured;
  none is promoted to a roundabout/island or filled in this audit.
- **1** carries `railway=dismantled` with gauge/service metadata. This is not
  evidence of an operating railway, a safe conversion, or public access.
- **17** named service ways and one named secondary link retain exact tags,
  including source spellings. Names do not change any approval status.

The 44 link ways have no access or width tags. Their combined source length is
**845.730 m**. Short length, endpoint coincidence or a `_link` highway class does
not prove grade, safe lane-merging geometry, legal turns or construction width.
No intersection/traffic treatment is invented.

**598** shared-node membership records on **452** distinct source node IDs.
Each record contains only exact original node membership and source way IDs.
A repeated closing node is counted once per way; nearby/coincident coordinates
with different IDs never create membership. No new adjacency graph is emitted.
Sectors reuse earlier whole-way bounding-box-midpoint bins; not neighbourhood,
property or administrative boundaries, and no geometry is clipped to bins.

## Reconcile raw source with the existing viewer

This is an observation of unchanged previous compiler output, **not an access
policy endorsement**:

- Raw source: **1,171** highway ways.
- Existing lane/source-city compilation: **1,119** ways.
- Difference **52**:36 walking-class ways (16 path,16 footway,2 pedestrian,2 steps)
  plus16 service ways with `access=private`.
- Of the new audit's320 references, **304 are already present in that existing
  lane/source-city compilation** (260 service +44 links);16 private service ways
  are not. Existing permit/customer source inclusions remain unchanged and do not
  establish legal access. No graph/driving policy is broadened or rewritten.
- Earlier851-source selection coverage includes walking ways; **selection is not
  pavement acceptance**. Batch31's two loops are already in batch30's350 and
  never counted as new source coverage.

Every raw highway now belongs to exactly one **source review selection**:
125 batch26 +71 batch27 +222 batch28 +83 batch29 +350 batch30 +320 batch32
= **1,171**. This accounts for this bounded historical extract only, not all
Mombasa, all real roads or complete/current legal road coverage.

## Implementation, outputs and local validation

- Authored compact plan: `data/sources/mombasa_remaining.json`, exact320 IDs,
  pinned source SHA, expected class inventory and strictly disabled physical/
  access/navigation policy flags.
- Pure compiler: `tools/build_mombasa_remaining.py`, reusing the canonical
  SHA/record/node/tag/frame reader. All five earlier selections must have the
  same source/frame, no missing/wrong-class/duplicate member, no overlap, and an
  exact union with the remaining IDs. Unexpected raw highway classes, omitted
  links or mutated selection order fail closed. No prior manifest is modified.
- Access evidence retains all supported access/mode/directional/conditional tags
  independently of geometry flags. No legal-precedence or conditional-expression
  resolver. Even explicit `yes`/`permissive` fixtures remain **unverified**.
  Unknown values remain unresolved, not open. No positive approval path exists.
- Normal offline Mombasa acquisition now also emits detailed source audit JSON
  and readable320-row Markdown under ignored
  `data/generated/construction-batch32/source-audit.{json,md}`. Exact source nodes,
  lon/lat/projected coordinates, all tags, unchanged display positions, lengths,
  access evidence, grade/railway flags, sector bins and source-node memberships
  retained. Raw tag text is escaped, not interpreted as Markdown links/images or
  executable HTML. This is an evidence report, **not a new rendered layer**.
- **340 Python tests pass**, including seven new synthetic/optional-pinned-raw
  audit tests. Coverage/geometry/tag equality, deterministic pure compile, no
  mutation, exact-node-not-proximity context, original closures, access never
  approved, conditional/mode conflicts, grade/railway metadata, missing/duplicate/
  nonlocal nodes, changed SHA/frame/policy/inventory, malformed source tags,
  historical overlap/omission/order and safe report text tested.
- **Seven local JavaScript suites pass**: Mombasa batches26–31 and source-city
  network contracts. Original construction results, 131 palms and inventories
  unchanged. Source-city rebuild reproduces the same content-addressed Mombasa
  payload `mombasa-bab6e0b8298e140e0a8c.json` (4,307 directed segments /
  3,498 building prisms). Full offline preview preparation passes.
- **Batch31 live Chromium recheck passes** after the audit integration: two
  views, independent visible layers, desktop/mobile, source-loop/seam assertions,
  deep links, city-switch disposal, stable allocations, invalid-evidence and
  missing-renderer fallbacks; earlier source/driving/palms unchanged. Earlier
  full88 JS suites, native2/2, UI checks and Chromium26–31 had passed before this
  audit-only change; they are not represented as rerun in full for batch32.
- Regenerating both new detailed audit files twice gives identical SHA-256
  hashes. Whitespace/diff checks pass; no raw/generated/cache artifacts tracked.
- **No CI/CD used, no pushes or PRs, workflows unchanged.** The prior uncommitted
  batch31 CI test-list addition was removed rather than triggering automation.

Reproduce locally after acquiring the pinned raw source separately:

```sh
python tools/build_mombasa_remaining.py
python -m unittest discover -s tests -p 'test_mombasa_remaining.py' -v
python -m unittest discover -s tests -p 'test_*.py'
```

No network request is made by these commands. Full offline preview preparation
also requires the separately acquired existing Nairobi/Thika inputs and local
native/UI tooling. Generated raw/report geometry remains ignored, following the
repository's storage and ODbL attribution conventions.

## Next gates / deliberately not built

A separate bounded link-cross-section/junction review could investigate the44
short link references with original geometry, whole-envelope obstacle checks,
width/grade/context and no invented traffic rules. That is not completed here.
For service roads, first obtain corroborating current access/width/grade evidence;
private, permit, customer, untagged and conditional sources remain unapproved.
No service-yard/port/ferry route is authorized by the audit. Earlier road/building
conflicts, unknown access, incomplete water relations, bridge elevations and
landmark/source gaps are unchanged. No fictitious island, coastline, vegetation,
facade, central fill or driving connection is added to make the map look complete.
