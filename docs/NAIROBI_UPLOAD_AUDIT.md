# Newly uploaded Nairobi OSM extract: verified acquisition and full-source audit

## Availability correction

The upload is now present in `devTechs001/maps-data` as `nairobi.osm.gz`, pinned
at commit **3f0f87677e6a195b5035346560db4a4c9519d989**. Earlier checks observed an
empty repository at an older commit; those checks no longer describe the latest
upload. The fictional-world cleanup did **not** delete this file or the newer
city source pipelines/manifests.

Compact receipt: `data/sources/nairobi_upload.json`. The current, smaller CBD
mirror remains independently pinned in `data/sources/nairobi_mirror.json`.
Neither manifest substitutes for the other. This upload has not yet been
promoted into the current driving world or `/nairobi` public-realm scene.

## Verified bytes, identity and records

- Compressed size: **74,810,553 bytes**.
- Git blob SHA-1: `5878fc574d6d4fdc5274d37e33bb3de994872bae`.
- Compressed SHA-256:
  `28f9fdc89f7696eb1a51eb4837512651b2ab1899b5144a3379dbb8eedfe69f8e`.
- Full decompressed XML: **916,549,536 bytes**, SHA-256
  `06b26e23b7064338d4d3f1a786350ccfcd67cdd243181219d7a84ed0e323f1ce`.
- **4,056,275 nodes / 708,219 ways / 1,859 relations**.
- **4,086,499 original way edges**, zero missing way-node references.
- **616,311 building-tagged ways** and **71,232 supported motor-road ways**.
  These are inventory counts, not accepted building models or legal road links.
- **218 restriction relations** retained; not compiled into navigation.

The complete gzip/XML was read, not just its header. Independent Git blob/size
checks and full compressed/XML hashes passed. The bounded existing SQLite
backend stored every normalized record and checked SQL counts, reference
closure and database integrity. It did not use the small in-memory world
importer or increase its geographic/runtime limits.

Local outputs (all ignored):

- `data/raw/nairobi-upload/nairobi.osm.gz` — original archive.
- `data/generated/nairobi_upload_source.sqlite` — full normalized source catalog.
- `data/generated/nairobi-upload-source-audit.json` — full audit report.

The catalog is approximately 308 MB. The audit used about 89 MB peak RSS on this
Linux process; that is a measurement, not a general browser/model memory bound.

## Coverage and incomplete relations

The XML header declares west/south/east/north bounds
`[36.665, -1.445, 37.105, -1.161]`. Actual retained node bounds are wider:
`[36.3567143, -1.6861379, 37.8880309, -0.6002694]`; some source references extend
about 141 km from the existing CBD anchor. **No records were trimmed to the
header box or a 30 km circle.** The disk catalog organizes nodes in 834 local
2 km owner cells; owner-cell assignment is storage, not fabricated topology.

There are **5,572 absent relation-member references** in the uploaded source:
1,357 boundary / 4,055 route / 9 multipolygon / 122 road / 21 waterway /
6 pipeline / 2 untagged. Four multipolygon relations are affected. These are not
missing way-node references: ordinary way geometry remains complete.
Do not close partial polygons, connect route gaps, assume every source building
is renderable, or treat inventoried restrictions as validated driving rules.

The extract snapshot date and exact upstream extraction service are not
independently established. `osmium/1.15.0` is an XML generator label, not proof
of an upstream provider or snapshot date. Individual element timestamps are not
used to invent either. OSM contributor attribution/ODbL is retained.

## Public-realm evidence now available

Source tags include:

- **655 wall ways / 215 fence ways / 212 hedge ways / 1 guardrail way**.
- **258 drain ways / 17 ditch ways** (`waterway` tags).
- Opening nodes: **1,692 gates / 46 lift gates / 30 entrances / 6 swing gates**.

The receipt preserves the full small tag histogram, including unusual tags.
These counts are not spatially accepted placements. Gate clearance,
building/water/road overlap, elevated geometry, relation membership and source
frame checks still apply before meshes are created. No road damage, burns,
actual drainage gradients, hydraulic capacity or surveyed fence construction is
inferred from the inventory. Existing crack/wear finishes remain illustrative.

## Current preview and next integration gates

The live server was restarted on `0.0.0.0:8080`; `/nairobi` returned HTTP 200.
The browser preview remains the **existing CBD implementation**, not the new
large extract. Shared code, Sameer and the newer source-city projects are
preserved. Restarting a responding server renews the live preview process; it
does not prove an external browser/proxy connection can never drop again.

Before replacing the current city:

1. Compile bounded render tiles from this separately pinned catalog, keeping
   whole source footprints, all original records and exact source edges.
2. Verify every serialized model/edge against the upload; defer incomplete
   relation-based/elevated features without changing the original topology.
3. Compare the current CBD/Sameer anchors and source IDs explicitly; do not
   blindly reuse old supplement IDs or artistic asset placement on changed data.
4. Review the additional mapped barriers, openings, drains and surface tags;
   retain clearance and grade guards.
5. Test tile streaming, GPU budgets, source geometry and known model protection
   in a separate preview before promoting it to the working scene.

## Reproduce the offline full-source audit

The compact committed manifest pins the archive independently of the mutable
`maps-data/main` tree. Download the file at that immutable commit into the
ignored raw directory; verify the receipt's byte count, Git blob and compressed
SHA-256 before use. One source is the GitHub codeload archive for the commit;
extract only its `nairobi.osm.gz` member, never execute repository content.
Then use a **new** output name (the backend refuses to overwrite catalogs):

```sh
python tools/osm_disk_catalog.py data/raw/nairobi-upload/nairobi.osm.gz \
  --source-manifest data/sources/nairobi_upload.json \
  --output data/generated/nairobi_upload_reaudit.sqlite \
  --report data/generated/nairobi-upload-reaudit.json
python -m unittest discover -s tests -p test_nairobi_upload.py
```

Full audit checks passed against the downloaded archive. Raw/archive, database
and generated reports remain excluded from Git; only this note, the small
source receipt and offline receipt-regression tests are committed.

## Follow-up: full-upload source preview now built

The previously pending **source-view** integration is now implemented at
`/nairobi-map/`; driving integration remains pending. See
[NAIROBI_FULL_MAP_VIEW.md](NAIROBI_FULL_MAP_VIEW.md) for counts, exact deferrals,
reproduction commands and browser checks. The full original catalog is unchanged.
Do not read the earlier runtime-pending milestone as the current source-view
availability, or this new preview as legal navigation/collision readiness.
