/* Isuzu Gala SHD 12 m — largest-seater bus study with a tough/strength look.
 * Visual-only honest study from published Gala SHD sheets: 12,000 x 2,490 x
 * 3,740 mm Super High Decker, 60 seats (49 + 11 retractable), 8TD1 15.68 L
 * V8 480 PS (353 kW) / 1,863 Nm, 6-speed, 4x2, front door only, RHD. Robust
 * body for heavy intercity/charter duty (African export service). Not an OEM
 * model; oemVerified:false. */
(function (root) {
  'use strict';
  const specification = Object.freeze({
    id: 'isuzu_gala_shd', label: 'Isuzu Gala SHD · 12 m largest-seater coach study',
    revision: 'gala-shd-study-v1', stage: 'bus-study',
    oemVerified: false, visualOnly: true,
    engine: 'Isuzu 8TD1 15.68 L V8 diesel',
    power: '480 PS (353 kW)', torque: '1,863 Nm @ 1,200 rpm',
    transmission: '6-speed manual', drive: '4×2 rear drive',
    seats: '60 (49 + 11 retractable) · SHD layout', capacity: '55–60 passengers (sheets)',
    lengthMm: 12000, widthMm: 2490, heightMm: 3740, luggageM3: 10.2,
    tyres: '315/80R22.5 (6+1) · 295/80R22.5 market option',
    wheelbaseM: '6.0', body: 'Super High Decker · step entrance · front door only',
    service: 'heavy intercity/charter duty · African export service · robust SHD construction',
    overallM: '12.00 × 2.49 × 3.74'
  });

  function build(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'Isuzu Gala SHD bus development';
    group.userData = { ...specification, partId: 'isuzu_bus' };
    const mats = P.makeMaterials(T, options);
    const paint = mats.paint, dark = mats.dark, chrome = mats.chrome, rubber = mats.rubber, metal = mats.metal || mats.chrome;
    const yellow = new T.MeshStandardMaterial({ color: 0xd9a12b, roughness: .5, metalness: .12 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x0b1c2b, metalness: .25, roughness: .12, clearcoat: .6, side: T.DoubleSide });
    const headlampMat = new T.MeshStandardMaterial({ color: 0xecf8ff, emissive: 0xb7e9ff, emissiveIntensity: .35 });

    function box(parent, name, size, pos, mat, r = .03) {
      const [w, h, d] = size;
      const rr = Math.min(r, w * .45, h * .45);
      let geo;
      if (rr > .004) {
        const bevel = Math.min(.012, d * .3, rr * .4);
        const shape = new T.Shape();
        shape.moveTo(-w / 2 + rr, -h / 2); shape.lineTo(w / 2 - rr, -h / 2);
        shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + rr); shape.lineTo(w / 2, h / 2 - rr);
        shape.quadraticCurveTo(w / 2, h / 2, w / 2 - rr, h / 2); shape.lineTo(-w / 2 + rr, h / 2);
        shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - rr); shape.lineTo(-w / 2, -h / 2 + rr);
        shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + rr, -h / 2);
        geo = new T.ExtrudeGeometry(shape, { depth: Math.max(.002, d - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
        geo.translate(0, 0, -d / 2);
      } else geo = new T.BoxGeometry(w, h, d);
      const mesh = new T.Mesh(geo, mat); mesh.name = name; mesh.position.set(...pos); parent.add(mesh); return mesh;
    }
    function cyl(parent, name, radius, len, pos, mat, axis = 'x') {
      const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, len, 18), mat);
      mesh.name = name; mesh.position.set(...pos);
      if (axis === 'x') mesh.rotation.z = Math.PI / 2;
      if (axis === 'z') mesh.rotation.x = Math.PI / 2;
      parent.add(mesh); return mesh;
    }
    function tube(parent, name, points, r, mat) {
      const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
      const mesh = new T.Mesh(new T.TubeGeometry(curve, Math.max(16, points.length * 6), r, 8, false), mat);
      mesh.name = name; parent.add(mesh); return mesh;
    }

    // ---- high-decker body: strong shoulder, deep solid flank (tough look) ----
    box(group, 'Gala SHD body shell', [11.20, 2.30, 2.44], [-0.35, 2.05, 0], paint, .16);
    box(group, 'Gala rear cap', [.55, 2.28, 2.42], [-6.22, 2.06, 0], paint, .14);
    box(group, 'Gala lower skirt', [11.60, .42, 2.50], [-0.30, 1.02, 0], paint, .10);
    box(group, 'roof edge band', [11.40, .12, 2.50], [-0.35, 3.24, 0], paint, .06);
    for (const side of [-1, 1]) {
      box(group, 'roof gutter rail', [11.40, .07, .07], [-0.35, 3.22, side * 1.27], metal, .02);
      box(group, 'bus window band', [9.60, .80, .05], [-0.45, 2.52, side * 1.235], glass, .02);
      for (const x of [3.85, 2.15, .45, -1.25, -2.95, -4.65])
        box(group, 'window pillar', [.10, .86, .07], [x, 2.52, side * 1.25], paint, .02);
      box(group, 'rub rail', [11.30, .10, .07], [-0.35, 1.62, side * 1.27], metal, .025);
      box(group, 'rub rail lower', [11.30, .08, .06], [-0.35, 1.36, side * 1.27], metal, .02);
      box(group, 'side skirt', [10.80, .30, .06], [-0.55, 1.02, side * 1.28], dark, .02);
      for (const x of [1.05, -1.35, -3.75]) {
        box(group, 'luggage bay door', [1.75, .62, .05], [x, 1.42, side * 1.285], paint, .02);
        box(group, 'luggage bay latch bar', [.06, .50, .04], [x + .78, 1.42, side * 1.315], chrome, .012);
      }
      for (const x of [3.0, -3.0]) box(group, 'wheel arch flare', [1.55, .34, .10], [x, 1.02, side * 1.28], dark, .12);
      box(group, 'Gala SHD badge', [.035, .14, .52], [-0.20, 1.86, side * 1.30], chrome, .01);
    }

    // ---- heavy face: deep windscreen, thick pillars, steel bumper ----
    const screen = box(group, 'bus windscreen', [.07, 1.06, 2.28], [5.335, 2.42, 0], glass, .04); screen.rotation.z = -.05;
    box(group, 'destination display', [.06, .36, 1.85], [5.30, 3.04, 0], dark, .02);
    for (const side of [-1, 1]) box(group, 'windscreen pillar', [.14, 1.35, .13], [5.22, 2.42, side * 1.19], paint, .05);
    box(group, 'Isuzu bus wordmark', [.04, .18, .95], [5.32, 1.88, 0], chrome, .012);
    box(group, 'front bumper', [.34, .46, 2.54], [5.30, .72, 0], paint, .10);
    box(group, 'stone guard valance', [.24, .22, 2.36], [5.34, .44, 0], dark, .04);
    for (const side of [-1, 1]) {
      box(group, 'headlamp cluster', [.12, .22, .55], [5.32, 1.32, side * .82], dark, .03);
      cyl(group, 'headlamp projector', .075, .05, [5.39, 1.32, side * .82], headlampMat, 'x');
      box(group, 'front fog lamp', [.08, .12, .18], [5.32, .92, side * 1.02], dark, .02);
      box(group, 'cab marker lamp', [.07, .06, .10], [5.16, 3.30, side * 1.02], yellow, .015);
      tube(group, 'mirror arm', [[5.10, 3.05, side * 1.22], [5.22, 3.18, side * 1.52], [5.24, 3.02, side * 1.70]], .026, dark);
      box(group, 'mirror housing', [.14, .52, .18], [5.24, 2.78, side * 1.72], dark, .05);
      box(group, 'mirror glass', [.03, .42, .13], [5.16, 2.78, side * 1.72], chrome, .012);
    }

    // ---- rear: engine cover louvres + heavy bumper ----
    box(group, 'engine cover grille', [.08, 1.15, 1.95], [-6.52, 2.10, 0], dark, .02);
    for (let i = 0; i < 6; i++) box(group, 'engine cover slat', [.05, .09, 1.80], [-6.57, 1.70 + i * .18, 0], metal, .012);
    box(group, 'rear window', [.06, .62, 1.55], [-6.52, 2.92, 0], glass, .03);
    box(group, 'rear bumper', [.28, .42, 2.50], [-6.42, .72, 0], paint, .09);
    for (const side of [-1, 1]) {
      box(group, 'rear light cluster', [.10, .44, .30], [-6.56, 1.14, side * .92], dark, .025);
      cyl(group, 'rear lamp', .075, .05, [-6.62, 1.14, side * .92], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');
    }
    cyl(group, 'exhaust tip', .06, .18, [-6.55, .55, -.85], metal, 'x');

    // ---- roof AC + wheels (6: steer single, drive duals) ----
    box(group, 'roof air-conditioner pod', [2.30, .36, 1.90], [.45, 3.54, 0], paint, .14);
    const wheels = [];
    const wheelPos = [[3.0, .5375, 1.02], [3.0, .5375, -1.02]];
    for (const side of [-1, 1]) for (const z of [.70, 1.06]) wheelPos.push([-3.0, .5375, side * z]);
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); group.add(w.group);
    }

    // ---- RHD: driver right (z-), entrance plug door on the curb side (z+) ----
    const doorGroup = new T.Group(); doorGroup.name = 'entrance door group';
    doorGroup.userData = { partId: 'entrance_door' };
    doorGroup.position.set(5.16, 0, 1.245); group.add(doorGroup);
    for (const [i, lx] of [-0.26, -0.62].entries()) {
      box(doorGroup, 'entrance door leaf', [.06, 1.85, .34], [lx, 1.88, .02], paint, .02);
      box(doorGroup, 'door window', [.03, .72, .28], [lx + .025, 2.28, .02], glass, .015);
    }
    box(group, 'door step well', [.55, .10, .60], [4.85, .86, 1.10], dark, .015);

    // ---- interactions (door clamp 0..1, headlight toggle) ----
    const state = { door: 0, headlights: false };
    function setDoor(amount) {
      const v = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
      state.door = v; doorGroup.rotation.y = -v * 70 * Math.PI / 180; return v;
    }
    function setHeadlights(on) {
      state.headlights = !!on;
      headlampMat.emissiveIntensity = state.headlights ? 1.0 : .35;
      return state.headlights;
    }

    return {
      specification, group, wheels, doorGroup,
      get door() { return state.door; }, setDoor,
      get headlights() { return state.headlights; }, setHeadlights,
      dispose() { }
    };
  }

  const api = { specification, build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraIsuzuBus = api;
})(typeof self !== 'undefined' ? self : globalThis);
