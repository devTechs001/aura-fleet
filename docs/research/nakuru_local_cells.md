# Full Nakuru extract: source-preserving local cell pack

## Plan before implementation

The acquired XML parses, but three complete ways extend beyond the original
30 km local-world radius. Keep the full archive and all source records. Do not
raise the geographic bound, delete extended ways, or fabricate road connections.

Create a deterministic, offline construction-input pack, NOT a simulation world:

- Full node/way/relation catalogs retain source IDs, tags, node order and member
  roles. Original archive/hash remains the metadata authority; editing attributes
  not consumed by the existing XML reader are not newly claimed as retained in
  the normalized catalogs.
- Assign nodes to a nominal metric grid in a double-precision source frame.
  Assign each existing way edge exactly once, by midpoint, to a local cell.
  Group contiguous runs of edges from the same way/cell. Split only at existing
  nodes; never interpolate, simplify, close, reorder or snap geometry.
- Each fragment retains original way ID and inclusive node-index range. Original
  closed rings remain whole in the source catalog; split render fragments must
  never be extruded as new closed building/landcover polygons.
- Compute a geographic origin for each cell and independently enforce the same
  30 km local radius on every owned node and fragment endpoint. A very long edge
  that cannot fit is an error, not permission to insert a new node.
- Shared geometry node IDs across cells are recorded for later engineering;
  this is not turn permission, a routing link, elevation or grade separation.
  Relations crossing/missing members are preserved, not silently ignored or
  translated into guessed restrictions. Navigation/construction readiness false.
- Build into a temporary sibling directory and publish only after verifying
  record/edge coverage and file hashes; preserve an existing pack on failure.
  All generated geometry remains ignored. Compact source receipts/docs/tests only
  are committed. No automatic Nairobi replacement or intercity-route promotion.

Validation: synthetic multi-cell edge/ring/relation reconstruction, exact source
record coverage, coordinate inverse checks, seams, deterministic gzip/raw parity,
long-edge/missing-node rejection and failure-safe publication. Then run on the
actual pinned Nakuru archive and record observed counts/radii and remaining gates.

## Implemented and measured

`tools/partition_osm_cells.py` implements the above construction-input format.
It reuses the bounded streaming XML/gzip reader and checks the pinned compressed
hash, XML hash, byte count and record counts before building. Memory still scales
with source dictionaries and partition indexes; this is not constant-memory or
country-scale certification. At most 4,096 cells are allowed; budget failures
reject the build rather than dropping records.

The full unchanged archive at maps-data commit
`b77d139402c07478f64ae7834c24e3e8b9c76953` was built with a nominal 20 km grid,
then independently checked from the serialized files using `--check`:

| Observation | Result |
| --- | ---: |
| Local cells | 11 |
| Source nodes / exactly-once owned nodes | 877,192 / 877,192 |
| Full catalog ways / relations | 174,899 / 183 |
| Source edges / reconstructed fragment edges | 875,317 / 875,317 |
| Contiguous way fragments | 175,524 |
| Ways without edges (still retained if present) | 0 |
| Geometry nodes shared by fragment cells | 741 |
| Largest local radius | 14,253.432085743714 m |
| Unresolved relation members (explicit catalog) | 3,051 |
| Independent serialized verification | PASS |
| Construction / navigation readiness | false / false |

Final generated pack: `data/generated/nakuru_cells_v1/` (roughly 201 MB, ignored).
Index SHA-256:
`dc37067547ccd25bcde3fe77bc1701a802dcf51552986313e7293d9b2f764460`.
The first exploratory pack is separate at `data/generated/nakuru_cells/`;
`nakuru_cells_v1` is the final immutable-source-receipt build recorded here.
No source geometry was discarded and the runtime compiler's 30 km bound is
unchanged. Cell footprints are nominal ownership buckets, not clipping boxes;
existing edge endpoints may extend outside those boxes, subject to the bound.

The checker validates inventory/hashes, catalog counts, node ownership, exact
edge-index reconstruction, local coordinates and radius, midpoint ownership,
shared geometry and missing-member catalogs, and false readiness flags. This
checks internal conservation/integrity, not adversarial provenance authenticity:
a maliciously rewritten catalog plus matching rewritten hashes is not equivalent
to comparison against the original pinned archive. Preserve that archive and
source receipt; source hashes identify it independently. Normalized catalogs do
not retain ignored XML editing attributes or original XML formatting.

## Relation-closure audit

All 183 relations and their original ordered members/roles remain in the catalog.
The archive itself lacks some referenced objects:

| Relation type | Source relations | Affected relations | Missing members |
| --- | ---: | ---: | ---: |
| boundary | 60 | 40 | 775 (663 ways, 4 nodes, 108 relations) |
| route | 6 | 6 | 2,274 ways |
| multipolygon | 114 | 0 | 0 |
| site | 3 | 1 | 2 ways |

Do not close incomplete boundaries/sites or advertise complete routes. Zero
missing multipolygon members is only member closure, not validated ring topology.
There are **no `type=restriction` relations** in this extract. That is not proof
that turns are unrestricted or that routing coverage is complete. The runtime
compiler did not reach restriction validation; this pack does not compile it.

## Reproduce without another extract request

If the ignored raw archive is absent, retrieve the same pinned GitHub object:

```sh
mkdir -p data/raw
# Use a temporary path; a successful build below also checks both hashes/counts.
gh api -H 'Accept: application/vnd.github.raw+json' \
  'repos/devTechs001/maps-data/contents/nakuru.osm.gz?ref=b77d139402c07478f64ae7834c24e3e8b9c76953' \
  > data/raw/nakuru.osm.gz.part
# Expected: 079e398d89bda54068cf1a0379c65c3074e8d5f13984ad53e89d769c73051b25
sha256sum data/raw/nakuru.osm.gz.part
# After checking the hash, keep the full original as data/raw/nakuru.osm.gz.
```

Build into a **new** directory (existing packs are deliberately never overwritten):

```sh
python tools/partition_osm_cells.py data/raw/nakuru.osm.gz \
  --source-manifest data/sources/nakuru_bbbike.json \
  --output data/generated/nakuru_cells_v1
python tools/partition_osm_cells.py --check --output data/generated/nakuru_cells_v1
python -m unittest discover -s tests -p 'test_osm_cells.py' -v
```

Nine new synthetic tests pass: full semantic catalogs, source-edge reconstruction,
closed-ring retention, via-way/member roles, coincident distinct node IDs,
isolated nodes, deterministic gzip/plain parity, receipt mismatch, malformed
geometry/grid/cell budgets, failed staging/publication cleanup, refusal to replace
an existing pack, checksum corruption, rehashed duplicate edges/path traversal,
readiness refusal and the check CLI. Full Python discovery: **394 tests, PASS,
11 optional raw-source reproduction tests skipped** because those separately
acquired Nairobi/Mombasa/park inputs were absent in this workspace.

## Next engineering gates

1. Consume whole source catalogs for building/landcover/relation topology; never
   interpret a split ring fragment as a new polygon.
2. Compile local runtime geometry without sending the entire source through one
   local frame, keeping source IDs and validated global/local transforms.
3. Define cross-cell continuity by source identities and explicit topology,
   preserving one-way/access/grade/restriction semantics. Shared geometry IDs
   alone confer neither a legal connection nor a legal turn.
4. Resolve or explicitly gate incomplete relations; validate restriction coverage,
   terrain/elevation, junctions and clearances before any navigation promotion.
5. Only then integrate a reviewed Nakuru world. No changes in this step to Nairobi,
   Mombasa, approved Sameer, rendering, or intercity drive connectivity.

Retain © OpenStreetMap contributors attribution and applicable ODbL obligations
with any distributed source/derived database. Snapshot date remains unknown;
GitHub mirror license metadata is not a waiver of upstream data obligations.
