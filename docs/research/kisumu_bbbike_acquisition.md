# Kisumu upload: independently acquired and audited

## Repository check

The user reported the maps ready. At pinned `devTechs001/maps-data` commit
`444e68aa8627565690007692e74b0a88c2c2ef29`, the contents API lists:

| Archive | Repository bytes | This pass |
| --- | ---: | --- |
| `kisumu.osm.gz` | 16,239,704 | Downloaded; Git blob, size, gzip/XML and full semantic inventory checked |
| `eldoret.osm.gz` | 3,657,906 | Presence/metadata checked only; not downloaded or parsed |
| `kakamega.osm.gz` | 90,099,810 | Presence/metadata checked only; not downloaded or parsed |
| `nakuru.osm.gz` | 15,090,803 | Listed blob matches previously acquired source; no new download in this pass |

The README records BBBike request bounds/download URLs. Its assertions of
verified coverage/counts are **not substituted for independent checks**. It also
contains unrelated instructions about another application; none were followed.
The additional `downloads/provenance.json` and `downloads/PROVENANCE.md` mentioned
there were not in the root listing and were not acquired. Do not claim their
contents, email receipts or requested snapshot dates have been verified.

The README reports Kakamega at roughly 6.19 million semantic records, exceeding
the current retained-record parser budget of 3 million. That count is not yet
independently confirmed here. Keep the full county archive; engineer bounded
processing if required, rather than trimming coverage or silently lifting limits.
No extraction request or smaller replacement has been submitted.

## Kisumu actual checks

`data/sources/kisumu_bbbike.json` is the compact source receipt. The original
archive remains unchanged and ignored at `data/raw/kisumu.osm.gz`.

- Git blob SHA-1: `f004f139f554317a0aa0aaeb0831a21fc49027fc` (verified with Git blob header).
- Compressed SHA-256:
  `de9a3cd87d80f446c9cf065842cf0a2f9b01728a7ff76da1fab63ea1738e308a`.
- XML SHA-256:
  `afc9b71240d9488d5286168fa5558a047b7e73d22deb6d6d436a1f0d9b45de10`.
- 16,239,704 compressed bytes / **216,699,818 XML bytes**; gzip CRC and bounded
  streaming XML parsing pass without overriding the existing budgets.
- **943,271 nodes / 174,483 ways / 253 relations**.
- **965,867 source edges**, zero missing way-node references.
- **8,329** supported/access-allowed motor-road ways before lane compilation.
- **160,169 building-tagged ways**; this is not a count of validated buildings,
  complete polygons, surveyed heights or finished models.

Requested bounds from the pinned README match the actual XML header:
W34.598, S−0.233, E34.867, N0.083. Header/request agreement does not prove all
features/real-world locations are complete. Observed node extent is wider:
W34.5189096, S−0.3424847, E35.2956564, N0.2212251.

From the retained catalog origin [−0.0917, 34.768], **257 nodes** are beyond the
single-world 30 km radius; maximum **68,183.59016360168 m**. Five ways reference
outlying nodes. No single-world compilation was attempted or falsely recorded
as failed: the audit already establishes that its full source cannot fit that
one frame. Preserve the original source for bounded local cells; do not raise
the radius or remove outlying geometry.

## Relation-closure gates

All source relations were inventoried, with 3,832 unresolved member occurrences:

| Relation type | Source relations | Affected relations | Missing members |
| --- | ---: | ---: | ---: |
| boundary | 130 | 55 | 1,524 |
| route | 8 | 3 | 520 |
| multipolygon | 115 | 5 | 1,788 |

Missing referenced objects by type: 3,718 ways, 6 nodes, 108 relations. These
are member occurrences, not necessarily distinct missing objects. Five
multipolygons are incomplete—unlike the previous Nakuru member-closure result.
Do not fill incomplete polygons, invent lakeshore closure or assume their rings
are buildings/water without reviewing their tags and complete topology.

There are **zero source restriction relations**. That does not establish legal
turns, restriction completeness or readiness to drive. No routing/restriction,
terrain, shoreline/flood-level, bridge/rail separation or 3D validation is claimed.
Snapshot date remains unknown. Source inventory and cell/model compilation are
separate stages; construction/navigation readiness remains **false**.

## Reproduce the audit

Retrieve the same pin with GitHub's raw contents API if the ignored input is absent:

```sh
mkdir -p data/raw
gh api -H 'Accept: application/vnd.github.raw+json' \
  'repos/devTechs001/maps-data/contents/kisumu.osm.gz?ref=444e68aa8627565690007692e74b0a88c2c2ef29' \
  > data/raw/kisumu.osm.gz.part
# Check bytes/Git blob and the compressed SHA-256 above before renaming to kisumu.osm.gz.
python tools/audit_osm_source.py data/raw/kisumu.osm.gz \
  --origin -0.0917 34.768 --output data/generated/kisumu_source_audit.json
python -m unittest discover -s tests -p 'test_osm_source_audit.py' -v
```

The new standard-library audit reuses the bounded parser; memory still scales
with retained source dictionaries. Header bounds are best-effort metadata from
the initial UTF-8 XML prefix, not a separate authenticity check. It records
integrity/counts/extents and explicit relation closure statistics without editing
source or creating a world. Three synthetic tests cover gzip/raw XML parity,
counts/extents/radius/incomplete multipolygons, missing way-node reporting and
refusal to write over source. Full Python discovery: **403 tests PASS,
11 optional raw-source reproduction checks skipped**.

## Construction follow-up

The subsequent [Kisumu construction pass](kisumu_city_construction.md) has now
built and independently verified 1,297 full-source local cells, then compiled
160,128 whole-footprint building models into 926 nonempty 3D viewing tiles.
No geometry was borrowed from Nakuru. Incomplete relation polygons remain
explicitly deferred; no guessed lake fill/shoreline is rendered. This is an
inspect-only construction study, not a runtime/drivable world. The legacy
`kisumu_mirror.json` remains a separately gated elements-JSON adapter, not a path
for importing XML/gzip.

Retain © OpenStreetMap contributors attribution and applicable ODbL obligations
for distributed source/derived databases. The GitHub repository currently has
no declared repository license; that does not waive upstream OSM obligations.
