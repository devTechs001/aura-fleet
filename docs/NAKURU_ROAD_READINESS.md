# Nakuru road construction: source-readiness audit

> **Historical diagnostic:** this audit describes the earlier major-road/corridor inputs before acquisition of the pinned Nakuru XML extract. Nakuru now has a [whole-extract source-city view](NAKURU_SOURCE_CITY_VIEW.md), not complete county coverage or a construction-ready/drivable network. The historical audit's input-specific findings and strict readiness gate remain unchanged.

This is the first road-network engineering slice after the county explorer.
It adds **diagnostics, not a constructed or drivable Nakuru road network**.
The complete city extract remains unavailable; its acquisition manifest is still
`awaiting-licensed-source`. No road, width, junction, terrain or connection has
been invented to get around that gate.

## What is implemented

`tools/audit_road_readiness.py` verifies the existing pinned Angani road/rail
layers and schema-2 corridor artifact, selects complete LineStrings intersecting
a 20 km circle around the catalog Nakuru origin, and produces:

- A deterministic, source/input-bound JSON audit, including original source
  coordinates, OSM IDs, source-row indexes, retained tags and local metre points.
- Exact-coordinate **contact** components and degree-one coordinates. No snap,
  rounding, intersection splits or proximity links. Shared coordinate values
  **are not shared OSM node IDs**, so these are not verified connected roads.
- Nearby degree-one coordinates within 100 m of another component's segments,
  for manual review only. Candidates do not become edges or proposed road links.
- Road/rail segment-pair plan intersections (including overlap candidates),
  without asserting an at-grade crossing, train operation or shared topology.
- Local source-part boundary/gap summaries for the Nairobi (`rift`), Kisumu
  (`western`) and Eldoret (`north-rift`) corridor studies. This does not establish
  any exact city/corridor seam or route.
- Tag-presence counts and explicit blockers for full source acquisition,
  source-node topology, legal routing, physical road surfaces, terrain/decks and
  independent geographic review.
- A self-contained HTML/SVG review with source lines coloured by diagnostic
  component, source-feature inspection, finding selection, layer controls and
  provenance. Review markers are points only: **no gap connector lines**.

Both `navigationReady` and `constructionReady` stay false; `geometryModified`
is false. This audit cannot certify construction readiness, even if every
coordinate falls in a single contact component or there are no candidates.
The existing simulator, county viewer and city acquisition states are unchanged.

## Reproduce offline

```sh
# Only initial acquisition uses network; omit --fetch thereafter:
python3 tools/acquire_major_roads.py --fetch
python3 tools/extract_corridors.py --check
python3 tools/audit_road_readiness.py --city nakuru
# Open data/generated/road_readiness/nakuru.html

# Verify both report content and current input/configuration binding:
python3 tools/audit_road_readiness.py --city nakuru --check-report

# Strict construction gate (expected exit 2 with this source):
python3 tools/audit_road_readiness.py --city nakuru --require-ready
```

Arguments `--radius-m` (100–50,000) and `--near-m` (>0–500) are authored diagnostic
thresholds, **not real road widths, accuracy tolerances or permission to snap**.
`--raw`, `--catalog`, `--corridors` and `--output` select local files. The tool
never downloads anything; missing inputs fail closed. `--require-ready` writes
the diagnostic report and then exits 2; together with `--check-report` it checks
without rewriting. `--check-report` rejects changed thresholds, source manifests,
city manifest/catalog entry, road/rail data, corridor data and report tampering.
The renderer uses text-safe source strings and does not require external assets.
Raw and generated data remain ignored; only tools, tests, manifests and docs
are versioned. Preserve ODbL attribution/derivative obligations before release.

## Actual pinned-source results — 2026-12-04

| Check | Result |
|---|---:|
| Major-road source features selected | 75 |
| Railway LineStrings selected | 54 |
| Road source segments retained | 396 |
| Exact coordinate values in selected road features | 397 |
| Coordinate-contact components (NOT verified networks) | 11 |
| Degree-one coordinates inside study circle | 16 |
| Nearby disconnected-fragment candidates, ≤100 m | 14 |
| Road/rail plan-intersection segment pairs | 9 |

| Corridor study | Parts intersecting circle | Local consecutive-part boundaries/gaps |
|---|---:|---:|
| Nairobi–Nakuru (`rift`) | 3 | 2 |
| Nakuru–Kisumu (`western`) | 5 | 4 |
| Nakuru–Eldoret (`north-rift`) | 5 | 4 |

These are **study counts, not new roads or verified junctions**. Some candidates
may refer to the same physical issue, opposite carriageways, legitimate road
ends, or geometry simplification. Crossing counts are per source segment pair,
not a count of distinct real level crossings. The same corridor fragment may
appear in multiple studies. No gap is bridged.

All 75 road features lack each of the audited tags: `lanes`, `width`, `oneway`,
`access`, `surface`, `bridge`, `tunnel`, `layer`, `maxheight`. Absence is unknown,
not a default value or proof of absence. Restrictions/source node identities,
DEM, deck elevations and completeness are also unavailable here.

## Source research refresh

GitHub API research on 2026-12-04:

| Query / candidate | Finding |
|---|---|
| Repository search `nakuru osm` | No repositories returned; not proof that no dataset exists anywhere |
| Code search `nakuru extension:osm` | No results returned |
| Code search `nakuru highway extension:geojson` | 52 results, mainly project inventories, coarse speed-zone lines and unrelated transit/POI data |
| Code search `nakuru building extension:geojson` | 56 results, many thematic POI/project features; no complete licensed node/way/building extract established |
| [`ru0ya/MyMa3/highway.geojson`](https://github.com/ru0ya/MyMa3/blob/main/highway.geojson) | Inspected candidate, NOT acquired into the pipeline: 335 features, mostly transit/highway-tagged stops/platforms; bounds approximately 36.633–37.064 E, 1.428–1.105 S (Nairobi area), not Nakuru. Repository code license unspecified. Never executed its application code. |
| `Arthur-Kamau/road-speed-ke` | Previously rejected coarse corridor/speed-zone source; not promoted |

The existing Geofabrik/HOT/HDX candidates remain unacquired because their download
hosts are outside the permitted network hosts. Existing Angani GeoJSON provides
major-feature context, not complete local streets or building footprints. Source
research results do not authorize filling missing geometry. See
[the Nakuru research notes](research/nakuru_world_research.md) and
[corridor research](research/rift_western_corridors.md).

## Method and safety limits

- Roads are selected by **segment/circle intersection**, including lines whose
  vertices are all outside the study circle. Entire source features are retained;
  no cropped endpoints are introduced. Component/segment totals may include the
  retained portions outside the circle. Degree-one, near-miss origin and plan
  intersection findings are restricted to the circle. A near-miss target may be
  just outside it. This is not a legal city boundary or completeness assertion.
- Exact source longitude/latitude tuples are graph keys. Duplicate reverse lines
  do not inflate branch degree. Within-feature source geometry is preserved.
  Road/road plan crossings are never auto-split into junctions. Shared source
  coordinate contacts still require original node IDs and grade review before
  use as runtime topology. The graph is never published as a runtime road graph.
- Local equirectangular metre projection is diagnostic only, not survey accuracy.
  Pair-test and input budgets fail explicitly instead of truncating results or
  silently certifying partially evaluated data. Point-only railway records are
  not converted into track geometry.
- SHA-256 checks bind reproducible bytes, not authenticity/current conditions.
  `inputSha256` covers parsed source data, manifests, the city entry, corridor
  artifact, algorithm version and thresholds; `contentSha256` covers the report
  excluding that hash field. Canonical JSON rejects nonfinite numbers.
- JSON is atomically replaced. The HTML is independently atomically replaced,
  not a transactional pair; reopen/check the JSON if interrupted between writes.
  The HTML has an embedded report and shows its hashes. It does not fetch live
  data, apply repairs or certify permissions.

## Validation and next construction gate

`python3 -m unittest discover -s tests -p 'test_*.py'` passes 131 tests in this
slice. An actual headless Chromium smoke loaded the self-contained report,
selected a finding, toggled rail display and checked 390 px mobile layout without
horizontal overflow or page errors. Screenshots remain local ignored artifacts.
These checks validate implementation, not geography. The synthetic tests cover near endpoints that must not snap, road/road and road/rail crossings,
coordinate-only contact semantics, preserved source vertices, out-of-window
endpoints, duplicate reverse lines, missing source IDs/tags, invalid coordinates,
budgets, deterministic fingerprints, stale/tampered report rejection, corridor
part-boundary evidence and HTML/JavaScript text safety.

**Next required input:** a licensed, pinned Nakuru OSM extract retaining complete
ways/nodes/restriction relations and corridor overlaps. Then run the existing
compiler/world audit and compare actual source-node topology with these review
candidates. Only after source-node/access/grade validation should we construct
width-aware road/junction surfaces and collision geometry. A licensed DEM and
independent bridge/tunnel/rail-deck review remain separate gates.

## Follow-up: candidate acceptance remains blocked

[Detailed candidate review](research/nakuru_road_candidates.md) records immutable
pins/hashes and the reasons no new city source was accepted. The new
`inspect_road_candidate.py` offline CSV inspector checked a tiny central Nakuru
sample: 98 directed/repeated edge rows, 64 distinct undirected coordinate
sequences, 29 opaque way-ID cells, no original junction-node IDs. Some lane and
one-way cells exist in this **separate unadopted sample**; this does not change
the 0/75 tag result for the pinned major-road audit above. No sample is joined to
that audit's geometry. Raw candidates and the generated JSON remain ignored.

Ten additional synthetic tests cover candidate hashes, malformed CSV/WKT,
nonfinite/out-of-range coordinates, resource budgets, unmerged near/reverse
geometry, missing tags, output confinement and the permanent research-only
status. Full Python suite now passes **141 tests**. Licence, full coverage,
source-node topology and terrain are still unresolved gates.
