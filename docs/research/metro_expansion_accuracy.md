# Nairobi outer-county alignment and 360° exploration: evidence first

Research/implementation date: 3 December 2026. Requested scope: expand roads into
outer counties, align/construct cities and inspect cities/routes in 360° 3D.

## Research decisions

NaMATA describes a five-county metropolitan area: Nairobi, Kiambu, Machakos,
Kajiado and Murang'a. That defines acquisition priorities, not one undifferentiated
city or a claim that all five are already mapped here.
[1](https://namata.go.ke/?22620tfdssetrt0013)
The canonical homepage fetch failed in this session; its indexed official-page
excerpt supplied this scope, cross-checked against the earlier transport study.

KRB's official portal describes successive Road Inventory and Condition Surveys
and links its road-mapping portal: https://krb.go.ke/ and
https://maps.krb.go.ke/kenya-roads-board12769/maps . It is a review reference,
not proof of the date/license/accuracy of an unrelated GitHub copy.

The World Bank/ENERGYDATA portal lists a KRB-provided 2017 road network, 366.7 MB
GeoJSON, CC-BY-4.0, catalog updated November 2023:
https://energydata.info/dataset/kenya-roads-1 . It was inspected as metadata only,
not downloaded. Its license must NOT be transferred to a different mirror merely
because both have KRB-related attributes.

The historical JICA NUTRANS study identifies Nairobi's radial/circumferential
corridors; use it for alignment review priorities, not present-day road numbering,
current lane layout or automatic connection/grade inference:
https://openjicareport.jica.go.jp/pdf/11823093_02.pdf .

## Actual acquired expansion source

Pinned public data file (no repository code executed):
https://github.com/KevKibush/kenya-roads-webmap/blob/682b52a92d15f82e7c4824476d6736494d1224fc/Data/Road_Network.geojson

The 49,810,658-byte file declares GeoJSON CRS84 (longitude, latitude), contains
32,207 MultiLineString inventory features / 681,498 coordinate positions, and
has county attributes **Nairobi 17,925 / Kiambu 14,010 / Machakos 272 only**.
No Kajiado, Murang'a, Mombasa or national coverage is inferred from its filename.
All `Year` attributes are 2023; this does NOT prove a 2023 geometry snapshot.
Mirror commit time likewise does not prove survey time.

Geometric extents by county ATTRIBUTE (not legal county boundaries), WSEN:

- Nairobi: [36.667075695, -1.399392834, 37.009343818, -1.160752696].
- Kiambu: [36.553087818, -1.309985322, 37.073013603, -0.979062039].
- Machakos: [36.904803500, -1.402646008, 37.024356260, -1.277330468].

The repository does not declare a data license or establish original provenance.
Therefore raw/derived geometry stays in ignored local evaluation storage; the
manifest records `redistributionApproved:false`. No release/redistribution is
approved by this work. Acquire a verified licensed replacement or permission
before distribution. The software implementation and synthetic tests do not
relicense these data. Search also surfaced a Nairobi matatu-map repository but
its GitHub API returned 404; no data/code from it was used.

## Construction approach and limits

1. Preserve source feature/part identities and original properties. Validate CRS,
   coordinate order/extent, finite values and checksums. Do not snap crossings or
   join different source parts into guessed junctions.
2. Build metre-based, ownership-partitioned detail cells and an explicitly
   simplified overview; simplification is visualization LOD, never authoritative
   driving/collision geometry. Record discarded collapsed parts, if any.
3. Render city-scale source centerlines at a flat **unknown-elevation datum**.
   Line thickness is a display stroke, not measured carriageway width. No fake
   flyover heights, county borders or roads joining town-center markers.
4. Align existing accepted CBD source-building prisms by their declared local
   coordinate transform, not eyeballed shifts/scales/rotations. This is coordinate
   compatibility, not proof that two independently unverified source epochs agree.
   Missing outer-city buildings remain missing, not randomized urban scenery.
5. Add a city/route-scale orbit/pan/zoom camera, viewpoint controls, geometry search
   and source-part tours. Tours stop at part ends: no interpolation over a gap,
   inferred legal route or driving/autopilot command.
6. Keep this in the existing preview/world-lab server and link it from driving and
   inspection. Do not replace the existing simulator with a map mockup. The atlas
   does not expand authoritative drivable physics/AI coverage by itself.
7. Town camera targets in `nairobi_metro_expansion.json` are approximate author
   choices. Inventory county labels are not independent boundary verification.
   Kajiado/Murang'a/Mombasa remain explicit acquisition gaps.

Release gates: provenance/license, complete topology/access/relations, independent
alignment review, terrain/deck engineering, source buildings, collision/traffic
validation and real GPU frame-budget QA. Never equate a large rendered road count
with a current, surveyed, fully connected Kenyan driving world.
