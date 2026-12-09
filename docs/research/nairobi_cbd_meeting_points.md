# CBD meeting points, government and cultural landmark studies

Extension of [the source-map visual pass](nairobi_source_visual_polish.md), researched and implemented 2026-12-04. Scope comes from the user's OTC / Afya / Teleposta / Nyayo / Jamia / McMillan reference list. This is still the actual **`/nairobi-map/` renderer**, not the separate driving scene.

## Evidence and discrepancies

The pasted coordinates are useful discovery hints, not survey controls. All building placements below come from the checksum-verified retained catalog and canonical tile footprints. No coordinate from the reference list is used to move a building. Ratings, opening/closing status, current occupants and restoration progress are not copied into the map as live facts.

| Study | Active source identity | Retained height / evidence | Render treatment |
|---|---|---|---|
| Afya Centre | way/1393762602, exact source name `afya center`, 21 source levels | 67.2 m, **inferred** at 3.2 m per tagged level; no height tag | Muted green masonry, pale horizontal bands, inset dark glazing. Not Afya House on Cathedral Road. |
| Teleposta Towers | way/101987509, Wikidata Q7696767 | 120 m / 27 levels, unverified source tags | Ochre structural palette with blue-grey recessed glazing and restrained crown/floor bands. Retains the complex source plan. The pasted all-blue description does not replace the source colour with an asserted survey. Both Telposta and Teleposta are search aliases. |
| Nyayo House | way/222009878, Q7070962 | 84 m / 27 levels, unverified source tags | Warm concrete, narrow dark bays and cap bands, preserving all the source plan's wing/recess vertices. No invented basement, political-history scene, road-distance marker or government access claim. |
| Jamia Mosque | way/140320795, Q6146433 | **Default inferred 9.6 m**, no height or level tags | Pale facade with arched-window impression; three silver onion-dome studies and two small minaret studies, all strictly inside the source plan and at/below 9.6 m. This is explicitly **not a measured mosque elevation**. |
| McMillan Library principal outline | way/123357804, exact source name `McMillan Library`, amenity=library | **Default inferred 9.6 m** | Warm rendered-stone study, six-column portico impression, cornice bands and two small stylised guardian sculptures inside the plan. Positions, dimensions and likenesses are not surveyed. |
| McMillan Library other outlines | ways/123357801 and /123357803, same source name / amenity | Default inferred 9.6 m each | Separate source masses with restrained windows/cornices, not two extra copies of the monumental entrance. The three rings are not merged or relabelled as a surveyed floor plan. |
| OTC / Wholesale Mall area | User-supplied approximate camera coordinate (-1.2850, 36.8303) | **No proven source building match** | Camera-only menu destination. No marker geometry, facade, building height, map source ID, physical sign or transport/routing connection is invented. |

Representative retained footprint vertex means (camera anchors, **not surveyed entrances**): Afya (-1.287938, 36.827937), Teleposta (-1.286373, 36.819214), Nyayo (-1.287092, 36.818106), Jamia (-1.283308, 36.820844), principal McMillan outline (-1.283533, 36.821189). These differ from some pasted coordinates; the source geometry is not translated to make them agree.

### References read

- [Kenyans.co.ke, preferred meeting points, 2020](https://www.kenyans.co.ke/news/59634-most-preferred-meeting-points-nairobi): describes Afya's 21 storeys, green paint, Tom Mboya Street and meeting-point role. Used for colour/rhythm, not a current transport-terminal survey.
- [Teleposta Towers reference](https://en.wikipedia.org/wiki/Teleposta_Towers): 120 m / 27 floors and Kenyatta Avenue location agree with retained tags. Architect attributions differ across references; no architect attribution or precise measured facade is added to the viewer.
- [Business Daily, Jamia architecture](https://www.businessdailyafrica.com/bd/lifestyle/society/jamia-mosque-dwarfs-nairobi-skyscrapers-with-priceless-heritage--6477878): dressed stone, marble/tile, silver onion domes and arches. It describes **three minarets**, while the user's brief and another reference describe two. The renderer's two roof studies follow the supplied brief, but this count and their location are not promoted to source truth. The retained polygon does not identify separate minaret parts or heights. All decorative roof forms stay inside its inferred envelope rather than silently inventing a taller surveyed mosque.
- [Book Bunk library listing](https://bookbunk.org/findalibrary/library/mcmillan-memorial-library/): library identity, Banda Street and two guardian lions. Its directory map coordinate also differs from the retained footprint; neither directory nor pasted coordinates is used to move geometry.
- [Book Bunk's proposed-restoration exhibition](https://mcmillan.bookbunk.org/) (search excerpt; direct fetch unavailable): two-storey neoclassical building, granite-clad columns, flat roof, tall casements and marble approach. Used for the classical facade impression. It does **not** overwrite the canonical model's default 9.6 m / inferred three-floor metadata. The study's two-level window rhythm is an artistic reference choice; no current restoration-state claim.
- [Nyayo House account](https://nation.africa/kenya/news/nyayo-house-is-a-crime-scene-cs-kindiki-now-admits-4349800) (search excerpt): two-wing massing, 84 m / 27 floors. Retained tags, not the article, remain the geometry authority.
- [Kenyans.co.ke OTC fact-check, 2023](https://www.kenyans.co.ke/news/84980-truth-behind-opening-landmark-nairobi-otc-building): warns that a widely circulated completed-mall photo actually showed Kampala's Pioneer Mall site. This is a specific reason **not** to create an OTC facade from a plausible-looking photograph without a verified footprint/identity match.

No external photographs, prose, business contact details or logos are redistributed in the repository.

## Implementation and safety

`tools/source_cbd_landmarks.mjs` is a small dependency of `source_city_polish.mjs`, without its own source dataset. Identity gating requires Nairobi, one of the seven explicit way IDs, a building tag and the expected Wikidata or exact name/amenity/level combination. Tusky's OTC way/123256650, Equity Bank OTC way/123256654 and Afya House way/123614166 are deliberately not candidates. Unknown IDs, other cities, missing identity tags and changed identities do not receive these styles.

The canonical manifest's SHA-bound tile loading still verifies every original building record. The extension does not add a duplicate building sidecar, alter the catalog, amend receipts, change heights/footprints, or turn these studies into collision/routing data. Raw source names remain in labels and inspection. Curated search aliases help users find Afya Centre/Center, Telposta/Teleposta and McMillan Memorial/Macmillan without renaming source records.

`Sky & layers → Landmark studies` adds source-building camera choices for the five places (including each separate library outline), plus an explicitly `camera reference only` OTC area option. Height-colour mode restores the canonical batched masses for these buildings. The architecture switch only changes visibility between the studies and canonical fallback batches; it does not rebuild all city buildings. Height-colour changes refresh the two batch roles. Other polish controls remain independent.

All geometry fits the retained horizontal envelope and maximum height. Mosque roof placement tests full-circle clearance; insufficient space withholds domes/minarets and leaves a plain source mass rather than pushing onto adjoining parcels. Portico columns and guardian studies have clearance checks. Other library rings get no extra entrance sculptures. A tighter previous Archives column clearance also corrects a few decorative-radius protrusions without changing its source plan.

The helper and the rewritten parent module are both content-addressed during staging. A helper-only change therefore changes the parent URL and final viewer URL. Unversioned development aliases are retained for optional smoke tests. Materials are shared; added geometry is tile-owned and disposed on unload. Each new study stays under 50 mesh objects in the regression fixture; the actual retained plans use 4–16 each.

## Tests and reproduction

```sh
node tests/source_cbd_landmarks_tests.mjs
node tests/source_city_polish_tests.mjs
python3 -m unittest discover -s tests -p test_city_preview_cache.py -v
python3 -m unittest discover -s tests -p test_source_city_polish.py -v

# Restage the sidecar and content-addressed assets through the verified pipeline:
python3 tools/build_nairobi_source_view.py --check --three-dir /path/to/three

# Optional Playwright / Chromium check against the actual staged pack:
AURA_PLAYWRIGHT_MODULE=/path/to/playwright \
AURA_CHROMIUM_EXECUTABLE=/path/to/chromium \
node tests/source_cbd_landmarks_browser_smoke.cjs
```

Pure regression checks cover all seven source gates, wrong-city/identity rejection, reference aliases, finite geometry, actual per-vertex plan/height bounds, the three-dome/two-minaret study, one six-column portico and two guardian studies, non-duplication on the other library rings, immutable inputs and complete geometry disposal. Cache tests cover dependency hash propagation. Browser validation exercises actual source outlines, close-up menu views, shader compilation, switch resource parity, aliases, the OTC reference-only disclaimer, unchanged manifest and mobile layout. Screenshots and the machine audit stay ignored under `data/generated/source-cbd-landmarks/`.

### Validation result

- Python discovery: **509 tests, OK (14 optional-dependency skips)**.
- New CBD JavaScript geometry/identity regression and existing polish, source-environment, cloud/label, road-furniture and road-works regressions passed.
- Final actual-pack browser run passed: seven new source-matched study outlines, all five close-up destinations, per-vertex containment and unchanged maximum heights, stable warmed geometry counts when toggled, OTC reference-only behaviour, all three search-alias families and mobile overflow checks. No page/console/GLSL errors. `data/generated/source-cbd-landmarks/audit.json` records the seven model audits.
- Manifest, verification report, catalog and **all 698 tile file digests** were rechecked against their pins and remain unchanged.
- The initial switch test exposed unnecessary batch replacement; the implementation now uses persistent fallback-batch visibility. The reference-camera assertion also waits for the next published animation-frame state, rather than reading stale debug statistics.
