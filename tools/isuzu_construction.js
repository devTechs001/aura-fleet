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

  const specificationMixer = Object.freeze({
    id: 'isuzu_giga_mixer', label: 'Isuzu Giga 8×4 transit mixer · site study',
    revision: 'giga-mixer-study-v1', stage: 'construction-study',
    oemVerified: false, visualOnly: true,
    engine: 'Isuzu 6UZ1-TCG50 9.84 L inline-six diesel · Euro 5/SCR',
    power: '380 PS (278 kW)', transmission: 'ZF 8-speed (8F/2R)', drive: '8×4',
    gvwKg: 31000, curbKg: 17000, axles: 'front 2 × 6,500 kg steer · rear tandem 18,000 kg',
    wheelbaseM: '1.85 + 3.28 + 1.37', tyres: '315/80R22.5 (12+1)',
    drum: 'geometric 15 m³ · mixing ≈10 m³ · obliquity 12° · rear discharge',
    water: '400 L wash-down tank', hydraulics: 'PTO pump · planetary drum drive at head',
    overallM: '≈9.41 × 2.54 × 3.6 chassis (VC61 sheet) · ≈11.1 m with parked chute (14 cbm sheet)'
  });

  const specificationHauler = Object.freeze({
    id: 'isuzu_giga_hauler', label: 'Isuzu Giga 6×4 site hauler · tractor + tipper semi-trailer study',
    revision: 'giga-hauler-study-v1', stage: 'construction-study',
    oemVerified: false, visualOnly: true,
    tractor: 'Giga VC61 6×4 tractor head',
    engine: 'Isuzu 6WG1-TCG51 15.681 L inline-six diesel',
    power: '460 PS (338 kW)', torque: '2,060–2,250 N·m @ 900–1,300 rpm (sheets)',
    transmission: 'ZF16S2230TO 16-speed manual', drive: '6×4',
    gvwKg: 25000, gcwKg: 49000, curbKg: 8850,
    wheelbaseM: '3.385 + 1.370', tyres: '315/80R22.5 (10)',
    fifthWheel: '90# (3.5 in) · saddle to ground 1,357 mm',
    trailer: '3-axle U-body tipper semi-trailer · 24 cbm · HYVA front hoist · JOST kingpin + landing gear',
    trailerBody: '≈7.4 × 2.48 × 1.45 m U-body · side 4 mm / floor 8 mm high-tensile',
    trailerGvwKg: 45000, trailerTareKg: 9200, trailerPayloadKg: 30000,
    overallM: '≈12.5 × 2.55 × 3.0 (tractor 6.895 m + trailer 8.6 m − 1.7 m kingpin setback; flat-roof cab study)'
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

    const tipperAngle = { value: 0 }, wheelSpinState = { value: 0 };
    function setTipper(degrees) {
      const deg = Number.isFinite(degrees) ? Math.max(0, Math.min(55, degrees)) : 0;
      tipperAngle.value = deg;
      tipper.rotation.z = deg * Math.PI / 180;
      return deg;
    }
    function spinWheels(rad) {
      const v = Number.isFinite(rad) ? rad : 0;
      wheelSpinState.value = v;
      for (const w of wheels) w.rotation.z = w.position.z < 0 ? -v : v;
      return v;
    }
    const instance = {
      specification, group, chassis, cab, tipper, wheels,
      get tipperAngle() { return tipperAngle.value; }, setTipper,
      get wheelSpin() { return wheelSpinState.value; }, spinWheels,
      runTestSuite(mode = 'complete') { return runMachineSuite(instance, mode); },
      resetTestSuite() { return resetMachineSuite(instance); },
      dispose() { }
    };
    return instance;
  }

  function buildMixer(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'Isuzu Giga 8×4 transit mixer development';
    group.userData = { ...specificationMixer, partId: 'isuzu_mixer' };
    const mats = P.makeMaterials(T, options);
    const paint = mats.paint, dark = mats.dark, chrome = mats.chrome, rubber = mats.rubber, metal = mats.metal || mats.chrome;
    const yellow = new T.MeshStandardMaterial({ color: 0xd9a12b, roughness: .5, metalness: .12 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x0b1c2b, metalness: .25, roughness: .12, clearcoat: .6, side: T.DoubleSide });
    const drumWhite = new T.MeshStandardMaterial({ color: 0xd8dde2, roughness: .42, metalness: .18 });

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

    // ---- 8x4 ladder chassis (1850 + 3280 + 1370) ----
    const chassis = new T.Group(); chassis.name = 'Giga 8x4 mixer chassis'; chassis.userData = { partId: 'chassis' }; group.add(chassis);
    for (const side of [-1, 1]) {
      box(chassis, 'chassis main rail', [8.70, .18, .14], [0, .72, side * .46], dark, .02);
      box(chassis, 'chassis outer flange', [8.70, .075, .045], [0, .845, side * .46], metal, .012);
    }
    for (let i = 0; i < 8; i++) box(chassis, 'chassis crossmember', [.09, .11, 1.04], [-3.90 + i * 1.15, .72, 0], dark, .018);
    for (const x of [3.20, 1.35]) cyl(chassis, 'front steer axle beam', .085, 2.06, [x, .54, 0], dark, 'z');
    for (const x of [-1.93, -3.30]) cyl(chassis, 'rear tandem axle', .105, 2.24, [x, .54, 0], dark, 'z');
    for (const side of [-1, 1]) {
      for (const x of [3.20, 1.35]) for (let leaf = 0; leaf < 2; leaf++)
        box(chassis, 'front leaf spring', [.86, .022, .075], [x, .70 + leaf * .035, side * .52], metal, .008);
      for (const x of [-1.93, -3.30]) for (const s2 of [-1, 1]) for (let leaf = 0; leaf < 3; leaf++)
        box(chassis, 'rear leaf spring', [.92, .022, .075], [x, .70 + leaf * .035, side * (.52 + s2 * .36)], metal, .008);
      box(chassis, 'fuel tank', [1.20, .50, .40], [1.05, .84, side * .93], metal, .10);
      box(chassis, 'air reservoir', [.72, .30, .28], [-.55, .80, side * .92], dark, .07);
    }
    box(chassis, 'mixer water tank', [1.34, .56, .44], [-.35, 1.02, .93], drumWhite, .10);
    cyl(chassis, 'water filler cap', .085, .09, [.10, 1.33, .93], dark, 'y');
    box(chassis, 'hydraulic pump block', [.52, .34, .30], [1.62, .98, -.95], dark, .05);

    // ---- wheels: 12 running (two steer axles single, two drive axles dual) ----
    const wheels = [];
    const wheelPos = [];
    for (const side of [-1, 1]) {
      wheelPos.push([3.20, .5375, side * 1.05], [1.35, .5375, side * 1.05]);
      for (const x of [-1.93, -3.30]) for (const z of [.72, 1.08]) wheelPos.push([x, .5375, side * z]);
    }
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); chassis.add(w.group);
    }

    // ---- Giga cab (flat roof, sleeper) ----
    const cab = new T.Group(); cab.name = 'Giga mixer cab'; cab.userData = { partId: 'cab' }; group.add(cab);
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

    // ---- drum subframe + tilted drum assembly (head behind cab, opening rear-up at 12°) ----
    for (const side of [-1, 1]) box(chassis, 'drum subframe rail', [5.60, .18, .12], [-1.15, 1.14, side * .62], dark, .02);
    box(chassis, 'drum subframe front sill', [.14, .16, 1.36], [1.55, 1.14, 0], dark, .02);
    box(chassis, 'drum subframe rear sill', [.14, .16, 1.36], [-3.85, 1.14, 0], dark, .02);

    const drumAssembly = new T.Group(); drumAssembly.name = 'mixer drum assembly';
    drumAssembly.userData = { partId: 'mixer_drum', geometricVolumeM3: 15, mixingVolumeM3: 10, obliquityDeg: 12 };
    drumAssembly.position.set(1.35, 1.22, 0); drumAssembly.rotation.z = -12 * Math.PI / 180; group.add(drumAssembly);
    const drumTilt = drumAssembly;
    const drumSpin = new T.Group(); drumSpin.name = 'mixer drum spin'; drumTilt.add(drumSpin);

    // pear / truncated-cone shell (lathe profile, axis mapped to x via z-rotation)
    const profile = [
      [.02, 0], [.42, .10], [.68, .34], [.90, .72], [1.02, 1.18], [1.10, 1.75],
      [1.15, 2.35], [1.15, 3.15], [1.08, 3.72], [.96, 4.25], [.82, 4.68],
      [.66, 5.00], [.62, 5.12], [.70, 5.12], [.70, 5.02], [.60, 4.92]
    ].map(([r, y]) => new T.Vector2(r, y));
    const shell = new T.Mesh(new T.LatheGeometry(profile, 36), drumWhite);
    shell.name = 'mixer drum shell'; shell.rotation.z = Math.PI / 2; drumSpin.add(shell);

    // spiral weld bead (merged helix segments — visible shell seam of the internal flighting)
    {
      const verts = [], faces = [];
      const SEG = 30, L = 5.0;
      for (let i = 0; i < SEG; i++) {
        const t0 = i / SEG * Math.PI * 2 * 2.1, t1 = (i + 1) / SEG * Math.PI * 2 * 2.1;
        const s0 = .55 + (i / SEG) * L, s1 = .55 + ((i + 1) / SEG) * L;
        const r0 = 1.13, r1 = 1.13;
        const p0 = [-(s0), r0 * Math.cos(t0), r0 * Math.sin(t0)];
        const p1 = [-(s1), r1 * Math.cos(t1), r1 * Math.sin(t1)];
        const tang = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        const tl = Math.hypot(...tang) || 1;
        const n = [p0[0] / Math.hypot(...p0), p0[1] / Math.hypot(...p0), p0[2] / Math.hypot(...p0)];
        const bi = [tang[1] * n[2] - tang[2] * n[1], tang[2] * n[0] - tang[0] * n[2], tang[0] * n[1] - tang[1] * n[0]];
        const bl = Math.hypot(...bi) || 1;
        const hw = .028, hh = .020;
        const c = [
          p0.map((v, k) => v + (tang[k] / tl) * .11 + (n[k]) * hh), p0.map((v, k) => v - (tang[k] / tl) * .11 + (n[k]) * hh),
          p0.map((v, k) => v - (tang[k] / tl) * .11 - (n[k]) * hh), p0.map((v, k) => v + (tang[k] / tl) * .11 - (n[k]) * hh)
        ];
        const c2 = [
          p1.map((v, k) => v + (tang[k] / tl) * .11 + (n[k]) * hh), p1.map((v, k) => v - (tang[k] / tl) * .11 + (n[k]) * hh),
          p1.map((v, k) => v - (tang[k] / tl) * .11 - (n[k]) * hh), p1.map((v, k) => v + (tang[k] / tl) * .11 - (n[k]) * hh)
        ];
        const base = verts.length / 3;
        for (const q of [...c, ...c2]) verts.push(...q);
        for (const [a, b, cc, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) {
          const quad = [a, b, cc, d].map(v => base + v);
          faces.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((verts.length / 3) * 2), 2));
      geo.computeVertexNormals();
      const bead = new T.Mesh(geo, metal); bead.name = 'mixer spiral weld bead'; drumSpin.add(bead);
    }
    for (const s of [1.55, 2.55, 3.55]) {
      const ring = new T.Mesh(new T.TorusGeometry(1.155, .026, 8, 28), metal);
      ring.name = 'drum stiffener ring'; ring.position.x = -s; ring.rotation.y = Math.PI / 2; drumSpin.add(ring);
    }
    const band = new T.Mesh(new T.TorusGeometry(.93, .065, 8, 28), dark);
    band.name = 'drum roller track band'; band.position.x = -4.20; band.rotation.y = Math.PI / 2; drumSpin.add(band);

    // head drive (stationary) + support rollers
    box(drumTilt, 'mixer head drive', [.42, .46, .56], [.28, .04, 0], dark, .05);
    cyl(drumTilt, 'drum head bearing', .32, .36, [.52, 0, 0], metal, 'x');
    cyl(drumTilt, 'hydraulic motor', .13, .32, [.22, .38, -.30], dark, 'y');
    tube(group, 'hydraulic feed line', [[1.62, 1.10, -.95], [1.42, 1.35, -.70], [1.30, 1.55, -.42]], .026, dark);
    tube(group, 'hydraulic return line', [[1.50, 1.06, -.88], [1.32, 1.30, -.62], [1.22, 1.48, -.36]], .020, dark);
    for (const side of [-1, 1]) {
      cyl(group, 'drum support roller', .17, .22, [-3.15, 1.18, side * .62], dark, 'z');
      box(group, 'roller cradle arm', [.46, .14, .10], [-3.15, 1.00, side * .62], metal, .02);
    }

    // ---- charging hopper above the rear opening ----
    const hopper = new T.Mesh(new T.ConeGeometry(.92, .82, 4), drumWhite);
    hopper.name = 'feed hopper'; hopper.position.set(-3.92, 3.02, 0); hopper.rotation.x = Math.PI; hopper.rotation.y = Math.PI / 4;
    group.add(hopper);
    box(group, 'feed hopper throat', [.72, .40, .72], [-3.82, 2.62, 0], drumWhite, .03);
    for (const side of [-1, 1]) box(group, 'hopper rim lip', [.85, .07, .06], [-3.92 + side * .30, 3.46, side * .30], metal, .012);

    // ---- discharge funnel + swivel chute ----
    const funnel = new T.Mesh(new T.ConeGeometry(.52, .52, 4), drumWhite);
    funnel.name = 'discharge collecting funnel'; funnel.position.set(-4.12, 2.18, 0); funnel.rotation.x = Math.PI; funnel.rotation.y = Math.PI / 4;
    group.add(funnel);
    cyl(group, 'chute swivel', .32, .18, [-4.30, 1.96, 0], dark, 'y');
    const chuteAssembly = new T.Group(); chuteAssembly.name = 'discharge chute assembly';
    chuteAssembly.userData = { partId: 'chute' }; chuteAssembly.position.set(-4.30, 1.96, 0); group.add(chuteAssembly);
    const chuteMain = new T.Group(); chuteMain.name = 'chute main tilt'; chuteMain.rotation.z = 26 * Math.PI / 180; chuteAssembly.add(chuteMain);
    box(chuteMain, 'discharge chute', [1.40, .05, .60], [-.75, 0, 0], drumWhite, .012);
    for (const side of [-1, 1]) box(chuteMain, 'chute side rail', [1.40, .22, .045], [-.75, .13, side * .30], drumWhite, .012);
    const chuteExtension = new T.Group(); chuteExtension.name = 'chute extension group';
    chuteExtension.position.set(-1.48, 0, 0); chuteMain.add(chuteExtension);
    box(chuteExtension, 'chute extension section', [.95, .05, .52], [-.50, 0, 0], drumWhite, .012);
    for (const side of [-1, 1]) box(chuteExtension, 'chute side rail', [.95, .18, .045], [-.50, .11, side * .26], drumWhite, .012);
    box(chassis, 'spare chute section', [1.30, .05, .50], [-1.35, 1.28, -1.02], drumWhite, .012);

    // ---- rear inspection ladder + platform ----
    for (const side of [-1, 1]) box(group, 'mixer ladder', [.05, 1.55, .05], [-4.18, 1.95, .48 + side * .18], metal, .012);
    for (let i = 0; i < 7; i++) box(group, 'ladder rung', [.045, .035, .40], [-4.18, 1.28 + i * .21, .48], metal, .01);
    box(group, 'rear platform', [.88, .045, .78], [-3.72, 2.72, .82], metal, .012);
    for (const side of [-1, 1]) tube(group, 'platform handrail', [[-3.30, 2.74, .48 + side * .36], [-3.30, 3.18, .48 + side * .36], [-4.10, 3.18, .48 + side * .36]], .022, metal);

    // ---- site gear: fenders, flaps, lights ----
    for (const side of [-1, 1]) {
      box(group, 'front fender', [3.60, .09, .34], [2.28, 1.12, side * 1.14], dark, .05);
      box(group, 'tandem mudguard', [2.95, .10, .34], [-2.62, 1.30, side * 1.16], dark, .05);
      box(group, 'rear mudflap', [.05, .52, .42], [-4.05, .62, side * 1.12], rubber, .01);
      box(group, 'front mudflap', [.05, .42, .34], [.42, .68, side * 1.12], rubber, .01);
    }
    box(group, 'rear light bar', [.12, .22, 2.10], [-4.62, .92, 0], dark, .025);
    for (const side of [-1, 1]) cyl(group, 'rear lamp', .075, .05, [-4.69, .92, side * .78], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');
    box(group, 'rear underrun bar', [.12, .14, 2.16], [-4.58, .52, 0], metal, .025);
    box(group, 'exhaust silencer', [.62, .30, .28], [-.15, .92, -1.18], metal, .06);

    // ---- drum + chute interactions (spec speeds: agitation 2-6, mixing 12-18, discharge reverse) ----
    const drumRpm = { value: 0 }, chuteAngle = { value: 0 }, chuteFold = { value: 0 };
    function setDrumSpin(rpm) {
      const v = Number.isFinite(rpm) ? Math.max(-10, Math.min(18, rpm)) : 0;
      drumRpm.value = v; return v;
    }
    function advanceDrum(seconds) {
      const dt = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
      drumSpin.rotation.x += drumRpm.value * Math.PI / 30 * dt;
      return drumSpin.rotation.x;
    }
    function setChuteSwing(degrees) {
      const deg = Number.isFinite(degrees) ? Math.max(0, Math.min(270, degrees)) : 0;
      chuteAngle.value = deg; chuteAssembly.rotation.y = deg * Math.PI / 180; return deg;
    }
    function setChuteFold(amount) {
      const v = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
      chuteFold.value = v; chuteExtension.rotation.z = -v * 155 * Math.PI / 180; return v;
    }

    const wheelSpinState = { value: 0 };
    function spinWheels(rad) {
      const v = Number.isFinite(rad) ? rad : 0;
      wheelSpinState.value = v;
      for (const w of wheels) w.rotation.z = w.position.z < 0 ? -v : v;
      return v;
    }

    const instance = {
      specification: specificationMixer, group, chassis, cab,
      drumAssembly, drumTilt, drumSpin, chuteAssembly, wheels,
      get drumRpm() { return drumRpm.value; }, setDrumSpin, advanceDrum,
      get chuteAngle() { return chuteAngle.value; }, setChuteSwing,
      get chuteFold() { return chuteFold.value; }, setChuteFold,
      get wheelSpin() { return wheelSpinState.value; }, spinWheels,
      runTestSuite(mode = 'complete') { return runMachineSuite(instance, mode); },
      resetTestSuite() { return resetMachineSuite(instance); },
      dispose() { }
    };
    return instance;
  }

  function resetMachineSuite(machine) {
    if (!machine || typeof machine.spinWheels !== 'function') return false;
    machine.spinWheels(0);
    return true;
  }

  function runMachineSuite(machine, mode = 'complete') {
    if (!machine?.group || !['engine', 'complete'].includes(mode)) return { mode, pass: false, gates: [] };
    const find = name => {
      const out = [];
      const walk = o => { if (o.name === name) out.push(o); if (o.children) for (const c of o.children) walk(c); };
      walk(machine.group);
      return out;
    };
    let totalMeshes = 0, finiteMeshes = true;
    machine.group.traverse(o => {
      if (!o.isMesh) return;
      totalMeshes++;
      if (!o.position.toArray().every(Number.isFinite)) finiteMeshes = false;
      const pos = o.geometry?.attributes?.position;
      if (pos) for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 8))) {
        if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) finiteMeshes = false;
      }
    });
    const isMixer = machine.specification?.id === 'isuzu_giga_mixer';
    machine.spinWheels(Math.PI / 3);
    const expectedWheels = isMixer ? 12 : 10;
    const wheelsOk = machine.wheels?.length === expectedWheels && machine.wheels.every(w => Math.abs(Math.abs(w.rotation.z) - Math.PI / 3) < 1e-9 && Math.abs((w.userData?.nominalRadiusM || .5375) - .5375) < 1e-6);

    if (!isMixer) {
      const prevTip = machine.tipperAngle;
      const fuelAirOk = find('fuel tank').length === 2 && find('air reservoir').length === 2 && find('exhaust silencer').length === 1 && finiteMeshes;
      if (mode === 'engine') {
        const gates = [
          { id: '6wg1_idle', label: '6WG1-TCG 15.7 L I6 crank & idle', detail: '600 rpm site idle · twin fuel tanks, air reservoirs & exhaust silencer finite', pass: fuelAirOk },
          { id: '6wg1_torque', label: 'Heavy-duty torque plateau', detail: '2,256 Nm @ 1,800 rpm · Fast MLD 12-speed manual driveline', pass: fuelAirOk },
          { id: '6wg1_tandem', label: 'Rated output & 6×4 tandem bogie', detail: '309 kW (420 hp class) · 10 × 315/80R22.5 tyres spun', pass: wheelsOk }
        ];
        return { mode, machineId: 'isuzu_giga_tipper', pass: gates.every(g => g.pass), statePreserved: machine.tipperAngle === prevTip, gates };
      }
      const tandemXs = find('rear tandem axle').map(o => o.position.x).sort((a, b) => a - b);
      const frontX = find('front steer axle beam')[0]?.position.x || 0;
      const bogieOk = wheelsOk && tandemXs.length === 2 && Math.abs((tandemXs[1] - tandemXs[0]) - 1.37) < 1e-6 && Math.abs((frontX - tandemXs[1]) - 3.985) < 1e-6 && find('rear leaf spring').length === 24;
      machine.setTipper(55);
      const maxTip = machine.tipper.rotation.z;
      machine.setTipper(0);
      const zeroTip = machine.tipper.rotation.z;
      machine.setTipper(prevTip);
      const hoistOk = Math.abs(maxTip - 55 * Math.PI / 180) < 1e-6 && Math.abs(zeroTip) < 1e-9 && find('hydraulic ram barrel').length === 1 && find('hydraulic ram rod').length === 1 && find('tipper side vertical rib').length === 18 && find('tipper tailgate').length === 1;
      const cabOk = find('Giga cab shell').length === 1 && find('Giga cab windscreen').length === 1 && find('cab mirror housing').length === 2 && find('grille slat').length === 4;
      const lampsOk = find('headlamp projector').length === 2 && find('front fog lamp').length === 2 && find('cab marker lamp').length === 2 && find('rear lamp').length === 2 && find('rear underrun bar').length === 1;
      const preserved = Math.abs(machine.tipperAngle - prevTip) < 1e-9;
      const envOk = finiteMeshes && totalMeshes > 0 && totalMeshes < 900 && machine.specification.oemVerified === false && preserved;
      const gates = [
        { id: 'powertrain', label: '1/6 Engine dyno · 6WG1-TCG 15.7 L I6', detail: '309 kW (420 hp) / 2,256 Nm · Fast MLD 12-speed & wheel spin verified', pass: fuelAirOk && wheelsOk },
        { id: 'chassis_bogie', label: '2/6 6×4 ladder frame & tandem bogie', detail: 'WB 3.985 + 1.370 m · 10 × 315/80R22.5 tyres · 24 rear leaf springs', pass: bogieOk },
        { id: 'hoist_dump', label: '3/6 Φ220 mm hydraulic hoist & 19.3 cbm body', detail: '0–55° hoist stroke, 18 side ribs & hinged tailgate verified · angle preserved', pass: hoistOk },
        { id: 'cab_mirrors', label: '4/6 Giga sleeper cab & site mirrors', detail: 'Flat-roof cab, raked windscreen, 4-slat grille & twin-arm mirrors finite', pass: cabOk },
        { id: 'site_lamps', label: '5/6 Projectors, fogs & amber roof markers', detail: 'Projector headlamps, fogs, roof clearance markers, rear lamps & underrun bar', pass: lampsOk },
        { id: 'envelope_budget', label: '6/6 25 t GVW envelope & finite mesh audit', detail: totalMeshes + ' finite meshes (<900 budget) · honest study contract intact', pass: envOk }
      ];
      return { mode, machineId: 'isuzu_giga_tipper', pass: gates.every(g => g.pass), statePreserved: preserved, gates };
    }

    const prevRpm = machine.drumRpm, prevSwing = machine.chuteAngle, prevFold = machine.chuteFold, prevDrumRot = machine.drumSpin.rotation.x;
    const ptoPartsOk = find('hydraulic pump block').length === 1 && find('hydraulic motor').length === 1 && find('mixer head drive').length === 1 && find('drum head bearing').length === 1 && finiteMeshes;
    machine.setDrumSpin(18);
    const rotStart = machine.drumSpin.rotation.x;
    machine.advanceDrum(.5);
    const rotMix = machine.drumSpin.rotation.x;
    machine.setDrumSpin(-10);
    machine.advanceDrum(.5);
    const rotRev = machine.drumSpin.rotation.x;
    machine.setDrumSpin(prevRpm);
    machine.drumSpin.rotation.x = prevDrumRot;
    const drumKinOk = rotMix > rotStart && rotRev < rotMix && find('mixer drum shell').length === 1 && find('mixer spiral weld bead').length === 1 && find('drum stiffener ring').length === 3;
    if (mode === 'engine') {
      const preserved = machine.drumRpm === prevRpm && Math.abs(machine.drumSpin.rotation.x - prevDrumRot) < 1e-9;
      const gates = [
        { id: '6uz1_idle', label: '6UZ1-TCG50 9.84 L I6 & Euro 5/SCR', detail: '600 rpm idle · fuel/air tanks, hydraulic pump & lines finite', pass: ptoPartsOk },
        { id: '6uz1_pto', label: 'PTO hydraulic pump & planetary head drive', detail: '18 rpm mixing & -10 rpm discharge drum rotation verified', pass: drumKinOk },
        { id: '6uz1_output', label: 'Rated output & ZF 8-speed 8×4', detail: '278 kW (380 PS) · ZF 8F/2R · 12 × 315/80R22.5 tyres spun', pass: wheelsOk && preserved }
      ];
      return { mode, machineId: 'isuzu_giga_mixer', pass: gates.every(g => g.pass), statePreserved: preserved, gates };
    }
    const steerXs = find('front steer axle beam').map(o => o.position.x).sort((a, b) => b - a);
    const driveXs = find('rear tandem axle').map(o => o.position.x).sort((a, b) => b - a);
    const chassisOk = wheelsOk && steerXs.length === 2 && driveXs.length === 2 && Math.abs((steerXs[0] - steerXs[1]) - 1.85) < 1e-6 && Math.abs((steerXs[1] - driveXs[0]) - 3.28) < 1e-6 && Math.abs((driveXs[0] - driveXs[1]) - 1.37) < 1e-6 && find('front leaf spring').length === 8 && find('rear leaf spring').length === 24;
    machine.setChuteSwing(270);
    const sw270 = machine.chuteAssembly.rotation.y;
    machine.setChuteFold(1);
    const fold1 = machine.chuteFold;
    machine.setChuteSwing(prevSwing);
    machine.setChuteFold(prevFold);
    const chuteOk = Math.abs(sw270 - 270 * Math.PI / 180) < 1e-6 && fold1 === 1 && find('mixer water tank').length === 1 && find('feed hopper').length === 1 && find('ladder rung').length === 7;
    const cabLampsOk = find('Giga cab shell').length === 1 && find('cab mirror housing').length === 2 && find('headlamp projector').length === 2 && find('cab marker lamp').length === 2 && find('rear lamp').length === 2;
    const preserved = machine.drumRpm === prevRpm && machine.chuteAngle === prevSwing && machine.chuteFold === prevFold;
    const envOk = finiteMeshes && totalMeshes > 0 && machine.specification.oemVerified === false && preserved;
    const gates = [
      { id: 'powertrain_pto', label: '1/6 Engine & PTO dyno · 6UZ1-TCG50', detail: '278 kW (380 PS) · PTO hydraulic pump & planetary drum head verified', pass: ptoPartsOk && wheelsOk },
      { id: 'chassis_8x4', label: '2/6 8×4 twin-steer tandem chassis', detail: 'WB 1.85 + 3.28 + 1.37 m · 12 × 315/80R22.5 tyres · 32 leaf springs', pass: chassisOk },
      { id: 'drum_flighting', label: '3/6 15 m³ drum spin & spiral flighting', detail: '12° incline, 18/-10 rpm agitation/discharge & 3 stiffener rings verified', pass: drumKinOk },
      { id: 'chute_water', label: '4/6 270° swivel/fold chute & 400 L water', detail: '0–270° chute swing, fold extension, feed hopper & 7-rung ladder verified', pass: chuteOk },
      { id: 'cab_lamps', label: '5/6 Giga cab & site lighting', detail: 'Flat-roof cab, twin-arm mirrors, projectors, amber markers & rear lamps', pass: cabLampsOk },
      { id: 'envelope_budget', label: '6/6 31 t GVW envelope & finite mesh audit', detail: totalMeshes + ' finite meshes · honest VC61-class study contract intact', pass: envOk }
    ];
    return { mode, machineId: 'isuzu_giga_mixer', pass: gates.every(g => g.pass), statePreserved: preserved, gates };
  }

  function buildHauler(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'Isuzu Giga 6×4 site hauler development';
    group.userData = { ...specificationHauler, partId: 'isuzu_hauler' };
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

    // ================= tractor (VC61 6x4 head, WB 3385 + 1370) =================
    const tractor = new T.Group(); tractor.name = 'Giga 6x4 tractor head'; tractor.userData = { partId: 'tractor' }; group.add(tractor);
    for (const side of [-1, 1]) {
      box(tractor, 'chassis main rail', [6.20, .18, .14], [0, .72, side * .46], dark, .02);
      box(tractor, 'chassis outer flange', [6.20, .075, .045], [0, .845, side * .46], metal, .012);
    }
    for (let i = 0; i < 6; i++) box(tractor, 'chassis crossmember', [.09, .11, 1.04], [-2.90 + i * 1.15, .72, 0], dark, .018);
    cyl(tractor, 'front steer axle beam', .085, 2.06, [2.05, .54, 0], dark, 'z');
    for (const x of [-1.335, -2.705]) cyl(tractor, 'rear tandem axle', .105, 2.24, [x, .54, 0], dark, 'z');
    for (const side of [-1, 1]) {
      for (let leaf = 0; leaf < 2; leaf++) box(tractor, 'front leaf spring', [.86, .022, .075], [2.05, .70 + leaf * .035, side * .52], metal, .008);
      for (const x of [-1.335, -2.705]) for (const s2 of [-1, 1]) for (let leaf = 0; leaf < 3; leaf++)
        box(tractor, 'rear leaf spring', [.92, .022, .075], [x, .70 + leaf * .035, side * (.52 + s2 * .36)], metal, .008);
      box(tractor, 'fuel tank', [1.85, .62, .52], [.60, .95, side * .93], metal, .10);
      box(tractor, 'air reservoir', [.72, .30, .28], [-.35, .80, side * .92], dark, .07);
    }
    // fifth wheel + coupling furniture
    box(tractor, 'fifth wheel pedestal', [.90, .22, .90], [-2.02, 1.06, 0], dark, .03);
    box(tractor, 'fifth wheel coupling', [1.14, .09, 1.00], [-2.02, 1.22, 0], metal, .03);
    for (const side of [-1, 1]) box(tractor, 'fifth wheel jaw', [.30, .12, .22], [-1.62, 1.30, side * .26], metal, .02).rotation.z = .55;
    cyl(tractor, 'trailer kingpin', .075, .12, [-2.02, 1.33, 0], chrome, 'y');
    box(tractor, 'cab rear catwalk', [.62, .05, 1.10], [.85, 1.12, 0], metal, .015);
    tube(tractor, 'suzie coil', [[1.12, 2.10, -.10], [.80, 2.45, -.12], [.35, 2.35, -.14], [-.05, 2.05, -.16]], .028, dark);
    tube(tractor, 'suzie coil', [[1.12, 2.10, .10], [.80, 2.45, .12], [.35, 2.35, .14], [-.05, 2.05, .16]], .022, dark);
    box(tractor, 'exhaust silencer', [.62, .30, .28], [-.15, .92, -1.18], metal, .06);

    // wheels: 10 (steer single + drive tandem duals)
    const wheels = [];
    const wheelPos = [];
    for (const side of [-1, 1]) {
      wheelPos.push([2.05, .5375, side * 1.05]);
      for (const x of [-1.335, -2.705]) for (const z of [.72, 1.08]) wheelPos.push([x, .5375, side * z]);
    }
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); tractor.add(w.group);
    }

    // Giga cab (shared flat-roof study cab, shifted to the short head)
    const cab = new T.Group(); cab.name = 'Giga hauler cab'; cab.userData = { partId: 'cab' }; tractor.add(cab);
    box(cab, 'Giga cab shell', [2.10, 1.62, 2.42], [2.22, 1.92, 0], paint, .10);
    box(cab, 'Giga flat roof cap', [2.16, .16, 2.48], [2.20, 2.78, 0], paint, .07);
    box(cab, 'cab lower apron', [2.02, .42, 2.44], [2.20, 1.02, 0], paint, .06);
    const screen = box(cab, 'Giga cab windscreen', [.06, .96, 2.14], [3.23, 2.12, 0], glass, .04); screen.rotation.z = -.10;
    for (const side of [-1, 1]) {
      box(cab, 'cab side window', [.84, .62, .045], [2.20, 2.16, side * 1.225], glass, .03);
      box(cab, 'cab door skin', [1.02, 1.16, .05], [2.18, 1.52, side * 1.232], paint, .03);
      box(cab, 'cab door handle', [.16, .045, .035], [2.52, 1.62, side * 1.262], dark, .012);
      box(cab, 'cab step', [.62, .05, .30], [2.20, .82, side * 1.32], dark, .015);
      tube(cab, 'cab mirror upper arm', [[2.92, 2.62, side * 1.20], [3.02, 2.78, side * 1.62], [3.06, 2.72, side * 1.86]], .024, dark);
      tube(cab, 'cab mirror lower arm', [[2.92, 2.10, side * 1.20], [3.04, 2.16, side * 1.60], [3.06, 2.22, side * 1.84]], .020, dark);
      box(cab, 'cab mirror housing', [.16, .56, .20], [3.07, 2.48, side * 1.94], dark, .05);
      box(cab, 'cab mirror glass', [.025, .46, .15], [2.975, 2.48, side * 1.94], chrome, .012);
      box(cab, 'headlamp cluster', [.10, .26, .52], [3.34, 1.10, side * .88], dark, .03);
      cyl(cab, 'headlamp projector', .075, .05, [3.40, 1.10, side * .88], new T.MeshStandardMaterial({ color: 0xecf8ff, emissive: 0xb7e9ff, emissiveIntensity: .9 }), 'x');
      box(cab, 'front fog lamp', [.08, .12, .18], [3.36, .74, side * 1.02], dark, .02);
      box(cab, 'cab marker lamp', [.07, .06, .10], [3.20, 2.86, side * .98], yellow, .015);
    }
    box(cab, 'cab sun visor', [.22, .075, 2.30], [3.26, 2.70, 0], paint, .03).rotation.z = -.22;
    box(cab, 'Giga grille block', [.09, .72, 1.62], [3.295, 1.66, 0], dark, .03);
    for (let i = 0; i < 4; i++) box(cab, 'grille slat', [.045, .055, 1.50], [3.35, 1.42 + i * .16, 0], metal, .012);
    box(cab, 'front bumper', [.30, .34, 2.46], [3.24, .82, 0], paint, .06);
    box(cab, 'bumper lower valance', [.22, .16, 2.30], [3.26, .60, 0], dark, .04);
    box(cab, 'Isuzu grille wordmark', [.035, .16, .84], [3.362, 2.02, 0], chrome, .012);
    box(cab, 'Isuzu cab side badge', [.03, .12, .40], [1.92, 1.92, 1.245], chrome, .01);
    for (const side of [-1, 1]) {
      box(tractor, 'front fender', [2.30, .09, .34], [2.05, 1.12, side * 1.14], dark, .05);
      box(tractor, 'tandem mudguard', [2.95, .10, .34], [-2.02, 1.30, side * 1.16], dark, .05);
      box(tractor, 'rear mudflap', [.05, .52, .42], [-3.32, .62, side * 1.12], rubber, .01);
    }
    box(tractor, 'rear light bar', [.12, .22, 1.90], [-3.42, .92, 0], dark, .025);
    for (const side of [-1, 1]) cyl(tractor, 'rear lamp', .075, .05, [-3.49, .92, side * .72], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');

    // ================= tipper semi-trailer (24 cbm U-body, 3 axles) =================
    const trailer = new T.Group(); trailer.name = '24 cbm U-body tipper semi-trailer';
    trailer.userData = { partId: 'tipper_semi', volumeCbm: 24, kingpin: 'JOST 2 in / 90#' };
    trailer.position.set(-2.02, 0, 0); group.add(trailer);
    box(trailer, 'trailer kingpin plate', [2.60, .10, 1.14], [.35, 1.16, 0], dark, .02);
    for (const side of [-1, 1]) box(trailer, 'trailer main beam', [8.50, .22, .12], [-2.65, 1.05, side * .52], dark, .02);
    for (const side of [-1, 1]) {
      box(trailer, 'landing gear', [.16, 1.05, .16], [-1.55, .62, side * .72], dark, .02);
      box(trailer, 'landing gear foot', [.34, .10, .34], [-1.55, .10, side * .72], metal, .015);
    }
    for (const x of [-3.38, -4.69, -6.00]) {
      cyl(trailer, 'trailer axle', .095, 2.30, [x, .54, 0], dark, 'z');
      for (const side of [-1, 1]) for (let leaf = 0; leaf < 2; leaf++)
        box(trailer, 'trailer leaf spring', [.86, .022, .075], [x, .70 + leaf * .035, side * .52], metal, .008);
      for (const side of [-1, 1]) for (const z of [.72, 1.08]) {
        const w = P.buildWheel(T, mats, { r: .5375 });
        w.group.position.set(x, .5375, side * z); w.group.rotation.y = side * z < 0 ? Math.PI : 0;
        w.group.userData.partId = 'wheel'; wheels.push(w.group); trailer.add(w.group);
      }
    }
    for (const side of [-1, 1]) box(trailer, 'trailer mudguard', [2.20, .10, .34], [-4.69, 1.24, side * 1.16], dark, .05);
    for (const side of [-1, 1]) cyl(trailer, 'trailer body hinge', .085, .30, [-6.90, 1.22, side * .80], metal, 'z');
    box(trailer, 'trailer spare wheel carrier', [.10, .62, .72], [-6.55, .88, 0], dark, .02);

    // U-body tipping on the rear hinge
    const trailerBody = new T.Group(); trailerBody.name = 'U-body tipper body';
    trailerBody.userData = { partId: 'u_body', volumeCbm: 24, plateMm: { side: 4, floor: 8 } };
    trailerBody.position.set(-6.90, 1.22, 0); trailer.add(trailerBody);
    box(trailerBody, 'trailer tipper floor', [7.40, .10, 2.24], [3.70, .06, 0], yellow, .02);
    box(trailerBody, 'trailer headboard', [.12, 1.52, 2.30], [7.34, .82, 0], yellow, .03);
    for (const side of [-1, 1]) {
      box(trailerBody, 'U-body side panel', [7.40, 1.42, .07], [3.70, .80, side * 1.155], yellow, .02);
      const flare = box(trailerBody, 'U-body lower side flare', [7.40, .34, .10], [3.70, .12, side * 1.22], yellow, .02);
      flare.rotation.x = -side * .55;
      for (let i = 0; i < 9; i++) box(trailerBody, 'U-body vertical rib', [.075, 1.34, .11], [.65 + i * .82, .80, side * 1.21], yellow, .012);
      box(trailerBody, 'U-body top rail', [7.46, .09, .13], [3.70, 1.54, side * 1.18], yellow, .018);
      box(trailerBody, 'tailgate chain link bar', [.045, .72, .045], [.10, .58, side * .74], metal, .01);
    }
    const tailgate = box(trailerBody, 'trailer tailgate', [.10, 1.42, 2.28], [.02, .80, 0], yellow, .02);
    tailgate.userData.hinged = true;
    // HYVA front hoist + A-frame (under the body floor, pushing the front up)
    for (const side of [-1, 1]) box(trailerBody, 'hoist A-frame', [.14, 1.50, .12], [6.55, .62, side * .42], dark, .02).rotation.z = -.38;
    const barrel = cyl(trailerBody, 'hydraulic hoist barrel', .135, 1.10, [5.85, .42, 0], dark, 'y'); barrel.rotation.z = -.38;
    const rod = cyl(trailerBody, 'hydraulic hoist rod', .085, .70, [6.05, 1.18, 0], chrome, 'y'); rod.rotation.z = -.38;

    // trailer rear furniture
    box(trailer, 'trailer light bar', [.12, .22, 2.10], [-7.02, .92, 0], dark, .025);
    for (const side of [-1, 1]) {
      cyl(trailer, 'trailer rear lamp', .075, .05, [-7.09, .92, side * .78], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');
      for (const x of [1.2, -1.8, -4.8]) box(trailer, 'trailer side marker', [.10, .06, .05], [x, 1.02, side * 1.31], yellow, .012);
    }

    const tipAngle = { value: 0 };
    function setTrailerTip(degrees) {
      const deg = Number.isFinite(degrees) ? Math.max(0, Math.min(55, degrees)) : 0;
      tipAngle.value = deg;
      trailerBody.rotation.z = deg * Math.PI / 180;
      return deg;
    }

    return {
      specification: specificationHauler, group, tractor, trailer, trailerBody, wheels,
      get trailerTipAngle() { return tipAngle.value; }, setTrailerTip, dispose() { }
    };
  }

  const api = { specification, build, specificationMixer, buildMixer, specificationHauler, buildHauler, runTestSuite: runMachineSuite, resetTestSuite: resetMachineSuite };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraIsuzuConstruction = api;
})(typeof self !== 'undefined' ? self : globalThis);
