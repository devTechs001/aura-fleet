# Driver and steering refinement — development 11

2026-12-06. Original procedural character and parked steering inspection, not a driveable Scania physics integration or OEM ergonomic model.

## Driver

A seated adult driver occupies the existing LHD suspension seat. The custom character has a tailored uniform/collar/pocket, trousers, shoes at the footwell, neck/jaw/eyes/ears/nose/hair, visible diagonal restraint and articulated arms with palms, curled grip fingers and opposed thumbs. Navy/stone uniforms and three complexion choices are available. These are original low-poly procedural character details, not a scanned or photoreal person.

**Meet the driver** shows the seated pose. **Focus steering wheel** shows the wheel from behind. Driver visibility is independent of the passenger seating count. First-person driver/steering views hide the character's head, not the wheel/hands. Other views restore it.

Two-bone arm placement uses a downward/outward elbow pole. Hands remain on the rim as steering, tilt and reach change. Assisted regrip keeps the hands near nine and three without accumulating crossed arms through multiple turns; this is an illustrative pose, not captured hand-over-hand biomechanics. The belt is a visual restraint, not a validated safety system. No driver identity, microphone, camera or external character asset is used.

## Wheel / column

- Existing 456 mm nominal three-spoke flat-bottom wheel receives thicker contoured upper grips, cross stitching, satin horn roundel and textured indicator/retarder stalks.
- Tilt remains bounded at 15–40 degrees; reach extends 0–80 mm toward the driver, with telescopic collar detail.
- Four functional multifunction keys remain on the rotating handwheel.
- Three turns lock-to-lock (±540 degrees) is a **custom inspection choice**, not a claimed Scania steering ratio or specified OEM range.

## Steering geometry

The previous identical left/right ±0.5-radian front and ±0.15-radian tag angles are replaced by low-speed Ackermann geometry about a common turn centre on the unsteered drive axle. Model front/drive axle separation is 8.79 m; steered track is 2.16 m. For normalized input `u`, centre front angle is `32° × u` and curvature is `tan(front) / wheelbase`. Individual steering angles are:

`atan((axleX - driveX) × curvature / (1 + side × track/2 × curvature))`

This produces greater inner-wheel lock, a fixed drive axle and a smaller, opposite-sign tag angle consistent with the same turn centre. The result is a **planar, low-speed no-slip geometric illustration**, not tyre forces, suspension/steering linkage CAD, Scania tag-lock strategy or high-speed handling. No moving path/turning-envelope clearance is certified.

`setSteering` remains immediate for manufacturing/inspection APIs. Browser input uses `requestSteering`, rate-limited at 0.65 normalized units per second (351 handwheel degrees/s); finite time steps are capped at 0.1 s. No unsolicited parked self-centring is applied. Centre is an explicit action.

## Interaction

Use the range input, hold Left/Right buttons (pointer or Enter/Space), or drag the actual 3D leather rim. Rim dragging resolves a ray against the tilted column plane; it does not orbit the camera or trigger a multifunction key. Pinch cancels rim dragging; cancel/lost capture/blur/hidden-page events release held input. Mobile focus hides the sidebar; **Show controls** restores it. The readout reports actual handwheel, individual front-wheel and centre tag angles.

## Manufacture and tests

Still 26 categories and 47 passenger places. Character and steering hardware belong to `cockpit`; the driver is not a new purchasable kit or extra passenger. Study `irizar-study-v11`, order `irizar-factory-v9` invalidates old geometry/QC snapshots. Mercedes remains independent.

Node coverage checks common-centre front/tag geometry, fixed drive axle, finite/clamped inputs, rate limiting, explicit centring, grip contact through tilt/reach/steering extremes, bounded arms, character controls, instance isolation and manufacture-first ownership. Chromium coverage checks actual rim dragging, full lock, hold/release, reach/tilt, driver appearance and mobile views.

### Executed validation

- **30 workflow-targeted Node suites passed**, including driver/steering geometry and pose tests (`.cache/js11-final.log`).
- **281 Python tests / 2 CTest targets passed**; TypeScript typecheck, Vite build and C++ preview rebuild passed.
- Chromium driver/steering workflow passed: driver appearance/visibility, first-person head exclusion, reach/tilt/full lock, real 3D rim drag, keyboard and pointer hold/release, explicit centre and 390px mobile view; no page/shader errors (`.cache/driver11-browser-final.log`). Reviewed driver and full-lock screenshots, refined clothing/face/camera placement.
- Chromium smart deck/door/audio/mobile regression passed with the driver installed (`.cache/smart11-browser.log`).
- Chromium factory/shared-yard regression passed: all 26 kits / 47 places, reloads, real bench selection, mobile parts selection and Mercedes runtime isolation (`.cache/factory11-browser.log`).
- Final small UI-only adjustments put tilt alongside reach and clear stale pointer tracking on blur/hidden pages; targeted driver/cockpit/Irizar Node checks passed again.
