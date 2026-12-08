# MAN Lion's Coach — smooth real-bus edges + tinted glazing

User design brief (2026-12-08): *"the edges smooth real (usually big round/curved
edges not framed/sharp), tinted windows/screen"*. This supersedes any
sharp/trimmed-edge reading of "give more edges": the real-bus look is made of
**large, smooth, curved surface transitions**, not bright frames or hard trim.

## What research shows

- MAN's own design language (Smart Edge, introduced with the Lion's Coach,
  Stephan Schönherr, VP Styling Bus): clear lines and chamfers that "never
  result in aggressive or obtrusive shapes, but rather flow harmoniously";
  the roof-to-side transition and A-pillar make sweeping curves rather than
  simple angles (Automotive World, MAN Lion's Intercity LE launch, 2021).
- Third-generation Lion's Coach (Busworld 2017 →): curved flowing details with
  strong, well-defined surface breaks — the "muscular" wheel arches, the
  rounded nose, the smooth front-end corners wrap into the side walls
  (MAN press material; magyarbusz.info 30-year design history, 2026).
- Large-vehicle aero research: rounded leading edges (radius up to ~120 mm)
  materially reduce drag versus sharp edges — big radii are functional, not
  cosmetic (vehicle body engineering review of coach edge radii).
- Rub rails / trim bands (~60 mm wide rubber rails, bright stainless trims)
  exist on real buses but read visually as **framed** lines — deliberately
  NOT applied here per the user brief.

## Tinted glazing (researched intent)

- Production coaches run deep-tinted privacy glass in the saloon band and a
  lighter tint on the windscreen. This study uses one deep smoke tint across
  all glazing (windows, windscreen, rear glass, hatch glass): visual only,
  no VLT/heat-load claim.

## Smooth transition surfaces (all unmeasured project surfaces)

Large-radius tube sweeps in body paint (never bright chrome), so each reads as
a soft surface break catching light — placed to hug existing sheets:

| name | radius | placement |
| --- | --- | --- |
| `roof side soft transition` | ≈0.11 m | both roof edges, following the crowned roof stations |
| `front corner soft radius` | ≈0.09 m | vertical front corners on the `frontX` curve |
| `rear corner soft radius` | ≈0.09 m | vertical rear corners on the `rearX` curve |
| `shoulder soft swell` | ≈0.055 m | full flank at the glazing beltline (y ≈ 1.86 m) |
| `wheel arch soft swell` | ≈0.05 m | broad concentric swell around each wheel arch |
| `skirt soft lower edge` | ≈0.07 m | fairing lower edge run |

## Contracts

- All new meshes join `body_shell`/`roof` by explicit tag or inheritance; every
  existing pinned name/owner stays untouched.
- `geometryRevision` v6 → v7 (deliberate pin update) + name/owner pins.
- Tint is pinned by a color-threshold check on named glazing meshes.
