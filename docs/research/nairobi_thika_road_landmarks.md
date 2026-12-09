# Thika Superhighway (A2) landmark studies

Implemented 2026-12-04 in `/nairobi-map/`, following the [Mombasa Road pass](nairobi_mombasa_road_landmarks.md). Scope is the five supplied places: Garden City Mall, Thika Road Mall, Mountain Mall, Moi International Sports Centre/Kasarani Stadium and Safari Park Hotel. No expansion to Kahawa/Ruiru, Westlands or Ngong Road is implied by the pasted closing suggestions.

## What the retained source actually supports

| Place | Verified retained objects | Result |
|---|---|---|
| Garden City Mall | way/1212822215: exact name, shop=mall, Q121113882, **no building tag** and no building-relation membership | **Area-camera reference only**, using the mean of retained boundary vertices (-1.2323813325, 36.8783451875). No new mall extrusion, invented footprint, solar carport, central park, apartment complex or signage. Existing separately mapped canonical buildings/roofs are not renamed as the mall. |
| TRM | Canonical way/321619732: exact name `Thika Road Mall TRM`, building=supermarket; six-vertex retained plan | Pale closed retail mass with restrained glazing strips and warm cap bands. Source has no height/level tags: canonical **default inferred 9.6 m** remains unchanged. No asserted facade-window count, atrium, cinema or current tenant identity. |
| Mountain Mall | node/3336751358: name=Mountain Mall, shop=mall, at (-1.2327491, 36.8736659). It lies inside canonical way/1075984950: building=yes, unnamed, six-vertex plan | Facade study of the containing building at its canonical **default inferred 9.6 m**. Compiler checks exact POI tags, point containment, a unique containing canonical building in the owner tile, exact canonical/source footprint/tag parity and height. This association is **not an explicit source relation**; the raw building stays unnamed. The inspector explains the association and retains the raw source way identity. |
| Kasarani Stadium | relation/2353087, building=stadium, type=multipolygon; exact members outer way/24709575 (named Kasarani Stadium) and inner way/176241786 | Separate source-ring sidecar study with the **inner opening retained**. Warm neutral walls, low tier bands and a light sloping annular canopy with illustrative seams. No source height exists, so **default inferred 9.6 m** is used and disclosed; roof height, pitch and tier dimensions are not surveyed. No asserted petal/panel count, engineering, seat model, current track surface or actual roof reconstruction. The larger sports-centre parcel way/326495545 is not extruded. |
| Safari Park Hotel | node/473447881, name=Safari Park Hotel, tourism=hotel, source point (-1.2252212, 36.883482) | **POI-camera reference only**, not a surveyed entrance or resort boundary. The supplied pin (-1.2167, 36.8833) is substantially north of the retained POI and is not used to move it. No guessed hotel wings, pools, gardens, casino or guest-room layout. The 600 m camera span is illustrative. |

Kasarani's retained outer-ring vertex mean is approximately (-1.22993734, 36.89242090), not the pasted coordinate. Neither the sports complex nor the stadium is translated to match that pin. The renderer uses the stadium relation's true owner tile `x4_y3`, even though the sports-centre parcel spans a much larger area.

Only **two canonical building styles and one relational stadium mass** are added. The optional polish sidecar now has **13 landmark geometry records**, **63 roundabout records**, **three compound/reference camera views** (Sameer plus Garden City and Safari Park), and **one canonical-building focus metadata record** for Mountain Mall. The focus record is not a duplicate building mesh. Garden City and Safari Park records contain no footprint or extrudable mass and have cameraOnly=true / heightM=0.

Ratings, price, opening/closing status, tenant lists, hotel stars, development acreage and superlatives are not imported as live facts or geometry. No missing road, interchange, access route or highway connection is invented.

## Reference evidence and uncertainty

- [Garden City official about page](https://www.shopgardencitymall.com/garden-city-mall-about-2), fully fetched: mixed-use setting, terraces overlooking a central park, natural-light/glass design and solar-panelled roof carports. This describes the development but does not establish which retained building/roof polygons belong to its shell. Thus it supports context, not extrusion of the named mall area.
- [TRM exterior/atrium case study](https://kejafinder.com/thika-road-mall-trm-case-study/), search excerpt: a large, relatively closed retail shell rather than an all-glass office tower. Numeric floor-area claims in this secondary page are inconsistent; none is adopted. Rendered bands and palette are artistic choices, not a measured facade.
- [TRM public page](https://www.facebook.com/ThikaRoadMall/), search excerpt: mall identity at Exit 8/Thika Superhighway. Operational hours and promotional claims are not copied.
- [Safari Park official site](https://www.safaripark-hotel.com/), search excerpt: landscaped resort with several low-rise guest blocks, conference and dining buildings. This specifically argues against inventing one tower from its POI. Source geometry does not bind individual wings to the hotel, so their reconstruction remains deferred.
- [Kasarani renovation report, NBS Sport, April 2025](https://nbssport.co.ug/2025/04/03/kasarani-stadium-upgrades-on-track-as-chan-2025-approaches/), search excerpt: roof/canopy works and renovation phases.
- [Kasarani handover report, June 2025](https://www.pulsesports.co.ke/football/story/official-government-officially-hands-over-kasarani-stadium-ahead-of-2024-chan-2025063017034345662), search excerpt: extended canopy coverage of upper/lower tiers. These dated accounts make the pasted flower-petal description insufficient for a current, measured roof model. The source-ring canopy remains an explicitly abstract study, not an as-built or current-condition assertion.

No reference photographs, logos, prices or contact details are redistributed.

## Implementation and navigation

`tools/source_thika_landmarks.mjs` contains the identity/alias gates, constrained camera-reference definitions, stadium/reference validation and Three render helpers. It is an independently content-addressed dependency of `source_city_polish.mjs`; changing it invalidates the parent helper and final viewer URLs. Preview-cache regression explicitly changes all three landmark helpers independently.

`build_source_city_polish.py` verifies the exact stadium relation and both rings, rejects an inner ring that escapes the outer plan, checks the named outer identity, and derives the ring directly from original node coordinates. It validates Mountain Mall's POI-to-canonical-building association without altering canonical tags or copying its mass. Changed mall/hotel tags or stadium members fail closed. Sidecar client validation rejects unknown/rebound references, duplicate destinations, moved camera coordinates, unbound building-focus metadata and a stadium without its source hole.

Main menu **Landmarks → Thika Road · A2 corridor** lists all five destinations, with the two camera-only references labelled in the option itself. The Sky selector remains synchronized. TRM, Mountain Mall and Kasarani offer normal source inspection; search accepts TRM / Thika Road Mall, Mountain Mall, Kasarani and Moi International Sports Centre/Center. Reference-only places use the main-menu camera choices rather than masquerading as building search results. Existing KICC/neighbours, CBD and Mombasa Road menu destinations remain available.

The stadium opening contains no study vertices or triangle centroids. Roof surfaces and seam vertices stay inside the source outer plan, outside the opening and at/below the explicit default height. Architecture switches reuse canonical fallback batches; source-only stadium mass is optional and disappears when architecture studies are disabled. All added geometry, including canopy seam lines, is tile-owned and disposed. No collision, navigation or operational floodlights are added.

## Reproduction and results

```sh
node tests/source_thika_landmarks_tests.mjs
node tests/source_menu_dropdown_tests.mjs
node tests/source_corridor_landmarks_tests.mjs
node tests/source_cbd_landmarks_tests.mjs
node tests/source_city_polish_tests.mjs
python3 -m unittest discover -s tests -p test_source_city_polish.py -v
python3 -m unittest discover -s tests -p test_city_preview_cache.py -v
python3 tools/build_nairobi_source_view.py --check --three-dir /path/to/three

# Optional actual-pack Playwright audit against the running source-map preview:
AURA_PLAYWRIGHT_MODULE=/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/source_thika_landmarks_browser_smoke.cjs
```

- Python discovery: **514 tests, OK (14 optional-dependency skips)**.
- All Thika, menu, CBD, Mombasa Road and general polish JavaScript regressions passed.
- Canonical source-map `--check` completed successfully. Canonical geometry, source names, heights, manifests, catalog and receipts are not edited.
- Actual-pack Thika browser audit passed: three bounded source-envelope studies, a stadium opening clear of vertices and triangle centroids, five menu destinations, completed inspectors, two explicit camera references, aliases, warmed-toggle geometry parity, unchanged manifest, mobile layout, and no console/page/GLSL errors.
- Existing main-menu browser regression also passed, retaining KICC/amphitheatre/neighbour focus, two-way Sky synchronization and Sameer/OTC camera-only handling.

Ignored screenshots and machine audit: `data/generated/source-thika-landmarks/{trm.png,mountain.png,kasarani.png,garden-city.png,safari-park.png,audit.json}`. No generated pack data is added to Git.

Final staged browser audit passed again after the sloping-canopy and sports-centre alias updates, including `Moi International Sports Centre` search. Independently recomputed SHA256/byte counts still match the pins for the manifest, verification report, catalog and **all 698 tiles**. `git diff --check` is clean.
