# Nakuru road bend finish — Nairobi PR steps reviewed first

## Pull-request review

The user's request was to read the Nairobi road-construction steps in the earlier pull requests before continuing Nakuru. The review covered:

- [PR #73](https://github.com/devTechs001/aura-fleet/pull/73): source traces and independently inspectable construction studies, with unverified connections kept separate. Its authored corridor/Sameer scene is historical and superseded by the current source-baseline policy; it is not restored here.
- [PR #99](https://github.com/devTechs001/aura-fleet/pull/99), especially `docs/research/nairobi_roadwork_35.md`: preserve complete original node sequences and tags, do not move/narrow source roads to force clearance, keep unknown materials unknown, check known obstacles, and leave grades/gaps/structures deferred. That small-input whole-strip acceptance result must not be misrepresented as clearance certification for today's much larger Nakuru source pack.
- [PR #112](https://github.com/devTechs001/aura-fleet/pull/112), changed-file list and `docs/research/nairobi_road_finish_44.md`: common metric projection avoids directional/repeating strip texture seams; restrained pavement relief and edge treatment are artistic, not surveyed condition. The PR body discusses unrelated gait/coach work, so road decisions were taken from the road-specific files/ledger rather than that body.
- [PR #121](https://github.com/devTechs001/aura-fleet/pull/121): the uploaded-source baseline supersedes earlier guessed/partial Nairobi scenes. Keep source geometry and labelled visual estimates separate; unresolved grades and unsupported relations remain deferred.
- [PR #124](https://github.com/devTechs001/aura-fleet/pull/124): construction tags and old map notes are review evidence, not current worksite status. Only exact eligible fragments receive source-review overlays; bridges stay camera-only.
- [PR #126](https://github.com/devTechs001/aura-fleet/pull/126): whole-map search remains bound to the exact source manifest and original source-way IDs; same-name ways are not joined.

No external application code/assets, guessed flyovers, old scene geometry or infrastructure were copied into Nakuru.

## What this pass changes

**Roads → Rounded bend finish · visual estimate** adds optional outer surface fans at internal bends of a single already-rendered source fragment. It is on initially for the new Nakuru study; other cities retain their previous per-edge surfaces by default. Turning it off restores the original road buffers and materials.

- Existing edge ribbons are retained unchanged, including centerlines, compiled widths, original source node intervals and per-surface classification.
- Each new fan is centered at an original internal source vertex, stays within half the compiled road width, uses at most 12 small triangles, and has consistently upward-facing normals. It rounds the display footprint at the outer corner, not the source centerline.
- No fills are generated between different ways or across tile-fragment endpoints, even if they share a way ID. Known same-tile shared-node junctions and repeated nodes are excluded; no junction discs, roundabouts or road links are invented.
- Zero-length segments, near-reversals, turns over 170 degrees and very short adjacent segments do not receive a fill. There are no unlimited miters/spikes, centerline resampling, width shrinking, recentering or retries to force a pass.
- A spatial guard checks new candidate fan polygons against source building footprints, mapped water polygons and mapped tree crown squares in that tile. Candidates intersecting those guards are withheld while the original source road display is retained. Tree crowns use the same bounded tagged/default visual diameter as the mapped-tree symbols; they are not measured clearance envelopes.
- **This is not a complete obstacle/clearance audit.** Neighbor-owned polygons, missing relations, unmapped obstacles, legal widths and engineering clearances remain unresolved. The control and status text explicitly identify the same-tile scope and estimates.
- Finished road materials use common metric world projection so their procedural grain/joints do not restart along individual road pieces or tile frames. Original unknown/concrete/paved/path classifications remain intact. No photographic textures, invented pavement repairs, lane paint or normal/displacement height maps are introduced.

The source index, archive, catalog, model tiles, widths, road graph and readiness flags are unchanged. These remain flat mesh surfaces at the existing illustrative display datum. Physical thickness, terrain-following grade, bridge decks, ramps, supports, kerbs/drainage and navigation are not implemented by this finish.

## Implementation and resource ownership

`roadBuffers()` remains the exact old per-edge generator. The separate `roadBendBuffers()` function appends explicitly estimated fan geometry and returns guard/fallback statistics. It never mutates a source tile. The viewer still batches by material family, reuses one bounded shared material set per mode and disposes the replaced road geometries on each toggle. Trees, buildings, mapped detail geometries and original centerline inspection outlines are not rebuilt by the switch.

`surfaceMaterial(..., {worldProjected: true})` is opt-in; its shader program key is isolated from the original local-projection mode. Existing source-viewer asset fingerprinting versions the changed materials, details dependency and viewer entry without changing source-model receipts.

## Checks and observations

```sh
node tests/source_road_bends_tests.mjs
node tests/source_environment_tests.mjs
node tests/source_city_materials_tests.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
python3 tools/build_nakuru_source_view.py --check
# With the actual Nakuru preview and browser dependency paths configured:
node tests/source_road_bends_browser_smoke.cjs
node tests/nakuru_source_view_browser_smoke.cjs
```

- Pure tests cover unchanged original ribbon arrays, source immutability, left/right turns, bounded width/radius, upward winding, obstacle containment/edge crossings, shared-node junctions, disconnected ways, fragment boundaries, straight/duplicate/short/reversal fallbacks and isolated metric shader modes.
- Real WebGL top-down fixture: all **5,888 original red road pixels** retained, **zero removed original road pixels**, and **199 added outer-bend road pixels**. The synthetic fixture verifies rendering, not geographic correctness.
- Actual Nakuru browser: mode toggles restore/reapply without changing the source manifest, loaded building count or tile set. After warming both shared material families, three off/on cycles retained **129 geometries and 22 programs** in the tested CBD view; these are test-view counts, not a universal GPU/FPS guarantee.
- The tested CBD tile set displayed 5,447 illustrative fans. This is a loaded-view observation, not a citywide count or claim that all road edges have been reconstructed.
- Mobile layout and material shaders passed with no browser/GLSL errors. Screenshots/audit remain ignored under `data/generated/nakuru-road-bends/`.
- Python suite: **452 passed, five skipped**. The original exact-vertex environment test still passes for the unchanged default road generator.

Nakuru's separate 24-way grade review and zero construction-tagged highway-way count are unaffected. None of those deferred ways receives a flat road or a bend fan.
