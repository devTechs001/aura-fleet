# Vehicle colour pipeline — why vehicles looked “mostly whitish” in the city

**Date:** 2026-12-07 · **Complaint:** *“vehicles are slightly different as they appear
in the manufacturing and city (mostly whitish)”* · **Status:** researched, fixed.

## 1. The defect: a double-gamma pipeline bug, not the art

Every WebGL view in the project renders with `renderer.outputEncoding =
THREE.sRGBEncoding` (three.js r128). In r128 a material's `.color` is used as
**linear** radiance, and the renderer re-encodes to sRGB on output. Hex/CSS
swatches are authored in **sRGB** (IEC 61966-2-1) — so an un-converted hex goes
through `sRGB → (misread as linear) → light → sRGB` and lands *much lighter*
than authored. The community name for the symptom is literally “sRGBEncoding
makes the whole scene white”; an r128→r185 migration report calls it *“a double
gamma, which makes the whole image too bright … a lot of teams treat this as
‘the art needs a color pass,’ when it’s actually a pipeline bug.”*

The city surfaces were already repaired (`AuraNairobiDetail.linearMaterial`,
`AuraCityAppearance.decodeRoots`, `road_surface.js`) with the note *“Three r128
numeric colors … washing broad city surfaces towards white”*. **Vehicle
materials were deliberately excluded** from those surface passes
(“preserve vehicle/paint/light materials”) and no vehicle-side decode existed —
so the coaches, cars and figures kept the wash. The same vehicle therefore
looked right in the software review rasteriser (which paints raw hex as sRGB)
and in the review photos, but pale/whitish in every WebGL view; and because the
manufacturing pages mix tone-mapping presets (none / 0.85 / 0.9 / 1.1 vs the
city’s 1.04), the vehicle also looked *slightly different* between
manufacturing and city.

## 2. Measured wash (neutral light, output-encoding round trip)

Old pipeline: authored sRGB hex used as linear → sRGB-encoded on output.
New pipeline: `Color.convertSRGBToLinear()` at build (three’s documented r128
recipe) → true colour out. Values computed with the IEC 61966-2-1 transfer
function (see §4).

| Paint (source) | Authored sRGB | Old pipeline display | New pipeline display |
| --- | --- | --- | --- |
| AURA Obsidian `0x343b43` (Tourismo default) | (52, 59, 67) | **(125, 132, 140)** | (52, 59, 67) |
| Mercedes Polar White `0xeef0f2` | (238, 240, 242) | (247, 248, 249) | (238, 240, 242) |
| Silver Arrow `0xb0b5ba` | (176, 181, 186) | (216, 219, 222) | (176, 181, 186) |
| BASF black `0x111318` | (17, 19, 24) | **(73, 77, 86)** | (17, 19, 24) |
| BASF gray `0x6f747b` | (111, 116, 123) | (176, 180, 185) | (111, 116, 123) |
| BASF blue `0x1d3f76` | (29, 63, 118) | (95, 136, 181) | (29, 63, 118) |
| BASF red `0x8f1d22` | (143, 29, 34) | (197, 95, 102) | (143, 29, 34) |
| MAN Bavarian Cobalt `0x184e9e` | (24, 78, 158) | (86, 150, 206) | (24, 78, 158) |
| Flix Lime `0x73d700` | (115, 215, 0) | (179, 237, 0) | (115, 215, 0) |

Every paint — especially the dark ones that make up the fleet — washed toward
white; black became mid-grey and the dark Obsidian coach became “mostly
whitish”. ACES tone mapping in the city lifts midtones further, so the city was
the worst case.

## 3. The fix (this PR)

1. **Decode once at build time, browser only.** `tools/vehicle_color.js`
   (`AuraVehicleColor`) converts `material.color` and `material.emissive` with
   `convertSRGBToLinear()` and flags the material
   (`userData.colorEncoding/emissiveEncoding = 'srgb-decoded'`) so the city
   surface passes can never double-decode it. Node consumers (unit tests, the
   `render_review.js` software rasteriser) keep raw sRGB hex — their contract
   pins stay valid and review PNGs unchanged.
2. **Every vehicle builder decodes its own tree at the end of `build()`** —
   `buildCoachExperience`/`buildCurrentVehicle` (garage coach), `AuraManCoach`,
   `AuraScaniaIrizar`, `AuraTrafficFleet`, `AuraGleBenz`, plus the city’s
   articulated figures. `setPaint()` re-decodes when the target is decoded, so
   runtime livery swaps stay colour-correct.
3. **One vehicle-view tone preset everywhere.** All vehicle-display pages adopt
   the test-pinned city standard: `outputEncoding = sRGBEncoding`,
   `ACESFilmicToneMapping`, `toneMappingExposure = 1.04`
   (`tests/ui_bundle_tests.js` pins the city value). The study/manufacturing
   pages moved from none / 0.85 / 0.9 / 1.1 to 1.04, so the same vehicle no
   longer changes look between the manufacturing views and the city.

## 4. Transfer-function reference (IEC 61966-2-1)

```
decode sRGB→linear:  C_lin = C_srgb/12.92                     (C_srgb ≤ 0.04045)
                     C_lin = ((C_srgb+0.055)/1.055)^2.4        (C_srgb > 0.04045)
encode linear→sRGB:  C_srgb = 12.92·C_lin                      (C_lin ≤ 0.0031308)
                     C_srgb = 1.055·C_lin^(1/2.4) − 0.055      (C_lin > 0.0031308)
```

three.js r128: `Color.convertSRGBToLinear()` implements the decode; renderer
`outputEncoding = sRGBEncoding` performs the encode.

## 5. Sources

- three.js color-management guide (r128 recipe `material.color.setHex(0x4285f4)
  .convertSRGBToLinear()`): gist.github.com/jonlo/b76884fd391c9fe137b0a22806b417ea
  (“Three color management in three.js”)
- Don McCurdy, *Color management in three.js* (2020): donmccurdy.com/2020/06/17/
  color-management-in-threejs/ — linear-workflow rules for materials/lights/renderer
- three.js forum, *“sRGBEncoding Makes the Whole Scene White”* (2022):
  discourse.threejs.org/t/srgbencoding-makes-the-whole-scene-white/40645
- *Three.js r128 → r185: A Field Record of an Engine Upgrade* (2026):
  miduo100.com/en/article/174/ — r128 double-gamma “too bright … pipeline bug”
- IEC 61966-2-1 sRGB transfer function: polyverse.dev/articles/colorspaces.html;
  salivity.github.io/glsl/article/convert-linear-rgb-to-s-rgb-in-glsl
- Repo precedents: `tools/nairobi_detail.js` (`linearMaterial` + wash note),
  `tools/city_appearance.js` (`decodeRoots`), `tools/road_surface.js`
  (`userData.colorEncoding='srgb-decoded'` flag convention)

## 6. Known limits

- Canvas `map` textures created by `makeMaterials` are now tagged
  `encoding = sRGBEncoding` (colour data). Raw texture paths outside the vehicle
  builders (terminal signage, city furniture) are city-surface scope and follow
  their own passes.
- Dynamic runtime colour writes (`setRGB` in city FX) intentionally stay raw
  linear writes; only authored hex swatches are decoded.
