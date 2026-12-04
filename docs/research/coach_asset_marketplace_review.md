# Coach asset marketplace review

Reviewed 2026-12-04 for the AuraFleet Mercedes-first manufacturing and driving
prototype. This is an acquisition shortlist, **not** a statement that any asset
has been downloaded, licensed, verified, or integrated. Marketplace listings
and prices can change; review the current license and creator's authority
before acquiring or shipping anything.

## Required first vehicle

Mercedes-Benz Tourismo M/3 (16 RHD), third-generation, 13.115 m × 2.55 m ×
3.68 m, with three axles and 6.09 m + 1.35 m axle spacing. See the
[manufacturer data](https://www.mercedes-benz-bus.com/gb/en/models/tourismo-rhd/facts-tourismo-rhd.html)
and [manufacturing research](vehicle_manufacturing_research.md). A 17/3, 16/2,
older Tourismo, or unrelated Mercedes coach is not an exact replacement.

## Candidates and gates

| Listing | What the listing says | Fit and acquisition gate |
|---|---|---|
| [Sketchfab: Mercedes-Benz Tourismo, Nieve5677](https://sketchfab.com/3d-models/mercedes-benz-tourismo-59fde7d180af49a996c09803251b8816) | Downloadable, CC BY 4.0, 1.8 million triangles; no model description. | **Candidate for inspection only.** M/3 generation, dimensions, wheel pivots, interior and the uploader's authority to grant rights are unverified. It is too heavy to assume real-time suitability without optimisation and profiling. |
| [Sketchfab: Tourismo interior scan, hakane](https://sketchfab.com/3d-models/mercedes-tourismo-e50af49c794a4cf3be4883d0fe6571d7) | Downloadable, CC BY 4.0, 690.5k triangles; described as an interior photo scan. | Interior research candidate, **not** an exterior coach or a verified M/3; creator rights, model version and suitability need review. |
| [CGTrader: Mercedes Tourismo 2017, fisherman3d](https://www.cgtrader.com/3d-models/vehicle/bus/mercedes-tourismo-2017) | Paid; lists a 16/2 and a 17/3, unwrapped body panels and simple interior. The listing displays an editorial license. | Neither listed variant is the requested 16 M/3. Editorial restrictions and very high polygon counts block an assumed game-ready commercial release. Do not purchase expecting an M/3 or permission to ship without written clarification. |
| [TurboSquid: MB O-371R](https://www.turbosquid.com/FullPreview/1926162) | Free; 68,533 polygons, separated parts and UVs. The creator's description states free use, but the listing itself is marked **Editorial Uses Only**. | A different vehicle, not Tourismo M/3. The conflicting usage signals need clarification from the platform and rights holders before game integration. |
| [Sketchfab: 2015 Scania Interlink, OUTPISTON](https://sketchfab.com/3d-models/2015-scania-interlink-c50035eab30c411cad70638f0327fa5e) | CC BY-NC-SA 4.0; 4.8 million triangles. | Interlink is not the Touring HD; noncommercial and share-alike conditions and the poly count require review. Not a replacement for either target coach. |
| [Unity Asset Store: Bus Pack](https://assetstore.unity.com/packages/3d/vehicles/bus-pack-68451) | Six low-poly buses, URP materials and 4K diffuse/normal maps, Single Entity listing; currently $30. | No verified Tourismo M/3. The listing does not establish game-ready physics or LODs; cross-engine export and license compatibility must be checked before purchase. |

## Asset acceptance before integration

1. Acquire the original asset and its license/attribution record through an
   authorised channel. Confirm creator rights and permissions for brand and
   operator graphics separately; do not redistribute original marketplace files
   unless their terms allow it. Keep large or restricted files in approved
   external storage, not the Git patchset.
2. Inspect generation, axle layout, dimensions, unit scale, orientation and
   right/left-hand-drive configuration. Do not stretch a different variant into
   an M/3 or relabel it as one.
3. Inspect UVs, PBR textures, mesh/material names, wheels, doors, glazing,
   mirrors, interior and pivots. Normalise to the engine's +X-forward frame;
   preserve source files and record any conversion or optimisation.
4. Convert to a permitted runtime format, profile triangle count, texture
   memory and draw calls on the target browser, and create appropriate LODs.
   Import should fail visibly or use the current explicitly labelled procedural
   fallback when the asset is unavailable.
5. Bind wheel, steering, door and lighting nodes to existing simulation state;
   physics and dimensions continue to come from the vehicle definition rather
   than a cosmetic asset. Test skin changes, collision alignment and lifecycle.

No marketplace purchase or download was performed during this review.
