# How real buses look — photo analysis of the MAN Lion's Coach and coaches generally

User direction (2026-12-08): *"not yet done, research how real buses look like"*.
This note is a visual breakdown of real-bus photographs — what actually makes
them read as real — mapped to concrete model changes. Sources: MAN press photo
(press.mantruckandbus.com, Lion's Coach at Mont Saint-Michel), real dealer
photograph (truckscout24.com listing, white Lion's Coach 3/4 front), MAN
product page (man.eu), plus the earlier Smart Edge/design-language research
(see `man_coach_smooth_edges_tint.md`).

## What the photographs show

1. **One big flowing dark graphic — the signature.** The near-black window
   band, the black front mask and a wide black "swoosh" beside the windscreen
   form ONE continuous dark shape. On the flank it tapers from full window-band
   height at the A-pillar back to a point near door 1. The visual edges of this
   graphic are smooth curves — contrast edges, never bright trim frames.
2. **Glass is nearly black and flush.** From outside you can barely tell where
   glass ends and black paint begins; the graphic does the work.
3. **The front face is dominated by the black mask** from the bumper grille up
   to the windscreen visor; headlights sit inside the black at the corners;
   silver MAN lettering on a slim bar is the only brightwork.
4. **Smooth glossy flanks with almost no seams.** White/silver paint with soft
   gradient reflections; luggage-bay shut lines are very subtle; a faint
   character crease runs at handle height (~1.3 m) the full length.
5. **Small real hardware** (disproportionate realism value): small amber side
   marker lamps low on the front flank, red ones at the rear; flush handles;
   dark rubber seals; a dark visor band over the windscreen top.
6. **Wheels read as dark houses + bright rims.** Deep shadow inside the arches,
   matte dark tyres, silver rims and hubs.
7. **Everywhere is generously rounded** — no sharp creases, no chrome frames;
   the only "edges" are the curved borders of the dark graphic.

## Mapping to the model (this pass)

| real-bus feature | model change | kit |
| --- | --- | --- |
| side swoosh of the dark graphic | `MAN side mask swoosh` — tapered extruded panel per side, flush with the glass band, tip near door 1 | body_shell |
| black front mask mass | `MAN front dark mask band` — dark face panel between grille and windscreen | fascia |
| amber/red side markers | `side marker lamp — amber/red` low on both flanks | lighting |
| dark windscreen visor | `roof front visor band` — broad dark tube across the crown front | roof |
| handle-height crease | `flank character crease` — very subtle paint swell, x −5.2…4.0 | body_shell |
| glossy paint reflections | paint roughness 0.27 → 0.22, metalness 0.4 → 0.45 | — |
| clean graphic flow | `shoulder soft swell` shortened to x ≤ 4.05 so it never crosses the swoosh | body_shell |

The tint (already in `man_coach_smooth_edges_tint.md`) covers the near-black
glass. No pinned name/owner/ledger value changes except the deliberate
`geometryRevision` bump v7 → v8.
