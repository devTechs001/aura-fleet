# Large local OSM XML / gzip ingestion

## User request and current evidence

Prioritize retaining the full Nakuru BBBike extract rather than shrinking city
coverage. The user reports `nakuru.osm.gz` (~15 MB), expanding to ~205–206 MB XML.
Neither file has been attached to this workspace, so no real Nakuru import,
coverage validation or new geography can be claimed yet.

The existing offline importer reads the whole file, builds a full XML tree, and
refuses XML over 64 MiB. Simply raising that limit would retain both a large byte
buffer and XML DOM in addition to all compiler dictionaries and output geometry.

## Implementation plan

- Replace the whole-document parser with standard-library event parsing; discard
  XML events after copying the required OSM node/way/relation values. Compiler
  dictionaries and world output remain proportional to the source data: this is
  not a constant-memory world compiler or a disk-backed national GIS database.
- Detect gzip by signature, stream decompression, validate its trailer, and apply
  a hard decompressed-byte budget. Default 512 MiB accommodates the reported file.
  Keep explicit input-size, record/reference/tag/depth safety budgets; errors are
  actionable, not silently clipped roads or omitted source records.
- Reject DTD/entity declarations at the XML parser level, including encodings and
  chunk boundaries; never resolve external entities or make network requests.
- Preserve the existing XML SHA-256 meaning and exact small-XML fixture output.
  Record compressed-file provenance separately when gzip is used. Retain source
  node identity, complete-way checks, restrictions, unknown heights and the 30 km
  local-coordinate radius. File-size support must not remove geometry safeguards.
- Support unknown snapshot dates explicitly rather than inventing a BBBike date.
  Use atomic streaming JSON serialization so a failed import cannot overwrite an
  existing world with a partial result. No automatically pinned Nakuru manifest.

## Validation plan

Raw/gzip parity, compressed and XML hashes, exact existing fixture compatibility,
stream-bounded reads, a generated >206 MB XML/gzip regression, safety limits,
encoded/chunk-split DTDs, duplicate IDs, malformed/truncated/corrupt XML/gzip,
late failures preserving existing output, full world/acquisition regressions.
Large test files stay temporary/ignored; no bulk extract is committed. The Arena
attachment uploader is a separate service and cannot be fixed by this importer.

## Implementation and observed results

- `read_osm` now uses standard-library Expat callbacks, retaining compiler
  dictionaries but no XML DOM/full input buffer. Input and XML bytes are hashed
  while consumed. Gzip is signature-detected, including concatenated members;
  trailers/CRC are checked. Encoded/chunk-split DTDs and declarations are rejected
  through parser handlers, not a brittle byte substring search.
- Default input/decompressed budgets: **512 MiB each**, explicit CLI overrides up
  to **1,024 MiB**. CLI record/reference limits: 3 million OSM records, 12 million
  references total, 100,000 references per record, 1,024 tags per record, 64 XML
  levels and 20 million XML elements. These are safety limits, not benchmarks.
- Existing plain XML world schema/compiler version and output are retained.
  `geo.source.sha256` is still the XML-byte digest. Gzip additionally records its
  own compressed digest and both byte counts. Duplicate relation IDs now fail
  explicitly, matching existing duplicate node/way rejection.
- `--source-date unknown` writes JSON null; no invented date from file creation
  or download time. `write_world` uses `json.dump` into a temporary in the output
  directory followed by atomic replacement. Source path reuse is refused.
- **15 new ingestion tests PASS**, included by existing CI unittest discovery.
  Generated **208+ MiB XML** and matching gzip both compile under default budgets;
  the large gzip also passes the real CLI. The large test uses synthetic XML
  padding, **not a real city or representative record-density benchmark**.
  Observed tracemalloc Python peaks: 285,988 bytes plain / 491,350 bytes gzip for
  that small-record/padded case. Native XML/zlib allocations and process RSS are
  not measured, and real retained record/output memory will be much higher.
- Separate **50,000-node gzip** test retains an early way referencing the final
  node and compiles both directions. Other tests cover exact byte boundaries,
  expansion overflow, all record budgets, hashes, gzip concatenation, UTF-8/16
  DTD rejection with 7-byte reads, Unicode/escaped tags, duplicate IDs, malformed
  XML/PBF, gzip CRC/truncation, unknown date, raw/gzip graph parity and late
  serialization/filesystem failures preserving previous output and cleaning temps.
- Full Python suite after acquiring existing pinned Nairobi/Mombasa inputs:
  **385 tests, PASS with 1 optional raw-park test skipped** (fixture absent).
  The original committed small-world fixture remains exactly equal.
- Additional direct comparison against the base branch's original compiler on
  the *same* plain XML inputs: **exact full-world object equality** for Nairobi
  (2,128 lanes / 1,203 pre-presentation building prisms) and Mombasa
  (4,307 lanes / 3,498 building prisms). Final presentation supplements are not
  part of these direct compiler counts. No changes to source manifests, scenario
  geometry, rendering, approved Sameer, topology policy or geographic radius.

## Handoff / limits

The user's exact BBBike archive has transferred through their GitHub data
repository: 15,090,803 compressed bytes / 206,289,104 XML bytes, fully parsed.
The direct runtime import fails the retained geographic-radius check, not size.
See [hashes, counts and spatial blocker](nakuru_bbbike_transfer.md).

A separate [source-preserving local-cell workflow](nakuru_local_cells.md) now
builds and independently verifies the **full** source as 11 bounded construction
cells. Every one of the 875,317 original edges is retained; no radius override,
reduced bounds or source filtering. All source relations remain intact in the
catalog, with missing referenced objects explicitly inventoried. This pack is
not runtime worlds, completed restriction validation or connected/drivable
Nakuru. The runtime compiler still needs reviewed local-cell integration;
construction/navigation readiness remains false. Original source, provenance,
OSM attribution and ODbL obligations remain authoritative.
