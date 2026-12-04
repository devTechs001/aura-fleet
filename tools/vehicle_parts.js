/* AuraFleet vehicle parts catalogue — REAL per-part geometry (no plain boxes):
 * shaped coach assemblies grounded in the reference photos under
 * assets/reference_blueprints/parts/ (Mercedes-Benz Tourismo first; sources in
 * the parts README). The SAME builders assemble the driveable vehicle in the
 * 3D client AND the showroom displays in the engineer's garage (/workshop).
 *
 * Body frame convention (matches tools/web_preview3d.html buildVehicle):
 * +x forward (front at +L/2), z lateral (right +z), y up, origin vehicle centre.
 * Fictional original art: proportions follow the published dimensions and the
 * reference photos; no OEM meshes, textures or logos are copied.
 */
(function (root) {
  'use strict';

  // Reference photo manifest (served from /blueprints/parts/mercedes_tourismo/).
  const SHOWROOM_IMAGES = Object.freeze({
    frontFascia: 'mercedes-benz-tourismo-coach-front-fasci-1.jpg',
    sideOpen: 'mercedes-benz-tourismo-coach-front-fasci-2.jpg',
    production: 'mercedes-benz-tourismo-coach-front-fasci-3.jpg',
    cockpit: 'mercedes-benz-tourismo-coach-cockpit-dri-1.jpg',
    safetyCockpit: 'mercedes-benz-tourismo-coach-cockpit-dri-2.jpg',
    rearLamp: 'mercedes-benz-tourismo-rear-view-tail-li-1.jpg',
    engine: 'mercedes-om470-bus-coach-engine-rear-com-1.png',
    engineBay: 'mercedes-om470-bus-coach-engine-rear-com-2.jpg',
    saloon: 'coach-bus-passenger-saloon-interior-ceil-2.jpg',
    wheel: 'coach-bus-tyre-wheel-alloy-rim-295-80r22-1.jpg'
  });

  function canTex() { return typeof document !== 'undefined'; }

  // Small canvas texture helper (guarded for headless node tests).
  function canvasTex(w, h, draw) {
    if (!canTex()) return null;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new (root.THREE || globalThis.THREE).CanvasTexture(cv);
    return t;
  }

  // Polished three-point star badge (generic chrome geometry, 3 spokes + ring).
  function buildStarBadge(THREE, mat, radius) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.13, 10, 24), mat);
    g.add(ring);
    for (let i = 0; i < 3; i++) {
      const a = (i * 120 + 90) * Math.PI / 180;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 0.22, radius * 2, radius * 0.10), mat);
      spoke.rotation.z = a + Math.PI / 2;
      spoke.position.set(Math.cos(a) * radius * 0.62, Math.sin(a) * radius * 0.62, 0);
      spoke.rotation.order = 'ZYX';
      g.add(spoke);
    }
    return g;
  }

  function makeMaterials(THREE, opts) {
    const o = opts || {};
    const paint = o.paint || 0xdfe3e8;
    return {
      paint: new THREE.MeshStandardMaterial({ color: paint, metalness: 0.34, roughness: 0.34 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x14181f, metalness: 0.3, roughness: 0.62 }),
      darkGlass: new THREE.MeshStandardMaterial({ color: 0x0e1a26, metalness: 0.6, roughness: 0.16, transparent: true, opacity: 0.82 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x14283c, metalness: 0.6, roughness: 0.12, transparent: true, opacity: 0.46 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.92, roughness: 0.14 }),
      alloy: new THREE.MeshStandardMaterial({ color: 0xc7d2df, metalness: 0.86, roughness: 0.2 }),
      tyre: new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.94 }),
      lampH: o.headMat || new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x000000, roughness: 0.2 }),
      lampDRL: new THREE.MeshStandardMaterial({ color: 0xf4f9ff, emissive: 0xbfd9ff, emissiveIntensity: 1.1, roughness: 0.25 }),
      lampB: o.brakeMat || new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x000000, roughness: 0.3 }),
      engineBlock: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.72, roughness: 0.4 }),
      engineAlu: new THREE.MeshStandardMaterial({ color: 0x9aa5b1, metalness: 0.78, roughness: 0.3 }),
      copper: new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.6, roughness: 0.4 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.9 }),
      seatFabric: new THREE.MeshStandardMaterial({ color: o.seat || 0x1e5f6e, roughness: 0.72 }),
      seatBolster: new THREE.MeshStandardMaterial({ color: 0x14202c, roughness: 0.62 }),
      piping: new THREE.MeshStandardMaterial({ color: 0xc23b4a, roughness: 0.5 }),
      dashTop: new THREE.MeshStandardMaterial({ color: 0x14171c, metalness: 0.25, roughness: 0.66 }),
      dashLower: new THREE.MeshStandardMaterial({ color: 0x0d1014, metalness: 0.3, roughness: 0.58 }),
      screen: new THREE.MeshStandardMaterial({ color: 0x050a12, emissive: 0x1c5fa8, emissiveIntensity: 0.85, roughness: 0.3 }),
      grilleDark: new THREE.MeshStandardMaterial({ color: 0x0b0e12, metalness: 0.5, roughness: 0.5 }),
      radiator: new THREE.MeshStandardMaterial({ color: 0x2b3440, metalness: 0.5, roughness: 0.6 }),
      fin: new THREE.MeshStandardMaterial({ color: 0x5d6875, metalness: 0.6, roughness: 0.5 })
    };
  }

  // -------------------------------------------------------------------------
  // Front fascia — Tourismo language: one-piece raked windscreen with dark
  // header band, chrome star in the chrome-bar grille, swept headlamps with
  // LED signature, body-colour bumper + wide lower intake, corner fog intakes.
  // Returns { group, wipers, headMats } (wipers pivot on x, headMats register
  // with the client's lights-on emissive system).
  // -------------------------------------------------------------------------
  function buildFrontNose(THREE, mats, dims) {
    const { L, W, H } = dims;
    const g = new THREE.Group();
    const noseLen = 2.15;
    const xFront = L / 2;

    // Bumper: body-colour main beam + dark lower intake with licence recess.
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.46, W * 0.985), mats.paint);
    bumper.position.set(xFront - 0.14, 0.62, 0);
    g.add(bumper);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, W * 0.80), mats.grilleDark);
    intake.position.set(xFront - 0.05, 0.47, 0);
    g.add(intake);
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.03), mats.dark);
      bar.position.set(xFront + 0.015, 0.47, -W * 0.30 + i * W * 0.15);
      g.add(bar);
    }
    // Number-plate recess (white plate, plate texture applied by the client).
    const plateBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.54), mats.dark);
    plateBack.position.set(xFront + 0.02, 0.70, 0);
    g.add(plateBack);

    // Mid fascia: grille field with chrome bar + centred star badge.
    const midY = 1.10;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, W * 0.94), mats.paint);
    mid.position.set(xFront - 0.30, midY, 0);
    g.add(mid);
    const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.13, W * 0.62), mats.chrome);
    chromeBar.position.set(xFront - 0.17, midY, 0);
    g.add(chromeBar);
    const star = buildStarBadge(THREE, mats.chrome, 0.14);
    star.rotation.y = Math.PI / 2;
    star.position.set(xFront - 0.13, midY, 0);
    g.add(star);

    // Swept headlamps: outer casing + twin projectors + LED day strip.
    for (const s of [-1, 1]) {
      const lampCase = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 0.56), mats.dark);
      lampCase.position.set(xFront - 0.34, 0.92, s * (W * 0.30));
      g.add(lampCase);
      for (const pz of [-0.14, 0.12]) {
        const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.10, 14), mats.lampH);
        proj.rotation.z = Math.PI / 2;
        proj.position.set(xFront - 0.24, 0.93, s * (W * 0.30) + pz);
        g.add(proj);
      }
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.44), mats.lampDRL);
      drl.position.set(xFront - 0.22, 1.03, s * (W * 0.30));
      g.add(drl);
      // Corner fog intake blade under each lamp.
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.30), mats.grilleDark);
      fog.position.set(xFront - 0.24, 0.66, s * (W * 0.34));
      g.add(fog);
    }

    // One-piece raked windscreen (two shallow-angled panes meeting the roof)
    // + dark glass header band with the wiper shelf below it.
    const wsH = 1.34, wsBaseY = 1.36;
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.10, wsH, W * 0.885), mats.glass);
    ws.position.set(xFront - 0.72, wsBaseY + wsH * 0.5, 0);
    ws.rotation.z = -0.20; // rake (top leans back toward -x)
    g.add(ws);
    for (const s of [-1, 1]) { // wrap-around side returns
      const ret = new THREE.Mesh(new THREE.BoxGeometry(0.10, wsH * 0.86, 0.30), mats.glass);
      ret.position.set(xFront - 0.86, wsBaseY + wsH * 0.44, s * (W * 0.40));
      ret.rotation.y = s * 0.42;
      g.add(ret);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, W * 0.86), mats.darkGlass);
    header.position.set(xFront - 1.10, wsBaseY + wsH + 0.06, 0);
    header.rotation.z = -0.20;
    g.add(header);
    const wiperShelf = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.07, W * 0.72), mats.paint);
    wiperShelf.position.set(xFront - 0.52, wsBaseY - 0.05, 0);
    wiperShelf.rotation.z = 0.24;
    g.add(wiperShelf);
    const wipers = [];
    for (const wz of [-W * 0.18, W * 0.16]) {
      const wPiv = new THREE.Group();
      wPiv.position.set(xFront - 0.50, wsBaseY - 0.02, wz);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.86, 0.03), mats.dark);
      blade.position.y = 0.43;
      wPiv.add(blade);
      g.add(wPiv);
      wipers.push(wPiv);
    }
    // A-pillar trims (body colour) framing the screen.
    for (const s of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, wsH * 0.98, 0.10), mats.paint);
      pillar.position.set(xFront - 0.80, wsBaseY + wsH * 0.48, s * (W * 0.44));
      pillar.rotation.y = s * 0.30;
      pillar.rotation.z = -0.20;
      g.add(pillar);
    }
    return { group: g, wipers, noseLen };
  }

  // -------------------------------------------------------------------------
  // Rear module — curved tail with dark rear glass band, tail-lamp clusters
  // (red + clear segments), engine-bay louvre slats and rear bumper valance.
  // -------------------------------------------------------------------------
  function buildRearModule(THREE, mats, dims) {
    const { L, W, H } = dims;
    const g = new THREE.Group();
    const xRear = -L / 2;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.34, H * 0.30, W * 0.985), mats.paint);
    tail.position.set(xRear + 0.18, H * 0.33, 0);
    g.add(tail);
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, H * 0.24, W * 0.84), mats.darkGlass);
    rearGlass.position.set(xRear + 0.30, H * 0.585, 0);
    rearGlass.rotation.z = 0.10;
    g.add(rearGlass);
    // Tail lamp clusters (segmented red/clear, near the bumper line).
    for (const s of [-1, 1]) {
      const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.30), mats.dark);
      cluster.position.set(xRear + 0.06, 0.92, s * (W * 0.335));
      g.add(cluster);
      for (const [dy, m] of [[0.16, mats.lampB], [-0.02, mats.lampB], [-0.18, mats.chrome]]) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.24), m);
        seg.position.set(xRear - 0.01, 0.92 + dy, s * (W * 0.335));
        g.add(seg);
      }
    }
    // Engine-bay louvres: vertical slat grid over the rear face.
    const louvre = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), mats.fin);
      slat.position.set(0, 0, -0.36 + i * 0.12);
      slat.rotation.x = 0.5;
      louvre.add(slat);
    }
    louvre.position.set(xRear + 0.02, 1.62, 0);
    g.add(louvre);
    const louvreFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.86), mats.paint);
    louvreFrame.position.set(xRear + 0.10, 1.62, 0);
    g.add(louvreFrame);
    // Rear bumper valance + plate recess.
    const valance = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.40, W * 0.985), mats.dark);
    valance.position.set(xRear + 0.14, 0.52, 0);
    g.add(valance);
    return { group: g, rearLen: 1.0 };
  }

  // -------------------------------------------------------------------------
  // Roof module — aerodynamic dome (flattened half-cylinder), climate pod and
  // two service hatches (forward one opens on the client's engineCover anim).
  // -------------------------------------------------------------------------
  function buildRoofModule(THREE, mats, dims) {
    const { L, W, H } = dims;
    const g = new THREE.Group();
    // Aero dome: half-cylinder in geometry space (axis -> length, arch up,
    // flattened vertically) so the transforms compose correctly.
    const domeGeo = new THREE.CylinderGeometry(W * 0.485, W * 0.485, L * 0.90, 18, 1, false, 0, Math.PI);
    domeGeo.rotateZ(Math.PI / 2);
    domeGeo.scale(1, 0.30, 1);
    const dome = new THREE.Mesh(domeGeo, mats.paint);
    dome.position.set(-0.2, H - 0.06, 0);
    g.add(dome);
    const pod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.30, 0.22, W * 0.66), mats.paint);
    pod.position.set(-0.8, H + 0.06, 0);
    g.add(pod);
    for (const [hx, len] of [[2.6, 1.5], [-2.6, 1.9]]) {
      const hatch = new THREE.Mesh(new THREE.BoxGeometry(len, 0.10, W * 0.52), mats.paint);
      hatch.position.set(hx, H - 0.02, 0);
      g.add(hatch);
    }
    return { group: g, hatchX: 2.6 };
  }

  // -------------------------------------------------------------------------
  // Wheel assembly — radial-ply coach tyre (tread shoulders) on a polished
  // 10-spoke alloy with hub cap and valve stem (295/80 R 22.5 proportions).
  // -------------------------------------------------------------------------
  function buildWheel(THREE, mats, dims) {
    const r = dims.r || 0.522;
    const g = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.30, 26), mats.tyre);
    tyre.rotation.z = Math.PI / 2;
    g.add(tyre);
    for (const s of [-1, 1]) { // tread shoulders
      const sh = new THREE.Mesh(new THREE.TorusGeometry(r * 0.965, 0.032, 8, 26), mats.rubber);
      sh.rotation.y = Math.PI / 2;
      sh.position.x = s * 0.115;
      g.add(sh);
    }
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.60, r * 0.60, 0.235, 20), mats.alloy);
    rim.rotation.z = Math.PI / 2;
    g.add(rim);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, r * 0.52, 0.045), mats.alloy);
      spoke.position.set(0.118, Math.cos(a) * r * 0.31, Math.sin(a) * r * 0.31);
      spoke.rotation.x = -a;
      g.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.30, 14), mats.chrome);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), mats.alloy);
    valve.position.set(0.16, r * 0.52, 0);
    g.add(valve);
    // Spin hub: the client rotates this group about the axle (x here).
    return { group: g, hub };
  }

  // -------------------------------------------------------------------------
  // Plug door assembly — glazed upper section over a smooth lower panel,
  // hinge at the leading edge, chrome grab bar, rubber seal frame. Rotating
  // `pivot.rotation.y` opens it (client doors system compatible).
  // -------------------------------------------------------------------------
  function buildPlugDoor(THREE, mats, dims) {
    const w = dims.w || 1.15, h = dims.h || 2.1;
    const pivot = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.44, 0.06), mats.paint);
    lower.position.set(-w / 2, h * 0.22, 0);
    pivot.add(lower);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.50, 0.055), mats.glass);
    upper.position.set(-w / 2, h * 0.69, 0);
    pivot.add(upper);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.062), mats.paint);
    midRail.position.set(-w / 2, h * 0.455, 0);
    pivot.add(midRail);
    const grab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.045, 0.08), mats.chrome);
    grab.position.set(-w / 2, h * 0.60, -0.05);
    pivot.add(grab);
    const seal = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), mats.rubber);
    seal.position.set(-w / 2, h / 2, 0.045);
    pivot.add(seal);
    return { pivot, kind: 'plug' };
  }

  // -------------------------------------------------------------------------
  // Cockpit deck — Tourismo individual cockpit: curved dash shelf, two-spoke
  // wheel with star hub, free-standing digital cluster, angled MBUX centre
  // display, round vents, switch rows, sun visor band. `wheel` is the steer
  // group (rotate .rotation.x with steering input).
  // -------------------------------------------------------------------------
  function buildCockpit(THREE, mats, dims) {
    const W = dims.W;
    const g = new THREE.Group();
    // Curved dash shelf: tube across the width, shallow depth, lower half
    // tucked into the knee panel.
    const deckGeo = new THREE.CylinderGeometry(0.55, 0.55, W * 0.94, 16);
    deckGeo.rotateX(Math.PI / 2); // axis -> z (across the width)
    deckGeo.scale(0.55, 1, 1);    // shallow depth
    const deck = new THREE.Mesh(deckGeo, mats.dashTop);
    deck.position.set(0.02, 0.30, 0);
    g.add(deck);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, W * 0.94), mats.dashLower);
    knee.position.set(-0.26, -0.20, 0);
    g.add(knee);
    // Free-standing digital instrument cluster behind the wheel.
    const clusterCv = canvasTex(512, 192, (x) => {
      x.fillStyle = '#050b14'; x.fillRect(0, 0, 512, 192);
      x.strokeStyle = '#1464ff'; x.lineWidth = 6;
      x.beginPath(); x.arc(130, 96, 70, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(382, 96, 70, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#9fc6ff'; x.font = 'bold 40px ui-monospace, monospace'; x.textAlign = 'center';
      x.fillText('0', 130, 110); x.fillText('100', 382, 110);
      x.font = '16px ui-monospace, monospace';
      x.fillText('km/h', 382, 140); x.fillText('r/min ×1000', 130, 140);
    });
    const clusterMat = clusterCv
      ? new THREE.MeshBasicMaterial({ map: clusterCv })
      : mats.screen;
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.30, 0.62), clusterMat);
    cluster.position.set(0.42, 0.34, 0.14);
    cluster.rotation.z = -0.10;
    g.add(cluster);
    // Angled central MBUX touch display (right of the wheel).
    const mbuxCv = canvasTex(512, 320, (x) => {
      x.fillStyle = '#03070d'; x.fillRect(0, 0, 512, 320);
      const tiles = ['Lights', 'Media', 'Vehicle', 'Climate', 'Nav', 'Phone'];
      for (let i = 0; i < 6; i++) {
        const tx = 40 + (i % 2) * 240, ty = 30 + Math.floor(i / 2) * 96;
        x.fillStyle = i === 2 ? '#1464ff' : '#0d2036';
        x.fillRect(tx, ty, 210, 78);
        x.fillStyle = '#cfe4ff'; x.font = '600 26px system-ui';
        x.fillText(tiles[i], tx + 18, ty + 48);
      }
    });
    const mbuxMat = mbuxCv ? new THREE.MeshBasicMaterial({ map: mbuxCv }) : mats.screen;
    const mbux = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.52), mbuxMat);
    mbux.position.set(-0.16, 0.30, 0.42);
    mbux.rotation.y = -0.28;
    g.add(mbux);
    // Round face vents + switch rows.
    for (const s of [-1, 1]) {
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14), mats.dark);
      vent.rotation.z = Math.PI / 2;
      vent.position.set(0.30, 0.16, s * (W * 0.34));
      g.add(vent);
    }
    for (let i = 0; i < 5; i++) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), mats.dark);
      sw.position.set(0.24, 0.02, -0.30 + i * 0.07);
      g.add(sw);
    }
    // Two-spoke steering wheel + star hub (steer group pivots on x).
    const wheel = new THREE.Group();
    wheel.position.set(0.62, 0.30, 0.14);
    wheel.rotation.z = Math.PI / 2 * 0.92; // wheel plane facing the driver
    const rimT = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.028, 10, 26), mats.dark);
    wheel.add(rimT);
    for (const a of [0.9, -0.9]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.035), mats.dark);
      spoke.rotation.z = a;
      spoke.position.set(Math.sin(a) * 0.11, -Math.cos(a) * 0.10, 0);
      wheel.add(spoke);
    }
    const hubC = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14), mats.dark);
    hubC.rotation.x = Math.PI / 2;
    wheel.add(hubC);
    const star = buildStarBadge(THREE, mats.chrome, 0.052);
    star.position.z = 0.03;
    wheel.add(star);
    g.add(wheel);
    // Sun visor band across the top of the windscreen opening.
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, W * 0.7), mats.dashLower);
    visor.position.set(0.52, 0.66, 0);
    g.add(visor);
    return { group: g, wheel };
  }

  // -------------------------------------------------------------------------
  // Passenger seat (hero assembly) — shaped squab/backrest with bolsters,
  // headrest, piping trim, folding armrests, footrest, steel pedestal rails.
  // -------------------------------------------------------------------------
  function buildSeat(THREE, mats) {
    const g = new THREE.Group();
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.20), mats.seatBolster);
    pedestal.position.y = 0.12;
    g.add(pedestal);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.05), mats.seatBolster);
      rail.position.set(0, 0.03, s * 0.14);
      g.add(rail);
    }
    const squab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.42), mats.seatFabric);
    squab.position.set(0.02, 0.30, 0);
    g.add(squab);
    for (const s of [-1, 1]) {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.06), mats.seatBolster);
      bolster.position.set(0.02, 0.33, s * 0.20);
      g.add(bolster);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.66, 0.40), mats.seatFabric);
    back.position.set(-0.17, 0.64, 0);
    back.rotation.z = 0.10;
    g.add(back);
    for (const s of [-1, 1]) {
      const bol = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.06), mats.seatBolster);
      bol.position.set(-0.13, 0.62, s * 0.185);
      bol.rotation.z = 0.10;
      g.add(bol);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.20, 0.32), mats.seatBolster);
    head.position.set(-0.235, 1.02, 0);
    g.add(head);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.33), mats.piping);
    trim.position.set(-0.215, 0.90, 0);
    g.add(trim);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.05, 0.05), mats.seatBolster);
      arm.position.set(0.0, 0.48, s * 0.24);
      g.add(arm);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), mats.seatBolster);
      leg.position.set(-0.10, 0.40, s * 0.24);
      g.add(leg);
    }
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.34), mats.seatBolster);
    foot.position.set(0.16, 0.10, 0);
    g.add(foot);
    return g;
  }

  // -------------------------------------------------------------------------
  // OM 470 engine module — in-line six: block + ribbed valve cover, turbo,
  // intake piping, alternator, oil filler, bell housing. (Showroom + mech
  // display; the real torque lives in the sim.)
  // -------------------------------------------------------------------------
  function buildEngineOM470(THREE, mats) {
    const g = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.52, 0.52), mats.engineBlock);
    block.position.y = 0.34;
    g.add(block);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.46), mats.engineAlu);
    head.position.y = 0.70;
    g.add(head);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.10, 0.30), mats.engineAlu);
    cover.position.y = 0.83;
    g.add(cover);
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.34), mats.engineAlu);
      rib.position.set(-0.44 + i * 0.176, 0.84, 0);
      g.add(rib);
    }
    // Turbo + intake piping.
    const turbo = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.22, 14), mats.engineBlock);
    turbo.rotation.x = Math.PI / 2;
    turbo.position.set(-0.48, 0.86, 0.30);
    g.add(turbo);
    const snail = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 8, 16), mats.engineBlock);
    snail.position.set(-0.48, 0.86, 0.42);
    g.add(snail);
    for (let i = 0; i < 4; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), mats.engineAlu);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-0.30 + i * 0.24, 0.62, 0.34);
      g.add(pipe);
    }
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.30, 16), mats.engineBlock);
    bell.rotation.z = Math.PI / 2;
    bell.position.set(0.72, 0.30, 0);
    g.add(bell);
    const alternator = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 12), mats.engineAlu);
    alternator.rotation.x = Math.PI / 2;
    alternator.position.set(0.30, 0.22, 0.33);
    g.add(alternator);
    const oilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), mats.copper);
    oilCap.position.set(0.24, 0.90, 0);
    g.add(oilCap);
    return g;
  }

  // Cooling pack — two radiator cores + intercooler with fin texture.
  function buildRadiatorPack(THREE, mats) {
    const g = new THREE.Group();
    for (const [w, y] of [[0.86, 0.42], [0.86, -0.06]]) {
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.44, w), mats.radiator);
      core.position.set(0, y, 0);
      g.add(core);
      for (let i = 0; i < 9; i++) {
        const finC = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, w * 0.96), mats.fin);
        finC.position.set(0, y - 0.19 + i * 0.048, 0);
        g.add(finC);
      }
    }
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.98, 0.92), mats.engineBlock);
    shroud.position.set(-0.09, 0.18, 0);
    g.add(shroud);
    return g;
  }

  // Single headlamp module (showroom close-up): casing, two projectors, LED
  // signature strip, indicator lens.
  function buildHeadlampModule(THREE, mats) {
    const g = new THREE.Group();
    const caseM = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.30, 0.72), mats.dark);
    caseM.position.y = 0.20;
    g.add(caseM);
    for (const pz of [-0.18, 0.16]) {
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 16), mats.lampH);
      proj.rotation.z = Math.PI / 2;
      proj.position.set(0.10, 0.21, pz);
      g.add(proj);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 8, 16), mats.chrome);
      bezel.rotation.y = Math.PI / 2;
      bezel.position.set(0.18, 0.21, pz);
      g.add(bezel);
    }
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.58), mats.lampDRL);
    drl.position.set(0.14, 0.36, 0);
    g.add(drl);
    const ind = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 12), mats.lampB);
    ind.rotation.z = Math.PI / 2;
    ind.position.set(0.12, 0.08, -0.26);
    g.add(ind);
    return g;
  }

  // -------------------------------------------------------------------------
  // Showroom kit — one display per manufactured part, each with its real
  // reference photo (served from /blueprints/parts/mercedes_tourismo/).
  // -------------------------------------------------------------------------
  function showroomKit(THREE) {
    const kit = [
      { id: 'front_fascia', label: 'Front fascia', caption: 'Raked one-piece windscreen, chrome-bar grille with star, swept LED headlamps', image: SHOWROOM_IMAGES.frontFascia,
        build: (m, d) => buildFrontNose(THREE, m, d).group },
      { id: 'door_assembly', label: 'Plug door', caption: 'Glazed plug door with grab bar and rubber seal — opens on the E key', image: SHOWROOM_IMAGES.sideOpen,
        build: (m) => buildPlugDoor(THREE, m, {}).pivot },
      { id: 'cockpit_deck', label: 'Driver deck', caption: 'Two-spoke wheel with star hub, digital cluster, angled centre display', image: SHOWROOM_IMAGES.cockpit,
        build: (m, d) => buildCockpit(THREE, m, d).group },
      { id: 'passenger_seat', label: 'Passenger seat', caption: 'Bolstered reclining seat, folding armrests, footrest — 55 per coach', image: SHOWROOM_IMAGES.saloon,
        build: (m) => buildSeat(THREE, m) },
      { id: 'wheel_tyre', label: 'Wheel & tyre', caption: '295/80 R 22.5 radial on polished 10-spoke alloy (1.0435 m rolling)', image: SHOWROOM_IMAGES.wheel,
        build: (m) => buildWheel(THREE, m, { r: 0.522 }).group },
      { id: 'engine_om470', label: 'OM 470 engine', caption: '10.7 L in-line six — 2,200 Nm @1,100 rpm, 335 kW @1,600 rpm (dyno-verified)', image: SHOWROOM_IMAGES.engine,
        build: (m) => buildEngineOM470(THREE, m) },
      { id: 'headlamp_module', label: 'Headlamp module', caption: 'Twin projectors + LED signature, aimed in the dark room (1.0% drop)', image: SHOWROOM_IMAGES.rearLamp,
        build: (m) => buildHeadlampModule(THREE, m) },
      { id: 'cooling_system', label: 'Cooling system', caption: 'Radiator cores + shroud — the dyno rejects the engine if cooling fails', image: SHOWROOM_IMAGES.engineBay,
        build: (m) => buildRadiatorPack(THREE, m) }
    ];
    return Object.freeze(kit);
  }

  const api = {
    SHOWROOM_IMAGES,
    makeMaterials,
    buildStarBadge,
    buildFrontNose,
    buildRearModule,
    buildRoofModule,
    buildWheel,
    buildPlugDoor,
    buildCockpit,
    buildSeat,
    buildEngineOM470,
    buildRadiatorPack,
    buildHeadlampModule,
    showroomKit
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraVehicleParts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
