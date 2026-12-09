# Scania Irizar cockpit + front-end fixes — research (2026-12-08)

User request: *"fix the scania dashboard screen (not styled fitting, add more
camera views, control buttons fix the steering (research rotation threshold
limit, logo), the headlights, wind screen, side mirrors (heavy type)"*.

## Dashboard screens — why they render wrong

- `screen()` paints a 768×384 (2:1) canvas onto planes of other aspect: the
  instrument screen .64×.235 = 2.72:1 and the MMI .46×.285 = 1.61:1 — the
  content is stretched ("not styled fitting"). Fix: per-screen canvas sized
  to the plane aspect, styled cluster/MMI painters, and a recessed bezel.
- `graphic()` wordmark planes fall back to pale 0xcbd9dc in node — the white
  box in review renders. Fix: dark plate fallback.

## Steering — rotation threshold + limit (researched)

- Real buses: **2–3 turns lock-to-lock** (drive-cam fleet data; steering
  ratios 15–20:1). The model's pinned ±3π = 540° = 3 turns L2L at 17:1 for
  32° road-wheel lock — inside the real band, keep it (test-pinned:
  `|handwheel|<=3π`, full-lock exactly ∓3π).
- Fixes: input dead band (0.02) so jitter never creeps the wheel; wheel-drag
  activation threshold (~2.5°) before rotation starts; hold-button slew
  slowed to ≈150°/s (was ≈350°/s — the "spins crazy" feel).

## Logo

- Steering-wheel hub gets a Scania crowned-bird badge study (same original
  stylised shield vocabulary as the fascia `identity()` — not OEM artwork).
- Front/rear wordmark plates keep pinned names; dark fallback plate.

## Headlights (Irizar PB reference photo)

- PB: wide swept clusters low in the bumper, projector lenses behind a dark
  lens, LED eyebrow line. Current cassettes read as pale blobs (bright
  `m.led` fills). Fix: dark recessed cluster dominant, tighter projector
  drums with dark glass, thin LED signature. Names kept ('swept lamp
  cassette', 'front projector', 'daylight signature').

## Windscreen

- Contract-pinned split screen ('left/right split windscreen', 'centre
  bonded screen division', screenPoint datums ±1e-6) — cannot become
  one-piece. Fix styling only: proper black bonded mullion band + tint +
  edge seals (datums untouched).

## Side mirrors — heavy type (MAN family look)

- Accepted MAN "heavy type": twin arms (upper tube + lower stay), dark
  housing + chrome cap. Heavy-duty coach arm refs: 19–28 mm arms, 540–623 mm
  throw, 4-bolt wedge brackets (magnumvs parts refs).
- Scania keeps pinned 'swept swan neck mirror arm' ×2 + gains a lower stay
  arm, bracket plates and a chrome cap (names new).

## Camera views

- Kit today: front / rear / entry / cabin (pinned loop over those 4 +
  `children.length===4`). Add `kerb` (kerb-side blind spot), `cockpit`
  (driver monitor), `blindspot` (rear corner) → seven pods; deliberate pin
  bump 4→7 with this rationale. Page dropdown + status text follow.
