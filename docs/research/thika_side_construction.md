# Thika-side construction — batch 13

Work starts on the **Nairobi side of Nairobi–Thika Road**, through Muthaiga,
Utalii/Ruaraka and toward Kasarani. This is not a claim to have built Thika town.
The user requested starting this side, not confirmation of all previously proposed
institution identities. GSU / Uhai Neema / Utalii / KCA remain candidate area models.
Approved Sameer and earlier source buildings are not redesigned or moved.

## New source acquisition

- Repository: `Benard10/30daymapchallenge-2026-day02-lines-underflow`
- Commit: `9ecd5d410af21d7f94a4cba26545d683c81439b0`
- File: `data/waterways.geojson`
- SHA-256: `3f743de3e61ef649265bef1b1ea0bb5d28d189e4f98f94a65a8e67066f26c6fe`
- Embedded provenance: OpenStreetMap contributors, **ODbL 1.0**,
  snapshot **2026-11-02T11:57:06Z**, attribution/copyright URL retained.
- Query rectangle: longitude 36.68–37.04, latitude −1.42–−1.16.
- The publisher **already clipped** these lines to its study rectangle. Original
  OSM node IDs are absent. We retain each supplied MultiLineString and every part;
  do not call these complete original OSM ways or infer hydrological connections.
- No upstream application code, flood datasets, imagery or network map tiles are
  executed/imported. The repository's absent application-code license is not
  interpreted as a license for its code: only the explicitly ODbL-labelled derived
  OSM database is used.

`data/sources/nairobi_thika_side.json` pins a bounded allowlist of **17** named
waterway features: Mathare, Gitathuru, Ruiruaka and Karura. The source spelling
**Ruiruaka** is retained, not silently changed to match the historical ESIA's
“Ruaka”. The full supplied lines, properties, metadata, hashes and source URL
remain in compiled provenance. Four features are tagged culvert and are shown
only in the optional evidence overlay, not rendered as exposed water.

## Construction choices

- Existing 147 independent Thika-side road pieces and 301 surrounding source-plan
  buildings remain unchanged. They are not promoted to verified interchange
  engineering, entrances or legal through-routes.
- Thirteen eligible waterway features receive **artistic** 4 m river / 1.6 m stream
  strips at a flat display datum and 1.5 m illustrative margins. These are not
  measured bank boundaries, river depth, water quality, perennial flow or physics.
- **1,393** strip segments constructed; **6** conflicting display segments
  withheld near existing roads/buildings/reference envelopes. Original evidence
  geometry is never cut, relocated or joined. There is no fabricated terrain cut,
  flood simulation or hidden new driving collision.
- Four exact **planar** intersections occur with supplied Murang’a Road pieces at
  the culvert-tagged Mathare feature. They are inspection cameras, **not verified
  bridge locations or current vertical profiles**. No exact intersections with
  the separately source-named Thika Road pieces were found in this selection; no
  nearest-point snapping is used to invent the missing crossings.

## Kasarani Stadium

Existing pinned Denzy7/HKNA_VFR_Landmarks cache
`960a9cbb0900242ffc2f69d803563e0312c721bb.json`, commit
`a4118f4ebb3ff061e011ab027be257d0e521316c`, SHA-256
`1bc2e818d0c4fcfcb1353c3b33317fedecab9f60aa1b2e0bf2cc7148b71735c9`,
contains **way/24709575**, source-tagged `Kasarani Stadium`, `leisure=stadium`.
Its complete 45-coordinate closed outline / 44 unique corners is retained,
approximately 266 × 203 m in the local projection. This is the supplied stadium
outer outline, **not** a campus boundary or a complete roof/building plan.

A first construction model adds 12 illustrative seating terraces, an artistic
elliptical track, a 105 × 68 m pitch, field markings, goals, scoreboard and light
masts. These interior layouts, heights, materials and quantities are explicitly
artistic—not a survey, regulation athletics track, seating count or current
renovation reconstruction. No roof plan or parking/entrance roads are guessed.
The source perimeter is not shifted; conflicts would withhold the model.

## Preview

Batch 13 opened the live root on **Thika side**. Batch 14 now starts on the
southern pass, keeping the explicit `?focus=thika-overview` link and the Thika
section in `/south-corridor`:

- `?focus=thika-overview`
- `thika-mathare-water`, `thika-gitathuru-water`, `thika-ruiruaka-water`,
  `thika-karura-water`
- `thika-kasarani`
- Inspect all 17 individual source records and four planar crossing candidates.
- Five independent layers separate water, margins, complete evidence (off by
  default), labels and Kasarani. Prior candidate institution views are linked,
  but not relabelled as source reconstructions.

## Verification / next gates

- **267 Python tests pass**: seven new network-free Thika fixtures validate
  provenance/license/date/clipping notice, checksum failures, complete multipart
  line retention, culvert handling, bounded IDs, finite coordinates, stadium
  identity/closed-ring/node validation and exact planar-only intersection rules.
  Launcher tests cover online restoration and missing-Thika-input offline failure.
- **37 JavaScript test files pass**. New tests inspect all supplied evidence
  vertices, exact stadium outer corners, 1,393 constructed / 6 withheld segments,
  four suppressed culverts, upward winding on every water/bank triangle, unchanged
  previous model audits/source JSON, independent layers and full idempotent GPU
  disposal. Screenshot review found/fixed alternating culled strip triangles and
  pitch/track depth striping; the normals assertion guards the former regression.
- **Chromium batches 12 and 13 pass** against the actual C++ server. Batch 13
  exercises root Thika focus, all ten area views, every one of the 17 waterway
  selectors and four crossing candidates, camera reset, five independent layers,
  Kasarani day/night/mobile, stable geometry allocation and optional-source
  fallback. Screenshot pixel comparison confirms the water surface is actually
  visible (not merely allocated under the neutral ground). Sameer and `/world`
  remain unchanged; no browser errors or external asset requests.
- **2/2 native CTests pass**, as does real offline preview preparation. Source
  geometry, simulation weather/grip and driving collision/topology are unchanged.
- Generated screenshots/audit are ignored at
  `data/generated/construction-batch13/`. Final stadium and river screenshots were
  visually reviewed. No fetched geometry, source imagery or generated artifacts
  are committed.

Reproduce with `./tools/run_preview.sh` once online, then
`./tools/run_preview.sh --offline --prepare-only`; run Python discovery,
`tests/*tests.js`, native CTest and (with optional Playwright/Chromium installed)
`node tests/construction_batch13_browser_smoke.cjs`. Browser runners accept the
same `AURA_ENV_URL`, `AURA_PLAYWRIGHT_MODULE` and `AURA_CHROMIUM_EXECUTABLE` variables
as batch 12. No third-party browser assets are needed.

Next: source actual current flyover profiles and missing channel/culvert geometry,
then licensed institution footprint plans. No speculative mapped flyover or
institution compound is a substitute for those inputs. Thika town / Chania and
Thika river coverage is a subsequent extension outside this selection.


## Follow-up — user requests the highway exactly as it exists

The [Thika as-existing accuracy brief](thika_superhighway_exact_reconstruction.md)
now takes precedence for **accuracy claims and future Thika reconstruction**.
Existing source-piece counts remain valid inventory, not evidence of exact lane
geometry, current junction engineering or a continuous drivable Superhighway.
No scenery was changed solely to resemble an unsupported generic highway.
