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

  const VC=(typeof module!=='undefined'&&module.exports)?require('./vehicle_color.js'):(root.AuraVehicleColor||{decodeVehiclePalette(){return 0;},setHexSrgb(c,h){if(c&&c.setHex)c.setHex(h);return c;}});
  // Small canvas texture helper (guarded for headless node tests).
  function canvasTex(w, h, draw) {
    if (!canTex()) return null;
    try {
      const cv = document.createElement('canvas');cv.width = w;cv.height = h;
      const ctx=cv.getContext('2d');if(!ctx)return null;
      draw(ctx,w,h);
      const t=new (root.THREE || globalThis.THREE).CanvasTexture(cv);
      t.encoding=(root.THREE || globalThis.THREE).sRGBEncoding;
      return t;
    } catch(e) { return null; }
  }

  // Rounded cushions/casings with actual softened geometry, not a shading-only
  // bevel. The original box envelope is preserved; all dimensions are artistic.
  function roundedPart(THREE,w,h,d,r,segments) {
    r=Math.min(r,w*0.49,h*0.49,d*0.49);
    const geo=new THREE.BoxGeometry(w,h,d,segments||6,segments||6,segments||6),p=geo.attributes.position,n=geo.attributes.normal;
    const core=new THREE.Vector3(w/2-r,h/2-r,d/2-r),v=new THREE.Vector3(),q=new THREE.Vector3(),normal=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      v.set(p.getX(i),p.getY(i),p.getZ(i));
      q.set(Math.max(-core.x,Math.min(core.x,v.x)),Math.max(-core.y,Math.min(core.y,v.y)),Math.max(-core.z,Math.min(core.z,v.z)));
      normal.copy(v).sub(q).normalize();v.copy(q).addScaledVector(normal,r);
      p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
    }
    geo.userData={roundedStudy:true};return geo;
  }

  // Polished three-point star badge (generic chrome geometry, 3 spokes + ring).
  function buildStarBadge(THREE, mat, radius) {
    return buildMercedesMark(THREE,mat,radius);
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
        tex.encoding = THREE.sRGBEncoding;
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
    // Deterministic procedural micrograin, original pixels (not a leather photo).
    const grainTex=makeTex((ctx,size)=>{
      ctx.fillStyle='#aaa';ctx.fillRect(0,0,size,size);
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const n=((x*73856093)^(y*19349663)^((x+y)*83492791))>>>0;
        const v=125+n%46;ctx.fillStyle='rgb('+v+','+v+','+v+')';ctx.fillRect(x,y,1,1);
      }
    },5,5);
    const floorTex=makeTex((ctx,size)=>{
      ctx.fillStyle='#766150';ctx.fillRect(0,0,size,size);
      for(let y=0;y<size;y+=3){ctx.fillStyle=y%2?'rgba(35,21,13,0.16)':'rgba(222,190,139,0.14)';ctx.fillRect((y*17)%13,y,size,1);}
    },3,2);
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
      leather: new THREE.MeshPhysicalMaterial({color:o.leather || 0x75452c,metalness:0,roughness:0.52,clearcoat:0.08,clearcoatRoughness:0.65}),
      cognac: new THREE.MeshPhysicalMaterial({color:0x583722,roughness:0.65,metalness:0,clearcoat:0.04}),
      leatherTrim: new THREE.MeshPhysicalMaterial({color:0x252225,metalness:0,roughness:0.58,clearcoat:0.06,clearcoatRoughness:0.70}),
      stitch: new THREE.LineBasicMaterial({color:0xc8ac88}),
      belt: new THREE.MeshStandardMaterial({color:0x191a1c,roughness:0.98}),
      lensClear: new THREE.MeshPhysicalMaterial({color:0xe2eff8,metalness:0,roughness:0.10,transparent:true,opacity:0.24,depthWrite:false,clearcoat:0.8}),
      seatFabric: new THREE.MeshStandardMaterial({ color: o.seat || 0x1e5f6e, roughness: 0.72 }),
      seatBolster: new THREE.MeshStandardMaterial({ color: 0x14202c, roughness: 0.62 }),
      piping: new THREE.MeshStandardMaterial({ color: 0xc23b4a, roughness: 0.5 }),
      floorFinish: new THREE.MeshStandardMaterial({color:0x655347,roughness:0.56,metalness:0}),
      warmTrim: new THREE.MeshStandardMaterial({color:0xa17a4e,roughness:0.44,metalness:0.28}),
      headliner: new THREE.MeshStandardMaterial({color:0xc3bdb0,roughness:0.92}),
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
    if(grainTex)for(const key of ['leather','leatherTrim']){m[key].bumpMap=grainTex;m[key].bumpScale=0.0006;}
    m.leather.userData.upholstery='leather-look study';m.leatherTrim.userData.upholstery='leather-look study';
    if (floorTex) m.floorFinish.map=floorTex;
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
    intake.position.set(xFront + 0.015, 0.375, 0);
    g.add(intake);
    // Number-plate recess (white plate, plate texture applied by the client).
    const plateBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.54), mats.dark);
    plateBack.position.set(xFront + 0.02, 0.672, 0);
    g.add(plateBack);

    // Mid fascia: grille field with chrome bar + centred star badge.
    const midY = 1.10;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.58, W * 0.95), mats.paint);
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
    grilleShape([[-W*0.33,0.088],[W*0.33,0.088],[W*0.31,0.030],[-W*0.31,0.030]],
      mats.chrome, xFront - 0.165, 'tourismoGrilleBlade');
    grilleShape([[-W*0.31,-0.028],[W*0.31,-0.028],[W*0.29,-0.086],[-W*0.29,-0.086]],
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
      const clearLens=new THREE.Mesh(new THREE.SphereGeometry(1,18,10),mats.lensClear||mats.glass);
      clearLens.scale.set(0.009,0.069,0.069);clearLens.position.set(xFront+0.079,0.99,z);clearLens.userData.type='fasciaProjectorLens';g.add(clearLens);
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
    const wipe=buildWiperSystem(THREE,mats,{W,xFront,baseY:wsBaseY+0.06});
    g.add(wipe.group);const wipers=wipe.wipers;
    for(const side of [-1,1]){
      const fog=new THREE.Mesh(new THREE.SphereGeometry(1,16,8),mats.lensClear||mats.glass);
      fog.scale.set(0.012,0.026,0.07);fog.position.set(xFront+0.062,0.64,side*W*0.42);fog.userData.type='fasciaFogLens';g.add(fog);
      studyBox(THREE,g,mats,'fasciaTowCover',[0.022,0.085,0.13],[xFront+0.016,0.53,side*0.52],'paint');
      const sensor=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.018,12),mats.dark);
      sensor.rotation.z=Math.PI/2;sensor.position.set(xFront+0.019,0.60,side*0.73);sensor.userData.type='fasciaSensorMarker';g.add(sensor);
    }
    studyBox(THREE,g,mats,'fasciaLowerLip',[0.08,0.035,W*0.89],[xFront-0.025,0.365,0],'dark');
    g.userData={type:'frontFinishStudy',visualOnly:true,sensorsFunctional:false};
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
    const valance = new THREE.Mesh(roundedPart(THREE,0.34,0.47,W*0.99,0.09), mats.dark);
    valance.position.set(xRear + 0.14, 0.585, 0);
    g.add(valance);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.52), mats.dark);
    plate.position.set(xRear - 0.022, 0.62, 0);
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
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.72), mats.fin);
        slat.position.set(0,-0.26+i*0.085,0);
        slat.rotation.z=0.12;
        louvre.add(slat);
      }
      louvre.position.set(xRear - 0.052, 1.62, 0);
      g.add(louvre);
      const louvreFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.86), mats.paint);
      louvreFrame.position.set(xRear + 0.10, 1.62, 0);
      g.add(louvreFrame);
    }
    if(b==='mercedes'){
      studyBox(THREE,g,mats,'rearVentShadow',[0.012,0.68,0.77],[xRear-0.018,1.62,0],'grilleDark');
      for(const y of [1.98,1.26])studyBox(THREE,g,mats,'rearHatchSeam',[0.012,0.012,W*0.70],[xRear-0.025,y,0],'rubber');
      studyBox(THREE,g,mats,'rearHatchLatch',[0.025,0.045,0.13],[xRear-0.04,1.92,0],'chrome');
      studyBox(THREE,g,mats,'rearHighBrakeStrip',[0.035,0.045,W*0.36],[xRear+0.19,H*0.73,0],'lampB');
      for(const side of [-1,1]){
        studyBox(THREE,g,mats,'rearReflector',[0.018,0.045,0.15],[xRear-0.006,0.43,side*W*0.38],'lampB');
        studyBox(THREE,g,mats,'rearPlateLamp',[0.025,0.018,0.07],[xRear-0.05,0.70,side*0.19],'lampDRL');
        for(let i=0;i<3;i++)studyBox(THREE,g,mats,'rearLensRib',[0.016,0.012,0.24],[xRear-0.04,0.88+i*0.06,side*W*0.335],'lensClear');
      }
      const upper=new THREE.Mesh(roundedPart(THREE,0.22,H*0.49,W*0.985,0.10),mats.paint);upper.position.set(xRear+0.44,H*0.73,0);upper.userData.type='rearUpperShell';g.add(upper);
      studyBox(THREE,g,mats,'rearRoofCap',[0.45,0.09,W*0.94],[xRear+0.29,H-0.08,0],'paint');
      g.userData={type:'rearFinishStudy',visualOnly:true,lightingValidated:false};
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
        const lamp = new THREE.Mesh(roundedPart(THREE,0.15,0.05,0.026,0.009), mats.amber);
        lamp.position.set(mx, 0.56, s * (W * 0.503));
        lamp.userData.type='amberSideMarker';g.add(lamp);
        studyBox(THREE,g,mats,'sideMarkerGasket',[0.18,0.075,0.02],[mx,0.56,s*(W*0.503-0.015)],'dark');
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
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(L * 0.72, 0.045, 0.06), mats.engineAlu);
      rail.position.set(-0.2, H + 0.115, side * W * 0.30);
      rail.userData.type = 'roofRail';
      g.add(rail);
    }
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, W * 0.62), mats.engineAlu);
      rib.position.set(-1.75 + i * 0.36, H + 0.185, 0);
      rib.userData.type = 'roofPodLouverRib';
      g.add(rib);
    }
    return { group: g, hatchX: 2.6 };
  }

  // -------------------------------------------------------------------------
  // Wheel assembly — radial-ply coach tyre (tread shoulders) on a polished
  // 8-hole heavy alloy with hub cap and valve stem (295/80 R 22.5 proportions).
  // -------------------------------------------------------------------------
  function buildWheel(THREE, mats, dims) {
    const r = (dims&&dims.r)||0.522, g=new THREE.Group();
    g.userData={type:'commercialWheelStudy',visualOnly:true,nominalRadiusM:r,loadedRadiusValidated:false};
    const bead=r*0.56;
    // Smooth heavy-tyre sidewall: swells to 0.145 half-width at mid radius and
    // narrows into the tread band (real 295/80 R22.5 section; the tyrePressure
    // bulge scale x1…1.165 renders it at 295–330 mm, never a balloon).
    const profile=[[bead,-0.105],[r*0.72,-0.145],[r*0.87,-0.140],[r*0.955,-0.122],[r,-0.105],[r*0.999,0],[r,0.105],[r*0.955,0.122],[r*0.87,0.140],[r*0.72,0.145],[bead,0.105],[bead,-0.105]];
    const tyre=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a,b)),48),mats.tyre);
    tyre.rotation.z=Math.PI/2;tyre.userData.type='hollowTyreCasing';g.add(tyre);
    // Polished mirror alloy — real Alcoa-style rim face (photo reference).
    const polished=mats.chrome.clone();polished.roughness=0.14;polished.metalness=0.95;
    // Concave 8-hole heavy alloy dish — outer radius r*0.585 is the Scania
    // rim-fit contract factor; big round holes at r*0.44 like the MAN photo.
    const rimShape=new THREE.Shape();rimShape.absarc(0,0,r*0.585,0,Math.PI*2,false);
    const bore=new THREE.Path();bore.absarc(0,0,r*0.15,0,Math.PI*2,true);rimShape.holes.push(bore);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,hole=new THREE.Path();hole.absarc(Math.cos(a)*r*0.44,Math.sin(a)*r*0.44,r*0.092,0,Math.PI*2,true);rimShape.holes.push(hole);
    }
    const dish=new THREE.Mesh(new THREE.ExtrudeGeometry(rimShape,{depth:0.035,bevelEnabled:false,steps:1,curveSegments:16}),polished);
    dish.rotation.y=Math.PI/2;dish.position.x=0.105;dish.userData={type:'ventilatedWheelDish',ventilationHoles:8,visualOnly:true};g.add(dish);
    // Bright rolled rim flanges right at the tyre bead (r*0.59 — the Scania
    // fit-code factor; these replace the bogus floating flange ring).
    for(const side of [-1,1]){
      const lip=new THREE.Mesh(new THREE.TorusGeometry(r*0.59,0.016,8,40),polished);lip.rotation.y=Math.PI/2;lip.position.x=side*0.155;lip.userData.type='wheelBeadLip';g.add(lip);
      const line=new THREE.Mesh(new THREE.TorusGeometry(r*0.86,0.0065,4,36),mats.rubber);line.rotation.y=Math.PI/2;line.position.x=side*0.1505;line.userData.type='tyreSidewallRib';g.add(line);
      const line2=new THREE.Mesh(new THREE.TorusGeometry(r*0.76,0.0055,4,36),mats.rubber);line2.rotation.y=Math.PI/2;line2.position.x=side*0.1505;line2.userData.type='tyreSidewallRib';g.add(line2);
    }
    // Vertical lateral lug cuts (2026-12-09 user pass: "tread details vertical,
    // not horizontal"). Drive-axle traction tyres read as lug blocks split by
    // deep transverse grooves — not horizontal circumferential rings. The four
    // tyreTreadGroove meshes keep their contract but now each carries five
    // vertical cut bars seated in the block gaps (20 lateral cuts total).
    for(let k=0;k<4;k++){
      const verts=[];
      for(let j=0;j<5;j++){
        const ang=(k*5+j+0.5)/20*Math.PI*2,ca=Math.cos(ang),sa=Math.sin(ang),R=r-0.0062;
        const hx=0.1075,hy=0.0021,hz=0.016;
        const corners=[[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,-hz],[-hx,hy,hz],[hx,-hy,-hz],[hx,-hy,hz],[hx,hy,-hz],[hx,hy,hz]];
        const faces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
        for(const f of faces)for(const t of [[f[0],f[1],f[2]],[f[0],f[2],f[3]]])for(const ci of t){const [x,y,z]=corners[ci];verts.push(x,y*ca-z*sa+ca*R,y*sa+z*ca+sa*R);}
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array((verts.length/3)*2),2));
      geo.computeVertexNormals();
      const groove=new THREE.Mesh(geo,mats.dark);groove.userData.type='tyreTreadGroove';g.add(groove);
    }
    // 20 shallow lug blocks — flush within 1 mm of the nominal radius (the
    // ground-contact pin forbids growing r) so the silhouette stays a clean
    // circle while the widened vertical gaps between blocks read as lateral
    // lug grooves head-on.
    for(let i=0;i<20;i++){const ang=i/20*Math.PI*2,tread=new THREE.Mesh(new THREE.BoxGeometry(0.215,0.005,0.108),mats.tyre);tread.name='tyre tread block — project pattern';tread.position.set(0,Math.cos(ang)*(r-0.0035),Math.sin(ang)*(r-0.0035));tread.rotation.x=ang;g.add(tread);}
    // Polished dome hub cap (MAN badge-dome shape) + rounded chrome nut caps
    // on the r*0.32 stud circle — the MAN Supreme wheel photo vocabulary.
    // The cap wall starts just outside the dish face (x 0.140) to avoid seams.
    const capProfile=[[0.001,0.246],[r*0.10,0.242],[r*0.155,0.230],[r*0.195,0.208],[r*0.212,0.180],[r*0.216,0.152],[r*0.216,0.142],[r*0.168,0.140],[r*0.168,0.10],[0.001,0.10]];
    const hub=new THREE.Mesh(new THREE.LatheGeometry(capProfile.map(([a,b])=>new THREE.Vector2(a,b)),20),polished);
    hub.rotation.z=-Math.PI/2;hub.name='wheel hub cap';hub.userData.type='wheelHubCap';g.add(hub);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,nut=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.038,0.062,6),polished);
      nut.rotation.z=Math.PI/2;nut.position.set(0.170,Math.cos(a)*r*0.32,Math.sin(a)*r*0.32);nut.name='wheel stud — project pattern';nut.userData.type='wheelNut';g.add(nut);
    }
    studyLink(THREE,g,mats.rubber,'wheelValve',[0.15,r*0.47,0],[0.20,r*0.50,0],0.009);
    return {group:g,hub};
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
  // wheel with star hub, hooded instrument study, angled generic centre
  // display, round vents, switch rows, sun visor band. `wheel` is the steer
  // group (rotate .rotation.x with steering input).
  // -------------------------------------------------------------------------
  function buildCockpit(THREE, mats, dims) {
    const W = dims.W;
    const g = new THREE.Group();g.name='Refined dashboard study';g.userData={type:'dashboardDetailStudy',visualOnly:true,interface:'original static display, not an OEM cockpit'};
    // Curved dash shelf: tube across the width, shallow depth, lower half
    // tucked into the knee panel.
    const deck=new THREE.Mesh(roundedPart(THREE,0.66,0.22,W*0.94,0.075),mats.dashTop);
    deck.position.set(0.02,0.20,0);deck.userData.type='dashboardSoftTouchCrown';g.add(deck);
    const knee=new THREE.Mesh(roundedPart(THREE,0.58,0.44,W*0.94,0.06),mats.dashLower);
    knee.position.set(-0.26,-0.15,0);g.add(knee);
    // Free-standing digital instrument cluster behind the wheel.
    const clusterCv = canvasTex(512, 192, (x) => {
      x.fillStyle = '#050b14'; x.fillRect(0, 0, 512, 192);
      x.strokeStyle = '#1464ff'; x.lineWidth = 6;
      x.beginPath(); x.arc(130, 96, 70, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(382, 96, 70, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#9fc6ff'; x.font = 'bold 40px ui-monospace, monospace'; x.textAlign = 'center';
      x.fillText('0', 130, 110); x.fillText('650', 382, 110);
      x.font = '16px ui-monospace, monospace';
      x.fillText('km/h', 130, 140); x.fillText('r/min', 382, 140);
      x.fillStyle='#e4bb70';x.font='12px system-ui';x.fillText('STATIC DISPLAY STUDY',256,180);
    });
    const clusterMat = clusterCv
      ? new THREE.MeshBasicMaterial({ map: clusterCv })
      : mats.screen;
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.30, 0.62), mats.dark);
    const clusterFace=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.30),clusterMat);clusterFace.rotation.y=Math.PI/2;clusterFace.position.x=0.026;cluster.add(clusterFace);cluster.userData.type='staticInstrumentDisplay';
    cluster.position.set(0.42, 0.34, 0.14);
    cluster.rotation.z = -0.10;
    g.add(cluster);
    // Surround and brow are separate shapes so the display is not a glowing box.
    const surround=new THREE.Mesh(roundedPart(THREE,0.06,0.36,0.70,0.025),mats.dark);
    surround.position.set(0.405,0.34,0.14);surround.userData.type='instrumentSurround';g.add(surround);
    const brow=new THREE.Mesh(roundedPart(THREE,0.22,0.055,0.76,0.02),mats.dashTop);
    brow.position.set(0.48,0.54,0.14);brow.userData.type='instrumentAntiGlareBrow';g.add(brow);
    // Original generic centre display, not a claimed MBUX/Basic/Comfort variant.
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
    const mbux = new THREE.Mesh(roundedPart(THREE,0.06,0.36,0.54,0.02), mats.dark);
    const centreFace=new THREE.Mesh(new THREE.PlaneGeometry(0.50,0.30),mbuxMat);centreFace.rotation.y=Math.PI/2;centreFace.position.x=0.031;mbux.add(centreFace);mbux.userData.type='genericCentreDisplay';
    mbux.position.set(0.38, 0.43, 0.70);
    mbux.rotation.y = -0.28;
    g.add(mbux);
    // Round face vents + switch rows.
    for (const s of [-1, 1]) {
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14), mats.dark);
      vent.rotation.z = Math.PI / 2;
      vent.position.set(0.30, 0.16, s * (W * 0.34));
      g.add(vent);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(0.085,0.008,8,20),mats.alloy);ring.rotation.y=Math.PI/2;ring.position.set(0.334,0.16,s*(W*0.34));g.add(ring);
      for(let j=0;j<4;j++){
        const slat=new THREE.Mesh(new THREE.BoxGeometry(0.012,0.008,0.125),mats.dashLower);
        slat.position.set(0.338,0.115+j*0.028,s*(W*0.34));slat.userData.type='dashboardVentVane';g.add(slat);
      }
    }
    // Climate knobs, hazard key and two USB recesses; not functional controls.
    for(let j=0;j<3;j++){
      const knob=new THREE.Mesh(new THREE.CylinderGeometry(0.027,0.03,0.026,18),mats.dark);
      knob.rotation.z=Math.PI/2;knob.position.set(0.38,0.17,0.60+j*0.085);knob.userData.type='dashboardClimateKnob';g.add(knob);
      const tick=new THREE.Mesh(new THREE.BoxGeometry(0.006,0.012,0.003),mats.alloy);tick.position.set(0.396,0.185,0.60+j*0.085);g.add(tick);
    }
    const hazard=new THREE.Mesh(roundedPart(THREE,0.025,0.045,0.045,0.006),mats.piping);hazard.position.set(0.235,0.02,0.08);hazard.userData.type='dashboardHazardKey';g.add(hazard);
    for(const z of [0.56,0.61]){const usb=new THREE.Mesh(new THREE.BoxGeometry(0.012,0.012,0.028),mats.dark);usb.position.set(0.38,0.08,z+0.40);usb.userData.type='dashboardUsbRecess';g.add(usb);}
    const glove=new THREE.Mesh(roundedPart(THREE,0.016,0.25,0.38,0.006),mats.dark);glove.position.set(0.037,-0.13,-0.70);glove.userData.type='dashboardStorageFront';g.add(glove);
    const latch=new THREE.Mesh(roundedPart(THREE,0.025,0.025,0.08,0.008),mats.alloy);latch.position.set(0.052,-0.06,-0.70);g.add(latch);
    for (let i = 0; i < 5; i++) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), mats.dark);
      sw.position.set(0.24, 0.02, -0.30 + i * 0.07);
      g.add(sw);
    }
    // Two-spoke steering wheel + star hub (steer group pivots on x).
    const wheel = new THREE.Group();
    wheel.position.set(0.62, 0.30, 0.14);
    wheel.rotation.set(0,Math.PI/2,0.35,'ZYX'); // study rim faces the driver (+x), not sideways
    const rimT = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.0325, 12, 32), mats.leatherTrim);
    rimT.userData={type:'steeringRimLeatherWrap',upholstery:'leather-look study'};
    wheel.add(rimT);
    for(const dz of [-0.0205,0.0205]){const seam=new THREE.Mesh(new THREE.TorusGeometry(0.235,0.0032,6,36),mats.cognac);seam.position.set(0,0,dz);seam.userData.type='steeringRimStitchSeam';wheel.add(seam);}
    wheel.add(rimT);
    for (const a of [0.9, -0.9]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.18, 0.035), mats.dark);
      spoke.rotation.z = a;
      spoke.position.set(Math.sin(a) * 0.13, -Math.cos(a) * 0.13, 0);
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
    visor.position.set(0.52, 0.66, 0);visor.userData.type='dashboardSunVisor';
    g.add(visor);
    // MirrorCam A-pillar monitors (researched option: 15-inch displays on
    // the cabin A-pillars replacing the exterior mirror glass).
    for (const side of [-1, 1]) {
      const mon = new THREE.Mesh(roundedPart(THREE, 0.035, 0.22, 0.145, 0.012), mats.dark);
      mon.position.set(0.50, 0.52, side * (W * 0.36));
      mon.rotation.y = side * -0.30;
      mon.userData.type = 'mirrorCamMonitor';
      const feed = canvasTex(128, 80, (x) => {
        x.fillStyle = '#0a1116'; x.fillRect(0, 0, 128, 80);
        const sky = x.createLinearGradient(0, 0, 0, 80);
        sky.addColorStop(0, '#27414e'); sky.addColorStop(1, '#101b21');
        x.fillStyle = sky; x.fillRect(0, 0, 128, 80);
        x.strokeStyle = '#d8c98a'; x.lineWidth = 2;
        x.beginPath(); x.moveTo(16, 76); x.lineTo(52, 22); x.stroke();
        x.beginPath(); x.moveTo(112, 76); x.lineTo(76, 22); x.stroke();
        x.fillStyle = '#9fd8bd'; x.font = '9px system-ui';
        x.fillText('MirrorCam', 6, 12);
      });
      if (feed) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.20), new THREE.MeshBasicMaterial({ map: feed }));
        f.rotation.y = Math.PI / 2 + side * -0.30;
        f.position.set(0.521, 0.52, side * (W * 0.36) + side * 0.012);
        g.add(f);
      }
      g.add(mon);
    }
    // Tell-tale lamp row above the instrument surround (ISO 2575 discs;
    // the live cluster face carries the active states).
    for (let i = 0; i < 7; i++) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 10), mats.piping);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0.465, 0.505, -0.14 + i * 0.047);
      lamp.userData.type = 'clusterTellTale';
      g.add(lamp);
    }
    // GO 250-8 column-shifter program readout (R-N-D + E/C/M).
    const shiftCv = canvasTex(96, 64, (x) => {
      x.fillStyle = '#050b14'; x.fillRect(0, 0, 96, 64);
      x.fillStyle = '#d2b578'; x.font = 'bold 26px ui-monospace, monospace';
      x.fillText('R N D', 10, 28);
      x.fillStyle = '#7fd39b'; x.font = 'bold 22px ui-monospace, monospace';
      x.fillText('E C M', 10, 56);
    });
    if (shiftCv) {
      const readout = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 0.07), new THREE.MeshBasicMaterial({ map: shiftCv }));
      readout.rotation.y = Math.PI / 2;
      readout.position.set(0.375, 0.155, 0.225);
      readout.userData.type = 'columnShifterReadout';
      g.add(readout);
    }
    // Steering column + stalks + GO 250-8 automatic selector lever (MB).
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 10), mats.dark);
    col.rotation.z = Math.PI / 2;
    col.position.set(0.44, 0.22, 0.14);
    g.add(col);
    const stalkL = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.19, 8), mats.dark);
    stalkL.rotation.x = Math.PI / 2.6;
    stalkL.position.set(0.46, 0.26, 0.02);
    g.add(stalkL);
    const stalkR = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), mats.dark);
    stalkR.rotation.x = Math.PI / 2.6;
    stalkR.position.set(0.46, 0.26, 0.26);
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
    // Supplied cockpit photo: grouped left controls, cup recess and wheel keys.
    studyBox(THREE,g,mats,'driverSideConsole',[0.68,0.23,0.20],[0.23,-0.13,0.95],'dashLower');
    for(let row=0;row<2;row++)for(let i=0;i<5;i++){
      studyBox(THREE,g,mats,'driverConsoleSwitch',[0.048,0.018,0.05],[0.02+i*0.08,0,0.91+row*0.075],'dark');
    }
    const cup=new THREE.Mesh(new THREE.TorusGeometry(0.065,0.012,8,20),mats.engineAlu);
    cup.rotation.x=Math.PI/2;cup.position.set(0.49,0.002,0.95);cup.userData.type='driverCupRim';g.add(cup);
    const well=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,0.03,16),mats.dark);
    well.position.set(0.49,-0.01,0.95);g.add(well);
    for(const side of [-1,1])for(let i=0;i<3;i++){
      studyBox(THREE,wheel,mats,'wheelMultifunctionKey',[0.018,0.022,0.012],[side*(0.10+i*0.022),-0.10,0.024],'engineAlu');
    }
    g.userData.sampleReferences=['parts/mercedes_tourismo/mercedes-benz-tourismo-coach-cockpit-dri-1.jpg'];
    studyBox(THREE,g,mats,'dashboardDecorInlay',[0.022,0.035,W*0.82],[0.356,0.12,0],'warmTrim');
    for(const side of [-1,1])studyBox(THREE,wheel,mats,'steeringThumbGrip',[0.055,0.10,0.04],[side*0.20,0.015,0],'leatherTrim');
    studyLink(THREE,g,mats.dark,'driverPedalStem',[0.43,-0.38,0.06],[0.60,-0.54,0.06],0.018);
    studyBox(THREE,g,mats,'driverPedalPad',[0.12,0.02,0.075],[0.61,-0.54,0.06],'rubber');
    return { group: g, wheel };
  }

  // -------------------------------------------------------------------------
  // Passenger seat (hero assembly) — shaped squab/backrest with bolsters,
  // headrest, piping trim, folding armrests, footrest, steel pedestal rails.
  // -------------------------------------------------------------------------
  function buildSeat(THREE, mats, options) {
    const g=new THREE.Group();g.name='Leather passenger seat study';
    g.userData={type:'leatherSeatStudy',visualOnly:true,upholstery:'cognac leather-look',layoutUnchanged:true};
    const leather=mats.leather||mats.seatFabric,trim=mats.leatherTrim||mats.seatBolster;
    function pad(w,h,d,r,x,y,z,mat,type){
      const mesh=new THREE.Mesh(roundedPart(THREE,w,h,d,r,options?.segments),mat);
      mesh.position.set(x,y,z);mesh.userData={type,visualOnly:true};g.add(mesh);return mesh;
    }
    pad(0.16,0.24,0.20,0.025,0,0.12,0,mats.engineBlock,'seatPedestal');
    for(const side of [-1,1])pad(0.42,0.04,0.05,0.01,0,0.03,side*0.14,mats.engineAlu,'seatRail');
    pad(0.46,0.14,0.42,0.055,0.02,0.30,0,leather,'leatherCushion');
    for(const side of [-1,1]){
      pad(0.42,0.10,0.065,0.03,0.02,0.34,side*0.20,trim,'seatCushionBolster');
      const bolster=pad(0.09,0.59,0.065,0.03,-0.13,0.65,side*0.18,trim,'seatBackBolster');bolster.rotation.z=0.10;
    }
    const back=pad(0.12,0.64,0.35,0.045,-0.17,0.65,0,leather,'leatherBackrest');back.rotation.z=0.10;
    pad(0.13,0.20,0.32,0.052,-0.215,1.02,0,leather,'leatherHeadrest');
    for(const side of [-1,1]){
      const wing=pad(0.12,0.16,0.065,0.03,-0.19,1.02,side*0.17,trim,'seatHeadrestWing');wing.rotation.y=side*0.25;
      pad(0.30,0.065,0.06,0.025,0,0.49,side*0.24,trim,'leatherArmrest');
      pad(0.04,0.16,0.04,0.012,-0.10,0.40,side*0.24,mats.engineBlock,'seatArmSupport');
      const hinge=new THREE.Mesh(new THREE.CylinderGeometry(0.038,0.038,0.025,16),mats.dark);hinge.rotation.x=Math.PI/2;hinge.position.set(-0.16,0.30,side*0.235);hinge.userData.type='seatReclineHinge';g.add(hinge);
    }
    pad(0.12,0.035,0.34,0.01,0.16,0.10,0,mats.rubber,'seatFootrest');
    // Folded tray and magazine pocket are visual conveniences, not mechanisms.
    pad(0.035,0.25,0.31,0.015,-0.265,0.68,0,mats.dashLower,'seatBackTray');
    pad(0.04,0.17,0.30,0.018,-0.25,0.43,0,trim,'seatMagazinePocket');
    // Stitched panel boundaries are batched into one LineSegments object.
    const stitches=[];
    function seam(a,b){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),len=va.distanceTo(vb),n=Math.ceil(len/0.018);
      for(let i=0;i<n;i++){const u=va.clone().lerp(vb,i/n),v=va.clone().lerp(vb,Math.min(1,(i+0.5)/n));stitches.push(...u.toArray(),...v.toArray());}}
    for(const z of [-0.135,0.135]){seam([-0.087,0.42,z],[-0.14,0.91,z]);seam([-0.12,0.378,z],[0.19,0.378,z]);}
    seam([-0.14,0.91,-0.135],[-0.14,0.91,0.135]);seam([-0.142,1.045,-0.11],[-0.142,1.045,0.11]);
    const stitchGeo=new THREE.BufferGeometry();stitchGeo.setAttribute('position',new THREE.Float32BufferAttribute(stitches,3));
    const thread=new THREE.LineSegments(stitchGeo,mats.stitch||mats.piping);thread.userData.type='seatPanelStitching';g.add(thread);
    // A static diagonal shoulder ribbon and lap ribbon; anchorage performance
    // and routing are unknown. This is explicitly not a restraint design.
    const beltGeo=new THREE.BufferGeometry();beltGeo.setAttribute('position',new THREE.Float32BufferAttribute([
      -0.113,0.92,0.14,-0.113,0.92,0.18,-0.06,0.40,-0.15,
      -0.113,0.92,0.18,-0.06,0.40,-0.11,-0.06,0.40,-0.15],3));beltGeo.computeVertexNormals();
    const beltMat=(mats.belt||mats.rubber).clone();beltMat.side=THREE.DoubleSide;
    const belt=new THREE.Mesh(beltGeo,beltMat);belt.userData={type:'seatShoulderBeltStudy',visualOnly:true};g.add(belt);
    pad(0.055,0.018,0.35,0.007,0.02,0.39,0,beltMat,'seatLapBeltStudy');
    pad(0.055,0.045,0.04,0.01,0.05,0.40,-0.20,mats.dark,'seatBuckle');
    pad(0.025,0.012,0.03,0.004,0.05,0.425,-0.20,mats.piping,'seatBuckleRelease');
    // Teal/red contrast in supplied sample 10; original leather-look construction retained.
    const insert=mats.leather.clone();insert.color.setHex(0x206571);
    for(const type of ['leatherCushion','leatherBackrest','leatherHeadrest'])g.traverse(o=>{if(o.userData.type===type)o.material=insert;});
    for(const z of [-0.155,0.155])studyLink(THREE,g,mats.piping,'seatContrastPiping',[-0.087,0.42,z],[-0.14,0.91,z],0.004);
    g.userData.sampleReferences=['10_mercedes_tourismo_teal_red_piping_seats.jpg'];
    g.userData.upholstery='teal leather-look inserts, dark bolsters, red piping';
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
    g.name='Inline-six external engine study';g.userData={type:'engineExternalStudy',visualOnly:true,accessoryRoutingValidated:false};
    studyBox(THREE,g,mats,'engineSump',[0.85,0.18,0.42],[0,0.04,0],'engineBlock');
    studyLink(THREE,g,mats.engineAlu,'engineFuelRail',[-0.43,0.72,-0.27],[0.45,0.72,-0.27],0.023);
    for(let i=0;i<6;i++){
      const x=-0.42+i*0.168;
      studyLink(THREE,g,mats.copper,'engineInjectorLine',[x,0.72,-0.27],[x,0.80,-0.12],0.009);
      studyBox(THREE,g,mats,'engineCoverFastener',[0.02,0.02,0.02],[x,0.90,-0.11],'dark');
    }
    for(const [y,z,radius] of [[0.24,0,0.13],[0.57,-0.18,0.075],[0.53,0.21,0.09]]){
      const pulley=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,0.045,20),mats.dark);pulley.rotation.z=Math.PI/2;pulley.position.set(-0.59,y,z);pulley.userData.type='engineAccessoryPulley';g.add(pulley);
    }
    const beltPoints=[[-0.62,0.24,-0.13],[-0.62,0.61,-0.23],[-0.62,0.62,0.25],[-0.62,0.24,0.13],[-0.62,0.24,-0.13]];
    for(let i=0;i<4;i++)studyLink(THREE,g,mats.rubber,'engineBeltSpan',beltPoints[i],beltPoints[i+1],0.012);
    for(const x of [-0.18,0.09]){
      const filter=new THREE.Mesh(new THREE.CylinderGeometry(0.065,0.065,0.24,16),mats.engineAlu);filter.position.set(x,0.31,-0.34);filter.userData.type='engineFilterCanister';g.add(filter);
    }
    for(const side of [-1,1])for(const x of [-0.38,0.4])studyBox(THREE,g,mats,'engineIsolatedFoot',[0.15,0.075,0.18],[x,0.12,side*0.32],'rubber');
    return g;
  }

  // Cooling pack — two radiator cores + intercooler with fin texture.
  // Original sample-informed detail helpers; dimensions are illustrative.
  function studyBox(THREE, group, mats, type, size, at, material) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),mats[material]);
    mesh.position.set(...at);mesh.userData={type,visualOnly:true};group.add(mesh);return mesh;
  }
  function studyLink(THREE, group, material, type, a, b, radius) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),8),material);
    mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    mesh.userData={type,visualOnly:true};group.add(mesh);return mesh;
  }

  // Collapse only the added static rack details, keeping draw calls bounded.
  // Semantic counts remain available for inspection/tests on the parent group.
  function batchStudyDetails(THREE, group, from) {
    const buckets=new Map(),counts={};
    for(const mesh of group.children.slice(from)){
      counts[mesh.userData.type]=(counts[mesh.userData.type]||0)+1;
      mesh.updateMatrix();const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrix);
      if(!buckets.has(mesh.material))buckets.set(mesh.material,[]);buckets.get(mesh.material).push(geo);
      group.remove(mesh);mesh.geometry.dispose();
    }
    for(const [material,geos] of buckets){
      const geo=new THREE.BufferGeometry();
      for(const key of ['position','normal','uv']){
        const size=geos[0].attributes[key].itemSize,total=geos.reduce((n,g)=>n+g.attributes[key].array.length,0),arr=new Float32Array(total);let offset=0;
        for(const part of geos){arr.set(part.attributes[key].array,offset);offset+=part.attributes[key].array.length;}
        geo.setAttribute(key,new THREE.Float32BufferAttribute(arr,size));
      }
      const mesh=new THREE.Mesh(geo,material);mesh.userData={type:'batchedSaloonDetail',visualOnly:true};group.add(mesh);
      for(const part of geos)part.dispose();
    }
    group.userData.detailCounts=counts;
  }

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
    g.name='Cooling pack construction study';g.userData={type:'coolingDetailStudy',visualOnly:true,thermalValidated:false};
    // An open ring replaces the solid plate that concealed the fan.
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.39,0.035,8,32),mats.engineBlock);
    ring.rotation.y=Math.PI/2;ring.position.set(-0.12,0.18,0);ring.userData.type='coolingFanShroud';g.add(ring);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.085,0.10,16),mats.engineAlu);
    hub.rotation.z=Math.PI/2;hub.position.set(-0.15,0.18,0);hub.userData.type='coolingFanHub';g.add(hub);
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9,blade=studyBox(THREE,g,mats,'coolingFanBlade',[0.035,0.26,0.095],[-0.15,0.18+Math.cos(a)*0.22,Math.sin(a)*0.22],'dark');
      blade.rotation.x=a;blade.rotation.y=0.22;
    }
    for(const z of [-0.47,0.47])studyBox(THREE,g,mats,'coolingEndTank',[0.14,0.98,0.065],[0,0.18,z],'engineBlock');
    for(const y of [-0.27,0.63]){
      studyLink(THREE,g,mats.rubber,'coolantHose',[-0.03,y,0.47],[-0.28,y,0.58],0.032);
      studyLink(THREE,g,mats.chrome,'coolantHoseClamp',[-0.05,y,0.48],[-0.075,y,0.49],0.036);
      for(const z of [-0.44,0.44])studyBox(THREE,g,mats,'coolingMount',[0.12,0.055,0.10],[-0.05,y,z],'rubber');
    }
    return g;
  }

  // Single headlamp module (showroom close-up): casing, two projectors, LED
  // signature strip, indicator lens.
  function buildHeadlampModule(THREE, mats) {
    const g=new THREE.Group();g.name='Detailed headlamp module study';
    g.userData={type:'headlampDetailStudy',visualOnly:true,opticsValidated:false,reference:'generic modular construction, not an OEM lamp'};
    function box(w,h,d,x,y,z,mat,type){const m=new THREE.Mesh(roundedPart(THREE,w,h,d,0.012),mat);m.position.set(x,y,z);m.userData.type=type;g.add(m);return m;}
    box(0.24,0.35,0.72,-0.045,0.20,0,mats.dark,'headlampHousing');
    // Separate chrome reflector surfaces, source discs and convex clear lenses.
    for(const z of [-0.18,0.16]){
      const bowl=new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.025,0),new THREE.Vector2(0.05,0.025),new THREE.Vector2(0.073,0.06),new THREE.Vector2(0.088,0.10)],24),mats.chrome);
      bowl.material=mats.chrome.clone();bowl.material.side=THREE.DoubleSide;
      bowl.rotation.z=-Math.PI/2;bowl.position.set(0.065,0.21,z);bowl.userData.type='lampReflectorBowl';g.add(bowl);
      const source=new THREE.Mesh(new THREE.CylinderGeometry(0.043,0.043,0.012,20),mats.lampH);source.rotation.z=Math.PI/2;source.position.set(0.14,0.21,z);source.userData.type='lampSourceDisc';g.add(source);
      const lens=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),mats.lensClear||mats.glass);lens.scale.set(0.014,0.077,0.077);lens.position.set(0.173,0.21,z);lens.userData.type='headlampConvexLens';g.add(lens);
      const bezel=new THREE.Mesh(new THREE.TorusGeometry(0.093,0.012,8,24),mats.chrome);bezel.rotation.y=Math.PI/2;bezel.position.set(0.17,0.21,z);g.add(bezel);
    }
    // The visual shield only indicates different optical functions; no beam
    // cutoff, handedness, thermal or type-approval behaviour is simulated.
    box(0.008,0.018,0.12,0.15,0.18,-0.18,mats.dark,'headlampIllustrativeShield');
    const coverMat=(mats.lensClear||mats.glass).clone();coverMat.opacity=0.10;
    box(0.14,0.36,0.69,0.145,0.20,0,coverMat,'headlampOuterCover');
    for(const y of [0.025,0.375])box(0.13,0.014,0.70,0.14,y,0,mats.rubber,'headlampCoverGasket');
    for(const z of [-0.347,0.347])box(0.13,0.35,0.014,0.14,0.20,z,mats.rubber,'headlampCoverGasket');
    for(let i=0;i<7;i++)box(0.12,0.23,0.012,-0.21,0.20,-0.27+i*0.09,mats.engineAlu,'headlampHeatSinkFin');
    for(const z of [-0.39,0.39]){
      box(0.10,0.055,0.07,-0.06,0.10,z,mats.dark,'headlampMountTab');
      const screw=new THREE.Mesh(new THREE.CylinderGeometry(0.011,0.011,0.018,6),mats.engineAlu);screw.rotation.z=Math.PI/2;screw.position.set(0,0.10,z);g.add(screw);
    }
    box(0.06,0.045,0.09,-0.21,0.10,0.23,mats.rubber,'headlampConnector');
    for(const z of [0.21,0.25])box(0.025,0.008,0.008,-0.25,0.10,z,mats.copper,'headlampConnectorPin');
    box(0.025,0.04,0.57,0.14,0.36,0,mats.dark,'headlampDrlChannel');
    for(let i=0;i<6;i++)box(0.012,0.022,0.072,0.16,0.36,-0.23+i*0.092,mats.lampDRL,'headlampDrlSegment');
    box(0.025,0.045,0.12,0.15,0.065,-0.22,mats.amber,'headlampAmberIndicator');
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
  // Functional handles expose only display poses; no mechanical sweep/fit validation.
  function buildWiperSystem(THREE,mats,opts) {
    const o=opts||{},W=o.W||2.55,x=o.xFront||0,base=o.baseY==null?0:o.baseY;
    const group=new THREE.Group(),wipers=[];group.userData={type:'wiperAssemblyStudy',visualOnly:true,sweepValidated:false};
    for(const side of [-1,1]){
      const pivot=new THREE.Group();pivot.position.set(x-0.28,base,side*W*0.19);pivot.userData={type:'wiperPivot',visualOnly:true};group.add(pivot);wipers.push(pivot);
      studyLink(THREE,pivot,mats.engineAlu,'wiperSpindle',[-0.03,0,0],[0.03,0,0],0.033);
      studyLink(THREE,pivot,mats.dark,'wiperArm',[0.015,0.02,0],[-0.045,0.42,side*0.16],0.014);
      studyLink(THREE,pivot,mats.engineAlu,'wiperLink',[-0.005,0.02,side*0.035],[-0.06,0.40,side*0.19],0.007);
      studyLink(THREE,pivot,mats.dark,'wiperBladeCarrier',[-0.04,0.30,side*0.16],[-0.15,0.93,side*0.19],0.018);
      studyLink(THREE,pivot,mats.rubber,'wiperRubberEdge',[-0.025,0.30,side*0.16],[-0.135,0.93,side*0.19],0.006);
      studyBox(THREE,pivot,mats,'wiperWasherNozzle',[0.025,0.02,0.035],[0.03,0.04,side*0.07],'dark');
    }
    return {group,wipers};
  }

  function buildLuggageBay(THREE,mats,opts) {
    const o=opts||{},length=o.L||3.2,width=o.W||2.1,height=0.68,group=new THREE.Group(),hatches=[];
    group.name='Lower luggage compartment cutaway';group.userData={type:'lowerLuggageStudy',visualOnly:true,capacityValidated:false,placement:'below passenger deck'};
    studyBox(THREE,group,mats,'luggageFloor',[length,0.055,width],[0,0.028,0],'rubber');
    studyBox(THREE,group,mats,'luggageCeiling',[length,0.04,width],[0,height+0.02,0],'engineBlock');
    for(const x of [-length/2,length/2])studyBox(THREE,group,mats,'luggageBulkhead',[0.035,height,width],[x,height/2,0],'engineAlu');
    for(const side of [-1,1]){
      studyBox(THREE,group,mats,'luggageThreshold',[length,0.045,0.06],[0,0.065,side*width/2],'engineAlu');
      const pivot=new THREE.Group();pivot.position.set(0,height,side*(width/2+0.025));pivot.rotation.x=-side*2.10;
      pivot.userData={type:'luggageHatch',side,openAngle:-side*2.10,visualOnly:true};group.add(pivot);hatches.push(pivot);
      studyBox(THREE,pivot,mats,'luggageHatchSkin',[length-0.08,height-0.04,0.035],[0,-height/2,0],'paint');
      studyBox(THREE,pivot,mats,'luggageHatchSeal',[length-0.13,height-0.09,0.015],[0,-height/2,-side*0.03],'dark');
      studyBox(THREE,pivot,mats,'luggageHatchHandle',[0.18,0.035,0.045],[0,-height+0.12,side*0.03],'chrome');
      for(const x of [-length*0.36,length*0.36])studyLink(THREE,group,mats.engineAlu,'luggageLatchStriker',[x,0.11,side*width/2],[x,0.17,side*width/2],0.013);
      studyBox(THREE,group,mats,'luggageCompartmentLamp',[0.20,0.025,0.04],[0,height-0.04,side*(width/2-0.1)],'lampDRL');
    }
    for(const x of [-length*0.3,0,length*0.3])for(const side of [-1,1]){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(0.026,0.006,6,12),mats.chrome);ring.rotation.x=Math.PI/2;ring.position.set(x,0.065,side*width*0.35);ring.userData.type='luggageTieRing';group.add(ring);
    }
    return {group,hatches};
  }

  function buildTransmissionStudy(THREE,mats) {
    const group=new THREE.Group();group.userData={type:'transmissionExternalStudy',visualOnly:true,internalsModelled:false,fitValidated:false};
    studyBox(THREE,group,mats,'gearboxCase',[0.78,0.38,0.40],[0,0.28,0],'engineAlu');
    for(let i=0;i<7;i++)studyBox(THREE,group,mats,'gearboxCaseRib',[0.025,0.42,0.44],[-0.30+i*0.10,0.28,0],'engineBlock');
    const bell=new THREE.Mesh(new THREE.CylinderGeometry(0.23,0.30,0.25,24),mats.engineAlu);bell.rotation.z=Math.PI/2;bell.position.set(0.49,0.28,0);bell.userData.type='gearboxBellHousing';group.add(bell);
    studyLink(THREE,group,mats.engineAlu,'gearboxOutputShaft',[-0.65,0.28,0],[-0.38,0.28,0],0.055);
    const flange=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,0.035,20),mats.engineBlock);flange.rotation.z=Math.PI/2;flange.position.set(-0.59,0.28,0);flange.userData.type='gearboxOutputFlange';group.add(flange);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;studyLink(THREE,group,mats.dark,'gearboxBellBolt',[0.61,0.28+Math.cos(a)*0.265,Math.sin(a)*0.265],[0.63,0.28+Math.cos(a)*0.265,Math.sin(a)*0.265],0.012);
    }
    studyBox(THREE,group,mats,'gearboxSelectorModule',[0.26,0.09,0.19],[-0.04,0.515,0],'dark');
    for(const side of [-1,1])studyBox(THREE,group,mats,'gearboxMount',[0.18,0.08,0.13],[-0.2,0.10,side*0.24],'rubber');
    return {group};
  }

  function buildHarnessStudy(THREE,mats) {
    const group=new THREE.Group();group.userData={type:'harnessRoutingStudy',visualOnly:true,circuitValidated:false,pneumaticPressureValidated:false};
    studyBox(THREE,group,mats,'harnessSampleBoard',[1.8,0.035,1.0],[0,0.02,0],'dashLower');
    studyBox(THREE,group,mats,'harnessDistributionBox',[0.35,0.11,0.27],[-0.58,0.095,0],'engineBlock');
    for(let i=0;i<4;i++){
      const z=-0.30+i*0.20;
      studyLink(THREE,group,mats.rubber,'harnessLoom',[-0.38,0.10,0],[-0.10,0.10,z],0.018);
      studyLink(THREE,group,mats.rubber,'harnessLoom',[-0.10,0.10,z],[0.58,0.10,z],0.018);
      studyBox(THREE,group,mats,'harnessConnector',[0.14,0.07,0.085],[0.64,0.10,z],'engineAlu');
      studyBox(THREE,group,mats,'harnessConnectorLatch',[0.06,0.02,0.045],[0.64,0.145,z],'dark');
      for(const x of [0.1,0.4])studyBox(THREE,group,mats,'harnessClip',[0.025,0.055,0.06],[x,0.09,z],'engineBlock');
    }
    for(const z of [-0.43,0.43]){
      studyLink(THREE,group,mats.copper,'pneumaticSampleTube',[-0.7,0.08,z],[0.72,0.08,z],0.012);
      for(const x of [-0.7,0.72])studyBox(THREE,group,mats,'pneumaticSampleUnion',[0.065,0.045,0.045],[x,0.08,z],'engineAlu');
    }
    return {group};
  }

  function buildCabinFinish(THREE,mats,opts) {
    const o=opts||{},length=o.L||2.4,width=o.W||2.1,group=new THREE.Group();
    group.name='Cabin trim and decoration sample';group.userData={type:'cabinFinishStudy',visualOnly:true,fireSlipPerformanceValidated:false};
    studyBox(THREE,group,mats,'cabinHeadliner',[length,0.045,width],[0,1.75,0],'headliner');
    studyBox(THREE,group,mats,'ceilingAccessPanel',[0.62,0.025,0.65],[0,1.715,0],'dashLower');
    for(const side of [-1,1]){
      studyBox(THREE,group,mats,'cabinLeatherSidePanel',[length,0.43,0.055],[0,0.35,side*width/2],'leatherTrim');
      studyBox(THREE,group,mats,'cabinDecorBand',[length,0.045,0.022],[0,0.59,side*(width/2-0.035)],'warmTrim');
      studyBox(THREE,group,mats,'cabinCurtainRail',[length,0.025,0.025],[0,1.60,side*(width/2-0.05)],'engineAlu');
      for(const end of [-1,1])for(let i=0;i<5;i++){
        const fold=studyBox(THREE,group,mats,'cabinCurtainFold',[0.035,0.85,0.04],[end*(length/2-0.15)+i*0.025,1.12,side*(width/2-0.065)+(i%2)*0.025],'seatFabric');fold.rotation.y=i%2?0.2:-0.2;
      }
      studyBox(THREE,group,mats,'cabinAmbientStrip',[length*0.95,0.012,0.025],[0,1.66,side*(width/2-0.1)],'lampDRL');
    }
    return {group};
  }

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
    for(const side of [-1,1]){
      strip(cx,base+skirtH-0.08,side*(z+0.004),sideLen,0.027,mats.warmTrim,'originalSideAccent');
      strip(cx,base+0.03,side*(z+0.004),sideLen,0.025,mats.dark,'lowerSkirtRubStrip');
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
    aisle.material=mats.floorFinish;
    for(const platform of platforms)platform.material=mats.floorFinish;
    const start=group.children.length;
    for(let i=0;i<9;i++)for(const z of [-0.65,0,0.65])studyBox(THREE,group,mats,'floorPlankJoint',[0.008,0.001,0.62],[-0.9+i*0.225,z===0?aisleY+0.0005:aisleY+platformRise+0.0005,z],'dark');
    for(const side of [-1,1]){
      studyBox(THREE,group,mats,'floorEdgeTrim',[2,0.025,0.024],[0,aisleY+platformRise,side*0.325],'engineAlu');
      studyBox(THREE,group,mats,'floorSeatTrack',[2,0.008,0.035],[0,aisleY+platformRise+0.005,side*0.76],'engineAlu');
    }
    batchStudyDetails(THREE,group,start);group.userData.finish='original satin floor-look inlay; slip/fire performance unknown';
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
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.62), mats.dark);
      arm.rotation.x = s * 0.10;
      arm.position.set(0, 0.06, s * 0.31);
      g.add(arm);
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.40, 0.26), mats.dark);
      main.position.set(0.03, -0.10, s * 0.62);
      g.add(main);
      const glassM = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.32, 0.19), mats.chrome);
      glassM.position.set(0.10, -0.10, s * 0.62);
      g.add(glassM);
      const wide = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.18, 0.23), mats.dark);
      wide.position.set(0.03, -0.36, s * 0.60);
      g.add(wide);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.22), mats.lampDRL);
      led.position.set(0.07, 0.13, s * 0.58);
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
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, W * 0.78), mats.grilleDark);
    beam.position.set(0.02, 0.72, 0);
    beam.rotation.z = rake;
    g.add(beam);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, W * 0.76), mats.glass);
    upper.position.set(0.07, 0.94, 0);
    upper.rotation.z = rake;
    g.add(upper);
    for (const sz of [-1, 1]) {
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.76, 0.065), mats.rubber);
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
    g.userData.sampleReferences=['data/manufacturing/reference_specs.json'];
    g.userData.axleDatums={frontX,driveX,tagX};
    // Systems packaging markers only: not a measured monocoque or routing plan.
    for(const x of [frontX,driveX,tagX])for(const side of [-1,1]){
      studyLink(THREE,g,mats.engineAlu,'chassisDamper',[x-0.16,axleY+0.08,side*W*0.35],[x+0.13,railY+0.22,side*W*0.32],0.042);
      studyBox(THREE,g,mats,'chassisEbsModulator',[0.18,0.13,0.14],[x+0.30,railY-0.1,side*railZ],'dark');
      studyLink(THREE,g,mats.rubber,'brakeFlexHose',[x+0.30,railY-0.15,side*railZ],[x,axleY+0.12,side*W*0.40],0.012);
    }
    for(const x of [-0.8,0.1]){
      const tank=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,0.68,16),mats.engineAlu);
      tank.rotation.x=Math.PI/2;tank.position.set(x,railY-0.3,0);tank.userData={type:'chassisAirReservoir',visualOnly:true};g.add(tank);
      for(const z of [-0.23,0.23]){
        const strap=new THREE.Mesh(new THREE.TorusGeometry(0.135,0.014,6,18),mats.dark);
        strap.position.set(x,railY-0.3,z);strap.userData.type='reservoirStrap';g.add(strap);
      }
    }
    studyBox(THREE,g,mats,'chassisBatteryBox',[0.66,0.28,0.46],[1.35,railY-0.25,0],'dark');
    for(const side of [-1,1]){
      studyLink(THREE,g,mats.rubber,'chassisHarnessTrunk',[railCx-railLen*0.45,railY+0.06,side*(railZ-0.08)],[railCx+railLen*0.45,railY+0.06,side*(railZ-0.08)],0.022);
      for(let i=0;i<7;i++)studyBox(THREE,g,mats,'chassisRailGusset',[0.18,0.18,0.025],[railCx-railLen*0.46+i*railLen*0.92/6,railY,side*(railZ-0.035)],'engineAlu');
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
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.21, 0.38), mats.dark);
      stem.rotation.x = s * 0.30;
      stem.position.set(0, -0.02, s * 0.16);
      g.add(stem);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.44, 0.07), mats.dark);
      blade.rotation.x = s * 0.16;
      blade.position.set(0, 0.14, s * 0.36);
      g.add(blade);
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.44, 0.28), mats.dark);
      main.position.set(0.03, 0.30, s * 0.50);
      g.add(main);
      const glassM = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.35, 0.21), mats.chrome);
      glassM.position.set(0.08, 0.30, s * 0.50);
      g.add(glassM);
      const wide = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.19, 0.25), mats.dark);
      wide.position.set(0.03, 0.08, s * 0.48);
      g.add(wide);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.24), mats.lampDRL);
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
      const uvs=[];for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++)uvs.push(col/cols,row/rows);
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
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
    // Narrow original black perimeter frit bands; not a HUD/tint certification.
    const from=group.children.length;
    for(const [low,high] of [[0,0.035],[0.965,1]])for(let col=0;col<cols;col++){
      const a=2*col/cols-1,b=2*(col+1)/cols-1;
      const points=[point(low,a,0.02),point(low,b,0.02),point(high,b,0.02),point(low,a,0.02),point(high,b,0.02),point(high,a,0.02)];
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,mats.dark);mesh.userData.type='windscreenFritBand';group.add(mesh);
    }
    batchStudyDetails(THREE,group,from);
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
    const w = o.w || 0.770, h = o.h || 2.3;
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
    g.name='Glazed entry and stepwell study';g.userData={type:'doorDetailStudy',visualOnly:true,nominalLeafWidthM:w,clearOpeningValidated:false,sampleReferences:['32_coach_open_door_entry.jpg']};
    // Sectioned steps project behind the closed leaf so both can be inspected.
    for(let i=0;i<3;i++){
      const y=0.16+i*0.20,z=-0.26-i*0.28;
      studyBox(THREE,g,mats,'entryStepTread',[w,0.055,0.28],[0,y,z],'rubber');
      studyBox(THREE,g,mats,'entryStepRiser',[w,0.18,0.025],[0,y-0.10,z+0.13],'dashLower');
      studyBox(THREE,g,mats,'entryStepNosing',[w,0.02,0.035],[0,y+0.03,z+0.115],'engineAlu');
      studyBox(THREE,g,mats,'entryStepLamp',[w*0.50,0.018,0.012],[0,y-0.035,z+0.145],'lampDRL');
    }
    for(const side of [-1,1])studyLink(THREE,g,mats.chrome,'entryGrabRail',[side*(w/2+0.03),0.48,-0.24],[side*(w/2+0.03),1.35,-0.62],0.022);
    for(const y of [0.35,h*0.78])studyBox(THREE,g,mats,'doorHingeCover',[0.075,0.14,0.08],[-w/2-0.04,y,0.06],'dark');
    studyBox(THREE,g,mats,'doorRequestButton',[0.055,0.055,0.025],[w/2+0.08,1.1,0.09],'amber');
    studyBox(THREE,g,mats,'doorThresholdBrush',[w,0.025,0.08],[0,0.015,-0.035],'rubber');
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
    g.name='Overhead racks and passenger service lighting study';
    g.userData={type:'saloonServiceStudy',visualOnly:true,sampleReferences:['09_executive_blue_saloon_racks_and_monitor.jpg','34_coach_roof_racks_lights.jpg']};
    const detailStart=g.children.length;
    for(const side of [-1,1]){
      studyBox(THREE,g,mats,'luggageRackShelf',[L,0.045,0.42],[0,0.02,side*0.93],'dashLower');
      studyBox(THREE,g,mats,'luggageRackLip',[L,0.12,0.035],[0,0.085,side*0.71],'engineAlu');
      for(let i=0;i<rows;i++){
        const x=-L*0.42+i*0.95;if(x>L*0.45)break;
        studyBox(THREE,g,mats,'rackSupport',[0.035,0.23,0.035],[x,0.15,side*1.12],'engineAlu');
        studyBox(THREE,g,mats,'passengerServiceUnit',[0.38,0.06,0.23],[x,-0.055,side*0.87],'dashLower');
        for(const dx of [-0.10,0.10]){
          const vent=new THREE.Mesh(new THREE.TorusGeometry(0.038,0.009,6,14),mats.engineAlu);
          vent.rotation.x=Math.PI/2;vent.position.set(x+dx,-0.092,side*0.85);vent.userData.type='passengerAirVent';g.add(vent);
          studyBox(THREE,g,mats,'passengerVentVane',[0.045,0.008,0.01],[x+dx,-0.095,side*0.85],'dark');
        }
        for(let v=0;v<3;v++)studyBox(THREE,g,mats,'passengerSpeakerSlot',[0.04,0.006,0.006],[x-0.02+v*0.02,-0.09,side*0.80],'engineAlu');
        studyBox(THREE,g,mats,'passengerCallKey',[0.025,0.014,0.03],[x,-0.095,side*0.94],'amber');
      }
    }
    batchStudyDetails(THREE,g,detailStart);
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
      const hinge=new THREE.Group();hinge.position.set(fx*L,0,0);hinge.rotation.x=-0.20;
      hinge.userData={type:'passengerScreenHinge',visualOnly:true};g.add(hinge);
      studyLink(THREE,g,mats.engineAlu,'screenHingePin',[-0.18,0,0],[0.18,0,0],0.022).position.x+=fx*L;
      studyBox(THREE,hinge,mats,'monitorHousing',[0.40,0.30,0.055],[0,-0.15,0],'dark');
      const face=studyBox(THREE,hinge,mats,'monitorFace',[0.35,0.25,0.012],[0,-0.15,-0.034],'screen');
      const card=canvasTex(512,320,ctx=>{
        ctx.fillStyle='#0b2330';ctx.fillRect(0,0,512,320);ctx.fillStyle='#e8bd69';ctx.fillRect(28,30,44,5);
        ctx.fillStyle='#e6f2ec';ctx.font='bold 30px sans-serif';ctx.fillText('AURA / SALOON',28,85);
        ctx.font='22px sans-serif';ctx.fillText('Welcome aboard',28,145);ctx.fillStyle='#9bc5c9';ctx.font='17px sans-serif';ctx.fillText('STATIC DISPLAY STUDY',28,205);ctx.fillText('Not live travel information',28,242);
      });
      if(card){face.material=mats.screen.clone();face.material.map=card;face.material.emissiveMap=card;face.material.color.setHex(0xffffff);face.material.emissive.setHex(0xffffff);face.material.emissiveIntensity=0.35;}
      face.userData.staticContent=true;
      studyBox(THREE,hinge,mats,'monitorStatusLed',[0.012,0.008,0.005],[0.15,-0.288,-0.031],'lampDRL');
      const ir = new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.02,10),mats.dark);
      ir.rotation.x=Math.PI/2;ir.position.set(0.17,-0.27,-0.04);ir.userData.type='monitorReceiver';hinge.add(ir);
    }
    g.userData={type:'passengerMonitorStudy',visualOnly:true,sampleReferences:['09_executive_blue_saloon_racks_and_monitor.jpg','34_coach_roof_racks_lights.jpg']};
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
    if(casing==='mercedes_tourismo'){
      const ax=tourismoAxlePositions(L),left=sideCx-sideLen/2,right=sideCx+sideLen/2,base=0.36;
      const shape=new THREE.Shape();shape.moveTo(left,base);
      const archR=0.60,cy=pack.wheelR,a=Math.asin((base-cy)/archR),dx=Math.sqrt(archR*archR-(base-cy)*(base-cy));
      for(const x of [ax.tag,ax.drive,ax.front].sort((a,b)=>a-b)){
        shape.lineTo(x-dx,base);shape.absarc(x,cy,archR,Math.PI-a,a,true);
      }
      shape.lineTo(right,base);shape.lineTo(right,base+skirtH);shape.lineTo(left,base+skirtH);shape.closePath();
      const hole=new THREE.Path();hole.moveTo(-0.8,0.59);hole.lineTo(-0.8,1.27);hole.lineTo(2.0,1.27);hole.lineTo(2.0,0.59);hole.closePath();shape.holes.push(hole);
      for(const side of [-1,1]){
        let skin=shape;
        if(o.middleEntry){
          skin=shape.clone();skin.holes=[];
          const cargo=new THREE.Path();cargo.moveTo(0.65,0.59);cargo.lineTo(0.65,1.27);cargo.lineTo(2.65,1.27);cargo.lineTo(2.65,0.59);cargo.closePath();skin.holes.push(cargo);
          if(side===1){
            // Two separate polygons avoid a degenerate sill edge under an open notch.
            function span(lo,hi){
              const section=new THREE.Shape();section.moveTo(lo,base);
              for(const x of [ax.tag,ax.drive,ax.front].sort((a,b)=>a-b))if(x-dx>lo&&x+dx<hi){section.lineTo(x-dx,base);section.absarc(x,cy,archR,Math.PI-a,a,true);}
              section.lineTo(hi,base);section.lineTo(hi,base+skirtH);section.lineTo(lo,base+skirtH);section.closePath();return section;
            }
            const aft=span(left,-0.49),forward=span(0.49,right);forward.holes.push(cargo);skin=[aft,forward];
          }
        }
        const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(skin,{depth:0.025,bevelEnabled:false,curveSegments:24}),mats.paint);
        shell.position.z=side===1?W/2-0.025:-W/2;shell.userData={type:'displayLowerSideShell',visualOnly:true,clearanceValidated:false};g.add(shell);
      }
      const luggage=buildLuggageBay(THREE,mats,{L:o.middleEntry?2:2.8,W:W-0.10});luggage.group.position.set(o.middleEntry?1.65:0.6,0.59,0);g.add(luggage.group);
      // Closed pose on the assembled display; detached cutaway opens for inspection.
      for(const hatch of luggage.hatches)hatch.rotation.x=0;
    }else{
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(sideLen, skirtH, W), mats.paint);
      skirt.position.set(sideCx,0.36+skirtH*0.5,0);g.add(skirt);
    }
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
    const under = o.currentAssembly ? {group:new THREE.Group()} : buildUnderbody(THREE, mats, {
      L, W, wheelR: pack.wheelR,
      frontX: axle.front, driveX: axle.drive, tagX: axle.tag,
      fuelSide: pack.fuelSide, exhaustSide: -pack.fuelSide
    });
    if(!o.currentAssembly)g.add(under.group);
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
    return { group: g, pack, parts:{roof:roof.group,nose,rear:rear.group,band,markers:markers.group,lights:lights.group,screens:screens.group,underbody:under.group} };
  }

  // Shared front-glazing datum: all three panes, seals and roof use this edge.
  function coachGlazingPoint(dims,t,u,offset=0) {
    const corner=Math.pow(Math.abs(2*t-1),16)*Math.pow(Math.abs(u),16);
    return [dims.L/2-0.31-0.37*t-0.16*u*u+0.035*Math.sin(Math.PI*t)*(1-u*u)+offset,
      1.45+2.09*t-Math.sign(2*t-1)*0.06*corner,
      u*dims.W*(0.485-0.035*t)-Math.sign(u)*0.055*corner];
  }

  function drawModernCoachCluster(c,state) {
    const t=state.telemetry||{rpm:state.engine?650:0,fuel:76,coolant:24,air:8.2,voltage:24.5,clock:'00:00:00',cabin:27};
    c.fillStyle='#0b1318';c.fillRect(0,0,640,310);c.fillStyle='#a4b7b5';c.font='16px sans-serif';c.fillText('OBSIDIAN / '+state.dashPage.toUpperCase(),22,27);c.textAlign='right';c.fillText(t.clock+'  /  RET '+state.retarder,617,27);c.textAlign='left';
    if(state.dashPage==='surround'){
      c.fillStyle='#152c31';c.fillRect(24,43,592,216);c.strokeStyle='#597574';c.lineWidth=2;for(const x of [120,520]){c.beginPath();c.moveTo(x,64);c.lineTo(x,245);c.stroke();}
      c.fillStyle='#a5b5ac';c.fillRect(280,66,80,163);c.fillStyle='#152227';c.fillRect(289,74,62,28);for(const y of [110,177,208])for(const x of [270,360])c.fillRect(x,y,10,19);
      c.strokeStyle=state.gear==='R'?'#d1ac67':'#49625f';c.lineWidth=4;for(let i=0;i<3;i++){c.beginPath();c.moveTo(230-i*20,234+i*8);c.lineTo(410+i*20,234+i*8);c.stroke();}c.fillStyle='#ccb67d';c.font='18px sans-serif';c.fillText('PARKING / LOCAL SCHEMATIC',155,286);
    }else if(state.dashPage==='service'){
      c.fillStyle='#bfa26b';c.font='bold 22px sans-serif';c.fillText('TPM / WHEEL-END OVERVIEW',28,65);
      for(let i=0;i<6;i++){const x=26+(i%3)*203,y=90+Math.floor(i/3)*78;c.fillStyle='#1d3035';c.fillRect(x,y,188,67);c.fillStyle='#c9dbcc';c.font='20px sans-serif';c.fillText(['FL 8.4','DL 8.5/8.5','TL 8.4','FR 8.4','DR 8.5/8.5','TR 8.4'][i]+' bar',x+10,y+28);c.fillStyle='#91a5a3';c.font='14px sans-serif';c.fillText('LOCAL DEMO / NOMINAL',x+10,y+53);}c.font='16px sans-serif';c.fillText('AIR '+t.air.toFixed(1)+' bar  /  '+t.voltage.toFixed(1)+' V  /  COOLANT '+t.coolant.toFixed(0)+' C',28,277);
    }else{
      // Gauge arcs, ticks and needle share ONE mapping (AuraCoachSystems
      // gaugeLayout): 0 at 0.76π, max at 2.24π - the old fixed gold arc read
      // as a misaligned speedo because its sweep ignored the value.
      const glF=(typeof globalThis!=='undefined'&&globalThis.AuraCoachSystems&&globalThis.AuraCoachSystems.gaugeLayout)||function(cx,cy,r,max,o){o=o||{};const a0=o.startAngle??0.76*Math.PI,a1=o.endAngle??2.24*Math.PI,f=v=>Math.max(0,Math.min(1,(Number.isFinite(v)?v/max:0)));return{cx,cy,r,max,a0,a1,fracFor:f,angleFor(v){return a0+f(v)*(a1-a0);},tickAngle(i,ti){return a0+(ti>0?Math.max(0,Math.min(1,i/ti)):0)*(a1-a0);},pointAt(v,rr){const a=this.angleFor(v);return[cx+Math.cos(a)*rr,cy+Math.sin(a)*rr];}};};
      for(const [x,num,unit,maxV]of[[145,Math.abs(t.speed||0),'km/h',120],[495,Math.max(0,t.rpm||0),'r/min',2600]]){
        const gl=glF(x,143,89,maxV),value=String(Math.round(num));
        c.strokeStyle='#273b41';c.lineWidth=9;c.beginPath();c.arc(gl.cx,gl.cy,gl.r,gl.a0,gl.a1);c.stroke();
        for(let i=0;i<=8;i++){const a=gl.tickAngle(i,8),r0=gl.r-(i%2?8:13);c.strokeStyle='#4c666f';c.lineWidth=i%2?2:3;c.beginPath();c.moveTo(gl.cx+Math.cos(a)*r0,gl.cy+Math.sin(a)*r0);c.lineTo(gl.cx+Math.cos(a)*(gl.r-3),gl.cy+Math.sin(a)*(gl.r-3));c.stroke();}
        c.strokeStyle='#c0a063';c.lineWidth=4;c.beginPath();c.arc(gl.cx,gl.cy,gl.r,gl.a0,gl.angleFor(num));c.stroke();
        if(maxV>2000){ // OM 470 fuel-efficiency band: 1000-1450 r/min
          c.strokeStyle='#2e7d4f';c.lineWidth=6;c.beginPath();
          c.arc(gl.cx,gl.cy,gl.r-19,gl.angleFor(1000),gl.angleFor(1450));c.stroke();
        }
        const [bx,by]=gl.pointAt(num,26),[nx,ny]=gl.pointAt(num,gl.r-11);
        c.strokeStyle='#e8d9a8';c.lineWidth=5;c.beginPath();c.moveTo(bx,by);c.lineTo(nx,ny);c.stroke();
        c.fillStyle='#e0e6dc';c.textAlign='center';c.font='bold 59px sans-serif';c.fillText(value,x,162);c.fillStyle='#97afad';c.font='17px sans-serif';c.fillText(unit,x,194);
      }
      const prog=({economy:'E',comfort:'C',manual:'M'})[state.shiftProgram]||'C';
      c.fillStyle='#d2b578';c.font='bold 48px sans-serif';c.fillText(state.gear,295,145);
      c.fillStyle=prog==='E'?'#7fd39b':prog==='M'?'#d5a480':'#9fc6ff';c.font='bold 30px sans-serif';c.fillText(prog,345,145);
      c.fillStyle=state.parkingBrake?'#d5a480':'#90b4a4';c.font='17px sans-serif';
      c.fillText((state.epbc?'ePBC · ':'')+(state.parkingBrake?'(P) SECURED':'PARK RELEASED'),320,185);
      // Tell-tale lamp row (Mercedes ISO 2575 classes).
      const tt=(typeof globalThis!=='undefined'&&globalThis.AuraCoachSystems&&globalThis.AuraCoachSystems.tellTales)||null;
      if(tt){
        const lamps=tt({speed:(t.speed||0),rpm:t.rpm,engine:state.engine,parkBrake:state.parkingBrake,epbc:state.epbc&&state.parkingBrake,
          doors:state.doors,fuel:(t.fuel??76)/100,coolant:t.coolant??24,retarder:state.retarder,headlights:state.headlights,
          highBeam:state.highBeam,shiftProgram:state.shiftProgram,absFault:state.absFault,hazard:state.hazards});
        const classColor={red:'#e2564a',amber:'#e8a33d',green:'#54c98a',blue:'#6fb2ff'};
        let lx=170;
        for(const key of ['park','epbc','warn','coolant','oil','fuel','door','abs','ret','beam','indL','indR','hazard']){
          const on=lamps[key];if(!on)continue;
          c.fillStyle='#101c20';c.fillRect(lx,212,30,22);
          c.fillStyle=classColor[on]||'#e8a33d';c.fillRect(lx+3,215,24,16);
          c.fillStyle='#0b1318';c.font='bold 11px sans-serif';c.textAlign='center';
          c.fillText({park:'P',epbc:'eP',warn:'!',coolant:'C',oil:'O',fuel:'F',door:'D',abs:'A',ret:'R',beam:'B',indL:'<',indR:'>',hazard:'H'}[key],lx+15,227);
          c.textAlign='left';lx+=34;
        }
      }
      c.font='16px sans-serif';c.fillStyle='#b4cac2';c.fillText(state.dashPage==='comfort'?'CABIN '+t.cabin.toFixed(1)+' C / SET '+state.temperature+' / '+(state.wifi?'WI-FI':'OFFLINE'):'FUEL '+t.fuel.toFixed(1)+'%  /  ENTRY '+(state.doors?'OPEN':'SECURE'),320,258);c.textAlign='left';
    }
    c.fillStyle='#8b9e9a';c.font='12px sans-serif';c.textAlign='left';c.fillText(state.driving?'NAIROBI / LIVE VEHICLE TELEMETRY':'LOCAL SIMULATION / STATIONARY',22,290);
    c.fillStyle='#243b40';c.fillRect(22,298,596,3);c.fillStyle='#cea86a';c.fillRect(22,298,149*(['overview','comfort','service','surround'].indexOf(state.dashPage)+1),3);
    if(state.horn||state.phone||state.announcement){c.fillStyle='#cfb778';c.font='17px sans-serif';c.textAlign='center';c.fillText(state.announcement?'PA / ANNOUNCEMENT ACTIVE':state.horn?'HORN':'HANDS-FREE DEMO',320,51);c.textAlign='left';}
  }

  function buildModernDashShell(THREE,mats) {
    const group=new THREE.Group(),fixed=new THREE.Group();group.add(fixed);
    const box=(type,size,at,material,r=0.025,segments=5)=>{const o=new THREE.Mesh(roundedPart(THREE,...size,r,segments),material);o.position.set(...at);o.userData.type=type;fixed.add(o);return o;};
    // Continuous moulded cross-section, drawn from the curved Comfort Plus layout.
    const section=new THREE.Shape();section.moveTo(-0.47,-0.28);section.lineTo(-0.47,0.12);section.quadraticCurveTo(-0.35,0.31,-0.07,0.29);section.quadraticCurveTo(0.28,0.27,0.46,0.11);section.lineTo(0.43,-0.22);section.quadraticCurveTo(0.26,-0.40,-0.24,-0.38);section.closePath();
    const moulding=(profile,depth,z,type)=>{const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth,bevelEnabled:true,bevelSize:0.018,bevelThickness:0.012,bevelSegments:3,curveSegments:12}),mats.dashTop);mesh.position.z=z;mesh.userData={type,dimensionsStatus:'project-estimate'};fixed.add(mesh);return mesh;};
    moulding(section,1.02,-1.42,'continuousModernDashShell');
    moulding(section,0.10,0.58,'continuousModernDashShell');
    const upperShelf=new THREE.Shape();upperShelf.moveTo(-0.47,0.08);upperShelf.lineTo(-0.47,0.12);upperShelf.quadraticCurveTo(-0.35,0.31,-0.07,0.29);upperShelf.quadraticCurveTo(0.28,0.27,0.46,0.11);upperShelf.lineTo(0.43,0.04);upperShelf.quadraticCurveTo(0.10,0.07,-0.47,0.08);upperShelf.closePath();
    moulding(upperShelf,0.98,-0.40,'openKneeUpperShelf');
    // Original refit: split the lower trim around the LHD knee/column bay,
    // rather than a full-width decorative slab across the driver's legs.
    // Dimensions are authored visual estimates, not an ergonomic certification.
    box('passengerKneeCasing',[0.16,0.28,0.96],[0.35,-0.18,-0.88],mats.cognac,0.045,2);
    box('driverKneeCasingReturn',[0.16,0.28,0.12],[0.35,-0.18,0.62],mats.cognac,0.025,2);
    const waterfall=new THREE.Shape();waterfall.moveTo(0.29,0.25);waterfall.quadraticCurveTo(0.49,0.25,0.49,0.05);waterfall.lineTo(0.51,-0.28);waterfall.quadraticCurveTo(0.54,-0.40,0.73,-0.46);waterfall.lineTo(0.72,-0.54);waterfall.quadraticCurveTo(0.36,-0.49,0.33,-0.27);waterfall.closePath();
    const consoleReturn=new THREE.Mesh(new THREE.ExtrudeGeometry(waterfall,{depth:0.035,bevelEnabled:true,bevelSize:0.008,bevelThickness:0.006,bevelSegments:2,curveSegments:16}),mats.dashLower);
    consoleReturn.position.z=-0.47;consoleReturn.userData={type:'supportedConsoleWaterfall',dimensionsStatus:'project-estimate',sourceScope:'generation-style-reference-not-OEM-CAD'};fixed.add(consoleReturn);
    const edge=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.50,0.17,-0.422],[0.52,-0.20,-0.422],[0.57,-0.37,-0.422],[0.72,-0.47,-0.422]].map(p=>new THREE.Vector3(...p))),24,0.006,6,false),mats.warmTrim);edge.userData.type='consoleWaterfallEdge';fixed.add(edge);
    // Restrained service-panel reveals stay on the passenger console, not the wheel bay.
    for(const y of [-0.09,-0.30])box('consoleServiceReveal',[0.008,0.006,0.56],[0.506,y,-0.92],mats.dark,0.001,1);

    box('integratedMediaConsole',[0.21,0.76,0.79],[0.39,0.18,-0.92],mats.dashLower,0.075);
    box('mediaScreenRecess',[0.025,0.335,0.66],[0.509,0.385,-0.92],mats.dark,0.010);
    // Instrument cowl is a hooded, rounded binnacle attached to the main moulding.
    const hoodShape=new THREE.Shape();hoodShape.moveTo(-0.44,0.205);hoodShape.lineTo(0.44,0.205);hoodShape.lineTo(0.44,0.39);hoodShape.quadraticCurveTo(0.44,0.61,0.24,0.61);hoodShape.lineTo(-0.24,0.61);hoodShape.quadraticCurveTo(-0.44,0.61,-0.44,0.39);hoodShape.closePath();
    const hood=new THREE.Mesh(new THREE.ExtrudeGeometry(hoodShape,{depth:0.25,bevelEnabled:true,bevelSize:0.015,bevelThickness:0.015,bevelSegments:4,curveSegments:24}),mats.dashLower);hood.rotation.y=Math.PI/2;hood.position.set(0.18,0,0.14);hood.userData.type='shadedInstrumentBinnacle';fixed.add(hood);
    const lip=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.455,0.37,-0.30],[0.455,0.57,-0.25],[0.455,0.62,0.14],[0.455,0.57,0.53],[0.455,0.37,0.58]].map(p=>new THREE.Vector3(...p))),48,0.014,8,false),mats.dashTop);lip.userData.type='instrumentHoodLip';fixed.add(lip);
    for(const z of [-1.33,0.64]){
      const rim=new THREE.Mesh(new THREE.TorusGeometry(0.074,0.008,8,28),mats.alloy);rim.rotation.y=Math.PI/2;rim.position.set(0.495,0.17,z);rim.userData.type='integratedRoundVent';fixed.add(rim);
      const well=new THREE.Mesh(new THREE.CylinderGeometry(0.068,0.068,0.025,24),mats.dark);well.rotation.z=Math.PI/2;well.position.set(0.478,0.17,z);fixed.add(well);
      for(let j=0;j<4;j++)box('ventLouvre',[0.012,0.008,0.105],[0.504,0.13+j*0.026,z],mats.dashLower,0.003);
    }
    const line=[];for(let i=0;i<=40;i++){const z=-1.38+2.04*i/40;line.push(new THREE.Vector3(0.46,0.10+0.025*Math.cos(i/40*Math.PI),z));}
    const seam=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),48,0.006,6,false),mats.warmTrim);seam.userData.type='dashboardSatinWaist';fixed.add(seam);
    for(let i=0;i<12;i++)box('flushDemisterOutlet',[0.065,0.008,0.012],[-0.32,0.269,-1.23+i*0.155],mats.dark,0.003);
    box('driverSideArmrest',[0.85,0.19,0.25],[0.61,-0.30,0.62],mats.cognac,0.055);
    const cup=new THREE.Mesh(new THREE.TorusGeometry(0.060,0.009,8,28),mats.alloy);cup.rotation.x=Math.PI/2;cup.position.set(0.43,-0.193,0.62);fixed.add(cup);
    const cupWell=new THREE.Mesh(new THREE.CylinderGeometry(0.052,0.049,0.06,24),mats.dark);cupWell.position.set(0.43,-0.22,0.62);fixed.add(cupWell);
    // Crop the moulding/old fixed armrest out of the real boarding well.
    // Factories work in cockpit-local coordinates, so apply the installation
    // datum only while clipping, then restore the off-vehicle bench geometry.
    fixed.position.set(5.15,1.36,-0.4);fixed.rotation.y=Math.PI;
    cutCoachDriverDoor(THREE,fixed,true);fixed.position.set(0,0,0);fixed.rotation.y=0;fixed.updateMatrixWorld(true);
    batchStudyDetails(THREE,fixed,0);return {group};
  }

  function buildModernCoachCockpit(THREE,mats,fabrication) {
    const group=new THREE.Group();group.name='Obsidian curved driver cockpit';group.userData.type='modernCoachCockpit';
    fabrication.fit('dashboard',group,[0,0,0]);
    const cluster=new THREE.Group();cluster.userData.type='staticInstrumentDisplay';group.add(cluster);
    const face=new THREE.Mesh(new THREE.PlaneGeometry(0.72,0.285),new THREE.MeshBasicMaterial({color:0xffffff}));face.rotation.y=Math.PI/2;face.position.set(0.451,0.402,0.14);cluster.add(face);
    const media=new THREE.Group();media.userData.type='genericCentreDisplay';group.add(media);
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.30),new THREE.MeshBasicMaterial({color:0xffffff}));screen.rotation.y=Math.PI/2;screen.position.set(0.529,0.385,-0.92);media.add(screen);
    const wheel=new THREE.Group();wheel.position.set(0.72,0.30,0.14);wheel.rotation.set(0,Math.PI/2,0.35,'ZYX');group.add(wheel);
    return {group,wheel};
  }

  function buildCoachDeckTrim(THREE,mats) {
    const group=new THREE.Group(),fixed=new THREE.Group();group.add(fixed);
    const floor=mats.floorFinish.clone();floor.color.setHex(0x2b211b);floor.map=coachQuiltTexture(THREE,true);floor.roughness=0.88;
    const box=(type,size,at,mat,r=0.02)=>{const o=new THREE.Mesh(roundedPart(THREE,...size,r,4),mat);o.position.set(...at);o.userData.type=type;fixed.add(o);return o;};
    box('artisticDriverFloorMat',[1.64,0.014,1.47],[4.85,0.990,-0.4],floor);
    // Inlaid radial fan pattern stays flat, below pedals, not raised trip hazards.
    for(const side of [-1,1]){
      const pts=[[4.10,1.001,-0.4+side*0.63],[4.46,1.001,-0.4+side*0.67],[5.59,1.001,-0.4+side*0.62]].map(p=>new THREE.Vector3(...p));
      const border=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),36,0.005,6,false),mats.warmTrim);border.userData.type='floorInlaidBorder';fixed.add(border);
    }
    for(let i=0;i<7;i++){
      const path=[[4.18,1.002,-0.91+i*0.17],[4.70,1.002,-0.90+i*0.17],[5.47,1.002,-0.73+i*0.11]].map(p=>new THREE.Vector3(...p));
      const inlay=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),32,0.0025,4,false),mats.cognac);inlay.userData.type='deckFanInlay';fixed.add(inlay);
    }
    for(let i=0;i<2;i++){
      box('carpetedDriverStairTread',[0.32,0.018,0.45],[4.15-i*0.35,1.109+i*0.175,0.34],floor,0.009);
      box('bronzeDriverStairNosing',[0.025,0.021,0.45],[4.31-i*0.35,1.11+i*0.175,0.34],mats.warmTrim,0.009);
    }
    // Warm upholstered side walls from footwell to cockpit; no white inserts.
    for(const side of [-1,1]){
      box('cognacDeckSideUpholstery',[1.38,0.49,0.025],[4.93,1.28,side>0?1.12:-1.115],mats.cognac,0.011);
      for(let j=0;j<5;j++)box('deckVerticalLeatherPleat',[0.009,0.32,0.005],[4.40+j*0.25,1.28,side>0?1.10:-1.098],mats.warmTrim,0.002);
    }
    // Real recessed speaker grille/cone assemblies, shared geometry batches.
    for(const x of [-4.7,-2.3,0.8,3.0])for(const side of [-1,1]){
      const pod=box('passengerSpeakerPod',[0.26,0.045,0.19],[x,3.20,side*0.88],mats.dashLower,0.020);
      const cone=new THREE.Mesh(new THREE.CylinderGeometry(0.065,0.065,0.008,24),mats.dark);cone.position.set(x,3.172,side*0.88);cone.userData.type='passengerSpeakerCone';fixed.add(cone);
      for(let j=0;j<7;j++)box('speakerGrilleSlot',[0.10,0.005,0.004],[x,3.164,side*0.88+(j-3)*0.014],mats.alloy,0.001);
    }
    const tx=canvasTex(768,128,c=>{c.clearRect(0,0,768,128);c.fillStyle='#bb955e';c.font='bold 60px sans-serif';c.textAlign='center';c.fillText('OBSIDIAN  /  DRIVER LOUNGE',384,87);});
    if(tx){const label=new THREE.Mesh(new THREE.PlaneGeometry(0.89,0.15),new THREE.MeshBasicMaterial({map:tx,transparent:true}));label.rotation.x=-Math.PI/2;label.rotation.z=-Math.PI/2;label.position.set(4.38,1.006,-0.4);label.userData.type='driverFloorSignature';group.add(label);}
    cutCoachDriverDoor(THREE,fixed);batchStudyDetails(THREE,fixed,0);return {group};
  }

  function buildCoachPassengerMedia(THREE,screens) {
    const faces=[];screens.traverse(o=>{if(o.userData.type==='monitorFace'){o.userData.staticContent=false;o.userData.animatedContent=true;faces.push(o);}});
    const canvas=typeof document!=='undefined'?document.createElement('canvas'):null,ctx=canvas?.getContext?.('2d');let texture=null;
    if(ctx){canvas.width=768;canvas.height=432;texture=new THREE.CanvasTexture(canvas);texture.encoding=THREE.sRGBEncoding;for(const f of faces){f.material=f.material.clone();f.material.map=texture;f.material.emissiveMap=texture;f.material.emissiveIntensity=0.35;}}
    let videoTexture=null;
    function sourceVideo(value){videoTexture=value||null;for(const face of faces){face.material.map=videoTexture||texture;face.material.emissiveMap=videoTexture||texture;face.material.needsUpdate=true;face.userData.videoSource=!!value;}}
    let seed=((Math.random()*0x100000000)>>>0)||0x9b41,elapsed=0,scene=0,remaining=10,lastDraw=-1,transition=1,lastMode='auto';const history=[0],names=['Scenic interlude','Journey preview','Cabin lounge','Safety briefing'];
    const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
    function update(state,time,dt){
      if(videoTexture){for(const f of faces)f.userData.content={scene:'Source video',mode:'video',announcement:state.announcement};return;}
      if(!state.screens)return;elapsed+=dt;remaining-=dt;transition=Math.min(1,transition+dt*0.65);
      const modes={scenic:0,route:1,lounge:2,safety:3};
      if(state.mediaMode!==lastMode){lastMode=state.mediaMode;scene=state.mediaMode==='auto'?Math.floor(random()*4):modes[state.mediaMode];remaining=9+random()*7;transition=0;history.push(scene);}
      if(state.mediaMode==='auto'&&remaining<=0){scene=(scene+1+Math.floor(random()*3))%4;remaining=9+random()*7;transition=0;history.push(scene);if(history.length>32)history.shift();}
      for(const f of faces)f.userData.content={scene:names[scene],mode:state.mediaMode,elapsed,announcement:state.announcement};
      if(!ctx||Math.floor(time*5)===lastDraw)return;lastDraw=Math.floor(time*5);
      ctx.fillStyle='#101c20';ctx.fillRect(0,0,768,432);
      if(scene===0){const sky=ctx.createLinearGradient(0,0,0,432);sky.addColorStop(0,'#48757b');sky.addColorStop(1,'#d3ae73');ctx.fillStyle=sky;ctx.fillRect(0,0,768,432);
        for(let layer=0;layer<3;layer++){ctx.fillStyle=['#6d8872','#40685f','#254a45'][layer];ctx.beginPath();ctx.moveTo(0,432);for(let x=0;x<=800;x+=16)ctx.lineTo(x,205+layer*53+Math.sin(x/140+layer+elapsed*0.015)*35);ctx.lineTo(800,432);ctx.fill();}
        ctx.fillStyle='#e4c382';ctx.beginPath();ctx.arc(580,115,38,0,Math.PI*2);ctx.fill();
      }else if(scene===1){ctx.strokeStyle='#29434b';ctx.lineWidth=2;for(let x=20;x<768;x+=60){ctx.beginPath();ctx.moveTo(x,70);ctx.lineTo(x+70,370);ctx.stroke();}ctx.strokeStyle='#d4ad69';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(90,320);ctx.bezierCurveTo(220,140,450,340,660,120);ctx.stroke();for(const [x,y,t]of[[90,320,'DEPOT'],[370,250,'CITY'],[660,120,'DESTINATION']]){ctx.fillStyle='#efdfb8';ctx.beginPath();ctx.arc(x,y,9,0,7);ctx.fill();ctx.font='18px sans-serif';ctx.fillText(t,x-35,y+38);}ctx.fillStyle='#a5b5b3';ctx.fillText('LOCAL ROUTE PREVIEW / NOT LIVE NAVIGATION',40,395);
      }else if(scene===2){ctx.fillStyle='#bfa477';ctx.font='bold 49px sans-serif';ctx.fillText('Settle in. Travel beautifully.',40,170);ctx.fillStyle='#abc5c0';ctx.font='26px sans-serif';ctx.fillText('Reading lights • USB charging • Quiet cabin',40,235);for(let i=0;i<30;i++){const h=8+12*(1+Math.sin(i*0.43+elapsed*0.5));ctx.fillStyle='#526f6a';ctx.fillRect(45+i*22,320-h,10,h);}
      }else{ctx.fillStyle='#ddc38d';ctx.font='bold 42px sans-serif';ctx.fillText('A comfortable, safer journey',38,160);ctx.fillStyle='#b6ccc6';ctx.font='27px sans-serif';['Fasten your seat belt','Keep the centre aisle clear','Middle entry • Follow the step lights'].forEach((t,i)=>ctx.fillText('0'+(i+1)+'   '+t,42,224+i*53));}
      ctx.fillStyle='#091318dd';ctx.fillRect(0,0,768,68);ctx.fillStyle='#d8bd83';ctx.font='bold 22px sans-serif';ctx.fillText('AURA OBSIDIAN',28,43);ctx.fillStyle='#c5d5cc';ctx.textAlign='right';ctx.fillText(names[scene].toUpperCase(),740,43);ctx.textAlign='left';
      if(state.announcement){ctx.fillStyle='#d7b776';ctx.fillRect(0,344,768,88);ctx.fillStyle='#172528';ctx.font='bold 28px sans-serif';ctx.fillText('PA ACTIVE / DRIVER ANNOUNCEMENT',38,398);}
      if(transition<1){ctx.fillStyle='rgba(7,16,18,'+(1-transition)+')';ctx.fillRect(0,68,768,364);}texture.needsUpdate=true;
    }
    return {faces,texture,history,sourceVideo,update,get scene(){return scene;},get elapsed(){return elapsed;}};
  }

  function buildCoachEnclosureKit(THREE,mats) {
    const group=new THREE.Group(),fixed=new THREE.Group(),covers=new THREE.Group();group.add(fixed,covers);
    const box=(parent,type,size,at,mat,r=0.025)=>{const m=new THREE.Mesh(roundedPart(THREE,...size,r,4),mat);m.position.set(...at);m.userData.type=type;parent.add(m);return m;};
    // Full-width front pan is ahead of the steer tyre envelope. Rear tub narrows
    // between the wheels, preserving real arch clearance and the driver steps.
    box(covers,'frontOverhangBellyPan',[1.88,0.055,2.35],[5.22,0.43,0],mats.dark);
    box(covers,'inboardDriverWellPan',[0.74,0.055,1.38],[3.91,0.66,-0.12],mats.dark);
    box(fixed,'frontCockpitToeBulkhead',[0.07,0.89,2.28],[6.02,0.95,0],mats.dashLower);
    for(const side of [-1,1])box(covers,'closedCockpitLowerCheek',[1.83,0.68,0.035],[5.23,0.79,side*1.16],mats.paint,0.015);
    for(let i=0;i<2;i++){
      const top=1.10+i*0.175;box(fixed,'closedDriverStairRiser',[0.33,top-0.69,0.46],[4.15-i*0.35,(top+0.69)/2,0.34],mats.dashLower);
      box(fixed,'stairSideKickCasing',[0.34,0.24,0.026],[4.15-i*0.35,top-0.12,0.59],mats.leatherTrim,0.010);
    }
    box(fixed,'driverFootwellRearClosure',[0.055,0.30,1.30],[3.62,0.82,-0.25],mats.dashLower);
    // Rounded raised cowl with a restrained crown visible through the screen.
    const geo=new THREE.PlaneGeometry(0.72,2.25,12,40);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setXYZ(i,5.64+x,1.54+0.10*(1-(z/1.18)**2)+0.035*Math.cos(x/0.36*Math.PI/2),z);}geo.computeVertexNormals();
    const crown=new THREE.Mesh(geo,mats.dashTop);crown.userData.type='raisedExteriorVisibleDashCrown';fixed.add(crown);
    for(const side of [-1,1])for(let j=0;j<9;j++)box(fixed,'cowlDemisterSlot',[0.075,0.008,0.008],[5.83,1.612,side*(0.65+j*0.044)],mats.dark,0.003);
    // Upper wheel-well shells are open below, closed in depth and never a solid tyre cap.
    const axle=tourismoAxlePositions(13.115);
    for(const x of Object.values(axle))for(const side of [-1,1]){
      const shape=new THREE.Shape();shape.absarc(0,0,0.645,0,Math.PI,false);shape.lineTo(-0.604,0);shape.absarc(0,0,0.604,Math.PI,0,true);shape.closePath();
      const liner=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:0.37,bevelEnabled:false,curveSegments:40}),mats.rubber);liner.position.set(x,0.52175,side>0?0.89:-1.26);liner.userData.type='closedWheelArchLiner';fixed.add(liner);
      box(fixed,'flexibleWheelMudflap',[0.033,0.24,0.35],[x-0.605,0.39,side*1.08],mats.rubber,0.012);
    }
    for(const x of [4.44,5.94])for(const side of [-1,1])box(covers,'captiveUndertrayFastener',[0.025,0.014,0.025],[x,0.395,side*1.04],mats.alloy,0.004);
    batchStudyDetails(THREE,fixed,0);cutCoachDriverDoor(THREE,covers);batchStudyDetails(THREE,covers,0);
    return {group,covers,update(state){covers.visible=!state.bellyOpen;}};
  }

  function buildCoachMirrorKit(THREE,mats) {
    const group=new THREE.Group(),fixed=new THREE.Group(),faces=[],heads=[],pivots=[],heaters=[],puddle=[];group.add(fixed);
    const mirror=mats.chrome.clone();mirror.color.setHex(0xd4dfdb);mirror.metalness=1;mirror.roughness=0.025;mirror.envMapIntensity=1.8;
    for(const side of [-1,1]){
      const pivot=new THREE.Group();pivot.position.set(5.65,3.45,side*1.16);pivot.userData={type:'roofMirrorFoldingMount',side};group.add(pivot);pivots.push(pivot);
      const fittings=new THREE.Group();pivot.add(fittings);
      const arm=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0,0,0],[0.20,0.08,side*0.25],[0.47,0.02,side*0.49],[0.47,-0.31,side*0.53]].map(p=>new THREE.Vector3(...p))),48,0.041,12,false),mats.dark);arm.userData.type='topHungMirrorArm';fittings.add(arm);
      const shell=new THREE.Mesh(roundedPart(THREE,0.16,0.68,0.29,0.069,6),mats.paint);shell.position.set(0.47,-0.54,side*0.53);shell.userData.type='sealedMirrorHousing';fittings.add(shell);heads.push(shell);
      const gasket=new THREE.Mesh(roundedPart(THREE,0.018,0.61,0.25,0.008,5),mats.dark);gasket.position.set(0.384,-0.54,side*0.53);fittings.add(gasket);
      for(const [y,h,type]of[[-0.435,0.36,'mainExteriorMirror'],[-0.705,0.13,'wideAngleExteriorMirror']]){
        const face=new THREE.Mesh(roundedPart(THREE,0.012,h,0.21,0.005,4),mirror);face.position.set(0.370,y,side*0.53);face.userData={type,side,reflection:'filtered environment; adjustable rear-facing glass',mount:'roof-hung'};pivot.add(face);faces.push(face);
      }
      const heater=new THREE.Mesh(roundedPart(THREE,0.010,0.014,0.045,0.004,3),mats.amber.clone());heater.position.set(0.365,-0.82,side*0.53);heater.userData.type='mirrorHeaterIndicator';pivot.add(heater);heaters.push(heater);
      const led=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.012,0.14),mats.lampDRL.clone());led.position.set(0.47,-0.89,side*0.53);led.userData.type='mirrorEntryDownlight';pivot.add(led);puddle.push(led);
      const base=new THREE.Mesh(roundedPart(THREE,0.24,0.12,0.065,0.025,4),mats.dark);base.position.set(5.65,3.45,side*1.17);base.userData.type='roofMirrorMountBase';fixed.add(base);
      batchStudyDetails(THREE,fittings,0);
    }
    batchStudyDetails(THREE,fixed,0);let folded=0;
    function update(state,time,dt=0){folded+=((state.mirrorFold?1:0)-folded)*(dt>0?1-Math.exp(-dt*5):0);for(const p of pivots)p.rotation.y=p.userData.side*folded*1.05;for(const f of faces)f.rotation.y=f.userData.type==='mainExteriorMirror'?f.userData.side*(state.mirrorAim||0):f.userData.side*0.10;for(const h of heaters)h.material.emissiveIntensity=state.mirrorHeat?0.7:0;for(const light of puddle)light.material.emissiveIntensity=state.mirrorLights?1.4:0;group.userData.fold=folded;group.userData.heated=!!state.mirrorHeat;}
    return {group,faces,heads,pivots,heaters,puddle,update};
  }

  function coachSteerAngle(role,side,value,driving=false) {
    if(role==='tag')return 0;if(role!=='front')return 0;
    const delta=(Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0)*0.516876,wheelbase=6.09;
    return Math.abs(delta)<1e-8?0:Math.sign(delta)*Math.atan(wheelbase/(wheelbase/Math.tan(Math.abs(delta))-Math.sign(delta)*side*1.13));
  }

  function buildCoachWheelHardwareKit(THREE,mats) {
    const group=new THREE.Group(),fixed=new THREE.Group(),slots=[],axle=tourismoAxlePositions(13.115);group.add(fixed);
    for(const [role,x]of Object.entries(axle))for(const side of [-1,1]){
      slots.push({role,x,side,z:side*1.13}); // A dual pair shares one brake and wheel-end hub.
      const base=new THREE.Mesh(roundedPart(THREE,0.24,0.10,0.18,0.025,3),mats.engineBlock);base.position.set(x,0.48,side*0.71);base.userData.type='axleSaddleClamp';fixed.add(base);
      for(const dx of [-0.085,0.085]){
        const path=[[x+dx,0.61,side*0.61],[x+dx,0.39,side*0.61],[x+dx,0.36,side*0.80],[x+dx,0.61,side*0.80]].map(p=>new THREE.Vector3(...p));
        const bolt=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),20,0.010,6,false),mats.engineAlu);bolt.userData.type='axleSaddleUBolt';fixed.add(bolt);
      }
      studyLink(THREE,fixed,mats.engineAlu,'antiRollDropLink',[x+0.22,0.52,side*0.70],[x+0.22,0.74,side*0.64],0.013);
      studyLink(THREE,fixed,mats.rubber,'brakeFlexHose',[x-0.12,0.67,side*0.65],[x,0.58,side*0.96],0.009);
    }
    studyLink(THREE,fixed,mats.engineAlu,'frontSteeringTieRod',[axle.front-0.10,0.49,-0.95],[axle.front-0.10,0.49,0.95],0.024);
    const rotorGeo=new THREE.CylinderGeometry(0.218,0.218,0.034,40);rotorGeo.rotateZ(Math.PI/2);rotorGeo.translate(-0.085,0,0);
    const rotors=new THREE.InstancedMesh(rotorGeo,mats.engineAlu,slots.length);rotors.userData={type:'wheelBrakeRotors',count:slots.length};group.add(rotors);
    const calGeo=roundedPart(THREE,0.08,0.14,0.15,0.025,4);calGeo.translate(-0.095,0.13,0.08);
    const calipers=new THREE.InstancedMesh(calGeo,mats.dark,slots.length);calipers.userData.type='wheelBrakeCalipers';group.add(calipers);
    const hubGeo=new THREE.TorusGeometry(0.080,0.009,6,24);hubGeo.rotateY(Math.PI/2);hubGeo.translate(0.19,0,0);
    const locks=new THREE.InstancedMesh(hubGeo,mats.engineBlock,slots.length);locks.userData.type='hubRetainingCollars';group.add(locks);
    const carrierGeo=new THREE.BoxGeometry(0.07,0.11,0.24);carrierGeo.translate(-0.14,0.10,0.01);
    const carriers=new THREE.InstancedMesh(carrierGeo,mats.engineBlock,slots.length);carriers.userData={type:'axleMountedCaliperCarriers',count:6};carriers.frustumCulled=false;group.add(carriers);
    const pinGeo=new THREE.CylinderGeometry(0.012,0.012,0.10,8);pinGeo.rotateZ(Math.PI/2);pinGeo.translate(-0.105,0.14,0);
    const guidePins=new THREE.InstancedMesh(pinGeo,mats.engineAlu,slots.length*2);guidePins.userData.type='caliperGuidePins';guidePins.frustumCulled=false;group.add(guidePins);
    const gold=new THREE.MeshStandardMaterial({color:0xb98a31,metalness:0.9,roughness:0.23});
    const capGeo=new THREE.CylinderGeometry(0.025,0.025,0.025,6);capGeo.rotateZ(Math.PI/2);
    const caps=new THREE.InstancedMesh(capGeo,gold,slots.length*10);caps.frustumCulled=false;caps.userData={type:'goldWheelNutCovers',count:slots.length*10};group.add(caps);
    const capPose=new THREE.Object3D(),capMatrix=new THREE.Matrix4(),pose=new THREE.Object3D();for(const m of [rotors,calipers,locks])m.frustumCulled=false;
    function update(state){slots.forEach((s,i)=>{pose.position.set(s.x,0.52175,s.z);pose.rotation.set(0,-s.side*Math.PI/2+coachSteerAngle(s.role,s.side,state.steering,state.driving),0);pose.updateMatrix();locks.setMatrixAt(i,pose.matrix);for(let n=0;n<10;n++){const a=n*Math.PI/5;capPose.position.set(0.207,Math.cos(a)*0.52175*0.25,Math.sin(a)*0.52175*0.25);capPose.updateMatrix();capMatrix.multiplyMatrices(pose.matrix,capPose.matrix);caps.setMatrixAt(i*10+n,capMatrix);}if(s.role==='drive'){pose.position.z=s.side*0.80;pose.updateMatrix();}for(const m of [rotors,calipers,carriers])m.setMatrixAt(i,pose.matrix);for(let j=0;j<2;j++){capPose.position.set(0,0,j?0.12:-0.08);capPose.updateMatrix();capMatrix.multiplyMatrices(pose.matrix,capPose.matrix);guidePins.setMatrixAt(i*2+j,capMatrix);}});for(const m of [rotors,calipers,locks,carriers,guidePins])m.instanceMatrix.needsUpdate=true;caps.instanceMatrix.needsUpdate=true;}
    update({steering:0});batchStudyDetails(THREE,fixed,0);return {group,slots,rotors,calipers,carriers,guidePins,locks,caps,update};
  }

  function buildCoachFinalFit(THREE,mats,dims,frontFinish) {
    const group=new THREE.Group(),fixed=new THREE.Group(),roof=new THREE.Group();group.add(fixed,roof);
    const points=(t,u)=>new THREE.Vector3(...coachGlazingPoint(dims,t,u));
    // Dense continuous seal sweep: exactly the same 3D edge as the side pane.
    for(const side of [-1,1]){
      const edge=[];for(let i=0;i<=64;i++)edge.push(points(i/64,side));
      const seal=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge),96,0.033,10,false),mats.dark);seal.userData.type='continuousGlazingCornerSeal';fixed.add(seal);
      const fine=edge.map(p=>p.clone().add(new THREE.Vector3(0.012,0,side*0.011)));
      const trim=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fine),96,0.006,6,false),mats.alloy);trim.userData.type='glazingSatinEdge';fixed.add(trim);
    }
    // Seal the lower nose/quarter join with a rounded skin, not a gap behind trim.
    for(const side of [-1,1]){
      const positions=[],uv=[],indices=[],edge=coachGlazingPoint(dims,0,side);
      for(let j=0;j<=24;j++)for(let i=0;i<=12;i++){
        const t=j/24,f=i/12,y=0.34+1.13*t,z=side*(1.22+0.035*Math.sin(Math.PI*t)),x=frontFinish.surface.faceX(y,z),ease=0.5-0.5*Math.cos(f*Math.PI);
        positions.push(x+(edge[0]-x)*ease,y+(0.36+(edge[1]-0.36)*t-y)*f,z+(edge[2]-z)*f);uv.push(f,t);
        if(j<24&&i<12){const a=j*13+i,b=a+13;indices.push(a,b,a+1,a+1,b,b+1);}
      }
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
      const paint=mats.paint.clone();paint.side=THREE.DoubleSide;const corner=new THREE.Mesh(geo,paint);corner.userData.type='closedNoseQuarterCorner';fixed.add(corner);
    }
    // Raised front-deck apron face: visible outside, with no floating console ends.
    const ap=[],auv=[],aix=[];for(let j=0;j<=2;j++)for(let i=0;i<=40;i++){const z=(i/20-1)*1.125,top=1.54+0.10*(1-(z/1.18)**2);ap.push(6.002,1.10+(top-1.10)*j/2,z);auv.push(i/40,j/2);if(j<2&&i<40){const a=j*41+i,b=a+41;aix.push(a,b,a+1,a+1,b,b+1);}}
    const ag=new THREE.BufferGeometry();ag.setAttribute('position',new THREE.Float32BufferAttribute(ap,3));ag.setAttribute('uv',new THREE.Float32BufferAttribute(auv,2));ag.setIndex(aix);ag.computeVertexNormals();const apron=new THREE.Mesh(ag,mats.leatherTrim);apron.userData.type='sculptedFrontDeckApron';fixed.add(apron);
    const lampGeo=roundedPart(THREE,0.038,0.028,0.15,0.010,4),lampMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
    const lamps=new THREE.InstancedMesh(lampGeo,lampMat,12),lights=[];lamps.frustumCulled=false;lamps.userData.type='animatedRoofPositionLamps';roof.add(lamps);
    const pose=new THREE.Object3D();
    for(const end of [-1,1])for(let i=0;i<6;i++){const z=(i-2.5)*0.32,x=end>0?5.91-0.10*(z/1.0)**2:-6.60,y=end>0?3.52-0.035*(z/1.0)**2:3.80-0.04*(z/1.0)**2;pose.position.set(x,y,z);pose.rotation.set(0,0,0);pose.updateMatrix();lamps.setMatrixAt(lights.length,pose.matrix);lights.push({end,index:i});}
    // Restrained, original coach identity: no copied operator livery.
    const tex=canvasTex(1536,256,ctx=>{ctx.clearRect(0,0,1536,256);ctx.fillStyle='#d6c6a1';ctx.textAlign='center';ctx.font='bold 118px sans-serif';ctx.fillText('AURA  OBSIDIAN',768,127);ctx.fillStyle='#d9dfdf';ctx.font='38px sans-serif';ctx.fillText('SIGNATURE TOURING  /  55',768,209);});
    if(tex)for(const side of [-1,1]){const label=new THREE.Mesh(new THREE.PlaneGeometry(2.65,0.44),new THREE.MeshBasicMaterial({map:tex,transparent:true}));label.position.set(1.90,1.92,side*1.292);label.rotation.y=side>0?0:Math.PI;label.userData.type='obsidianCoachSideName';fixed.add(label);}
    const frontTex=canvasTex(768,96,ctx=>{ctx.clearRect(0,0,768,96);ctx.fillStyle='#eadcb9';ctx.font='bold 66px sans-serif';ctx.textAlign='center';ctx.fillText('OBSIDIAN',384,72);});
    if(frontTex){const label=new THREE.Mesh(new THREE.PlaneGeometry(0.95,0.09),new THREE.MeshBasicMaterial({map:frontTex,transparent:true}));label.rotation.y=Math.PI/2;label.position.set(5.95,3.455,0);label.userData.type='obsidianFrontName';fixed.add(label);}
    // Upper belt decoration is above every tyre opening, and stops at the entry.
    for(const side of [-1,1])for(const [lo,hi]of(side>0?[[-5.8,-0.52],[0.52,4.3]]:[[-5.8,4.3]])){
      const pts=[[lo,1.67,side*1.291],[(lo+hi)/2,1.68,side*1.293],[hi,1.78,side*1.291]].map(p=>new THREE.Vector3(...p));
      const ribbon=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,0.011,6,false),mats.warmTrim);ribbon.userData.type='obsidianLiveryRibbon';fixed.add(ribbon);
    }
    const color=new THREE.Color();
    function update(state,time){roof.visible=!state.cutaway;
      for(let i=0;i<lights.length;i++){const l=lights[i],animated=state.roofMode==='arrival',on=state.roofMode!=='off'&&(state.headlights||animated),phase=(time*1.2)%1;
        const brightness=on?(animated?0.15+0.85*Math.max(0,1-Math.abs(phase-l.index/7)*4):0.62):0.035;
        VC.setHexSrgb(color,l.end>0?0xffe8bc:0xe81912,lamps.material).multiplyScalar(brightness);lamps.setColorAt(i,color);
      }if(lamps.instanceColor)lamps.instanceColor.needsUpdate=true;
    }
    // Names retain transparent draw ordering; opaque/ribbon components batch safely.
    const labels=fixed.children.filter(o=>['obsidianCoachSideName','obsidianFrontName'].includes(o.userData.type));for(const l of labels)fixed.remove(l);cutCoachDriverDoor(THREE,fixed);batchStudyDetails(THREE,fixed,0);if(labels.length)fixed.add(...labels);
    return {group,roof,lamps,lights,update};
  }

  // Experience-only styling: common surface datums and actual replaceable kits.
  function buildCoachNoseSurface(THREE,mats,dims) {
    const positions=[],uv=[],indices=[],rows=24,cols=48;
    const faceX=(y,z)=>dims.L/2-0.292+0.070*Math.sin(Math.PI*Math.max(0,Math.min(1,(y-0.34)/1.13)))-0.16*(z/1.24)**2;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const t=j/rows,y=0.34+1.13*t,u=2*i/cols-1,z=u*(1.22+0.035*Math.sin(Math.PI*t));
      positions.push(faceX(y,z),y,z);uv.push(i/cols,t);
      if(j<rows&&i<cols){const a=j*(cols+1)+i,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1);}
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,mats.paint);mesh.userData={type:'continuousSculptedNose',sharedSurfaceDatum:true};return {mesh,faceX};
  }

  function buildCoachRaisedBadge(THREE,material,radius) {
    const group=new THREE.Group();group.userData={type:'mercedesThreePointedStar',raised:true,depth:0.025};
    const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,radius*0.060,12,64),material);ring.position.z=0.014;group.add(ring);
    for(let i=0;i<3;i++){
      const a=Math.PI/2+i*2*Math.PI/3,c=Math.cos(a),s=Math.sin(a),shape=new THREE.Shape();
      shape.moveTo(-s*radius*0.11,c*radius*0.11);shape.lineTo(c*radius*0.95,s*radius*0.95);shape.lineTo(s*radius*0.11,-c*radius*0.11);shape.closePath();
      const ray=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:0.019,bevelEnabled:true,bevelSegments:2,bevelSize:0.003,bevelThickness:0.003}),material);group.add(ray);
    }return group;
  }

  function buildCoachEntryShieldKit(THREE,mats) {
    const group=new THREE.Group(),metal=new THREE.Group();group.add(metal);
    const satin=mats.alloy,glass=mats.lensClear.clone();glass.color.setHex(0xa9bab2);glass.opacity=0.46;glass.side=THREE.DoubleSide;
    const panel=(type,size,at,material)=>{const mesh=new THREE.Mesh(roundedPart(THREE,...size,0.018,5),material);mesh.position.set(...at);mesh.userData.type=type;group.add(mesh);return mesh;};
    // Shields flank the stepwell, protecting the adjacent seat pairs without bridging the aisle.
    for(const x of [-0.52,0.52]){
      panel('entrySeatProtectiveGlass',[0.025,0.77,0.82],[x,2.105,0.79],glass);
      panel('entryShieldPaddedBase',[0.045,0.22,0.87],[x,1.64,0.79],mats.leatherTrim);
      for(const z of [0.36,1.22])studyLink(THREE,metal,satin,'entryShieldPost',[x,1.53,z],[x,2.48,z],0.019);
      studyLink(THREE,metal,mats.chrome,'entryShieldHandrail',[x,2.50,0.36],[x,2.50,1.22],0.024);
      studyLink(THREE,metal,mats.warmTrim,'entryShieldLowerRail',[x,1.75,0.37],[x,1.75,1.21],0.010);
    }
    batchStudyDetails(THREE,metal,0);return {group};
  }

  function buildCoachCurtainKit(THREE,mats) {
    const group=new THREE.Group(),fixed=new THREE.Group();group.add(fixed);group.userData.type='adaptiveCurtainKit';
    const bays=[];
    for(const side of [-1,1])for(const [lo,hi]of(side===1?[[-5.40,-0.54],[0.54,3.82]]:[[-5.40,3.63]])){
      const n=Math.ceil((hi-lo)/1.32),w=(hi-lo)/n;
      for(let i=0;i<n;i++)bays.push({side,lo:lo+i*w+0.035,hi:lo+(i+1)*w-0.035});
      studyLink(THREE,fixed,mats.alloy,'continuousCurtainTrack',[lo,3.405,side*1.17],[hi,3.405,side*1.17],0.012);
    }
    const geo=new THREE.PlaneGeometry(1,0.99,40,10),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,0.018*Math.cos((x+0.5)*Math.PI*16)+0.006*Math.cos((y+0.5)*Math.PI));}
    geo.computeVertexNormals();const fabric=mats.leather.clone();fabric.color.setHex(0x60554b);fabric.map=coachQuiltTexture(THREE,false);fabric.roughness=0.88;fabric.clearcoat=0;fabric.side=THREE.DoubleSide;
    const drapes=new THREE.InstancedMesh(geo,fabric,bays.length*2);drapes.userData={type:'adjustablePleatedCurtains',bays:bays.length,panels:bays.length*2};drapes.frustumCulled=false;group.add(drapes);
    // Tiebacks scale with the drapes; one draw call, not dozens of curtain meshes.
    const ties=new THREE.InstancedMesh(roundedPart(THREE,1,0.037,0.014,0.006,3),mats.warmTrim,bays.length*2);ties.frustumCulled=false;ties.userData.type='curtainTiebacks';group.add(ties);
    const pose=new THREE.Object3D();let coverage=0.5;
    function update(state,time,dt=0){const goal={wrapped:0.11,half:0.50,closed:1}[state.curtains]??0.50;coverage+=(goal-coverage)*(dt>0?1-Math.exp(-dt*5):0);
      let i=0;for(const b of bays)for(const end of [-1,1]){
        const width=(b.hi-b.lo)*coverage/2,x=end<0?b.lo+width/2:b.hi-width/2;
        pose.position.set(x,2.87,b.side*1.185);pose.rotation.set(0,b.side>0?Math.PI:0,0);pose.scale.set(width,1,1);pose.updateMatrix();drapes.setMatrixAt(i,pose.matrix);
        pose.position.y=2.64;pose.position.z=b.side*1.16;pose.scale.set(width,1,coverage<0.25?1:0);pose.updateMatrix();ties.setMatrixAt(i++,pose.matrix);
      }drapes.instanceMatrix.needsUpdate=true;ties.instanceMatrix.needsUpdate=true;drapes.userData.coverage=coverage;
    }update({curtains:'half'},0,0);batchStudyDetails(THREE,fixed,0);return {group,drapes,ties,bays,update};
  }

  function buildCoachConnectedFinish(THREE,mats,dims,axle) {
    const group=new THREE.Group(),fixed=new THREE.Group(),exterior=new THREE.Group(),archLights=[];group.add(fixed,exterior);
    const pipe=(parent,type,points,r,material)=>{const mesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),48,r,8,false),material);mesh.userData.type=type;parent.add(mesh);return mesh;};
    for(const side of [-1,1]){
      for(const [lo,hi]of(side===1?[[-6.18,-0.49],[0.49,4.34]]:[[-6.18,4.34]])){
        pipe(exterior,'continuousBodyShoulder',[[lo,2.265,side*1.276],[(lo+hi)/2,2.265,side*1.284],[hi,2.265,side*1.276]],0.019,mats.dark);
        pipe(exterior,'satinBodyEdge',[[lo,2.30,side*1.283],[(lo+hi)/2,2.30,side*1.289],[hi,2.30,side*1.283]],0.007,mats.warmTrim);
      }
      for(const x of Object.values(axle)){
        const material=mats.lampDRL.clone();material.color.setHex(0xe9cd91);material.emissive.setHex(0xf5cb76);material.emissiveIntensity=0.6;
        const points=[];for(let i=0;i<=36;i++){const a=0.06+(Math.PI-0.12)*i/36;points.push([x+0.596*Math.cos(a),0.52175+0.596*Math.sin(a),side*1.283]);}
        archLights.push(pipe(exterior,'wheelCasingLightGuide',points,0.010,material));
      }
    }
    // A consistent rounded lower rear and diffuser, framing rather than hiding service access.
    const surroundShape=new THREE.Shape();surroundShape.moveTo(-1.24,0.63);surroundShape.lineTo(1.24,0.63);surroundShape.lineTo(1.24,1.90);surroundShape.lineTo(-1.24,1.90);surroundShape.closePath();
    const hatchOpening=new THREE.Path();hatchOpening.moveTo(-0.825,0.785);hatchOpening.lineTo(-0.825,1.855);hatchOpening.lineTo(0.825,1.855);hatchOpening.lineTo(0.825,0.785);hatchOpening.closePath();surroundShape.holes.push(hatchOpening);
    const surround=new THREE.Mesh(new THREE.ExtrudeGeometry(surroundShape,{depth:0.022,bevelEnabled:true,bevelSize:0.005,bevelThickness:0.005,bevelSegments:3}),mats.paint);surround.rotation.y=Math.PI/2;surround.position.x=-6.57;surround.userData.type='sealedRearServiceSurround';exterior.add(surround);
    const bumper=new THREE.Mesh(roundedPart(THREE,0.40,0.36,2.55,0.12,6),mats.paint);bumper.position.set(-6.45,0.49,0);bumper.userData.type='roundedRearValance';exterior.add(bumper);
    const diffuser=new THREE.Mesh(roundedPart(THREE,0.08,0.13,1.62,0.045,5),mats.dark);diffuser.position.set(-6.70,0.40,0);diffuser.userData.type='rearDiffuserRecess';exterior.add(diffuser);
    for(const z of [-0.56,-0.28,0,0.28,0.56])studyLink(THREE,exterior,mats.alloy,'rearDiffuserFin',[-6.745,0.36,z],[-6.745,0.44,z],0.010);
    for(const z of [-0.93,-0.36,0.36,0.93]){const sensor=new THREE.Mesh(new THREE.CylinderGeometry(0.024,0.024,0.009,20),mats.dark);sensor.rotation.z=Math.PI/2;sensor.position.set(-6.655,0.53,z);sensor.userData.type='rearParkingSensor';exterior.add(sensor);}
    const rearBadge=buildCoachRaisedBadge(THREE,mats.chrome,0.105);rearBadge.rotation.y=-Math.PI/2;rearBadge.position.set(-6.604,2.00,0);exterior.add(rearBadge);
    // Bridge the empty visual gap from console to windscreen with a fitted cowl shelf.
    const shelf=new THREE.Mesh(roundedPart(THREE,0.44,0.085,2.24,0.035,5),mats.dashTop);shelf.position.set(5.88,1.48,0);shelf.userData.type='fittedDashToFasciaCowl';fixed.add(shelf);
    pipe(fixed,'dashboardEdgeAmbient',[[5.64,1.525,-1.08],[5.68,1.525,0],[5.64,1.525,1.08]],0.009,mats.warmTrim);
    // Original, local route/readiness display. No live transport service is implied.
    const displayMat=new THREE.MeshBasicMaterial({color:0xffffff}),display=new THREE.Mesh(new THREE.PlaneGeometry(0.48,0.18),displayMat);display.rotation.y=-Math.PI/2;display.position.set(4.45,3.08,0.55);display.userData.type='connectedJourneyDisplay';fixed.add(display);
    const housing=new THREE.Mesh(roundedPart(THREE,0.045,0.22,0.52,0.02,5),mats.dark);housing.position.set(4.48,3.08,0.55);fixed.add(housing);studyLink(THREE,fixed,mats.alloy,'journeyDisplayMount',[4.48,3.18,0.55],[4.48,3.32,0.55],0.016);
    const haloMat=mats.lampDRL.clone();haloMat.emissive.setHex(0x87e2b0);haloMat.color.setHex(0x9ee8b5);
    const halo=pipe(exterior,'smartEntryHalo',[[-0.475,1.12,1.306],[-0.475,2.92,1.306],[-0.40,2.99,1.306],[0.40,2.99,1.306],[0.475,2.92,1.306],[0.475,1.12,1.306]],0.009,haloMat);
    let signature='',texture=null;
    function update(state){
      exterior.visible=!state.cutaway;for(const light of archLights)light.material.emissiveIntensity=state.wheelLights?1.4:0;
      halo.material.emissiveIntensity=state.smartBoarding?1.4:0.08;
      const sig=[state.smartBoarding,state.doors,state.parkingBrake,state.gear,state.curtains].join('|');
      if(sig!==signature){signature=sig;const card=canvasTex(896,320,ctx=>{ctx.fillStyle='#0a1212';ctx.fillRect(0,0,896,320);ctx.fillStyle='#dbb977';ctx.font='bold 32px sans-serif';ctx.fillText('AURA CONNECT  /  LOCAL SIM',28,53);ctx.fillStyle='#e7eee5';ctx.font='bold 50px sans-serif';ctx.fillText(state.smartBoarding?'WELCOME ABOARD':'NAIROBI  /  TOURING',28,130);ctx.fillStyle='#a1dec0';ctx.font='29px sans-serif';ctx.fillText('55 PLACES  •  '+(state.doors?'ENTRY OPEN':'ENTRY CLOSED'),28,205);ctx.fillText((state.parkingBrake?'PARK SECURED':'PARK RELEASED')+'  /  '+state.gear+'  /  '+state.curtains.toUpperCase(),28,265);});if(card){if(texture)texture.dispose();texture=card;displayMat.map=card;displayMat.needsUpdate=true;}}
    }
    // Only fixed opaque details are batched; lights and displays retain their handles.
    const face=display;fixed.remove(face);cutCoachDriverDoor(THREE,exterior);batchStudyDetails(THREE,fixed,0);fixed.add(face);
    return {group,exterior,archLights,halo,display,rearBadge,update};
  }

  // Each factory returns a detached manufactured subassembly. The same factory
  // supplies the bench replacement and the fitted part: no decorative-only proxy.
  function coachFinishingFactories(THREE,mats) {
    const rounded=(g,type,size,at,material,r=0.025)=>{const m=new THREE.Mesh(roundedPart(THREE,...size,r,4),material);m.position.set(...at);m.userData.type=type;g.add(m);return m;};
    const pipe=(g,type,points,r,material)=>{const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,r,8,false),material);m.userData.type=type;g.add(m);return m;};
    const button=(g,key,label,at,size=[0.018,0.042,0.065])=>{
      const b=rounded(g,'touchResponsiveKey',size,at,mats.dark,0.008);b.userData={type:'touchResponsiveKey',control:key,label};
      const material=mats.lampDRL.clone();material.color.setHex(0xf9dfa1);material.emissive.setHex(0xcfa762);material.emissiveIntensity=0.3;
      const led=rounded(b,'keyIllumination',[0.008,0.005,0.035],[0.014,0.012,0],material,0.002);
      return {mesh:b,led,key};
    };
    return {
      dashboard(){return buildModernDashShell(THREE,mats);},
      deck_trim(){return buildCoachDeckTrim(THREE,mats);},
      enclosure(){return buildCoachEnclosureKit(THREE,mats);},
      mirrors(){return buildCoachMirrorKit(THREE,mats);},
      running_gear(){return buildCoachWheelHardwareKit(THREE,mats);},
      entry_guard(){return buildCoachEntryShieldKit(THREE,mats);},
      curtains(){return buildCoachCurtainKit(THREE,mats);},
      powerpack(){
        const group=new THREE.Group(),fixed=new THREE.Group();group.add(fixed);
        const engine=buildEngineOM470(THREE,mats);engine.scale.setScalar(0.58);group.add(engine);
        rounded(fixed,'engineServiceCradle',[1.12,0.075,0.90],[0,0.025,0],mats.engineBlock);
        for(const z of [-0.43,0.43])for(const x of [-0.42,0.42])rounded(fixed,'engineIsolationMount',[0.12,0.09,0.10],[x,0.11,z],mats.rubber);
        const filter=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,0.42,24),mats.dark);filter.rotation.z=Math.PI/2;filter.position.set(0.03,0.56,-0.42);filter.userData.type='engineAirFilterCanister';fixed.add(filter);
        for(const x of [-0.12,0.17]){const ring=new THREE.Mesh(new THREE.TorusGeometry(0.132,0.008,6,20),mats.engineAlu);ring.rotation.y=Math.PI/2;ring.position.set(x,0.56,-0.42);fixed.add(ring);}
        pipe(fixed,'turboIntakeHose',[[0.24,0.56,-0.42],[0.48,0.51,-0.38],[0.40,0.34,-0.20]],0.047,mats.rubber);
        pipe(fixed,'chargeAirPipe',[[-0.28,0.57,0.20],[-0.47,0.65,0.37],[-0.46,0.25,0.47],[0.35,0.23,0.47]],0.030,mats.engineAlu);
        pipe(fixed,'coolantReturnHose',[[0.25,0.46,0.16],[0.43,0.61,0.23],[0.50,0.57,0.40]],0.022,mats.rubber);
        rounded(fixed,'expansionReservoir',[0.18,0.22,0.17],[0.43,0.70,0.35],mats.headliner);
        const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.033,0.033,0.025,12),mats.copper);cap.position.set(0.43,0.823,0.35);cap.userData.type='coolantServiceCap';fixed.add(cap);
        rounded(fixed,'turboHeatShield',[0.29,0.31,0.025],[-0.39,0.42,0.29],mats.alloy);
        for(let i=0;i<6;i++)rounded(fixed,'engineServiceHarnessClip',[0.025,0.035,0.032],[-0.30+i*0.12,0.60,0.12],mats.dark,0.008);
        pipe(fixed,'engineServiceLoom',[[-0.36,0.60,0.12],[0.08,0.61,0.12],[0.38,0.46,0.15]],0.012,mats.rubber);
        batchStudyDetails(THREE,fixed,0);return {group};
      },
      exhaust(){
        const group=new THREE.Group(),fixed=new THREE.Group();group.add(fixed);
        rounded(fixed,'scrAftertreatmentCase',[0.74,0.27,0.30],[-0.15,0.06,0],mats.engineAlu,0.06);
        for(const x of [-0.42,0.10])rounded(fixed,'scrRetainingBand',[0.035,0.29,0.32],[x,0.06,0],mats.engineBlock,0.01);
        rounded(fixed,'exhaustHeatShield',[0.82,0.018,0.38],[-0.15,0.215,0],mats.alloy,0.007);
        pipe(fixed,'exhaustDownpipe',[[0.25,0.12,0],[0.37,0.23,0.07],[0.48,0.27,0.18]],0.041,mats.engineAlu);
        pipe(fixed,'heavySideExhaustPipe',[[-0.52,0.06,0],[-1.04,0.00,0],[-1.10,-0.01,-0.22],[-1.10,-0.01,-0.65]],0.070,mats.engineBlock);
        for(const x of [-0.70,-1.04])studyLink(THREE,fixed,mats.rubber,'exhaustFlexibleHanger',[x,0.17,-0.05],[x,0.04,-0.05],0.016);
        for(const x of [-0.12,0.08])rounded(fixed,'exhaustSensor',[0.04,0.07,0.05],[x,0.235,0],mats.copper,0.006);
        batchStudyDetails(THREE,fixed,0);
        const tip=new THREE.Mesh(new THREE.LatheGeometry([[0.070,-0.09],[0.085,-0.09],[0.085,0.09],[0.070,0.09],[0.070,-0.09]].map(p=>new THREE.Vector2(...p)),48),mats.chrome);tip.rotation.x=-Math.PI/2;tip.position.set(-1.10,-0.01,-0.69);tip.userData={type:'hollowPolishedExhaustOutlet',exit:'left side',outerDiameter:0.17};group.add(tip);
        const soot=new THREE.Mesh(new THREE.CircleGeometry(0.069,32),mats.dark);soot.rotation.y=Math.PI;soot.position.set(-1.10,-0.01,-0.70);soot.userData.type='recessedExhaustSootBaffle';group.add(soot);
        return {group};
      },
      underbody(){
        const group=new THREE.Group(),fixed=new THREE.Group(),guards=new THREE.Group();group.add(fixed,guards);
        for(const side of [-1,1])rounded(fixed,'distinctChassisRail',[10.7,0.10,0.075],[-0.25,0.37,side*0.69],mats.engineBlock);
        for(const x of [-4.8,-4.0,-1.15,0.65,2.7,4.0])rounded(fixed,'underfloorCrossmember',[0.065,0.07,1.39],[x,0.39,0],mats.engineAlu);
        rounded(fixed,'protectedFuelTank',[1.25,0.22,0.60],[1.55,0.405,-0.65],mats.engineAlu,0.06);
        for(const x of [1.11,1.99])rounded(fixed,'fuelTankStrap',[0.035,0.24,0.63],[x,0.405,-0.65],mats.dark,0.01);
        rounded(fixed,'sealedBatteryBox',[0.64,0.22,0.43],[2.70,0.405,-0.66],mats.dark);
        for(const x of [2.50,2.87])rounded(fixed,'batteryBoxLatch',[0.04,0.05,0.025],[x,0.42,-0.89],mats.chrome,0.007);
        for(const x of [-0.93,-0.57]){const tank=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.085,0.46,20),mats.engineBlock);tank.rotation.x=Math.PI/2;tank.position.set(x,0.43,-0.70);tank.userData.type='pneumaticAirReservoir';fixed.add(tank);}
        pipe(fixed,'protectedAirLine',[[-1.2,0.51,-0.58],[-0.1,0.51,-0.58],[0.7,0.50,-0.58]],0.009,mats.copper);
        pipe(fixed,'underfloorHarness',[[-4.0,0.46,0.54],[-1.0,0.46,0.54],[2.9,0.46,0.54]],0.014,mats.rubber);
        for(const [x,length]of[[-3.55,1.25],[-1.3,0.70],[1.5,1.65]]){
          // Recessed behind the structure (y .525 — above the rails/tanks): from
          // below the rails, crossmembers and tanks read as the structured bottom.
          rounded(guards,'removableBellyGuard',[length,0.035,0.86],[x,0.525,0],mats.dark,0.012);
          for(const dx of [-0.35,0.35])for(const z of [-0.34,0.34])rounded(guards,'bellyGuardFastener',[0.018,0.012,0.018],[x+dx*length,0.545,z],mats.alloy,0.003);
        }
        for(const side of [-1,1])rounded(fixed,'bellyLongitudinalStringer',[9.6,0.05,0.05],[-0.25,0.30,side*0.34],mats.engineAlu);
        const spare=new THREE.Mesh(new THREE.TorusGeometry(0.50,0.155,12,28),mats.rubber);spare.rotation.x=Math.PI/2;spare.position.set(-2.62,0.335,0.42);spare.userData.type='underslungSpareWheel';fixed.add(spare);
        batchStudyDetails(THREE,fixed,0);batchStudyDetails(THREE,guards,0);return {group,guards,update(state){guards.visible=!state.bellyOpen;}};
      },
      rear_lamps(){
        const group=new THREE.Group(),fixed=new THREE.Group(),tails=[],brakes=[],reverse=[],segments=[];group.add(fixed);
        for(const side of [-1,1]){
          const sh=new THREE.Shape();sh.moveTo(-0.17,-0.45);sh.lineTo(0.17,-0.45);sh.lineTo(0.17,0.45);sh.lineTo(-0.17,0.45);sh.closePath();
          const hole=new THREE.Path();hole.moveTo(-0.137,-0.405);hole.lineTo(-0.137,0.405);hole.lineTo(0.137,0.405);hole.lineTo(0.137,-0.405);hole.closePath();sh.holes.push(hole);
          const socket=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:0.17,bevelEnabled:true,bevelSize:0.008,bevelThickness:0.008,bevelSegments:3}),mats.dark);socket.rotation.y=Math.PI/2;socket.position.set(-0.075,1.03,side*1.025);socket.userData.type='sealedRearLampSocket';fixed.add(socket);
          rounded(fixed,'opaqueRearLampBack',[0.025,0.87,0.33],[0.105,1.03,side*1.025],mats.dark,0.012);
          const cover=mats.lensClear.clone();cover.color.setHex(0x8c2222);cover.opacity=0.16;cover.roughness=0.10;
          rounded(group,'rearLampOuterSealedCover',[0.018,0.86,0.31],[-0.094,1.03,side*1.025],cover,0.008);
          const points=[[0,1.40,side*0.94],[-0.025,1.40,side*1.12],[-0.03,1.29,side*1.15],[-0.03,0.80,side*1.15],[-0.01,0.72,side*1.07]];
          const red=new THREE.MeshStandardMaterial({color:0x4d0303,emissive:0xff0200,emissiveIntensity:0.10,roughness:0.22,toneMapped:false});tails.push(pipe(group,'rearCLightGuide',points,0.018,red));
          const brake=rounded(group,'separateBrakeLens',[0.025,0.28,0.056],[-0.04,1.12,side*0.96],red.clone(),0.01);brakes.push(brake);
          const white=mats.lampDRL.clone();white.emissiveIntensity=0;reverse.push(rounded(group,'rearReverseLens',[0.025,0.038,0.15],[-0.04,0.77,side*0.98],white,0.01));
          for(let i=0;i<4;i++){
            const amber=mats.amber.clone();amber.emissiveIntensity=0;
            const mesh=rounded(group,'sequentialIndicatorCell',[0.025,0.048,0.035],[-0.045,0.88,side*(0.94+i*0.047)],amber,0.008);segments.push({mesh,index:i});
          }
        }
        batchStudyDetails(THREE,fixed,0);return {group,tails,brakes,reverse,segments,update(state,time){
          for(const m of tails)m.material.emissiveIntensity=state.headlights?1.6:0.12;
          for(const m of brakes)m.material.emissiveIntensity=state.serviceBrake?3:0.12;
          for(const m of reverse)m.material.emissiveIntensity=state.gear==='R'?2.5:0;
          const cycle=(time%0.8)/0.8;for(const s of segments)s.mesh.material.emissiveIntensity=state.hazards&&cycle<0.65&&cycle>(s.index*0.10)?2.8:0;
        }};
      },
      steering(){
        const group=new THREE.Group(),fixed=new THREE.Group(),keys=[];group.add(fixed);
        const leather=mats.leatherTrim.clone();leather.color.setHex(0x070605);leather.roughness=0.75;leather.envMapIntensity=0.25;
        const rim=new THREE.Mesh(new THREE.TorusGeometry(0.235,0.030,12,48),leather);rim.userData.type='nappaSteeringRim';fixed.add(rim);
        const stitch=new THREE.Mesh(new THREE.TorusGeometry(0.216,0.0022,4,64),mats.warmTrim);stitch.position.z=0.023;fixed.add(stitch);
        for(const side of [-1,1]){
          const spoke=rounded(fixed,'sculptedWheelSpoke',[0.14,0.085,0.035],[side*0.12,-0.055,0],mats.dark,0.024);spoke.rotation.z=-side*0.25;
          const edge=rounded(fixed,'wheelSatinSpokeEdge',[0.14,0.009,0.012],[side*0.12,-0.097,0.025],mats.alloy,0.004);edge.rotation.z=-side*0.25;
          const controls=side<0?[['volumeDown','−'],['volumeUp','+'],['mute','M'],['screens','TV'],['cabinLights','L'],['page','MENU']]:[['headlights','H'],['hazards','!'],['doors','D'],['wipers','W'],['phone','TEL'],['horn','●']];
          controls.forEach(([key,label],i)=>{
            const b=rounded(group,'steeringTouchKey',[0.032,0.022,0.016],[side*(0.10+(i%2)*0.043),-0.025-Math.floor(i/2)*0.027,0.029],mats.dashLower,0.006);b.userData={type:'steeringTouchKey',control:key,label};
            const mat=mats.lampDRL.clone();mat.color.setHex(0xffedbf);mat.emissive.setHex(0xe9be71);mat.emissiveIntensity=0.35;
            const glyph=rounded(b,'steeringKeyGlyph',[0.015,0.003,0.003],[0,0,0.011],mat,0.001);const tex=canvasTex(96,64,ctx=>{ctx.clearRect(0,0,96,64);ctx.fillStyle='#ffe7ad';ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.fillText(label,48,44);});
            if(tex){const face=new THREE.Mesh(new THREE.PlaneGeometry(0.027,0.018),new THREE.MeshBasicMaterial({map:tex,transparent:true}));face.position.z=0.014;b.add(face);}
            keys.push({mesh:b,led:glyph,key});
          });
        }
        const lower=rounded(fixed,'splitLowerWheelSpoke',[0.07,0.15,0.032],[0,-0.13,0],mats.alloy,0.015);lower.rotation.z=0;
        rounded(fixed,'steeringAirbagPad',[0.16,0.13,0.070],[0,0,0.005],leather,0.05);
        const logo=buildMercedesMark(THREE,mats.chrome,0.045);logo.position.z=0.047;fixed.add(logo);
        // Batch only leaves; retain logo's group and all responsive key meshes.
        const badge=logo;fixed.remove(badge);batchStudyDetails(THREE,fixed,0);fixed.add(badge);
        return {group,keys,update(state){for(const k of keys)k.led.material.emissiveIntensity=(state[k.key]||k.key==='mute'&&state.mute)?1.6:0.24;}};
      },
      switchgear(){
        const group=new THREE.Group(),fixed=new THREE.Group(),keys=[];group.add(fixed);
        rounded(fixed,'climateTouchPanel',[0.045,0.09,0.57],[0.51,0.215,-0.34],mats.dark);
        [['temperatureDown','C−'],['temperatureUp','C+'],['fanSpeed','FAN'],['stepLights','STEP']].forEach(([key,label],i)=>keys.push(button(group,key,label,[0.542,0.218,-0.55+i*0.14],[0.022,0.055,0.115])));
        rounded(fixed,'dashboardAmbientInlay',[0.025,0.016,1.43],[0.37,0.29,-0.33],mats.warmTrim,0.006);
        rounded(fixed,'driverDocumentPocket',[0.08,0.18,0.20],[0.32,-0.31,0.45],mats.leatherTrim);
        const legend=canvasTex(1024,128,ctx=>{ctx.fillStyle='#161714';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#e5cb91';ctx.font='bold 35px sans-serif';ctx.textAlign='center';['TEMP −','TEMP +','FAN','STEPS'].forEach((t,i)=>ctx.fillText(t,128+i*256,85));});
        if(legend){const m=new THREE.Mesh(new THREE.PlaneGeometry(0.55,0.067),new THREE.MeshBasicMaterial({map:legend}));m.rotation.y=Math.PI/2;m.position.set(0.558,0.215,-0.34);fixed.add(m);}
        batchStudyDetails(THREE,fixed,0);return {group,keys,update(state){for(const k of keys)k.led.material.emissiveIntensity=state[k.key]?1.4:0.22;}};
      },
      partition(){
        const group=new THREE.Group(),fixed=new THREE.Group(),lights=new THREE.Group();group.add(fixed,lights);
        for(const [a,b]of[[-1.19,-0.31],[0.37,1.19]]){
          rounded(fixed,'lowUpholsteredCabinBulkhead',[0.055,0.38,b-a-0.04],[3.82,1.58,(a+b)/2],mats.cognac,0.022);
          pipe(fixed,'paddedBulkheadRail',[[3.82,1.78,a+0.02],[3.82,1.80,(a+b)/2],[3.82,1.78,b-0.02]],0.025,mats.leatherTrim);
        }
        const warm=mats.lampDRL.clone();warm.color.setHex(0xffdaa0);warm.emissive.setHex(0xffc46a);warm.emissiveIntensity=0.9;
        for(let i=0;i<5;i++)rounded(lights,'entryNosingDiffuser',[0.81,0.018,0.026],[0,0.344+i*0.29625,1.292-i*0.22],warm,0.007);
        for(const x of [-0.47,0.47])rounded(lights,'entryJambRibbon',[0.012,1.68,0.018],[x,1.80,1.307],warm,0.005);
        cutCoachDriverDoor(THREE,fixed);batchStudyDetails(THREE,fixed,0);batchStudyDetails(THREE,lights,0);
        return {group,lights,update(state){for(const mesh of lights.children)mesh.material.emissiveIntensity=state.stepLights?1.4:0;}};
      }
    };
  }

  function createCoachFinishingWorkshop(THREE,mats) {
    const factories=coachFinishingFactories(THREE,mats),records=new Map(),pending=new Map(),bench=new THREE.Group();bench.userData.type='coachManufacturingBench';bench.position.set(0,1.75,4.3);bench.visible=false;
    const labels={dashboard:'Curved Comfort-style dashboard mouldings',deck_trim:'Driver lounge flooring / leather / cabin speakers',enclosure:'Cockpit tub + belly / wheel-well covers',mirrors:'Roof-hung mirrors / fold / adjustment / heat',running_gear:'Brake rotors / calipers / axle fastenings',entry_guard:'Middle-entry seat shields',curtains:'Adaptive pleated curtains + tracks',powerpack:'Engine service pack',exhaust:'Exhaust / SCR / hollow outlet',underbody:'Underfloor systems + belly guards',rear_lamps:'Curved rear LED lamp pair',steering:'Leather multifunction steering wheel',switchgear:'Climate / demist / touch keys',partition:'Cockpit partition + stair ribbons'};
    const history=[];
    function make(id){if(!Object.prototype.hasOwnProperty.call(factories,id))return null;const part=factories[id]();part.group.userData={...part.group.userData,type:'manufacturedCoachPart',partId:id,stage:'manufactured'};history.push({id,event:'manufactured'});return part;}
    function fit(id,parent,position){const part=make(id);if(!part)return null;const mount=new THREE.Group();mount.position.set(...position);mount.userData={type:'fittedCoachPart',partId:id,stage:'assembled'};mount.add(part.group);parent.add(mount);records.set(id,{id,label:labels[id],mount,live:part,revision:1});history.push({id,event:'assembled'});return mount;}
    const sharedMaterials=new Set(Object.values(mats)),sharedTextures=new Set(Object.values(mats).flatMap(m=>[m.map,m.bumpMap,m.roughnessMap].filter(Boolean)));
    function dispose(part){const materials=new Set(),textures=new Set();part.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!sharedMaterials.has(o.material)){materials.add(o.material);if(o.material.map&&!sharedTextures.has(o.material.map))textures.add(o.material.map);}});for(const t of textures)t.dispose();for(const m of materials)m.dispose();}
    function showPending(id){const part=pending.get(id);if(!part){bench.visible=false;return false;}for(const child of bench.children.slice())bench.remove(child);bench.add(part.previewRoot);bench.visible=true;return true;}
    function manufacture(id){
      const part=make(id);if(!part)return false;if(pending.has(id))dispose(pending.get(id));
      const box=new THREE.Box3().setFromObject(part.group),centre=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
      part.previewRoot=new THREE.Group();part.previewRoot.scale.setScalar(2.6/Math.max(size.x,size.y,size.z));part.group.position.copy(centre).multiplyScalar(-1);part.previewRoot.add(part.group);
      pending.set(id,part);part.group.userData.stage='bench inspection';showPending(id);return true;
    }
    function assemble(id){const record=records.get(id),part=pending.get(id);if(!record||!part)return false;dispose(record.live);record.mount.remove(record.live.group);part.group.position.set(0,0,0);part.group.scale.set(1,1,1);record.mount.add(part.group);part.group.userData.stage='assembled';record.live=part;record.revision++;pending.delete(id);history.push({id,event:'assembled'});bench.visible=false;if(api.onAssembly)api.onAssembly(id);return true;}
    const api={bench,records,history,fit,manufacture,assemble,showPending,onAssembly:null,hide(){bench.visible=false;},list(){return Array.from(records.values(),r=>({id:r.id,label:r.label,revision:r.revision,pending:pending.has(r.id),stage:pending.has(r.id)?'manufactured / ready to assemble':'assembled'}));},update(state,time,dt){for(const r of records.values())if(r.live.update)r.live.update(state,time,dt);},pendingPart:id=>pending.get(id)};
    return api;
  }

  // Recognisable three tapered rays within a chrome ring, not crossed bars.
  function buildMercedesMark(THREE,material,radius) {
    const group=new THREE.Group();group.userData={type:'mercedesThreePointedStar',brand:'Mercedes-Benz'};
    group.add(new THREE.Mesh(new THREE.TorusGeometry(radius,radius*0.055,10,48),material));
    for(let i=0;i<3;i++){
      const a=Math.PI/2+i*Math.PI*2/3,c=Math.cos(a),s=Math.sin(a),r=radius;
      const vertices=[0,0,r*0.07,-s*r*0.105,c*r*0.105,0,c*r*0.96,s*r*0.96,0, 0,0,r*0.07,c*r*0.96,s*r*0.96,0,s*r*0.105,-c*r*0.105,0];
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex([0,2,1,3,5,4]);geometry.computeVertexNormals();
      group.add(new THREE.Mesh(geometry,material));
    }
    return group;
  }

  function coachQuiltTexture(THREE,carpet) {
    const texture=canvasTex(256,256,ctx=>{
      ctx.fillStyle=carpet?'#29231f':'#8c6b51';ctx.fillRect(0,0,256,256);
      for(let y=0;y<256;y+=4)for(let x=0;x<256;x+=4){ctx.fillStyle=((x*13+y*7)%17)<8?'#ffffff06':'#0000000a';ctx.fillRect(x,y,2,2);}
      ctx.strokeStyle=carpet?'#ae8a5550':'#e7cba878';ctx.lineWidth=carpet?1.2:1;
      const spacing=carpet?64:48;
      for(let k=-256;k<=512;k+=spacing){ctx.beginPath();ctx.moveTo(k,0);ctx.lineTo(k+256,256);ctx.stroke();ctx.beginPath();ctx.moveTo(k,0);ctx.lineTo(k-256,256);ctx.stroke();}
      if(carpet){ctx.strokeStyle='#b28c52';ctx.lineWidth=5;ctx.strokeRect(7,7,242,242);ctx.lineWidth=1;ctx.strokeRect(14,14,228,228);}
    });
    if(texture){texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(carpet?9:2,carpet?2:3);}
    return texture;
  }

  function buildCoachFrontFinish(THREE,mats,dims,nose,door) {
    const group=nose.group,xf=dims.L/2-0.24;
    // Replace the legacy mask and glazing on this coach only.
    for(const child of group.children.slice()){group.remove(child);child.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
    const fixed=new THREE.Group();group.add(fixed);
    function rounded(type,size,at,mat,r){const o=new THREE.Mesh(roundedPart(THREE,...size,r||0.06,5),mat);o.position.set(...at);o.userData.type=type;fixed.add(o);return o;}
    const surface=buildCoachNoseSurface(THREE,mats,dims);fixed.add(surface.mesh);
    function curvedShape(type,shape,material,offset=0.025,depth=0.012){
      const source=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:0.008,bevelThickness:0.004,bevelSegments:3,curveSegments:24});source.rotateY(Math.PI/2);
      // Tessellate wide cap triangles before bending: otherwise a straight cap
      // chord cuts behind the convex body skin and paint bleeds through the grille.
      const raw=source.index?source.toNonIndexed():source,src=raw.attributes.position,tex=raw.attributes.uv,vertices=[],uvs=[];
      const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
      function emit(a,b,c,level=0){
        const error=(p,q)=>Math.abs(surface.faceX((p[1]+q[1])/2,(p[2]+q[2])/2)-(surface.faceX(p[1],p[2])+surface.faceX(q[1],q[2]))/2);
        const errors=[error(a,b),error(b,c),error(c,a)],max=Math.max(...errors);
        // Bisect only the edge whose bending error needs resolution. Subdividing
        // every thin bevel triangle four ways inflated narrow trim unnecessarily.
        if(max>0.0018&&level<12){const edge=errors.indexOf(max);if(edge===0){const ab=midpoint(a,b);emit(a,ab,c,level+1);emit(ab,b,c,level+1);}else if(edge===1){const bc=midpoint(b,c);emit(a,b,bc,level+1);emit(a,bc,c,level+1);}else{const ca=midpoint(c,a);emit(a,b,ca,level+1);emit(ca,b,c,level+1);}}else for(const v of [a,b,c]){vertices.push(v[0],v[1],v[2]);uvs.push(v[3],v[4]);}
      }
      for(let i=0;i<src.count;i+=3){const v=j=>[src.getX(j),src.getY(j),src.getZ(j),tex.getX(j),tex.getY(j)];emit(v(i),v(i+1),v(i+2));}
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));if(raw!==source)raw.dispose();source.dispose();
      const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+surface.faceX(p.getY(i),p.getZ(i))+offset);geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,material);mesh.userData.type=type;fixed.add(mesh);return mesh;
    }
    function capsule(type,y,w,h,material,offset){const sh=new THREE.Shape(),r=h/2;sh.moveTo(-w/2+r,y-r);sh.lineTo(w/2-r,y-r);sh.quadraticCurveTo(w/2,y-r,w/2,y);sh.quadraticCurveTo(w/2,y+r,w/2-r,y+r);sh.lineTo(-w/2+r,y+r);sh.quadraticCurveTo(-w/2,y+r,-w/2,y);sh.quadraticCurveTo(-w/2,y-r,-w/2+r,y-r);return curvedShape(type,sh,material,offset);}
    capsule('curvedFloatingGrille',1.13,1.40,0.27,mats.grilleDark,0.018);
    for(const y of [1.06,1.22])capsule('curvedGrilleChromeBlade',y,1.20,0.012,mats.chrome,0.048);
    capsule('curvedLowerIntake',0.56,1.65,0.16,mats.grilleDark,0.018);
    for(const y of [0.525,0.57,0.615])capsule('curvedLowerLouvre',y,1.48,0.010,mats.engineBlock,0.043);
    capsule('continuousSculptedChin',0.38,2.34,0.075,mats.dark,0.010);
    rounded('windscreenCowl',[0.21,0.105,2.39],[6.16,1.46,0],mats.dashTop,0.045);
    const badgeBack=new THREE.Mesh(new THREE.CylinderGeometry(0.177,0.177,0.028,64),mats.dark);badgeBack.rotation.z=Math.PI/2;badgeBack.position.set(surface.faceX(1.13,0)+0.057,1.13,0);fixed.add(badgeBack);
    const mark=buildCoachRaisedBadge(THREE,mats.chrome,0.155);mark.rotation.y=Math.PI/2;mark.position.set(surface.faceX(1.13,0)+0.075,1.13,0);group.add(mark);
    const headlamps=[],indicators=[];
    for(const side of [-1,1]){
      // Teardrop/boomerang outlines: curved outer shoulder, tapered inner corner.
      const shape=new THREE.Shape();shape.moveTo(side*0.77,1.24);shape.quadraticCurveTo(side*0.93,1.33,side*1.16,1.29);shape.quadraticCurveTo(side*1.255,1.24,side*1.23,1.12);shape.quadraticCurveTo(side*1.20,0.99,side*1.08,0.99);shape.quadraticCurveTo(side*0.90,1.03,side*0.77,1.24);shape.closePath();
      const lamp=curvedShape('modernTeardropHeadlamp',shape,mats.dark,0.030);headlamps.push(lamp);
      const indShape=new THREE.Shape();indShape.moveTo(side*0.90,1.072);indShape.quadraticCurveTo(side*1.02,1.038,side*1.14,1.038);indShape.lineTo(side*1.14,1.070);indShape.quadraticCurveTo(side*1.02,1.070,side*0.90,1.104);indShape.closePath();
      const indMat=mats.amber.clone();indMat.emissiveIntensity=0;
      indicators.push(curvedShape('frontHazardIndicator',indShape,indMat,0.052,0.010));
      const cover=mats.lensClear.clone();cover.color.setHex(0x9faeae);cover.opacity=0.30;curvedShape('sculptedLampCover',shape,cover,0.080,0.003);
      for(const [z,y,r]of[[side*0.98,1.175,0.044],[side*1.115,1.16,0.051]]){
        const lens=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),mats.lampH);lens.scale.set(0.018,r,r);lens.position.set(surface.faceX(y,z)+0.070,y,z);lens.userData.type='modernProjectorLens';fixed.add(lens);
        const bezel=new THREE.Mesh(new THREE.TorusGeometry(r+0.006,0.004,8,32),mats.chrome);bezel.rotation.y=Math.PI/2;bezel.position.copy(lens.position);fixed.add(bezel);
      }
      const points=[[side*0.80,1.25],[side*1.02,1.285],[side*1.18,1.25],[side*1.215,1.16],[side*1.15,1.035]].map(([z,y])=>new THREE.Vector3(surface.faceX(y,z)+0.092,y,z));
      const led=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),40,0.009,8,false),mats.lampDRL);led.userData.type='boomerangHeadlightSignature';fixed.add(led);
      const vent=new THREE.Shape();vent.moveTo(side*0.94,0.77);vent.quadraticCurveTo(side*1.20,0.82,side*1.20,0.67);vent.quadraticCurveTo(side*1.18,0.48,side*1.03,0.48);vent.quadraticCurveTo(side*1.10,0.66,side*0.94,0.77);vent.closePath();curvedShape('curvedCornerAirBlade',vent,mats.dark,0.020);
    }
    rounded('registrationSurround',[0.026,0.12,0.45],[surface.faceX(0.79,0)+0.025,0.79,0],mats.dark,0.025);
    // Two curved tinted panes share the same rake, with a sealed centre mullion.
    const glazing=new THREE.Group();glazing.userData.type='splitLuxuryWindscreen';group.add(glazing);
    const cols=64,rows=40;
    const point=(t,u,offset=0)=>coachGlazingPoint(dims,t,u,offset);
    const glass=mats.glass.clone();glass.color.setHex(0x111a19);glass.opacity=0.76;glass.metalness=0.22;glass.roughness=0.045;glass.side=THREE.DoubleSide;glass.depthWrite=false;
    function splitPane(u0,u1,side){
      const p=[],uv=[],index=[];
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){p.push(...point(j/rows,u0+(u1-u0)*i/cols));uv.push(i/cols,j/rows);}
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+cols+1;index.push(a,b,a+1,b,b+1,a+1);}
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(index);geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,glass);mesh.userData={type:'tintedSplitPane',side,thickLaminatedAppearance:true};glazing.add(mesh);return mesh;
    }
    const panes=[splitPane(-1,-0.017,'left'),splitPane(0.017,1,'right')],pane=panes[0];nose.windscreen=pane;nose.windscreens=panes;
    const centre=[];for(let i=0;i<=48;i++)centre.push(new THREE.Vector3(...point(i/48,0,0.018)));
    const mullion=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(centre),32,0.042,10,false),mats.dark);mullion.userData.type='heavyWindscreenMullion';glazing.add(mullion);
    function ribbon(t0,t1,u0,u1){
      const pos=[],ix=[];for(let i=0;i<=32;i++){const u=u0+(u1-u0)*i/32;pos.push(...point(t0,u,0.009),...point(t1,u,0.009));if(i<32){const a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3);}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();const m=new THREE.Mesh(g,mats.dark);m.material=mats.dark.clone();m.material.side=THREE.DoubleSide;glazing.add(m);
    }
    ribbon(0,0.032,-1,1);ribbon(0.94,1,-1,1);ribbon(0,1,-1,-0.97);ribbon(0,1,0.97,1);
    for(const u of [-1,1]){const points=[];for(let i=0;i<=16;i++)points.push(new THREE.Vector3(...point(i/16,u,0.014)));glazing.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,0.032,8,false),mats.dark));}
    for(const mesh of [surface.mesh,...headlamps,...indicators])fixed.remove(mesh);
    batchStudyDetails(THREE,fixed,0);group.add(surface.mesh,...headlamps,...indicators);
    // Full-height rounded glazed door, with a bonded frame and smooth lower kick panel.
    for(const child of door.children.slice()){door.remove(child);child.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
    const w=0.9,h=2.65,r=0.105,shape=new THREE.Shape();
    shape.moveTo(-w+r,0);shape.lineTo(-r,0);shape.quadraticCurveTo(0,0,0,r);shape.lineTo(0,h-r);shape.quadraticCurveTo(0,h,-r,h);shape.lineTo(-w+r,h);shape.quadraticCurveTo(-w,h,-w,h-r);shape.lineTo(-w,r);shape.quadraticCurveTo(-w,0,-w+r,0);
    const leaf=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:0.035,bevelEnabled:false,curveSegments:12}),mats.dark);leaf.userData.type='bondedGlazedDoor';leaf.position.z=-0.040;door.add(leaf);
    const inner=new THREE.Path();inner.moveTo(-w+0.045,1.02);inner.lineTo(-w+0.045,h-0.09);inner.lineTo(-0.045,h-0.09);inner.lineTo(-0.045,1.02);inner.closePath();
    shape.holes.push(inner);leaf.geometry.dispose();leaf.geometry=new THREE.ExtrudeGeometry(shape,{depth:0.035,bevelEnabled:false,curveSegments:12});
    const glassShape=new THREE.Shape();glassShape.moveTo(-w+0.047,1.025);glassShape.lineTo(-0.047,1.025);glassShape.lineTo(-0.047,h-0.092);glassShape.lineTo(-w+0.047,h-0.092);glassShape.closePath();
    const doorGlass=glass.clone();doorGlass.opacity=0.69;const dg=new THREE.Mesh(new THREE.ShapeGeometry(glassShape,16),doorGlass);dg.position.z=0.000;dg.userData.type='middleDoorUpperGlazing';door.add(dg);
    const kick=new THREE.Mesh(roundedPart(THREE,0.80,0.91,0.047,0.022,5),mats.paint);kick.position.set(-w/2,0.51,-0.028);kick.userData.type='solidMiddleDoorLowerPanel';door.add(kick);
    for(const y of [0.11,0.97]){const edge=new THREE.Mesh(roundedPart(THREE,0.81,0.018,0.015,0.006,3),mats.warmTrim);edge.position.set(-w/2,y,0.000);door.add(edge);}
    studyLink(THREE,door,mats.chrome,'doorCurvedGrab',[-0.76,0.90,-0.055],[-0.76,1.56,-0.055],0.020);
    studyLink(THREE,door,mats.chrome,'doorOuterHandle',[-0.12,1.10,0.030],[-0.12,1.48,0.030],0.014);
    const entryTex=canvasTex(384,128,ctx=>{ctx.clearRect(0,0,384,128);ctx.fillStyle='#18221f';ctx.textAlign='center';ctx.font='bold 45px sans-serif';ctx.fillText('ENTRY',192,58);ctx.font='23px sans-serif';ctx.fillText('AURA CONNECT',192,100);});
    if(entryTex){const label=new THREE.Mesh(new THREE.PlaneGeometry(0.48,0.16),new THREE.MeshBasicMaterial({map:entryTex,transparent:true}));label.position.set(-w/2,0.60,0.004);label.userData.type='middleEntryIdentification';door.add(label);}

    return {glazing,pane,panes,mark,headlamps,indicators,surface,noseSetback:0.24};
  }

  function buildCoachCabinLuxury(THREE,mats,interior,seatPositions,driverSeat) {
    const group=new THREE.Group(),fixed=new THREE.Group(),ribbons=new THREE.Group(),floorRibbons=new THREE.Group();group.add(fixed,ribbons,floorRibbons);interior.add(group);
    group.userData={type:'luxuryCabinFinish',seatUnitSizes:[2,5],pairedUnits:25,rearBenchSeats:5};
    const carpet=mats.floorFinish.clone();carpet.color.setHex(0x716150);carpet.map=coachQuiltTexture(THREE,true);carpet.roughness=0.98;
    const warm=mats.lampDRL.clone();warm.color.setHex(0xffdfa8);warm.emissive.setHex(0xe7ad58);warm.emissiveIntensity=0.75;
    for(const side of [-1,1])for(const [a,b]of(side===1?[[-5.9,-0.49],[0.49,3.9]]:[[-5.9,3.9]])){
      const rug=new THREE.Mesh(new THREE.BoxGeometry(b-a,0.008,0.98),carpet);rug.position.set((a+b)/2,1.524,side*0.765);rug.userData.type='patternedSeatCarpet';fixed.add(rug);
      const strip=new THREE.Mesh(new THREE.BoxGeometry(b-a,0.014,0.018),warm);strip.position.set((a+b)/2,1.539,side*0.285);strip.userData.type='carpetLightRibbon';floorRibbons.add(strip);
    }
    const runner=new THREE.Mesh(new THREE.BoxGeometry(9.75,0.008,0.44),carpet);runner.position.set(-1.0,1.374,0);runner.userData.type='decoratedAisleRunner';fixed.add(runner);
    // Common two-seat chassis, a shared centre arm and under-seat accent.
    const units=[];
    for(let i=0;i<50;i+=2){const pair=seatPositions.slice(i,i+2),x=pair[0][0],z=(pair[0][2]+pair[1][2])/2;units.push({x,z,count:2});
      studyBox(THREE,fixed,mats,'doubleSeatCrossmember',[0.10,0.07,0.88],[x,1.69,z],'engineAlu');
      studyBox(THREE,fixed,mats,'doubleSeatPedestal',[0.16,0.23,0.21],[x,1.64,z],'dark');
      studyBox(THREE,fixed,mats,'doubleSeatSharedBase',[0.43,0.065,0.94],[x+0.02,1.76,z],'leatherTrim');
    }
    // A single continuous upholstered bench, with five belt positions but no cushion gaps.
    const bench=new THREE.Group();bench.userData={type:'continuousRearBench',places:5,width:2.38};group.add(bench);
    for(const [type,size,at,material]of[
      ['rearBenchPlinth',[0.46,0.27,2.28],[-5.70,1.675,0],'dark'],
      ['continuousBenchCushion',[0.52,0.18,2.38],[-5.67,1.84,0],'leather'],
      ['continuousBenchBack',[0.18,0.72,2.38],[-5.93,2.19,0],'leather'],
      ['continuousBenchHeadroll',[0.20,0.20,2.30],[-5.98,2.63,0],'leatherTrim']]){
      const mesh=new THREE.Mesh(roundedPart(THREE,...size,0.065,4),mats[material]);mesh.position.set(...at);mesh.userData.type=type;bench.add(mesh);
    }
    for(const z of [-1,-0.5,0,0.5,1]){
      studyBox(THREE,fixed,mats,'rearBenchBuckle',[0.055,0.035,0.045],[-5.46,1.94,z+0.16],'dark');
      studyLink(THREE,fixed,mats.belt,'rearBenchBelt',[-5.80,1.95,z-0.15],[-5.49,1.95,z+0.13],0.009);
    }
    // Leather wall quilting, walnut/champagne borders, warm pelmet lighting.
    for(const side of [-1,1])for(const [a,b]of(side===1?[[-5.45,-0.49],[0.49,3.8]]:[[-5.45,3.8]])){
      const panel=new THREE.Mesh(roundedPart(THREE,b-a,0.43,0.035,0.012,3),mats.leather);panel.position.set((a+b)/2,2.05,side*1.205);panel.userData.type='quiltedCabinLeather';fixed.add(panel);
      studyBox(THREE,fixed,mats,'cabinWoodBorder',[b-a,0.035,0.016],[(a+b)/2,2.285,side*1.18],'warmTrim');
      const strip=new THREE.Mesh(new THREE.BoxGeometry(b-a,0.012,0.018),warm);strip.position.set((a+b)/2,3.145,side*1.11);ribbons.add(strip);
    }
    // Dedicated driver chair: deeper cushion, tall back, air base, two folding arms,
    // lumbar pad and diagonal three-point belt. This is no longer a passenger-seat copy.
    for(const child of driverSeat.children.slice()){driverSeat.remove(child);child.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
    driverSeat.userData.airSuspended=true;
    const chair=(type,size,at,material)=>{const mesh=new THREE.Mesh(roundedPart(THREE,...size,0.045,4),mats[material]);mesh.position.set(...at);mesh.userData.type=type;driverSeat.add(mesh);return mesh;};
    chair('driverAirSeatBase',[0.40,0.21,0.40],[0,0.11,0],'rubber');chair('driverSeatCushion',[0.53,0.16,0.52],[0.04,0.34,0],'leather');
    chair('driverTallBackrest',[0.17,0.80,0.50],[-0.18,0.78,0],'leatherTrim');chair('driverLumbarPad',[0.08,0.32,0.40],[-0.075,0.62,0],'leather');
    chair('driverHeadRestraint',[0.18,0.22,0.42],[-0.22,1.27,0],'leather');
    for(const side of [-1,1]){chair('driverFoldingArmrest',[0.36,0.065,0.075],[0.02,0.63,side*0.30],'leatherTrim');studyLink(THREE,driverSeat,mats.engineAlu,'driverSeatArmHinge',[-0.14,0.39,side*0.27],[-0.14,0.60,side*0.27],0.021);}
    studyLink(THREE,driverSeat,mats.belt,'driverThreePointBelt',[-0.065,1.13,-0.20],[0.20,0.43,0.19],0.014);
    chair('driverSeatBuckle',[0.06,0.07,0.05],[0.21,0.38,0.26],'dark');
    cutCoachDriverDoor(THREE,fixed);batchStudyDetails(THREE,fixed,0);batchStudyDetails(THREE,ribbons,0);batchStudyDetails(THREE,floorRibbons,0);
    return {group,bench,units,ribbons,floorRibbons,carpet};
  }

  function buildCoachRoofCrown(THREE,mats,dims) {
    const group=new THREE.Group(),fixed=new THREE.Group(),lights=new THREE.Group();group.add(fixed,lights);group.userData.type='sculptedRoofCrowns';
    const black=mats.paint.clone();black.color.setHex(0x17191a);
    // Swept raised rear crown with curved shoulders, not a rectangular spoiler box.
    const shape=new THREE.Shape();shape.moveTo(-6.57,3.60);shape.quadraticCurveTo(-6.65,3.96,-6.22,4.02);shape.quadraticCurveTo(-5.78,4.13,-5.23,3.83);shape.lineTo(-5.14,3.68);shape.closePath();
    const crown=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:2.30,bevelEnabled:true,bevelSize:0.055,bevelThickness:0.055,bevelSegments:3,curveSegments:24}),black);crown.position.z=-1.15;crown.userData.type='raisedCurvedRearCrown';fixed.add(crown);
    const mid=new THREE.Mesh(roundedPart(THREE,2.65,0.22,1.55,0.10),black);mid.position.set(-0.25,3.94,0);mid.userData.type='aeroMiddleRoofPod';fixed.add(mid);
    for(const side of [-1,1])for(let i=0;i<8;i++)studyBox(THREE,fixed,mats,'roofPodVent',[0.08,0.045,0.025],[-1.15+i*0.26,3.99,side*0.78],'engineAlu');
    const front=new THREE.Mesh(roundedPart(THREE,1.2,0.14,2.23,0.065),black);front.position.set(5.1,3.88,0);front.userData.type='frontRoofCrown';fixed.add(front);
    const blendPos=[],blendIndex=[];
    for(let j=0;j<=18;j++)for(let i=0;i<=32;i++){const t=j/18,u=i/16-1,e=coachGlazingPoint(dims,1,u),ease=Math.sin(t*Math.PI/2);blendPos.push(5.28*(1-ease)+e[0]*ease,(3.94-0.04*u*u)*(1-t)+e[1]*t,u*1.15*(1-t)+e[2]*t);if(j<18&&i<32){const a=j*33+i,b=a+33;blendIndex.push(a,a+1,b,a+1,b+1,b);}}
    const blendGeo=new THREE.BufferGeometry();blendGeo.setAttribute('position',new THREE.Float32BufferAttribute(blendPos,3));blendGeo.setAttribute('uv',new THREE.Float32BufferAttribute(Array(blendPos.length/3*2).fill(0),2));blendGeo.setIndex(blendIndex);blendGeo.computeVertexNormals();
    const blendMat=black.clone();blendMat.side=THREE.DoubleSide;const frontBlend=new THREE.Mesh(blendGeo,blendMat);frontBlend.userData.type='continuousRoofFrontBlend';fixed.add(frontBlend);
    // Flush smoked roof inserts and swept satin shoulders, not another box.
    for(const x of [2.55,-3.40]){
      const insertGeo=new THREE.PlaneGeometry(1.32,1.12,8,32);insertGeo.rotateX(-Math.PI/2);const ip=insertGeo.attributes.position;
      for(let i=0;i<ip.count;i++){const px=ip.getX(i),z=ip.getZ(i)*(0.88+0.12*Math.sqrt(Math.max(0,1-(px/0.66)**8)));ip.setXYZ(i,x+px,dims.H-0.06+0.30*Math.sqrt((dims.W*0.485)**2-z*z)+0.012,z);}insertGeo.computeVertexNormals();
      const insert=new THREE.Mesh(insertGeo,mats.darkGlass.clone());insert.material.color.setHex(0x111918);insert.material.opacity=0.88;insert.userData.type='smokedRoofInset';fixed.add(insert);
      for(const side of [-1,1]){
        const points=[[x-0.74,3.90,side*0.65],[x-0.48,3.96,side*0.70],[x+0.42,3.96,side*0.70],[x+0.75,3.89,side*0.64]].map(p=>new THREE.Vector3(...p));
        const accent=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),28,0.012,8,false),mats.warmTrim);accent.userData.type='sweptRoofShoulder';fixed.add(accent);
      }
    }
    for(const [x,y,color,type]of[[-6.60,3.87,0xd93b2f,'rearCrownLight'],[-0.25,4.065,0xffd39a,'middleRoofRibbon'],[5.85,3.56,0xffe8bf,'frontRoofBrow']]){
      const points=[];for(let i=0;i<=24;i++){const u=2*i/24-1;points.push(new THREE.Vector3(x+(x>0?-0.14:0.05)*u*u,y-0.065*u*u,u*(x===-0.25?0.70:1.06)));}
      const material=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.1,roughness:0.25});
      const ribbon=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),32,0.012,8,false),material);ribbon.userData.type=type;lights.add(ribbon);
    }
    for(const side of [-1,1]){
      const points=[[-6.27,3.77,side*1.08],[-5.20,3.78,side*1.12],[-1.0,3.78,side*1.12],[4.80,3.77,side*1.12],[5.87,3.63,side*1.07]].map(p=>new THREE.Vector3(...p));
      const shoulder=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),100,0.018,8,false),new THREE.MeshStandardMaterial({color:0xbda578,emissive:0xffd5a1,emissiveIntensity:0.2,roughness:0.30}));shoulder.userData.type='continuousRoofShoulder';lights.add(shoulder);
      // Window belt edges follow both upper and lower lines, stopping at the entry.
      for(const [a,b]of(side===1?[[-5.4,-0.49],[0.49,4.25]]:[[-5.4,4.25]])){
        studyBox(THREE,fixed,mats,'blackWindowBelt',[b-a,0.12,0.026],[(a+b)/2,2.27,side*1.285],'dark');
        studyBox(THREE,fixed,mats,'windowLowerChampagneLine',[b-a,0.016,0.016],[(a+b)/2,2.19,side*1.305],'warmTrim');
        studyBox(THREE,fixed,mats,'windowUpperChampagneLine',[b-a,0.016,0.018],[(a+b)/2,3.52,side*1.285],'warmTrim');
      }
    }
    cutCoachDriverDoor(THREE,fixed);batchStudyDetails(THREE,fixed,0);
    return {group,lights,crown,frontBlend,update(state,time=0){for(let i=0;i<lights.children.length;i++){const light=lights.children[i],circuit=light.userData.type==='frontRoofBrow'?'frontTopLights':light.userData.type==='rearCrownLight'?'rearTopLights':'sideTopLights',on=state[circuit]!==false&&state.roofMode!=='off';light.material.emissiveIntensity=on?(state.roofMode==='arrival'?0.35+0.65*(0.5+0.5*Math.sin(time*3-i*0.7)):0.75):0.04;}}};
  }

  // Six air-spring supports and three sprung-body DOFs. Wheel centres stay on
  // the ground; heave/pitch/roll are integrated rather than eased to a pose.
  function buildCoachRideSystem(THREE,mats,group,runningGear,axle,options={}) {
    const stations=Object.values(axle),cg=options.cgX??stations.reduce((a,b)=>a+b,0)/3,body=new THREE.Group();body.userData.type='sprungCoachBody';
    const wheels=group.children.filter(o=>o.userData.type==='displayAxleWheel'),payload=new THREE.Group();payload.position.x=-cg;body.add(payload);
    for(const child of group.children.slice())if(!wheels.includes(child)&&child!==runningGear&&!child.userData.grounded&&child.userData.type!=='coachManufacturingBench'){group.remove(child);payload.add(child);}
    body.position.x=cg;group.add(body);
    const pose={heave:0,pitch:0,roll:0,vy:0,vp:0,vr:0},supports=[];
    const mass=13500,gravity=9.81,k=85000,c=20000,Ip=mass*13.115*13.115/12,Ir=mass*2.55*2.55/12;
    for(const [role,x]of Object.entries(axle))for(const side of [-1,1]){
      const z=side*0.76,profile=[];for(let i=0;i<=24;i++){const t=i/24;profile.push(new THREE.Vector2(0.105+0.011*Math.cos(t*Math.PI*10),t-0.5));}
      const air=new THREE.Mesh(new THREE.LatheGeometry(profile,16),mats.rubber);air.userData={type:'functionalAirBellows',axle:role,side};group.add(air);
      const damper=new THREE.Mesh(new THREE.CylinderGeometry(0.026,0.026,1,10),mats.engineAlu);damper.userData.type='suspensionDamper';group.add(damper);
      const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(0.044,0.044,0.16,10),mats.dark);sleeve.userData.type='suspensionDamperSleeve';group.add(sleeve);
      const arms=[];for(const dx of [-0.22,0.22]){const arm=new THREE.Mesh(new THREE.CylinderGeometry(0.019,0.019,1,8),mats.engineBlock);arm.userData.type=role==='drive'?'driveTrailingLink':'independentSuspensionArm';group.add(arm);arms.push({mesh:arm,dx});}
      supports.push({x,z,role,side,air,damper,sleeve,arms,force:mass*gravity/6,travel:0});
    }
    const goal={front:0,rear:0,kneel:0};
    const presets={normal:[0,0,0],raised:[0.09,0.09,0],lowered:[-0.06,-0.06,0],frontLow:[-0.07,0,0],rearUp:[0,0.10,0],rake:[-0.07,0.10,0],kneel:[-0.06,-0.04,0.045]};
    const up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),delta=new THREE.Vector3();
    function segment(mesh,start,end){delta.copy(end).sub(start);mesh.position.copy(start).add(end).multiplyScalar(0.5);mesh.scale.y=delta.length();mesh.quaternion.setFromUnitVectors(up,delta.normalize());}
    function update(dt,state,externalPose){
      const values=presets[state.rideMode];goal.front=values?values[0]:state.frontHeight;goal.rear=values?values[1]:state.rearHeight;goal.kneel=values?values[2]:0;
      const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
      for(let step=0;!externalPose&&step<n;step++){
        let force=-mass*gravity,pitch=0,roll=0;
        for(const support of supports){
          const x=support.x-cg,z=support.z,t=(support.x-axle.drive)/(axle.front-axle.drive);
          const target=goal.rear+(goal.front-goal.rear)*t-goal.kneel*z/0.76;
          const y=pose.heave+pose.pitch*x-pose.roll*z,velocity=pose.vy+pose.vp*x-pose.vr*z;
          const f=mass*gravity/6-k*(y-target)-c*velocity;support.force=f;support.travel=y;
          force+=f;pitch+=x*f;roll-=z*f;
        }
        pose.vy+=force/mass*h;pose.vp+=pitch/Ip*h;pose.vr+=roll/Ir*h;
        pose.heave+=pose.vy*h;pose.pitch+=pose.vp*h;pose.roll+=pose.vr*h;
      }
      if(externalPose){pose.heave=externalPose.heave;pose.pitch=externalPose.pitch;pose.roll=externalPose.roll;}
      body.position.y=pose.heave;body.rotation.set(pose.roll,0,pose.pitch);
      for(const support of supports){
        a.set(support.x,0.60,support.z);b.set(support.x-cg,0.96,support.z).applyEuler(body.rotation).add(body.position);segment(support.air,a,b);
        a.x+=0.16;b.x+=0.16;segment(support.damper,a,b);support.sleeve.position.copy(a).lerp(b,0.25);support.sleeve.quaternion.copy(support.damper.quaternion);
        for(const arm of support.arms){a.set(support.x+arm.dx,0.51,support.z*1.28);b.set(support.x-cg+arm.dx,0.68,support.z*0.55).applyEuler(body.rotation).add(body.position);segment(arm.mesh,a,b);}
      }
    }
    return {body,payload,wheels,supports,pose,goal,cg,mass,stiffness:k,damping:c,presets,update,excite(){pose.vy+=0.19;pose.vp-=0.028;pose.vr+=0.055;}};
  }

  // Remove wall triangles inside the driver entry, rather than drawing a door
  // over an unbroken body. The same cut is used by replacement trim factories.
  const DRIVER_DOOR_BOUNDS={min:[3.68,1.16,-1.45],max:[4.96,3.49,-1.045]};
  function cutCoachDriverDoor(THREE,root,steps=false) {
    root.updateWorldMatrix(true,true);
    const volume=steps?new THREE.Box3(new THREE.Vector3(4.37,0.28,-1.45),new THREE.Vector3(4.95,1.18,-0.52)):new THREE.Box3(new THREE.Vector3(...DRIVER_DOOR_BOUNDS.min),new THREE.Vector3(...DRIVER_DOOR_BOUNDS.max));
    root.traverse(mesh=>{
      if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.geometry)return;
      const original=mesh.geometry;original.computeBoundingBox();
      if(!original.boundingBox.clone().applyMatrix4(mesh.matrixWorld).intersectsBox(volume))return;
      const geometry=original.index?original.toNonIndexed():original.clone(),attrs=geometry.attributes,names=Object.keys(attrs),output=Object.fromEntries(names.map(n=>[n,[]]));
      const planes=[[0,volume.min.x,1],[0,volume.max.x,-1],[1,volume.min.y,1],[1,volume.max.y,-1],[2,volume.min.z,1],[2,volume.max.z,-1]],v=new THREE.Vector3();
      const vertex=i=>{const a={};for(const n of names)a[n]=Array.from(attrs[n].array.slice(i*attrs[n].itemSize,(i+1)*attrs[n].itemSize));return a;};
      const blend=(a,b,t)=>Object.fromEntries(names.map(n=>[n,a[n].map((x,i)=>x+(b[n][i]-x)*t)]));
      const distance=(a,p)=>{v.fromArray(a.position).applyMatrix4(mesh.matrixWorld);return (v.getComponent(p[0])-p[1])*p[2];};
      const split=(poly,p,inside)=>{const result=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a,p),db=distance(b,p),keepA=inside?da>=0:da<0,keepB=inside?db>=0:db<0;if(keepA)result.push(a);if(keepA!==keepB)result.push(blend(a,b,da/(da-db)));}return result;};
      const emit=poly=>{for(let j=1;j<poly.length-1;j++)for(const a of [poly[0],poly[j],poly[j+1]])for(const n of names)output[n].push(...a[n]);};
      for(let i=0;i<attrs.position.count;i+=3){let poly=[vertex(i),vertex(i+1),vertex(i+2)];for(const plane of planes){if(poly.length<3)break;emit(split(poly,plane,false));poly=split(poly,plane,true);}}
      const clipped=new THREE.BufferGeometry();for(const n of names)clipped.setAttribute(n,new THREE.Float32BufferAttribute(output[n],attrs[n].itemSize));clipped.computeBoundingBox();clipped.computeBoundingSphere();
      mesh.geometry=clipped;mesh.userData.driverDoorAperture=true;original.dispose();geometry.dispose();
    });
    if(!steps)cutCoachDriverDoor(THREE,root,true);
  }

  function buildCoachDriverDoor(THREE,mats,trim) {
    const group=new THREE.Group(),jamb=new THREE.Group(),leaf=new THREE.Group(),fixed=new THREE.Group();group.add(jamb,leaf);leaf.add(fixed);
    group.name='Hinged driver access door';group.userData={type:'driverAccessDoor',passengerDoor:false,hinge:'forward',sill:1.16};
    leaf.position.set(4.96,1.16,-1.26);leaf.userData={type:'hingedDriverDoorLeaf',openAngle:-1.22};
    const box=(parent,type,size,at,mat)=>studyBox(THREE,parent,{m:mat},type,size,at,'m');
    const w=1.28,h=2.33;
    box(fixed,'driverDoorOuterSkin',[w-0.025,0.975,0.035],[-w/2,0.50,-0.006],mats.paint);
    const glass=mats.glass.clone();glass.opacity=0.72;glass.depthWrite=false;
    box(fixed,'driverDoorWindow',[w-0.09,h-1.05,0.022],[-w/2,1.655,0],glass);
    for(const x of [-w+0.015,-0.015])box(fixed,'driverDoorLeafStile',[0.030,h-0.02,0.045],[x,h/2,0],mats.dark);
    for(const y of [0.015,0.995,h-0.015])box(fixed,'driverDoorLeafRail',[w-0.01,0.030,0.047],[-w/2,y,0],mats.dark);
    for(const x of [3.665,4.975])box(jamb,'driverDoorFixedJamb',[0.025,h+0.06,0.19],[x,2.325,-1.19],mats.dashLower);
    box(jamb,'driverDoorFixedHeaderSill',[w+0.055,0.025,0.19],[4.32,3.505,-1.19],mats.dark);
    // The sill stops at the stairwell; no crossbar through the boarding path.
    box(jamb,'driverDoorFixedHeaderSill',[0.70,0.025,0.19],[4.015,1.145,-1.19],mats.dark);
    box(jamb,'driverDoorSillGrip',[0.62,0.008,0.13],[4.015,1.162,-1.17],mats.rubber);
    for(const y of [0.23,1.91]){
      const hinge=new THREE.Mesh(new THREE.CylinderGeometry(0.023,0.023,0.13,12),mats.alloy);hinge.position.set(4.965,1.16+y,-1.275);hinge.userData.type='driverDoorHingePin';jamb.add(hinge);
      box(fixed,'driverDoorHingeStrap',[0.12,0.055,0.025],[-0.06,y,-0.025],mats.alloy);
    }
    const stripe=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.265,0.60,-0.034],[-0.96,0.61,-0.034],[-0.66,0.62,-0.034]].map(p=>new THREE.Vector3(...p))),16,0.011,6,false),mats.warmTrim);stripe.userData.type='driverDoorLiveryStripe';fixed.add(stripe);
    // Both latch handles are actual hit targets, independent of middle entry.
    const outer=box(leaf,'driverDoorExteriorHandle',[0.20,0.045,0.035],[-1.04,0.82,-0.044],mats.alloy);outer.userData.control='driverDoor';
    const latch=box(leaf,'driverDoorInteriorLatch',[0.12,0.04,0.035],[-1.04,0.85,0.11],mats.alloy);latch.userData.control='driverDoor';
    box(fixed,'driverDoorLatchCase',[0.07,0.105,0.045],[-1.23,0.83,0.045],mats.dark);
    // Recessed access well: every tread is INBOARD of the 2.55 m body.
    // The lower door plug shares the same hinge, rather than disappearing or
    // leaving an external ladder floating beside the front wheel.
    const stairs=new THREE.Group();stairs.userData={type:'driverEntryStairs',treads:3,fitment:'recessed',wheelClearance:'ahead of front tyre'};group.add(stairs);
    for(let i=0;i<3;i++){
      const y=0.32+i*0.28,z=-1.13+i*0.23;
      box(stairs,'driverAccessTread',[0.45,0.045,0.24],[4.66,y,z],mats.rubber);
      box(stairs,'driverAccessNosing',[0.42,0.012,0.018],[4.66,y+0.027,z-0.11],mats.warmTrim);
      const rise=i?0.28:0.05;box(stairs,'driverAccessClosedRiser',[0.45,rise,0.025],[4.66,y-rise/2,z-0.11],mats.dark);
    }
    for(const x of [4.405,4.915])box(stairs,'driverStairWellCheek',[0.025,0.72,0.73],[x,0.64,-0.90],mats.dashLower);
    box(stairs,'driverStairWellBack',[0.51,0.72,0.025],[4.66,0.64,-0.525],mats.dark);
    box(stairs,'driverStairWellBase',[0.51,0.035,0.73],[4.66,0.285,-0.90],mats.dark);
    const stairCover=box(group,'driverStairCover',[0.56,0.82,0.032],[4.66,0.73,-1.263],mats.paint);
    group.updateMatrixWorld(true);leaf.attach(stairCover);
    batchStudyDetails(THREE,stairs,0);batchStudyDetails(THREE,fixed,0);batchStudyDetails(THREE,jamb,0);
    return {group,leaf,jamb,outer,latch,trim,stairs,stairCover,motion:0,update(state,dt,fraction){const target=Number.isFinite(fraction)?Math.max(0,Math.min(1,fraction)):(state.driverDoor?1:0);this.motion+=(target-this.motion)*(1-Math.exp(-dt*5));leaf.rotation.y=this.motion*leaf.userData.openAngle;stairs.visible=this.motion>0.015;group.userData.open=this.motion;}};
  }

  function coachRoundedShape(THREE,w,h,r,cx=0,cy=0) {
    const q=new THREE.Shape(),x=cx-w/2,y=cy-h/2;q.moveTo(x+r,y);q.lineTo(x+w-r,y);q.quadraticCurveTo(x+w,y,x+w,y+r);q.lineTo(x+w,y+h-r);q.quadraticCurveTo(x+w,y+h,x+w-r,y+h);q.lineTo(x+r,y+h);q.quadraticCurveTo(x,y+h,x,y+h-r);q.lineTo(x,y+r);q.quadraticCurveTo(x,y,x+r,y);q.closePath();return q;
  }
  function coachRoundedPanel(THREE,w,h,r,depth=0) {
    const shape=coachRoundedShape(THREE,w,h,r),g=depth?new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:8}):new THREE.ShapeGeometry(shape,8);
    if(depth)g.translate(0,0,-depth/2);const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,Math.max(0,Math.min(1,p.getX(i)/w+0.5)),Math.max(0,Math.min(1,p.getY(i)/h+0.5)));return g;
  }

  // Shared driver datum: chair centre and wheel hub both sit on z=-0.54.
  // Adjustment limits follow the ISRI NTS2 travel envelope, not an OEM CAD fit.
  function buildCoachDriverErgonomics(THREE,mats,cockpit,seat,deck) {
    const group=new THREE.Group(),fixed=new THREE.Group();group.add(fixed);cockpit.group.add(group);
    group.userData={type:'adjustableDriverStation',seatTravel:0.230,seatLift:0.110};
    const box=(parent,type,size,at,mat)=>studyBox(THREE,parent,{m:mat},type,size,at,'m');
    const doorTrim=new THREE.Group(),doorFixed=new THREE.Group();doorTrim.userData.type='movingDriverDoorTrim';doorTrim.add(doorFixed);group.add(doorTrim);
    // The complete card, pocket, pull, armrest and keys attach to the hinge.
    box(doorFixed,'leatherDriverDoorCard',[1.12,0.31,0.055],[0.84,-0.035,0.77],mats.leather);
    box(doorFixed,'doorSatinWaist',[1.10,0.018,0.017],[0.84,0.073,0.735],mats.warmTrim);
    box(doorFixed,'driverDoorPocket',[0.50,0.16,0.05],[1.03,-0.10,0.722],mats.leatherTrim);
    const doorPull=box(doorTrim,'driverDoorPull',[0.24,0.03,0.05],[0.97,-0.04,0.716],mats.alloy);doorPull.userData.control='driverDoor';
    box(doorFixed,'anchoredDoorSwitchPlate',[0.38,0.03,0.15],[0.91,-0.18,0.65],mats.dark);
    box(doorFixed,'driverDoorPaddedArmrest',[0.47,0.055,0.25],[0.91,-0.20,0.685],mats.leatherTrim);
    const keys=[];
    for(const [i,control]of ['floorLights','mirrorLights','wifi','cooling'].entries()){
      const key=box(doorTrim,'driverDoorMountedKey',[0.066,0.020,0.10],[0.78+i*0.085,-0.152,0.65],mats.dashLower.clone());
      key.userData={type:'driverDoorMountedKey',control,label:['FLOOR','MIRROR','WI-FI','A/C'][i]};keys.push(key);
      const tx=canvasTex(128,80,c=>{c.fillStyle='#d9bb85';c.font='bold 25px sans-serif';c.textAlign='center';c.fillText(key.userData.label,64,50);});
      if(tx){const face=new THREE.Mesh(new THREE.PlaneGeometry(0.061,0.04),new THREE.MeshBasicMaterial({map:tx,transparent:true}));face.rotation.x=-Math.PI/2;face.position.y=0.012;key.add(face);}
    }
    // Recessed stair fasteners and anti-slip strips stay below the nosing.
    for(let i=0;i<2;i++)for(let j=0;j<3;j++)box(fixed,'driverStairAntiSlip',[0.018,0.003,0.37],[0.88+i*0.35+j*0.066,-0.248+i*0.175,-0.74],mats.rubber);
    box(fixed,'driverHVACOutlet',[0.15,0.055,0.12],[0.49,-0.27,0.18],mats.dark);
    for(let j=0;j<4;j++)box(fixed,'driverHVACLouvre',[0.015,0.035,0.10],[0.44+j*0.03,-0.267,0.18],mats.alloy);
    box(fixed,'coachMediaRouter',[0.16,0.065,0.24],[0.28,-0.41,-0.90],mats.dark);
    for(let j=0;j<3;j++)studyLink(THREE,fixed,mats.dark,'mediaSignalHarness',[0.28,-0.39,-0.9+j*0.04],[0.13,0.18,-0.9+j*0.04],0.004);
    const dashLamp=box(group,'dashboardAmbientDiffuser',[0.018,0.014,1.34],[0.47,0.285,-0.34],mats.lampDRL.clone());
    const accent=new THREE.PointLight(0xffd39a,0.10,1.4,2);accent.position.set(0.82,0.20,0.14);group.add(accent);
    const accessPoint=new THREE.Group();accessPoint.userData.type='cabinWifiAccessPoint';accessPoint.position.set(-0.25,3.17,0);seat.parent.add(accessPoint);
    box(accessPoint,'wifiAPEnclosure',[0.22,0.04,0.17],[0,0,0],mats.headliner);
    const apLED=box(accessPoint,'wifiAPStatus',[0.025,0.005,0.025],[0,-0.023,0],mats.lampDRL.clone());
    const routerLED=box(group,'wifiRouterIndicator',[0.008,0.012,0.030],[0.365,-0.40,-0.90],mats.lampDRL.clone());
    const column=new THREE.Mesh(new THREE.CylinderGeometry(0.043,0.052,1,16),mats.dark);column.userData.type='continuousAdjustableSteeringColumn';group.add(column);
    const boot=new THREE.Mesh(new THREE.CylinderGeometry(0.065,0.073,0.13,12),mats.rubber);boot.position.set(0.47,0.01,0.14);boot.userData.type='columnBulkheadGaiter';group.add(boot);
    const collar=new THREE.Group();collar.userData.type='columnMountedStalkCollar';group.add(collar);
    const shroud=new THREE.Mesh(new THREE.CylinderGeometry(0.068,0.068,0.12,16),mats.dashLower);shroud.rotation.z=-Math.PI/2;collar.add(shroud);
    const stalks=[];
    for(const [side,control]of [[-1,'wipers'],[1,'retarder']]){
      const stalk=new THREE.Group();stalk.position.z=side*0.05;stalk.userData={type:'attachedColumnStalk',control};collar.add(stalk);stalks.push(stalk);
      studyLink(THREE,stalk,mats.dark,'columnStalkStem',[0,0,0],[0.04,-0.02,side*0.18],0.010);
      box(stalk,'columnStalkGrip',[0.065,0.037,0.08],[0.04,-0.02,side*0.19],mats.leatherTrim);
    }
    const back=new THREE.Group();back.position.set(-0.18,0.44,0);seat.add(back);
    const backTypes=['driverTallBackrest','driverLumbarPad','driverHeadRestraint','driverThreePointBelt'];
    for(const child of seat.children.slice())if(backTypes.includes(child.userData.type)){child.position.sub(back.position);back.add(child);}
    const base=seat.children.find(o=>o.userData.type==='driverAirSeatBase');
    const rails=new THREE.Group();seat.parent.add(rails);
    for(const z of [-0.74,-0.34])box(rails,'boltedDriverSeatRail',[0.68,0.035,0.034],[3.95,1.008,z],mats.alloy);
    for(const x of [3.67,4.23])for(const z of [-0.74,-0.34])box(rails,'seatRailFloorBolt',[0.026,0.012,0.026],[x,1.03,z],mats.engineAlu);
    batchStudyDetails(THREE,rails,0);batchStudyDetails(THREE,fixed,0);batchStudyDetails(THREE,doorFixed,0);
    const a=new THREE.Vector3(0.45,-0.01,0.14),b=new THREE.Vector3(),delta=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
    function update(state,dt){
      seat.position.set(3.95+state.seatSlide,0.98+state.seatHeight,-0.54);back.rotation.z=state.seatRecline;
      if(base){base.scale.y=1+state.seatHeight/0.21;base.position.y=0.11-state.seatHeight/2;}
      const angle=0.95+state.columnTilt,length=0.59+state.columnReach;
      b.set(a.x+Math.cos(angle)*length,a.y+Math.sin(angle)*length,0.14);
      cockpit.wheel.position.copy(b);cockpit.wheel.rotation.z=angle;
      delta.copy(b).sub(a);column.position.copy(a).add(b).multiplyScalar(0.5);column.scale.y=delta.length();column.quaternion.setFromUnitVectors(up,delta.normalize());
      collar.position.copy(a).lerp(b,0.77);collar.rotation.z=angle;
      stalks[0].rotation.x=state.wipers?0.16:0;stalks[1].rotation.x=-state.retarder*0.08;
      accent.intensity=state.dashLights?0.10:0;apLED.material.emissiveIntensity=state.wifi?0.65:0;dashLamp.material.emissiveIntensity=state.dashLights?0.8:0;routerLED.material.emissiveIntensity=state.wifi?1.2:0;
      for(const key of keys){VC.setHexSrgb(key.material.color,state[key.userData.control]?0x796649:0x181a1a,key.material);}
      group.userData.cooling=state.cooling&&state.fanSpeed>0;group.userData.wifi=state.wifi?'Cabin access point enabled / local demo':'Disabled';
      group.userData.adjustedColumnLength=length;
    }
    return {group,doorTrim,seat,back,rails,column,collar,stalks,keys,dashLamp,routerLED,accessPoint,update};
  }

  // Bespoke, playable driver deck. Kept separate from detached catalogue studies.
  function buildExperienceDriverDeck(THREE,mats,cockpit) {
    const group=new THREE.Group();group.name='Integrated Obsidian driver controls';cockpit.group.add(group);
    const fixed=new THREE.Group();group.add(fixed);
    const box=(parent,type,size,at,mat=mats.dashLower,r=0.012)=>{const m=new THREE.Mesh(roundedPart(THREE,...size,r,4),mat);m.position.set(...at);m.userData.type=type;parent.add(m);return m;};
    let mediaFace=null;cockpit.group.traverse(o=>{if(o.userData.type==='genericCentreDisplay')mediaFace=o.children.find(c=>c.geometry?.type==='PlaneGeometry');});
    const switches=[],techKeys=[],knobs=[],drawers=[];
    const functions=['headlights','cabinLights','hazards','doors','luggage','wipers','screens','engine'];
    for(let i=0;i<functions.length;i++){
      const key=functions[i],g=new THREE.Group();g.position.set(0.548,0.10-Math.floor(i/4)*0.10,-1.175+(i%4)*0.17);g.userData={type:'functionalDashSwitch',control:key};group.add(g);
      box(g,'dashRocker',[0.025,0.065,0.135],[0,0,0],key==='hazards'?mats.cognac:mats.dashLower);
      const led=box(g,'switchBacklight',[0.008,0.005,0.08],[0.018,0.020,0],mats.lampDRL,0.002);led.material=led.material.clone();switches.push({group:g,led,key});
    }
    const legend=canvasTex(1024,256,c=>{c.clearRect(0,0,1024,256);c.fillStyle='#d6d2b7';c.font='bold 29px sans-serif';c.textAlign='center';['LIGHT','CABIN','HAZARD','DOOR','BAGS','WIPER','MEDIA','START'].forEach((v,i)=>c.fillText(v,128+(i%4)*256,100+Math.floor(i/4)*128));});
    if(legend){const label=new THREE.Mesh(new THREE.PlaneGeometry(0.67,0.15),new THREE.MeshBasicMaterial({map:legend,transparent:true}));label.rotation.y=Math.PI/2;label.position.set(0.567,0.037,-0.920);fixed.add(label);}
    for(const [index,z]of[-1.15,-0.92,-0.69].entries()){
      const knob=new THREE.Mesh(new THREE.CylinderGeometry(0.027,0.027,0.027,24),mats.alloy);knob.rotation.z=Math.PI/2;knob.position.set(0.552,-0.12,z);knob.userData={type:'multimediaRotaryKnob',control:['temperature','fanSpeed','volume'][index]};group.add(knob);knobs.push(knob);
      box(knob,'rotaryKnobTick',[0.006,0.007,0.012],[0.018,-0.016,0],mats.dark,0.002);
    }
    // Tactile top-deck function panel; each legend is also the actual hit surface.
    const extras=[['mirrorFold','FOLD'],['mirrorHeat','HEAT'],['announcement','PA'],['readingLights','READ'],['page','STATUS'],['mediaMode','MEDIA'],['retarder','RET'],['ambientMode','MOOD']];
    const keyGeo=roundedPart(THREE,0.07,0.018,0.10,0.007,4);
    for(let i=0;i<extras.length;i++){
      const [control,label]=extras[i],key=new THREE.Mesh(keyGeo,mats.dark);key.position.set(0.66+Math.floor(i/4)*0.13,-0.185,0.40+(i%4)*0.09);key.userData={type:'deckTechnologyKey',control,label};group.add(key);
      const tx=canvasTex(128,96,c=>{c.clearRect(0,0,128,96);c.fillStyle='#d4c49c';c.font='bold 29px sans-serif';c.textAlign='center';c.fillText(label,64,61);});if(tx){const face=new THREE.Mesh(new THREE.PlaneGeometry(0.063,0.047),new THREE.MeshBasicMaterial({map:tx,transparent:true}));face.rotation.x=-Math.PI/2;face.position.y=0.012;key.add(face);}techKeys.push(key);
    }
    box(fixed,'supportedTechnologyTray',[0.35,0.055,0.43],[0.74,-0.224,0.55],mats.leatherTrim,0.016);
    box(fixed,'leverConsolePlinth',[0.41,0.19,0.30],[1.04,-0.29,0.55],mats.cognac,0.025);
    box(fixed,'doorLeverValveBody',[0.11,0.095,0.12],[0.54,-0.15,-0.44],mats.dashLower);
    // Two integrated, opening storage drawers below the passenger-side console.
    for(let i=0;i<2;i++){
      const d=new THREE.Group();d.userData={type:'openingCockpitDrawer',travel:0.40};group.add(d);drawers.push(d);const y=-0.25-i*0.18;
      box(d,'drawerFloor',[0.40,0.018,0.58],[0.15,y-0.065,-0.93],mats.dark);
      const front=box(d,'drawerFront',[0.028,0.155,0.64],[0.445,y,-0.93],mats.cognac,0.022);front.userData.control='drawers';
      for(const z of [-1.23,-0.63])box(d,'drawerSide',[0.40,0.13,0.018],[0.15,y,z],mats.dashLower);
      box(d,'drawerRear',[0.018,0.13,0.58],[-0.045,y,-0.93]);box(d,'drawerPull',[0.035,0.016,0.18],[0.468,y+0.025,-0.93],mats.alloy,0.006);
    }
    // Distinct transmission and pneumatic entry controls: never use gear to open a door.
    box(fixed,'gearSelectorGate',[0.16,0.012,0.15],[0.96,-0.195,0.55],mats.alloy);
    const selector=new THREE.Group();selector.position.set(0.96,-0.18,0.55);selector.userData.type='animatedGearLever';group.add(selector);
    studyLink(THREE,selector,mats.alloy,'gearLeverStem',[0,0,0],[0,0.18,0],0.013);box(selector,'gearLeatherGrip',[0.075,0.065,0.065],[0,0.18,0],mats.leatherTrim,0.022);
    const brake=new THREE.Group();brake.position.set(1.09,-0.18,0.55);brake.userData.type='animatedParkingBrake';group.add(brake);
    studyLink(THREE,brake,mats.dark,'parkingBrakeStem',[0,0,0],[0,0.19,0],0.016);box(brake,'parkingBrakeGrip',[0.055,0.105,0.06],[0,0.18,0],mats.leatherTrim,0.020);
    const doorLever=new THREE.Group();doorLever.position.set(0.56,-0.11,-0.44);doorLever.userData={type:'pneumaticDoorLever',control:'doors',label:'MIDDLE ENTRY'};group.add(doorLever);
    studyLink(THREE,doorLever,mats.alloy,'doorLeverStem',[0,0,0],[0,0.12,0],0.012);box(doorLever,'doorLeverPaddle',[0.05,0.055,0.07],[0,0.12,0],mats.cognac,0.015);
    const key=new THREE.Group();key.position.set(0.52,-0.05,0.40);key.userData.type='ignitionKey';group.add(key);studyLink(THREE,key,mats.chrome,'ignitionBarrel',[-0.02,0,0],[0.025,0,0],0.025);box(key,'insertedKey',[0.065,0.009,0.018],[0.05,0,0],mats.alloy,0.003);box(key,'keyHead',[0.015,0.045,0.035],[0.09,0,0],mats.dark,0.004);
    for(const z of [-1.18,-1.08]){box(fixed,'dashboardPowerSocket',[0.012,0.04,0.05],[0.52,-0.08,z],mats.dark);box(fixed,'dashboardUsbSocket',[0.016,0.010,0.026],[0.53,-0.08,z],mats.alloy,0.003);}
    const mic=new THREE.Mesh(new THREE.SphereGeometry(0.026,12,8),mats.dark);mic.position.set(0.44,0.39,-0.40);mic.userData.type='driverPAMicrophone';fixed.add(mic);studyLink(THREE,fixed,mats.dark,'microphoneGooseneck',[0.40,0.12,-0.42],[0.44,0.37,-0.40],0.007);
    for(const [x,z,width]of[[0.52,0.12,0.09],[0.54,-0.08,0.14]])box(fixed,'driverPedal',[0.18,0.03,width],[x,-0.34,z],mats.rubber,0.010);
    batchStudyDetails(THREE,fixed,0);let last='';
    function update(state,dt=0){
      for(const s of switches){s.group.rotation.z=state[s.key]?-0.08:0.04;s.led.material.emissiveIntensity=state[s.key]?1.4:0.12;}
      for(const k of knobs)k.rotation.x=k.userData.control==='temperature'?(state.temperature-18)*0.3:k.userData.control==='volume'?state.volume*3:state.fanSpeed;
      doorLever.rotation.z+=((state.doors?-0.55:0)-doorLever.rotation.z)*(1-Math.exp(-dt*12));for(const key of techKeys)key.position.y=state[key.userData.control]===true?-0.19:-0.185;
      const signature=[state.volume,state.temperature,state.fanSpeed,state.gear,state.parkingBrake,state.headlights,state.doors,state.engine,state.wiperMode,state.dashPage,state.retarder,state.mediaMode,state.mirrorHeat,state.announcement].join('|');if(last===signature)return;last=signature;
      if(mediaFace){const tx=canvasTex(800,480,c=>{c.fillStyle='#101b20';c.fillRect(0,0,800,480);c.fillStyle='#ccaf76';c.font='bold 28px sans-serif';c.fillText('OBSIDIAN  /  COACH SYSTEMS',26,48);
        const tiles=[['LIGHTS',state.headlights?'ON':'OFF'],['ENTRY',state.doors?'OPEN':'SECURE'],['WIPERS',state.wiperMode.toUpperCase()],['GEAR',state.gear],['BRAKE',state.parkingBrake?'PARK':'RELEASED'],['ENGINE',state.engine?'IDLING':'OFF']];
        tiles.forEach(([a,b],i)=>{const x=22+(i%3)*260,y=80+Math.floor(i/3)*172;c.fillStyle='#203139';c.fillRect(x,y,246,155);c.fillStyle='#a2b6b4';c.font='21px sans-serif';c.fillText(a,x+15,y+35);c.fillStyle='#e3decb';c.font='bold 29px sans-serif';c.fillText(b,x+15,y+100);c.fillStyle='#b79458';c.fillRect(x+15,y+127,state[a==='ENTRY'?'doors':a==='LIGHTS'?'headlights':'engine']?90:24,3);});
        c.fillStyle='#b9c7bf';c.font='21px sans-serif';c.fillText(state.temperature+' C  /  FAN '+state.fanSpeed+'  /  AUDIO '+Math.round(state.volume*100)+'%  /  RET '+state.retarder,26,454);
      });if(tx){if(mediaFace.userData.ownedMap)mediaFace.userData.ownedMap.dispose();mediaFace.userData.ownedMap=tx;mediaFace.material.map=tx;mediaFace.material.needsUpdate=true;}}
    }
    return {group,drawers,selector,brake,doorLever,key,switches,knobs,techKeys,mediaFace,update};
  }

  function buildExperienceDecoration(THREE,mats,dims) {
    const group=new THREE.Group(),art=new THREE.Group();group.add(art);
    group.name='Custom roof art, rear destination display and LED signatures';
    // Original geometric roof ribbon, also visible from the aisle as ceiling inlays.
    for(let i=0;i<12;i++)for(const side of [-1,1]){
      const x=-4.6+i*0.76;
      const ribbon=studyBox(THREE,art,mats,'roofArtChevron',[0.055,0.015,0.48],[x,3.235,side*0.25],'warmTrim');ribbon.rotation.y=side*0.65;

    }
    for(const side of [-1,1]){
      studyBox(THREE,art,mats,'roofMoodStrip',[9.4,0.012,0.022],[-0.6,3.235,side*0.62],'lampDRL');
      studyBox(THREE,art,mats,'cockpitCasingInlay',[0.52,0.035,0.045],[5.35,2.65,side*0.87],'warmTrim');
    }
    batchStudyDetails(THREE,art,0);
    const screenTex=canvasTex(1024,256,ctx=>{ctx.fillStyle='#031511';ctx.fillRect(0,0,1024,256);ctx.fillStyle='#f0c46e';ctx.font='bold 94px sans-serif';ctx.textAlign='center';ctx.fillText('NAIROBI',512,116);ctx.fillStyle='#b7dfd9';ctx.font='38px sans-serif';ctx.fillText('AURA  /  LUXURY TOURING',512,205);});
    const rearHousing=new THREE.Mesh(coachRoundedPanel(THREE,1.62,0.49,0.08,0.075),mats.dark);rearHousing.rotation.y=-Math.PI/2;rearHousing.position.set(-6.57,2.77,0);rearHousing.userData.type='rearDestinationHousing';group.add(rearHousing);
    const rearScreen=new THREE.Mesh(coachRoundedPanel(THREE,1.52,0.38,0.06),screenTex?new THREE.MeshBasicMaterial({map:screenTex}):mats.screen);rearScreen.rotation.y=-Math.PI/2;rearScreen.position.set(-6.612,2.77,0);rearScreen.userData.type='rearDestinationScreen';group.add(rearScreen);
    const rearContainment=new THREE.Group(),rearPan=new THREE.Group();group.add(rearContainment,rearPan);
    studyBox(THREE,rearContainment,mats,'sealedRearLowerApron',[0.08,0.45,2.22],[-6.54,0.57,0],'paint');
    for(const side of [-1,1])studyBox(THREE,rearContainment,mats,'rearEngineLowerCheek',[1.60,0.43,0.05],[-5.68,0.55,side*1.12],'paint');
    studyBox(THREE,rearPan,mats,'closedRearEngineBelly',[1.94,0.07,2.22],[-5.61,0.29,0],'dark');
    batchStudyDetails(THREE,rearContainment,0);batchStudyDetails(THREE,rearPan,0);
    const lamps=[],indicators=[],reverseLamps=[];
    for(const side of [-1,1]){
      for(const y of [0.88,1.06,1.24]){
        const lamp=studyBox(THREE,group,mats,'rearLedSignature',[0.045,0.055,0.36],[-6.58,y,side*0.94],'lampB');lamp.material=lamp.material.clone();lamps.push(lamp);
      }
      const high=studyBox(THREE,group,mats,'rearHighClearanceLamp',[0.05,0.055,0.22],[-6.56,3.52,side*0.93],'lampB');high.material=high.material.clone();lamps.push(high);
      const front=studyBox(THREE,group,mats,'frontRoofMarker',[0.05,0.055,0.20],[6.12,3.53,side*0.96],'lampDRL');front.material=front.material.clone();lamps.push(front);
      const reverse=studyBox(THREE,group,mats,'rearReverseLamp',[0.045,0.055,0.30],[-6.61,0.74,side*0.94],'lampDRL');reverse.material=reverse.material.clone();reverseLamps.push(reverse);
      const indicator=studyBox(THREE,group,mats,'rearHazardIndicator',[0.045,0.06,0.35],[-6.61,1.39,side*0.94],'amber');indicator.material=indicator.material.clone();indicators.push(indicator);
    }
    const brakeLight=studyBox(THREE,group,mats,'highLevelBrakeLight',[0.055,0.06,0.84],[-6.59,3.25,0],'lampB');brakeLight.material=brakeLight.material.clone();
    const serviceHatch=new THREE.Group();serviceHatch.position.set(-6.55,1.85,0);serviceHatch.userData.type='engineServiceHatch';group.add(serviceHatch);
    const skin=new THREE.Mesh(roundedPart(THREE,0.06,1.06,1.64,0.025,6),mats.paint);skin.position.set(0,-0.53,0);skin.userData.type='engineHatchSkin';serviceHatch.add(skin);
    for(let i=0;i<8;i++)studyBox(THREE,serviceHatch,mats,'engineHatchVent',[0.015,0.022,1.18],[-0.03,-0.25-i*0.075,0],'dark');
    function update(state,time){
      rearScreen.visible=state.screens;rearPan.visible=!state.bellyOpen;rearContainment.visible=!state.cutaway;
      for(const lamp of lamps)lamp.material.emissiveIntensity=state.headlights?1.9:0.13;
      brakeLight.material.emissiveIntensity=state.serviceBrake?2.2:0.13;
      for(const lamp of reverseLamps)lamp.material.emissiveIntensity=state.gear==='R'?2.3:0;
      for(const lamp of indicators)lamp.material.emissiveIntensity=state.hazards&&Math.sin(time*Math.PI*3)>0?2.5:0;
      // Roof artwork remains above the shell; the interior ribbon remains visible in cutaway.
    }
    return {group,art,rearScreen,rearContainment,rearPan,serviceHatch,lamps,indicators,reverseLamps,brakeLight,update};
  }

  // Parallel four-bar wipe: two equal arms rotate at fixed spindle spacing;
  // the moving crossbar carries an upright blade, rather than rotating it as a stick.
  function buildExperienceWipers(THREE,mats,dims) {
    const group=new THREE.Group(),pivots=[],mechanisms=[];
    group.userData={type:'functionalPantographWipers',mechanism:'parallel four-bar',reference:'DOGA bus/coach pantograph; original geometry'};
    for(const side of [-1,1]){
      const root=new THREE.Group();root.position.set(dims.L/2-0.31,1.46,side*0.66);group.add(root);
      const arms=[];
      for(const z of [-0.045,0.045]){
        const pivot=new THREE.Group();pivot.position.z=z;root.add(pivot);pivots.push(pivot);
        studyLink(THREE,pivot,mats.engineAlu,'pantographSpindle',[-0.02,0,0],[0.025,0,0],0.027);
        studyLink(THREE,pivot,mats.dark,'parallelWiperArm',[0,0,0],[-0.14,0.56,0],0.012);arms.push(pivot);
      }
      const carrier=new THREE.Group();root.add(carrier);
      studyLink(THREE,carrier,mats.engineAlu,'pantographCrossbar',[0,0,-0.045],[0,0,0.045],0.015);
      // Blade follows the rake of the glass; its orientation stays parallel throughout sweep.
      const blade=new THREE.Group();carrier.add(blade);
      studyLink(THREE,blade,mats.dark,'pantographBlade',[0.055,-0.25,0],[-0.16,0.70,0],0.018);
      studyLink(THREE,blade,mats.rubber,'pantographRubber',[0.067,-0.25,0],[-0.148,0.70,0],0.006);
      const spray=studyLink(THREE,root,new THREE.MeshBasicMaterial({color:0xaaddff,transparent:true,opacity:0.40}),'washerJet',[0.03,0.04,0],[-0.16,0.76,side*0.08],0.008);spray.visible=false;
      mechanisms.push({root,arms,carrier,blade,spray,side,direction:-side});
    }
    let phase=0,delay=0,active=false,washTime=0,washerHeld=false,deployment=0;
    const api={group,pivots,mechanisms,washFinished:false,phase:0,parked:true,update};
    function update(dt,enabled,mode,washer){
      api.washFinished=false;
      if(washer&&!washerHeld){washTime=2.8;active=true;delay=0;}washerHeld=washer;
      if(washTime>0){washTime=Math.max(0,washTime-dt);if(washTime===0)api.washFinished=true;}
      const demanded=enabled||washTime>0;if(!demanded)delay=0;
      if(!active&&demanded){delay=Math.max(0,delay-dt);if(delay===0)active=true;}
      if(active){
        phase+=dt*(mode==='high'?6.3:3.8);
        if(phase>=Math.PI*2){phase%=Math.PI*2;if(!demanded||mode==='intermittent'&&washTime===0){active=false;phase=0;delay=demanded&&mode==='intermittent'?1.7:0;}}
      }
      deployment+=((active?1:0)-deployment)*(1-Math.exp(-dt*12));
      const angle=active?0.78*(0.5-0.5*Math.cos(phase)):0;
      for(const mechanism of mechanisms){
        // Rotation is about the spindle x-axis. Equal rotating arms produce
        // identical displacement, so the blade carrier remains parallel.
        const opposed=angle*mechanism.direction;
        for(const arm of mechanism.arms)arm.rotation.x=opposed;
        mechanism.root.position.y=0.94+0.52*deployment;mechanism.root.position.z=mechanism.side*(0.46+0.20*deployment);
        mechanism.carrier.position.set(0.015-0.155*deployment,0.56*Math.cos(opposed),0.56*Math.sin(opposed));
        mechanism.blade.rotation.x=mechanism.side*Math.PI/2*(1-deployment);
        mechanism.spray.visible=washTime>1.25;
      }
      api.deployment=deployment;api.phase=phase;api.parked=!active&&phase===0;
    }
    return api;
  }

  // A playable, stationary coach walk-through. State is local to this model:
  // no production, lot, career or live driving-physics state is written here.
  function buildCoachExperience(THREE, options) {
    const opts=options||{},dims={L:13.115,W:2.55,H:3.68,middleEntry:true,currentAssembly:true};
    const mats=makeMaterials(THREE,{clearcoat:true,paint:opts.paint??0x343b43});
    mats.paint.roughness=0.18;mats.paint.clearcoat=1;mats.paint.clearcoatRoughness=0.10;
    mats.dark.roughness=0.24;mats.tyre.color.setHex(0x0d0e10);mats.tyre.bumpMap=mats.tyre.map;mats.tyre.bumpScale=0.0018;mats.glass.color.setHex(0x111a19);mats.darkGlass.color.setHex(0x101716);
    mats.cognac=mats.leatherTrim.clone();mats.cognac.color.setHex(0x352015);mats.cognac.roughness=0.78;mats.cognac.envMapIntensity=0.25;mats.leather.color.setHex(0x8a6247);mats.leather.map=coachQuiltTexture(THREE,false);
    mats.leatherTrim.color.setHex(0x171615);mats.seatFabric.color.setHex(0x5e4a36);mats.seatFabric.map=null;
    mats.headliner.color.setHex(0x51453a);
    mats.warmTrim.color.setHex(0xba945c);mats.dashTop.color.setHex(0x080a0b);mats.dashLower.color.setHex(0x090b0c);for(const material of [mats.dashTop,mats.dashLower]){material.metalness=0;material.roughness=0.88;material.envMapIntensity=0.20;}
    mats.lampDRL.color.setHex(0xffefd7);mats.lampDRL.emissive.setHex(0xfce0ac);
    const coach=buildBrandDisplayCoach(THREE,mats,'mercedes_tourismo',dims),group=coach.group;
    group.name='Interactive touring coach';
    group.userData.vehicleSource='garage-current';
    group.userData.assemblyRevision='assembled-coach-v16';
    // Replaced exhibition pieces must not remain hidden in the live assembly.
    const retired=new Set(),retire=o=>{if(o){retired.add(o);o.visible=false;}};
    const fabrication=createCoachFinishingWorkshop(THREE,mats);group.add(fabrication.bench);
    const parts=coach.parts;
    for(const item of parts.rear.children)if(item.geometry?.parameters?.width===0.26&&item.position.y===0.52)retire(item);
    const rearUpper=parts.rear.children.find(o=>o.userData.type==='rearUpperShell');if(rearUpper)retire(rearUpper);
    const backShape=new THREE.Shape();backShape.moveTo(-1.25,1.78);backShape.lineTo(1.25,1.78);backShape.lineTo(1.25,3.60);backShape.lineTo(-1.25,3.60);backShape.closePath();
    const backHole=coachRoundedShape(THREE,2.12,0.86,0.09,0,2.79);backShape.holes.push(backHole);
    const rearWindowFrame=new THREE.Mesh(new THREE.ExtrudeGeometry(backShape,{depth:0.22,bevelEnabled:true,bevelSize:0.025,bevelThickness:0.015,bevelSegments:2}),mats.paint);rearWindowFrame.rotation.y=Math.PI/2;rearWindowFrame.position.x=-6.56;rearWindowFrame.userData.type='rearWindowApertureFrame';parts.rear.add(rearWindowFrame);
    const rearWindowMaterial=mats.darkGlass.clone();rearWindowMaterial.opacity=0.58;rearWindowMaterial.depthWrite=false;
    const backWindow=new THREE.Mesh(coachRoundedPanel(THREE,2.12,0.86,0.09),rearWindowMaterial);backWindow.rotation.y=-Math.PI/2;backWindow.position.set(-6.595,2.79,0);backWindow.userData.type='rearPanoramicWindow';parts.rear.add(backWindow);
    const rearSealPath=coachRoundedShape(THREE,2.15,0.89,0.10).getPoints(48).map(p=>new THREE.Vector3(-6.607,2.79+p.y,p.x));
    const rearSeal=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rearSealPath,true),80,0.008,6,true),mats.warmTrim);rearSeal.userData.type='roundedRearWindowSeal';parts.rear.add(rearSeal);
    const blackRoof=mats.paint.clone();blackRoof.color.setHex(0x1b1c1b);
    parts.roof.traverse(o=>{if(o.material===mats.paint)o.material=blackRoof;});
    for(const wheel of group.children.filter(o=>o.userData.type==='displayAxleWheel'))batchStudyDetails(THREE,wheel,0);
    // Replace only the central service skin, retaining bumper/lamps/upper rear.
    for(const item of parts.rear.children){
      const gp=item.geometry?.parameters;
      if((gp&&Math.abs((gp.width||0)-0.34)<1e-6)||Math.abs(item.position.y-1.62)<1e-6||['rearVentShadow','rearHatchSeam','rearHatchLatch'].includes(item.userData.type))retire(item);
    }
    for(const side of [-1,1])studyBox(THREE,parts.rear,mats,'rearServiceJamb',[0.29,1.10,0.42],[-6.40,1.30,side*1.03],'paint');
    const frontQuarters=new THREE.Group();group.add(frontQuarters);
    for(const side of [-1,1]){
      studyBox(THREE,frontQuarters,mats,'rearQuarterBacking',[1.26,2.02,0.035],[-5.82,1.38,side*1.215],'dark');
      studyBox(THREE,frontQuarters,mats,'fixedRearQuarter',[1.30,2.05,0.05],[-5.82,1.38,side*1.265],'paint');
      studyBox(THREE,frontQuarters,mats,'closedRearQuarterCorner',[0.08,2.34,0.42],[-6.565,1.86,side*1.11],'paint');
      studyBox(THREE,frontQuarters,mats,'rearQuarterUpperClosure',[1.30,0.24,0.05],[-5.82,3.57,side*1.255],'paint');
      const rearQuarterGlass=mats.glass.clone();rearQuarterGlass.opacity=0.78;rearQuarterGlass.depthWrite=false;
      const rearPane=new THREE.Mesh(new THREE.BoxGeometry(1.16,1.24,0.018),rearQuarterGlass);rearPane.position.set(-5.82,2.95,side*1.26);frontQuarters.add(rearPane);
      const pp=[],puv=[],pi=[],lowerEdge=coachGlazingPoint(dims,0,side);
      for(let j=0;j<=12;j++)for(let i=0;i<=32;i++){const f=i/32,t=j/12;pp.push(4.33+(lowerEdge[0]-4.33)*f,0.36+(2.31+(lowerEdge[1]-2.31)*f-0.36)*t,side*1.26*(1-f)+lowerEdge[2]*f);puv.push(f,t);if(j<12&&i<32){const a=j*33+i,b=a+33;pi.push(a,b,a+1,a+1,b,b+1);}}
      const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));pg.setAttribute('uv',new THREE.Float32BufferAttribute(puv,2));pg.setIndex(pi);pg.computeVertexNormals();
      const pm=mats.paint.clone();pm.side=THREE.DoubleSide;const panel=new THREE.Mesh(pg,pm);panel.userData={type:'fixedCockpitQuarter',side};frontQuarters.add(panel);
      const pos=[],uv=[],ix=[],cols=12,rows=40;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const t=j/rows,f=i/cols,edge=coachGlazingPoint(dims,t,side);pos.push(4.33+(edge[0]-4.33)*f,(2.31+1.19*t)*(1-f)+edge[1]*f,side*1.26*(1-f)+edge[2]*f);uv.push(f,t);if(j<rows&&i<cols){const a=j*(cols+1)+i,b=a+cols+1;ix.push(a,b,a+1,a+1,b,b+1);}}
      const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));sg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));sg.setIndex(ix);sg.computeVertexNormals();
      const glassMaterial=mats.glass.clone();glassMaterial.side=THREE.DoubleSide;glassMaterial.opacity=0.72;glassMaterial.depthWrite=false;
      const glass=new THREE.Mesh(sg,glassMaterial);glass.userData={type:'linkedFrontSideWindow',side,rows,cols};frontQuarters.add(glass);
      studyLink(THREE,frontQuarters,mats.warmTrim,'cockpitShoulderTrim',[4.33,2.31,side*1.27],lowerEdge.map((v,i)=>i===2?v+side*0.01:v),0.012);
    }
    // Replace the opaque glass-box effect with a consistent saloon tint.
    parts.band.material=parts.band.material.clone();parts.band.material.opacity=0.80;parts.band.material.depthWrite=false;
    const glassSides=new THREE.Group();
    for(const side of [-1,1])for(const [a,b,bottom] of (side===1?[[-5.482,-0.49,2.31],[-0.49,0.49,2.99],[0.49,4.332,2.31]]:[[-5.482,4.332,2.31]])){
      const glass=new THREE.Mesh(new THREE.BoxGeometry(b-a,3.525-bottom,0.02),parts.band.material);glass.position.set((a+b)/2,(bottom+3.525)/2,side*1.26);glassSides.add(glass);
    }
    group.remove(parts.band);parts.band.geometry.dispose();parts.band=glassSides;group.add(glassSides);
    // Remove decorative seams/handles across the custom door and relocated luggage.
    group.traverse(o=>{if(['lowerSkirtRubStrip','cargoSeam','cargoHandle'].includes(o.userData.type)||o.userData.type==='windowBelt'&&o.position.z>0)retire(o);});
    // The inspection underbody pack crosses the display luggage aperture;
    // use a lower, game-scale cradle here so the storage space stays clear.
    retire(parts.underbody);
    // New manufactured underfloor kit supplies the detailed rails and crossmembers.
    const windowFrames=new THREE.Group();group.add(windowFrames);
    for(const side of [-1,1]){
      for(let i=0;i<8;i++){if(side===1&&Math.abs(-5.1+i*1.32)<0.49)continue;studyBox(THREE,windowFrames,mats,'experienceWindowPillar',[0.045,1.19,0.04],[-5.1+i*1.32,2.94,side*1.265],'dark');}
      studyBox(THREE,windowFrames,mats,'experienceWindowRail',[10,0.12,0.055],[-0.575,3.56,side*1.255],'paint');
    }
    cutCoachDriverDoor(THREE,windowFrames);batchStudyDetails(THREE,windowFrames,0);
    cutCoachDriverDoor(THREE,frontQuarters);cutCoachDriverDoor(THREE,parts.band);
    for(const shell of group.children.filter(o=>o.userData.type==='displayLowerSideShell'))cutCoachDriverDoor(THREE,shell);
    const interior=new THREE.Group();interior.name='Furnished 55-seat cabin';group.add(interior);
    studyBox(THREE,interior,mats,'experienceAisle',[9.8,0.045,0.52],[-1.0,1.3475,0],'floorFinish');
    for(const side of [-1,1]){
      for(const [a,b] of (side===1?[[-5.9,-0.49],[0.49,3.9]]:[[-5.9,3.9]]))studyBox(THREE,interior,mats,'experienceSeatPlatform',[b-a,0.15,0.99],[(a+b)/2,1.445,side*0.765],'floorFinish');
      studyBox(THREE,interior,mats,'experienceAisleEdge',[9.8,0.025,0.018],[-1,1.52,side*0.27],'warmTrim');
    }
    const seatPositions=[];
    for(let row=0;row<13;row++)for(const z of [-1,-0.5,0.5,1]){
      if(row===5&&z>0)continue; // two seats yield to the transverse middle-door passage
      let x=3.4-row*0.70;if(z>0&&row===4)x=0.82;if(z>0&&row===6)x=-0.82;
      seatPositions.push([x,1.52,z]);
    }
    for(const z of [-1,-0.5,0,0.5,1])seatPositions.push([-5.7,1.52,z]);
    const template=buildSeat(THREE,mats,{segments:3});
    template.traverse(o=>{if(['leatherCushion','leatherBackrest','leatherHeadrest'].includes(o.userData.type))o.material=mats.leather;});
    for(const side of [-1,1]){const mark=buildMercedesMark(THREE,mats.warmTrim,0.032);mark.rotation.y=side*Math.PI/2;mark.position.set(side===1?-0.092:-0.289,0.86,0);template.add(mark);}
    const pillow=new THREE.Mesh(roundedPart(THREE,0.055,0.12,0.28,0.025,3),mats.leather);pillow.position.set(-0.128,1.015,0);pillow.userData.type='seatHeadrestCushion';template.add(pillow);
    template.updateMatrixWorld(true);
    template.traverse(source=>{
      if(!source.isMesh||['seatPedestal','seatRail'].includes(source.userData.type))return;
      const mesh=new THREE.InstancedMesh(source.geometry,source.material,seatPositions.length),pose=new THREE.Matrix4();
      seatPositions.forEach(([x,y,z],i)=>{pose.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(x< -5.5?0:1,x< -5.5?0:1,x< -5.5?0:0.90));mesh.setMatrixAt(i,pose.clone().multiply(source.matrixWorld));});
      mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;
      mesh.userData={type:'passengerSeatInstances',part:source.userData.type,seatCount:55};interior.add(mesh);
    });
    const trim=buildCabinFinish(THREE,mats,{L:9.6,W:2.42}).group;
    for(const child of trim.children.slice())if(['cabinCurtainFold','cabinCurtainRail'].includes(child.userData.type)){trim.remove(child);child.geometry.dispose();}
    trim.position.set(-0.9,1.52,0);interior.add(trim);
    for(const o of trim.children.slice())if(['cabinLeatherSidePanel','cabinDecorBand'].includes(o.userData.type)&&o.position.z>0){
      const size=o.geometry.parameters;trim.remove(o);
      for(const [a,b] of [[-4.8,0.41],[1.39,4.8]])studyBox(THREE,trim,mats,o.userData.type,[b-a,size.height,size.depth],[(a+b)/2,o.position.y,o.position.z],o.userData.type==='cabinDecorBand'?'warmTrim':'leatherTrim');o.geometry.dispose();
    }
    cutCoachDriverDoor(THREE,trim);
    const cockpit=buildModernCoachCockpit(THREE,mats,fabrication);cockpit.group.rotation.y=Math.PI;cockpit.group.position.set(5.15,1.36,-0.4);cockpit.group.traverse(o=>{if(o.userData.type==='dashboardSunVisor')o.position.y=1.75;});
    interior.add(cockpit.group);
    const driverDeck=buildExperienceDriverDeck(THREE,mats,cockpit);
    for(const child of cockpit.wheel.children.slice()){cockpit.wheel.remove(child);child.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
    cockpit.spin=new THREE.Group();cockpit.spin.userData.type='steeringWheelSpinPivot';cockpit.spin.userData.control='steering';cockpit.wheel.add(cockpit.spin);
    fabrication.fit('steering',cockpit.spin,[0,0,0]);
    fabrication.fit('switchgear',driverDeck.group,[0,0,0]);
    let clusterFace=null;
    cockpit.group.traverse(o=>{if(o.userData.type==='staticInstrumentDisplay')clusterFace=o.children.find(c=>c.isMesh&&c.geometry.type==='PlaneGeometry');});
    if(clusterFace)clusterFace.material=clusterFace.material.clone();
    const passengerMedia=buildCoachPassengerMedia(THREE,parts.screens);
    fabrication.fit('deck_trim',interior,[0,0,0]);
    const driverSeat=buildSeat(THREE,mats);driverSeat.position.set(3.95,0.98,-0.54);driverSeat.userData.type='experienceDriverSeat';interior.add(driverSeat);
    const luxury=buildCoachCabinLuxury(THREE,mats,interior,seatPositions,driverSeat);
    const ergonomics=buildCoachDriverErgonomics(THREE,mats,cockpit,driverSeat,driverDeck);
    const driverDoor=buildCoachDriverDoor(THREE,mats,ergonomics.doorTrim);group.add(driverDoor.group);
    group.updateMatrixWorld(true);driverDoor.leaf.attach(ergonomics.doorTrim);ergonomics.doorTrim.position.y+=0.09;ergonomics.doorTrim.position.z-=0.025;
    const driverFloor=studyBox(THREE,interior,mats,'driverFloor',[1.65,0.06,1.55],[4.85,0.95,-0.4],'rubber');cutCoachDriverDoor(THREE,driverFloor,true);
    // One middle entrance, with an unobstructed transverse passage to the aisle.
    const entry=new THREE.Group();entry.position.set(0,0.30,1.29);entry.userData={type:'middlePassengerEntry',clearWidth:0.90};group.add(entry);
    const w=0.90,h=2.65,door=new THREE.Group();door.position.x=w/2;entry.add(door);door.userData.type='experienceDoor';
    studyBox(THREE,door,mats,'entryLeafLower',[w,0.85,0.04],[-w/2,0.45,0],'paint');
    const entryGlass=mats.glass.clone();entryGlass.opacity=0.35;
    const pane=new THREE.Mesh(new THREE.BoxGeometry(w-0.08,1.60,0.025),entryGlass);pane.position.set(-w/2,1.72,0);door.add(pane);
    for(const x of [-w+0.02,-0.02])studyBox(THREE,door,mats,'entryLeafStile',[0.035,h,0.045],[x,h/2,0],'dark');
    for(const y of [0.04,0.88,h-0.02])studyBox(THREE,door,mats,'entryLeafRail',[w,0.035,0.045],[-w/2,y,0],'dark');
    studyBox(THREE,door,mats,'entryLeafHandle',[0.035,0.45,0.06],[-w+0.10,1.26,-0.05],'chrome');
    for(const x of [-w/2-0.035,w/2+0.035])studyBox(THREE,entry,mats,'entryFixedJamb',[0.045,h+0.04,0.06],[x,h/2,-0.015],'paint');
    for(let i=0;i<5;i++){
      studyBox(THREE,entry,mats,'experienceEntryStep',[w,0.07,0.24],[0,i*0.29625,-0.12-i*0.22],'rubber');
      studyBox(THREE,entry,mats,'experienceStepLight',[w*0.8,0.02,0.016],[0,0.035+i*0.29625,-0.005-i*0.22],'lampDRL');
    }
    for(const x of [-0.46,0.46])studyLink(THREE,entry,mats.chrome,'middleEntryHandrail',[x,0.7,-0.18],[x,1.65,-0.98],0.022);
    // Driver deck remains low; illuminated risers climb to the passenger aisle.
    for(let i=0;i<2;i++)studyBox(THREE,interior,mats,'driverDeckRiser',[0.35,0.16,0.48],[4.15-i*0.35,1.02+i*0.175,0.34],'rubber');
    // Monitors face rearwards towards the passenger rows.
    for(const item of parts.screens.children){
      if(item.userData.type==='passengerScreenHinge'){item.rotation.order='YXZ';item.rotation.y=Math.PI/2;}
      if(item.userData.type==='screenHingePin')item.rotateOnWorldAxis(new THREE.Vector3(0,1,0),Math.PI/2);
    }
    const engine=fabrication.fit('powerpack',group,[-5.4,0.34,0]);
    fabrication.fit('exhaust',group,[-4.8,0.46,-0.72]);
    fabrication.fit('underbody',group,[0,0,0]);
    fabrication.fit('partition',group,[0,0,0]);
    fabrication.fit('entry_guard',group,[0,0,0]);
    fabrication.fit('enclosure',group,[0,0,0]);
    fabrication.fit('mirrors',group,[0,0,0]);
    const groundedHardware=fabrication.fit('running_gear',group,[0,0,0]);groundedHardware.userData.grounded=true;
    fabrication.fit('curtains',group,[0,0,0]);
    const radiator=buildRadiatorPack(THREE,mats);batchStudyDetails(THREE,radiator,0);radiator.scale.setScalar(0.65);radiator.position.set(-5.95,0.53,0);group.add(radiator);
    const gearbox=buildTransmissionStudy(THREE,mats).group;batchStudyDetails(THREE,gearbox,0);gearbox.scale.setScalar(0.7);gearbox.rotation.y=Math.PI;gearbox.position.set(-4.48,0.33,0);group.add(gearbox);
    studyLink(THREE,group,mats.engineBlock,'experiencePropShaft',[-3.98,0.53,0],[-2.42,0.53,0],0.048);
    // A second inboard tyre at each drive wheel: 2 steer + 4 drive + 2 tag.
    const axle=tourismoAxlePositions(dims.L),runningGear=new THREE.Group();group.add(runningGear);
    for(const [role,x] of Object.entries(axle)){
      studyLink(THREE,runningGear,mats.engineBlock,'experienceAxleBeam',[x,0.49,-1.03],[x,0.49,1.03],0.065);
      if(role==='drive')studyBox(THREE,runningGear,mats,'driveDifferential',[0.34,0.25,0.29],[x,0.51,0],'engineAlu');

    }
    batchStudyDetails(THREE,runningGear,0);
    for(const side of [-1,1]){
      const wheel=buildWheel(THREE,mats,{r:0.52175}).group;wheel.position.set(axle.drive,0.52175,side*0.80);wheel.rotation.y=-side*Math.PI/2;wheel.userData={type:'displayAxleWheel',axle:'drive',fitment:'innerDual',tyreWidth:0.30};
      // Batch static hardware, retaining one complete inner wheel per side.
      batchStudyDetails(THREE,wheel,0);group.add(wheel);
    }
    const custom=buildExperienceDecoration(THREE,mats,dims);group.add(custom.group);
    // Retire the old stacked blocks, but preserve the upper brake strip/markers.
    for(const item of custom.group.children.slice())if(['rearLedSignature','rearReverseLamp','rearHazardIndicator','frontRoofMarker','rearHighClearanceLamp'].includes(item.userData.type)){custom.group.remove(item);item.geometry.dispose();}
    parts.rear.traverse(o=>{if(o.geometry&&Math.abs(o.position.z)>0.65&&o.position.y>0.70&&o.position.y<1.40)retire(o);});
    fabrication.fit('rear_lamps',group,[-6.60,0,0]);
    for(const item of entry.children)if(item.userData.type==='experienceStepLight')retire(item);
    const wipe=buildExperienceWipers(THREE,mats,dims);group.add(wipe.group);
    const oldWipes=parts.nose.wipers[0].parent;oldWipes.parent.remove(oldWipes);oldWipes.traverse(o=>{if(o.geometry)o.geometry.dispose();});parts.nose.wipers=wipe.pivots;
    const frontFinish=buildCoachFrontFinish(THREE,mats,dims,parts.nose,door);
    const roofCrown=buildCoachRoofCrown(THREE,mats,dims);group.add(roofCrown.group);
    const connected=buildCoachConnectedFinish(THREE,mats,dims,axle);group.add(connected.group);
    const finalFit=buildCoachFinalFit(THREE,mats,dims,frontFinish);group.add(finalFit.group);
    for(const old of retired)old.removeFromParent();retired.clear();
    const handles={readingEmitters:[],hatches:[],screenHinges:[],pulleys:[],indicators:[...frontFinish.indicators],sideMarkers:[],shells:[],cabinEmitters:[]};
    // Seat side-marker / hazard-repeater lenses and gaskets flush onto solid
    // painted body panels, clearing wheel arches, middle entry, driver door & exhaust.
    const markerBays=[[5.42,0.56,1.2115,0.0445],[2.84,0.56,1.275,0],[1.65,0.48,1.275,0],[-0.82,0.56,1.275,0],[-1.52,0.56,1.275,0],[-4.72,0.56,1.275,0],[-5.55,0.60,1.290,0]];
    const markerKids=parts.markers.children;
    for(let si=0;si<2;si++){
      const s=si===0?-1:1;
      for(let bi=0;bi<markerBays.length;bi++){
        const [mx,my,wallZ,yaw]=markerBays[bi],pairIdx=(si*markerBays.length+bi)*2;
        const lamp=markerKids[pairIdx],gasket=markerKids[pairIdx+1];
        if(lamp){lamp.position.set(mx,my,s*(wallZ+0.006));lamp.rotation.y=s*yaw;}
        if(gasket){gasket.position.set(mx,my,s*(wallZ-0.004));gasket.rotation.y=s*yaw;}
      }
    }
    group.traverse(o=>{
      const t=o.userData.type;
      if(t==='luggageHatch')handles.hatches.push(o);
      if(t==='passengerScreenHinge')handles.screenHinges.push(o);
      if(t==='engineAccessoryPulley')handles.pulleys.push(o);
      if(t==='displayLowerSideShell')handles.shells.push(o);
      if(t==='displayAxleWheel'&&o.userData.axle==='front')o.userData.parkedYaw=o.rotation.y;
      if(o.isMesh&&o.geometry?.parameters?.width===0.07&&o.geometry?.parameters?.height===0.018&&o.geometry?.parameters?.depth===0.05&&parts.lights.getObjectById(o.id)){o.material=o.material.clone();handles.readingEmitters.push(o);}
      if(t==='amberSideMarker'){o.material=o.material.clone();o.material.emissiveIntensity=0.45;handles.sideMarkers.push(o);}
    });
    // Isolate cabin emission from exterior DRLs and dashboard materials.
    for(const root of [parts.lights,trim,custom.art,luxury.ribbons,luxury.floorRibbons])root.traverse(o=>{
      if(o.material?.emissive&&o.material.emissive.getHex()!==0){o.material=o.material.clone();o.userData.onEmission=o.material.emissiveIntensity;handles.cabinEmitters.push(o);}
    });
    const cabinLight=new THREE.PointLight(0xffe6bc,0.8,10,2);cabinLight.position.set(-0.6,2.9,0);group.add(cabinLight);
    const beams=[];
    for(const side of [-1,1]){
      const light=new THREE.SpotLight(0xd4e8ff,0,32,0.29,0.55,1);light.position.set(6.3,1.0,side*0.95);light.target.position.set(22,0,side*1.7);group.add(light,light.target);beams.push(light);
    }
    const ride=buildCoachRideSystem(THREE,mats,group,runningGear,axle,opts);
    fabrication.onAssembly=()=>{handles.pulleys.length=0;engine.traverse(o=>{if(o.userData.type==='engineAccessoryPulley')handles.pulleys.push(o);});};
    const state={driverDoor:false,doors:false,luggage:false,wipers:false,headlights:false,cabinLights:true,hazards:false,screens:true,cutaway:false,engine:false,steering:0,drawers:false,parkingBrake:true,serviceBrake:false,engineBay:false,controlMode:'touch',gear:'N',wiperMode:'low',washer:false,volume:0.5,temperature:22,fanSpeed:2,rideMode:'normal',frontHeight:0,rearHeight:0,stepLights:true,bellyOpen:false,mute:false,phone:false,horn:false,dashPage:'overview',curtains:'half',wheelLights:true,smartBoarding:false,roofMode:'steady',mirrorFold:false,mirrorHeat:false,mirrorAim:0,announcement:false,readingLights:true,mediaMode:'auto',retarder:0,ambientMode:'warm',seatSlide:0,seatHeight:0.04,seatRecline:0.06,columnReach:0,columnTilt:0,throttle:0,dashLights:true,frontTopLights:true,sideTopLights:true,rearTopLights:true,mirrorLights:false,floorLights:true,wifi:true,cooling:true,shiftProgram:'comfort',epbc:true,highBeam:false,absFault:false,indL:false,indR:false};
    const motion={steering:0,steeringVelocity:0,door:0,luggage:0,screens:1,drawers:0,brake:1,gear:0,engineBay:0};let time=0,lastIgnition=null,hornTime=0,announcementTime=0,liveRpmShown=0,liveSpeedShown=0;
    const telemetry={rpm:0,fuel:76,coolant:24,air:8.2,voltage:24.5,engineHours:0,cabin:27,speed:0,clock:'00:00:00'};
    const clusterCanvas=typeof document!=='undefined'?document.createElement('canvas'):null;
    if(clusterCanvas){clusterCanvas.width=640;clusterCanvas.height=310;}
    const clusterContext=clusterCanvas?.getContext?.('2d'),clusterTexture=clusterContext?new THREE.CanvasTexture(clusterCanvas):null;
    if(clusterTexture){clusterTexture.encoding=THREE.sRGBEncoding;if(clusterFace){clusterFace.material.map=clusterTexture;clusterFace.material.needsUpdate=true;}}
    let lastClockSecond=-1;
    let controlMessage='Stationary demonstrator / park secured';
    function set(key,value){
      if(key==='gear'&&value!=='N'&&(!state.engine||state.doors||motion.door>0.015||state.driverDoor||driverDoor.motion>0.015||(!state.parkingBrake&&!state.serviceBrake))){controlMessage='Select gear with engine on, both doors closed and park or service brake applied';return false;}
      if(key==='driverDoor'&&value===true&&(!state.parkingBrake||state.gear!=='N')){controlMessage='Select N and apply park before opening the driver door';return false;}
      if(key==='doors'&&value&&!state.parkingBrake&&!state.serviceBrake){controlMessage='Apply park or service brake before opening the middle entry';return false;}
      if(key==='parkingBrake'&&!value&&(state.doors||motion.door>0.015||state.driverDoor||driverDoor.motion>0.015)){controlMessage='Close both doors before releasing park';return false;}
      if(key==='engine'&&value===false){state.gear='N';state.throttle=0;}
      controlMessage='Control accepted / stationary demonstrator';
      const numeric={mirrorAim:[-0.18,0.18],retarder:[0,5],seatSlide:[-0.115,0.115],seatHeight:[0,0.11],seatRecline:[0,0.21],columnReach:[-0.045,0.045],columnTilt:[-0.12,0.12],throttle:[0,1],volume:[0,1],temperature:[18,28],fanSpeed:[0,3],frontHeight:[-0.08,0.12],rearHeight:[-0.08,0.12]};
      if(Object.prototype.hasOwnProperty.call(numeric,key)){if(typeof value!=='number'||!Number.isFinite(value))return false;const [a,b]=numeric[key];state[key]=Math.max(a,Math.min(b,['mirrorAim','volume','frontHeight','rearHeight','seatSlide','seatHeight','seatRecline','columnReach','columnTilt','throttle'].includes(key)?value:Math.round(value)));if(key==='frontHeight'||key==='rearHeight'){state.rideMode='custom';state.smartBoarding=false;}return true;}
      const enums={mediaMode:['auto','scenic','route','lounge','safety'],ambientMode:['warm','soft','night'],roofMode:['steady','arrival','off'],curtains:['wrapped','half','closed'],dashPage:['overview','comfort','service','surround'],shiftProgram:['economy','comfort','manual'],rideMode:[...Object.keys(ride.presets),'custom'],controlMode:['touch','physical'],gear:['R','N','D'],wiperMode:['intermittent','low','high']};
      if(Object.prototype.hasOwnProperty.call(enums,key)){if(!enums[key].includes(value))return false;state[key]=value;if(key==='rideMode'&&value!=='kneel'||key==='gear'&&value!=='N')state.smartBoarding=false;if(key==='rideMode'&&ride.presets[value]){state.frontHeight=ride.presets[value][0];state.rearHeight=ride.presets[value][1];}return true;}
      if(key==='smartBoarding'){if(typeof value!=='boolean')return false;state.smartBoarding=value;state.doors=value;state.parkingBrake=true;state.gear='N';state.stepLights=true;state.cabinLights=true;state.rideMode=value?'kneel':'normal';state.frontHeight=ride.presets[state.rideMode][0];state.rearHeight=ride.presets[state.rideMode][1];return true;}
      if(key==='steering'){if(typeof value!=='number'||!Number.isFinite(value))return false;state.steering=Math.max(-1,Math.min(1,value));return true;}if(!Object.prototype.hasOwnProperty.call(state,key)||typeof value!=='boolean')return false;state[key]=value;if(['doors','parkingBrake'].includes(key)&&!value)state.smartBoarding=false;return true;}
    function update(dt,drivingSnapshot){
      if(!Number.isFinite(dt)||dt<0)return;dt=Math.min(dt,0.25);time+=dt;
      const second=Math.floor(Date.now()/1000);if(second!==lastClockSecond){lastClockSecond=second;telemetry.clock=new Date().toLocaleTimeString('en-GB',{hour12:false});}
      const live=opts.driving&&drivingSnapshot;
      if(live){
        const p=live.player||{},d=live.dash||{},v=live.drive||{},doors=live.doors||{};
        state.driving=true;state.engine=v.engState===2;state.throttle=live.input?.th||0;state.parkingBrake=!!d.handbrake;state.serviceBrake=(live.input?.br||0)>0.08;
        state.gear=v.mode===0?'N':v.mode===-1?'R':'D';state.doors=doors.dr>0.01;state.driverDoor=doors.dl>0.01;
        state.shiftProgram=['economy','comfort','manual'][Math.max(0,Math.min(2,d.shiftMode??1))];state.epbc=!!d.epbc;
        state.steering=Math.max(-1,Math.min(1,(p.steer||0)/0.516876));state.headlights=!!d.lights;state.wipers=!!d.wiper;state.retarder=Math.round((v.retarder||0)*5);
        state.mirrorFold=(live.rig?.fold||0)>.5;state.wiperMode=d.wiper>=3?'high':d.wiper===1?'intermittent':'low';
        state.engineBay=!!(live.body?.hood||d.hoodOpen);state.luggage=!!live.rig?.hold0;state.cabinLights=live.cabinLights!==false;
        Object.assign(telemetry,{rpm:d.rpm||0,speed:d.speed||0,fuel:(d.fuel??.76)*100,voltage:state.engine?27.8:24.5});
        // Live polls are stepped (~10 Hz); glide only the displayed needles.
        // Telemetry stays authoritative for consumers outside the cluster.
        liveRpmShown+=(telemetry.rpm-liveRpmShown)*(1-Math.exp(-dt*10));
        liveSpeedShown+=(telemetry.speed-liveSpeedShown)*(1-Math.exp(-dt*10));
      }else{
      telemetry.rpm+=((state.engine?(opts.idleRpm??650)+state.throttle*(opts.maxRpm==null?1550:(opts.maxRpm-(opts.idleRpm??650))*.94)+Math.sin(time*3)*9:0)-telemetry.rpm)*(1-Math.exp(-dt*3));
      telemetry.coolant+=((state.engine?82+state.throttle*8:24)-telemetry.coolant)*(1-Math.exp(-dt/95));
      telemetry.voltage=state.engine?27.8:24.5;
      telemetry.air=Math.min(8.6,Math.max(5.5,telemetry.air+(state.engine?0.014:0)*dt-(state.serviceBrake?0.006:0)*dt));
      if(state.engine){telemetry.engineHours+=dt/3600;telemetry.fuel=Math.max(0,telemetry.fuel-dt*(0.00014+state.throttle*0.0005));}
      telemetry.cabin+=((state.cooling&&state.fanSpeed?state.temperature:29)-telemetry.cabin)*(1-Math.exp(-dt*(state.fanSpeed+1)/180));
      }
      ergonomics.update(state,dt);driverDoor.update(state,dt,live?live.doors?.dl:undefined);
      const clusterSignature=Math.floor(time*(opts.driving?10:2))+'|'+[state.engine,state.gear,state.parkingBrake,state.doors,state.dashPage,state.retarder,state.dashLights,state.shiftProgram,state.epbc].join('|');
      if(lastIgnition!==clusterSignature){lastIgnition=clusterSignature;
        const clusterTelemetry=live?{...telemetry,rpm:liveRpmShown,speed:liveSpeedShown}:telemetry;
        if(clusterContext){drawModernCoachCluster(clusterContext,{...state,telemetry:clusterTelemetry});clusterTexture.needsUpdate=true;}
        if(clusterFace)clusterFace.userData.engineRpm=Math.round(clusterTelemetry.rpm);
      }
      if(state.announcement){announcementTime+=dt;if(announcementTime>9){state.announcement=false;announcementTime=0;}}else announcementTime=0;
      if(state.horn){hornTime+=dt;if(hornTime>0.65){state.horn=false;hornTime=0;}}
      if(!opts.smoothSteering||dt===0){motion.steering=state.steering;motion.steeringVelocity=0;}
      else {const w=12,y=motion.steering-state.steering,c=motion.steeringVelocity+w*y,decay=Math.exp(-w*dt);motion.steering=state.steering+(y+c*dt)*decay;motion.steeringVelocity=(motion.steeringVelocity-w*c*dt)*decay;}
      const steeringState={...state,steering:motion.steering};
      fabrication.update(steeringState,time,dt);passengerMedia.update(state,time,dt);connected.update(state);finalFit.update(state,time);
      const blend=1-Math.exp(-dt*5);
      motion.door+=((live?(live.doors?.dr||0):(state.doors?1:0))-motion.door)*blend;motion.luggage+=((state.luggage?1:0)-motion.luggage)*blend;motion.screens+=((state.screens?1:0)-motion.screens)*blend;
      door.rotation.y=motion.door*1.12;door.position.z=motion.door*0.10;
      for(const hatch of handles.hatches)hatch.rotation.x=motion.luggage*hatch.userData.openAngle;
      for(const hinge of handles.screenHinges)hinge.rotation.x=-Math.PI/2+(Math.PI/2-0.2)*motion.screens;
      wipe.update(dt,state.wipers,state.wiperMode,state.washer);
      if(wipe.washFinished)state.washer=false;
      motion.drawers+=((state.drawers?1:0)-motion.drawers)*blend;motion.brake+=((state.parkingBrake?1:0)-motion.brake)*blend;
      motion.gear+=(({R:-1,N:0,D:1}[state.gear])-motion.gear)*blend;motion.engineBay+=((state.engineBay?1:0)-motion.engineBay)*blend;
      for(const drawer of driverDeck.drawers)drawer.position.x=motion.drawers*0.40;
      driverDeck.brake.rotation.z=-motion.brake*0.65;driverDeck.selector.rotation.z=motion.gear*0.30;
      driverDeck.key.rotation.x=state.engine?0.6:0;driverDeck.update(state,dt);
      if(!state.dashLights){for(const s of driverDeck.switches)s.led.material.emissiveIntensity=0;for(const id of ['steering','switchgear'])for(const key of fabrication.records.get(id).live.keys||[])key.led.material.emissiveIntensity=0;}
      custom.update(state,time);roofCrown.update(state,time);roofCrown.group.visible=!state.cutaway;frontQuarters.visible=!state.cutaway;
      custom.serviceHatch.rotation.z=-motion.engineBay*1.25;
      gearbox.userData.selectedGear=state.gear;gearbox.userData.stationary=true;
      const hazardFlash=state.hazards&&Math.sin(time*Math.PI*3)>0;
      for(const indicator of handles.indicators)indicator.material.emissiveIntensity=hazardFlash?2.5:0;
      for(const marker of handles.sideMarkers)marker.material.emissiveIntensity=hazardFlash?2.2:0.45;
      mats.lampH.color.setHex(0xc5cbc8);mats.lampH.emissive.setHex(state.headlights?0xfff3df:0x000000);mats.lampH.emissiveIntensity=state.headlights?1.25:0;
      for(const beam of beams)beam.intensity=state.headlights?2.4:0;
      for(const emitter of handles.cabinEmitters)emitter.material.emissiveIntensity=state.cabinLights?emitter.userData.onEmission:0;
      cabinLight.intensity=state.cabinLights?(state.ambientMode==='night'?0.18:state.ambientMode==='soft'?0.45:0.8):0;
      for(const m of handles.readingEmitters||[])m.material.emissiveIntensity=state.cabinLights&&state.readingLights?0.75:0;
      parts.roof.visible=!state.cutaway;parts.band.visible=!state.cutaway;parts.markers.visible=!state.cutaway;windowFrames.visible=!state.cutaway;trim.children[0].visible=!state.cutaway;
      for(const shell of handles.shells)shell.visible=!state.cutaway;
      engine.position.y=0.34+(state.engine?Math.sin(time*37)*0.002:0);
      if(state.engine)for(const pulley of handles.pulleys)pulley.rotateY(dt*12);
      cockpit.spin.rotation.z=Math.max(-1,Math.min(1,motion.steering))*Math.PI;
      cockpit.spin.userData.steeringAngle=cockpit.spin.rotation.z;
      for(const wheel of ride.wheels){
        if(wheel.userData.parkedYaw!=null){
          const angle=coachSteerAngle('front',Math.sign(wheel.position.z),motion.steering);
          wheel.rotation.y=wheel.userData.parkedYaw+angle;
        }
        else if(wheel.userData.axle==='tag'){if(wheel.userData.baseYaw==null)wheel.userData.baseYaw=wheel.rotation.y;wheel.rotation.y=wheel.userData.baseYaw;}
      }
      ride.update(dt,steeringState,opts.driving&&drivingSnapshot?.presentationPose);
      for(const emitter of luxury.floorRibbons.children){emitter.material.emissiveIntensity=state.cabinLights&&state.floorLights?0.75:0;}
      if(clusterFace)VC.setHexSrgb(clusterFace.material.color,state.dashLights?0xffffff:0x777777,clusterFace.material);
    }
    group.userData.experience={passengerSeats:55,driverSeats:1,instancedSeatParts:interior.children.filter(o=>o.isInstancedMesh).length,roadTyres:8,passengerDoors:1,driverDoors:1,doorLocation:'middle',driverFloor:0.98,passengerAisle:1.37,passengerPlatform:1.52,seatUnits:[2,5],pairedSeatUnits:25,continuousRearBench:true,livery:'obsidian / champagne / cognac'};
    update(0);
    function interact(object,uv){
      let item=object;while(item&&item!==group&&!item.userData.control&&!['animatedGearLever','animatedParkingBrake','ignitionKey'].includes(item.userData.type)&&item!==driverDeck.mediaFace)item=item.parent;
      if(!item||item===group)return false;
      if(item===driverDeck.mediaFace){
        if(state.controlMode!=='touch'||!uv)return false;
        const x=uv.x*800,y=(1-uv.y)*480;
        if(x<22||x>788||y<80||y>407)return false;
        if((x-22)%260>246||(y-80)%172>155)return false;
        const col=Math.floor((x-22)/260),row=Math.floor((y-80)/172),key=['headlights','doors','wipers','gear','parkingBrake','engine'][row*3+col];
        if(key==='gear')return set('gear',{N:'D',D:'R',R:'N'}[state.gear]);
        return key?set(key,!state[key]):false;
      }
      const key=item.userData.control||({animatedParkingBrake:'parkingBrake',ignitionKey:'engine',animatedGearLever:'gear'}[item.userData.type]);
      // Physical controls remain clickable in either presentation mode.
      if(key==='steering')return set('steering',state.steering>=0.9?-1:state.steering+0.5);
      if(key==='mediaMode')return set(key,{auto:'scenic',scenic:'route',route:'lounge',lounge:'safety',safety:'auto'}[state.mediaMode]);
      if(key==='ambientMode')return set(key,{warm:'soft',soft:'night',night:'warm'}[state.ambientMode]);
      if(key==='retarder')return set(key,(state.retarder+1)%6);
      if(key==='volumeUp')return set('volume',state.volume+0.1);
      if(key==='volumeDown')return set('volume',state.volume-0.1);
      if(key==='temperatureUp')return set('temperature',state.temperature+1);
      if(key==='temperatureDown')return set('temperature',state.temperature-1);
      if(key==='page')return set('dashPage',{overview:'comfort',comfort:'service',service:'surround',surround:'overview'}[state.dashPage]);
      if(key==='volume')return set(key,state.volume>0.95?0:state.volume+0.1);
      if(key==='temperature')return set(key,state.temperature>=28?18:state.temperature+1);
      if(key==='fanSpeed')return set(key,(state.fanSpeed+1)%4);
      return key==='gear'?set('gear',{N:'D',D:'R',R:'N'}[state.gear]):set(key,!state[key]);
    }
    // Shared realness driver (MakeHuman CC0 head, photographic skin albedo,
  // gripping hands, driver_life motion) posed on this experience's controls.
  const TouringDriver=typeof module!=='undefined'&&module.exports?require('./touring_driver'):(typeof globalThis!=='undefined'?globalThis.AuraTouringDriver:null);
  const driver=TouringDriver?TouringDriver.build(THREE,{parent:interior,wheelMount:()=>cockpit.spin||cockpit.wheel,handwheel:()=>cockpit.spin||cockpit.wheel,hip:[4.05,1.53,-0.54],partId:'cockpit'}):null;
  const experienceUpdate=update;
  VC.decodeVehiclePalette(group);
    return {group,parts,fabrication,connected,finalFit,passengerMedia,driverDoor,ergonomics,getTelemetry:()=>({...telemetry}),getControlMessage:()=>controlMessage,ride,luxury,roofCrown,frontFinish,interior,seatPositions,driverSeat,clusterFace,handles,door,entry,cockpit,driverDeck,engine,gearbox,wipe,custom,beams,cabinLight,motion,set,driver,update(...a){const r=experienceUpdate(...a);if(driver){driver.update(a[0]);driver.pose();}return r;},interact,getState:()=>({...state})};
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
      { id: 'cockpit_deck', label: 'Driver deck & dashboard', caption: 'Refined generic dashboard: hooded static instruments, vent vanes, climate knobs, storage and USB recesses. Not a verified Tourismo cockpit variant', image: SHOWROOM_IMAGES.cockpit,
        build: (m, d) => buildCockpit(THREE, m, d).group },
      { id: 'passenger_seat', label: 'Leather passenger seat', caption: 'Sample-informed teal leather-look study: rounded pads, panel stitching, static belt and buckle, folded tray. Generic geometry, not OEM upholstery; M/3 remains 55 seats', image: SHOWROOM_IMAGES.saloon,
        build: (m) => buildSeat(THREE, m) },
      { id: 'wheel_tyre', label: 'Wheel & tyre', caption: '295/80 R 22.5 radial on polished 8-hole heavy alloy (1.0435 m rolling)', image: SHOWROOM_IMAGES.wheel,
        build: (m) => buildWheel(THREE, m, { r: 0.522 }).group },
      { id: 'engine_om470', label: 'OM 470 engine', caption: '10.7 L in-line six — 2,200 Nm @1,100 rpm, 335 kW @1,600 rpm (dyno-verified)', image: SHOWROOM_IMAGES.engine,
        build: (m) => buildEngineOM470(THREE, m) },
      { id: 'headlamp_module', label: 'Headlamp module', caption: 'Reflector bowls, clear convex lenses, cover, rear fins, connector and amber indicator. Generic construction study; no validated beam or OEM fit', image: SHOWROOM_IMAGES.frontFascia,
        build: (m) => buildHeadlampModule(THREE, m) },
      { id: 'cooling_system', label: 'Cooling system', caption: 'Generic finned cores, open fan shroud, static blades, end tanks, hose stubs and mounts; not a verified cooling circuit', image: SHOWROOM_IMAGES.engineBay,
        build: (m) => buildRadiatorPack(THREE, m) },
      { id: 'interior_lighting', label: 'Interior lighting kit', caption: 'Short overhead rack / service-unit sample: diffused light lines, reading lamps, vent rings and call markers; not a complete saloon', image: SHOWROOM_IMAGES.saloon,
        build: (m) => buildInteriorLightingKit(THREE, m, {L:3.8}).group },
      { id: 'passenger_screens', label: 'Passenger screens', caption: 'Drop-down ceiling monitors — bracket, housing, tilted face, IR audio pod', image: SHOWROOM_IMAGES.saloon,
        build: (m) => buildPassengerScreens(THREE, m, {L:3.8}).group },
      { id: 'tourismo_chassis_study', label: 'M/3 chassis study', caption: 'Illustrative front / drive / trailing stations. Components and rails are not OEM. Photo is production context only.', image: SHOWROOM_IMAGES.production,
        build: (m, d) => buildMercedesChassis(THREE, m, d).group },
      { id: 'tourismo_split_screen_study', label: 'M/3 split windscreen study', caption: 'Two curved panes and vertical divider — visual concept, not verified OEM glazing.', image: SHOWROOM_IMAGES.frontFascia,
        build: (m, d) => buildMercedesWindscreen(THREE, m, d).group },
      {id:'rear_body',label:'Rear body & lamps',caption:'Rear hatch, louvre, segmented lamp and plate-light study; not validated photometry',image:SHOWROOM_IMAGES.rearLamp,
        build:(m,d)=>{const g=buildRearModule(THREE,m,d,'mercedes').group;g.position.x=d.L/2;return g;}},
      {id:'lower_luggage',label:'Lower luggage bay',caption:'Underfloor cutaway with top-hinged hatches, seals, tie rings and internal lights; load capacity unknown',image:SHOWROOM_IMAGES.sideOpen,
        build:(m)=>buildLuggageBay(THREE,m,{}).group},
      {id:'wiper_system',label:'Wiper mechanism',caption:'Twin arms, links, blade carriers, rubber edges and washer markers; display poses only',image:SHOWROOM_IMAGES.frontFascia,
        build:(m)=>buildWiperSystem(THREE,m,{}).group},
      {id:'side_lights',label:'Side marker lights',caption:'Short side-marker sample; amber lenses and dark gaskets, not a legal lamp-placement plan',image:SHOWROOM_IMAGES.sideOpen,
        build:(m)=>buildSideMarkers(THREE,m,{L:5,W:1.4}).group},
      {id:'cabin_finish',label:'Cabin finishes & curtains',caption:'Original upholstery panels, warm trim, curtain folds and headliner; flammability unknown',image:SHOWROOM_IMAGES.saloon,
        build:(m)=>buildCabinFinish(THREE,m,{}).group} ,
      {id:'transmission_study',label:'Transmission external study',caption:'Original external casing, bell, output flange, ribs and selector marker; no GO 250 internals or exact fit',image:SHOWROOM_IMAGES.engineBay,
        build:(m)=>buildTransmissionStudy(THREE,m).group},
      {id:'harness_study',label:'Harness & pneumatic sample',caption:'Original loom branches, connectors, clips, distribution box and sample air tubes; not a circuit diagram',image:SHOWROOM_IMAGES.production,
        build:(m)=>buildHarnessStudy(THREE,m).group}

    ];
    return Object.freeze(kit);
  }

  // Single runtime factory used by the garage, the city and parked vehicles.
  const currentVehicle=Object.freeze({id:'mercedes_tourismo',revision:'assembled-coach-v16',
    builder:'buildCoachExperience',sound:'AuraCoachSystems',passengerSeats:55,tyres:8});
  function buildCurrentVehicle(THREE,id=currentVehicle.id,options={}){
    if(id!==currentVehicle.id)throw new Error('No current garage assembly for vehicle: '+id);
    const e=buildCoachExperience(THREE,{smoothSteering:true,idleRpm:580,maxRpm:2100,...options});
    // Fixed LEFT-hand driver installation. Road traffic side must never mirror
    // the manufactured model, its labels, door hinges or driver cameras.
    e.group.userData.installation={driver:'left',passengerEntry:'right',lateral:1};
    e.group.userData.steeringLimits={handwheelLockDegrees:180,totalHandwheelTravelDegrees:360,nominalRoadLockDegrees:29.61456};
    // Shadows are linked to the assembly: every mesh casts and receives so
    // the sun shadow (PCF soft) tracks the vehicle wherever it is shown.
    e.group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    return e;
  }
  const api = {
    currentVehicle,buildCurrentVehicle,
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
    buildCoachExperience,
    coachFinishingFactories,
    coachGlazingPoint,
    buildBrandDisplayCoach,
    buildTransmissionStudy,
    buildHarnessStudy,
    buildWiperSystem,
    buildLuggageBay,
    buildCabinFinish,
    buildTourismoSideDetail,
    brandPacks,
    brandShowroomKit,
    showroomKit
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraVehicleParts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
