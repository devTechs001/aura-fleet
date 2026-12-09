# Tourismo (Benz bus) front entry door — attachment fix

User report (2026-12-08): *"fix the front door side of benz bus, not well
attached"*. Diagnosis was made from geometry-accurate review renders
(`docs/review/tourismo_side.png`, `docs/review/tourismo_front34.png`) — the
software rasteriser draws the real meshes, so the defect is visible.

## Diagnosis

The `buildCoachFrontFinish` rebuild of the front entry door treats the door
group's local z=0 as the door's **inner** plane and extrudes the whole leaf
stack **outward** from there. But the `middlePassengerEntry`/`experienceDoor`
group sits at z=1.29, i.e. local z=0 is the leaf **centre** plane — the older
leaf parts were centred on it (skin plane z≈1.275, W/2). The mismatch puts:

- the bonded leaf outer face at z≈1.325 — **5 cm proud** of the flank,
- the warm trim rails at z≈1.353,
- the outer handle at z≈1.375,

so the whole leaf reads as a floating slab glued onto the side instead of a
plug door seated in its aperture. The render shows exactly that: a proud dark
slab with bright outline rails.

## Fix (numbers)

Re-seat the rebuilt stack inside the door group (all local z):

| part | was | now | world outer face |
| --- | --- | --- | --- |
| leaf slab (extrude 0…0.035) | group origin | `leaf.position.z=-0.040` | ≈1.285 (10 mm proud) |
| upper glazing | 0.042 | 0.000 | ≈1.290 |
| lower kick panel | 0.035 | -0.028 | flush with leaf face |
| seam rails | 0.063 | 0.000 | thin rail, ~15 mm proud |
| outer handle | 0.085 | 0.030 | ≈1.32 (proper grab) |
| entry label | 0.067 | 0.004 | on the kick face |
| entry jambs (frame posts) | centre 1.29 | centre 1.275 | framing the leaf |

The door group itself does not move (`coach_experience_tests` pins
`e.door.position.z>0.09`); `coach_luxury_suspension_tests` pins exactly one
`bondedGlazedDoor` with one window hole — both preserved. Client door-swing
(`pivot.rotation.y`) is unaffected.
