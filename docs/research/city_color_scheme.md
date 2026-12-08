# City colouring scheme — respecting individual colours & effects

**Task:** after the vehicle paint fix (see `vehicle_color_pipeline.md`), review the
**city** colouring scheme so every individual (building, person, fixture, lamp,
glow, sky) displays its **authored** colours and effects. Status: audited
2026-12-08 against base `1fb2cc8`, fixed in the same branch series.

## 1. The pipeline rule (recap)

three.js r128 + `renderer.outputEncoding = sRGBEncoding` (the city standard,
test-pinned in `tests/ui_bundle_tests.js`):

- Shader-linear slots — `material.color`, `material.emissive`, `Light.color`,
  `Light.groundColor`, `Fog.color`, additive glow literals — hold **linear**
  radiance. Authored display (sRGB, IEC 61966-2-1) values must be decoded once:
  `C_lin = ((C_srgb+0.055)/1.055)^2.4` (÷12.92 for `C_srgb ≤ 0.04045`).
- Display-space slots — `gl.clearColor` (`renderer.setClearColor`), texture
  sRGB maps, 2D canvas — take sRGB **as-is**; do NOT decode.
- The vehicle/city builders already decode most surfaces
  (`linearMaterial`+`cityLinearColor`, `decodeRoots`+`scene38Decoded`,
  `road_surface`+`colorEncoding`, vehicle builders + `srgb-decoded` flags).
  The scheme's remaining gaps are listed below.

**Swatch vs ratio rule (where the line sits):**

| Value kind | Example | Treatment |
|---|---|---|
| displayed swatch into a standard-pipeline linear slot | hex paints, `emissive` colours, `Light.color`, `Fog.color`, glow hues fed to `totalEmissiveRadiance` (`vec3(1.0,0.69,0.37)`) | decode at the sink |
| displayed swatch into bare `ShaderMaterial` `gl_FragColor` (no `encodings_fragment`) | street-lamp additive pool `vec3(1.0,0.76,0.46)` | keep raw — output is written display-space |
| `renderer.setClearColor` | sky tint `skyC` | keep raw — `gl.clear` is display-space |
| tint multiplier / stylisation ratio | `diffuseColor.rgb*=vec3(1.12,1.06,.94)`, blade/tree greyscale vertex tints | leave raw (ratios, not swatches) |
| data already encoded | colour textures tagged `sRGBEncoding`, sky `base*base` approximation in `terrain_nature.createSky` | leave as-is |

## 2. Audit — where individual colours/effects were disrespected

"washed" = what the old pipeline DISPLAYED (`sRGBencode(authored_as_linear)`).
Decoded displays exactly the authored value.

| Site (individual) | authored | old displayed (washed) | sink |
|---|---|---|---|
| Window-glow amber (night shader) | (255,175,94) | (255,216,163) | `totalEmissiveRadiance` literal |
| Window-glow ivory / cool / teal | (255,229,183)/(158,201,255)/(114,232,211) | (255,243,220)/(206,230,255)/(178,245,235) | same |
| Street-lamp lens glow | `0xffe6bd` (255,230,189) | (255,244,223) | `lens.emissive` |
| Street-lamp pool (additive) | (255,193,117) | (255,226,180) | additive `gl_FragColor` literal |
| Terminal lamp glow | `0xffe9b0` | (255,242,201) | `lampMat.emissive` |
| Roadside lamp runtime glow | `0xffdf8a` | (255,240,194) | `_lampMat.emissive.setHex` |
| Tower beacon | `0xef4444` (239,68,68) | (248,141,141) pink | `MeshBasicMaterial` |
| Crane boom red | `0xc23b32` | (226,132,122) | `MeshStandardMaterial` |
| Terminal green fascia (+glow) | `0x0e7a52` / `0x0b5f40` | (66,184,154)/(59,164,137) mint | material + emissive |
| LED board glow | `0xf59e0b` | (251,206,59) | `emissive` |
| Hall glass | `0x8fc3e8` | (197,227,245) | `color` |
| Sky tint (fog + hemisphere) | (140,183,242) | (196,220,249) | `fog.color`, `hemi.color` |
| Night "moon" light | `0x93c5fd` | (200,228,254) | `sunLight.color.setHex` |
| Sun disc runtime | setRGB(1.0, .96−…, .84−…) | pale white | `sunOrb.coreMat.color` |
| Birds | `0x303b46` (48,59,70) | (120,132,143) | `MeshBasicMaterial` |
| Building doors | `0x353d42` | (126,134,139) | `color` |
| Foundations | `0xb3b0a5` | (218,216,210) | `color` (map already sRGB ✓) |
| Facade canvas textures | 4 wall palettes | all pale | `CanvasTexture` map/emissiveMap without `sRGBEncoding` |
| Grass / land | `0x8b9c52` / `0xa5ae85` | (195,205,154)/(210,215,191) | `color` |
| River flood states | `0x77745b`/`0x527b77` | (214,211,190)/(163,190,185) | runtime `setHex` |

Already correct (respectful) — and kept: `road_surface` profiles (decode +
`colorEncoding` flag), `nairobi_detail.linearMaterial` surfaces, `decodeRoots`
skip flags (`scene38Decoded`, `cityLinearColor`, `srgb-decoded`) which make every
pass leave already-decoded individuals alone, per-building `facadeKey`
palettes (colour is part of the key — no shared-material flattening),
`facadeMaterial`'s GLSL `citySRGB()` for its literal swatches, `createSky`'s
`base*base` manual decode, `corridor_bulk` glow decode, per-person
`PED_SHIRTS`/`SKIN_TONES`/`TROUSER_COLS` (decoded at figure build end by
`AuraVehicleColor.decodeVehiclePalette`).

## 3. Fix

1. **`tools/vehicle_color.js`** — `decodeTree` also decodes **lights**
   (`Light.color` + `Light.groundColor`) in the same idempotent flag scheme;
   `decodeMaterial` accepts flag-less owners (e.g. `THREE.Fog`); new
   `setRgbSrgb(colorObj, r,g,b, owner)` for display-space runtime RGB writes.
2. **`tools/nairobi_detail.js`** — `nightShader` glow literals are compiled
   from JS-decoded values (IEC decode of the four flavours + the warm mix), so
   window-glow **effects** show their authored hues; the pinned shader
   markers (`cityWindow*occupied*uNairobiNight`) are untouched and the four
   flavours stay distinct (`tests/nairobi_detail_tests.js`).
3. **`tools/city_lighting.js`** — lens colour+emissive, fallback metals,
   the additive pool hue and `PointLight` colour decoded at construction.
4. **`tools/terrain_nature.js`** — grass + land material colours decoded
   (shader tint ratios untouched); `createSky` already decodes via `base*base`.
5. **`tools/ambient_life.js`** — bird silhouettes decoded.
6. **`tools/web_preview3d.html`** — `makeFacadeTextures` marks `map` +
   `emissiveMap` `sRGBEncoding` (façade palettes + night window-glow effect);
   end-of-`buildWorld` sweep `AuraVehicleColor.decodeTree(scene)` covers every
   remaining individual (doors, foundations, beacons, mast lamps, LED boards,
   terminal line/lamp mats, orbs, stars, sun/moon/hemi light colours) plus
   `scene.fog`; runtime tod/weather writes re-decode at the linear sinks
   (`flow.material.color`, `sunLight.color`, `hemi.color`, `fog.color`,
   `_lampMat.emissive`, `sunOrb.coreMat.color` — write-then
   `.convertSRGBToLinear()`, display→linear at the sink);
   `renderer.setClearColor(skyC)` and the additive lamp-pool literal stay raw
   (display-space sinks). The lazy `ensureTerrain` ground patch decodes at
   creation.
7. Everything is **flagged**, so the city surface passes (`decodeRoots`,
   `linearMaterial`, road pass) never double-decode an individual; node tests
   and `render_review.js` keep raw sRGB where their contracts say so.

## 4. Sources

- three.js r128 colour-management behaviour + "double gamma" wash — see
  `vehicle_color_pipeline.md` §5 (gist.jonlo/THREE_COLORSPACE_MANAGEMENT,
  donmccurdy 2020/06/17, discourse.threejs.org/t/40645, miduo100.com/en/article/174).
- IEC 61966-2-1 transfer functions — `vehicle_color_pipeline.md` §4
  (polyverse.dev/articles/colorspaces.html, salivity.github.io/glsl).
- three r128 source semantics used for the sink table: `WebGLBackground`
  clear writes raw (display), `fog_fragment` mixes in linear, lights multiply
  in linear, `encodings_fragment` encodes linear→sRGB on output.

## 5. Limits / non-goals

- Shader **tint ratios** in facade/land/road shaders (frames, reveals, dust,
  growth mixes) are stylisation multipliers — deliberately untouched.
- `terrain_nature.createSky`'s `base*base` stays its documented approximation.
- Mombasa skyline study page (`skyline_study.html`) is a separate synthetic
  study, not the city scheme — out of scope.
- Node consumers that pin raw sRGB hex (`traffic_fleet_tests.js` `setPaint`)
  keep raw semantics; city modules decode unconditionally at construction
  (same as `road_surface`, pinned decoded in `natural_city_tests.js`).
