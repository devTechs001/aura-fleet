"""Offline, explicit-input MakeHuman CC0 head/eye extractor (requires Pillow).

Usage: python tools/prepare_scania_human.py SOURCE_DIR
SOURCE_DIR: base.obj, eyes.obj, eyes.mhclo from pinned upstream in CREDITS.md;
           {deep,warm,light}-high.jpg and eyes_brown.png from ara3d-data 1.3.0.
Never imports MakeHuman application code or ships an unclothed body/texture.
"""
import hashlib
import json
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter


def parse_obj(path):
    vertices, uvs, faces = [], [], []
    group = ''
    for line in path.read_text().splitlines():
        a = line.split()
        if not a:
            continue
        if a[0] == 'v':
            vertices.append(tuple(map(float, a[1:4])))
        elif a[0] == 'vt':
            uvs.append(tuple(map(float, a[1:3])))
        elif a[0] == 'g':
            group = a[1]
        elif a[0] == 'f':
            faces.append((group, [tuple(int(v) - 1 for v in p.split('/')[:2]) for p in a[1:]]))
    return vertices, uvs, faces


def pack(vertices, uvs, faces, crop=None):
    # Average normals by source vertex, not UV seam, so the face has no split seam.
    triangles = [(f[0], f[i], f[i+1]) for f in faces for i in range(1, len(f)-1)]
    normals = [[0., 0., 0.] for _ in vertices]
    for tri in triangles:
        p, q, r = (vertices[v] for v, _ in tri)
        a, b = [q[k]-p[k] for k in range(3)], [r[k]-p[k] for k in range(3)]
        n = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
        for v, _ in tri:
            for k in range(3):
                normals[v][k] += n[k]
    positions, normal, tex, indices, lookup = [], [], [], [], {}
    for tri in triangles:
        for pair in tri:
            if pair not in lookup:
                lookup[pair] = len(lookup)
                v, t = pair
                x, y, z = vertices[v]
                # Native MakeHuman coordinates: face +Z; coach: face +X.
                positions.extend(round(n, 6) for n in ((z-.70)*.1, (y-7.30)*.1, -x*.1))
                nx, ny, nz = normals[v]
                length = math.sqrt(nx*nx+ny*ny+nz*nz) or 1
                normal.extend(round(n/length, 6) for n in (nz, ny, -nx))
                u, w = uvs[t]
                if crop:
                    x0, y0, x1, y1 = crop
                    u, w = (u-x0)/(x1-x0), (w-y0)/(y1-y0)
                tex.extend([round(u, 7), round(w, 7)])
            indices.append(lookup[pair])
    return dict(position=positions, normal=normal, uv=tex, index=indices)


def main():
    src = Path(sys.argv[1])
    expected = {'base.obj': '8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c', 'eyes.obj': 'da2493215b708a344c33dc72f2a9a5b8fa985dcc5a70ad3b208995cf871da8e1', 'eyes.mhclo': 'b183cfe37120ab726f9b3f2ea6cd3a64c44ce7b4bd91a77c841cf70c04f83a0d', 'deep-high.jpg': '0f2c15798eac2e8d787bc0387eca7077a929c524a60f9dbac913f74dcc64db1b', 'warm-high.jpg': '23d0496c7894c7add36bcb96bbb7d597503efa878042125623523f3d42c1f192', 'light-high.jpg': 'e85aafc3b6a3fadf49f7171f8f66003472bb958895fea9b54719bfa3f1b2917c', 'eyes_brown.png': 'c8ecd09d33c3950fa82b85f448e1628dcbc90dff4ea55016a33b61f4f0a3b78a'}
    for name, digest in expected.items():
        actual = hashlib.sha256((src/name).read_bytes()).hexdigest()
        if actual != digest:
            raise ValueError('Source checksum mismatch: '+name)
    out = Path(__file__).resolve().parents[1] / 'assets/characters/driver'
    out.mkdir(parents=True, exist_ok=True)
    body, uv, all_faces = parse_obj(src/'base.obj')
    faces = [f for g, f in all_faces if g == 'body' and all(body[v][1] >= 5.65 for v, _ in f)]
    used_uvs = [uv[t] for f in faces for _, t in f]
    # Integer crop in source pixel space, padded to preserve bilinear sampling.
    width, height = Image.open(src/'deep-high.jpg').size
    bounds = [max(0, math.floor(min(t[k] for t in used_uvs)*[width,height][k])-3) for k in (0,1)]
    bounds += [min([width,height][k], math.ceil(max(t[k] for t in used_uvs)*[width,height][k])+3) for k in (0,1)]
    x0, y0, x1, y1 = bounds
    crop = [x0/width, y0/height, x1/width, y1/height]
    mask = Image.new('L', (width, height))
    draw = ImageDraw.Draw(mask)
    for f in faces:
        draw.polygon([(uv[t][0]*width, (1-uv[t][1])*height) for _,t in f], fill=255)
    mask = mask.filter(ImageFilter.MaxFilter(9))
    for tone in ('deep', 'warm', 'light'):
        image = Image.open(src/f'{tone}-high.jpg').convert('RGB')
        assert image.size == (width, height)
        image = Image.composite(image, Image.new('RGB', image.size, (110,85,70)), mask)
        image.crop((x0, height-y1, x1, height-y0)).resize((1024, 1024), Image.Resampling.LANCZOS).save(out/f'head-{tone}.jpg', quality=91, subsampling=0)
    _, eye_uv, eye_faces = parse_obj(src/'eyes.obj')
    # Bind the eye proxy to this exact neutral head through its published vertex weights.
    lines = (src/'eyes.mhclo').read_text().splitlines()
    start = next(i for i, l in enumerate(lines) if l.startswith('verts ')) + 1
    scales = {}
    for line in lines:
        a = line.split()
        if a and a[0] in ('x_scale', 'y_scale', 'z_scale'):
            k = 'xyz'.index(a[0][0])
            scales[k] = abs(body[int(a[1])][k]-body[int(a[2])][k])/float(a[3])
    eyes = []
    for line in lines[start:]:
        a = line.split()
        if len(a) != 9 or not a[0].isdigit():
            break
        ids, weights, offset = list(map(int, a[:3])), list(map(float, a[3:6])), list(map(float, a[6:9]))
        eyes.append(tuple(sum(body[i][k]*w for i,w in zip(ids,weights))+offset[k]*scales[k] for k in range(3)))
    data = dict(revision=12, source='MakeHuman hm08 CC0', head=pack(body, uv, faces, crop), eyes=pack(eyes, eye_uv, [f for _,f in eye_faces]))
    Image.open(src/'eyes_brown.png').convert('RGB').save(out/'eyes-brown.jpg', quality=94)
    (out/'makehuman_head.js').write_text('/* Derived MakeHuman CC0 head/eye mesh; see CREDITS.md. Generated by tools/prepare_scania_human.py. */\n(function(root){const data='+json.dumps(data,separators=(',',':'))+";if(typeof module!=='undefined'&&module.exports)module.exports=data;else root.AuraScaniaHumanHead=data;})(typeof globalThis!=='undefined'?globalThis:this);\n")
    manifest = {p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(out.iterdir()) if p.suffix in ('.jpg','.js')}
    (out/'manifest.json').write_text(json.dumps(manifest, indent=2)+'\n')
    print('Head vertices',len(data['head']['position'])//3,'triangles',len(data['head']['index'])//3,'crop',bounds,'eye vertices',len(eyes))


if __name__ == '__main__':
    main()
