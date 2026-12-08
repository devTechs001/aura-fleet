# Nakuru BBBike archive: acquired; local-world compilation blocked

## User-provided receipt links

- Status: https://download2.bbbike.org/osm/extract/
- Re-request configuration (not submitted):
  https://extract.bbbike.org/?sw_lng=36.033&sw_lat=-0.427&ne_lng=36.211&ne_lat=-0.192&format=osm.gz&city=nakuru&lang=en

## Verified listing entry

The status page was read through the page-retrieval tool. Its name-sorted view,
`https://download2.bbbike.org/osm/extract/?sort_by=name`, listed:

- Name: `nakuru`
- Format: `OSM XML gzip`
- Listed size: **14.3 MB** (a rounded listing value, not a verified byte count)
- Rectangle: west36.033, south-0.427, east36.211, north-0.192
- Direct link:
  https://download2.bbbike.org/osm/extract/planet_36.033,-0.427_36.211,-0.192.osm.gz

This exactly matches the user's supplied rectangle and requested format. It does
not establish file integrity, original database snapshot date, complete ways,
restriction support, geographic coverage completeness or city readiness. The
listing's publication timestamp is not an OSM snapshot date and is not adopted as
one. At link-identification time the file had not yet been downloaded or parsed;
the successful later transfer and actual validation results are recorded below.

## Transfer boundary

The workspace's outbound download hosts exclude BBBike. A readable status page
through the text-retrieval tool is not binary-file access from the repository.
No new extract request, donation, payment, account action or metadata promotion
was performed. Site donation prompts were not acted on.

The user already holds the full `.osm.gz` archive but the chat attachment fails.
Handoffs considered at the initial attachment failure:

1. Put the unchanged `.osm.gz` inside a ZIP and try that attachment format. This
   is only a format workaround to try, not a claim that ZIP attachments are
   supported or that it fixes an unknown uploader failure.
2. Provide the archive through a separate, user-controlled data repository on an
   allowed GitHub host that this session can read; share its file link. Do not
   put the bulk source in the application repository or share account credentials.

Keep the full original archive, receipt and extraction bounds. The streaming
importer supports XML/gzip up to512 MiB by default; no smaller area is requested.
Once transferred, compute SHA-256 of the actual compressed file and XML, inspect
actual counts/bounds/completeness and restrictions, and only then pin an adopted
source with OSM attribution and ODbL obligations. Snapshot date stays unknown
unless independently documented. The Nakuru manifest remains awaiting source;
no geography, routes, navigation or construction readiness was promoted.
That awaiting status is retained only for the legacy JSON-mirror adapter; the
subsequently acquired XML source now has its own receipt below.


## Successful GitHub transfer and actual source audit

The user uploaded both archives to `devTechs001/maps-data`. Downloaded the gzip
through the GitHub contents API at commit
`b77d139402c07478f64ae7834c24e3e8b9c76953`, not through the blocked BBBike host.
`nakuru.zip` was not needed or downloaded. Original gzip retained unchanged in
ignored `data/raw/nakuru.osm.gz`. Compact reproducible receipt:
[`data/sources/nakuru_bbbike.json`](../../data/sources/nakuru_bbbike.json).

- Compressed bytes: **15,090,803**; verified Git blob SHA-1
  `0e7e0e9fd913364f020bade41a28548b2be3d9a8`.
- Compressed SHA-256:
  `079e398d89bda54068cf1a0379c65c3074e8d5f13984ad53e89d769c73051b25`.
- XML bytes: **206,289,104**; XML SHA-256:
  `6b2bbcd2c6228719e6d27ad588df72d7cb1f30ba56687c296a549efed20b3e9f`.
- Stream parsing/gzip validation succeeded with **877,192 nodes, 174,899 ways,
  183 relations**. All way-node references resolve (zero missing references).
  This alone is not complete relation, restriction or geographic validation.
- **7,040** supported/access-allowed motor-road ways before lane compilation.
- The importer failed closed at its existing **30 km radius** check. There are
  **210 nodes** beyond that radius; maximum radius **69.492 km** from the retained
  Nakuru origin. Actual node bounds extend beyond the XML extraction rectangle:
  south -0.7977597, west35.9132438, north -0.0938728, east36.462586.
- Only **three ways** reference those outlying nodes: `way/30160440` (Old Nairobi
  Road, A8), `way/1029859106` (Soysambu Conservancy boundary), `way/1431584700`
  (power line). One is a supported motor-road way. The observation is compatible
  with complete ways extending outside the requested box; it does not prove the
  extraction method, a complete corridor or safe road connections.
- No world file was produced. Restriction application follows the spatial check
  and was **not reached**. No radius override, source deletion, invented links,
  geometry edits, generated city promotion or navigation readiness claim.
- Element editing metadata is present in this specific archive, contrary to an
  earlier general free-service note. Those edit timestamps still do not establish
  the extract/database snapshot date, which remains unknown.

Follow-up: the full unchanged archive now builds into **11 source-preserving
local construction cells**, independently verified with **875,317 / 875,317**
source/reconstructed edges and a maximum local radius of **14,253.432 m**.
See [implementation, relation gaps and reproduction](nakuru_local_cells.md).
This is construction input, not compiled runtime worlds: 3,051 unresolved relation
members remain explicit, and construction/navigation readiness stays false.
Do not ask for reduced coverage or silently filter outlying geometry to pass import.
The existing JSON-mirror acquisition placeholder stays gated; it must not treat
this XML/gzip receipt as elements JSON. Upstream OSM attribution and ODbL apply;
GitHub repository metadata itself declares no repository license.
