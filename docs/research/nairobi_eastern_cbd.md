# Eastern CBD: Afya context, OTC and Farmers Building

Research/acquisition date: **2026-12-04**. Engineering/game scenery, not a surveyed
city or navigation-ready map. No source photographs, upstream program code or
commercial map polygons are redistributed.

## Why Afya was isolated

The unknown-date base mirror's requested box ends at longitude 36.825. Complete
ways can extend beyond that edge, but most eastern blocks were absent. The prior
supplement imported Afya's footprint alone, explicitly without adjoining roads.
Changing the camera or drawing a straight connector would not repair that gap.

The pinned ODbL repository already used for Afya also contains a dated road
extract. `data/sources/nairobi_landmarks.json` now explicitly allowlists:

- **193 complete eastern road/path ways**, from cache
  `0c43344187533c4d2df5b00164fede63d596ac0d.json`, snapshot
  **2026-10-26T03:13:20Z**. 192 become motor ways under the existing importer;
  the remaining way does not become a motor lane.
- **18 additional building rings**, including surrounding tall buildings and
  Nairobi Central Railway Station, from the two previously approved building
  caches. Existing three supplemental footprints remain.

Repository: `Denzy7/HKNA_VFR_Landmarks`, pinned commit
`a4118f4ebb3ff061e011ab027be257d0e521316c`. The manifest contains individual
SHA-256 checksums, URLs, IDs and licence evidence. The road cache itself states
OpenStreetMap/ODbL copyright. Every downloaded file is verified before replacement;
all raw inputs and generated city/review artifacts remain ignored.

### Merge rules

`tools/nairobi_east_sources.py` preserves existing way records and adds only
allowlisted, complete, ground-level ways within the approved 5 km radius. It
rejects missing geometry, inconsistent node coordinates, duplicates, non-finite
points, and unreviewed elevated ways. No geometric clipping, endpoint snapping,
proximity junctions, missing-node chords or invented connections are used.

Shared **OSM node identity** is the only joining rule. Three reviewed shared
nodes have source-coordinate differences between extracts:

| Node ID | Adopted dated-source correction |
| --- | ---: |
| 5555074038 | 1.1892 m |
| 5555074039 | 2.4550 m |
| 2999417275 | 1.6658 m |

Only those manifest-listed nodes may change coordinates, each by at most 3 m.
The generated `geo.sharedNodeCoordinateUpdates` records previous/adopted positions
and source URL. The adopted positions are exact source coordinates, not an
average or a visual snap. Existing control tags survive geometry-only entries;
explicit dated node tags take precedence. Original way tags are not rewritten.
New motor lanes carry their own dated acquisition/checksum/licence metadata.
The base source remains **unknown-date**; the combined draft does not acquire a
single authoritative snapshot date. Restriction relations remain absent.

The recompiled graph includes routes from the existing Kenyatta Avenue start to
**Afya's Tom Mboya Street approach** and the **OTC-area Ronald Ngala Street
approach**. These are source-connected study routes, not verified building
entrances, legal turn instructions, bus stages or parking bays. Disconnected and
directionally unreachable source branches remain disconnected/unreachable.

## Landmark identity and modelling decisions

### Afya Centre

Retain the same single source footprint `way/1393762602`, 21 source levels and
67.2 m explicitly inferred envelope. No second tower and no change to its source
building object. Context now includes Tom Mboya Street, Mfangano Street, Hakati
Road, Haile Selassie Avenue and surrounding acquired buildings, not invented
street alignments. Low-rise coverage is still incomplete; this is not every
building in the neighbourhood.

### OTC / Wholesale Mall — candidate, not confirmed identity

- [Who Owns Kenya, 2024-09-04](https://whownskenya.com/otc-explained-how-the-renowned-nairobi-bus-stop-got-its-name/)
  identifies OTC as both a stage/area on Ronald Ngala Street and the Wholesale
  Mall on the former Jack & Jill site. The historic name is Overseas Trading
  Company; the stage and mall are not interchangeable geometries.
- [Bizna Kenya, 2025-03-06](https://biznakenya.com/victor-maina-mathai-supermarket-founder/)
  reports the Wholesale Mall OTC opening on Ronald Ngala Street.
- [Tuko, 2025-03-08](https://www.tuko.co.ke/business-economy/581363-victor-maina-kenyan-billionaire-iconic-otc-building-nairobi-opens-mall/)
  reports nine floors, the former Jack & Jill site and removal of green netting
  in March 2023.
- [Wikimapia locator](https://wikimapia.org/42266116/Wholesale-Mall-OTC), fetched
  2026-12-04, places its map centre at latitude -1.2851116, longitude 36.8304566.
  This point falls inside the acquired unnamed OSM building `way/687444197`,
  whose tags say 10 levels and start date 2023. This is a **crowd locator**, not
  official parcel evidence. No Wikimapia polygon or image is imported.

Render the acquired ring, but label **“OTC / Wholesale Mall · candidate”** in the
selector and **“IDENTITY UNCONFIRMED”** in its name tag. The compiler rejects a
future footprint change that no longer contains the documented locator.
Keep the mapped 10 levels / inferred 32 m; do not conceal the conflict with nine
reported floors. No guessed mall podium, internal arcades, signs, bus bays or
fictitious final height. Official parcel/identity and floor-count confirmation
remain outstanding.

### “Femers” / Farmers Building — unresolved footprint

A more specific tenant source improves on the initial spelling search:

- [KIPS Technical College, Our Campuses](https://www.kips.ac.ke/our-campuses/),
  fetched 2026-12-04, explicitly lists **KTDA Farmers Building, Tom Mboya Street,
  2nd & 9th Floor**. It separately names Philadelphia Building opposite Afya.
- [Tysons letting listing](https://www.tysons.co.ke/property/ktda-farmers-building-moi-avenue/)
  describes a KTDA Farmers Building at Ronald Ngala Lane/Moi Avenue and
  inconsistently says seven floors but availability through the eighth.
- KTDA's own [2023 tender](https://ktdateas.com/wp-content/uploads/2023/03/ktda_items_2023.pdf)
  also uses “KTDA Farmers Building, Moi Avenue”; an office address alone does
  not establish an exterior building ring.
- A historical map application, [jamiewanderi/NairobiCBD](https://github.com/jamiewanderi/NairobiCBD/tree/fc55eb8ee0b273149a9bbbae5a21bd325bfb09cd),
  contains `NairobiCBD.rar` (SHA-256
  `fd25b552692f9d56208631d69f96aac15ba1afa9f39fc3d9b39886b78e202d3a`). Its embedded
  `assets/data/nairobiCBD.js` has 675 building features; feature 499 is labelled
  “FARMERS BUILDING” southwest of Afya but has four floors. Its `height` field
  is evidently not a trustworthy vertical measurement (e.g. Nyayo House is
  labelled 22 floors but height 20.77, correlated with perimeter). Acquisition
  date and original geometry provenance are not established by the README.

**Do not import that archive's geometry or heights into the real-map pipeline,
conflate the historical four-floor label with the modern tenant address, or
rename a convenient unnamed ring.** Ask whether the intended building is KTDA
Farmers Building on Tom Mboya Street, then obtain an identity-bound footprint.
Historical archive research is a lead, not a current building survey.

### Additional architecture views

Use exact acquired rings/envelopes for Coffee Plaza, National Housing Corporation,
Uchumi House, National Bank House and Nairobi Central Railway Station. Together
with the OTC candidate, this expands the selector from 10 to **16** studies.
Facade shaders, colours and window rhythm are explicitly artistic. No invented
subfootprints, roof plant, railway platforms or clock tower.

Primary identity references include the [AFA Coffee Directorate office](https://afa.go.ke/get-in-touch-coffee-directorate/)
at Coffee Plaza, and [KDC's Uchumi House property](https://www.kdc.go.ke/about-us/properties/uchumi-house).
KDC describes 22 storeys, while the OSM ring has 19 levels and a tagged 71 m
height; preserve the tagged envelope rather than silently replacing it with a
storey-count-derived height. National Bank's source name typo is corrected only
in the authored display label, not in the original source tags.

## Reproduction and review

```sh
python3 tools/acquire_nairobi_draft.py --fetch
# Later rebuilds verify/reuse retained sources without network:
tools/run_preview.sh --offline
python3 -m unittest discover -s tests -p 'test_*.py'
for f in tests/*_tests.js; do node "$f" || exit; done
# Optional: configure Playwright and Chromium as in the existing browser suites.
node tests/nairobi_east_browser_smoke.cjs
```

The new browser suite checks source-node route continuity, explicit candidate
identity, source envelopes, 16 rendered landmarks/name tags, finite GPU geometry,
console/page errors and Afya day/night + OTC/station views. Captures go only to
`data/generated/nairobi_east_review/`.

Actual acquired-data comparison: all **1,206 existing building objects unchanged**;
18 added, **1,224 total**. Motor lanes grow **1,720 → 2,128**: 384 lanes belong to
192 newly acquired motor ways; the other 24 are additional splits of base roads
at real shared nodes. Every new lane point exactly matches projected source
geometry, and every graph edge shares both source-node identity and endpoint
coordinates. 333 new lanes are directed-reachable from the existing spawn;
no missing links were fabricated to reach the rest. Source street studies grow
29 → **31**, including **7** complete roundabout centreline studies, not island
surveys. Existing 268 trees / 93 boundaries remain.

### Final validation for this pass

- Clean pinned `--fetch` + compile succeeded; offline rebuild also succeeded.
- **188 Python tests**, all **16 JavaScript CPU suites**, and **2/2 native CTest
  targets** passed (native run 81.18 s).
- Real Chromium/C++ suites passed: eastern CBD, streetscape, driving/source-node
  export, and night → morning → midday lighting. All 16 landmark models/tags
  rendered, with zero non-finite geometry and no browser/GLSL/console errors.
- Runtime: **1,403 unique road meshes**, 1,400 textured, source-height error 0;
  268 trees / 93 boundaries in five instance batches. All five route overlays
  exercised. The explicit OTC identity-candidate state survives compilation,
  server export and GPU rendering.
- Afya daytime/night and OTC candidate screenshots were visually reviewed.
  Roads and several neighbouring towers are now present, but low-rise coverage
  is visibly incomplete; no claim of a fully reconstructed eastern CBD.
- Live preview remains on port 8080. No raw map data, extracted archives, browser
  packages, captures or generated city artifacts are staged for Git.
