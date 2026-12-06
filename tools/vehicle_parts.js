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
    // Parts-polish pass (slice 13): procedural canvas textures — no external
    // assets (offline constraint). Browser-only: node suites have no
    // document, and every failure degrades to the plain material.
    function makeTex(draw, repeatX, repeatY) {
      try {
        if (typeof document === 'undefined') return null;
        const c = document.createElement('canvas');
        c.width = 96; c.height = 96;
        const ctx = c.getContext('2d');
        if (!ctx) return null;
        draw(ctx, 96);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        if (tex.repeat) tex.repeat.set(repeatX || 1, repeatY || 1);
        return tex;
      } catch (e) { return null; }
    }
    const brushedTex = makeTex((ctx, s) => {
      ctx.fillStyle = '#8d8d8d'; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 60; i++) {
        const y = Math.random() * s;
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.14)';
        ctx.fillRect(0, y, s, 1 + Math.random() * 1.6);
      }
    }, 3, 1);
    const weaveTex = makeTex((ctx, s) => {
      ctx.fillStyle = '#3a6a78'; ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 6) for (let y = 0; y < s; y += 6) {
        ctx.fillStyle = ((x + y) / 6) % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(x, y, 6, 6);
      }
    }, 14, 14);
    const treadTex = makeTex((ctx, s) => {
      ctx.fillStyle = '#16181c'; ctx.fillRect(0, 0, s, s);
      for (let y = 8; y < s; y += 20) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, y, s, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, y + 5, s, 2);
      }
    }, 1, 8);
    const slatTex = makeTex((ctx, s) => {
      ctx.fillStyle = '#0b0e12'; ctx.fillRect(0, 0, s, s);
      for (let x = 2; x < s; x += 8) {
        ctx.fillStyle = 'rgba(190,205,215,0.30)'; ctx.fillRect(x, 0, 2, s);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 2, 0, 3, s);
      }
    }, 6, 1);
    const m = {
      paint: o.clearcoat ? new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.34, roughness: 0.30, clearcoat: 0.55, clearcoatRoughness: 0.22 }) :
        new THREE.MeshStandardMaterial({ color: paint, metalness: 0.34, roughness: 0.34 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x14181f, metalness: 0.3, roughness: 0.62 }),
      darkGlass: new THREE.MeshStandardMaterial({ color: 0x0e1a26, metalness: 0.6, roughness: 0.16, transparent: true, opacity: 0.82 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x14283c, metalness: 0.6, roughness: 0.12, transparent: true, opacity: 0.46 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.92, roughness: 0.14 }),
      alloy: new THREE.MeshStandardMaterial({ color: 0xc7d2df, metalness: 0.86, roughness: 0.2 }),
      tyre: new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.94 }),
      lampH: o.headMat || new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x000000, roughness: 0.2 }),
      lampDRL: new THREE.MeshStandardMaterial({ color: 0xf4f9ff, emissive: 0xbfd9ff, emissiveIntensity: 1.1, roughness: 0.25 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.3 }),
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
    // Rendering realism pass (slice 10): tune the surfaces for image-based
    // lighting from the scene PMREM environment — chrome/paint read as real
    // reflective surfaces, rubber/tyres stay matte. Keys unchanged.
    // Parts polish (slice 13): attach the procedural texture maps where they
    // read (brushed engine metal, woven seat fabric, tyre grooves, grille
    // slats). Skipped silently when canvas is unavailable.
    m.paint.roughness = 0.30;
    m.chrome.roughness = 0.10;
    if (brushedTex) { m.engineAlu.roughnessMap = brushedTex; m.alloy.roughnessMap = brushedTex; }
    if (weaveTex) m.seatFabric.map = weaveTex;
    if (treadTex) m.tyre.map = treadTex;
    if (slatTex) m.grilleDark.map = slatTex;
    const envSpec = { paint: 0.55, chrome: 0.9, alloy: 0.7, glass: 1.0, darkGlass: 1.0,
      engineBlock: 0.4, engineAlu: 0.45, copper: 0.5, grilleDark: 0.45,
      screen: 0.15, tyre: 0.05, rubber: 0.05 };
    for (const k of Object.keys(m)) {
      if (m[k] && m[k].isMaterial) {
        m[k].envMapIntensity = envSpec[k] != null ? envSpec[k] : 0.3;
        m[k].userData.envTuned = true; // world-wide env cap skips these
      }
    }
    return m;
  }

  // -------------------------------------------------------------------------
  // Front fascia — Tourismo-inspired: split glazing study with dark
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
    // A shallow transverse crown softens the formerly flat front beam.
    // Its curve is an artistic approximation, not a measured panel profile.
    const bumperWidth = W * 0.985;
    const bumperGeo = new THREE.BoxGeometry(0.30, 0.46, bumperWidth, 1, 1, 12);
    const bumperPos = bumperGeo.attributes.position;
    for (let i = 0; i < bumperPos.count; i++) {
      if (bumperPos.getX(i) > 0) {
        const u = bumperPos.getZ(i) / (bumperWidth * 0.5);
        bumperPos.setX(i, bumperPos.getX(i) - 0.025 * u * u);
      }
    }
    bumperGeo.computeVertexNormals();
    const bumper = new THREE.Mesh(bumperGeo, mats.paint);
    bumper.userData = {type:'tourismoBumperStudy', visualOnly:true};
    bumper.position.set(xFront - 0.14, 0.62, 0);
    g.add(bumper);
    // Narrow lower shadow line; the bumper itself stays body-coloured.
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, W * 0.66), mats.grilleDark);
    intake.position.set(xFront + 0.015, 0.405, 0);
    g.add(intake);
    // Number-plate recess (white plate, plate texture applied by the client).
    const plateBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.54), mats.dark);
    plateBack.position.set(xFront + 0.02, 0.70, 0);
    g.add(plateBack);

    // Mid fascia: grille field with chrome bar + centred star badge.
    const midY = 1.10;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, W * 0.94), mats.paint);
    mid.position.set(xFront - 0.30, midY, 0);
    g.add(mid);
    // An original, shallow faceted grille insert: the reference has a dark
    // tapered centre and bright horizontal blades, rather than a solid bar.
    // The profile is an artist's approximation, not measured OEM tooling.
    function grilleShape(points, material, x, name) {
      const shape = new THREE.Shape();
      shape.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
      shape.closePath();
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
      mesh.rotation.y = Math.PI / 2;
      mesh.position.set(x, midY, 0);
      mesh.userData.type = name;
      g.add(mesh);
    }
    grilleShape([[-W*0.34,0.10],[W*0.34,0.10],[W*0.31,-0.07],
      [W*0.18,-0.14],[0,-0.17],[-W*0.18,-0.14],[-W*0.31,-0.07]],
      mats.grilleDark, xFront - 0.175, 'tourismoGrille');
    grilleShape([[-W*0.31,0.065],[W*0.31,0.065],[W*0.30,0.040],[-W*0.30,0.040]],
      mats.chrome, xFront - 0.165, 'tourismoGrilleBlade');
    grilleShape([[-W*0.29,-0.038],[W*0.29,-0.038],[W*0.27,-0.060],[-W*0.27,-0.060]],
      mats.chrome, xFront - 0.165, 'tourismoGrilleBlade');
    const star = buildStarBadge(THREE, mats.chrome, 0.14);
    star.rotation.y = Math.PI / 2;
    star.position.set(xFront - 0.13, midY, 0);
    g.add(star);

    // Independently drawn, swept lamp outlines, one projector per side and
    // a bent bright signature. These are visual estimates from the photo,
    // not a copy of any source image or a measured lamp assembly.
    for (const sign of [-1, 1]) {
      const z0 = W * 0.35, z1 = W * 0.475;
      const pts = [[z0,0.05],[z1,0.11],[z1,-0.17],[z0,-0.24]]
        .map(([z,y]) => [z*sign,y]);
      grilleShape(pts, mats.grilleDark, xFront + 0.025, 'tourismoLampCase');
      const z = sign * W * 0.415;
      const projector = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 18), mats.lampH);
      projector.rotation.z = Math.PI / 2;
      projector.position.set(xFront + 0.055, 0.99, z);
      g.add(projector);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.009, 6, 18), mats.chrome);
      bezel.rotation.y = Math.PI / 2;
      bezel.position.set(xFront + 0.076, 0.99, z);
      g.add(bezel);
      grilleShape([[z0,0.050],[z1,0.110],[z1,0.075],[z0,0.015]]
        .map(([z,y]) => [z*sign,y]), mats.lampDRL, xFront + 0.035, 'tourismoLampSignature');
      grilleShape([[z1-0.027,0.080],[z1,0.085],[z1,-0.110],[z1-0.027,-0.110]]
        .map(([z,y]) => [z*sign,y]), mats.lampDRL, xFront + 0.035, 'tourismoLampSignature');
      grilleShape([[W*0.37,-0.43],[W*0.465,-0.43],[W*0.45,-0.49],[W*0.37,-0.49]]
        .map(([z,y]) => [z*sign,y]), mats.grilleDark, xFront + 0.025, 'tourismoFogRecess');
    }

    // User-requested vertical split is a visual design study, not a
    // verified Tourismo glazing configuration. Both panes share one material
    // so the drive cockpit can change their transparency together.
    const wsBaseY = 1.40;
    const screen = buildTourismoSplitScreen(THREE, mats, {W, H, xFront});
    g.add(screen.group);
    const windscreen = screen.left;
    const wipers = [];
    for (const wz of [-W * 0.19, W * 0.19]) {
      const wPiv = new THREE.Group();
      wPiv.position.set(xFront - 0.30, wsBaseY + 0.06, wz);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.86, 0.03), mats.dark);
      blade.position.set(-0.08, 0.43, 0);
      blade.rotation.z = 0.17;
      wPiv.add(blade);
      g.add(wPiv);
      wipers.push(wPiv);
    }
    return { group: g, wipers, windscreen, windscreens: screen.panes, noseLen };
  }

  // -------------------------------------------------------------------------
  // Rear module — curved tail with dark rear glass band, tail-lamp clusters
  // (red + clear segments), engine-bay louvre slats and rear bumper valance.
  // -------------------------------------------------------------------------
  function buildRearModule(THREE, mats, dims, brand) {
    const { L, W, H } = dims;
    const g = new THREE.Group();
    const xRear = -L / 2;
    const b = brand || 'mercedes';
    // Shared: rear bumper valance + centre plate recess.
    const valance = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.40, W * 0.985), mats.dark);
    valance.position.set(xRear + 0.14, 0.52, 0);
    g.add(valance);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.52), mats.dark);
    plate.position.set(xRear + 0.005, 0.62, 0);
    g.add(plate);
    if (b === 'scania') {
      // Touring: full-width darkened glass band, slim horizontal LED tail
      // blades across the corners, wordmark bar, dark lower mask.
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.18, H * 0.30, W * 0.88), mats.darkGlass);
      glass.position.set(xRear + 0.28, H * 0.60, 0);
      g.add(glass);
      const word = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, W * 0.30), mats.chrome);
      word.position.set(xRear + 0.06, H * 0.40, 0);
      g.add(word);
      for (const s of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, W * 0.26), mats.lampB);
        blade.position.set(xRear + 0.04, 1.02, s * (W * 0.295));
        g.add(blade);
        const red = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.30, W * 0.16), mats.lampB);
        red.position.set(xRear + 0.08, 0.80, s * (W * 0.34));
        g.add(red);
        const ind = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, W * 0.10), mats.amber);
        ind.position.set(xRear + 0.08, 1.16, s * (W * 0.40));
        g.add(ind);
      }
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.40, W * 0.90), mats.grilleDark);
      lower.position.set(xRear + 0.22, 0.88, 0);
      g.add(lower);
    } else if (b === 'man') {
      // Lion's Coach: big curved glass with curtain rails, MAN bar high
      // centre, chrome trim band, large corner clusters, horizontal engine
      // slats flanking the plate (rear-view references).
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.16, H * 0.27, W * 0.84), mats.darkGlass);
      glass.position.set(xRear + 0.30, H * 0.63, 0);
      glass.rotation.z = 0.09;
      g.add(glass);
      for (const ry of [H * 0.575, H * 0.665]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, W * 0.66), mats.dark);
        rail.position.set(xRear + 0.20, ry, 0);
        g.add(rail);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, W * 0.20), mats.chrome);
      bar.position.set(xRear + 0.06, H * 0.44, 0);
      g.add(bar);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, W * 0.78), mats.chrome);
      trim.position.set(xRear + 0.10, 1.30, 0);
      g.add(trim);
      for (const s of [-1, 1]) {
        const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.34), mats.dark);
        cluster.position.set(xRear + 0.10, 0.98, s * (W * 0.365));
        g.add(cluster);
        for (const [dy, m] of [[0.20, mats.amber], [0.04, mats.lampB], [-0.14, mats.lampB], [-0.26, mats.chrome]]) {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.28), m);
          seg.position.set(xRear + 0.02, 0.98 + dy, s * (W * 0.365));
          g.add(seg);
        }
      }
      for (let i = 0; i < 5; i++) {
        for (const s of [-1, 1]) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 0.28), mats.fin);
          slat.rotation.z = Math.PI / 2;
          slat.position.set(xRear + 0.02, 0.78 + i * 0.075, s * (W * 0.14));
          g.add(slat);
        }
      }
    } else {
      // Mercedes: curved tail + dark glass band + segmented clusters + louvres.
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.34, H * 0.30, W * 0.985), mats.paint);
      tail.position.set(xRear + 0.18, H * 0.33, 0);
      g.add(tail);
      const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, H * 0.24, W * 0.84), mats.darkGlass);
      rearGlass.position.set(xRear + 0.30, H * 0.585, 0);
      rearGlass.rotation.z = 0.10;
      g.add(rearGlass);
      for (const s of [-1, 1]) {
        const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.30), mats.dark);
        cluster.position.set(xRear + 0.06, 0.92, s * (W * 0.335));
        g.add(cluster);
        for (const [dy, m] of [[0.20, mats.amber], [0.16, mats.lampB], [-0.02, mats.lampB], [-0.18, mats.chrome]]) {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.24), m);
          seg.position.set(xRear - 0.01, 0.92 + dy, s * (W * 0.335));
          g.add(seg);
        }
      }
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
    }
    return { group: g, rearLen: 1.0, brand: b };
  }

  // -------------------------------------------------------------------------
  // Exterior decorative lighting (brand effects): amber side-marker lamps
  // along the skirt edges (lit, per the reference photos), and roof-edge
  // trace lights. Returns { group, count }.
  // -------------------------------------------------------------------------
  function buildSideMarkers(THREE, mats, dims) {
    const { L, W } = dims;
    const g = new THREE.Group();
    let count = 0;
    for (const s of [-1, 1]) {
      for (let mx = L / 2 - 1.6; mx > -L / 2 + 1.2; mx -= 1.62) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.026), mats.amber);
        lamp.position.set(mx, 0.56, s * (W * 0.503));
        g.add(lamp);
        count++;
      }
    }
    return { group: g, count };
  }

  // Roof-mounted air-horn trumpets (Scania twin-pneumatic, visible on the
  // roof front edge). Returns { group } — client positions it on the roof.
  function buildRoofHorns(THREE, mats) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const trumpet = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.30, 12, 1, true), mats.chrome);
      cone.rotation.z = Math.PI / 2;
      cone.position.x = 0.15;
      trumpet.add(cone);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.30, 10), mats.chrome);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.x = -0.10;
      trumpet.add(pipe);
      trumpet.rotation.z = s * 0.12;
      trumpet.position.z = s * 0.34;
      g.add(trumpet);
    }
    return { group: g };
  }

  // -------------------------------------------------------------------------
  // Roof module — aerodynamic dome (flattened half-cylinder), climate pod and
  // two service hatches (forward one opens on the client's engineCover anim).
  // -------------------------------------------------------------------------
  function buildRoofModule(THREE, mats, dims, brand) {
    const { L, W, H } = dims;
    const g = new THREE.Group();
    // Aero dome: half-cylinder in geometry space (axis -> length, arch up,
    // flattened vertically) so the transforms compose correctly. Scania
    // carries the glossy black roof dome per the brand references.
    const domeGeo = new THREE.CylinderGeometry(W * 0.485, W * 0.485, L * 0.90, 18, 1, false, 0, Math.PI);
    domeGeo.rotateZ(Math.PI / 2);
    domeGeo.scale(1, 0.30, 1);
    const dome = new THREE.Mesh(domeGeo, (brand === 'scania') ? mats.grilleDark : mats.paint);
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
    // Rim dish step (inset face) + 10 wheel nuts on the outer face — real
    // stud-p-count detail visible up close in the workshop/pit.
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.55, 0.07, 20), mats.alloy);
    dish.rotation.z = Math.PI / 2;
    dish.position.x = 0.145;
    g.add(dish);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.035, 6), mats.engineAlu);
      nut.rotation.z = Math.PI / 2;
      nut.rotation.y = -a;
      nut.position.set(0.185, Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
      g.add(nut);
    }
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
    // Steering column + stalks + GO 250-8 automatic selector lever (MB).
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 10), mats.dark);
    col.rotation.z = Math.PI / 2;
    col.position.set(-0.34, 0.08, -0.38);
    g.add(col);
    const stalkL = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.19, 8), mats.dark);
    stalkL.rotation.x = Math.PI / 2.6;
    stalkL.position.set(-0.34, 0.18, -0.24);
    g.add(stalkL);
    const stalkR = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), mats.dark);
    stalkR.rotation.x = Math.PI / 2.6;
    stalkR.position.set(-0.34, 0.16, -0.52);
    g.add(stalkR);
    const go250 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.06), mats.dashLower);
    go250.position.set(-0.31, -0.04, -0.56);
    go250.rotation.z = 0.32;
    g.add(go250);
    for (const by of [-0.02, 0.05]) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8), mats.copper);
      btn.rotation.z = Math.PI / 2;
      btn.position.set(-0.31, by, -0.60);
      g.add(btn);
    }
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
  // BRAND PACKS (slice 2) — Scania Touring + MAN Lion's Coach distinct parts,
  // grounded in assets/reference_blueprints/parts/{scania_touring,man_lions_coach}/.
  // Conventions identical to the Tourismo builders: +x forward (front +L/2),
  // z lateral, y up; builders position themselves in body space.
  // -------------------------------------------------------------------------

  function buildScaniaNose(THREE, mats, dims) {
    const { L, W, H } = dims;
    const g = new THREE.Group();
    const xFront = L / 2;
    // Signature full-width smooth black mask (no grille) up to the header.
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.92, W * 0.96), mats.grilleDark);
    mask.position.set(xFront - 0.34, 1.28, 0);
    g.add(mask);
    // Darkened one-piece raked windscreen (Scania brand glazing) — divided
    // two-piece screen per the brand references: slim black beam across the
    // upper third + tinted upper pane above it.
    const wsGeo = new THREE.BoxGeometry(0.10, 1.34, W * 0.92);
    const ws = new THREE.Mesh(wsGeo, mats.darkGlass);
    ws.position.set(xFront - 0.52, 2.18, 0);
    ws.rotation.z = 0.135;
    g.add(ws);
    const wsDiv = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, W * 0.90), mats.grilleDark);
    wsDiv.position.set(xFront - 0.50, 2.44, 0);
    wsDiv.rotation.z = 0.135;
    g.add(wsDiv);
    const wsTop = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, W * 0.88), mats.darkGlass);
    wsTop.position.set(xFront - 0.44, 2.62, 0);
    wsTop.rotation.z = 0.135;
    g.add(wsTop);
    // SCANIA wordmark bar (generic chrome strip — no OEM lettering).
    const word = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, W * 0.34), mats.chrome);
    word.position.set(xFront - 0.20, 1.30, 0);
    g.add(word);
    // Slim horizontal LED DRL blades (outer thirds, sweeping low).
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, W * 0.30), mats.lampDRL);
      blade.position.set(xFront - 0.24, 1.02, s * (W * 0.27));
      blade.rotation.z = s * -0.06;
      g.add(blade);
      // Xenon bi-projector lamps beneath the blades (darkened bezels).
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, W * 0.22), mats.dark);
      bezel.position.set(xFront - 0.30, 0.86, s * (W * 0.30));
      g.add(bezel);
      for (const pz of [-0.10, 0.08]) {
        const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.09, 14), mats.lampH);
        proj.rotation.z = Math.PI / 2;
        proj.position.set(xFront - 0.22, 0.86, s * (W * 0.30) + pz);
        g.add(proj);
      }
    }
    // Large dark lower intake with mesh slats + body-colour bumper flanks.
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.30, W * 0.62), mats.grilleDark);
    intake.position.set(xFront - 0.06, 0.44, 0);
    g.add(intake);
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, W * 0.56), mats.alloy);
      slat.position.set(xFront + 0.02, 0.36 + i * 0.06, 0);
      g.add(slat);
    }
    const bFlank = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.40, W * 0.16), mats.paint);
    for (const s of [-1, 1]) {
      const f = bFlank.clone();
      f.position.set(xFront - 0.16, 0.58, s * (W * 0.40));
      g.add(f);
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 10), mats.lampDRL);
      fog.rotation.z = Math.PI / 2;
      fog.position.set(xFront - 0.02, 0.50, s * (W * 0.40));
      g.add(fog);
    }
    // Wiper shelf + two wipers (animated by the client).
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, W * 0.80), mats.dark);
    shelf.position.set(xFront - 0.42, 1.52, 0);
    g.add(shelf);
    const wipers = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.018, 0.024), mats.dark);
      arm.position.set(xFront - 0.46, 1.56, s * W * 0.18);
      const pivot = new THREE.Group();
      pivot.position.copy(arm.position);
      arm.position.set(0.31, 0, 0);
      pivot.add(arm);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.012, 0.05), mats.rubber);
      blade2.position.set(0.32, 0.02, 0);
      pivot.add(blade2);
      g.add(pivot);
      wipers.push(pivot);
    }
    return { group: g, wipers };
  }

  function buildManNose(THREE, mats, dims) {
    const { L, W, H } = dims;
    const g = new THREE.Group();
    const xFront = L / 2;
    // Black mask rising up the A-pillars (MAN "visor" look).
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.00, W * 0.94), mats.grilleDark);
    mask.position.set(xFront - 0.36, 1.24, 0);
    g.add(mask);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.62, 0.10), mats.grilleDark);
      wing.position.set(xFront - 0.62, 2.02, s * (W * 0.415));
      wing.rotation.z = s * 0.16;
      g.add(wing);
    }
    // Raked two-piece windscreen between the mask wings (MAN divided
    // screen): joint beam across the middle + matching upper pane.
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.40, W * 0.80), mats.glass);
    ws.position.set(xFront - 0.54, 2.20, 0);
    ws.rotation.z = 0.14;
    g.add(ws);
    const wsDiv = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, W * 0.78), mats.grilleDark);
    wsDiv.position.set(xFront - 0.52, 2.40, 0);
    wsDiv.rotation.z = 0.14;
    g.add(wsDiv);
    const wsTop = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, W * 0.76), mats.glass);
    wsTop.position.set(xFront - 0.46, 2.56, 0);
    wsTop.rotation.z = 0.14;
    g.add(wsTop);
    // Tall ribbed radiator grille with vertical slats + chrome crest bar.
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, W * 0.42), mats.grilleDark);
    grille.position.set(xFront - 0.26, 1.22, 0);
    g.add(grille);
    for (let i = 0; i < 6; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.045), mats.dark);
      slat.position.set(xFront - 0.17, 1.22, -W * 0.155 + i * W * 0.062);
      g.add(slat);
    }
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, W * 0.46), mats.chrome);
    crest.position.set(xFront - 0.24, 1.62, 0);
    g.add(crest);
    // Lion badge: generic shield (no OEM artwork).
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.13), mats.chrome);
    shield.position.set(xFront - 0.16, 1.30, 0);
    g.add(shield);
    // Angular swept lamps: two stacked trapezoid casings + LED DRL strip.
    for (const s of [-1, 1]) {
      const case1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.50), mats.dark);
      case1.position.set(xFront - 0.30, 1.02, s * (W * 0.315));
      case1.rotation.x = s * 0.10;
      g.add(case1);
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.09, 14), mats.lampH);
      proj.rotation.z = Math.PI / 2;
      proj.position.set(xFront - 0.21, 1.02, s * (W * 0.315));
      g.add(proj);
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.46), mats.lampDRL);
      drl.position.set(xFront - 0.22, 1.19, s * (W * 0.315));
      drl.rotation.x = s * 0.10;
      g.add(drl);
    }
    // Bumper + wide intake + plate recess.
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, W * 0.97), mats.paint);
    bumper.position.set(xFront - 0.15, 0.60, 0);
    g.add(bumper);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, W * 0.70), mats.grilleDark);
    intake.position.set(xFront - 0.05, 0.44, 0);
    g.add(intake);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.52), mats.dark);
    plate.position.set(xFront + 0.01, 0.68, 0);
    g.add(plate);
    // Side louvres ahead of the door (Lion's Coach signature trim) — flat
    // blades running longitudinally against the flank.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const lv = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.05, 0.024), mats.dark);
        lv.position.set(xFront - 1.85, 1.62 - i * 0.055, s * (W * 0.505));
        g.add(lv);
      }
    }
    const wipers = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(xFront - 0.48, 1.56, s * W * 0.18);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.018, 0.024), mats.dark);
      arm.position.set(0.31, 0, 0);
      pivot.add(arm);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.012, 0.05), mats.rubber);
      blade.position.set(0.32, 0.02, 0);
      pivot.add(blade);
      g.add(pivot);
      wipers.push(pivot);
    }
    return { group: g, wipers };
  }

  // Scania driver deck: 4-spoke dark wheel w/ round badge, dark dash, switch
  // banks right of the wheel, phone handset on the A-pillar, header display.
  function buildScaniaCockpit(THREE, mats, dims) {
    const { W } = dims || {};
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, W * 0.84), mats.dashTop);
    deck.position.set(0, 0, 0);
    g.add(deck);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.42, W * 0.78), mats.dashLower);
    lower.position.set(-0.04, -0.36, 0);
    g.add(lower);
    // 4-spoke dark steering wheel + round hub badge (steer pivot on x).
    const wheel = new THREE.Group();
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(-0.18, 0.12, -0.38);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 10, 28), mats.dashLower);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.21, 0.030), mats.dark);
      spk.rotation.x = a;
      spk.position.y = 0;
      wheel.add(spk);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.045, 14), mats.dark);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 14), mats.chrome);
    badge.rotation.z = Math.PI / 2;
    wheel.add(badge);
    g.add(wheel);
    // Switch banks right of the wheel (Scania dash logic).
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 6; c++) {
        const btn = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.034, 0.044), mats.screen);
        btn.position.set(-0.30, 0.10 - r * 0.06, -0.12 + c * 0.06);
        g.add(btn);
      }
    }
    // Tall centre console with radio face + two knobs.
    const cons = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.36), mats.dashLower);
    cons.position.set(-0.10, -0.20, 0.42);
    g.add(cons);
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.24), mats.screen);
    radio.position.set(-0.27, -0.10, 0.42);
    g.add(radio);
    // Phone handset on the A-pillar side (Scania signature).
    const hset = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.09), mats.dark);
    hset.position.set(-0.20, 0.24, -0.74);
    g.add(hset);
    for (let i = 0; i < 4; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 10), mats.dark);
      coil.rotation.y = Math.PI / 2;
      coil.position.set(-0.24, 0.10 - i * 0.03, -0.70);
      g.add(coil);
    }
    // Header display high centre (19" monitor position).
    const hdr = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.20, 0.44), mats.screen);
    hdr.position.set(-0.24, 0.42, 0.30);
    hdr.rotation.z = 0.10;
    g.add(hdr);
    // Steering column + stalks (Scania): indicator stalk left, wiper right,
    // Opticruise gear selector + retarder lever on the right of the column.
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.34, 10), mats.dark);
    col.rotation.z = Math.PI / 2;
    col.position.set(-0.34, 0.10, -0.38);
    g.add(col);
    const stalkL = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.20, 8), mats.dark);
    stalkL.rotation.x = Math.PI / 2.6;
    stalkL.position.set(-0.34, 0.20, -0.24);
    g.add(stalkL);
    const stalkR = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.17, 8), mats.dark);
    stalkR.rotation.x = Math.PI / 2.6;
    stalkR.position.set(-0.34, 0.18, -0.52);
    g.add(stalkR);
    const opticruise = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.07), mats.dashLower);
    opticruise.position.set(-0.30, -0.02, -0.56);
    opticruise.rotation.z = 0.3;
    g.add(opticruise);
    const retarder = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.10, 0.05), mats.copper);
    retarder.position.set(-0.28, 0.06, -0.60);
    g.add(retarder);
    return { group: g, wheel };
  }

  // MAN driver deck: 4-spoke wheel w/ silver spokes + shield badge, driver
  // display BEHIND the wheel, round shoulder vents, two red knobs, angled
  // console screen on the right.
  function buildManCockpit(THREE, mats, dims) {
    const { W } = dims || {};
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, W * 0.84), mats.dashTop);
    deck.position.set(0, 0, 0);
    g.add(deck);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.42, W * 0.78), mats.dashLower);
    lower.position.set(-0.04, -0.36, 0);
    g.add(lower);
    // 12" driver display directly behind the wheel.
    const disp = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.40), mats.screen);
    disp.position.set(-0.33, 0.24, -0.38);
    g.add(disp);
    // 4-spoke wheel with silver spokes + shield badge.
    const wheel = new THREE.Group();
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(-0.18, 0.10, -0.38);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.028, 10, 28), mats.dark);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
    for (const a of [Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, -Math.PI / 4]) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.030), mats.alloy);
      spk.rotation.x = a;
      wheel.add(spk);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 14), mats.dark);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.055), mats.chrome);
    badge.position.x = 0;
    wheel.add(badge);
    g.add(wheel);
    // Round HVAC vents in the dash shoulders.
    for (const s of [-1, 1]) {
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16), mats.dashLower);
      vent.rotation.z = Math.PI / 2;
      vent.position.set(-0.30, 0.20, s * 0.44);
      g.add(vent);
    }
    // Centre stack: radio + button rows + two red knobs (MAN signature).
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.40, 0.34), mats.dashLower);
    stack.position.set(-0.12, -0.16, 0.40);
    g.add(stack);
    for (const kz of [0.34, 0.46]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 }));
      knob.rotation.z = Math.PI / 2;
      knob.position.set(-0.29, -0.30, kz);
      g.add(knob);
    }
    // Angled console screen on the right (map/media).
    const cons = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.30, 0.30), mats.dashLower);
    cons.position.set(-0.10, -0.34, 0.74);
    g.add(cons);
    const map = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.22), mats.screen);
    map.position.set(-0.27, -0.22, 0.74);
    map.rotation.z = -0.12;
    g.add(map);
    // Steering column + stalks + TipMatic W/T selector lever (MAN).
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 10), mats.dark);
    col.rotation.z = Math.PI / 2;
    col.position.set(-0.33, 0.08, -0.38);
    g.add(col);
    const stalkL = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.19, 8), mats.dark);
    stalkL.rotation.x = Math.PI / 2.6;
    stalkL.position.set(-0.33, 0.18, -0.24);
    g.add(stalkL);
    const tipmatic = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.06), mats.dashLower);
    tipmatic.position.set(-0.30, -0.06, -0.55);
    tipmatic.rotation.z = 0.35;
    g.add(tipmatic);
    const tipKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), mats.copper);
    tipKnob.position.set(-0.26, -0.14, -0.58);
    g.add(tipKnob);
    return { group: g, wheel };
  }

  // Engines: DC13 (13.0 L) and D2676 (12.4 L) — proportions follow the
  // researched displacement; both vertical I6 pushers with SCR after-treatment.
  function buildEngineI6(THREE, mats, opts) {
    const o = opts || {};
    const g = new THREE.Group();
    const bh = o.blockH || 0.62, bl = o.blockL || 1.12, bw = o.blockW || 0.56;
    const block = new THREE.Mesh(new THREE.BoxGeometry(bl, bh, bw), mats.engineBlock);
    block.position.set(0, bh * 0.5 + 0.12, 0);
    g.add(block);
    const pan = new THREE.Mesh(new THREE.BoxGeometry(bl * 0.9, 0.14, bw * 0.85), mats.engineAlu);
    pan.position.set(0, 0.12 - 0.07, 0);
    g.add(pan);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(bl * 0.82, 0.10, bw * 0.72), mats.engineAlu);
    cover.position.set(0, bh + 0.17, 0);
    g.add(cover);
    const ribs = o.ribs || 7;
    for (let i = 0; i < ribs; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, bw * 0.72), mats.engineAlu);
      rib.position.set(-bl * 0.36 + i * (bl * 0.72) / (ribs - 1), bh + 0.235, 0);
      g.add(rib);
    }
    // Turbo + bigger snail (DC13 gets the larger housing).
    const turbo = new THREE.Mesh(new THREE.CylinderGeometry(o.turboR || 0.11, o.turboR || 0.11, 0.20, 14), mats.engineAlu);
    turbo.rotation.x = Math.PI / 2;
    turbo.position.set(-bl * 0.34, bh + 0.32, bw * 0.30);
    g.add(turbo);
    const snail = new THREE.Mesh(new THREE.CylinderGeometry((o.turboR || 0.11) + 0.05, (o.turboR || 0.11) + 0.03, 0.16, 14), mats.engineBlock);
    snail.rotation.z = Math.PI / 2;
    snail.position.set(-bl * 0.34 - 0.12, bh + 0.32, bw * 0.30);
    g.add(snail);
    // Intake piping + intercooler loop.
    for (let i = 0; i < 3; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, bw * 0.9, 10), mats.engineAlu);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(-bl * 0.1 + i * 0.10, bh + 0.30, -bw * 0.24);
      g.add(pipe);
    }
    // Bell housing / flywheel end + starter.
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.24, 16), mats.engineBlock);
    bell.rotation.z = Math.PI / 2;
    bell.position.set(bl * 0.5 + 0.12, 0.42, 0);
    g.add(bell);
    const starter = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), mats.engineAlu);
    starter.rotation.z = Math.PI / 2;
    starter.position.set(bl * 0.5 + 0.10, 0.22, 0.18);
    g.add(starter);
    // Alternator + oil filler.
    const alt = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12), mats.engineAlu);
    alt.rotation.x = Math.PI / 2;
    alt.position.set(bl * 0.30, 0.40, bw * 0.34);
    g.add(alt);
    const filler = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.10, 10), mats.copper);
    filler.position.set(bl * 0.18, bh + 0.28, 0);
    g.add(filler);
    // SCR after-treatment can (Euro 6) behind the block.
    const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0x8a929c, metalness: 0.66, roughness: 0.42 }));
    scr.rotation.z = Math.PI / 2;
    scr.position.set(-bl * 0.5 - 0.30, 0.40, 0);
    g.add(scr);
    const scrCap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), mats.engineBlock);
    scrCap.rotation.z = Math.PI / 2;
    scrCap.position.set(-bl * 0.5 - 0.56, 0.40, 0);
    g.add(scrCap);
    return g;
  }
  function buildDC13(THREE, mats) {
    return buildEngineI6(THREE, mats, { blockH: 0.66, blockL: 1.22, blockW: 0.60, ribs: 9, turboR: 0.13 });
  }
  function buildD2676(THREE, mats) {
    return buildEngineI6(THREE, mats, { blockH: 0.62, blockL: 1.14, blockW: 0.56, ribs: 8, turboR: 0.11 });
  }

  // -------------------------------------------------------------------------
  // Real underbody — ladder frame rails + crossmembers, fuel tank w/ straps,
  // battery boxes, air reservoirs, exhaust line (SCR can + muffler + tailpipe),
  // driveshaft with U-joints + centre bearing, differential, spare wheel and
  // mudflaps. opts: { L, W, frontX, driveX, tagX, fuelSide (+1/-1),
  // exhaustSide, wheelR } — grounded in pusher-coach underbody surveys.
  // -------------------------------------------------------------------------
  function buildUnderbody(THREE, mats, opts) {
    const o = opts || {};
    const L = o.L || 13.1, W = o.W || 2.55;
    const frontX = o.frontX != null ? o.frontX : L * 0.31;
    const driveX = o.driveX != null ? o.driveX : -L * 0.155;
    const tagX = o.tagX != null ? o.tagX : driveX - 1.35;
    const fuelSide = o.fuelSide || 1;
    const exhaustSide = o.exhaustSide || -fuelSide;
    const wr = o.wheelR || 0.52;
    const railZ = W * 0.36, railY = wr + 0.30;
    const g = new THREE.Group();
    const railLen = L - 1.7;
    const railCx = -0.25;
    // Ladder frame: C-channel rails (web + two flanges) + crossmembers.
    for (const s of [-1, 1]) {
      const web = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.26, 0.025), mats.engineBlock);
      web.position.set(railCx, railY, s * railZ);
      g.add(web);
      for (const fy of [-0.14, 0.14]) {
        const flange = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.03, 0.09), mats.engineBlock);
        flange.position.set(railCx, railY + fy, s * (railZ + (fy > 0 ? 0.02 : 0.02) * 0));
        g.add(flange);
      }
    }
    for (let i = 0; i < 6; i++) {
      const cxm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.20, railZ * 2), mats.engineBlock);
      cxm.position.set(railCx - railLen * 0.46 + i * (railLen * 0.92) / 5, railY, 0);
      g.add(cxm);
    }
    // Fuel tank (behind the front axle, one side) w/ straps + filler neck.
    const tankLen = 2.1;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, tankLen, 18), mats.alloy);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(frontX - 0.9, railY - 0.34, fuelSide * (railZ + 0.34));
    g.add(tank);
    for (const sx of [-0.6, 0.6]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.60, 0.06), mats.engineBlock);
      strap.position.set(frontX - 0.9 + sx, railY - 0.34, fuelSide * (railZ + 0.34));
      g.add(strap);
    }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.30, 10), mats.engineAlu);
    neck.position.set(frontX - 1.75, railY - 0.10, fuelSide * (railZ + 0.40));
    g.add(neck);
    // Battery boxes on the opposite side + lids.
    for (const bx of [frontX - 0.5, frontX - 1.3]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 0.50), mats.engineBlock);
      box.position.set(bx, railY - 0.28, -fuelSide * (railZ + 0.30));
      g.add(box);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.03, 0.52), mats.engineAlu);
      lid.position.set(bx, railY - 0.10, -fuelSide * (railZ + 0.30));
      g.add(lid);
    }
    // Air reservoirs (pneumatic system) behind the batteries.
    for (let i = 0; i < 3; i++) {
      const air = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 12), mats.alloy);
      air.rotation.z = Math.PI / 2;
      air.position.set(frontX - 2.1 - i * 0.72, railY - 0.30, -fuelSide * (railZ + 0.30));
      g.add(air);
    }
    // Exhaust line: engine bay -> underfloor -> SCR can + muffler -> tailpipe.
    const exZ = exhaustSide * (railZ - 0.10);
    const pipeRuns = [
      [driveX - 1.0, railY - 0.02, 1.0],
      [(driveX - 1.0 + tagX - 0.4) / 2, railY - 0.05, Math.abs(tagX - 0.4 - (driveX - 1.0)) * 0.9],
      [tagX - 0.4, railY - 0.05, 0.5]
    ];
    let px = driveX - 0.5;
    for (const seg of pipeRuns) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, seg[2], 10), mats.engineAlu);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(px + seg[2] / 2, seg[1], exZ);
      g.add(pipe);
      px += seg[2] + 0.16;
    }
    const scrU = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 14), new THREE.MeshStandardMaterial({ color: 0x8a929c, metalness: 0.6, roughness: 0.45 }));
    scrU.rotation.z = Math.PI / 2;
    scrU.position.set(tagX + 0.35, railY - 0.10, exZ);
    g.add(scrU);
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.70, 14), mats.engineBlock);
    muffler.rotation.z = Math.PI / 2;
    muffler.position.set(tagX - 0.45, railY - 0.12, exZ);
    g.add(muffler);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.35, 10), mats.alloy);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(tagX - 0.90, railY - 0.12, exZ + (exhaustSide * 0.18));
    g.add(tail);
    // Driveshaft: gearbox -> centre bearing w/ U-joints -> differential.
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), mats.engineBlock);
    diff.position.set(driveX, railY - 0.06, 0);
    g.add(diff);
    for (const ax of [driveX - 1.1, driveX + 1.0]) {
      const axleT = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.1, 10), mats.engineAlu);
      axleT.rotation.x = Math.PI / 2;
      axleT.position.set(ax, railY - 0.06, 0);
      g.add(axleT);
    }
    const ds1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 10), mats.engineAlu);
    ds1.rotation.z = Math.PI / 2;
    ds1.position.set(driveX + 1.75, railY - 0.04, 0);
    g.add(ds1);
    const ds2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 10), mats.engineAlu);
    ds2.rotation.z = Math.PI / 2;
    ds2.position.set(driveX + 3.35, railY - 0.10, 0);
    g.add(ds2);
    for (const ux of [driveX + 1.15, driveX + 2.42, driveX + 3.95]) {
      const uj = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.10, 12), mats.engineBlock);
      uj.rotation.z = Math.PI / 2;
      uj.position.set(ux, ux > driveX + 3 ? railY - 0.10 : railY - 0.04, 0);
      g.add(uj);
    }
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.14), mats.engineBlock);
    cb.position.set(driveX + 2.42, railY - 0.10, 0);
    g.add(cb);
    // Spare wheel under the rear overhang + mudflaps behind each wheel.
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.82, wr * 0.82, 0.22, 16), mats.tyre);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(tagX - 1.1, railY - 0.52, 0);
    g.add(spare);
    for (const wx of [frontX, driveX, tagX]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.44, 0.72), mats.rubber);
      flap.position.set(wx - wr - 0.06, railY - 0.30, 0);
      g.add(flap);
    }
    return { group: g };
  }

  // Original, reference-informed Tourismo side surface accents. These are
  // modelling details, not an OEM texture or an exact scan. They sit just
  // outside the shared body shell so custom paint/livery remains visible.
  function buildTourismoSideDetail(THREE, mats, dims) {
    const {L,W,H}=dims, g=new THREE.Group();
    g.userData.type='tourismoSideDetail';
    const sideLen=L-3.15, cx=-0.575, z=W*0.5+0.008;
    const base=0.36, skirtH=H*0.53, winH=H*0.33;
    function strip(x,y,sz,sx,sy,material,type){
      const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,0.012),material);
      m.position.set(x,y,sz);m.userData.type=type;g.add(m);
    }
    for(const sign of [-1,1]){
      const zz=sign*z;
      // Dark glazing seals and fine cargo-hatch joints from the side reference.
      strip(cx,base+skirtH+0.015,zz,sideLen,0.035,mats.dark,'windowBelt');
      strip(cx,base+skirtH+winH-0.02,zz,sideLen,0.035,mats.dark,'windowSeal');
      strip(cx,base+0.54,zz,sideLen,0.012,mats.dark,'cargoSeam');
      strip(cx,base+1.45,zz,sideLen,0.012,mats.dark,'cargoSeam');
      for(const fraction of [0.14,0.36,0.58,0.78]){
        const x=cx-sideLen*0.5+sideLen*fraction;
        strip(x,base+0.995,zz,0.012,0.91,mats.dark,'cargoSeam');
        strip(x+0.09,base+1.35,zz+sign*0.006,0.13,0.025,mats.dark,'cargoHandle');
      }
    }
    return {group:g};
  }

  // Original, inspectable M/3 body-framework study. Only the overall envelope
  // and aisle height are sourced. Member sections, hoop positions, joints and
  // end profiles are placeholders: this is not a fabrication drawing, a
  // stiffness model, a crash structure, or a representation of OEM welds.
  function buildTourismoFrameStudy(THREE, mats, dims) {
    const {L, W, H} = dims;
    const group = new THREE.Group();
    group.name = 'Mercedes M/3 illustrative framework';
    group.userData = {type:'tourismoFrameStudy', visualOnly:true};
    const floorY = 1.37, bottomY = 0.70, roofY = H - 0.23;
    const sideZ = W / 2 - 0.14, topZ = W / 2 - 0.31;
    const ends = [-L/2 + 0.34, -L * 0.18, L * 0.18, L/2 - 0.34];
    const sections = [];
    function beam(parent, a, b, type, width) {
      const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
      const delta = end.clone().sub(start);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width || 0.065, delta.length(), width || 0.065), mats.engineAlu);
      mesh.position.copy(start).add(end).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      mesh.userData.type = type;
      parent.add(mesh);
    }
    for (let i = 0; i < 3; i++) {
      const part = new THREE.Group();
      part.name = ['Rear framework study','Centre framework study','Front framework study'][i];
      part.userData = {type:'tourismoFrameSection', section:['rear','centre','front'][i], visualOnly:true};
      group.add(part); sections.push(part);
      const a = ends[i], b = ends[i+1];
      // Segmented longitudinal members. Their dimensions/locations are art,
      // not verified drawings of the integral structure.
      for (const sign of [-1, 1]) for (const [y, z] of [[bottomY,sideZ*0.82],[floorY,sideZ],[roofY-0.20,sideZ]]) {
        beam(part,[a,y,sign*z],[b,y,sign*z],'tourismoFrameLongitudinal');
      }
      for (let j = i === 0 ? 0 : 1; j <= 2; j++) {
        const x = a + (b-a) * j / 2;
        // A conceptual ring: lower crossmember, side uprights and a faceted
        // roof arc. This spacing is intentionally an approximation.
        beam(part,[x,bottomY,-sideZ*0.82],[x,bottomY,sideZ*0.82],'tourismoFrameHoop');
        beam(part,[x,floorY,-sideZ],[x,floorY,sideZ],'tourismoFrameFloor');
        for (const sign of [-1,1]) {
          beam(part,[x,bottomY,sign*sideZ*0.82],[x,floorY,sign*sideZ],'tourismoFrameHoop');
          beam(part,[x,floorY,sign*sideZ],[x,roofY-0.20,sign*sideZ],'tourismoFrameHoop');
          beam(part,[x,roofY-0.20,sign*sideZ],[x,roofY,sign*topZ],'tourismoFrameHoop');
        }
        beam(part,[x,roofY,-topZ],[x,roofY,topZ],'tourismoFrameHoop');
      }
    }
    return {group, sections, floorY};
  }

  // A short, isolated cross-section study, not a floor cut pattern or a
  // structural component. Only the two top-surface elevations are sourced;
  // length, widths, slab thickness and material are visualization choices.
  // Road is y=0; the workshop puts the sample on a separate display support.
  function buildTourismoFloorStudy(THREE, mats) {
    const group = new THREE.Group();
    group.name = 'Mercedes M/3 illustrative aisle and platforms';
    group.userData = {type:'tourismoFloorStudy', visualOnly:true};
    const aisleY = 1.370, platformRise = 0.150;
    function slab(name, xSize, ySize, zSize, y, z, mat) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(xSize, ySize, zSize), mat);
      mesh.position.set(0, y, z);
      mesh.userData = {type:name, visualOnly:true};
      group.add(mesh);
      return mesh;
    }
    // Finite sample lengths/widths are arbitrary, not a measured floor plan.
    const aisle = slab('tourismoAisleSample', 2, 0.04, 0.65, aisleY - 0.02, 0, mats.engineAlu);
    const platforms = [-1,1].map(sign => slab('tourismoPlatformSample', 2, platformRise, 0.65,
      aisleY + platformRise/2, sign * 0.65, mats.seatFabric));
    return {group, aisle, platforms, aisleY, platformRise};
  }

  // Detached wheel-arch panel concept, not a fitted or measured body section.
  // Nominal unloaded tyre radius is arithmetic from 295/80 R22.5; the opening,
  // panel extent, clearance, tyre pose and thickness are visual choices only.
  function buildTourismoWheelArchStudy(THREE, mats) {
    const tyreRadius = (22.5 * 0.0254) / 2 + 0.295 * 0.80;
    const openingRadius = 0.65, bottom = 0.18, top = 1.42, halfWidth = 0.87;
    const group = new THREE.Group();
    group.name = 'Tourismo illustrative wheel arch sample';
    group.userData = {type:'tourismoWheelArchStudy', visualOnly:true};
    // A genuine open-bottom cutout, not a painted circle over a solid panel.
    const outline = new THREE.Shape();
    outline.moveTo(-halfWidth,bottom);
    outline.lineTo(-openingRadius,bottom);
    outline.lineTo(-openingRadius,tyreRadius);
    outline.absarc(0,tyreRadius,openingRadius,Math.PI,0,true);
    outline.lineTo(openingRadius,bottom);
    outline.lineTo(halfWidth,bottom);
    outline.lineTo(halfWidth,top);
    outline.lineTo(-halfWidth,top);
    outline.closePath();
    const material=mats.paint.clone();
    material.side=THREE.DoubleSide;
    const panel=new THREE.Mesh(new THREE.ShapeGeometry(outline,32),material);
    panel.position.z=0.24;
    panel.userData={type:'tourismoWheelArchPanel',visualOnly:true};
    group.add(panel);
    const wheel=buildWheel(THREE,mats,{r:tyreRadius}).group;
    wheel.rotation.y=-Math.PI/2;
    wheel.position.y=tyreRadius;
    wheel.userData={type:'tourismoWheelArchReferenceWheel',visualOnly:true};
    group.add(wheel);
    return {group,panel,wheel,tyreRadius,openingRadius};
  }

  // Published M/3 axle positions in vehicle-centred coordinates (+x forward).
  // Overhang / wheelbase values: 2.890 m / 6.090 m / 1.350 m.
  function tourismoAxlePositions(L) {
    const front = L / 2 - 2.890;
    const drive = front - 6.090;
    return { front, drive, tag: drive - 1.350 };
  }

  // -------------------------------------------------------------------------
  // SCANIA ENGINEERING SET (slice 6 — parts manufacturing, one piece at a
  // time): bare chassis with AM700D independent front suspension, drive axle
  // and the 6x2*4 rear-steer tag; xenon lamp module; divided windscreen
  // module; high-mount mirror arms. Grounded in the Scania research
  // (docs/research/scania_man_brand_research.md: AM700D IFS, steered tag,
  // xenon lamps, darkened glazing) + press photo references.
  // -------------------------------------------------------------------------

  // Coach chassis: C-channel ladder rails + crossmembers; front axle with
  // independent suspension (double wishbones, coil springs, anti-roll bar,
  // knuckles, tie rod, drag link, steering box); drive axle (differential
  // bowl, axle tubes, 4 air bellows, trailing arms); steered tag axle
  // (trailing arms + steer beam) per the 6x2*4 layout; disc brakes + calipers
  // at every wheel station; air lines along the rails.
  function buildScaniaChassis(THREE, mats, opts) {
    const o = opts || {};
    const L = o.L || 13.7, W = o.W || 2.55;
    const wheelR = o.wheelR || 0.538;
    const frontX = o.frontX != null ? o.frontX : L * 0.30;
    const driveX = o.driveX != null ? o.driveX : -L * 0.16;
    const tagX = o.tagX != null ? o.tagX : driveX - 1.42; // rear-steer tag
    const railZ = W * 0.34, railY = wheelR + 0.32;
    const g = new THREE.Group();
    const railLen = L - 1.9, railCx = -0.3;
    for (const s of [-1, 1]) {
      const web = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.30, 0.03), mats.engineBlock);
      web.position.set(railCx, railY, s * railZ);
      g.add(web);
      for (const fy of [-0.16, 0.16]) {
        const flange = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.032, 0.10), mats.engineBlock);
        flange.position.set(railCx, railY + fy, s * railZ);
        g.add(flange);
      }
    }
    for (let i = 0; i < 7; i++) {
      const cxm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.22, railZ * 2), mats.engineBlock);
      cxm.position.set(railCx - railLen * 0.46 + i * (railLen * 0.92) / 6, railY, 0);
      g.add(cxm);
    }
    // FRONT: AM700D independent front suspension — crossmember, wishbones,
    // coils, knuckles, anti-roll bar, steering box + drag link + tie rod.
    const frontAxleY = wheelR;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, railZ * 2 + 0.3), mats.engineAlu);
    cross.position.set(frontX, railY - 0.06, 0);
    g.add(cross);
    for (const s of [-1, 1]) {
      for (const [ax, az] of [[-0.26, railZ + 0.10], [0.26, railZ + 0.10]]) {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.05), mats.engineAlu);
        upper.rotation.y = s * 0.0;
        upper.position.set(frontX + ax * s * 0 + ax, frontAxleY + 0.30, s * az * 0.62);
        upper.rotation.z = 0.18 * s;
        g.add(upper);
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.06, 0.06), mats.engineAlu);
        lower.position.set(frontX + ax, frontAxleY + 0.02, s * az * 0.62);
        lower.rotation.z = -0.12 * s;
        g.add(lower);
      }
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.44, 10), mats.fin);
      coil.position.set(frontX, frontAxleY + 0.36, s * (railZ + 0.06));
      g.add(coil);
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.10), mats.engineBlock);
      knuckle.position.set(frontX, frontAxleY + 0.06, s * (W * 0.40));
      g.add(knuckle);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 18), mats.engineAlu);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(frontX + 0.12, frontAxleY, s * (W * 0.40));
      g.add(disc);
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.12), mats.copper);
      caliper.position.set(frontX + 0.16, frontAxleY + 0.10, s * (W * 0.40));
      g.add(caliper);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.16, 12), mats.engineAlu);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(frontX + 0.20, frontAxleY, s * (W * 0.40));
      g.add(hub);
    }
    const arb = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, railZ * 2, 10), mats.fin);
    arb.rotation.x = Math.PI / 2;
    arb.position.set(frontX - 0.05, frontAxleY + 0.22, 0);
    g.add(arb);
    const steerBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.18), mats.engineAlu);
    steerBox.position.set(frontX + 0.34, railY + 0.02, railZ + 0.16);
    g.add(steerBox);
    const dragLink = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, railZ + 0.20, 8), mats.fin);
    dragLink.rotation.x = Math.PI / 2;
    dragLink.position.set(frontX + 0.30, frontAxleY + 0.10, (railZ + 0.16 + W * 0.40) / 2);
    g.add(dragLink);
    const tieRod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, W * 0.80, 8), mats.fin);
    tieRod.rotation.x = Math.PI / 2;
    tieRod.position.set(frontX - 0.10, frontAxleY + 0.02, 0);
    g.add(tieRod);
    // DRIVE axle: differential bowl + axle tubes + air bellows + arms.
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mats.engineBlock);
    diff.position.set(driveX, frontAxleY, 0);
    g.add(diff);
    for (const s of [-1, 1]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, W * 0.40, 12), mats.engineBlock);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(driveX, frontAxleY, s * (W * 0.20));
      g.add(tube);
      const disc2 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 18), mats.engineAlu);
      disc2.rotation.x = Math.PI / 2;
      disc2.position.set(driveX + 0.14, frontAxleY, s * (W * 0.40));
      g.add(disc2);
      const cal2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.13), mats.copper);
      cal2.position.set(driveX + 0.18, frontAxleY + 0.11, s * (W * 0.40));
      g.add(cal2);
      for (const bxs of [-0.45, 0.45]) {
        const bellows = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.30, 12), mats.rubber);
        bellows.position.set(driveX + bxs, railY + 0.06, s * (railZ + 0.10));
        g.add(bellows);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.07, 0.07), mats.engineBlock);
        arm.position.set(driveX + bxs * 0.5, frontAxleY + 0.12, s * (railZ + 0.10));
        arm.rotation.z = bxs * 0.12;
        g.add(arm);
      }
    }
    const dShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 10), mats.engineAlu);
    dShaft.rotation.z = Math.PI / 2;
    dShaft.position.set(driveX + 1.4, frontAxleY + 0.18, 0);
    g.add(dShaft);
    // TAG axle (rear-steer, 6x2*4): trailing arms + steer beam + brakes.
    for (const s of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, W * 0.72, 10), mats.fin);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(tagX, frontAxleY + 0.05, 0);
      g.add(beam);
      for (const tzs of [-0.35, 0.35]) {
        const trailing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.06), mats.engineBlock);
        trailing.position.set(tagX + 0.42, frontAxleY + 0.16, s * (railZ + tzs));
        trailing.rotation.z = -0.08;
        g.add(trailing);
      }
      const disc3 = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.045, 18), mats.engineAlu);
      disc3.rotation.x = Math.PI / 2;
      disc3.position.set(tagX + 0.12, frontAxleY, s * (W * 0.36));
      g.add(disc3);
    }
    // Air lines along both rails (pneumatic connectivity).
    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railLen * 0.94, 8), mats.copper);
      line.rotation.z = Math.PI / 2;
      line.position.set(railCx, railY - 0.20, s * (railZ + 0.07));
      g.add(line);
    }
    return { group: g };
  }

  // Scania xenon headlamp module (close-up manufacturable part): dark case,
  // twin bi-xenon projectors, LED DRL blade, amber indicator, levelling
  // adjuster, mounting lugs.
  function buildScaniaLampModule(THREE, mats) {
    const g = new THREE.Group();
    const kase = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.26, 0.74), mats.dark);
    kase.position.set(0, 0.13, 0);
    g.add(kase);
    for (const pz of [-0.20, 0.14]) {
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.12, 16), mats.lampH);
      proj.rotation.z = Math.PI / 2;
      proj.position.set(0.14, 0.13, pz);
      g.add(proj);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 18), mats.chrome);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0.21, 0.13, pz);
      g.add(ring);
    }
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.055, 0.62), mats.lampDRL);
    drl.position.set(0.10, 0.29, 0);
    g.add(drl);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.10, 0.12), mats.amber);
    ind.position.set(0.11, 0.02, 0.30);
    g.add(ind);
    const adjuster = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), mats.engineAlu);
    adjuster.rotation.z = Math.PI / 2;
    adjuster.position.set(-0.17, 0.20, -0.26);
    g.add(adjuster);
    for (const lz of [-0.32, 0.32]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.06), mats.engineBlock);
      lug.position.set(-0.14, 0.04, lz);
      g.add(lug);
    }
    return g;
  }

  // Scania Touring high-mount mirror arms: curved stem from the A-pillar
  // band, main mirror + wide-angle mirror below, LED indicator strip.
  function buildScaniaMirrors(THREE, mats, dims) {
    const { W } = dims || {};
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.46), mats.grilleDark);
      stem.position.set(0, 0, s * 0.30);
      stem.rotation.x = s * 0.22;
      g.add(stem);
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.20), mats.dark);
      main.position.set(0.02, -0.06, s * 0.56);
      g.add(main);
      const glassM = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.28, 0.14), mats.chrome);
      glassM.position.set(0.06, -0.06, s * 0.56);
      g.add(glassM);
      const wide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.18), mats.dark);
      wide.position.set(0.02, -0.28, s * 0.54);
      g.add(wide);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.16), mats.lampDRL);
      led.position.set(0.05, 0.12, s * 0.52);
      g.add(led);
    }
    return { group: g };
  }

  // Scania divided windscreen module (standalone): lower tinted pane,
  // division beam, upper tinted pane, rubber seals, dark header band.
  function buildScaniaWindscreen(THREE, mats, dims) {
    const { W, H } = dims || {};
    const g = new THREE.Group();
    const rake = 0.135;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.34, W * 0.92), mats.darkGlass);
    lower.position.set(0, 0, 0);
    lower.rotation.z = rake;
    g.add(lower);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, W * 0.90), mats.grilleDark);
    beam.position.set(0.02, 0.70, 0);
    beam.rotation.z = rake;
    g.add(beam);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, W * 0.88), mats.darkGlass);
    upper.position.set(0.07, 0.92, 0);
    upper.rotation.z = rake;
    g.add(upper);
    for (const sz of [-1, 1]) {
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 0.05), mats.rubber);
      seal.position.set(0.01, 0.30, sz * (W * 0.462));
      seal.rotation.z = rake;
      g.add(seal);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, W * 0.94), mats.grilleDark);
    header.position.set(0.10, 1.10, 0);
    header.rotation.z = rake;
    g.add(header);
    return { group: g };
  }

  // -------------------------------------------------------------------------
  // MAN ENGINEERING SET (slice 7 — parts manufacturing, one piece at a time):
  // chassis with rigid front beam axle + air-sprung drive axle + steered tag
  // (6x2*4), full-LED headlamp module, angular mirror arms, divided
  // windscreen, TipMatic column. Grounded in the MAN research
  // (docs/research/scania_man_brand_research.md: D2676 rear mount, steered
  // tag 6x2, LED DRLs/full-LED lamps, R08 rear-view references) — the front
  // axle is built as the classic MAN coach beam axle, visually distinct from
  // the Scania's independent suspension.
  // -------------------------------------------------------------------------

  function buildManChassis(THREE, mats, opts) {
    const o = opts || {};
    const L = o.L || 13.9, W = o.W || 2.55;
    const wheelR = o.wheelR || 0.522;
    const frontX = o.frontX != null ? o.frontX : L * 0.30;
    const driveX = o.driveX != null ? o.driveX : -L * 0.16;
    const tagX = o.tagX != null ? o.tagX : driveX - 1.42;
    const railZ = W * 0.34, railY = wheelR + 0.32;
    const g = new THREE.Group();
    const railLen = L - 1.9, railCx = -0.3;
    for (const s of [-1, 1]) {
      const web = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.30, 0.03), mats.engineBlock);
      web.position.set(railCx, railY, s * railZ);
      g.add(web);
      for (const fy of [-0.16, 0.16]) {
        const flange = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.032, 0.10), mats.engineBlock);
        flange.position.set(railCx, railY + fy, s * railZ);
        g.add(flange);
      }
    }
    for (let i = 0; i < 7; i++) {
      const cxm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.22, railZ * 2), mats.engineBlock);
      cxm.position.set(railCx - railLen * 0.46 + i * (railLen * 0.92) / 6, railY, 0);
      g.add(cxm);
    }
    // FRONT: rigid I-beam axle on semi-elliptic-style link arms — the classic
    // MAN coach beam-axle architecture, distinctly different from Scania IFS.
    const axleY = wheelR;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, W * 0.82), mats.engineBlock);
    beam.position.set(frontX, axleY + 0.06, 0);
    g.add(beam);
    for (const s of [-1, 1]) {
      // Kingpin knuckle + hub + disc brake at each end of the beam.
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.12), mats.engineBlock);
      knuckle.position.set(frontX, axleY + 0.06, s * (W * 0.40));
      g.add(knuckle);
      const kingpin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.30, 10), mats.engineAlu);
      kingpin.position.set(frontX, axleY + 0.06, s * (W * 0.40));
      g.add(kingpin);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 18), mats.engineAlu);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(frontX + 0.14, axleY, s * (W * 0.40));
      g.add(disc);
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.12), mats.copper);
      caliper.position.set(frontX + 0.18, axleY + 0.10, s * (W * 0.40));
      g.add(caliper);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.16, 12), mats.engineAlu);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(frontX + 0.22, axleY, s * (W * 0.40));
      g.add(hub);
      // Radius arms (longitudinal) + link arm (lateral) locating the beam.
      for (const ax of [-0.5, 0.5]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.07), mats.engineBlock);
        arm.position.set(frontX + ax, axleY + 0.22, s * (railZ + 0.06));
        arm.rotation.z = -ax * 0.10;
        g.add(arm);
      }
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, railZ + 0.10), mats.engineBlock);
      link.position.set(frontX + 0.42, axleY + 0.30, s * 0.62 * (railZ + 0.10));
      g.add(link);
    }
    // Steering: box on the left rail + drag link across to the beam knuckle
    // + trapeze tie rod linking both knuckles (beam-axle geometry).
    const steerBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.18), mats.engineAlu);
    steerBox.position.set(frontX + 0.38, railY + 0.02, railZ + 0.14);
    g.add(steerBox);
    const dragLink = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), mats.fin);
    dragLink.rotation.x = Math.PI / 2.9;
    dragLink.rotation.z = 0.5;
    dragLink.position.set(frontX + 0.30, axleY + 0.24, railZ + 0.10);
    g.add(dragLink);
    const tieRod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, W * 0.76, 8), mats.fin);
    tieRod.rotation.x = Math.PI / 2;
    tieRod.position.set(frontX - 0.14, axleY - 0.06, 0);
    g.add(tieRod);
    // DRIVE axle: air bellows + trailing arms + discs (same pneumatic style
    // as the Scania but on the MAN's tubular housing).
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), mats.engineBlock);
    diff.position.set(driveX, axleY, 0);
    g.add(diff);
    for (const s of [-1, 1]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, W * 0.40, 12), mats.engineBlock);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(driveX, axleY, s * (W * 0.20));
      g.add(tube);
      const disc2 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 18), mats.engineAlu);
      disc2.rotation.x = Math.PI / 2;
      disc2.position.set(driveX + 0.14, axleY, s * (W * 0.40));
      g.add(disc2);
      for (const bxs of [-0.45, 0.45]) {
        const bellows = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.30, 12), mats.rubber);
        bellows.position.set(driveX + bxs, railY + 0.06, s * (railZ + 0.10));
        g.add(bellows);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.07, 0.07), mats.engineBlock);
        arm.position.set(driveX + bxs * 0.5, axleY + 0.12, s * (railZ + 0.10));
        arm.rotation.z = bxs * 0.12;
        g.add(arm);
      }
    }
    const dShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.4, 10), mats.engineAlu);
    dShaft.rotation.z = Math.PI / 2;
    dShaft.position.set(driveX + 1.3, axleY + 0.18, 0);
    g.add(dShaft);
    // TAG axle (steered, 6x2*4): steer beam + trailing arms + discs.
    for (const s of [-1, 1]) {
      const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, W * 0.70, 10), mats.fin);
      beam2.rotation.x = Math.PI / 2;
      beam2.position.set(tagX, axleY + 0.05, 0);
      g.add(beam2);
      for (const tzs of [-0.35, 0.35]) {
        const trailing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.06), mats.engineBlock);
        trailing.position.set(tagX + 0.42, axleY + 0.16, s * (railZ + tzs));
        trailing.rotation.z = -0.08;
        g.add(trailing);
      }
      const disc3 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.045, 18), mats.engineAlu);
      disc3.rotation.x = Math.PI / 2;
      disc3.position.set(tagX + 0.12, axleY, s * (W * 0.36));
      g.add(disc3);
    }
    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railLen * 0.94, 8), mats.copper);
      line.rotation.z = Math.PI / 2;
      line.position.set(railCx, railY - 0.20, s * (railZ + 0.07));
      g.add(line);
    }
    return { group: g };
  }

  // MAN full-LED headlamp module (close-up manufacturable part): angular
  // casing with LED lens segments (the R08 lamps are swept/angled), LED DRL
  // brow, amber indicator, heat-sink fins, mounting lugs.
  function buildManLampModule(THREE, mats) {
    const g = new THREE.Group();
    const kase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.68), mats.dark);
    kase.rotation.x = 0.10;
    kase.position.set(0, 0.15, 0);
    g.add(kase);
    // LED lens segments (full-LED array, not xenon projectors) — each with
    // a convex emitter dot (parts-polish slice 13).
    for (const pz of [-0.22, -0.06, 0.10]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.13), mats.lampH);
      lens.position.set(0.15, 0.14, pz);
      g.add(lens);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mats.lampH);
      dot.position.set(0.21, 0.14, pz);
      g.add(dot);
    }
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.60), mats.lampDRL);
    brow.rotation.x = 0.10;
    brow.position.set(0.12, 0.33, 0);
    g.add(brow);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.10), mats.amber);
    ind.position.set(0.11, 0.02, 0.29);
    g.add(ind);
    // Curved glass lens cover over the LED array (parts-polish slice 13).
    const lensCover = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.56, 14, 1, false), mats.glass);
    lensCover.rotation.z = Math.PI / 2;
    lensCover.rotation.y = 0.10;
    lensCover.position.set(0.16, 0.16, 0);
    g.add(lensCover);
    // Heat-sink fins behind the LED array.
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.03), mats.engineAlu);
      fin.position.set(-0.14, 0.14, -0.18 + i * 0.12);
      g.add(fin);
    }
    for (const lz of [-0.30, 0.30]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.06), mats.engineBlock);
      lug.position.set(-0.13, 0.02, lz);
      g.add(lug);
    }
    return g;
  }

  // MAN Lion's Coach mirror arms: straight angular arms from the window line
  // (per the fascia references), main + wide-angle stacked, LED strip.
  function buildManMirrors(THREE, mats, dims) {
    const { W } = dims || {};
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.52), mats.dark);
      arm.rotation.x = s * 0.10;
      arm.position.set(0, 0.06, s * 0.26);
      g.add(arm);
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.20), mats.dark);
      main.position.set(0.03, -0.08, s * 0.52);
      g.add(main);
      const glassM = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.20, 0.14), mats.chrome);
      glassM.position.set(0.08, -0.08, s * 0.52);
      g.add(glassM);
      const wide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.18), mats.dark);
      wide.position.set(0.03, -0.29, s * 0.50);
      g.add(wide);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.17), mats.lampDRL);
      led.position.set(0.06, 0.08, s * 0.48);
      g.add(led);
    }
    return { group: g };
  }

  // MAN divided windscreen module (standalone): lighter tint panes between
  // the black mask wings, division beam, rubber seals, dark header band.
  function buildManWindscreen(THREE, mats, dims) {
    const { W, H } = dims || {};
    const g = new THREE.Group();
    const rake = 0.14;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.40, W * 0.80), mats.glass);
    lower.position.set(0, 0, 0);
    lower.rotation.z = rake;
    g.add(lower);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, W * 0.78), mats.grilleDark);
    beam.position.set(0.02, 0.72, 0);
    beam.rotation.z = rake;
    g.add(beam);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, W * 0.76), mats.glass);
    upper.position.set(0.07, 0.94, 0);
    upper.rotation.z = rake;
    g.add(upper);
    for (const sz of [-1, 1]) {
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.76, 0.05), mats.rubber);
      seal.position.set(0.01, 0.30, sz * (W * 0.402));
      seal.rotation.z = rake;
      g.add(seal);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, W * 0.82), mats.grilleDark);
    header.position.set(0.10, 1.12, 0);
    header.rotation.z = rake;
    g.add(header);
    return { group: g };
  }

  // -------------------------------------------------------------------------
  // M/3 chassis visualization: manufacturer longitudinal axle datums and
  // independent front/tag layout inform this study. It is NOT the OEM
  // integral shell, actual suspension geometry, a physics or structural model.
  // Member profiles, track, brakes, linkage and mounting are illustrative.
  // -------------------------------------------------------------------------

  function buildMercedesChassis(THREE, mats, opts) {
    const o = opts || {};
    const L = o.L || 13.115, W = o.W || 2.55;
    const wheelR = o.wheelR || 0.52175;
    const ax = tourismoAxlePositions(L);
    const frontX = o.frontX != null ? o.frontX : ax.front;
    const driveX = o.driveX != null ? o.driveX : ax.drive;
    const tagX = o.tagX != null ? o.tagX : driveX - 1.350;
    const railZ = W * 0.34, railY = wheelR + 0.32;
    const g = new THREE.Group();
    g.name = 'Tourismo M/3 conceptual chassis';
    g.userData = {type:'tourismoChassisStudy', visualOnly:true};
    const railLen = L - 1.9, railCx = -0.3;
    for (const s of [-1, 1]) {
      const web = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.30, 0.03), mats.engineBlock);
      web.position.set(railCx, railY, s * railZ);
      g.add(web);
      for (const fy of [-0.16, 0.16]) {
        const flange = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.032, 0.10), mats.engineBlock);
        flange.position.set(railCx, railY + fy, s * railZ);
        g.add(flange);
      }
    }
    for (let i = 0; i < 7; i++) {
      const cxm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.22, railZ * 2), mats.engineBlock);
      cxm.position.set(railCx - railLen * 0.46 + i * (railLen * 0.92) / 6, railY, 0);
      g.add(cxm);
    }
    // Schematic independent front and tag wheel stations: isolated wheel-end
    // markers and links, not measured ZF components or functional kinematics.
    const axleY = wheelR;
    function independentEnd(role, x, sign) {
      const end = new THREE.Group();
      end.position.set(x, axleY, sign * W * 0.40);
      end.userData = {type:'tourismoIndependentEnd', role, side:sign, visualOnly:true};
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 24), mats.engineAlu);
      disc.rotation.x = Math.PI / 2;
      end.add(disc);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.16, 16), mats.alloy);
      hub.rotation.x = Math.PI / 2;
      end.add(hub);
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.12), mats.engineBlock);
      caliper.position.set(0.12, 0.1, 0); end.add(caliper);
      const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.30, 16), mats.rubber);
      spring.position.set(0, 0.34, -sign*0.25); end.add(spring);
      for (const y of [0.05, 0.25]) {
        const link = new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,0.38,12), mats.engineAlu);
        link.rotation.x = Math.PI/2;
        link.position.set(0,y,-sign*0.20); end.add(link);
      }
      g.add(end);
    }
    for (const s of [-1,1]) {
      independentEnd('front', frontX, s);
      independentEnd('tag', tagX, s);
    }
    // Illustrative front anti-roll bar and links; attachment geometry unknown.
    const arb = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, W * 0.62, 10), mats.fin);
    arb.rotation.x = Math.PI / 2;
    arb.position.set(frontX + 0.10, axleY + 0.34, 0);
    g.add(arb);
    for (const s of [-1, 1]) {
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8), mats.fin);
      drop.position.set(frontX + 0.10, axleY + 0.24, s * (W * 0.28));
      g.add(drop);
    }
    // Steering: servo box + drag link to the knuckle + tie rod across.
    const steerBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.18), mats.engineAlu);
    steerBox.position.set(frontX + 0.40, railY + 0.02, railZ + 0.14);
    g.add(steerBox);
    const dragLink = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), mats.fin);
    dragLink.rotation.x = Math.PI / 2.9;
    dragLink.rotation.z = 0.5;
    dragLink.position.set(frontX + 0.32, axleY + 0.26, railZ + 0.10);
    g.add(dragLink);
    const tieRod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, W * 0.74, 8), mats.fin);
    tieRod.rotation.x = Math.PI / 2;
    tieRod.position.set(frontX - 0.16, axleY - 0.08, 0);
    g.add(tieRod);
    // Conceptual driven axle and air springs; detailed hardware is unknown.
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mats.engineBlock);
    diff.position.set(driveX, axleY, 0);
    diff.userData = {type:'tourismoDriveMarker', visualOnly:true};
    g.add(diff);
    for (const s of [-1, 1]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, W * 0.40, 12), mats.engineBlock);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(driveX, axleY, s * (W * 0.20));
      g.add(tube);
      const disc2 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 18), mats.engineAlu);
      disc2.rotation.x = Math.PI / 2;
      disc2.position.set(driveX + 0.14, axleY, s * (W * 0.40));
      g.add(disc2);
      for (const bxs of [-0.45, 0.45]) {
        const bellows2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.30, 12), mats.rubber);
        bellows2.position.set(driveX + bxs, railY + 0.06, s * (railZ + 0.10));
        g.add(bellows2);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.07), mats.engineBlock);
        arm.position.set(driveX + bxs * 0.5, axleY + 0.12, s * (railZ + 0.10));
        arm.rotation.z = bxs * 0.12;
        g.add(arm);
      }
    }
    const dShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 10), mats.engineAlu);
    dShaft.rotation.z = Math.PI / 2;
    dShaft.position.set(driveX + 1.35, axleY + 0.18, 0);
    g.add(dShaft);
    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railLen * 0.94, 8), mats.copper);
      line.rotation.z = Math.PI / 2;
      line.position.set(railCx, railY - 0.20, s * (railZ + 0.07));
      g.add(line);
    }
    return { group: g, frontX, driveX, tagX };
  }

  // Tourismo mirror arms: LOW-mounted on the front mask below the windscreen
  // (per the Mercedes references) — stems angle down-forward, long blades
  // rise to large rectangular housings, main + wide-angle, LED strip.
  function buildMercedesMirrors(THREE, mats, dims) {
    const { W } = dims || {};
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.30), mats.dark);
      stem.rotation.x = s * 0.30;
      stem.position.set(0, -0.02, s * 0.16);
      g.add(stem);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), mats.dark);
      blade.rotation.x = s * 0.16;
      blade.position.set(0, 0.14, s * 0.36);
      g.add(blade);
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.21), mats.dark);
      main.position.set(0.03, 0.30, s * 0.50);
      g.add(main);
      const glassM = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.26, 0.15), mats.chrome);
      glassM.position.set(0.08, 0.30, s * 0.50);
      g.add(glassM);
      const wide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.19), mats.dark);
      wide.position.set(0.03, 0.08, s * 0.48);
      g.add(wide);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.18), mats.lampDRL);
      led.position.set(0.06, 0.47, s * 0.46);
      g.add(led);
    }
    return { group: g };
  }

  // Conceptual vertically split front glazing, shared by the drive nose
  // and the standalone part. Curves, split position and seals are visual
  // estimates, not OEM drawings or suitable for physical manufacture.
  function buildTourismoSplitScreen(THREE, mats, opts) {
    const {W, H, xFront} = opts;
    const base = 1.40, top = H - 0.18, height = top - base;
    const halfGap = 0.012, cols = 12, rows = 6;
    const group = new THREE.Group();
    group.name = 'Illustrative vertical split windscreen';
    group.userData = {type:'tourismoSplitScreenStudy', visualOnly:true};
    function point(t, u, offset) {
      const halfWidth = W * (0.445 - 0.015 * t);
      return [xFront - 0.32 - 0.37 * t - 0.12 * u * u + offset,
        base + height * t, u * halfWidth];
    }
    const material = mats.glass.clone();
    material.side = THREE.DoubleSide;
    function pane(u0, u1, role) {
      const vertices = [], indices = [];
      for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++)
        vertices.push(...point(row/rows, u0 + (u1-u0)*col/cols, 0));
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const a = row*(cols+1)+col, b = a+cols+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
      geo.setIndex(indices); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, material);
      mesh.userData = {type:'tourismoWindscreen', role, visualOnly:true};
      group.add(mesh); return mesh;
    }
    const left = pane(-1, -halfGap, 'left');
    const right = pane(halfGap, 1, 'right');
    function trim(a,b,thickness,type) {
      const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
      const segment = new THREE.Mesh(new THREE.CylinderGeometry(thickness,thickness,p.distanceTo(q),8),mats.dark);
      segment.position.copy(p).add(q).multiplyScalar(0.5);
      segment.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),q.sub(p).normalize());
      segment.userData = {type, visualOnly:true}; group.add(segment);
    }
    for (const u of [-1,1]) trim(point(0,u,0.012),point(1,u,0.012),0.035,'tourismoScreenSeal');
    for (const t of [0,1]) for (let col=0;col<cols;col++)
      trim(point(t,2*col/cols-1,0.012),point(t,2*(col+1)/cols-1,0.012),0.025,'tourismoScreenSeal');
    for (let row=0;row<rows;row++)
      trim(point(row/rows,0,0.012),point((row+1)/rows,0,0.012),0.025,'tourismoScreenDivider');
    return {group, left, right, panes:[left,right]};
  }

  // Standalone display uses the identical pane shapes as the assembled nose.
  function buildMercedesWindscreen(THREE, mats, dims) {
    const {W, H} = dims;
    const study = buildTourismoSplitScreen(THREE, mats, {W,H,xFront:0});
    study.group.position.y = -(1.40 + H - 0.18)/2;
    return study;
  }

  // -------------------------------------------------------------------------
  // INTERIOR SYSTEMS (slice 9 — parts manufacturing): the coach saloon
  // subsystems as manufacturable parts — full plug-door hardware with its
  // real drive mechanism, the interior lighting layout (ceiling lines,
  // reading lights, driver dome, step lamp) and the drop-down passenger
  // screens. Interior systems are shared across the three brands (common
  // suppliers in the real industry); the brand sets above cover the
  // brand-distinct exterior/engine/driving parts.
  // -------------------------------------------------------------------------

  function buildDoorAssembly(THREE, mats, dims) {
    const o = dims || {};
    const w = o.w || 1.3, h = o.h || 2.3;
    const g = new THREE.Group();
    // Surround frame: jambs + header + threshold, with frame seal flanges.
    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.12, h + 0.14, 0.14), mats.paint);
      jamb.position.set(s * (w / 2 + 0.06), h / 2, 0);
      g.add(jamb);
      const jambSeal = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, 0.05), mats.rubber);
      jambSeal.position.set(s * (w / 2 - 0.01), h / 2, 0.075);
      g.add(jambSeal);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, 0.14), mats.paint);
    header.position.set(0, h + 0.07, 0);
    g.add(header);
    const headerSeal = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.05), mats.rubber);
    headerSeal.position.set(0, h - 0.01, 0.075);
    g.add(headerSeal);
    // Plug leaf: lower panel, glazed upper, mid rail, inner grab bar.
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.46, 0.06), mats.paint);
    lower.position.set(0, h * 0.24, 0);
    g.add(lower);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.07), mats.paint);
    midRail.position.set(0, h * 0.47, 0);
    g.add(midRail);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.42, 0.055), mats.glass);
    upper.position.set(0, h * 0.72, 0);
    g.add(upper);
    const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, h * 0.34, 8), mats.chrome);
    grab.position.set(-w * 0.30, h * 0.52, -0.075);
    g.add(grab);
    // Leaf seal loop: rubber strips around the leaf perimeter (plug seal).
    for (const sz of [-1, 1]) {
      const sideSeal = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - 0.06, 0.045), mats.rubber);
      sideSeal.position.set(sz * (w / 2 - 0.025), h / 2, 0.05);
      g.add(sideSeal);
    }
    const topSeal = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.05, 0.045), mats.rubber);
    topSeal.position.set(0, h - 0.03, 0.05);
    g.add(topSeal);
    const botSeal = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.05, 0.045), mats.rubber);
    botSeal.position.set(0, 0.03, 0.05);
    g.add(botSeal);
    // Drive: top guide rail, rocker arm, electric motor + gearbox.
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.09, 0.12), mats.grilleDark);
    rail.position.set(0, h + 0.20, 0);
    g.add(rail);
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.05), mats.engineAlu);
    rocker.position.set(w * 0.22, h + 0.13, 0);
    rocker.rotation.z = 0.45;
    g.add(rocker);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.20, 14), mats.engineAlu);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(w * 0.40, h + 0.22, 0);
    g.add(motor);
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.11), mats.engineBlock);
    gearbox.position.set(w * 0.26, h + 0.22, 0);
    g.add(gearbox);
    // Door control unit + conduit down the jamb; status light + emergency
    // release handle.
    const ecu = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.10), mats.dark);
    ecu.position.set(w / 2 + 0.20, h + 0.02, 0);
    g.add(ecu);
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, h * 0.5, 8), mats.dark);
    conduit.position.set(w / 2 + 0.20, h * 0.55, 0);
    g.add(conduit);
    const status = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.05), mats.amber);
    status.position.set(0, h + 0.16, 0.08);
    g.add(status);
    const emerg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.04), mats.amber);
    emerg.position.set(w * 0.32, h * 0.62, -0.07);
    g.add(emerg);
    return { group: g };
  }

  function buildInteriorLightingKit(THREE, mats, dims) {
    const L = (dims && dims.L) || 9.5;
    const g = new THREE.Group();
    // Two ceiling light lines along the aisle: channel rail + LED strip +
    // translucent diffuser each side.
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(L, 0.045, 0.055), mats.engineAlu);
      rail.position.set(0, 0, s * 0.55);
      g.add(rail);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.02, 0.036), mats.screen);
      strip.position.set(0, -0.032, s * 0.55);
      g.add(strip);
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(L * 0.98, 0.025, 0.07), mats.glass);
      diffuser.position.set(0, -0.055, s * 0.55);
      g.add(diffuser);
    }
    // Reading lights per row, both sides: housing + angled lens.
    const rows = Math.floor(L / 0.95);
    for (let i = 0; i < rows; i++) {
      const rx = -L * 0.42 + i * 0.95;
      if (rx > L * 0.45) break;
      for (const s of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.07), mats.dark);
        pod.position.set(rx, -0.05, s * 1.05);
        g.add(pod);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.05), mats.screen);
        lens.position.set(rx, -0.078, s * 1.03);
        g.add(lens);
      }
    }
    // Driver dome light + entrance step lamp.
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), mats.screen);
    dome.position.set(L * 0.44, -0.02, -0.75);
    g.add(dome);
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.10), mats.screen);
    step.position.set(L * 0.38, -0.02, 1.05);
    g.add(step);
    return { group: g };
  }

  function buildPassengerScreens(THREE, mats, dims) {
    const L = (dims && dims.L) || 9.5;
    const g = new THREE.Group();
    // Drop-down ceiling monitors along the aisle: bracket stem, hinge,
    // housing, tilted screen face, IR audio pod.
    for (const fx of [-0.28, 0, 0.28]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8), mats.dark);
      stem.position.set(fx * L, 0.11, 0);
      g.add(stem);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.30, 0.055), mats.dark);
      housing.position.set(fx * L, -0.15, 0);
      g.add(housing);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.02), mats.screen);
      face.position.set(fx * L, -0.15, -0.04);
      face.rotation.x = -0.28;
      g.add(face);
      const ir = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), mats.dark);
      ir.rotation.x = Math.PI / 2;
      ir.position.set(fx * L + 0.16, -0.15, -0.05);
      g.add(ir);
    }
    return { group: g };
  }

  // Display-scale coach assembled from the BRAND's own pack builders — the
  // same functions the /drive bodies use; used by the yard brand showcase.
  function buildBrandDisplayCoach(THREE, mats, casing, dims) {
    const o = dims || {};
    const L = o.L || 13.1, W = o.W || 2.55, H = o.H || 3.95;
    const pack = brandPacks[casing] || brandPacks.mercedes_tourismo;
    const g = new THREE.Group();
    if (casing === 'mercedes_tourismo') g.userData.type = 'tourismoDisplayCoach';
    const noseLen = 2.15, rearLen = 1.0;
    const sideLen = L - noseLen - rearLen;
    const sideCx = (L / 2 - noseLen - L / 2 + rearLen) / 2;
    const skirtH = H * 0.53;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(sideLen, skirtH, W), mats.paint);
    skirt.position.set(sideCx, 0.36 + skirtH * 0.5, 0);
    g.add(skirt);
    const band = new THREE.Mesh(new THREE.BoxGeometry(sideLen * 0.985, H * 0.33, W * 0.988), mats.darkGlass);
    band.position.set(sideCx, 0.36 + skirtH + H * 0.165, 0);
    g.add(band);
    const roof = buildRoofModule(THREE, mats, { L, W, H }, pack.roofKey);
    g.add(roof.group);
    const nose = pack.nose(THREE, mats, { L, W, H });
    g.add(nose.group);
    const rear = buildRearModule(THREE, mats, { L, W, H }, pack.rearKey);
    g.add(rear.group);
    if (casing === 'mercedes_tourismo' || casing === 'touring_coach')
      g.add(buildTourismoSideDetail(THREE, mats, {L, W, H}).group);
    const markers = buildSideMarkers(THREE, mats, { L, W, H });
    g.add(markers.group);
    if (pack.roofHorns) {
      const horns = buildRoofHorns(THREE, mats);
      horns.group.position.set(L / 2 - 1.2, H + 0.14, 0);
      g.add(horns.group);
    }
    const isTourismo = casing === 'mercedes_tourismo' || casing === 'touring_coach';
    const axle = isTourismo ? tourismoAxlePositions(L) :
      {front:L * 0.31, drive:-L * 0.155, tag:-L * 0.155 - 1.35};
    const under = buildUnderbody(THREE, mats, {
      L, W, wheelR: pack.wheelR,
      frontX: axle.front, driveX: axle.drive, tagX: axle.tag,
      fuelSide: pack.fuelSide, exhaustSide: -pack.fuelSide
    });
    g.add(under.group);
    for (const [role, ax] of Object.entries(axle)) {
      for (const s of [-1, 1]) {
        const w = buildWheel(THREE, mats, { r: pack.wheelR });
        w.group.position.set(ax, pack.wheelR, s * (isTourismo ? W / 2 - 0.145 : W * 0.44));
        // buildWheel's local axle is x; orient it laterally, with its detailed
        // outboard face pointing outwards on each side.
        if (isTourismo) w.group.rotation.y = -s * Math.PI / 2;
        w.group.userData.type = 'displayAxleWheel';
        w.group.userData.axle = role;
        g.add(w.group);
      }
    }
    // Interior systems visible through the glass band: ceiling light lines
    // + reading lights, and the drop-down passenger screens below them.
    const lights = buildInteriorLightingKit(THREE, mats, { L: sideLen });
    lights.group.position.set(sideCx, H - 0.55, 0);
    g.add(lights.group);
    const screens = buildPassengerScreens(THREE, mats, { L: sideLen });
    screens.group.position.set(sideCx, H - 0.78, 0);
    g.add(screens.group);
    return { group: g, pack };
  }

  const brandPacks = Object.freeze({
    mercedes_tourismo: Object.freeze({
      label: 'Mercedes-Benz Tourismo',
      nose: buildFrontNose, cockpit: buildCockpit, engine: buildEngineOM470,
      engineLabel: 'OM 470 · 10.7 L I6', wheelR: 0.52175, wheelLabel: '295/80 R 22.5',
      exhaustNote: 0.85, fuelSide: 1, rearKey: 'mercedes', roofKey: 'mercedes',
      chassis: buildMercedesChassis, lamps: buildHeadlampModule,
      mirrors: buildMercedesMirrors, windscreen: buildMercedesWindscreen,
      chassisLabel: 'M/3 visual chassis study · front / drive / tag · geometry unverified',
      lampsLabel: 'Chrome-bezel headlamp module', mirrorsLabel: 'Low-mount mirror arms',
      windscreenLabel: 'Illustrative vertically split curved windscreen'
    }),
    scania_touring: Object.freeze({
      label: 'Scania Touring HD',
      nose: buildScaniaNose, cockpit: buildScaniaCockpit, engine: buildDC13,
      engineLabel: 'DC13 · 13.0 L I6', wheelR: 0.538, wheelLabel: '315/80 R 22.5',
      exhaustNote: 0.70, fuelSide: 1, rearKey: 'scania', roofKey: 'scania',
      roofHorns: true,
      chassis: buildScaniaChassis, lamps: buildScaniaLampModule,
      mirrors: buildScaniaMirrors, windscreen: buildScaniaWindscreen,
      chassisLabel: 'Chassis · AM700D IFS + rear-steer tag (6x2*4)',
      lampsLabel: 'Xenon headlamp module', mirrorsLabel: 'High-mount mirror arms',
      windscreenLabel: 'Divided two-piece windscreen'
    }),
    man_lions_coach: Object.freeze({
      label: "MAN Lion's Coach",
      nose: buildManNose, cockpit: buildManCockpit, engine: buildD2676,
      engineLabel: 'D2676 LOH · 12.4 L I6', wheelR: 0.522, wheelLabel: '295/80 R 22.5',
      exhaustNote: 0.76, fuelSide: -1, rearKey: 'man', roofKey: 'man',
      chassis: buildManChassis, lamps: buildManLampModule,
      mirrors: buildManMirrors, windscreen: buildManWindscreen,
      chassisLabel: 'Chassis · beam front axle + air drive axle + steered tag (6x2*4)',
      lampsLabel: 'Full-LED headlamp module', mirrorsLabel: 'Angular mirror arms',
      windscreenLabel: 'Divided two-piece windscreen'
    })
  });

  function brandShowroomKit(THREE, casing) {
    const pack = brandPacks[casing];
    if (!pack) return Object.freeze([]);
    const items = [
      { id: 'brand_fascia', label: pack.label + ' — front fascia', caption: pack.fasciaCaption || pack.label + ' front mask', build: (m, d) => pack.nose(THREE, m, d).group },
      { id: 'brand_cockpit', label: pack.label + ' — driver deck', caption: pack.cockpitCaption || pack.label + ' cockpit', build: (m, d) => pack.cockpit(THREE, m, d).group },
      { id: 'brand_engine', label: pack.engineLabel, caption: pack.engineCaption || pack.engineLabel + ' vertical rear-mount I6', build: (m) => pack.engine(THREE, m) },
      { id: 'brand_wheel', label: pack.label + ' — wheel', caption: pack.wheelLabel, build: (m) => buildWheel(THREE, m, { r: pack.wheelR }).group },
      { id: 'brand_underbody', label: pack.label + ' — underbody', caption: 'Ladder frame, fuel tank, batteries, air tanks, exhaust + SCR, driveshaft with U-joints', build: (m, d) => buildUnderbody(THREE, m, Object.assign({ L: 7.0, W: 2.55, wheelR: pack.wheelR, fuelSide: pack.fuelSide, exhaustSide: -pack.fuelSide }, d || {})).group }
    ];
    // Scania engineering set (slice 6): the manufactured part modules.
    if (pack.chassis) items.push({ id: 'brand_chassis', label: pack.label + ' — chassis', caption: pack.chassisLabel, build: (m, d) => pack.chassis(THREE, m, Object.assign({ L: casing === 'mercedes_tourismo' ? 13.115 : 8.0, W: 2.55, wheelR: pack.wheelR }, d || {})).group });
    if (pack.lamps) items.push({ id: 'brand_lamps', label: pack.label + ' — ' + pack.lampsLabel, caption: 'Twin bi-xenon projectors, LED DRL blade, indicator, levelling adjuster', build: (m) => pack.lamps(THREE, m) });
    if (pack.mirrors) items.push({ id: 'brand_mirrors', label: pack.label + ' — ' + pack.mirrorsLabel, caption: 'Curved stems, main + wide-angle glass, LED indicator strip', build: (m, d) => pack.mirrors(THREE, m, d).group });
    if (pack.windscreen) items.push({ id: 'brand_windscreen', label: pack.label + ' — ' + pack.windscreenLabel, caption: casing === 'mercedes_tourismo' ? 'Illustrative vertical split panes and seals; not verified OEM' : 'Two darkened panes, division beam, rubber seals, dark header band', build: (m, d) => pack.windscreen(THREE, m, d).group });
    return Object.freeze(items);
  }

  // -------------------------------------------------------------------------
  // Showroom kit — one display per manufactured part, each with its real
  // reference photo (served from /blueprints/parts/mercedes_tourismo/).
  // -------------------------------------------------------------------------
  function showroomKit(THREE) {
    const kit = [
      { id: 'front_fascia', label: 'Front fascia', caption: 'Illustrative vertical split glazing, chrome-bar grille, swept lamps — not verified OEM' , image: SHOWROOM_IMAGES.frontFascia,
        build: (m, d) => buildFrontNose(THREE, m, d).group },
      { id: 'door_assembly', label: 'Door assembly', caption: 'Plug door with full hardware — seal loop, guide rail, rocker drive, motor + gearbox, ECU, status light', image: SHOWROOM_IMAGES.sideOpen,
        build: (m) => buildDoorAssembly(THREE, m, {}).group },
      { id: 'cockpit_deck', label: 'Driver deck', caption: 'Two-spoke wheel with star hub, digital cluster, angled centre display', image: SHOWROOM_IMAGES.cockpit,
        build: (m, d) => buildCockpit(THREE, m, d).group },
      { id: 'passenger_seat', label: 'Passenger seat', caption: 'Visual passenger seat study · current M/3 configuration: 55 seats', image: SHOWROOM_IMAGES.saloon,
        build: (m) => buildSeat(THREE, m) },
      { id: 'wheel_tyre', label: 'Wheel & tyre', caption: '295/80 R 22.5 radial on polished 10-spoke alloy (1.0435 m rolling)', image: SHOWROOM_IMAGES.wheel,
        build: (m) => buildWheel(THREE, m, { r: 0.522 }).group },
      { id: 'engine_om470', label: 'OM 470 engine', caption: '10.7 L in-line six — 2,200 Nm @1,100 rpm, 335 kW @1,600 rpm (dyno-verified)', image: SHOWROOM_IMAGES.engine,
        build: (m) => buildEngineOM470(THREE, m) },
      { id: 'headlamp_module', label: 'Headlamp module', caption: 'Twin projectors + LED signature, aimed in the dark room (1.0% drop)', image: SHOWROOM_IMAGES.rearLamp,
        build: (m) => buildHeadlampModule(THREE, m) },
      { id: 'cooling_system', label: 'Cooling system', caption: 'Radiator cores + shroud — the dyno rejects the engine if cooling fails', image: SHOWROOM_IMAGES.engineBay,
        build: (m) => buildRadiatorPack(THREE, m) },
      { id: 'interior_lighting', label: 'Interior lighting kit', caption: 'Twin ceiling light lines (channel + LED + diffuser), per-row reading lights, driver dome, step lamp', image: SHOWROOM_IMAGES.saloon,
        build: (m, d) => buildInteriorLightingKit(THREE, m, Object.assign({ L: 9.5 }, d || {})).group },
      { id: 'passenger_screens', label: 'Passenger screens', caption: 'Drop-down ceiling monitors — bracket, housing, tilted face, IR audio pod', image: SHOWROOM_IMAGES.saloon,
        build: (m, d) => buildPassengerScreens(THREE, m, Object.assign({ L: 9.5 }, d || {})).group },
      { id: 'tourismo_chassis_study', label: 'M/3 chassis study', caption: 'Illustrative front / drive / trailing stations. Components and rails are not OEM. Photo is production context only.', image: SHOWROOM_IMAGES.production,
        build: (m, d) => buildMercedesChassis(THREE, m, d).group },
      { id: 'tourismo_split_screen_study', label: 'M/3 split windscreen study', caption: 'Two curved panes and vertical divider — visual concept, not verified OEM glazing.', image: SHOWROOM_IMAGES.frontFascia,
        build: (m, d) => buildMercedesWindscreen(THREE, m, d).group }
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
    buildSideMarkers,
    buildRoofHorns,
    buildWheel,
    buildPlugDoor,
    buildCockpit,
    buildSeat,
    buildEngineOM470,
    buildRadiatorPack,
    buildHeadlampModule,
    buildScaniaNose,
    buildManNose,
    buildScaniaCockpit,
    buildManCockpit,
    buildDC13,
    buildD2676,
    buildUnderbody,
    buildMercedesChassis,
    buildMercedesMirrors,
    buildMercedesWindscreen,
    buildDoorAssembly,
    buildInteriorLightingKit,
    buildPassengerScreens,
    buildManChassis,
    buildManLampModule,
    buildManMirrors,
    buildManWindscreen,
    buildScaniaChassis,
    buildScaniaLampModule,
    buildScaniaMirrors,
    buildScaniaWindscreen,
    buildTourismoFrameStudy,
    buildTourismoFloorStudy,
    buildTourismoWheelArchStudy,
    tourismoAxlePositions,
    buildBrandDisplayCoach,
    buildTourismoSideDetail,
    brandPacks,
    brandShowroomKit,
    showroomKit
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraVehicleParts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
