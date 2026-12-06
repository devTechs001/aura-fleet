# Human texture / design research and refinement — development 12

Research and implementation: 2026-12-06. Goal: move away from the toy-like sphere face, while retaining the existing seated driver, usable steering controls and manufacture-first scope.

## Research and decisions

1. **MakeHuman asset/source licence split** — https://static.makehumancommunity.org/about/license.html. The primary project states core graphics assets are CC0; application code is AGPL/GPL. The exact upstream base and eye asset headers explicitly record the September 2020 CC0 release. Only asset data is used here, not MakeHuman application/runtime code.
2. **Anatomical topology, not layered spheres** — pinned MakeHuman `base.obj` and the high-poly eye proxy provide continuous facial forms and a fitted eye pair. Original OBJ sources, revisions, holders, licence and SHA-checked preparation are recorded in [asset credits](../../assets/characters/driver/CREDITS.md).
3. **Skin material / UV design** — https://static.makehumancommunity.org/assets/creatingassets/faq/how_can_i_create_skin_textures.html explains the texture/MHMAT relationship. Photo-based male skin albedos and the brown-eye map are taken from MakeHuman system assets redistributed with explicit CC0 provenance in `ara3d-data@1.3.0`. No community clothing, motion capture or package runtime is imported. npm package metadata, README and `assets/LICENSE.txt` were inspected; archive integrity is recorded in the credits.
4. **Choose traceable, bounded assets** — https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html lists the core system assets as CC0. Several GitHub mirrors returned LFS pointers, not images; these were rejected as texture downloads. A lower-resolution historical npm package was evaluated but not shipped. The selected package supplied 2048-pixel skin sources; derived local maps are 1024-square for predictable WebGL mipmapping and memory cost.

## Implemented

- Continuous anatomical head/neck mesh (4,581 UV-split vertices / 8,716 triangles), preserving smooth source-vertex normals across UV seams.
- Eye proxy fitted through its published weighted base-vertex references, not floating cartoon eyeballs. Separate local eye albedo and clear-coated eye material.
- Three photo-based head albedos selected by the existing appearance control. The skin albedo is sRGB with white base colour, avoiding multiplication by a dark material tint. Untextured arms/hands are colour-matched approximations, not a newly scanned full body.
- Extracted head-only geometry and masked skin atlases: pixels not used by head/neck faces are neutralised. No unclothed body mesh/full-body skin atlas is added to the application.
- Ring-lofted uniform shirt with hem/waist/chest/shoulder/neck shaping, millimetre folds, fitted fabric collar and original subtle tiled twill bump/roughness. Existing articulated sleeves/hands, trousers, shoes and restraint remain.
- Texture loading is same-origin only, with visible `4/4` status, selected-skin failure fallback and disposal of inactive variants/late loads. Assets and generated mesh total less than 1 MB. No runtime CDN/model service or user/biometric photo input.

## Scope, not a photorealism claim

The character is synthetic and anonymous: **not a scan, reconstruction or named real person's likeness**. Anatomical topology and library photographic skin detail improve realism but do not make the entire character photorealistic. The body/hands remain procedural; no measured subsurface scattering, facial motion-capture rig, full-body skinning or certified driver ergonomics is claimed. Assisted regrip and the parked steering geometry from revision 11 are preserved.

Still 26 manufacturing categories and 47 passenger places. Geometry `irizar-study-v12`, order `irizar-factory-v10` invalidates previous geometry/QC evidence. Character remains part of the cockpit, Mercedes runtime/storage remain separate.

## Reproduction / validation

`tools/prepare_scania_human.py SOURCE_DIR` requires Pillow and explicit local source files. Every input is SHA-256 checked before parsing. It extracts/reorients geometry, binds the eye proxy, masks/crops/downsamples the head albedos and writes the manifest. Runtime does not require Python, Pillow, MakeHuman or npm packages. Generated files are checked in; temporary archives/source body assets stay ignored under `.cache/`.

Node coverage validates hashes/licensing metadata, head-only bounds, finite positions/UVs/unit normals, local texture loading/selection/fallback, woven cloth and inactive/late-load disposal. Chromium covers all four actual texture loads, driver/first-person visibility, appearance changes, steering/reach/tilt/rim dragging/hold/centre and mobile views. Executed validation is summarised in [PR #86](https://github.com/devTechs001/aura-fleet/pull/86), including 31 workflow-targeted Node suites, 281 Python tests, two CTest targets, build checks and Chromium driver/manufacturing regressions.
