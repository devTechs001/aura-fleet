/* Integrated Nairobi CBD + Central Bus Station (way/125299163, Temple Rd).
 * Pinned OSM CBD road network & building footprints + authored 12-bay station.
 * Vehicle dynamics belong to SimLoopBridge; ambient actors are scripted only. */
(function (root) {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const defaultOrbit = Object.freeze({ azimuth: -2.45, elevation: 0.34, distance: 22 });

  const defaultStationCameras = Object.freeze({
    station: Object.freeze({ eye: [1215.6, 66.0, -56.4], target: [1291.4, 2.0, 23.6], fov: 56 }),
    platform: Object.freeze({ eye: [1284.6, 2.05, 22.5], target: [1285.9, 1.9, 12.5], fov: 62 }),
    hall: Object.freeze({ eye: [1300.9, 2.25, 17.2], target: [1292.3, 1.85, 28.2], fov: 58 }),
  });

  const cameraViews = Object.freeze([
    ['chase', 'Chase · follow coach'],
    ['driver', 'Driver · windscreen'],
    ['station', 'Station · CBD aerial'],
    ['dash', 'Driver · instrument cluster'],
    ['cabin', 'Passenger cabin · saloon aisle'],
    ['mirror', 'Right mirror · kerb & bay line'],
    ['front', 'Front · look back'],
    ['rear', 'Rear · low follow'],
    ['left', 'Left side · driver flank'],
    ['right', 'Right side · door & kerb'],
    ['overhead', 'Overhead · street & bay'],
    ['platform', 'Bay B01 · boarding kerb'],
    ['hall', 'Ticket hall · station apron'],
    ['orbit', 'Orbit coach · drag / zoom'],
  ].map(([id, label]) => Object.freeze({ id, label })));

  function cameraPose(T, id, p, coach, orbit = defaultOrbit, stationCams = defaultStationCameras) {
    const origin = new T.Vector3(p.x, p.elevation || 0, -p.y);
    const yaw = p.yaw || 0;
    const forward = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const right = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const point = (a, h, b) =>
      origin.clone().addScaledVector(forward, a).addScaledVector(right, b).add(new T.Vector3(0, h, 0));
    const local = (eye, target, fov = 58) => ({ eye: point(...eye), target: point(...target), fov, interior: false });
    const cams = stationCams || defaultStationCameras;
    const fixed = (cfg) => ({
      eye: new T.Vector3(...cfg.eye),
      target: new T.Vector3(...cfg.target),
      fov: cfg.fov || 58,
      interior: false,
    });
    switch (id) {
      case 'driver':
      case 'dash':
      case 'cabin': {
        const mode = id === 'driver' ? 'cockpit' : id;
        const c = coach.camera(mode);
        return { eye: c.eye, target: c.look, fov: id === 'driver' ? 65 : id === 'dash' ? 62 : 70, interior: true };
      }
      case 'chase':
        return local([-18.5, 7.2, 5.2], [7, 2.0, 0]);
      case 'station':
        return fixed(cams.station || defaultStationCameras.station);
      case 'mirror':
        return local([5.2, 2.25, 1.5], [-7.5, 1.1, 1.75], 54);
      case 'front':
        return local([19, 3.6, -6.5], [0, 1.8, 0], 56);
      case 'rear':
        return local([-19, 3.1, 0], [2, 1.8, 0], 58);
      case 'left':
        return local([0, 2.5, -13.5], [0, 1.8, 0], 56);
      case 'right':
        return local([0, 2.35, 8.4], [0, 1.75, 0], 62);
      case 'overhead':
        return local([0, 42, 0.01], [0, 0, 0], 54);
      case 'platform':
        return fixed(cams.platform || defaultStationCameras.platform);
      case 'hall':
        return fixed(cams.hall || defaultStationCameras.hall);
      case 'orbit': {
        const d = clamp(orbit.distance, 10, 65);
        const e = clamp(orbit.elevation, 0.08, 1.35);
        const a = orbit.azimuth;
        return local([Math.cos(a) * Math.cos(e) * d, 2 + Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d], [0, 2, 0]);
      }
      default:
        throw new RangeError('Unknown terminal camera: ' + id);
    }
  }

  function instanceStatic(T, objects, parent) {
    const buckets = new Map();
    for (const object of objects) {
      object.updateWorldMatrix(true, true);
      object.traverse((o) => {
        if (!o.isMesh || !o.visible || Array.isArray(o.material)) return;
        const key = o.geometry.uuid + ':' + o.material.uuid;
        let b = buckets.get(key);
        if (!b) {
          b = { geometry: o.geometry, material: o.material, matrices: [], shadow: o.castShadow };
          buckets.set(key, b);
        }
        b.matrices.push(o.matrixWorld.clone());
      });
    }
    for (const b of buckets.values()) {
      const mesh = new T.InstancedMesh(b.geometry, b.material, b.matrices.length);
      b.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = b.shadow;
      mesh.receiveShadow = true;
      mesh.name = 'Batched static parts';
      parent.add(mesh);
    }
    objects.forEach((o) => o.removeFromParent());
  }

  function makeFacadeTexture(T, baseHex, winHex, trimHex) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 0, 128, 10);
    ctx.fillRect(0, 118, 128, 10);
    for (let x = 10; x < 120; x += 30) {
      ctx.fillStyle = winHex;
      ctx.fillRect(x, 22, 20, 74);
      ctx.fillStyle = 'rgba(220,238,245,0.22)';
      ctx.fillRect(x + 2, 25, 7, 68);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makePaverTileTexture(T) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#aeb6ba';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#8b9498';
    ctx.lineWidth = 3;
    for (let p = 0; p <= 128; p += 32) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(128, p);
      ctx.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makeAsphaltTexture(T) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#40464a';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % 128;
      const y = (i * 41) % 128;
      ctx.fillStyle = i % 2 ? '#4a5156' : '#363c40';
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    return tex;
  }

  // Geometry bucket helpers: plan (x east, y north) -> Three (x, elev, -y)
  function createBucket(withUV = false) {
    return { pos: [], norm: [], uv: withUV ? [] : null };
  }

  function pushTri(b, ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, uvs) {
    b.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    b.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    if (b.uv && uvs) b.uv.push(...uvs);
  }

  function pushQuad(b, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, nx, ny, nz, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    pushTri(b, x0, y0, z0, x1, y1, z1, x2, y2, z2, nx, ny, nz, [u0, v0, u1, v0, u1, v1]);
    pushTri(b, x0, y0, z0, x2, y2, z2, x3, y3, z3, nx, ny, nz, [u0, v0, u1, v1, u0, v1]);
  }

  function finishBucket(T, b, material, opts = {}) {
    if (!b.pos.length) return null;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(b.norm, 3));
    if (b.uv) geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, material);
    mesh.castShadow = !!opts.castShadow;
    mesh.receiveShadow = opts.receiveShadow !== false;
    if (opts.renderOrder !== undefined) mesh.renderOrder = opts.renderOrder;
    if (opts.name) mesh.name = opts.name;
    return mesh;
  }

  function ensureCCW(pts) {
    let area2 = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      area2 += a[0] * b[1] - b[0] * a[1];
    }
    return area2 >= 0 ? pts : pts.slice().reverse();
  }

  function pushFlatPolygon(T, b, rawPts, yElev, uvScale = 0.25) {
    if (!rawPts || rawPts.length < 3) return;
    const pts = ensureCCW(rawPts);
    const contour = pts.map((p) => new T.Vector2(p[0], p[1]));
    const faces = T.ShapeUtils.triangulateShape(contour, []);
    for (const [i0, i1, i2] of faces) {
      const p0 = pts[i0], p1 = pts[i1], p2 = pts[i2];
      pushTri(
        b,
        p0[0], yElev, -p0[1],
        p1[0], yElev, -p1[1],
        p2[0], yElev, -p2[1],
        0, 1, 0,
        b.uv ? [p0[0] * uvScale, p0[1] * uvScale, p1[0] * uvScale, p1[1] * uvScale, p2[0] * uvScale, p2[1] * uvScale] : null
      );
    }
  }

  function pushBuildingPrism(T, wallBucket, roofBucket, rawPts, minH, topH) {
    if (!rawPts || rawPts.length < 3 || topH <= minH + 0.2) return;
    const pts = ensureCCW(rawPts);
    let perim = 0;
    const vSpan = (topH - minH) / 3.4;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], c = pts[(i + 1) % pts.length];
      const dx = c[0] - a[0], dy = c[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 0.05) continue;
      // Outward normal in Three.js for CCW plan edge (dx, dy) is (dy/len, 0, dx/len)
      const nx = dy / len, nz = dx / len;
      const u0 = perim / 3.2, u1 = (perim + len) / 3.2;
      pushQuad(
        wallBucket,
        a[0], minH, -a[1],
        c[0], minH, -c[1],
        c[0], topH, -c[1],
        a[0], topH, -a[1],
        nx, 0, nz,
        u0, 0, u1, vSpan
      );
      perim += len;
    }
    pushFlatPolygon(T, roofBucket, pts, topH, 0.1);
  }

  function computeMiterNormals(pts) {
    const n = pts.length;
    const segN = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
      const l = Math.hypot(dx, dy) || 1;
      segN.push([-dy / l, dx / l]); // left normal in plan (x, y)
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      if (i === 0) out.push(segN[0]);
      else if (i === n - 1) out.push(segN[n - 2]);
      else {
        const a = segN[i - 1], b = segN[i];
        let mx = a[0] + b[0], my = a[1] + b[1];
        const ml = Math.hypot(mx, my);
        if (ml < 0.25) out.push(b);
        else {
          const scale = Math.min(1.65, 1 / Math.max(0.45, (mx / ml) * b[0] + (my / ml) * b[1]));
          out.push([(mx / ml) * scale, (my / ml) * scale]);
        }
      }
    }
    return out;
  }

  function pushRibbon(b, pts, elevs, width, yBias = 0.016, uvScale = 0.12) {
    if (!pts || pts.length < 2) return;
    const half = width * 0.5;
    const normals = computeMiterNormals(pts);
    let sAcc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const n0 = normals[i], n1 = normals[i + 1];
      const z0 = (elevs ? elevs[i] : 0) + yBias;
      const z1 = (elevs ? elevs[i + 1] : 0) + yBias;
      const seg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (seg < 0.02) continue;
      const l0x = p0[0] + n0[0] * half, l0y = p0[1] + n0[1] * half;
      const r0x = p0[0] - n0[0] * half, r0y = p0[1] - n0[1] * half;
      const l1x = p1[0] + n1[0] * half, l1y = p1[1] + n1[1] * half;
      const r1x = p1[0] - n1[0] * half, r1y = p1[1] - n1[1] * half;
      const v0 = sAcc * uvScale, v1 = (sAcc + seg) * uvScale;
      pushQuad(
        b,
        l0x, z0, -l0y,
        r0x, z0, -r0y,
        r1x, z1, -r1y,
        l1x, z1, -l1y,
        0, 1, 0,
        0, v0, width * uvScale, v1
      );
      sAcc += seg;
    }
  }

  function pushBridgeStructure(structBucket, pts, elevs, width) {
    if (!pts || pts.length < 2) return;
    const half = width * 0.5 + 0.28;
    const normals = computeMiterNormals(pts);
    let pierDist = 14;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const z0 = elevs[i] || 0, z1 = elevs[i + 1] || 0;
      if (z0 < 0.12 && z1 < 0.12) continue;
      const n0 = normals[i], n1 = normals[i + 1];
      const seg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      for (const side of [-1, 1]) {
        const ax = p0[0] + n0[0] * (half * side), ay = p0[1] + n0[1] * (half * side);
        const bx = p1[0] + n1[0] * (half * side), by = p1[1] + n1[1] * (half * side);
        const ix = p0[0] + n0[0] * ((half - 0.28) * side), iy = p0[1] + n0[1] * ((half - 0.28) * side);
        const jx = p1[0] + n1[0] * ((half - 0.28) * side), jy = p1[1] + n1[1] * ((half - 0.28) * side);
        // Parapet top cap
        if (side > 0) {
          pushQuad(structBucket, ax, z0 + 0.82, -ay, ix, z0 + 0.82, -iy, jx, z1 + 0.82, -jy, bx, z1 + 0.82, -by, 0, 1, 0);
        } else {
          pushQuad(structBucket, ix, z0 + 0.82, -iy, ax, z0 + 0.82, -ay, bx, z1 + 0.82, -by, jx, z1 + 0.82, -jy, 0, 1, 0);
        }
        // Outer fascia + girder depth (-0.58 m to +0.82 m)
        const nx = n0[0] * side, nz = -n0[1] * side;
        if (side > 0) {
          pushQuad(structBucket, bx, z1 - 0.58, -by, ax, z0 - 0.58, -ay, ax, z0 + 0.82, -ay, bx, z1 + 0.82, -by, nx, 0, nz);
        } else {
          pushQuad(structBucket, ax, z0 - 0.58, -ay, bx, z1 - 0.58, -by, bx, z1 + 0.82, -by, ax, z0 + 0.82, -ay, nx, 0, nz);
        }
      }
      pierDist += seg;
      if (pierDist >= 28 && z0 >= 2.6) {
        pierDist = 0;
        const r = Math.min(0.85, width * 0.1);
        for (let k = 0; k < 8; k++) {
          const a0 = (k * Math.PI) / 4, a1 = ((k + 1) * Math.PI) / 4;
          const x0 = p0[0] + Math.cos(a0) * r, y0 = p0[1] + Math.sin(a0) * r;
          const x1 = p0[0] + Math.cos(a1) * r, y1 = p0[1] + Math.sin(a1) * r;
          pushQuad(structBucket, x0, 0, -y0, x1, 0, -y1, x1, z0 - 0.5, -y1, x0, z0 - 0.5, -y0, Math.cos(a0), 0, -Math.sin(a0));
        }
      }
    }
  }

  function pushDisc(b, cx, cy, radius, yElev = 0.013, sides = 14) {
    for (let i = 0; i < sides; i++) {
      const a0 = (i * Math.PI * 2) / sides;
      const a1 = ((i + 1) * Math.PI * 2) / sides;
      const x0 = cx + Math.cos(a0) * radius, y0 = cy + Math.sin(a0) * radius;
      const x1 = cx + Math.cos(a1) * radius, y1 = cy + Math.sin(a1) * radius;
      pushTri(b, cx, yElev, -cy, x0, yElev, -y0, x1, yElev, -y1, 0, 1, 0, b.uv ? [0.5, 0.5, 1, 0.5, 0.5, 1] : null);
    }
  }

  function pushKerbRun(b, pts, elevs, roadWidth) {
    if (!pts || pts.length < 2) return;
    const inner = roadWidth * 0.5;
    const outer = inner + 0.24;
    const hTop = 0.145;
    const normals = computeMiterNormals(pts);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const n0 = normals[i], n1 = normals[i + 1];
      const z0 = elevs ? elevs[i] : 0, z1 = elevs ? elevs[i + 1] : 0;
      for (const side of [-1, 1]) {
        const i0x = p0[0] + n0[0] * inner * side, i0y = p0[1] + n0[1] * inner * side;
        const o0x = p0[0] + n0[0] * outer * side, o0y = p0[1] + n0[1] * outer * side;
        const i1x = p1[0] + n1[0] * inner * side, i1y = p1[1] + n1[1] * inner * side;
        const o1x = p1[0] + n1[0] * outer * side, o1y = p1[1] + n1[1] * outer * side;
        if (side > 0) {
          pushQuad(b, o0x, z0 + hTop, -o0y, i0x, z0 + hTop, -i0y, i1x, z1 + hTop, -i1y, o1x, z1 + hTop, -o1y, 0, 1, 0);
          pushQuad(b, i0x, z0, -i0y, i1x, z1, -i1y, i1x, z1 + hTop, -i1y, i0x, z0 + hTop, -i0y, -n0[0], 0, n0[1]);
        } else {
          pushQuad(b, i0x, z0 + hTop, -i0y, o0x, z0 + hTop, -o0y, o1x, z1 + hTop, -o1y, i1x, z1 + hTop, -i1y, 0, 1, 0);
          pushQuad(b, i1x, z1, -i1y, i0x, z0, -i0y, i0x, z0 + hTop, -i0y, i1x, z1 + hTop, -i1y, n0[0], 0, -n0[1]);
        }
      }
    }
  }

  function pushDashedCenterline(b, pts, elevs) {
    if (!pts || pts.length < 2) return;
    let phase = 0;
    const dashLen = 3.2, gapLen = 4.8, cycle = dashLen + gapLen;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
      const z0 = (elevs ? elevs[i] : 0) + 0.028, z1 = (elevs ? elevs[i + 1] : 0) + 0.028;
      const dx = bx - ax, dy = by - ay, seg = Math.hypot(dx, dy);
      if (seg < 0.2) continue;
      const ux = dx / seg, uy = dy / seg, nx = -uy * 0.075, ny = ux * 0.075;
      let s = 0;
      while (s < seg) {
        const mod = (phase + s) % cycle;
        if (mod < dashLen) {
          const d = Math.min(dashLen - mod, seg - s);
          if (d > 0.25) {
            const s1 = s + d;
            const x0 = ax + ux * s, y0 = ay + uy * s;
            const x1 = ax + ux * s1, y1 = ay + uy * s1;
            const za = z0 + ((z1 - z0) * s) / seg, zb = z0 + ((z1 - z0) * s1) / seg;
            pushQuad(b, x0 + nx, za, -(y0 + ny), x0 - nx, za, -(y0 - ny), x1 - nx, zb, -(y1 - ny), x1 + nx, zb, -(y1 + ny), 0, 1, 0);
          }
          s += dashLen - mod + gapLen;
        } else {
          s += cycle - mod;
        }
      }
      phase = (phase + seg) % cycle;
    }
  }

  function pushZebraCrossing(b, cx, cy, yaw, roadWidth) {
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const nx = -sa, ny = ca;
    const halfW = Math.max(2.2, roadWidth * 0.44);
    const stripeLen = 2.8, stripeHalf = 0.24;
    for (let offset = -halfW + 0.55; offset <= halfW - 0.55; offset += 0.95) {
      const sx = cx + nx * offset, sy = cy + ny * offset;
      const a0x = sx - ca * (stripeLen * 0.5), a0y = sy - sa * (stripeLen * 0.5);
      const a1x = sx + ca * (stripeLen * 0.5), a1y = sy + sa * (stripeLen * 0.5);
      pushQuad(
        b,
        a0x + nx * stripeHalf, 0.029, -(a0y + ny * stripeHalf),
        a0x - nx * stripeHalf, 0.029, -(a0y - ny * stripeHalf),
        a1x - nx * stripeHalf, 0.029, -(a1y - ny * stripeHalf),
        a1x + nx * stripeHalf, 0.029, -(a1y + ny * stripeHalf),
        0, 1, 0
      );
    }
  }

  function makeSignMesh(T, text, w, h, bg = '#163c3e', fg = '#eef5ee') {
    if (typeof document === 'undefined') {
      return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: 0x163c3e, side: T.DoubleSide }));
    }
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 160);
    ctx.strokeStyle = '#7eb5a6';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 1012, 148);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 54px system-ui, sans-serif';
    ctx.fillText(text, 512, 82, 976);
    const tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }));
  }

  function buildLandmarkAccent(T, group, b) {
    if (!b.profile) return;
    const pts = b.pts;
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (b.profile === 'kicc-tower') {
      const helipad = new T.Mesh(
        new T.ConeGeometry(16.5, 5.2, 28, 1, true),
        new T.MeshStandardMaterial({ color: 0xc5a882, roughness: 0.65, side: T.DoubleSide })
      );
      helipad.position.set(cx, b.h + 2.4, -cy);
      group.add(helipad);
      const spire = new T.Mesh(new T.CylinderGeometry(0.28, 0.5, 11, 8), new T.MeshStandardMaterial({ color: 0xd7dce0, roughness: 0.4 }));
      spire.position.set(cx, b.h + 8.0, -cy);
      group.add(spire);
    } else if (b.profile === 'times-tower') {
      const crown = new T.Mesh(new T.CylinderGeometry(0.35, 0.9, 22, 8), new T.MeshStandardMaterial({ color: 0xc9d7dc, roughness: 0.35 }));
      crown.position.set(cx, b.h + 11, -cy);
      group.add(crown);
    } else if (b.profile === 'jamia-mosque') {
      const dome = new T.Mesh(new T.SphereGeometry(6.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), new T.MeshStandardMaterial({ color: 0xd5dce0, metalness: 0.25, roughness: 0.4 }));
      dome.position.set(cx, b.h, -cy);
      group.add(dome);
    }
  }

  // Legacy standalone fixture builder (kept for offline unit tests on data/scenes/cbd_terminal.json)
  function createStandaloneSite(T, plan) {
    const group = new T.Group();
    group.name = 'CBD terminal · standalone fixture';
    const boxGeo = new T.BoxGeometry(1, 1, 1);
    const mat = new T.MeshStandardMaterial({ color: 0x969c9f, roughness: 0.88 });
    const ground = new T.Mesh(boxGeo, mat);
    ground.scale.set(420, 0.2, 340);
    ground.position.set(0, -0.15, 0);
    group.add(ground);
    const people = Array.from({ length: 64 }, () => ({ group: new T.Group(), limbs: [] }));
    let time = 0;
    function update(dt, active = true) {
      if (active) time += Math.min(0.1, Math.max(0, dt));
    }
    group.userData = { authored: true, geolocated: false, bays: plan.bays.length, people: people.length };
    return { group, people, trolleys: [], update, get time() { return time; }, streetAt: () => 'CBD Bus Station', stationCameras: null };
  }

  function createSite(T, bundle) {
    if (bundle && !bundle.geolocated && bundle.bays) {
      return createStandaloneSite(T, bundle);
    }
    const group = new T.Group();
    group.name = 'Nairobi CBD · Central Bus Station & City Network';

    const st = bundle.station;
    const scx = st.center[0], scy = st.center[1], uYaw = st.uYaw;
    const cosU = Math.cos(uYaw), sinU = Math.sin(uYaw);

    // 1. Quiet neutral grey county ground (mostly grey, selective tiles only on paved pedestrian areas)
    const groundGeo = new T.PlaneGeometry(36000, 36000);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMesh = new T.Mesh(groundGeo, new T.MeshStandardMaterial({ color: 0x969c9f, roughness: 0.95 }));
    groundMesh.position.set(bundle.cropCenterXY ? bundle.cropCenterXY[0] : scx, -0.32, -(bundle.cropCenterXY ? bundle.cropCenterXY[1] : scy));
    groundMesh.receiveShadow = true;
    groundMesh.name = 'Nairobi quiet grey ground';
    group.add(groundMesh);

    // 2. Mapped Parks, Waterways & Selective Tiled Pedestrian Plazas
    const parkBucket = createBucket(false);
    const waterBucket = createBucket(false);
    const tiledPedBucket = createBucket(true);
    const plainPedBucket = createBucket(false);

    for (const s of bundle.surfaces || []) {
      if (s.kind === 'park') {
        pushFlatPolygon(T, parkBucket, s.pts, -0.14);
      } else if (s.kind === 'water-area') {
        pushFlatPolygon(T, waterBucket, s.pts, -0.11);
      } else if (s.kind === 'waterway') {
        pushRibbon(waterBucket, s.pts, null, s.w || 6, -0.10);
      } else if (s.kind === 'pedestrian-area') {
        pushFlatPolygon(T, s.tiled ? tiledPedBucket : plainPedBucket, s.pts, -0.05, 0.45);
      } else if (s.kind === 'pedestrian-way') {
        pushRibbon(s.tiled ? tiledPedBucket : plainPedBucket, s.pts, null, s.w || 6, -0.045, 0.45);
      }
    }
    for (const rb of bundle.roundabouts || []) {
      pushFlatPolygon(T, parkBucket, rb.pts, 0.16);
      pushKerbRun(parkBucket, [...rb.pts, rb.pts[0]], null, 0.01);
    }

    const tileTex = makePaverTileTexture(T);
    const parkMesh = finishBucket(T, parkBucket, new T.MeshStandardMaterial({ color: 0x67855f, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }), { name: 'Mapped CBD parks & roundabout islands' });
    const waterMesh = finishBucket(T, waterBucket, new T.MeshStandardMaterial({ color: 0x567c8e, roughness: 0.28, metalness: 0.1 }), { name: 'Nairobi River & water features' });
    const tiledMesh = finishBucket(T, tiledPedBucket, new T.MeshStandardMaterial({ color: 0xb5bdc0, map: tileTex, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), { name: 'Selective paved pedestrian tile plazas' });
    const plainPedMesh = finishBucket(T, plainPedBucket, new T.MeshStandardMaterial({ color: 0xaab1b4, roughness: 0.92 }), { name: 'Pedestrian walks' });
    [parkMesh, waterMesh, tiledMesh, plainPedMesh].forEach((m) => m && group.add(m));

    // 3. Finished Nairobi CBD Road Network: Carriageways, Junction Hubs, Kerbs, Markings, Crossings & Bridges
    const asphaltRoadBucket = createBucket(true);
    const concreteRoadBucket = createBucket(false);
    const unpavedRoadBucket = createBucket(false);
    const bridgeStructBucket = createBucket(false);
    const junctionBucket = createBucket(true);
    const kerbBucket = createBucket(false);
    const markingBucket = createBucket(false);

    const namedStreetSegs = [];
    for (const r of bundle.roads || []) {
      const target = r.surf === 'concrete' ? concreteRoadBucket : r.surf === 'unpaved' ? unpavedRoadBucket : asphaltRoadBucket;
      pushRibbon(target, r.pts, r.elevs, r.w, r.bridge ? 0.03 : 0.016, 0.14);
      if (r.bridge) pushBridgeStructure(bridgeStructBucket, r.pts, r.elevs, r.w);
      if (r.name && !r.bridge) {
        const mid = r.pts[Math.floor(r.pts.length / 2)];
        namedStreetSegs.push({ name: r.name, x: mid[0], y: mid[1], pts: r.pts });
      }
    }

    for (const [jx, jy, jr] of bundle.junctionHubs || []) {
      pushDisc(junctionBucket, jx, jy, jr, 0.014, 14);
    }
    for (const k of bundle.kerbs || []) {
      pushKerbRun(kerbBucket, k.pts, k.elevs, k.w);
    }
    for (const m of bundle.markings || []) {
      pushDashedCenterline(markingBucket, m.pts, m.elevs);
    }
    for (const [zx, zy, zyaw, zw] of bundle.crossings || []) {
      pushZebraCrossing(markingBucket, zx, zy, zyaw, zw);
    }

    const asphaltTex = makeAsphaltTexture(T);
    const asphaltMat = new T.MeshStandardMaterial({ color: 0x454b4f, map: asphaltTex, roughness: 0.89 });
    const junctionMat = new T.MeshStandardMaterial({ color: 0x454b4f, map: asphaltTex, roughness: 0.89, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const concreteRoadMat = new T.MeshStandardMaterial({ color: 0x8a9194, roughness: 0.9 });
    const unpavedMat = new T.MeshStandardMaterial({ color: 0x8f7f69, roughness: 0.95 });
    const bridgeStructMat = new T.MeshStandardMaterial({ color: 0x9ca3a4, roughness: 0.84 });
    const kerbMat = new T.MeshStandardMaterial({ color: 0xb7bdb9, roughness: 0.85 });
    const markingMat = new T.MeshStandardMaterial({ color: 0xe3dfd0, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

    [
      finishBucket(T, junctionBucket, junctionMat, { name: 'CBD shared-node junction aprons' }),
      finishBucket(T, asphaltRoadBucket, asphaltMat, { name: 'CBD asphalt carriageways' }),
      finishBucket(T, concreteRoadBucket, concreteRoadMat, { name: 'CBD concrete roads' }),
      finishBucket(T, unpavedRoadBucket, unpavedMat, { name: 'CBD unpaved tracks' }),
      finishBucket(T, bridgeStructBucket, bridgeStructMat, { castShadow: true, name: 'CBD 3D bridge decks, parapets & piers' }),
      finishBucket(T, kerbBucket, kerbMat, { castShadow: false, name: 'CBD raised urban kerbs' }),
      finishBucket(T, markingBucket, markingMat, { name: 'CBD lane markings & zebra crossings' }),
    ].forEach((m) => m && group.add(m));

    // 4. Real Nairobi CBD Source Buildings + Landmark Accents (spatial-chunked for fast frustum culling)
    const facadeDefs = [
      ['#c9c2b2', '#334a54', '#a8a192'], // Warm Nairobi limestone/sandstone
      ['#b5b9bc', '#2b4552', '#8f969a'], // Modernist concrete & blue-grey curtain glass
      ['#bfa892', '#38464c', '#9d8772'], // Terracotta-ochre commercial block
      ['#9fb2b8', '#223b47', '#7f939a'], // Glass office tower slate
      ['#cfc9be', '#3c4d52', '#afa89c'], // Cream civic masonry
    ];
    const facadeMats = facadeDefs.map(([base, win, trim]) => {
      const tex = makeFacadeTexture(T, base, win, trim);
      return new T.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.82 });
    });
    const roofMat = new T.MeshStandardMaterial({ color: 0x70787b, roughness: 0.9 });
    const cellChunks = new Map();

    for (const b of bundle.buildings || []) {
      const idx = b.profile === 'kicc-tower' || b.profile === 'kicc-plenary' ? 2
        : b.profile === 'times-tower' || b.profile === 'afya-centre' ? 3
        : (b.pal || 0) % facadeDefs.length;
      const p0 = b.pts[0];
      const cellKey = Math.floor(p0[0] / 850) + ':' + Math.floor(p0[1] / 850);
      let cell = cellChunks.get(cellKey);
      if (!cell) {
        cell = { walls: facadeDefs.map(() => createBucket(true)), roof: createBucket(false) };
        cellChunks.set(cellKey, cell);
      }
      pushBuildingPrism(T, cell.walls[idx], cell.roof, b.pts, b.minH || 0, b.h || 9.6);
      if (b.profile) buildLandmarkAccent(T, group, b);
    }

    for (const [cellKey, cell] of cellChunks) {
      cell.walls.forEach((wb, idx) => {
        const m = finishBucket(T, wb, facadeMats[idx], { castShadow: true, name: 'Nairobi CBD facades ' + cellKey + '#' + idx });
        if (m) group.add(m);
      });
      const rm = finishBucket(T, cell.roof, roofMat, { castShadow: true, name: 'Nairobi CBD roofs ' + cellKey });
      if (rm) group.add(rm);
    }

    // 5. Authored 12-Bay Central Bus Station seated inside OSM parcel way/125299163
    const stGroup = new T.Group();
    stGroup.name = 'Central Bus Station · way/125299163';
    stGroup.position.set(scx, 0, -scy);
    // Plan local (+U along uYaw, +V = 90 deg CCW left of +U -> Three local -Z)
    stGroup.rotation.y = uYaw;
    group.add(stGroup);

    // Station asphalt apron across way/125299163 + adjacent OSM forecourts & 13 m gate throats to Temple Rd & Hakati Rd
    const apronBucket = createBucket(true);
    pushFlatPolygon(T, apronBucket, st.parcel, 0.004, 0.14);
    for (const ring of st.extraAprons || []) {
      pushFlatPolygon(T, apronBucket, ring, 0.002, 0.14);
    }
    for (const throat of st.gateThroats || []) {
      pushRibbon(apronBucket, throat, null, 13.5, 0.006, 0.14);
    }
    const apronMesh = finishBucket(T, apronBucket, new T.MeshStandardMaterial({ color: 0x4c5256, map: asphaltTex, roughness: 0.88 }), { name: 'Central Bus Station parcel apron' });
    if (apronMesh) group.add(apronMesh);

    const mats = {};
    const boxGeo = new T.BoxGeometry(1, 1, 1);
    const staticParts = [];
    const people = [];
    const trolleys = [];

    function smat(color) {
      return mats[color] || (mats[color] = new T.MeshStandardMaterial({ color, roughness: 0.85 }));
    }
    // In stGroup: x = U (SE forward), y = up, z = -V (so +V NE is z = -v)
    function sbox(name, u, hCenter, v, wU, hY, dV, color, parent = stGroup) {
      const o = new T.Mesh(boxGeo, smat(color));
      o.name = name;
      o.position.set(u, hCenter, -v);
      o.scale.set(wU, hY, dV);
      o.castShadow = hY > 0.15;
      o.receiveShadow = true;
      parent.add(o);
      if (parent === stGroup) staticParts.push(o);
      return o;
    }
    function ssign(text, u, hCenter, v, w = 8, h = 1.1, rotY = 0, bg = '#163c3e') {
      const m = makeSignMesh(T, text, w, h, bg);
      m.position.set(u, hCenter, -v);
      m.rotation.y = rotY;
      stGroup.add(m);
      return m;
    }

    // Central Boarding Island (U in [-25, +29], V in [-2.0, +2.6]) right beside Bay B01 passenger door
    sbox('Central boarding platform', 2.0, 0.14, 0.3, 54.0, 0.28, 4.6, 0xa5acab);
    sbox('Platform tactile safety edge', 2.0, 0.29, 2.45, 54.0, 0.025, 0.24, 0xe2b949);
    for (let u = -24; u <= 28; u += 1.5) {
      sbox('Concourse tile joint', u, 0.285, 0.3, 0.03, 0.01, 4.4, 0x8d9595);
    }
    // Cantilevered steel shelter canopy over Central Island & Bay B01 kerbside
    sbox('Central island canopy roof', 2.0, 4.95, 1.8, 56.0, 0.22, 8.2, 0x3f7380);
    for (let u = -23; u <= 27; u += 8.3) {
      sbox('Canopy steel column', u, 2.55, 0.3, 0.22, 4.8, 0.22, 0xc3cbcb);
      sbox('Canopy cross beam', u, 4.72, 1.8, 0.2, 0.26, 7.8, 0xd4d8d4);
    }
    for (let u = -19; u <= 23; u += 14) {
      sbox('Passenger bench seat', u, 0.68, 0.2, 2.8, 0.1, 0.62, 0x755f49);
      sbox('Passenger bench back', u, 1.02, -0.06, 2.8, 0.5, 0.08, 0x755f49);
      sbox('Waste bin', u + 3.2, 0.68, 0.2, 0.55, 0.82, 0.55, 0x3c695f);
    }

    // NE Ticket & Waiting Hall + Tiled Forecourt Concourse (Temple Road side)
    sbox('NE public concourse', -3.0, 0.14, 18.6, 58.0, 0.28, 3.2, 0xa8b0b0);
    for (let u = -31; u <= 25; u += 1.5) {
      sbox('Forecourt tile joint', u, 0.285, 18.6, 0.03, 0.01, 3.0, 0x8e9696);
    }
    sbox('Terminal hall masonry', -3.0, 3.8, 22.8, 56.0, 7.6, 5.4, 0xbdb9ac);
    sbox('Terminal hall roof', -3.0, 7.75, 22.8, 58.0, 0.36, 6.2, 0x4c7178);
    sbox('Hall entrance canopy', -3.0, 4.75, 18.4, 58.0, 0.26, 4.0, 0x35636e);
    for (let u = -28; u <= 22; u += 8.3) {
      sbox('Hall facade pier', u, 3.4, 20.05, 0.42, 6.8, 0.36, 0xd6d4c8);
      if (u < 20) {
        sbox('Ticket counter glazing', u + 4.1, 2.4, 20.02, 5.2, 2.6, 0.12, 0x284850);
        sbox('Clerestory glazing', u + 4.1, 6.2, 20.02, 6.8, 0.9, 0.12, 0x5c838a);
      }
    }
    ssign('NAIROBI CENTRAL BUS STATION · TEMPLE ROAD', -3.0, 5.35, 16.35, 34, 1.35, 0);
    ssign('FIRST DEPARTURE · BAY B01 -> TEMPLE RD -> CBD', -3.0, 3.9, 19.9, 24, 0.9, 0, '#1c3336');

    // Dispatch & Gate Kiosk at the Temple Road exit + SW Parcel Office + Perimeter Kerb Walls
    sbox('Dispatch gate kiosk', 29.5, 2.1, 20.8, 4.8, 4.2, 3.8, 0xbab7aa);
    sbox('Dispatch kiosk roof', 29.5, 4.3, 20.8, 5.4, 0.25, 4.4, 0x4a7077);
    ssign('DISPATCH · GATE A (TEMPLE RD)', 29.5, 3.55, 18.8, 6.2, 0.75, 0);

    sbox('Upcountry parcels office', -23.0, 2.3, -24.7, 20.0, 4.6, 2.8, 0xb6b4a7);
    sbox('Parcels roof', -23.0, 4.72, -24.7, 21.0, 0.26, 3.4, 0x4c7178);
    ssign('PARCELS & CREW SERVICES', -23.0, 3.6, -23.2, 11.5, 0.85, Math.PI);

    // SW passenger walkway clear of the V=-19.1 loop
    sbox('SW passenger walkway', 6.0, 0.12, -24.6, 36.0, 0.24, 2.4, 0xa4abab);
    sbox('Station NW boundary wall', -49.2, 0.9, 0.0, 1.2, 1.8, 48.0, 0x9b9f98);
    sbox('Station SW boundary wall', -8.0, 0.75, -26.1, 78.0, 1.5, 0.8, 0x9b9f98);
    sbox('Station NE Temple Rd wall', -9.0, 0.75, 26.1, 76.0, 1.5, 0.8, 0x9b9f98);

    // Gate signposts at the real way/693744691 exits onto Temple Rd & Hakati Rd
    ssign('EXIT ◀ TEMPLE ROAD  |  HAKATI ROAD ▶', 37.5, 4.3, 12.8, 13.5, 1.05, -Math.PI / 2);
    sbox('Gate portal post L', 37.5, 2.2, 15.8, 0.24, 4.4, 0.24, 0x778688);
    sbox('Gate portal post R', 37.5, 2.2, 3.8, 0.24, 4.4, 0.24, 0x778688);

    // CBD street signs around the station perimeter so intersections are clearly readable
    const streetSigns = [
      ['TEMPLE ROAD', 46.5, 48.0, 0.25],
      ['HAKATI ROAD', 54.0, -32.0, -0.45],
      ['UYOMA STREET', -54.0, 18.0, 1.4],
      ['MFANGANO STREET', 10.0, -35.0, 0.0],
    ];
    for (const [label, su, sv, rot] of streetSigns) {
      sbox('Street sign post', su, 1.55, sv, 0.1, 3.1, 0.1, 0x677577);
      ssign(label, su, 3.15, sv, 4.4, 0.62, rot, '#1d4d44');
    }

    // 12 Bay markings & overhead bay signs
    for (const b of st.bays) {
      for (const dv of [-1.42, 1.42]) {
        sbox('Bay ' + b.id + ' line', b.u, 0.022, b.v + dv, 13.4, 0.02, 0.11, b.id === 'B01' ? 0x95e0c5 : 0xe0d5a6);
      }
      sbox('Bay ' + b.id + ' stop bar', b.u + 6.7, 0.023, b.v, 0.16, 0.02, 2.8, b.id === 'B01' ? 0x95e0c5 : 0xe0d5a6);
      if (b.id === 'B01') {
        ssign('BAY B01 · DEPARTURE', b.u + 6.5, 4.72, b.v, 4.4, 0.56, -Math.PI / 2, '#1e5b4f');
      } else if (b.id.startsWith('B') && b.v < 0) {
        ssign('BAY ' + b.id, b.u, 4.72, -2.1, 3.0, 0.48, Math.PI);
      }
    }

    // Departure lane guidance arrows along Bay B01 -> Gate (U: -8 -> +33, V ~ 7.5..9.2)
    for (let u = -4; u <= 30; u += 11) {
      const v = 7.4 + ((u + 15) / 50) * 1.9;
      sbox('Departure guide arrow shaft', u, 0.024, v, 2.6, 0.02, 0.22, 0xe6dfc3);
      const tip = sbox('Departure guide arrow head', u + 1.35, 0.025, v, 0.65, 0.02, 0.65, 0xe6dfc3);
      tip.rotation.y = Math.PI / 4;
    }

    // High-mast station lighting
    for (const [lu, lv] of [[-38, 15], [32, 16], [-38, -23], [32, -23]]) {
      sbox('Station light mast', lu, 5.2, lv, 0.18, 10.4, 0.18, 0x7b8889);
      sbox('Station luminaire', lu, 10.4, lv, 1.8, 0.18, 0.65, 0xf2eedc);
    }

    // 64 Passengers & Station Marshals on protected platforms (never obstructing drive lanes)
    function makePerson(i) {
      const p = new T.Group();
      const skin = [0x644431, 0x80563d, 0x976b4a][i % 3];
      const shirt = i % 9 === 0 ? 0xd8a33a : [0x315d72, 0x9b7546, 0x5c8070, 0xb2a594, 0x7a4f57][i % 5];
      const torso = new T.Mesh(boxGeo, smat(shirt));
      torso.position.y = 1.12;
      torso.scale.set(0.42, 0.64, 0.27);
      p.add(torso);
      const head = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), smat(skin));
      head.position.y = 1.62;
      p.add(head);
      const limbs = [];
      for (const side of [-1, 1]) {
        const leg = new T.Mesh(boxGeo, smat(0x2e3b46));
        leg.position.set(side * 0.11, 0.42, 0);
        leg.scale.set(0.14, 0.78, 0.17);
        p.add(leg);
        limbs.push(leg);
        const arm = new T.Mesh(boxGeo, smat(skin));
        arm.position.set(side * 0.27, 1.1, 0);
        arm.scale.set(0.11, 0.58, 0.12);
        p.add(arm);
        limbs.push(arm);
      }
      if (i % 3 === 0) {
        const bag = new T.Mesh(boxGeo, smat(0x6b5040));
        bag.position.set(0.4, 0.36, 0);
        bag.scale.set(0.36, 0.52, 0.26);
        p.add(bag);
      }
      p.name = i % 9 === 0 ? 'Station marshal' : 'Passenger';
      stGroup.add(p);
      return { group: p, limbs };
    }

    for (let i = 0; i < 64; i++) {
      const p = makePerson(i);
      const onCentral = i < 36;
      p.baseU = onCentral ? -22 + (i % 36) * 1.38 : -28 + ((i - 36) % 28) * 1.9;
      p.baseV = onCentral ? 0.3 + ((i % 3) - 1) * 0.9 : 18.6 + ((i % 2) - 0.5) * 0.8;
      p.walk = i % 4 === 0;
      p.phase = i * 0.87;
      p.group.position.set(p.baseU, 0.29, -p.baseV);
      people.push(p);
    }

    for (let i = 0; i < 2; i++) {
      const g = new T.Group();
      g.name = 'Luggage trolley';
      const deck = new T.Mesh(boxGeo, smat(0x919b98));
      deck.position.y = 0.44;
      deck.scale.set(1.6, 0.1, 0.85);
      g.add(deck);
      const stack = new T.Mesh(boxGeo, smat(0x7d654a));
      stack.position.y = 0.86;
      stack.scale.set(1.25, 0.74, 0.68);
      g.add(stack);
      stGroup.add(g);
      const porter = people[i ? 41 : 3];
      porter.role = 'porter';
      porter.walk = false;
      porter.group.position.set(1.3, 0, 0);
      g.add(porter.group);
      trolleys.push(g);
    }

    // Instance into `group` (at world origin) since o.matrixWorld already incorporates stGroup's world transform
    instanceStatic(T, staticParts, group);
    instanceStatic(T, people.filter((p) => !p.walk && p.role !== 'porter').map((p) => p.group), group);

    let time = 0;
    function update(dt, active = true) {
      if (active) time += Math.min(0.1, Math.max(0, dt));
      for (const p of people) {
        if (!p.walk) continue;
        const a = time * 0.32 + p.phase;
        p.group.position.x = p.baseU + Math.sin(a) * 1.8;
        p.group.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
        p.limbs.forEach((l, idx) => {
          l.rotation.z = Math.sin(time * 4.2 + p.phase) * (idx % 2 ? -0.22 : 0.24);
        });
      }
      trolleys.forEach((g, idx) => {
        const v = idx ? 18.6 : 0.4;
        g.position.set(Math.sin(time * 0.08 + idx * Math.PI) * 18, 0.29, -v);
      });
    }

    function streetAt(px, py) {
      const dx = px - scx, dy = py - scy;
      const u = dx * cosU + dy * sinU;
      const v = -dx * sinU + dy * cosU;
      if (Math.abs(u) <= 50.5 && Math.abs(v) <= 26.8) {
        return Math.hypot(px - st.spawn.x, py - st.spawn.y) < 10
          ? 'Central Bus Station · Bay B01'
          : 'Central Bus Station · Apron';
      }
      let bestName = 'Nairobi CBD';
      let bestD2 = 1800;
      for (const s of namedStreetSegs) {
        for (let i = 0; i < s.pts.length - 1; i++) {
          const ax = s.pts[i][0], ay = s.pts[i][1], bx = s.pts[i + 1][0], by = s.pts[i + 1][1];
          const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
          const t = l2 > 1e-6 ? clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1) : 0;
          const d2 = (px - (ax + vx * t)) ** 2 + (py - (ay + vy * t)) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestName = s.name;
          }
        }
      }
      return bestName;
    }

    // 6. Live County-Scale Source-Map Streamer (/nairobi-map/index.json + tiles/*.json + sidecars)
    const streamedTilesGroup = new T.Group();
    streamedTilesGroup.name = 'Streamed Nairobi source map tiles';
    group.add(streamedTilesGroup);

    const streamedBridgesGroup = new T.Group();
    streamedBridgesGroup.name = 'Streamed 3D elevated bridges';
    group.add(streamedBridgesGroup);

    const streamedSignalsGroup = new T.Group();
    streamedSignalsGroup.name = 'Streamed 3D traffic signals & signs';
    group.add(streamedSignalsGroup);

    const sigPoleMat = new T.MeshStandardMaterial({ color: 0x3b4448, roughness: 0.52, metalness: 0.45 });
    const sigBoxMat = new T.MeshStandardMaterial({ color: 0x1d2225, roughness: 0.72, metalness: 0.2 });
    const sigRedOnMat = new T.MeshBasicMaterial({ color: 0xff3b2f });
    const sigAmberOnMat = new T.MeshBasicMaterial({ color: 0xffb82e });
    const sigGreenOnMat = new T.MeshBasicMaterial({ color: 0x29e378 });
    const sigLensOffMat = new T.MeshStandardMaterial({ color: 0x23282a, roughness: 0.55 });
    const signStopMat = new T.MeshStandardMaterial({ color: 0xc52b27, roughness: 0.55 });
    const signYieldMat = new T.MeshStandardMaterial({ color: 0xe6b832, roughness: 0.55 });
    const signBorderMat = new T.MeshStandardMaterial({ color: 0xf4f5f0, roughness: 0.65 });
    const sigPoleGeo = new T.CylinderGeometry(0.075, 0.095, 4.7, 8);
    const sigArmGeo = new T.CylinderGeometry(0.05, 0.065, 2.35, 8);
    const sigHeadGeo = new T.BoxGeometry(0.32, 0.92, 0.24);
    const sigLensGeo = new T.SphereGeometry(0.095, 10, 8);
    const stopOctGeo = new T.CylinderGeometry(0.38, 0.38, 0.04, 8);
    const yieldTriGeo = new T.CylinderGeometry(0.40, 0.40, 0.04, 3);
    let signalLayoutKey = '';
    let activeSignalMeshes = [];

    function syncSignalsFromState(s) {
      if (!s) return;
      const sigs = Array.isArray(s.sigs) ? s.sigs : [];
      const signs = Array.isArray(s.signs) ? s.signs : [];
      const tl = Array.isArray(s.tl) ? s.tl : [];
      streamedSignalsGroup.visible = roadLayerVisibility.roadFurniture !== false;
      if (!streamedSignalsGroup.visible) return;

      const nextKey = sigs.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)},${p[3]}`).join('|') +
        '#' + signs.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)},${p[3]}`).join('|');
      if (nextKey !== signalLayoutKey) {
        signalLayoutKey = nextKey;
        while (streamedSignalsGroup.children.length) {
          streamedSignalsGroup.remove(streamedSignalsGroup.children[0]);
        }
        activeSignalMeshes = [];

        for (const [sx, sy, syaw, grp] of sigs) {
          const holder = new T.Group();
          holder.position.set(sx, 0, -sy);
          // Face oncoming driver along approach yaw
          holder.rotation.y = syaw + Math.PI;

          const mast = new T.Mesh(sigPoleGeo, sigPoleMat);
          mast.position.set(0, 2.35, 0);
          holder.add(mast);

          const arm = new T.Mesh(sigArmGeo, sigPoleMat);
          arm.rotation.x = Math.PI / 2;
          arm.position.set(0, 4.55, 1.15);
          holder.add(arm);

          const headPositions = [
            [0.14, 3.25, 0.0],
            [0.14, 4.35, 2.15],
          ];
          const lenses = [];
          for (const [hx, hy, hz] of headPositions) {
            const box = new T.Mesh(sigHeadGeo, sigBoxMat);
            box.position.set(hx, hy, hz);
            holder.add(box);
            const rLens = new T.Mesh(sigLensGeo, sigLensOffMat);
            const aLens = new T.Mesh(sigLensGeo, sigLensOffMat);
            const gLens = new T.Mesh(sigLensGeo, sigLensOffMat);
            rLens.position.set(hx + 0.14, hy + 0.27, hz);
            aLens.position.set(hx + 0.14, hy, hz);
            gLens.position.set(hx + 0.14, hy - 0.27, hz);
            holder.add(rLens, aLens, gLens);
            lenses.push({ rLens, aLens, gLens });
          }
          streamedSignalsGroup.add(holder);
          activeSignalMeshes.push({ grp, lenses });
        }

        for (const [rx, ry, ryaw, kindCode] of signs) {
          const post = new T.Group();
          post.position.set(rx, 0, -ry);
          post.rotation.y = ryaw + Math.PI;
          const pole = new T.Mesh(sigPoleGeo, sigPoleMat);
          pole.scale.set(0.65, 0.62, 0.65);
          pole.position.set(0, 1.45, 0);
          post.add(pole);
          const plate = new T.Mesh(
            kindCode === 2 ? yieldTriGeo : stopOctGeo,
            kindCode === 1 ? signStopMat : kindCode === 2 ? signYieldMat : signBorderMat
          );
          plate.rotation.z = Math.PI / 2;
          plate.position.set(0.06, 2.65, 0);
          post.add(plate);
          streamedSignalsGroup.add(post);
        }
      }

      for (const item of activeSignalMeshes) {
        const phase = tl[item.grp] ?? 0; // 0 = Green, 1 = Amber, 2 = Red
        for (const l of item.lenses) {
          l.gLens.material = phase === 0 ? sigGreenOnMat : sigLensOffMat;
          l.aLens.material = phase === 1 ? sigAmberOnMat : sigLensOffMat;
          l.rLens.material = phase === 2 ? sigRedOnMat : sigLensOffMat;
        }
      }
    }

    const parkMatShared = new T.MeshStandardMaterial({ color: 0x67855f, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
    const waterMatShared = new T.MeshStandardMaterial({ color: 0x567c8e, roughness: 0.28, metalness: 0.1 });
    const tiledMatShared = new T.MeshStandardMaterial({ color: 0xb5bdc0, map: tileTex, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const plainPedMatShared = new T.MeshStandardMaterial({ color: 0xaab1b4, roughness: 0.92 });
    const treeTrunkGeo = new T.CylinderGeometry(0.16, 0.24, 2.8, 6);
    const treeCrownGeo = new T.DodecahedronGeometry(2.35, 1);
    const treeTrunkMat = new T.MeshStandardMaterial({ color: 0x5d4938, roughness: 0.95 });
    const treeCrownMat = new T.MeshStandardMaterial({ color: 0x4c7046, roughness: 0.88 });

    const DRIVABLE_HW = new Set([
      'motorway', 'motorway_link', 'trunk', 'trunk_link',
      'primary', 'primary_link', 'secondary', 'secondary_link',
      'tertiary', 'tertiary_link', 'unclassified', 'residential',
      'living_street', 'service', 'road',
    ]);
    const URBAN_KERB_HW = new Set([
      'trunk', 'primary', 'primary_link', 'secondary', 'secondary_link',
      'tertiary', 'residential', 'unclassified',
    ]);
    const LANDMARK_PROFILES = {
      'way/28895981': 'kicc-tower',
      'way/28895985': 'kicc-plenary',
      'way/158711351': 'times-tower',
      'way/192427978': 'afya-centre',
    };

    let mapPrefixUrl = bundle.mapPrefix || '/nairobi-map/';
    let mapCellSizeM = bundle.cellSizeM || 2000;
    const tileManifestByGrid = new Map();
    const laneTagsMap = new Map();
    let laneTagsRawObj = {};
    let allBridgesList = [];
    let bridgeFramesById = new Map();
    let roadFurnitureByTile = new Map();
    let constructionIndex = null;
    let roadWorksMod = null;
    let roadFurnitureMod = null;
    let roadConstructionMod = null;
    let roadMaterialsByKey = null;
    let roadWorksMaterials = null;
    let roadFurnitureMaterials = null;
    const roadLayerVisibility = {
      junctionFills: true,
      shouldersKerbs: true,
      laneMarkings: true,
      bridgeDecks: true,
      roadFurniture: true,
      constructionReview: false,
    };
    let polishRoundabouts = [];
    let polishSurfaces = [];
    const loadedTileEntries = new Map(); // id -> { gx, gy, group, localGroup, rawTile, streets, counts }
    let streamCenterCell = null;
    let streamingReady = false;
    let streamingBusy = false;

    function trimIntervals2D(pts, blocked, minLen = 3.5) {
      const cum = [0];
      for (let i = 1; i < pts.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      }
      const total = cum[cum.length - 1];
      if (total < minLen) return [];
      const sorted = blocked
        .filter(([a, b]) => b > a)
        .map(([a, b]) => [Math.max(0, a), Math.min(total, b)])
        .sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const [a, b] of sorted) {
        if (merged.length && a <= merged[merged.length - 1][1] + 0.4) {
          merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], b);
        } else {
          merged.push([a, b]);
        }
      }
      const sampleAt = (s) => {
        for (let i = 0; i < pts.length - 1; i++) {
          if (cum[i + 1] >= s - 1e-6 || i === pts.length - 2) {
            const seg = cum[i + 1] - cum[i];
            const t = seg < 1e-6 ? 0 : clamp((s - cum[i]) / seg, 0, 1);
            return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
          }
        }
        return pts[pts.length - 1];
      };
      const out = [];
      let cur = 0;
      for (const [a, b] of merged) {
        if (a - cur >= minLen) out.push([cur, a]);
        cur = Math.max(cur, b);
      }
      if (total - cur >= minLen) out.push([cur, total]);
      return out.map(([s0, s1]) => {
        const sub = [sampleAt(s0)];
        for (let i = 1; i < pts.length - 1; i++) {
          if (cum[i] > s0 + 0.15 && cum[i] < s1 - 0.15) sub.push(pts[i]);
        }
        sub.push(sampleAt(s1));
        return sub;
      });
    }

    function buildStreamedTileEntry(tileJson) {
      const [gx, gy] = tileJson.grid;
      const ox = (gx + 0.5) * mapCellSizeM;
      const oy = (gy + 0.5) * mapCellSizeM;
      const chunk = new T.Group();
      chunk.name = 'MapTile ' + tileJson.id;

      const tPark = createBucket(false);
      const tWater = createBucket(false);
      const tTiledPed = createBucket(true);
      const tPlainPed = createBucket(false);
      const tAsphalt = createBucket(true);
      const tConcrete = createBucket(false);
      const tUnpaved = createBucket(false);
      const tJunction = createBucket(true);
      const tKerb = createBucket(false);
      const tMarking = createBucket(false);
      const tGateApron = createBucket(true);
      const tWalls = facadeDefs.map(() => createBucket(true));
      const tRoof = createBucket(false);

      const tileStreets = [];
      let roadCount = 0;
      let junctionCount = 0;
      let buildingCount = 0;

      // A. Buildings in tile
      for (const b of tileJson.buildings || []) {
        if (!b.footprint || b.footprint.length < 3) continue;
        if (b.sourceId === 'way/1577485374') continue;
        const pts = b.footprint.map(([lx, ly]) => [lx + ox, ly + oy]);
        let bcx = 0, bcy = 0;
        for (const [px, py] of pts) { bcx += px; bcy += py; }
        bcx /= pts.length; bcy /= pts.length;
        const dx = bcx - scx, dy = bcy - scy;
        const bu = dx * cosU + dy * sinU;
        const bv = -dx * sinU + dy * cosU;
        if (Math.abs(bu) < 51.5 && Math.abs(bv) < 27.5) continue;

        const profile = LANDMARK_PROFILES[b.sourceId] || '';
        const widNum = Number(String(b.sourceId || '').replace(/\D+/g, '')) || 1;
        const idx = profile === 'kicc-tower' || profile === 'kicc-plenary' ? 2
          : profile === 'times-tower' || profile === 'afya-centre' ? 3
          : ((widNum * 2654435761) >>> 0) % facadeDefs.length;
        const h = clamp(Number(b.heightM) || 9.6, 2.8, 250);
        pushBuildingPrism(T, tWalls[idx], tRoof, pts, 0, h);
        if (profile) buildLandmarkAccent(T, chunk, { pts, h, profile });
        buildingCount++;
      }

      // B. Roads, shared-node junction hubs, trimmed kerbs & lane markings
      const nodeHits = new Map();
      const drivableRoads = [];
      for (const r of tileJson.roads || []) {
        if (!r.points || r.points.length < 2) continue;
        const pts = r.points.map(([lx, ly]) => [lx + ox, ly + oy]);
        const hw = r.highway || '';
        if (hw === 'pedestrian') {
          const tiled = /paving_stones|sett|tiles/.test(r.surface || '');
          pushRibbon(tiled ? tTiledPed : tPlainPed, pts, null, r.widthM || 6, -0.045, 0.45);
          continue;
        }
        if (!DRIVABLE_HW.has(hw)) continue;

        const w = clamp(Number(r.widthM) || 7.0, 3.0, 28.0);
        const surf = r.surface || 'asphalt';
        const lt = laneTagsMap.get(r.sourceId);
        const lanes = lt ? lt[0] : 0;
        drivableRoads.push({ r, pts, w, surf, hw, lanes });

        const nids = r.nodeIds || [];
        for (let k = 0; k < Math.min(nids.length, pts.length); k++) {
          const nid = nids[k];
          if (!nid) continue;
          let entry = nodeHits.get(nid);
          if (!entry) {
            entry = { ways: new Set(), maxW: w, x: pts[k][0], y: pts[k][1], surf };
            nodeHits.set(nid, entry);
          }
          entry.ways.add(r.sourceId);
          if (w > entry.maxW) entry.maxW = w;
        }
      }

      const junctionRadii = new Map();
      for (const [nid, hit] of nodeHits) {
        if (hit.ways.size < 2) continue;
        const jr = Math.max(2.6, hit.maxW * 0.54 + 0.55);
        junctionRadii.set(nid, jr);
        if (!roadWorksMod) pushDisc(tJunction, hit.x, hit.y, jr, 0.014, 14);
        junctionCount++;
      }

      for (const item of drivableRoads) {
        const { r, pts, w, surf, hw, lanes } = item;
        const target = surf === 'concrete' ? tConcrete
          : /gravel|dirt|earth|unpaved|ground|sand/.test(surf) ? tUnpaved
          : tAsphalt;
        const effW = r.sourceId === 'way/693744690' ? Math.max(8.2, w)
          : r.sourceId === 'way/693744691' ? Math.max(8.5, w) : w;
        pushRibbon(target, pts, null, effW, 0.016, 0.14);
        if (r.sourceId === 'way/693744691') {
          pushRibbon(tGateApron, pts, null, 13.5, 0.006, 0.14);
        }
        roadCount++;
        if (r.name) {
          const mid = pts[Math.floor(pts.length / 2)];
          tileStreets.push({ name: r.name, x: mid[0], y: mid[1], pts });
        }

        if (!roadWorksMod && target !== tUnpaved) {
          const mid = pts[Math.floor(pts.length / 2)];
          const mdx = mid[0] - scx, mdy = mid[1] - scy;
          const mu = mdx * cosU + mdy * sinU, mv = -mdx * sinU + mdy * cosU;
          const insideStation = Math.abs(mu) < 52 && Math.abs(mv) < 28;
          if (!insideStation) {
            const cum = [0];
            for (let i = 1; i < pts.length; i++) {
              cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
            }
            const blocked = [];
            const nids = r.nodeIds || [];
            for (let k = 0; k < Math.min(nids.length, pts.length); k++) {
              const jr = junctionRadii.get(nids[k]);
              if (jr) blocked.push([cum[k] - (jr + 1.4), cum[k] + (jr + 1.4)]);
              const pDx = pts[k][0] - scx, pDy = pts[k][1] - scy;
              const su = pDx * cosU + pDy * sinU, sv = -pDx * sinU + pDy * cosU;
              if (su >= 32 && su <= 64 && ((sv >= -40 && sv <= -14) || (sv >= 6 && sv <= 66))) {
                blocked.push([cum[k] - 6.5, cum[k] + 6.5]);
              }
            }
            if (URBAN_KERB_HW.has(hw)) {
              for (const sub of trimIntervals2D(pts, blocked, 3.5)) {
                pushKerbRun(tKerb, sub, null, effW);
              }
            }
            if (lanes >= 2 && effW >= 5.8) {
              for (const sub of trimIntervals2D(pts, blocked, 6.0)) {
                pushDashedCenterline(tMarking, sub, null);
              }
            }
          }
        }
      }

      // C. Mapped parks, waterways & trees from tile details
      const treePoints = [];
      for (const d of tileJson.details || []) {
        if (!d.points || !d.points.length) continue;
        if (d.kind === 'tree') {
          const [lx, ly] = d.points[0];
          const wx = lx + ox, wy = ly + oy;
          const tdx = wx - scx, tdy = wy - scy;
          const tu = tdx * cosU + tdy * sinU, tv = -tdx * sinU + tdy * cosU;
          if (Math.abs(tu) > 53 || Math.abs(tv) > 29) treePoints.push([wx, wy]);
        } else if (d.kind === 'green' && d.points.length >= 3) {
          pushFlatPolygon(T, tPark, d.points.map(([lx, ly]) => [lx + ox, ly + oy]), -0.14);
        } else if (d.kind === 'water' && d.points.length >= 3) {
          pushFlatPolygon(T, tWater, d.points.map(([lx, ly]) => [lx + ox, ly + oy]), -0.11);
        } else if (d.kind === 'waterway' && d.points.length >= 2) {
          const wtag = d.tags && d.tags.waterway;
          if (wtag !== 'drain' && wtag !== 'ditch') {
            pushRibbon(tWater, d.points.map(([lx, ly]) => [lx + ox, ly + oy]), null, 7.5, -0.10);
          }
        }
      }

      // Polish roundabouts & mapped surfaceAreas falling in this tile
      const minX = gx * mapCellSizeM, maxX = (gx + 1) * mapCellSizeM;
      const minY = gy * mapCellSizeM, maxY = (gy + 1) * mapCellSizeM;
      for (const rb of polishRoundabouts) {
        if (rb.x >= minX && rb.x < maxX && rb.y >= minY && rb.y < maxY && rb.pts.length >= 3) {
          pushFlatPolygon(T, tPark, rb.pts, 0.16);
        }
      }
      for (const sa of polishSurfaces) {
        if (sa.sourceId === 'way/125299163') continue;
        if (sa.x >= minX && sa.x < maxX && sa.y >= minY && sa.y < maxY && sa.pts.length >= 3) {
          if (sa.category === 'plaza' || sa.category === 'pedestrian') {
            pushFlatPolygon(T, sa.tiled ? tTiledPed : tPlainPed, sa.pts, -0.05, 0.45);
          } else if (sa.sourceId === 'way/1547915706' || sa.sourceId === 'way/125299165') {
            pushFlatPolygon(T, tGateApron, sa.pts, 0.002, 0.14);
          }
        }
      }

      if (treePoints.length > 0) {
        const trunks = new T.InstancedMesh(treeTrunkGeo, treeTrunkMat, treePoints.length);
        const crowns = new T.InstancedMesh(treeCrownGeo, treeCrownMat, treePoints.length);
        const dummy = new T.Object3D();
        treePoints.forEach(([tx, ty], i) => {
          const scale = 0.85 + ((i * 7) % 5) * 0.1;
          dummy.position.set(tx, 1.4 * scale, -ty);
          dummy.scale.set(scale, scale, scale);
          dummy.updateMatrix();
          trunks.setMatrixAt(i, dummy.matrix);
          dummy.position.set(tx, 3.8 * scale, -ty);
          dummy.updateMatrix();
          crowns.setMatrixAt(i, dummy.matrix);
        });
        trunks.instanceMatrix.needsUpdate = true;
        crowns.instanceMatrix.needsUpdate = true;
        chunk.add(trunks, crowns);
      }

      [
        finishBucket(T, tPark, parkMatShared, { name: 'Tile parks ' + tileJson.id }),
        finishBucket(T, tWater, waterMatShared, { name: 'Tile water ' + tileJson.id }),
        finishBucket(T, tTiledPed, tiledMatShared, { name: 'Tile plazas ' + tileJson.id }),
        finishBucket(T, tPlainPed, plainPedMatShared, { name: 'Tile walks ' + tileJson.id }),
        finishBucket(T, tGateApron, apronMesh ? apronMesh.material : asphaltMat, { name: 'Tile aprons ' + tileJson.id }),
        finishBucket(T, tJunction, junctionMat, { name: 'Tile junctions ' + tileJson.id }),
        finishBucket(T, tAsphalt, asphaltMat, { name: 'Tile asphalt ' + tileJson.id }),
        finishBucket(T, tConcrete, concreteRoadMat, { name: 'Tile concrete ' + tileJson.id }),
        finishBucket(T, tUnpaved, unpavedMat, { name: 'Tile unpaved ' + tileJson.id }),
        finishBucket(T, tKerb, kerbMat, { name: 'Tile kerbs ' + tileJson.id }),
        finishBucket(T, tMarking, markingMat, { name: 'Tile markings ' + tileJson.id }),
        finishBucket(T, tRoof, roofMat, { castShadow: true, name: 'Tile roofs ' + tileJson.id }),
      ].forEach((m) => m && chunk.add(m));

      tWalls.forEach((wb, idx) => {
        const m = finishBucket(T, wb, facadeMats[idx], { castShadow: true, name: 'Tile facades ' + tileJson.id + '#' + idx });
        if (m) chunk.add(m);
      });

      const localGroup = new T.Group();
      localGroup.position.set(ox, 0, -oy);
      chunk.add(localGroup);

      let tileWorksGroup = null;
      let tileFurnGroup = null;
      let tileConsGroup = null;
      let kerbSegs = 0, shoulderSegs = 0, laneDashes = 0, consSegs = 0;

      if (roadWorksMod && roadMaterialsByKey && roadWorksMaterials) {
        const tileForWorks = {
          ...tileJson,
          roads: (tileJson.roads || []).filter((r) => r.sourceId !== 'way/693744690'),
        };
        tileWorksGroup = roadWorksMod.makeTileRoadWorks(
          T,
          tileForWorks,
          { junctionFills: true, shouldersKerbs: true, laneMarkings: true },
          roadMaterialsByKey,
          roadWorksMaterials,
          laneTagsRawObj
        );
        localGroup.add(tileWorksGroup);
        const st = tileWorksGroup.userData?.stats || {};
        junctionCount = Math.max(junctionCount, st.junctions || 0);
        kerbSegs = st.kerbSegments || 0;
        shoulderSegs = st.shoulderSegments || 0;
        laneDashes = st.dashCount || 0;
      }

      if (roadFurnitureMod && roadFurnitureMaterials && Array.isArray(tileJson.originLatLon)) {
        const [lat0, lon0] = tileJson.originLatLon;
        const cosLat0 = Math.cos((lat0 * Math.PI) / 180);
        const project = (lat, lon) => [
          ((lon - lon0) * Math.PI / 180) * 6371008.8 * cosLat0,
          ((lat - lat0) * Math.PI / 180) * 6371008.8,
        ];
        const recs = roadFurnitureByTile.get(tileJson.id) || [];
        tileFurnGroup = roadFurnitureMod.makeRoadFurniture(
          T,
          tileJson,
          recs,
          project,
          { signs: false, barriers: true, drains: true },
          roadFurnitureMaterials
        );
        localGroup.add(tileFurnGroup);
      }

      if (roadConstructionMod && constructionIndex) {
        tileConsGroup = roadConstructionMod.makeConstructionReview(T, tileJson, constructionIndex);
        localGroup.add(tileConsGroup);
        consSegs = tileConsGroup.userData?.sourceSegments || 0;
      }

      applyEntryLayerVisibility({ tileWorksGroup, tileFurnGroup, tileConsGroup });

      return {
        id: tileJson.id,
        gx,
        gy,
        group: chunk,
        localGroup,
        rawTile: tileJson,
        tileWorksGroup,
        tileFurnGroup,
        tileConsGroup,
        streets: tileStreets,
        counts: {
          roads: roadCount,
          junctions: junctionCount,
          buildings: buildingCount,
          kerbs: kerbSegs,
          shoulders: shoulderSegs,
          laneDashes,
          constructionSegments: consSegs,
        },
      };
    }

    function applyEntryLayerVisibility(entry) {
      if (entry.tileWorksGroup) {
        for (const ch of entry.tileWorksGroup.children) {
          const bl = ch.userData?.bulkLayer;
          if (bl === 'junctionFill') ch.visible = roadLayerVisibility.junctionFills;
          else if (bl === 'kerb' || bl === 'shoulder') ch.visible = roadLayerVisibility.shouldersKerbs;
          else if (bl === 'laneMarking') ch.visible = roadLayerVisibility.laneMarkings;
        }
      }
      if (entry.tileFurnGroup) {
        entry.tileFurnGroup.visible = roadLayerVisibility.roadFurniture;
      }
      if (entry.tileConsGroup) {
        entry.tileConsGroup.visible = roadLayerVisibility.constructionReview;
      }
    }

    function setRoadWorkLayer(key, visible) {
      if (!(key in roadLayerVisibility)) return;
      roadLayerVisibility[key] = Boolean(visible);
      for (const entry of loadedTileEntries.values()) {
        applyEntryLayerVisibility(entry);
      }
      streamedBridgesGroup.visible = roadLayerVisibility.bridgeDecks;
      for (const bg of streamedBridgesGroup.children) {
        if (bg.children) {
          for (const sub of bg.children) {
            if (sub.userData?.bulkLayer === 'laneMarking') {
              sub.visible = roadLayerVisibility.laneMarkings;
            }
          }
        }
      }
      streamedSignalsGroup.visible = roadLayerVisibility.roadFurniture;
    }

    function rebuildStreamedBridges(gx0, gy0, radius) {
      while (streamedBridgesGroup.children.length) {
        const c = streamedBridgesGroup.children.pop();
        if (roadWorksMod && c.userData?.estimatedBridge) {
          roadWorksMod.disposeRoadWorksGroup(c);
        } else if (c.geometry) {
          c.geometry.dispose();
        }
      }
      const minX = (gx0 - radius) * mapCellSizeM - 80;
      const maxX = (gx0 + radius + 1) * mapCellSizeM + 80;
      const minY = (gy0 - radius) * mapCellSizeM - 80;
      const maxY = (gy0 + radius + 1) * mapCellSizeM + 80;

      let bridgeCount = 0;
      let totalPiers = 0;
      if (roadWorksMod && roadMaterialsByKey && roadWorksMaterials) {
        const guardEntries = [...loadedTileEntries.values()].map((e) => ({
          group: e.localGroup,
          data: e.rawTile,
        }));
        const guard = roadWorksMod.createLoadedObstacleGuard(guardEntries);
        for (const br of allBridgesList) {
          if (br.maxX < minX || br.minX > maxX || br.maxY < minY || br.minY > maxY) continue;
          const bg = roadWorksMod.buildElevatedBridgeGroup(
            T,
            br.raw,
            guard,
            roadMaterialsByKey,
            roadWorksMaterials,
            {
              laneMarkings: roadLayerVisibility.laneMarkings,
              surfaceFrames: bridgeFramesById.get(br.id) || null,
            }
          );
          streamedBridgesGroup.add(bg);
          totalPiers += bg.userData?.piers || 0;
          bridgeCount++;
        }
      } else {
        const bDeck = createBucket(true);
        const bStruct = createBucket(false);
        for (const br of allBridgesList) {
          if (br.maxX < minX || br.minX > maxX || br.maxY < minY || br.minY > maxY) continue;
          pushRibbon(bDeck, br.pts, br.elevs, br.w, 0.03, 0.14);
          pushBridgeStructure(bStruct, br.pts, br.elevs, br.w);
          bridgeCount++;
        }
        const dm = finishBucket(T, bDeck, asphaltMat, { name: 'Streamed 3D bridge carriageways' });
        const sm = finishBucket(T, bStruct, bridgeStructMat, { castShadow: true, name: 'Streamed 3D bridge decks & piers' });
        if (dm) streamedBridgesGroup.add(dm);
        if (sm) streamedBridgesGroup.add(sm);
      }
      streamedBridgesGroup.visible = roadLayerVisibility.bridgeDecks;
      group.userData.cbdBridgePiers = totalPiers;
      return bridgeCount;
    }

    function refreshStreamedMetadata(bridgeCount) {
      namedStreetSegs.length = 0;
      let totalRoads = 0, totalJunctions = 0, totalBuildings = 0;
      let totalKerbs = 0, totalShoulders = 0, totalDashes = 0, totalCons = 0;
      for (const entry of loadedTileEntries.values()) {
        for (const s of entry.streets) namedStreetSegs.push(s);
        totalRoads += entry.counts.roads;
        totalJunctions += entry.counts.junctions;
        totalBuildings += entry.counts.buildings;
        totalKerbs += entry.counts.kerbs || 0;
        totalShoulders += entry.counts.shoulders || 0;
        totalDashes += entry.counts.laneDashes || 0;
        totalCons += entry.counts.constructionSegments || 0;
      }
      group.userData.sourceMapPack = true;
      group.userData.streamedTiles = loadedTileEntries.size;
      group.userData.cbdRoads = totalRoads;
      group.userData.cbdJunctions = totalJunctions;
      group.userData.cbdBuildings = totalBuildings;
      group.userData.cbdBridges = bridgeCount;
      group.userData.cbdKerbs = totalKerbs;
      group.userData.cbdShoulders = totalShoulders;
      group.userData.cbdLaneDashes = totalDashes;
      group.userData.cbdConstructionReviewSegments = totalCons;
    }

    async function streamAround(worldX, worldY) {
      if (!streamingReady || streamingBusy) return;
      if (streamCenterCell) {
        const curCx = (streamCenterCell[0] + 0.5) * mapCellSizeM;
        const curCy = (streamCenterCell[1] + 0.5) * mapCellSizeM;
        const trigger = mapCellSizeM * 0.5 + 250;
        if (Math.abs(worldX - curCx) <= trigger && Math.abs(worldY - curCy) <= trigger) return;
      }
      streamingBusy = true;
      try {
        const gx0 = Math.floor(worldX / mapCellSizeM);
        const gy0 = Math.floor(worldY / mapCellSizeM);
        const radius = 1;
        const wantedIds = new Set();
        const toFetch = [];

        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const meta = tileManifestByGrid.get((gx0 + dx) + ':' + (gy0 + dy));
            if (!meta) continue;
            wantedIds.add(meta.id);
            if (!loadedTileEntries.has(meta.id)) {
              toFetch.push(meta);
            }
          }
        }

        if (toFetch.length > 0) {
          const fetched = await Promise.all(
            toFetch.map(async (meta) => {
              const r = await fetch(mapPrefixUrl + (meta.file || ('tiles/' + meta.id + '.json')));
              if (!r.ok) return null;
              return r.json();
            })
          );
          for (const tj of fetched) {
            if (!tj || loadedTileEntries.has(tj.id)) continue;
            const entry = buildStreamedTileEntry(tj);
            streamedTilesGroup.add(entry.group);
            loadedTileEntries.set(tj.id, entry);
          }
        }

        for (const [tid, entry] of loadedTileEntries) {
          if (Math.abs(entry.gx - gx0) > 2 || Math.abs(entry.gy - gy0) > 2) {
            if (roadWorksMod && entry.tileWorksGroup) roadWorksMod.disposeRoadWorksGroup(entry.tileWorksGroup);
            if (roadFurnitureMod && entry.tileFurnGroup) roadFurnitureMod.disposeRoadFurniture(entry.tileFurnGroup);
            if (roadConstructionMod && entry.tileConsGroup) roadConstructionMod.disposeConstructionReview(entry.tileConsGroup);
            streamedTilesGroup.remove(entry.group);
            entry.group.traverse((o) => {
              if (o.geometry && o.geometry !== treeTrunkGeo && o.geometry !== treeCrownGeo) {
                o.geometry.dispose();
              }
            });
            loadedTileEntries.delete(tid);
          }
        }

        groundMesh.position.set((gx0 + 0.5) * mapCellSizeM, -0.32, -((gy0 + 0.5) * mapCellSizeM));
        streamCenterCell = [gx0, gy0];
        const bridgeCount = rebuildStreamedBridges(gx0, gy0, radius);
        refreshStreamedMetadata(bridgeCount);
      } finally {
        streamingBusy = false;
      }
    }

    async function initSourceStreaming(prefix) {
      if (prefix) mapPrefixUrl = prefix.endsWith('/') ? prefix : prefix + '/';
      if (typeof location !== 'undefined' && /^https?:/.test(location.protocol || '')) {
        const baseHref = location.origin;
        const [rwm, matm, rfm, rcm] = await Promise.all([
          import(baseHref + '/road-works/source_road_works.mjs').catch(() => null),
          import(baseHref + '/road-works/source_city_materials.mjs').catch(() => null),
          import(baseHref + '/road-works/source_road_furniture.mjs').catch(() => null),
          import(baseHref + '/road-works/source_road_construction.mjs').catch(() => null),
        ]);
        if (rwm && matm) {
          roadWorksMod = rwm;
          roadMaterialsByKey = Object.fromEntries(
            Object.entries(matm.ROAD_MATERIALS).map(([k, spec]) => [
              k,
              new T.MeshStandardMaterial({ color: spec.color, roughness: 0.88 }),
            ])
          );
          roadWorksMaterials = rwm.createRoadWorksMaterials(T);
        }
        if (rfm) {
          roadFurnitureMod = rfm;
          roadFurnitureMaterials = rfm.createRoadFurnitureMaterials(T);
        }
        if (rcm) {
          roadConstructionMod = rcm;
        }
      }

      const [idxRes, worksRes, polishRes, furnRes, consRes] = await Promise.all([
        fetch(mapPrefixUrl + 'index.json'),
        fetch(mapPrefixUrl + 'source_road_works.json').catch(() => null),
        fetch(mapPrefixUrl + 'source_city_polish.json').catch(() => null),
        fetch(mapPrefixUrl + 'source_road_furniture.json').catch(() => null),
        fetch(mapPrefixUrl + 'nairobi_road_construction_index.json').catch(() => null),
      ]);
      if (!idxRes || !idxRes.ok) throw new Error('Failed to load ' + mapPrefixUrl + 'index.json');
      const idxJson = await idxRes.json();
      mapCellSizeM = idxJson.cellSizeM || 2000;
      tileManifestByGrid.clear();
      for (const t of idxJson.tiles || []) {
        if (Array.isArray(t.grid) && t.grid.length >= 2) {
          tileManifestByGrid.set(t.grid[0] + ':' + t.grid[1], t);
        }
      }

      if (worksRes && worksRes.ok) {
        const wj = await worksRes.json();
        laneTagsRawObj = wj.laneTags || {};
        for (const [wid, val] of Object.entries(laneTagsRawObj)) {
          if (Array.isArray(val)) laneTagsMap.set(wid, [val[0] || 2, Boolean(val[1])]);
        }
        const rawBridges = (wj.elevatedBridges || []).filter(
          (b) => Array.isArray(b.anchorXY) && Array.isArray(b.localPoints) && b.localPoints.length >= 2
        );
        if (roadWorksMod) {
          bridgeFramesById = roadWorksMod.buildBridgeSurfaceFrames(rawBridges);
        }
        allBridgesList = rawBridges.map((b) => {
          const [ax, ay] = b.anchorXY;
          const pts = b.localPoints.map(([dx, dy]) => [ax + dx, ay + dy]);
          const elevs = b.localPoints.map((lp) => lp[2] || 0);
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const [px, py] of pts) {
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
          if (b.name) {
            const mid = pts[Math.floor(pts.length / 2)];
            namedStreetSegs.push({ name: b.name, x: mid[0], y: mid[1], pts });
          }
          return {
            id: b.sourceId,
            raw: b,
            w: clamp(Number(b.widthM) || 9.0, 3.2, 28),
            pts,
            elevs,
            minX,
            maxX,
            minY,
            maxY,
          };
        });
      }

      if (furnRes && furnRes.ok) {
        const fj = await furnRes.json();
        roadFurnitureByTile = new Map();
        for (const rec of fj.records || []) {
          if (!rec.tileId) continue;
          let arr = roadFurnitureByTile.get(rec.tileId);
          if (!arr) {
            arr = [];
            roadFurnitureByTile.set(rec.tileId, arr);
          }
          arr.push(rec);
        }
      }

      if (consRes && consRes.ok) {
        constructionIndex = await consRes.json();
      }

      if (polishRes && polishRes.ok) {
        const pj = await polishRes.json();
        polishRoundabouts = (pj.roundabouts || [])
          .filter((rb) => Array.isArray(rb.anchorXY) && Array.isArray(rb.localRing))
          .map((rb) => ({
            x: rb.anchorXY[0],
            y: rb.anchorXY[1],
            pts: rb.localRing.map(([dx, dy]) => [rb.anchorXY[0] + dx, rb.anchorXY[1] + dy]),
          }));
        polishSurfaces = (pj.surfaceAreas || [])
          .filter((sa) => Array.isArray(sa.anchorXY) && Array.isArray(sa.localRing))
          .map((sa) => ({
            sourceId: sa.sourceId,
            category: sa.category,
            tiled: /paving_stones|sett|tiles/.test(sa.surface || ''),
            x: sa.anchorXY[0],
            y: sa.anchorXY[1],
            pts: sa.localRing.map(([dx, dy]) => [sa.anchorXY[0] + dx, sa.anchorXY[1] + dy]),
          }));
      }

      streamingReady = true;
      await streamAround(st.spawn ? st.spawn.x : scx, st.spawn ? st.spawn.y : scy);
    }

    group.userData = {
      authored: true,
      geolocated: true,
      sourceMapPack: bundle.mode === 'source-map-stream',
      parcelWayId: st.parcelWayId,
      loopWayId: st.loopWayId,
      accessWayId: st.accessWayId,
      bays: st.bays.length,
      people: people.length,
      streamedTiles: 0,
      cbdRoads: (bundle.roads || []).length,
      cbdJunctions: (bundle.junctionHubs || []).length,
      cbdBuildings: (bundle.buildings || []).length,
      cbdBridges: 0,
    };

    return {
      group,
      people,
      trolleys,
      update,
      streetAt,
      initSourceStreaming,
      streamAround,
      syncSignalsFromState,
      setRoadWorkLayer,
      roadLayerVisibility,
      stationCameras: st.cameras || defaultStationCameras,
      get time() {
        return time;
      },
    };
  }

  const roleDefinitions = [
    { id: 'driver', label: 'Driver', summary: 'Powertrain, braking, visibility & OM 470 audio' },
    { id: 'dispatch', label: 'Dispatch', summary: 'Corridor relocation, boarding doors & passenger stages' },
    { id: 'engineer', label: 'Engineer', summary: '3D cutaway, exploded assembly, bays, tyres & livery' },
    { id: 'world', label: 'World', summary: 'Equatorial time-of-day, weather, climate & cameras' },
    { id: 'fleet', label: 'Fleet', summary: 'Capital ledger, crew roster, contracts & readiness' },
  ];

  const corridorTargets = [
    { id: 'bay_b01', label: 'Bay B01 · Central', cell: [0, -1] },
    { id: 'tom_mboya', label: 'Tom Mboya Street', cell: [0, -1] },
    { id: 'kenyatta_ave', label: 'Kenyatta Avenue', cell: [0, 0] },
    { id: 'uhuru_hwy', label: 'Uhuru Highway', cell: [0, 0] },
    { id: 'university_way', label: 'University Way', cell: [0, 0] },
    { id: 'haile_selassie', label: 'Haile Selassie Ave', cell: [0, -1] },
    { id: 'expressway', label: 'Expressway · Viaduct', cell: [0, -1] },
    { id: 'westlands', label: 'Westlands · Chiromo', cell: [-1, 0] },
    { id: 'lusaka_rd', label: 'Lusaka · Mombasa Rd', cell: [0, -1] },
    { id: 'kiambu_rd', label: 'Kiambu · North', cell: [1, 1] },
  ];

  function formatRoleTelemetry(s) {
    if (!s || !s.player) return null;
    const p = s.player;
    const d = s.dash || {};
    const drv = s.drive || {};
    const bdy = s.body || {};
    const pax = s.pax || {};
    const tod = s.tod || {};
    const wth = s.weather || {};
    const srf = s.surf || {};
    const car = s.car || {};

    const engSt = drv.engState === 0 ? 'OFF' : drv.engState === 1 ? 'CRANK' : drv.engState === 3 ? 'STOP' : 'RUN';
    const shiftLetter = ['E', 'C', 'M'][(d.shiftMode ?? 1) % 3] || 'C';
    const retPct = Math.round((drv.retarder || 0) * 100);
    const fuelPct = Math.round((d.fuel ?? 0.65) * 100);

    const bayArr = Array.isArray(bdy.bay) && bdy.bay.length ? bdy.bay : [1];
    const minHealth = Math.round(Math.min(...bayArr) * 100);
    const deratePct = Math.round((bdy.derate || 0) * 100);
    const tp = Array.isArray(p.tirePressure) ? p.tirePressure : [850, 850];

    const hh = Math.floor(tod.h ?? 9);
    const mm = Math.floor(((tod.h ?? 9) - hh) * 60);
    const pad2 = (n) => String(Math.max(0, n)).padStart(2, '0');
    const rainPct = Math.round((wth.rain || 0) * 100);
    const cell = Array.isArray(s.mapCell) ? s.mapCell : [0, -1];
    const slopePct = ((p.slope || 0) * 100).toFixed(1);

    const stageCount = Array.isArray(s.terminals)
      ? s.terminals.length
      : Array.isArray(pax.q)
        ? pax.q.length
        : (pax.total ?? 0);

    return {
      rpm: `${Math.round(d.rpm || 0)} · ${engSt}`,
      shift: `${shiftLetter} · G${Math.max(1, d.gear || 1)}${d.epbcArmed ? ' · ePBC' : ''}`,
      fuel: `${fuelPct}% · R${retPct}%`,
      pax: `${pax.onboard ?? 0} / ${pax.cap ?? 55}`,
      flow: `+${pax.boarded ?? 0} / −${pax.alight ?? 0}`,
      stops: `${stageCount} stages`,
      tyres: `${Math.round(tp[0] || 850)} / ${Math.round(tp[1] || 850)} kPa`,
      health: `${minHealth}% · ${deratePct > 0 ? '−' + deratePct + '%' : 'OK'}`,
      axle: `${Math.round((p.fzF || 59000) / 1000)} / ${Math.round((p.fzR || 112000) / 1000)} kN`,
      tod: `${pad2(hh)}:${pad2(mm)} · ${tod.phase || 'DAY'}`,
      grip: `μ ${(srf.mu ?? 0.85).toFixed(2)} · ${rainPct > 5 ? 'Rain ' + rainPct + '%' : 'Dry'}`,
      stream: `[${cell[0]},${cell[1]}] · ${s.activeTileCount || 0} tiles`,
      bal: `€${Math.round(car.bal ?? 90000).toLocaleString('en-US')}`,
      cert: `${(s.vehicle || 'mercedes_tourismo').includes('tourismo') ? 'Tourismo · AFC-001' : s.vehicle}`,
      elev: `${(p.elevation || 0).toFixed(1)} m · ${slopePct}%`,
    };
  }

  root.AuraCBDTerminal = {
    createSite,
    cameraViews,
    cameraPose,
    defaultOrbit,
    defaultStationCameras,
    roleDefinitions,
    corridorTargets,
    formatRoleTelemetry,
  };
  if (typeof module !== 'undefined') module.exports = root.AuraCBDTerminal;
  if (typeof document === 'undefined') return;

  // ---------------- Live Browser Driving & Compact HUD Controller ----------------
  const $ = (id) => document.getElementById(id);
  const keys = new Set();
  const tapHoldUntil = new Map();

  let state = null;
  let ready = false;
  let active = true;
  let cameraMode = 0;
  let lastCameraMode = -1;
  let syncBusy = false;
  let steering = 0;
  let autopilotActive = false;
  let site = null;
  let coach = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let sun = null;
  let hemiLight = null;
  let last = 0;
  let toastTimer = null;
  let swRenderMode = false;
  let activeRole = 'driver';
  let xrayOn = false;
  let explodeOn = false;
  const subVisible = { body: true, cockpit: true, engine: true, drivetrain: true, chassis: true, axles: true };

  // Authoritative Tourismo OM 470 sound engine (AuraCoachSystems) & HELLA CA34 dual air horn
  let coachAudio = null;
  let audioEnabled = false;
  let hornUntil = 0;
  let fleetRosterKey = '';

  const orbit = { ...defaultOrbit };
  let orbitDrag = null;

  for (const view of cameraViews) {
    const option = document.createElement('option');
    option.value = view.id;
    option.textContent = view.label;
    $('cameraSelect').append(option);
  }

  function showToast(msg, ms = 2600) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, ms);
  }

  function buildUrl(path, params) {
    if (!params) return path;
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) qs.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
    }
    const s = qs.toString();
    return s ? path + '?' + s : path;
  }

  // Dual query-string + JSON transport: survives chunked/body-stripping proxies cleanly
  async function api(path, params) {
    const url = buildUrl(path, params);
    const r = await fetch(url, {
      method: params ? 'POST' : 'GET',
      headers: params ? { 'Content-Type': 'application/json' } : {},
      body: params ? JSON.stringify(params) : undefined,
      cache: 'no-store',
    });
    if (!r.ok) throw new Error(path + ' HTTP ' + r.status);
    const value = await r.json();
    if (value && value.ok === false) throw new Error(value.err || 'Action rejected');
    return value;
  }

  function fatalError(e) {
    ready = false;
    keys.clear();
    $('error').hidden = false;
    $('error').textContent = '3D driving scene error: ' + e.message + '. Reload to retry.';
    console.error(e);
  }

  function updateHudFromState(s) {
    if (!s || !s.player) return;
    if (s.autopilot !== undefined) autopilotActive = Boolean(s.autopilot);
    const p = s.player;
    const kmh = Math.abs(p.u * 3.6);
    $('speed').textContent = kmh.toFixed(0);
    const mode = s.drive ? s.drive.mode : 0;
    const park = !!(s.dash && s.dash.handbrake);
    const gearTxt = ({ 0: 'N', 1: 'D', '-1': 'R' }[mode] || 'D') + (park ? ' · PARK' : '');
    $('gear').textContent = (autopilotActive ? 'AUTO · ' : '') + gearTxt;

    $('gearD')?.classList.toggle('active', mode === 1 && !autopilotActive);
    $('gearN')?.classList.toggle('active', mode === 0 && !autopilotActive);
    $('reverse')?.classList.toggle('active', mode === -1);
    $('park')?.classList.toggle('active', park);
    $('autopilot')?.classList.toggle('active', autopilotActive);

    if (site && site.streetAt) {
      $('streetName').textContent = site.streetAt(p.x, p.y);
    }
    $('loading').textContent = autopilotActive
      ? 'Auto-driving Nairobi CBD'
      : park
        ? 'Parked · press Depart or ▲ Accel'
        : kmh > 50
          ? 'Urban CBD limit 50 km/h'
          : 'Driving · ' + (mode === -1 ? 'Reverse' : 'Forward');

    const tel = formatRoleTelemetry(s);
    if (tel) {
      const setTxt = (id, v) => { const el = $(id); if (el && el.textContent !== v) el.textContent = v; };
      setTxt('statRpm', tel.rpm);
      setTxt('statShift', tel.shift);
      setTxt('statFuel', tel.fuel);
      setTxt('statPax', tel.pax);
      setTxt('statFlow', tel.flow);
      setTxt('statStops', tel.stops);
      setTxt('statTyres', tel.tyres);
      setTxt('statHealth', tel.health);
      setTxt('statAxle', tel.axle);
      setTxt('statTod', tel.tod);
      setTxt('statGrip', tel.grip);
      setTxt('statStream', tel.stream);
      setTxt('statBal', tel.bal);
      setTxt('statCert', tel.cert);
      setTxt('statElev', tel.elev);
    }

    const d = s.dash || {};
    const drv = s.drive || {};
    const doors = s.doors || {};
    const body = s.body || {};
    $('engineBtn')?.classList.toggle('active', (drv.engState ?? 2) === 2);
    $('retarderBtn')?.classList.toggle('active', (drv.retarder || 0) > 0.05);
    $('epbcBtn')?.classList.toggle('active', Boolean(d.epbcArmed));
    $('diffBtn')?.classList.toggle('active', Boolean(drv.diffLock));
    $('lightsBtn')?.classList.toggle('active', Boolean(d.lights));
    $('wiperBtn')?.classList.toggle('active', (d.wiper || 0) > 0);
    $('winLBtn')?.classList.toggle('active', (doors.wl || 0) > 0.2);
    $('winRBtn')?.classList.toggle('active', (doors.wr || 0) > 0.2);
    $('mirrorBtn')?.classList.toggle('active', (s.rig?.fold || 0) > 0.2);
    $('doorBtn')?.classList.toggle('active', (doors.dr || 0) > 0.1);
    $('driverDoorBtn')?.classList.toggle('active', (doors.dl || 0) > 0.1);
    $('holdBtn')?.classList.toggle('active', (s.rig?.hold0 || 0) > 0.2);
    $('bootBtn')?.classList.toggle('active', (body.boot || 0) > 0.2);
    $('hoodBtn')?.classList.toggle('active', (body.hood || 0) > 0.2);
    $('fuelFlapBtn')?.classList.toggle('active', (body.fuelFlap || 0) > 0.2);
    $('batteryBtn')?.classList.toggle('active', (body.battery || 0) > 0.2);

    const livIdx = s.liv ? s.liv.i : 0;
    document.querySelectorAll('[data-livery]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.livery) === livIdx);
    });

    const rStream = $('readyStream');
    if (rStream) {
      rStream.textContent = s.sourceMapActive ? `ACTIVE · ${s.activeTileCount || 9} TILES` : 'FALLBACK SCENE';
      rStream.className = s.sourceMapActive ? 'badge-ok' : 'badge-warn';
    }
    const rRoads = $('readyRoads');
    if (rRoads && s.rw) {
      rRoads.textContent = `${s.rw.tr ?? 0}/${s.rw.trTotal ?? 197} RULES · ${s.rw.signals ?? 0} SIGNALS`;
    }
    const rwSum = $('roadWorkSummary');
    if (rwSum && site?.group?.userData) {
      const ud = site.group.userData;
      const trTxt = s.rw ? `${s.rw.tr} enforced turn restrictions · ${s.rw.signals} live signals · ` : '';
      rwSum.textContent = `${trTxt}${ud.cbdJunctions || 0} junctions · ${ud.cbdKerbs || 0} kerbs · ${ud.cbdBridges || 0} 3D viaducts (${ud.cbdBridgePiers || 0} piers). Visual estimates; pinned tile receipts unchanged.`;
    }

    syncAudioFromState(s);
    syncFleetRosterFromState(s);
  }

  function setRoleTab(roleId) {
    if (!roleDefinitions.some((r) => r.id === roleId)) return false;
    activeRole = roleId;
    document.querySelectorAll('[data-role]').forEach((btn) => {
      const sel = btn.dataset.role === roleId;
      btn.setAttribute('aria-selected', String(sel));
      btn.classList.toggle('active', sel);
    });
    for (const r of roleDefinitions) {
      const panel = $('rolePanel-' + r.id);
      if (panel) panel.hidden = r.id !== roleId;
    }
    return true;
  }

  function applyCoachInspection() {
    if (coach && coach.inspect) {
      coach.inspect(subVisible, xrayOn, explodeOn);
    }
    $('xrayBtn')?.classList.toggle('active', xrayOn);
    $('xrayBtn')?.setAttribute('aria-pressed', String(xrayOn));
    $('explodeBtn')?.classList.toggle('active', explodeOn);
    $('explodeBtn')?.setAttribute('aria-pressed', String(explodeOn));
    document.querySelectorAll('[data-sub]').forEach((b) => {
      b.classList.toggle('active', subVisible[b.dataset.sub] !== false);
    });
  }

  async function toggleEngineAudio() {
    const S = root.AuraCoachSystems;
    if (!S || typeof S.create !== 'function') {
      showToast('Coach audio engine unavailable');
      return;
    }
    if (!coachAudio) coachAudio = S.create();
    const wantOn = !audioEnabled;
    if (wantOn) {
      const ok = await coachAudio.unlock();
      if (!ok) {
        showToast('WebAudio blocked by browser policy');
        return;
      }
    }
    audioEnabled = wantOn;
    if (state) syncAudioFromState(state);
    $('audioBtn')?.classList.toggle('active', audioEnabled);
    $('audioBtn')?.setAttribute('aria-pressed', String(audioEnabled));
    showToast(audioEnabled ? 'OM 470 synthesis & pneumatics enabled' : 'Coach audio muted', 1600);
  }

  function syncAudioFromState(s) {
    const S = root.AuraCoachSystems;
    if (!coachAudio || !S || !s || !s.player) return;
    const inside = ['driver', 'dash', 'cabin'].includes(cameraViews[cameraMode]?.id);
    const snap = S.fromDrivingSnapshot(s, { inside });
    snap.horn = performance.now() < hornUntil;
    snap.mute = !audioEnabled && !snap.horn;
    coachAudio.update(snap, { active: active && !document.hidden, effects: true });
  }

  async function soundAirHorn() {
    const S = root.AuraCoachSystems;
    if (!S || typeof S.create !== 'function') return;
    if (!coachAudio) coachAudio = S.create();
    await coachAudio.unlock();
    hornUntil = performance.now() + 460;
    if (state) syncAudioFromState(state);
    setTimeout(() => {
      if (state) syncAudioFromState(state);
    }, 480);
  }

  function syncFleetRosterFromState(s) {
    const car = s && s.car;
    if (!car) return;
    const drvEl = $('fleetDrivers');
    const offEl = $('fleetOffers');
    if (!drvEl || !offEl) return;
    const key = JSON.stringify([car.drv?.map((d) => d.h), car.offers?.map((o) => o.id), Math.round(car.bal || 0)]);
    if (key === fleetRosterKey) return;
    fleetRosterKey = key;

    drvEl.textContent = '';
    for (let i = 0; i < (car.drv || []).length; i++) {
      const d = car.drv[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = d.h ? 'active' : '';
      b.textContent = d.h ? `${d.n} · Hired` : `Hire ${d.n} (€${d.w}/d)`;
      b.disabled = Boolean(d.h);
      b.addEventListener('click', async () => {
        try {
          await api('/career', { op: 'hire', i });
          const next = await api('/state');
          if (next && next.player) { state = next; updateHudFromState(state); }
          showToast(`Hired driver ${d.n}`);
        } catch (err) { showToast(err.message); }
      });
      drvEl.appendChild(b);
    }

    offEl.textContent = '';
    for (const off of (car.offers || []).slice(0, 3)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${off.c} · €${off.val}`;
      b.addEventListener('click', async () => {
        try {
          await api('/career', { op: 'accept', id: off.id });
          const next = await api('/state');
          if (next && next.player) { state = next; updateHudFromState(state); }
          showToast(`Accepted contract: ${off.c}`);
        } catch (err) { showToast(err.message); }
      });
      offEl.appendChild(b);
    }
  }

  async function dispatchCorridor(preset) {
    try {
      autopilotActive = false;
      const next = await api('/terminal/dispatch', { preset, state: true });
      if (next && next.player) {
        state = next;
        lastCameraMode = -1;
        if (site && site.streamAround) site.streamAround(state.player.x, state.player.y);
        updateHudFromState(state);
        const tgt = corridorTargets.find((c) => c.id === preset);
        showToast('Dispatched to ' + (tgt ? tgt.label : preset), 2000);
      }
    } catch (e) {
      showToast('Dispatch failed: ' + e.message);
    }
  }

  async function updateEnvironment(params, label) {
    try {
      const next = await api('/env', { ...params, state: true });
      if (next && next.player) {
        state = next;
        updateHudFromState(state);
      }
      if (label) showToast(label, 1600);
    } catch (e) {
      showToast(e.message);
    }
  }

  async function action(name) {
    try {
      if (!ready) {
        await api('/terminal/start', { state: false });
        ready = true;
      }
      if (name === 'autopilot') {
        const wantOn = !autopilotActive;
        autopilotActive = wantOn;
        if (!wantOn) {
          await api('/action', { name: 'autopilot_off', state: false });
          const next = await api('/input', { th: 0, br: 0.4, st: 0, state: true });
          if (next && next.player) { state = next; updateHudFromState(state); }
          return;
        }
        name = 'autopilot_on';
      } else if (['depart', 'gear_d', 'gear_n', 'gear_r'].includes(name)) {
        autopilotActive = false;
      }
      const res = await api('/action', { name, state: true });
      if (res && res.player) {
        state = res;
        updateHudFromState(state);
      }
    } catch (e) {
      showToast(e.message);
    }
  }

  function isKeyActive(code) {
    if (keys.has(code)) return true;
    const until = tapHoldUntil.get(code);
    if (until && performance.now() < until) return true;
    if (until) tapHoldUntil.delete(code);
    return false;
  }

  function clearInput() {
    keys.clear();
    tapHoldUntil.clear();
    steering = 0;
    document.querySelectorAll('#touch button.held').forEach((b) => b.classList.remove('held'));
    if (ready) api('/input', { th: 0, br: 1, st: 0 }).catch(() => {});
  }

  function setCamera(mode) {
    const index = typeof mode === 'string' ? cameraViews.findIndex((v) => v.id === mode) : mode;
    if (!Number.isInteger(index) || index < 0 || index >= cameraViews.length) return false;
    cameraMode = index;
    orbitDrag = null;
    $('cameraSelect').value = cameraViews[index].id;
    $('orbitTools').hidden = cameraViews[index].id !== 'orbit';
    return true;
  }

  function cycleCamera(direction = 1) {
    setCamera((cameraMode + direction + cameraViews.length) % cameraViews.length);
  }

  function setMenuOpen(open) {
    const drawer = $('menuDrawer');
    const btn = $('menuToggle');
    if (!drawer || !btn) return;
    drawer.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.classList.toggle('active', open);
  }

  async function reset() {
    autopilotActive = false;
    keys.clear();
    tapHoldUntil.clear();
    steering = 0;
    lastCameraMode = -1;
    try {
      const fresh = await api('/terminal/start', { state: true });
      state = fresh && fresh.player ? fresh : await api('/state');
      ready = true;
      updateHudFromState(state);
      showToast('Returned to Central Bus Station · Bay B01', 1800);
    } catch (e) {
      showToast('Reset failed: ' + e.message);
    }
  }

  // Unified single-flight 80 ms control + telemetry tick (zero connection pool contention)
  async function syncControlAndState() {
    if (!ready || syncBusy || document.hidden) return;
    const left = isKeyActive('ArrowLeft') || isKeyActive('KeyA') ? 1 : 0;
    const right = isKeyActive('ArrowRight') || isKeyActive('KeyD') ? 1 : 0;
    const up = isKeyActive('ArrowUp') || isKeyActive('KeyW');
    const down = isKeyActive('ArrowDown') || isKeyActive('KeyS') || isKeyActive('Space');
    const manualIntent = Boolean(left || right || up || down);
    if (manualIntent && autopilotActive) autopilotActive = false;

    const goal = left - right;
    steering += clamp(goal - steering, -0.22, 0.22);
    if (!goal && Math.abs(steering) < 0.03) steering = 0;

    const br = down ? 1 : 0;
    const th = !br && up ? 0.68 : 0;

    syncBusy = true;
    try {
      const next = await api('/input', {
        th: Number(th.toFixed(3)),
        br,
        st: Number(steering.toFixed(3)),
        autoDrive: th > 0,
        hb: !manualIntent,
        state: true,
      });
      if (next && next.player) {
        state = next;
        updateHudFromState(state);
      }
    } catch {
      // Transient network hiccup: keep session alive and retry next tick
    } finally {
      syncBusy = false;
    }
  }

  async function boot() {
    const T = root.THREE;
    if (!T) throw new Error('Local 3D library missing');
    if (T.ColorManagement) T.ColorManagement.legacyMode = false;
    const urlLow = new URLSearchParams(location.search).get('graphics') === 'low';
    renderer = new T.WebGLRenderer({ antialias: !urlLow, powerPreference: 'high-performance' });
    const gl = renderer.getContext();
    const dbg = gl && gl.getExtension && gl.getExtension('WEBGL_debug_renderer_info');
    const swRender = Boolean(dbg && /SwiftShader|llvmpipe|Software/i.test(String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')));
    swRenderMode = swRender;
    const low = urlLow || swRender;
    renderer.setPixelRatio(low ? 0.65 : Math.min(devicePixelRatio || 1, 1.5));
    renderer.setSize(innerWidth, innerHeight);
    if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = !low;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    document.body.prepend(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Nairobi CBD and Central Bus Station driving scene');
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      fatalError(new Error('WebGL graphics context lost'));
    });

    scene = new T.Scene();
    scene.background = new T.Color(0xb8ccd5);
    scene.fog = new T.Fog(0xb8ccd5, 850, 2350);
    camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.28, 2500);

    // Sky/ground environment reflection map on hardware GPUs so metallic bodywork, chrome & glass gleam cleanly
    if (!low && T.PMREMGenerator) {
      try {
        const pmrem = new T.PMREMGenerator(renderer);
        const envScene = new T.Scene();
        envScene.background = new T.Color(0xc8dce6);
        envScene.add(new T.HemisphereLight(0xf4fbff, 0x6c736b, 1.8));
        const bounce = new T.Mesh(new T.SphereGeometry(20, 12, 8), new T.MeshBasicMaterial({ color: 0xd9e6ed, side: T.BackSide }));
        envScene.add(bounce);
        scene.environment = pmrem.fromScene(envScene, 0.04).texture;
        pmrem.dispose();
      } catch {}
    }

    hemiLight = new T.HemisphereLight(0xdfedf3, 0x62685e, 1.02);
    scene.add(hemiLight);
    sun = new T.DirectionalLight(0xfff0d4, 1.12);
    sun.castShadow = !low;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 4, far: 320 });
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.05;
    scene.add(sun, sun.target);

    const rawLayout = await api('/terminal/layout');
    const bundle = rawLayout.geolocated ? rawLayout : rawLayout.scene || rawLayout;
    site = createSite(T, bundle);
    scene.add(site.group);
    if (bundle.mode === 'source-map-stream' && site.initSourceStreaming) {
      await site.initSourceStreaming(bundle.mapPrefix || '/nairobi-map/');
    }

    coach = root.AuraCoachDrive.create(T, root.AuraVehicleParts, root.AuraCoachSystems);
    scene.add(coach.group);

    // Populate parked coaches in the 11 occupied station bays
    const bays = bundle.station ? bundle.station.bays : bundle.bays || [];
    const P = root.AuraVehicleParts;
    const mats = P.makeMaterials(T, { paint: 0xd2d7cf });
    const display = P.buildBrandDisplayCoach(T, mats, 'mercedes_tourismo');
    const stock = [];
    const stockPaints = [0xd0d8cd, 0x3b716c, 0xb69258, 0x486882, 0x8b4a42].map((color) => {
      const m = mats.paint.clone();
      m.color.setHex(color);
      return m;
    });
    let stockIndex = 0;
    for (const b of bays.filter((item) => item.occupied)) {
      const g = display.group.clone(true);
      const paint = stockPaints[stockIndex++ % stockPaints.length];
      g.traverse((o) => {
        if (o.material === mats.paint) o.material = paint;
      });
      const bz = b.y !== undefined ? -b.y : b.z;
      g.position.set(b.x, 0, bz);
      if (b.yaw !== undefined) g.rotation.y = b.yaw;
      g.name = 'Parked coach ' + b.id;
      scene.add(g);
      stock.push(g);
    }
    instanceStatic(T, stock, scene);

    await reset();

    root.__cbdTerminal = {
      site,
      coach,
      scene,
      camera,
      renderer,
      world: rawLayout,
      cameraViews,
      get cameraId() {
        return cameraViews[cameraMode].id;
      },
      get state() {
        return state;
      },
      get ready() {
        return ready;
      },
      get activeRole() {
        return activeRole;
      },
      setCamera,
      setMenuOpen,
      setRoleTab,
      dispatchCorridor,
    };

    requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    try {
      site.update(dt, active && !document.hidden);
      if (state && state.player) {
        const p = state.player;
        if (site.streamAround) site.streamAround(p.x, p.y);
        if (site.syncSignalsFromState) site.syncSignalsFromState(state);
        const id = cameraViews[cameraMode].id;
        coach.group.position.set(p.x, p.elevation || 0, -p.y);
        coach.group.rotation.y = p.yaw;
        coach.update(state, dt, {
          camera: id === 'driver' ? 'cockpit' : id === 'dash' ? 'dash' : id === 'cabin' ? 'cabin' : 'chase',
          cabinLights: id === 'cabin' || Boolean(state.tod && state.tod.dark > 0.35),
        });
        if (coach.experience && coach.experience.driver) {
          coach.experience.driver.setVisible(!['driver', 'dash'].includes(id));
        }

        // Dynamic sky, sun, fog & storm response driven by C++ SimLoopBridge state.tod & state.weather
        if (state.tod && Array.isArray(state.tod.sky) && scene.background) {
          const [sr, sg, sb] = state.tod.sky;
          const rainDim = 1 - 0.32 * (state.weather?.rain || 0);
          scene.background.setRGB(sr * rainDim, sg * rainDim, sb * rainDim);
          if (scene.fog) {
            scene.fog.color.copy(scene.background);
            const fogFactor = Math.max(state.weather?.fog || 0, (state.weather?.rain || 0) * 0.45);
            scene.fog.near = 850 * (1 - 0.72 * fogFactor);
            scene.fog.far = 2350 * (1 - 0.65 * fogFactor);
          }
          if (hemiLight) {
            hemiLight.intensity = Math.max(0.22, (state.tod.ambE ?? 0.85) * 1.15);
          }
          if (sun && Array.isArray(state.tod.sun)) {
            sun.color.setRGB(state.tod.sun[0], state.tod.sun[1], state.tod.sun[2]);
            sun.intensity = Math.max(0.06, (1 - (state.tod.dark || 0)) * 1.18 * (1 - 0.45 * (state.weather?.rain || 0)));
          }
        }

        // Keep directional shadow frustum centered around the coach across Nairobi CBD
        const sx = Math.round(p.x / 8) * 8;
        const sz = Math.round(-p.y / 8) * 8;
        const elev = Math.max(0.18, state.tod?.elev ?? 0.85);
        sun.target.position.set(sx, 0, sz);
        sun.position.set(sx - 65, Math.max(28, 125 * Math.sin(elev)), sz + 45);

        const pose = cameraPose(root.THREE, id, p, coach, orbit, site.stationCameras);
        if (
          cameraMode !== lastCameraMode ||
          pose.interior ||
          id === 'mirror' ||
          id === 'orbit' ||
          camera.position.distanceToSquared(pose.eye) > 1600
        ) {
          camera.position.copy(pose.eye);
        } else {
          camera.position.lerp(pose.eye, 1 - Math.exp(-dt * 5.5));
        }
        camera.lookAt(pose.target);
        camera.userData.terminalView = id;
        if (camera.fov !== pose.fov) {
          camera.fov = pose.fov;
          camera.updateProjectionMatrix();
        }
      }
      lastCameraMode = cameraMode;
      renderer.render(scene, camera);
    } catch (e) {
      fatalError(e);
      return;
    }
    if (swRenderMode) {
      setTimeout(() => requestAnimationFrame(frame), 45);
    } else {
      requestAnimationFrame(frame);
    }
  }

  setInterval(syncControlAndState, 80);

  // Keyboard shortcuts & driving keys
  addEventListener('keydown', (e) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    const wasDown = keys.has(e.code);
    keys.add(e.code);
    if (!wasDown && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code)) {
      syncControlAndState();
    }
    if (e.repeat) return;
    if (e.code === 'KeyP') action('handbrake');
    if (e.code === 'KeyL') action('lights');
    if (e.code === 'KeyB') soundAirHorn();
    if (e.code === 'KeyX') { xrayOn = !xrayOn; applyCoachInspection(); }
    if (e.code === 'KeyC') cycleCamera(e.shiftKey ? -1 : 1);
    if (e.code === 'KeyM') setMenuOpen($('menuDrawer').hidden);
    if (e.code === 'KeyH') $('hudToggle').click();
    if (e.code === 'Escape' && !$('menuDrawer').hidden) setMenuOpen(false);
    if (e.altKey && /^Digit[1-5]$/.test(e.code)) {
      e.preventDefault();
      const idx = Number(e.code.slice(5)) - 1;
      setMenuOpen(true);
      setRoleTab(roleDefinitions[idx].id);
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && /^Digit[0-9]$/.test(e.code)) {
      const n = Number(e.code.slice(5));
      setCamera(n === 0 ? 'orbit' : n - 1);
    }
    if (e.code === 'KeyR' && state) action(state.drive && state.drive.mode === -1 ? 'gear_d' : 'gear_r');
  });

  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    syncControlAndState();
  });

  addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInput();
  });

  // Tactile pedal & steering buttons: support hold AND quick click/tap
  for (const b of document.querySelectorAll('[data-key]')) {
    const code = b.dataset.key;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      b.classList.add('held');
      keys.add(code);
      tapHoldUntil.set(code, performance.now() + 260);
      syncControlAndState();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      b.addEventListener(ev, () => {
        b.classList.remove('held');
        keys.delete(code);
        syncControlAndState();
      });
    }
    b.addEventListener('click', (e) => {
      e.preventDefault();
      tapHoldUntil.set(code, performance.now() + 300);
      syncControlAndState();
    });
  }

  // Primary HUD & drawer buttons
  $('drive').addEventListener('click', () => action('depart'));
  $('gearD').addEventListener('click', () => action('gear_d'));
  $('gearN').addEventListener('click', () => action('gear_n'));
  $('reverse').addEventListener('click', () => action(state && state.drive && state.drive.mode === -1 ? 'gear_d' : 'gear_r'));
  $('park').addEventListener('click', () => action('handbrake'));
  $('autopilot').addEventListener('click', () => action('autopilot'));
  $('reset').addEventListener('click', reset);
  $('camera').addEventListener('click', () => cycleCamera(1));

  $('menuToggle').addEventListener('click', () => setMenuOpen($('menuDrawer').hidden));
  $('menuClose')?.addEventListener('click', () => setMenuOpen(false));
  $('hudToggle').addEventListener('click', () => {
    const minimal = document.body.classList.toggle('hud-minimal');
    $('hudToggle').setAttribute('aria-pressed', String(minimal));
    $('hudToggle').classList.toggle('active', minimal);
    $('hudToggle').textContent = minimal ? 'Show HUD' : 'HUD';
  });

  $('motion').addEventListener('click', () => {
    active = !active;
    $('motion').textContent = active ? 'Pause activity' : 'Resume activity';
    $('motion').setAttribute('aria-pressed', String(active));
  });

  // Role tab switching + left/right arrow navigation inside tablist
  for (const tabBtn of document.querySelectorAll('[data-role]')) {
    tabBtn.addEventListener('click', () => setRoleTab(tabBtn.dataset.role));
    tabBtn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const idx = roleDefinitions.findIndex((r) => r.id === activeRole);
      const next = roleDefinitions[(idx + (e.key === 'ArrowRight' ? 1 : -1) + roleDefinitions.length) % roleDefinitions.length];
      setRoleTab(next.id);
      $('tab-' + next.id)?.focus();
    });
  }

  // Generic [data-action] buttons across Driver, Dispatch & Engineer tabs
  for (const ab of document.querySelectorAll('[data-action]')) {
    ab.addEventListener('click', () => action(ab.dataset.action));
  }

  // Corridor dispatch buttons
  for (const db of document.querySelectorAll('[data-dispatch]')) {
    db.addEventListener('click', () => dispatchCorridor(db.dataset.dispatch));
  }

  // Engineer 3D inspection & livery controls
  $('xrayBtn')?.addEventListener('click', () => { xrayOn = !xrayOn; applyCoachInspection(); });
  $('explodeBtn')?.addEventListener('click', () => { explodeOn = !explodeOn; applyCoachInspection(); });
  for (const sb of document.querySelectorAll('[data-sub]')) {
    sb.addEventListener('click', () => {
      const k = sb.dataset.sub;
      subVisible[k] = subVisible[k] === false;
      applyCoachInspection();
    });
  }
  for (const lb of document.querySelectorAll('[data-livery]')) {
    lb.addEventListener('click', async () => {
      try {
        const i = Number(lb.dataset.livery);
        const next = await api('/livery', { i, preview: true, state: true });
        if (next && next.player) { state = next; updateHudFromState(state); }
        showToast('Applied livery: ' + lb.textContent);
      } catch (err) { showToast(err.message); }
    });
  }

  // Audio & Air Horn
  $('audioBtn')?.addEventListener('click', toggleEngineAudio);
  $('hornBtn')?.addEventListener('click', soundAirHorn);

  // World Time-of-Day, Weather & Regional Climate controls
  for (const tb of document.querySelectorAll('[data-env-tod]')) {
    tb.addEventListener('click', () => {
      document.querySelectorAll('[data-env-tod]').forEach((x) => x.classList.toggle('active', x === tb));
      updateEnvironment({ preset: tb.dataset.envTod }, 'Time of day: ' + tb.textContent);
    });
  }
  for (const wb of document.querySelectorAll('[data-env-weather]')) {
    wb.addEventListener('click', () => {
      document.querySelectorAll('[data-env-weather]').forEach((x) => x.classList.toggle('active', x === wb));
      const m = wb.dataset.envWeather;
      const p = m === 'light' ? { climate: 'off', rain: 0.42, fog: 0.1 }
              : m === 'storm' ? { climate: 'off', rain: 0.92, fog: 0.28 }
              : m === 'fog' ? { climate: 'off', rain: 0.05, fog: 0.68 }
              : { climate: 'off', rain: 0.0, fog: 0.0 };
      updateEnvironment(p, 'Weather: ' + wb.textContent);
    });
  }
  for (const cb of document.querySelectorAll('[data-env-climate]')) {
    cb.addEventListener('click', () => {
      document.querySelectorAll('[data-env-climate]').forEach((x) => x.classList.toggle('active', x === cb));
      updateEnvironment({ climate: cb.dataset.envClimate }, 'Regional climate: ' + cb.textContent);
    });
  }

  for (const rlb of document.querySelectorAll('[data-road-layer]')) {
    rlb.addEventListener('click', () => {
      const key = rlb.dataset.roadLayer;
      if (!site || !site.setRoadWorkLayer || !site.roadLayerVisibility) return;
      const next = !site.roadLayerVisibility[key];
      site.setRoadWorkLayer(key, next);
      rlb.classList.toggle('active', next);
      showToast(`${rlb.textContent}: ${next ? 'ON' : 'OFF'}`, 1400);
    });
  }

  for (const jb of document.querySelectorAll('[data-jump-cam]')) {
    jb.addEventListener('click', () => {
      setCamera(jb.dataset.jumpCam);
      setMenuOpen(false);
    });
  }

  $('cameraSelect').addEventListener('change', () => {
    setCamera($('cameraSelect').value);
    $('cameraSelect').blur();
  });

  for (const b of document.querySelectorAll('[data-orbit]')) {
    b.addEventListener('click', () => {
      const op = b.dataset.orbit;
      if (op === 'left') orbit.azimuth -= 0.25;
      if (op === 'right') orbit.azimuth += 0.25;
      if (op === 'in') orbit.distance = clamp(orbit.distance - 3, 10, 65);
      if (op === 'out') orbit.distance = clamp(orbit.distance + 3, 10, 65);
      if (op === 'reset') Object.assign(orbit, defaultOrbit);
    });
  }

  // Close info drawer when clicking on the 3D canvas; orbit drag on canvas in orbit view
  addEventListener('pointerdown', (e) => {
    if (e.target === renderer?.domElement && !$('menuDrawer').hidden) {
      setMenuOpen(false);
    }
    if (e.target !== renderer?.domElement || cameraViews[cameraMode].id !== 'orbit' || e.button !== 0) return;
    orbitDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      e.target.setPointerCapture(e.pointerId);
    } catch {}
  });

  addEventListener('pointermove', (e) => {
    if (!orbitDrag || e.pointerId !== orbitDrag.id) return;
    orbit.azimuth -= (e.clientX - orbitDrag.x) * 0.008;
    orbit.elevation = clamp(orbit.elevation + (e.clientY - orbitDrag.y) * 0.006, 0.08, 1.35);
    orbitDrag.x = e.clientX;
    orbitDrag.y = e.clientY;
  });

  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    addEventListener(ev, (e) => {
      if (orbitDrag && orbitDrag.id === e.pointerId) orbitDrag = null;
    });
  }

  addEventListener(
    'wheel',
    (e) => {
      if (e.target !== renderer?.domElement || cameraViews[cameraMode].id !== 'orbit') return;
      e.preventDefault();
      orbit.distance = clamp(orbit.distance * Math.exp(clamp(e.deltaY, -100, 100) * 0.003), 10, 65);
    },
    { passive: false }
  );

  setCamera(0);
  addEventListener('resize', () => {
    if (!renderer) return;
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('motion').click();
  boot().catch(fatalError);
})(typeof window !== 'undefined' ? window : globalThis);
