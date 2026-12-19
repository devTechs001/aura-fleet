#!/usr/bin/env node
/* Geometry-accurate review renders: build the real coach meshes and software-
 * rasterise them (flat shading, painter's algorithm) to PNG. Dev tool only. */
'use strict';
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const T = require('../tools/web/three.min');
const P = require('../tools/vehicle_parts.js');

// ---------- minimal PNG writer ----------
function crc32(buf) {
  let c, table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); table[n] = c; }
  }
  c = -1;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function writePNG(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))
  ]));
}

// ---------- collect triangles ----------
function collect(root) {
  root.updateMatrixWorld(true);
  const tris = [];
  const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const m = new T.Matrix3();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.visible) return;
    const g = o.geometry, pos = g.attributes && g.attributes.position;
    if (!pos) return;
    const col = (o.material && o.material.color) ? o.material.color : new T.Color(0x888888);
    const srgb = col.clone ? col.clone() : new T.Color(col.r, col.g, col.b);
    const emi = (o.material && o.material.emissive && (o.material.emissiveIntensity || 0) > 0.35 && (o.material.emissive.r + o.material.emissive.g + o.material.emissive.b) > 0.02) ? (() => {
      const e = o.material.emissive.clone(); return e;
    })() : null;
    const glassy = !!(o.material && (o.material.transparent || o.name === 'glass'));
    const idx = g.index ? g.index.array : null;
    const n = idx ? idx.length : pos.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const i0 = idx ? idx[i] : i, i1 = idx ? idx[i + 1] : i + 1, i2 = idx ? idx[i + 2] : i + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
      tris.push({ a: [a.x, a.y, a.z], b: [b.x, b.y, b.z], c: [c.x, c.y, c.z], col: srgb, emi, glassy, alpha: glassy ? Math.min(0.85, Math.max(0.15, typeof o.material.opacity === 'number' ? o.material.opacity : 0.45)) : 1 });
    }
  });
  return tris;
}

// ---------- rasterise ----------
function render(tris, camPos, camTarget, fovDeg, w, h, file, label) {
  const bg = [204, 212, 220], ground = [168, 176, 184];
  const px = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = y / h, col = t > 0.72 ? ground : bg;
    const i = (y * w + x) * 3;
    px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2];
  }
  const cam = new T.PerspectiveCamera(fovDeg, w / h, 0.1, 500);
  cam.position.set(...camPos); cam.lookAt(new T.Vector3(...camTarget));
  cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const proj = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const L1 = new T.Vector3(0.55, 0.72, 0.42).normalize(), L2 = new T.Vector3(-0.5, 0.35, -0.6).normalize();
  const P0 = new T.Vector3(), P1 = new T.Vector3(), P2 = new T.Vector3(), N = new T.Vector3(), E1 = new T.Vector3(), E2 = new T.Vector3();
  const list = [];
  for (const t of tris) {
    P0.fromArray(t.a); P1.fromArray(t.b); P2.fromArray(t.c);
    E1.subVectors(P1, P0); E2.subVectors(P2, P0); N.crossVectors(E1, E2).normalize();
    const cx = (t.a[0] + t.b[0] + t.c[0]) / 3, cy = (t.a[1] + t.b[1] + t.c[1]) / 3, cz = (t.a[2] + t.b[2] + t.c[2]) / 3;
    // Farthest-vertex depth, not centroid: big shell cap triangles have centroids
    // far from the pixels they cover, so centroid sort mis-layers small proud
    // details (window bands, mouldings) behind the body they sit on — the cause
    // of white "wedge"/streak artefacts. Max-vertex depth draws the larger,
    // farther-reaching surface first, so proud details paint on top.
    let depth = -Infinity;
    for (const p of [t.a, t.b, t.c]) {
      const dd = (p[0] - cam.position.x) ** 2 + (p[1] - cam.position.y) ** 2 + (p[2] - cam.position.z) ** 2;
      if (dd > depth) depth = dd;
    }
    list.push({ t, N: [N.x, N.y, N.z], depth, cx, cy, cz });
  }
  list.sort((p, q) => q.depth - p.depth);
  const sp = new T.Vector3();
  for (const item of list) {
    const { t, N } = item;
    const pts = [t.a, t.b, t.c].map(p => {
      sp.fromArray(p).applyMatrix4(proj);
      return [(sp.x * 0.5 + 0.5) * w, (1 - (sp.y * 0.5 + 0.5)) * h];
    });
    const area = Math.abs((pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[2][0] - pts[0][0]) * (pts[1][1] - pts[0][1])) / 2;
    if (area < 0.4) continue;
    if (pts.every(p => p[0] < -4 || p[0] > w + 4 || p[1] < -4 || p[1] > h + 4)) continue;
    const d1 = N[0] * L1.x + N[1] * L1.y + N[2] * L1.z, d2 = N[0] * L2.x + N[1] * L2.y + N[2] * L2.z;
    const lam = 0.78 + 0.38 * Math.abs(d1) + 0.16 * Math.abs(d2);
    let r, g, b;
    if (t.emi) {
      r = t.emi.r * 235; g = t.emi.g * 235; b = t.emi.b * 235;
    } else {
      r = t.col.r * 255 * lam; g = t.col.g * 255 * lam; b = t.col.b * 255 * lam;
      if (t.glassy) { r = r * 0.55 + 40; g = g * 0.6 + 55; b = b * 0.65 + 68; }
    }
    // scanline fill
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.max(0, Math.floor(Math.min(...xs))), maxX = Math.min(w - 1, Math.ceil(Math.max(...xs)));
    const minY = Math.max(0, Math.floor(Math.min(...ys))), maxY = Math.min(h - 1, Math.ceil(Math.max(...ys)));
    const [x0, y0] = pts[0], [x1, y1] = pts[1], [x2, y2] = pts[2];
    const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(den) < 1e-9) continue;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px0 = x + 0.5, py0 = y + 0.5;
      const l0 = ((y1 - y2) * (px0 - x2) + (x2 - x1) * (py0 - y2)) / den;
      const l1 = ((y2 - y0) * (px0 - x2) + (x0 - x2) * (py0 - y2)) / den;
      const l2 = 1 - l0 - l1;
      if (l0 < -0.001 || l1 < -0.001 || l2 < -0.001) continue;
      const i = (y * w + x) * 3;
      if (t.glassy) {
        const al = t.alpha, bl = 1 - al;
        px[i] = Math.min(255, Math.max(0, px[i] * bl + r * al));
        px[i + 1] = Math.min(255, Math.max(0, px[i + 1] * bl + g * al));
        px[i + 2] = Math.min(255, Math.max(0, px[i + 2] * bl + b * al));
      } else {
        px[i] = Math.min(255, Math.max(0, r)); px[i + 1] = Math.min(255, Math.max(0, g)); px[i + 2] = Math.min(255, Math.max(0, b));
      }
    }
  }
  writePNG(file, w, h, px);
  console.log('rendered', file, label, tris.length, 'tris');
}

function frame(tris) {
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const t of tris) for (const p of [t.a, t.b, t.c]) for (let i = 0; i < 3; i++) {
    if (p[i] < mn[i]) mn[i] = p[i]; if (p[i] > mx[i]) mx[i] = p[i];
  }
  return { mn, mx, cx: (mn[0] + mx[0]) / 2, cy: (mn[1] + mx[1]) / 2, cz: (mn[2] + mx[2]) / 2, len: mx[0] - mn[0], hgt: mx[1] - mn[1] };
}

// ---------- build the buses ----------
const outDir = path.join(__dirname, '..', 'docs', 'review');
fs.mkdirSync(outDir, { recursive: true });

console.log('building Mercedes Tourismo…');
const merc = P.buildCurrentVehicle(T);
const mercTris = collect(merc.group);
const F = frame(mercTris);
console.log('mercedes frame', F);

// Isolated shared wheel study — tyre/rim realism reference.
{
  const wheelOnly = P.buildWheel(T, P.makeMaterials(T, {}), { r: 0.522 }).group;
  const wTris = collect(wheelOnly);
  render(wTris, [1.28, 0.30, 0.92], [0, 0, 0], 32, 960, 720, path.join(outDir, 'wheel_study_close.png'), 'shared wheel study 295/80 R22.5');
}

const W = 1280, H = 800;
render(mercTris, [F.cx + 15, F.cy + 4.2, F.cz + 10.5], [F.cx, F.cy + 1.2, F.cz], 30, W, H, path.join(outDir, 'tourismo_front34.png'), 'front 3/4');
render(mercTris, [F.cx + 0.4, F.cy + 3.4, F.cz + 24], [F.cx, F.cy + 1.1, F.cz], 26, W, H, path.join(outDir, 'tourismo_side.png'), 'side');
render(mercTris, [F.cx - 14, F.cy + 4.0, F.cz - 9.5], [F.cx - 1.5, F.cy + 1.2, F.cz], 30, W, H, path.join(outDir, 'tourismo_rear34.png'), 'rear 3/4');
render(mercTris, [F.cx + 13, F.cy + 2.8, F.cz + 7.2], [F.cx + 6.3, F.cy + 1.75, F.cz], 31, 960, 720, path.join(outDir, 'tourismo_front_close.png'), 'front close');
render(mercTris, [1.55, 1.18, 2.95], [3.668, 0.60, 1.05], 28, 960, 720, path.join(outDir, 'tourismo_wheel_close.png'), 'wheel close');

console.log('building Scania Irizar…');
const S = require('../tools/scania_irizar');
const scania = S.build(T, P);
const scaniaTris = collect(scania.group);
const FS = frame(scaniaTris);
render(scaniaTris, [FS.cx + 17, FS.cy + 5, FS.cz + 11], [FS.cx, FS.cy + 1.2, FS.cz], 30, W, H, path.join(outDir, 'scania_front34.png'), 'scania front 3/4');
render(scaniaTris, [7.2, 1.25, 3.2], [5.21, 0.54, 1.08], 28, 960, 720, path.join(outDir, 'scania_wheel_close.png'), 'scania wheel close');
render(scaniaTris, [5.00, 2.30, -0.20], [6.25, 1.80, -0.30], 56, 960, 720, path.join(outDir, 'scania_cockpit.png'), 'scania cockpit dash/screens');
render(scaniaTris, [9.7, 1.9, 3.3], [7.15, 1.55, 0], 30, 960, 720, path.join(outDir, 'scania_front_close.png'), 'scania front: lamps + windscreen');
render(scaniaTris, [4.6, 3.6, 5.6], [6.9, 2.8, 1.9], 30, 960, 720, path.join(outDir, 'scania_mirror_close.png'), 'scania heavy mirror');

console.log('building MAN Lion’s Coach…');
const MC = require('../tools/man_coach');
const manRoot = new T.Scene();
const man = MC.build(T, manRoot, P);
const manTris = collect(man.group);
const FM = frame(manTris);
render(manTris, [FM.cx + 13.5, FM.cy + 4, FM.cz + 9.5], [FM.cx, FM.cy + 1.2, FM.cz], 30, W, H, path.join(outDir, 'man_front34.png'), 'man front 3/4');
render(manTris, [1.35, 1.3, 3.55], [3.34, 0.54, 1.08], 28, 960, 720, path.join(outDir, 'man_wheel_close.png'), 'man wheel close');
man.group.updateMatrixWorld(true);
const dh = man.driver.head.getWorldPosition(new T.Vector3());
// Driver close-up: hide glazing, passenger seating and roof furniture so the
// rasterizer sees the driver, wheel and dash from the gangway; restore after.
const hidden = [];
man.group.traverse(o => {
  if (!o.isMesh || !o.visible) return;
  const n = (o.name || '').toLowerCase();
  const occluder = /glaz|pane|windscreen|curtain|screen|luggage|ceiling|hat rack|roof|backrest|headrest|bolster|piping|seam|armrest|cushion|lumbar|folding|seat|table|coat/.test(n);
  if (occluder) { o.visible = false; hidden.push(o); }
});
const driverTris = collect(man.group);
render(driverTris, [dh.x + 2.9, dh.y + 0.5, dh.z - 1.15], [dh.x - 0.02, dh.y - 0.18, dh.z + 0.02], 38, W, H, path.join(outDir, 'man_driver.png'), 'man driver at the wheel');
for (const o of hidden) o.visible = true;

console.log('building Isuzu Giga site tipper…');
const Iso = require('./isuzu_construction');
const isuzu = Iso.build(T, P, {});
const isoTris = collect(isuzu.group);
const FI = frame(isoTris);
render(isoTris, [FI.cx + 12, FI.cy + 4.5, FI.cz + 9], [FI.cx, FI.cy + 1.1, FI.cz], 30, W, H, path.join(outDir, 'isuzu_front34.png'), 'isuzu giga tipper front 3/4');
isuzu.setTipper(38);
const isoRaised = collect(isuzu.group);
render(isoRaised, [FI.cx - 11, FI.cy + 5, FI.cz + 8.5], [FI.cx, FI.cy + 1.4, FI.cz], 30, W, H, path.join(outDir, 'isuzu_tipper_raised.png'), 'isuzu tipper raised');
isuzu.setTipper(0);
render(isoTris, [2.86, 1.05, 3.1], [2.30, 0.54, 1.05], 28, 960, 720, path.join(outDir, 'isuzu_wheel_close.png'), 'isuzu wheel close (vertical lug tread)');

console.log('building Isuzu Giga 8×4 transit mixer…');
const isomixer = Iso.buildMixer(T, P, {});
const mixTris = collect(isomixer.group);
const FMx = frame(mixTris);
render(mixTris, [FMx.cx + 12, FMx.cy + 4.5, FMx.cz + 9], [FMx.cx, FMx.cy + 1.2, FMx.cz], 30, W, H, path.join(outDir, 'isuzu_mixer_front34.png'), 'isuzu giga mixer front 3/4');
render(mixTris, [FMx.cx - 11.5, FMx.cy + 3.4, FMx.cz + 8.2], [FMx.cx - 1.2, FMx.cy + 1.6, FMx.cz], 30, W, H, path.join(outDir, 'isuzu_mixer_rear34.png'), 'isuzu mixer rear: hopper, chute, ladder');
render(mixTris, [2.2, 3.6, 5.2], [-0.6, 2.2, 0], 34, 960, 720, path.join(outDir, 'isuzu_mixer_drum_close.png'), 'isuzu mixer drum: spiral bead + rings');

console.log('building Isuzu Giga 6×4 site hauler…');
const isohauler = Iso.buildHauler(T, P, {});
const haulTris = collect(isohauler.group);
const FH = frame(haulTris);
render(haulTris, [FH.cx + 13, FH.cy + 5, FH.cz + 10], [FH.cx, FH.cy + 1.2, FH.cz], 30, W, H, path.join(outDir, 'isuzu_hauler_front34.png'), 'isuzu giga site hauler front 3/4');
isohauler.setTrailerTip(42);
const haulTipTris = collect(isohauler.group);
render(haulTipTris, [FH.cx - 11, FH.cy + 5.5, FH.cz + 9], [FH.cx - 1.5, FH.cy + 1.6, FH.cz], 30, W, H, path.join(outDir, 'isuzu_hauler_tipping.png'), 'isuzu hauler trailer tipping');
isohauler.setTrailerTip(0);

console.log('done');


console.log('passengers done');

// Mercedes-Benz GLE (W167): researched dimensions, front 3/4 hero shot.
{
  const Gle = require('./gle_benz.js');
  const gle = Gle.build(T, {});
  const gleTris = collect(gle.group);
  render(gleTris, [5.6, 2.35, 4.3], [0.1, 0.95, 0], 34, W, H, path.join(outDir, 'gle_front34.png'), 'Mercedes-Benz GLE 450 4MATIC (W167) · front 3/4');
  render(gleTris, [-5.2, 2.1, -4.6], [-0.1, 1.0, 0], 34, 960, 720, path.join(outDir, 'gle_rear34.png'), 'GLE rear 3/4');
}
console.log('gle done');

// Traffic lineup: the researched civilian fleet with the GLE hero (ETS2-style
// spread: class variety + BASF 2024 colours).
{
  const Fleet = require('./traffic_fleet.js');
  const yard = new T.Group();
  const order = ['gle','sedan','suv','compact','pickup','van','minibus','truck'];
  const showColors = [undefined, 0xe9eaeb, 0x8f1d22, 0x1d3f76, 0x6f747b, 0xe9eaeb, 0xd8b428, 0xe9eaeb];
  const built = [];
  order.forEach((name, i) => {
    const v = Fleet.build(T, { class: name, seed: 41 + i * 7, color: showColors[i] });
    v.group.position.x = (i % 4) * 7.6 - 11.4;
    v.group.position.z = Math.floor(i / 4) * 9.0 - 4.5;
    v.group.rotation.y = 0.5;
    yard.add(v.group); built.push(v);
  });
  const lineTris = collect(yard);
  render(lineTris, [15, 11.5, 21], [-1.5, 1.2, -1], 27, W, H, path.join(outDir, 'traffic_lineup.png'), 'traffic fleet · researched classes + BASF 2024 colours');
  for (const v of built) v.dispose();
}
console.log('traffic lineup done');

// Rain on the windscreen: researched flakes, droplets and the real wiper
// mid-sweep (heavy rain, wipers on HI).
{
  const ManCoach = require('./man_coach.js');
  const rainScene = new T.Scene();
  const man3 = ManCoach.build(T, rainScene, P);
  man3.setRain(15);
  man3.setWiper('hi');
  for (let i = 0; i < 40; i++) man3.update(0.05); // mid-sweep, droplets on glass
  const rainTris = collect(man3.group);
  render(rainTris, [8.6, 3.4, 4.2], [5.5, 2.0, -0.2], 34, W, H, path.join(outDir, 'rain_windscreen.png'), 'heavy rain on the windscreen · wipers sweeping · researched flakes');
}
console.log('rain done');

console.log('building Isuzu Gala SHD bus…');
const IsoBus = require('./isuzu_bus');
const isobus = IsoBus.build(T, P, {});
const busTris = collect(isobus.group);
const FB = frame(busTris);
render(busTris, [FB.cx + 16, FB.cy + 6.0, FB.cz + 12.5], [FB.cx, FB.cy + 1.5, FB.cz], 34, W, H, path.join(outDir, 'isuzu_bus_front34.png'), 'isuzu gala shd front 3/4');
render(busTris, [FB.cx - 17, FB.cy + 5.4, FB.cz + 9.5], [FB.cx - 3.0, FB.cy + 1.5, FB.cz], 34, 960, 720, path.join(outDir, 'isuzu_bus_rear34.png'), 'isuzu gala shd rear 3/4: three vertical tail lamps');
render(busTris, [11.2, 3.3, 5.0], [4.6, 1.9, 0], 42, 960, 720, path.join(outDir, 'isuzu_bus_face.png'), 'isuzu bus face: windscreen, pillars, bumper');
render(busTris, [4.75, 1.35, 4.3], [3.0, .60, 1.02], 30, 960, 720, path.join(outDir, 'isuzu_bus_wheel_close.png'), 'isuzu bus wheel + arch trim close');
// parts manufacturing view: every part kitted on the factory floor
for (const stage of isobus.stages) for (const p of stage.parts) {
  const sl = p.userData.slot; p.position.set(sl[0], sl[1], sl[2]);
}
const kitTris = collect(isobus.group);
render(kitTris, [22, 17, 26], [0, 0.6, -0.6], 44, W, H, path.join(outDir, 'isuzu_bus_parts_kitted.png'), 'parts manufacturing: kit staged on the factory floor (8 stations)');
console.log('bus done');

console.log('building MAN TGS construction studies…');
const ManCon = require('./man_construction');
const manTip = ManCon.build(T, P, {});
manTip.setTipper(38);
const manTipTris = collect(manTip.group);
render(manTipTris, [10.5, 4.6, 11.5], [-0.2, 1.6, 0], 36, W, H, path.join(outDir, 'man_tipper_front34.png'), 'man tgs 8x4 site tipper front 3/4 · body raised 38°');
const manMix = ManCon.buildMixer(T, P, {});
const manMixTris = collect(manMix.group);
render(manMixTris, [11.5, 4.8, 11.0], [-1.2, 1.9, 0], 36, W, H, path.join(outDir, 'man_mixer_front34.png'), 'man tgs 8x4 transit mixer front 3/4 · EM10R drum at 11.5°');
console.log('man construction done');
console.log('building MAN TGS site hauler (machine 3)…');
const manHaul = ManCon.buildHauler(T, P, {});
const manHaulTris = collect(manHaul.group);
render(manHaulTris, [17, 7.5, 13.5], [-1.8, 1.9, 0], 36, W, H, path.join(outDir, 'man_hauler_front34.png'), 'man tgs 6x4 site hauler front 3/4 · tractor + 24 m3 tipper semi');
manHaul.setTrailerTip(38);
render(manHaulTris, [-15, 9.5, 12.5], [-5.2, 2.8, 0], 38, W, H, path.join(outDir, 'man_hauler_tipping.png'), 'man hauler trailer tipping 38° · HYVA front hoist');
manHaul.dispose();
console.log('man hauler done');
