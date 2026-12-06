# Driver head / skin asset provenance

## Geometry — MakeHuman hm08

The extracted anatomical head/neck and fitted eye mesh are derived from the MakeHuman core assets, explicitly released under **CC0 1.0 Universal** in September 2020 by Data Collection AB, Joel Palmius and Jonas Hauquier. Full dedication: [LICENSE-CC0.md](LICENSE-CC0.md).

Pinned upstream: `makehumancommunity/makehuman` commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`.

- https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj
- https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/eyes/high-poly/high-poly.obj
- https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/eyes/high-poly/high-poly.mhclo
- https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md

No MakeHuman application/source code is copied. The code and assets have different licences; https://static.makehumancommunity.org/about/license.html explains the split.

## Photographic skin / eye albedo — MakeHuman system assets

Source distribution: **`ara3d-data@1.3.0`**, npm, `package/assets/textures/`:

- `skin_young_african_male.jpg` → head-deep.jpg
- `skin_young_asian_male.jpg` → head-warm.jpg
- `skin_young_caucasian_male.jpg` → head-light.jpg
- `eyes_brown.png` → eyes-brown.jpg

Package `assets/LICENSE.txt` identifies its MakeHuman base mesh, skin and eyes as CC0, with the same September 2020 dedication/holders above. Package README and npm metadata also identify the data as CC0. No community clothing, motion-capture data or runtime code from that package is used.

Registry: https://registry.npmjs.org/ara3d-data/-/ara3d-data-1.3.0.tgz

Published archive integrity: `sha512-KxvU3qunHz7aoHeVKOutUVeq+6evcTOJ8wOeTfM/GPve5LTmQjPm8YHudy6/t4MTWPotwo2xPW82iZqL0gIQsw==`

The `makehuman-data@0.0.2` archive and several GitHub mirrors were inspected during research but are **not** the shipped texture source. LFS mirror pointers were not treated as image files.

## Adaptations / scope

`tools/prepare_scania_human.py` extracts only anatomical head/neck faces, preserves UV seams with smooth source-vertex normals, adapts the eye proxy using the published vertex weights, and reorients/scales to the coach cockpit. Texture pixels not used by the extracted head are masked to a neutral background; no unclothed body mesh or full-body skin atlas is shipped. Files are served locally, with no runtime dependency, CDN, model service or external image request.

The body/uniform, fabric microdetail, seated pose and assisted steering regrip are original project work. These meshes and library photographic skin details make a **synthetic anonymous character**, not a scan, reconstruction or authorised likeness of a named/identifiable real person. No biometric/user photos were used. Mesh topology/albedo alone do not promise photorealism: there is no measured skin subsurface scattering, facial rig or motion capture.

Generated asset SHA-256 values are in `manifest.json`. Offline preparation requires Pillow and explicit local source files; source checksums are verified before generation. Accessed 2026-12-06.
