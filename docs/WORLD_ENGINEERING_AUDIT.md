# Source-world engineering audit

Delivered 3 December 2026. This is a deterministic **offline plan-view diagnostic**,
not a legal routing engine, clearance survey, safety approval or automatic repair.
It turns source-world risks into a review queue before traffic/physics authoring.

## Run and inspect

The pinned Nairobi acquisition now attaches `geo.audit` automatically:

```sh
python3 tools/acquire_nairobi_draft.py --fetch
AURA_WORLD_FILE="$PWD/data/generated/nairobi_cbd_source_draft.json" ./build/aura_web_preview
# Open /survey in the preview: Engineering audit, then select a finding.
```

For another compiled source world (the compiler itself does not silently audit
or change its output):

```sh
python3 tools/audit_world.py tests/fixtures/osm_local.json \
  --report data/generated/fixture_audit.json \
  --annotated-world data/generated/fixture_audited.json --fail-on-errors
python3 tools/audit_world.py data/generated/fixture_audited.json \
  --check-report data/generated/fixture_audit.json
```

Open the annotated JSON with the inspector's file picker. Toggle audit markers,
filter severity, and select a finding to center its location and inspect source
IDs, runtime lane indices and details. Nonspatial findings remain in the list.
The list shows at most 200 findings at once; filtering exposes the smaller
severity queues. Map markers show all located attached findings.

Reports carry a SHA-256 over canonical sorted JSON of the entire input except
`geo.audit`. Annotation does not change that fingerprint. Re-run the CLI check
after edits; a mismatch exits 1. This binds a report to input, **not to real-world
truth or an authenticated reviewer**. The browser labels attached reports as
unverified: it does not independently check their fingerprint. Do not reuse a
stale attached report after editing a world. The audit never changes geometry,
permissions, signal timings, barriers or `geo.validation` readiness claims.

## Checks and deliberate limits

- `next` values are runtime vector indices, **not authored lane IDs**. Check
  dangling links, invalid target geometry, endpoint gaps (>2 cm), different source
  node identities and layer transitions. Dead ends are informational: extraction
  boundaries and real cul-de-sacs are not automatically errors.
- Deduplicate forward/reverse physical source paths. Spatially index their
  segments and inspect crossings/positive collinear overlaps, including
  self-crossings. Shared source-node endpoints are not disconnected crossings.
  Bridge/tunnel/layer context distinguishes tagged grade-separated crossings;
  it does not measure clearance or license a new connection.
- Intersect source road **centerlines** with accepted runtime source building
  rings, including concave cut-outs. These are review candidates, not proof of
  a collision: overhangs, missing heights and stale/misplaced features need
  independent checking. Full-width/swept vehicle clearance is **not** checked.
- Associate source node signals, crossings, stop/give-way, traffic calming,
  barriers and restrictive node access by node identity, never proximity.
  Imported tags are not runtime enforcement or authored signal programs.
- Surface unknown snapshot dates and explicitly missing restriction relations.
  Paths without complete source node provenance are explicitly excluded from
  crossing/building checks. Missing polygons/relations cannot be reconstructed.
- Bound file size (CLI 32 MiB), path/point/building counts, spatial-cell coverage
  and pair tests. Budget exhaustion fails without producing a partial report.
  Clip large worlds into cells rather than dropping findings silently.

CLI exits: 0 on completion, 1 on structural errors with `--fail-on-errors` or a
fingerprint mismatch, 2 on invalid input/tool failure. Review findings alone do
not fail the structural gate. `navigationReady` is always false in the report.
No findings is not proof of safe/legal/complete geometry.

## Pinned Nairobi mirror result

Input: the same pinned mirror described in [Nairobi source draft](NAIROBI_SOURCE_DRAFT.md),
not a new OSM snapshot. Reproduced locally on 3 December 2026:

| Diagnostic | Count |
|---|---:|
| Structural errors detected | 0 |
| Review findings | 89 |
| Informational findings | 180 |
| Road/building plan overlaps | 23 |
| Source barrier nodes needing mechanics/access review | 15 |
| Source traffic-control nodes needing authoring | 22 |
| Restrictive source access nodes | 1 |
| Layer transitions needing deck/ramp review | 26 |
| Unknown snapshot / missing restriction-relations caveats | 2 |
| Tagged grade-separated crossings | 11 |
| Directed dead ends | 169 |

No untagged disconnected crossings were detected in this input by these checks;
that does **not** establish topology completeness. Counts are diagnostic findings,
not unique faulty sites or independently confirmed map errors. The audit examined
1,109 deduplicated source paths / 3,050 segments with 42,768 candidate pair tests.
Its input fingerprint was
`1f78035ce09feabbd8988fe1a7f52840a12c492341e72b1d559760fb4f79bba2`.

Example review candidate: source building `way/125336234`, runtime lane indices
1618/1619, local E −747.454 / N −413.801 m. It must be reviewed against independent
geometry/vertical data, not automatically deleted or rerouted around.
Generated annotated worlds and reports remain under ignored `data/generated/`.

## Runtime guardrails and validation

`RoadNetwork::build` now rejects mismatched XY arrays, non-finite/out-of-range
coordinates, collapsed roads, non-finite width/friction/speed, invalid light
cycles and invalid stop parameters. It bounds authored path lengths and total
resampling stations before costly resampling. Real 14 cm control links remain
accepted. JSON lane points must contain exactly X and Y.

Validation: **240 C++ tests / 38 tooling tests**, 2/2 CTest targets passed;
CLI determinism remained `b40816dfca919c63` in both runs. New synthetic tests
exercise crossings/grade tags/self-crossings/overlaps, reverse deduplication,
concave building clearance, node identity, stale fingerprints, CLI statuses,
budgets and runtime rejection. Actual inspector script tests exercise loading,
selection, safe text insertion, severity filtering and bounded lists with DOM /
canvas stubs. HTTP confirmed the served world contains the audit and `/survey`
serves its inspector. These are not GPU or independent geographic QA.

Next construction gates remain: obtain reviewed complete Nairobi/Mombasa sources
and relations, review the flagged sites, acquire licensed terrain/elevation,
author road decks/junctions and controls, then validate driving clearance before
traffic expansion. Authentic assets/audio and full 3D collision remain separate
unfinished work.

### Subsequent lighting configuration

[Geographic sunlight](GEOGRAPHIC_SUNLIGHT.md) adds explicit scenario settings to
the Nairobi acquisition. They do not change the 89 review / 180 info findings,
but they **do** change the input fingerprint: regenerate/check reports for the
new world instead of reusing the pre-sunlight fingerprint recorded above.
The scenario date must not be mistaken for the still-unknown source map date.
