/* Isuzu Giga 6x4 site tipper — construction study. Visual-only honest study
 * built from published Giga tipper specs (6WG1 420 hp class, 25 t GVW,
 * 5,600 x 2,300 x 1,500 mm ribbed dump body, mid T-style hydraulic lift,
 * 315/80R22.5 on 3985+1370 wheelbase). Not an OEM model; oemVerified:false. */
(function (root) {
  'use strict';
  const specification = Object.freeze({
    id: 'isuzu_giga_tipper', label: 'Isuzu Giga 6×4 site tipper · construction study',
    revision: 'giga-tipper-study-v1', stage: 'construction-study',
    oemVerified: false, visualOnly: true,
    engine: 'Isuzu 6WG1-TCG 15.7 L inline-six diesel',
    power: '420 hp class · 309 kW', torque: '2,256 Nm @ 1,800 rpm',
    transmission: 'Fast MLD 12-speed manual', drive: '6×4 tandem drive',
    gvwKg: 25000, payloadKg: 16750, curbKg: 8250,
    wheelbaseM: '3.985 + 1.370', tyres: '315/80R22.5 (10+1)',
    dumpBody: '5,600 × 2,300 × 1,500 mm ribbed steel · 19.3 cbm · side 6 mm / bottom 8 mm',
    lift: 'mid T-style Φ220 mm hydraulic ram', overallM: '≈9.00 × 2.50 × 2.95 (Giga tipper band 8.7–9.9 m)'
  });

  function build(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'Isuzu Giga site tipper development';
    group.userData = { ...specification, partId: 'isuzu_construction' };
    const mats = P.makeMaterials(T, options);
    const paint = mats.paint, dark = mats.dark, chrome = mats.chrome, rubber = mats.rubber, metal = mats.metal || mats.chrome;
    const yellow = new T.MeshStandardMaterial({ color: 0xd9a12b, roughness: .5, metalness: .12 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x0b1c2b, metalness: .25, roughness: .12, clearcoat: .6, side: T.DoubleSide });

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

    // ---- ladder chassis (3985 + 1370 tandem) ----
    const chassis = new T.Group(); chassis.name = 'Giga site chassis'; chassis.userData = { partId: 'chassis' }; group.add(chassis);
    for (const side of [-1, 1]) {
      box(chassis, 'chassis main rail', [8.10, .18, .14], [0, .72, side * .46], dark, .02);
      box(chassis, 'chassis outer flange', [8.10, .075, .045], [0, .845, side * .46], metal, .012);
    }
    for (let i = 0; i < 7; i++) box(chassis, 'chassis crossmember', [.09, .11, 1.04], [-3.6 + i * 1.2, .72, 0], dark, .018);
    cyl(chassis, 'front steer axle beam', .085, 2.06, [2.30, .54, 0], dark, 'z');
    for (const x of [-1.685, -3.055]) cyl(chassis, 'rear tandem axle', .105, 2.24, [x, .54, 0], dark, 'z');
    for (const side of [-1, 1]) {
      for (const x of [-1.685, -3.055]) for (const s2 of [-1, 1]) for (let leaf = 0; leaf < 3; leaf++)
        box(chassis, 'rear leaf spring', [.92, .022, .075], [x, .70 + leaf * .035, side * (.52 + s2 * .36)], metal, .008);
      box(chassis, 'fuel tank', [1.30, .52, .42], [1.15, .86, side * .93], metal, .10);
      box(chassis, 'air reservoir', [.72, .30, .28], [-.55, .80, side * .92], dark, .07);
    }
    // subframe + mid T-style hydraulic lift (fixed to chassis)
    for (const side of [-1, 1]) box(chassis, 'tipper subframe rail', [5.30, .16, .12], [-1.55, 1.12, side * .62], dark, .02);
    cyl(chassis, 'hydraulic ram barrel', .115, .55, [.72, 1.00, 0], dark, 'y');
    cyl(chassis, 'hydraulic ram rod', .072, .52, [.72, 1.48, 0], chrome, 'y');
    box(chassis, 'hydraulic ram cradle', [.46, .16, .60], [.72, .80, 0], dark, .03);

    // ---- wheels: 10 running (front steer singles, tandem duals) ----
    const wheels = [];
    const wheelPos = [];
    for (const side of [-1, 1]) {
      wheelPos.push([2.30, .5375, side * 1.05]);
      for (const x of [-1.685, -3.055]) for (const z of [.72, 1.08]) wheelPos.push([x, .5375, side * z]);
    }
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); chassis.add(w.group);
    }

    // ---- Giga cab (flat roof, sleeper) ----
    const cab = new T.Group(); cab.name = 'Giga construction cab'; cab.userData = { partId: 'cab' }; group.add(cab);
    box(cab, 'Giga cab shell', [2.10, 1.62, 2.42], [3.32, 1.92, 0], paint, .10);
    box(cab, 'Giga flat roof cap', [2.16, .16, 2.48], [3.30, 2.78, 0], paint, .07);
    box(cab, 'cab lower apron', [2.02, .42, 2.44], [3.30, 1.02, 0], paint, .06);
    const screen = box(cab, 'Giga cab windscreen', [.06, .96, 2.14], [4.33, 2.12, 0], glass, .04); screen.rotation.z = -.10;
    for (const side of [-1, 1]) {
      box(cab, 'cab side window', [.84, .62, .045], [3.30, 2.16, side * 1.225], glass, .03);
      box(cab, 'cab door skin', [1.02, 1.16, .05], [3.28, 1.52, side * 1.232], paint, .03);
      box(cab, 'cab door handle', [.16, .045, .035], [3.62, 1.62, side * 1.262], dark, .012);
      box(cab, 'cab step', [.62, .05, .30], [3.30, .82, side * 1.32], dark, .015);
      tube(cab, 'cab mirror upper arm', [[4.02, 2.62, side * 1.20], [4.12, 2.78, side * 1.62], [4.16, 2.72, side * 1.86]], .024, dark);
      tube(cab, 'cab mirror lower arm', [[4.02, 2.10, side * 1.20], [4.14, 2.16, side * 1.60], [4.16, 2.22, side * 1.84]], .020, dark);
      box(cab, 'cab mirror housing', [.16, .56, .20], [4.17, 2.48, side * 1.94], dark, .05);
      box(cab, 'cab mirror glass', [.025, .46, .15], [4.075, 2.48, side * 1.94], chrome, .012);
    }
    box(cab, 'cab sun visor', [.22, .075, 2.30], [4.36, 2.70, 0], paint, .03).rotation.z = -.22;
    box(cab, 'Giga grille block', [.09, .72, 1.62], [4.395, 1.66, 0], dark, .03);
    for (let i = 0; i < 4; i++) box(cab, 'grille slat', [.045, .055, 1.50], [4.45, 1.42 + i * .16, 0], metal, .012);
    box(cab, 'front bumper', [.30, .34, 2.46], [4.34, .82, 0], paint, .06);
    box(cab, 'bumper lower valance', [.22, .16, 2.30], [4.36, .60, 0], dark, .04);
    for (const side of [-1, 1]) {
      box(cab, 'headlamp cluster', [.10, .26, .52], [4.44, 1.10, side * .88], dark, .03);
      cyl(cab, 'headlamp projector', .075, .05, [4.50, 1.10, side * .88], new T.MeshStandardMaterial({ color: 0xecf8ff, emissive: 0xb7e9ff, emissiveIntensity: .9 }), 'x');
      box(cab, 'front fog lamp', [.08, .12, .18], [4.46, .74, side * 1.02], dark, .02);
      box(cab, 'cab marker lamp', [.07, .06, .10], [4.30, 2.86, side * .98], yellow, .015);
    }
    box(cab, 'Isuzu grille wordmark', [.035, .16, .84], [4.462, 2.02, 0], chrome, .012);
    box(cab, 'Isuzu cab side badge', [.03, .12, .40], [3.02, 1.92, 1.245], chrome, .01);

    // ---- ribbed tipper body (5,600 x 2,300 x 1,500) hinged at the rear floor ----
    const tipper = new T.Group(); tipper.name = 'ribbed steel tipper body';
    tipper.userData = { partId: 'tipper_body', volumeCbm: 19.3, plateMm: { side: 6, bottom: 8 } };
    tipper.position.set(-4.30, 1.28, 0); group.add(tipper);
    box(tipper, 'tipper floor', [5.60, .10, 2.30], [2.80, 0, 0], yellow, .02);
    box(tipper, 'dump body headboard', [.12, 1.52, 2.30], [5.56, .78, 0], yellow, .03);
    for (const side of [-1, 1]) {
      box(tipper, 'tipper ribbed side panel', [5.60, 1.42, .07], [2.80, .78, side * 1.145], yellow, .02);
      for (let i = 0; i < 9; i++) box(tipper, 'tipper side vertical rib', [.075, 1.34, .11], [.20 + i * .65, .78, side * 1.20], yellow, .012);
      box(tipper, 'tipper top rail', [5.66, .09, .13], [2.80, 1.52, side * 1.17], yellow, .018);
      box(tipper, 'tailgate chain link bar', [.045, .72, .045], [-.06, .58, side * .74], metal, .01);
    }
    const tailgate = box(tipper, 'tipper tailgate', [.10, 1.42, 2.28], [0, .78, 0], yellow, .02);
    tailgate.userData.hinged = true;

    // ---- site gear: mudguards, flaps, lights ----
    for (const side of [-1, 1]) {
      box(group, 'tandem mudguard', [3.10, .10, .34], [-2.37, 1.32, side * 1.16], dark, .05);
      box(group, 'rear mudflap', [.05, .52, .42], [-3.92, .62, side * 1.12], rubber, .01);
      box(group, 'front mudflap', [.05, .42, .34], [-.86, .68, side * 1.12], rubber, .01);
    }
    box(group, 'rear light bar', [.12, .22, 2.10], [-4.40, .92, 0], dark, .025);
    for (const side of [-1, 1]) cyl(group, 'rear lamp', .075, .05, [-4.47, .92, side * .78], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');
    box(group, 'rear underrun bar', [.12, .14, 2.16], [-4.36, .52, 0], metal, .025);
    box(group, 'exhaust silencer', [.62, .30, .28], [-.15, .92, -1.02], metal, .06);

    const tipperAngle = { value: 0 };
    function setTipper(degrees) {
      const deg = Number.isFinite(degrees) ? Math.max(0, Math.min(55, degrees)) : 0;
      tipperAngle.value = deg;
      tipper.rotation.z = deg * Math.PI / 180;
      return deg;
    }
    return { specification, group, chassis, cab, tipper, wheels, get tipperAngle() { return tipperAngle.value; }, setTipper, dispose() { } };
  }

  const api = { specification, build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraIsuzuConstruction = api;
})(typeof self !== 'undefined' ? self : globalThis);
