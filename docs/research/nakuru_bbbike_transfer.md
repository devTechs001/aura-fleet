# Nakuru BBBike archive: identified, transfer pending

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
one. The direct file has **not** been downloaded or parsed in this workspace.

## Transfer boundary

The workspace's outbound download hosts exclude BBBike. A readable status page
through the text-retrieval tool is not binary-file access from the repository.
No new extract request, donation, payment, account action or metadata promotion
was performed. Site donation prompts were not acted on.

The user already holds the full `.osm.gz` archive but the chat attachment fails.
Possible handoffs (not yet verified successful):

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
