# Mombasa Road corridor landmark studies

Implemented 2026-12-04 in the actual `/nairobi-map/` source-map renderer, continuing the [CBD studies](nairobi_cbd_meeting_points.md). Scope: Parkside/Airtel, Sameer Business Park, Panari, Nextgen, and Ole-Sereni/Emara. JKIA/Syokimau, Thika Road and Industrial Area are not added by this pass.

## Source decisions

Pasted coordinates are research hints, not placement controls. The retained catalog and checksum-bound canonical tiles remain geometry authority. No business ratings, current tenants, opening status, hotel star ratings or marketing floor areas become geometry or live claims.

| Place | Retained identity and envelope | Treatment / limitations |
|---|---|---|
| Airtel Centre / Parkside Towers | relation/21209370, outline way/1589749372, parts way/1548466202 (3 tagged levels) and way/1548466192 (11 tagged levels) | Relation membership is exact-checked. Add only the two source parts to the render sidecar: 9.6 m podium and 35.2 m tower, **inferred at 3.2 m per tagged level**. Pale structural bands, dark glass and restrained inward-set piers. The tower's contained, occluded base is not rendered twice; raw minHeightM remains zero. Do not also extrude the outline. |
| Sameer Business Park | Named **commercial landuse parcel** way/895826899; five canonical building ways /895824926, /895824927, /895826183, /895826184, /895826185 | Five separate source footprints, each height=12 m and 4 tagged levels. Verify every candidate footprint against the parcel boundary (segment sampling at <=0.5 m), not just an approximate point/radius. Pale frames, showroom-like glazing and four-level rhythm. The parcel gets only a campus camera view, never a solid mass. Containment is not an explicit source building relation or proof of tenants/ownership. The nearby YANA centre and warehouses are not silently substituted for the five blocks. |
| Panari Sky Centre | Canonical way/663146547, building=hotel, **default inferred 9.6 m**, no source level/height tags | Cool glazing, pale piers and cap bands inside the unchanged source plan. The user's 11-storey claim and secondary listings' 12 floors are not silently imposed on the retained model. This is an intentionally incomplete elevation study, not a realistic-height reconstruction. No invented ice rink or rooftop equipment geometry. |
| Nextgen Shopping Mall | Canonical way/456321428, exact source name `NexGen Mall`, shop=mall, 9 tagged levels, **inferred 28.8 m** | Muted pale facade, broad lower glazing and banded upper bays. Search accepts Nextgen / Next Gen / Nexgen without renaming source records. Name-only way/1101875112 is not a building footprint. A nearby unnamed nine-level block is not automatically annexed to the mall. |
| Emara component | relation/19000643 includes way/1228202050, building:part=yes, 12 tagged levels, glass and #4C7799 source facade tags | Separate 38.4 m inferred blue-glass source mass, fine piers and restrained cap bands. The source relation name is retained in inspection; branding is not applied indiscriminately to every member. No invented rooftop pool or lounge floor plan. |
| Lower Ole-Sereni wing | Same relation includes way/150473477, building:part=yes, 5 tagged levels, hipped roof / warm roof-colour tags | Separate 16 m inferred warm facade with dark bays and warm cap treatment. Menu says **mapped lower wing**. Reference suggests the older hotel, but the source does not provide a separate hotel relation. Roof pitch is not reconstructed: inspection explicitly calls the flat roof an estimate. No claim that the tagged five levels are a measured hotel height. |
| Other hotel components | Relation outers way/1549028609, /1378264234, /1378264232 | Render three separate verified building plans at default **inferred 9.6 m**. Neutral contextual masses, not three invented Emara towers. Exact five-outer relation membership checked. |

Parkside source vertex mean is approximately (-1.32478, 36.84887), about 700 m from the pasted longitude. Neither the source outline nor its parts is shifted to the pasted pin. The hotel relation spans the mapped old/new components around longitudes 36.845–36.847; the brief's common pin is not used to merge them.

**Seven canonical building studies + seven source relation-part records** are added. The optional sidecar now holds 12 landmark records total (the previous KICC/Parliament five plus these seven), 63 reviewed roundabout cycles and one camera-only campus view. Panari, NexGen and Sameer remain in canonical tiles only; they are not duplicated in the sidecar. Canonical manifest, receipts, catalog, tile geometry, height values, source names and model counts are unchanged.

## References and evidence boundary

- [Airtel Africa offices](https://www.airtel.africa/our-offices-1), fetched: Airtel Networks Kenya Limited at Parkside Towers, Mombasa Road. This establishes the Kenya office identity, not Airtel Africa group headquarters or a surveyed footprint.
- [Sameer Group business park](https://sameer-group.com/real-estate/business-park/), fetched: five blocks, separate showroom/office entrances and transparent-glass showrooms; marketing mentions up to seven floors. This informs glazing character only; source four-level/12 m records are retained. An unrelated gambling link in the fetched page was ignored and not followed.
- [Sameer Africa business park](https://new.sameerafrica.com/sectors/retail-hospitality/business-park/), search excerpt: five blocks, 8.8 acres and Mombasa Road frontage. Area is not used to generate footprints.
- [Panari Hotel Nairobi](https://www.panarihotels.com/hotel-nairobi/), fetched: hotel, dining, shopping, cinema and park-view context. No surveyed facade elevation or authoritative building-height figure supplied. Secondary meeting-venue listings conflict with the pasted floor count, so neither replaces source height.
- [GS1 Kenya directory](https://www.gs1.org/locations/kenya), search excerpt: fifth-floor Nextgen Mall office address on Mombasa Road. Supports mixed-use office context, not the identity of adjacent footprints.
- [Nextgen mixed-use development article, 2017](https://crossover.co.ke/2017/03/27/nextgen-mall-work-live-shop/), search excerpt: retail, office and residential development. Old tenant names are not copied as current occupants.
- [Emara official site](https://emara.ole-sereni.com/), fetched: modern hotel, park views, floor-to-ceiling windows and rooftop lounge/pool. Only broad glazing character is used; it does not locate those amenities within the retained plans.
- [Expert Africa, Ole-Sereni in detail](https://www.expertafrica.com/kenya/nairobi/ole-sereni/in-detail), search excerpt with older dated account: original long, lower hotel and glass-fronted park-facing areas, with newer development then underway. Helps avoid treating every component as the newer tower; not a current-state or measured-building survey.

No external photos, logos or business contact details are redistributed. These are source-envelope facade studies, not photogrammetry or surveyed architectural replicas.

## Implementation

`tools/source_corridor_landmarks.mjs` isolates canonical ID/tag gates, relation-part gates, search aliases and eight facade families. `build_source_city_polish.py` checks the exact Parkside and hotel relation membership and derives the seven additional parts from original node sequences. Sameer parcel containment is checked before offering its campus view. A changed relation, missing source part, changed level/building tags or escaped campus building fails the sidecar build rather than guessing.

All authored geometry stays inside each retained horizontal footprint and below/equal to its retained maximum height. Piers are inset with full-radius edge clearance; no external balconies, arbitrary signs, pools, entrance stairs or new roads are added. Parkside's podium split changes only the occluded rendered bottom, with matching sibling identity, common frame, containment and height checks; it never edits source min-height. Shader openings/bays are illustrative dimensions, not counted surveyed windows. The architecture toggle reuses existing fallback batches; no citywide rebuilding per click. Source parts absent from canonical tiles are optional studies and disappear with that switch, as with KICC/Parliament.

`Sky → Landmark studies` offers Parkside, Panari, NexGen, Emara, the lower hotel wing and the Sameer campus. Explore search supports Airtel Centre, Panari Hotel, Nextgen, Sameer, Ole Sereni and Emara. Source-part focus now uses the same loading, inspection and outline flow as canonical buildings; aliases do not modify labels or source identity. Compound focus clears individual building selection and explains the parcel-only camera. OTC remains reference-only.

Both CBD and corridor helper modules are content-addressed; their rewritten parent and final viewer URL change with either dependency. Unversioned helper aliases are kept for optional browser tests. Geometry is tile-owned and disposed on unload. Nothing here is collision, access, routing, current-operation or navigation evidence.

## Reproduction

```sh
node tests/source_corridor_landmarks_tests.mjs
node tests/source_cbd_landmarks_tests.mjs
node tests/source_city_polish_tests.mjs
python3 -m unittest discover -s tests -p test_source_city_polish.py -v
python3 -m unittest discover -s tests -p test_city_preview_cache.py -v
python3 tools/build_nairobi_source_view.py --check --three-dir /path/to/three

# Optional real-pack browser audit; requires the staged Nairobi preview:
AURA_PLAYWRIGHT_MODULE=/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/source_corridor_landmarks_browser_smoke.cjs
```

Unit regressions cover canonical/part gates, wrong city/tags/parent rejection, no outline/parcel/POI substitution, source immutability, full vertex plan/height containment, geometry disposal, aliases, stale/malformed sidecars, podium split and deterministic derivation. Python fixtures also check changed relation membership, escaped Sameer building rejection and a concave-boundary shortcut. Cache regression changes each helper independently and verifies transitive URL invalidation.

Initial actual-pack browser audit passed: **14 source envelopes**, five individually selected camera views plus the Sameer campus view, all six search families with completed inspectors, source height maxima, Parkside podium split, stable warmed toggle geometry counts, unchanged manifest, mobile overflow and no page/console/GLSL errors. Ignored artifacts: `data/generated/source-corridor-landmarks/{audit.json,parkside.png,panari.png,nextgen.png,emara.png,ole-sereni.png,sameer.png}`.

### Full regression and integrity result

- Python discovery: **512 tests, OK (14 optional-dependency skips)**.
- Corridor, CBD and visual-polish JavaScript identity/geometry regressions passed; preview-cache tests verify both helper dependency chains.
- Canonical `build_nairobi_source_view.py --check` completed successfully with the staged Three dependency.
- Independently recomputed SHA256/byte counts match the pins for the manifest, verification report, source catalog and **all 698 tiles**, source commit `3f0f87677e6a195b5035346560db4a4c9519d989`.
- `git diff --check` is clean. Artifacts remain ignored; no generated map data or screenshots are added to Git.
- Final sequential actual-pack CBD **and** corridor browser regressions both passed after staging: no console/page/GLSL errors, unchanged source envelopes, working inspectors/aliases, stable warmed toggle resources and mobile layout. The CBD OTC reference-only behaviour remains intact.
