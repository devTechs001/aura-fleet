/* MAN TGS construction studies — site machines 1–3 (8×4 tipper + 8×4
 * transit mixer + 6×4 site hauler). Visual-only honest studies from published MAN TGS specs:
 * tipper = TGS 41.510-class (D2676 12.4 L 510 PS · 440 PS D26 tune · NN
 * 2,240 mm cab · 8 mm rails · Hyva front-end tipping cylinder · 15–19 m³
 * Hardox muckaway body · 385/65R22.5 front + 315/80R22.5 rear twin-steer
 * 8×4); mixer = TGS 41.400-class (D2066 10.5 L 400 PS · 1,900 Nm · 16-speed
 * manual · EM10R 10 m³ drum S355 5 mm / S420 MC spirals · obliquity 11.5° ·
 * ZF P5300 drum drive · 500 l water tank). RHD for the Kenya fleet; not MAN
 * models; oemVerified:false. Hauler = programme machine 3: TGS 26.510-class 6×4 tractor
 * (D2676LF78 510 PS · 2,600 Nm · TipMatic 12 · WB 3.30+1.40) + 24 m³ U-body
 * tipper semi (HYVA front hoist · 3 × 13 t axles · JOST 90# kingpin). */
(function (root) {
  'use strict';
  const specification = Object.freeze({
    id: 'man_tgs_tipper', label: 'MAN TGS 41.510-class 8×4 site tipper · construction study',
    revision: 'man-tipper-study-v1', stage: 'construction-study',
    oemVerified: false, visualOnly: true,
    engine: 'MAN D2676 12.4 L inline-six · Euro VI',
    power: '510 PS (375 kW) (41.510) · 440 PS (324 kW) D26 tune',
    torque: '2,100 Nm class (D2066 440 PS tune) · D26 figures not in study sources',
    transmission: '12-speed MAN TipMatic (16-speed Ecosplit manual option)',
    drive: '8×4 · twin steer + driven tandem', gvwKg: 41000,
    axles: 'front 2 × steer 385/65R22.5 singles · rear tandem 315/80R22.5 duals',
    wheelbaseM: '4.30 sheet WB (axle 1→3) + 1.35 tandem', tyres: '385/65R22.5 front · 315/80R22.5 rear (12+1)',
    dumpBody: '≈18 m³ class steel muckaway · 5 mm floor / 3.2 mm walls / 4 mm headboard (15 m³ Fitzgeralds plate spec)',
    lift: 'Hyva wetkit front-end tipping cylinder · electric front-to-rear sheet',
    cab: 'NN day cab · 2,240 mm wide · N3G chassis', overallM: '≈8.85 × 2.55 × 3.10 (41.510 sheet 8.45–9.40 m band)'
  });

  const specificationMixer = Object.freeze({
    id: 'man_tgs_mixer', label: 'MAN TGS 41.400-class 8×4 transit mixer · site study',
    revision: 'man-mixer-study-v1', stage: 'construction-study',
    oemVerified: false, visualOnly: true,
    engine: 'MAN D2066LF06 10.5 L inline-six diesel',
    power: '400 PS (294 kW)', torque: '1,900 Nm (D2066 400 PS tune)',
    transmission: '16-speed manual (MAN 16.25 OD / ZF 16 S 223 OD)', drive: '8×4',
    gvwKg: 41000, curbKg: 12500,
    axles: 'front 2 × steer singles · rear tandem duals · disc brakes',
    wheelbaseM: 'axle spacing 1.795 + 2.505 + 1.400 (Euromix sheet)', tyres: '315/80R22.5 (12+1)',
    drum: 'EM10R 10 m³ nominal ready-mix · S355 5 mm drum · S420 MC spirals · obliquity 11.5° · rear discharge',
    water: '500 L wash-down tank', hydraulics: 'flange PTO · ZF P5300 drum gearbox · Bosch Rexroth pump/motor',
    overallM: '≈9.10 × 2.50 × 3.95 sheet (41.400 mixer) · ≈11.0 m with parked chutes'
  });


  const specificationHauler = Object.freeze({
    id: 'man_tgs_hauler', label: 'MAN TGS 26.510-class 6×4 site hauler · construction study',
    revision: 'man-hauler-study-v1', stage: 'construction-study',
    oemVerified: false, visualOnly: true,
    engine: 'MAN D2676LF78 12.4 L inline-six · Euro 6',
    power: '510 PS (375 kW) (26.510) · 440 PS (324 kW) D26 tune',
    torque: '2,600 Nm @ 930–1,350 rpm (510 PS tune)',
    transmission: 'TipMatic 12-speed automated (8-speed manual sheet option)',
    drive: '6×4 · single steer + driven tandem', gvwKg: 26000,
    axles: 'front steer 385/65R22.5 singles · driven tandem 315/80R22.5 duals · BPW',
    wheelbaseM: '3.30 steer→drive + 1.40 tandem', tyres: '385/65R22.5 front · 315/80R22.5 rear',
    fifthWheel: '90# (3.5 in) fifth wheel · tip-hydraulics provision (Kipphydraulik)',
    cab: 'NN/TM cab family · 2,240 mm wide · day cab study',
    overallM: '≈6.9 × 2.55 × 3.4 tractor (sheet 6,875 × 2,550 × 3,393 mm)',
    trailer: '24 m³ U-body tipper semi-trailer · 4 mm sides / 8 mm floor study plate',
    lift: 'HYVA front-hoist A-frame tipping cylinder · rear body hinge',
    kingpin: 'JOST 2 in / 90# kingpin · 30 t landing gear',
    trailerAxles: '3 × 13 t trailer axles · 315/80R22.5 ×12 · bogie spread 1.31 m'
  });

  function helpers(T) {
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
    return { box, cyl, tube };
  }

  function cabCommon(T, P, cab, h, glass, paint, dark, chrome, yellow, opts) {
    const { box, cyl, tube } = h;
    const cx = opts.pos[0], sh = opts.shellH, sw = opts.sw; // cab centre x, shell height, shell width
    box(cab, opts.shellName, [opts.shellLen, sh, sw], [cx, 1.94, 0], paint, .10);
    box(cab, opts.roofName, [opts.shellLen + .06, .16, sw + .06], [cx, 1.94 + sh / 2 + .05, 0], paint, .07);
    box(cab, 'cab lower apron', [opts.shellLen - .08, .42, sw + .02], [cx, 1.02, 0], paint, .06);
    const screen = box(cab, opts.screenName, [.06, 1.00, sw - .28], [cx + opts.shellLen / 2 + .045, 2.16, 0], glass, .04); screen.rotation.z = -.10;
    for (const side of [-1, 1]) {
      box(cab, 'cab side window', [.80, .60, .045], [cx - .02, 2.20, side * (sw / 2 + .008)], glass, .03);
      box(cab, 'cab door skin', [.98, 1.16, .05], [cx - .02, 1.52, side * (sw / 2 + .015)], paint, .03);
      box(cab, 'cab door handle', [.16, .045, .035], [cx + .30, 1.62, side * (sw / 2 + .045)], dark, .012);
      box(cab, 'cab step', [.62, .05, .30], [cx, .82, side * (sw / 2 + .10)], dark, .015);
      tube(cab, 'cab mirror upper arm', [[cx + .68, 2.64, side * (sw / 2)], [cx + .78, 2.80, side * (sw / 2 + .42)], [cx + .82, 2.74, side * (sw / 2 + .66)]], .024, dark);
      tube(cab, 'cab mirror lower arm', [[cx + .68, 2.12, side * (sw / 2)], [cx + .80, 2.18, side * (sw / 2 + .40)], [cx + .82, 2.24, side * (sw / 2 + .64)]], .020, dark);
      box(cab, 'cab mirror housing', [.16, .56, .20], [cx + .83, 2.50, side * (sw / 2 + .74)], dark, .05);
      box(cab, 'cab mirror glass', [.025, .46, .15], [cx + .735, 2.50, side * (sw / 2 + .74)], chrome, .012);
    }
    box(cab, 'cab sun visor', [.22, .075, sw - .12], [cx + opts.shellLen / 2 + .07, 2.72, 0], paint, .03).rotation.z = -.22;
    box(cab, opts.grilleName, [.09, .72, sw - .78], [cx + opts.shellLen / 2 + .115, 1.68, 0], dark, .03);
    for (let i = 0; i < 4; i++) box(cab, 'grille slat', [.045, .055, sw - .90], [cx + opts.shellLen / 2 + .17, 1.44 + i * .16, 0], chrome, .012);
    // real MAN lettering: three tall letter bars on the grille header
    for (const [li, lz] of [[0, -.30], [1, 0], [2, .30]]) {
      box(cab, 'MAN letter bar', [.05, .17, .14], [cx + opts.shellLen / 2 + .19, 2.10, lz], chrome, .012);
    }
    box(cab, 'MAN front wordmark', [.035, .18, 1.02], [cx + opts.shellLen / 2 + .175, 2.10, 0], dark, .012);
    box(cab, 'front bumper', [.30, .34, sw + .04], [cx + opts.shellLen / 2 + .06, .82, 0], paint, .06);
    box(cab, 'bumper lower valance', [.22, .16, sw - .16], [cx + opts.shellLen / 2 + .08, .60, 0], dark, .04);
    for (const side of [-1, 1]) {
      box(cab, 'headlamp cluster', [.10, .26, .52], [cx + opts.shellLen / 2 + .16, 1.10, side * (sw / 2 - .32)], dark, .03);
      cyl(cab, 'headlamp projector', .075, .05, [cx + opts.shellLen / 2 + .22, 1.10, side * (sw / 2 - .32)], new T.MeshStandardMaterial({ color: 0xecf8ff, emissive: 0xb7e9ff, emissiveIntensity: .9 }), 'x');
      box(cab, 'front fog lamp', [.08, .12, .18], [cx + opts.shellLen / 2 + .18, .74, side * (sw / 2 - .18)], dark, .02);
      box(cab, 'cab marker lamp', [.07, .06, .10], [cx + opts.shellLen / 2 - .02, 3.00, side * (sw / 2 - .22)], yellow, .015);
      box(cab, 'MAN cab side badge', [.03, .12, .40], [cx - .50, 1.92, side * (sw / 2 + .028)], chrome, .01);
    }
    return cab;
  }

  function build(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'MAN TGS site tipper development';
    group.userData = { ...specification, partId: 'man_construction' };
    const mats = P.makeMaterials(T, options);
    const paint = mats.paint, dark = mats.dark, chrome = mats.chrome, rubber = mats.rubber, metal = mats.metal || mats.chrome;
    const yellow = new T.MeshStandardMaterial({ color: 0xd9a12b, roughness: .5, metalness: .12 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x0b1c2b, metalness: .25, roughness: .12, clearcoat: .6, side: T.DoubleSide });
    const h = helpers(T);
    const { box, cyl, tube } = h;

    // ---- N3G ladder chassis: twin steer 1.355 + WB 4.30 + tandem 1.35 ----
    const chassis = new T.Group(); chassis.name = 'TGS site chassis'; chassis.userData = { partId: 'chassis' }; group.add(chassis);
    for (const side of [-1, 1]) {
      box(chassis, 'chassis main rail', [8.30, .18, .14], [0, .72, side * .46], dark, .02);
      box(chassis, 'chassis outer flange', [8.30, .075, .045], [0, .845, side * .46], metal, .012);
    }
    for (let i = 0; i < 7; i++) box(chassis, 'chassis crossmember', [.09, .11, 1.04], [-3.7 + i * 1.25, .72, 0], dark, .018);
    cyl(chassis, 'front steer axle beam', .085, 2.06, [3.05, .54, 0], dark, 'z');
    cyl(chassis, 'second steer axle beam', .085, 2.06, [1.70, .54, 0], dark, 'z');
    for (const x of [-1.25, -2.60]) cyl(chassis, 'rear tandem axle', .105, 2.24, [x, .54, 0], dark, 'z');
    for (const side of [-1, 1]) {
      for (const x of [-1.25, -2.60]) for (const s2 of [-1, 1]) for (let leaf = 0; leaf < 3; leaf++)
        box(chassis, 'rear leaf spring', [.92, .022, .075], [x, .70 + leaf * .035, side * (.52 + s2 * .36)], metal, .008);
      for (const x of [3.05, 1.70]) box(chassis, 'front leaf spring', [.86, .022, .07], [x, .68, side * .52], metal, .008);
      box(chassis, 'fuel tank', [1.20, .50, .40], [-.20, .86, side * .95], metal, .10);
      box(chassis, 'air reservoir', [.72, .30, .28], [-2.10, .80, side * .92], dark, .07);
    }
    // subframe + Hyva front-end tipping cylinder (Kingscote spec)
    for (const side of [-1, 1]) box(chassis, 'tipper subframe rail', [5.60, .16, .12], [-1.35, 1.12, side * .62], dark, .02);
    cyl(chassis, 'hydraulic ram barrel', .125, 1.15, [.95, 1.32, 0], dark, 'y');
    cyl(chassis, 'hydraulic ram rod', .080, 1.05, [.95, 2.15, 0], chrome, 'y');
    box(chassis, 'hydraulic ram cradle', [.52, .16, .62], [.95, .80, 0], dark, .03);
    box(chassis, 'electric sheet drive', [.30, .18, .40], [2.10, 1.86, 0], dark, .04);

    // ---- wheels: 12 running (twin steer singles, tandem duals) ----
    const wheels = [];
    const wheelPos = [];
    for (const side of [-1, 1]) {
      for (const x of [3.05, 1.70]) wheelPos.push([x, .5375, side * 1.05]);
      for (const x of [-1.25, -2.60]) for (const z of [.72, 1.08]) wheelPos.push([x, .5375, side * z]);
    }
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); chassis.add(w.group);
    }

    // ---- NN-style construction cab (2,240 mm wide day cab) ----
    const cab = new T.Group(); cab.name = 'TGS construction cab'; cab.userData = { partId: 'cab' }; group.add(cab);
    cabCommon(T, P, cab, h, glass, paint, dark, chrome, yellow, {
      pos: [3.42], shellH: 1.72, shellName: 'NN cab shell', roofName: 'NN cab roof cap',
      screenName: 'TGS cab windscreen', grilleName: 'TGS grille block', shellLen: 1.86, shellWidth: 2.42, sw: 2.42
    });

    // ---- muckaway body (≈18 m³ class steel, ribbed) hinged at rear floor ----
    const tipper = new T.Group(); tipper.name = 'steel muckaway tipper body';
    tipper.userData = { partId: 'tipper_body', volumeCbm: 18, plateMm: { side: 3.2, bottom: 5, headboard: 4 } };
    tipper.position.set(-4.32, 1.30, 0); group.add(tipper);
    box(tipper, 'tipper floor', [5.30, .10, 2.30], [2.65, 0, 0], yellow, .02);
    box(tipper, 'muckaway headboard', [.12, 1.52, 2.30], [5.27, .78, 0], yellow, .03);
    for (const side of [-1, 1]) {
      box(tipper, 'tipper ribbed side panel', [5.30, 1.42, .07], [2.65, .78, side * 1.145], yellow, .02);
      for (let i = 0; i < 8; i++) box(tipper, 'tipper side vertical rib', [.075, 1.34, .11], [.30 + i * .66, .78, side * 1.20], yellow, .012);
      box(tipper, 'tipper top rail', [5.36, .09, .13], [2.65, 1.52, side * 1.17], yellow, .018);
      box(tipper, 'tailgate chain link bar', [.045, .72, .045], [-.02, .58, side * .74], metal, .01);
    }
    const tailgate = box(tipper, 'tipper tailgate', [.10, 1.42, 2.28], [0, .78, 0], yellow, .02);
    tailgate.userData.hinged = true;

    // ---- site gear: mudguards, flaps, lights ----
    for (const side of [-1, 1]) {
      box(group, 'tandem mudguard', [3.05, .10, .34], [-1.92, 1.32, side * 1.16], dark, .05);
      box(group, 'rear mudflap', [.05, .52, .42], [-3.55, .62, side * 1.12], rubber, .01);
      box(group, 'front mudflap', [.05, .42, .34], [-.35, .68, side * 1.12], rubber, .01);
    }
    box(group, 'rear light bar', [.12, .22, 2.10], [-4.42, .92, 0], dark, .025);
    for (const side of [-1, 1]) cyl(group, 'rear lamp', .075, .05, [-4.49, .92, side * .78], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');
    box(group, 'rear underrun bar', [.12, .14, 2.16], [-4.38, .52, 0], metal, .025);
    box(group, 'exhaust silencer', [.62, .30, .28], [.20, .92, -1.04], metal, .06);

    const tipperAngle = { value: 0 };
    function setTipper(degrees) {
      const deg = Number.isFinite(degrees) ? Math.max(0, Math.min(55, degrees)) : 0;
      tipperAngle.value = deg;
      tipper.rotation.z = deg * Math.PI / 180;
      return deg;
    }
    return { specification, group, chassis, cab, tipper, wheels, get tipperAngle() { return tipperAngle.value; }, setTipper, dispose() { } };
  }

  function buildMixer(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'MAN TGS transit mixer development';
    group.userData = { ...specificationMixer, partId: 'man_mixer' };
    const mats = P.makeMaterials(T, options);
    const paint = mats.paint, dark = mats.dark, chrome = mats.chrome, rubber = mats.rubber, metal = mats.metal || mats.chrome;
    const yellow = new T.MeshStandardMaterial({ color: 0xd9a12b, roughness: .5, metalness: .12 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x0b1c2b, metalness: .25, roughness: .12, clearcoat: .6, side: T.DoubleSide });
    const h = helpers(T);
    const { box, cyl, tube } = h;

    // ---- chassis: axle spacing 1.795 + 2.505 + 1.400 ----
    const chassis = new T.Group(); chassis.name = 'TGS 8x4 mixer chassis'; chassis.userData = { partId: 'chassis' }; group.add(chassis);
    for (const side of [-1, 1]) {
      box(chassis, 'chassis main rail', [8.60, .18, .14], [0, .72, side * .46], dark, .02);
      box(chassis, 'chassis outer flange', [8.60, .075, .045], [0, .845, side * .46], metal, .012);
    }
    for (let i = 0; i < 7; i++) box(chassis, 'chassis crossmember', [.09, .11, 1.04], [-3.8 + i * 1.28, .72, 0], dark, .018);
    cyl(chassis, 'front steer axle beam', .085, 2.06, [3.25, .54, 0], dark, 'z');
    cyl(chassis, 'second steer axle beam', .085, 2.06, [1.455, .54, 0], dark, 'z');
    for (const x of [-1.05, -2.45]) cyl(chassis, 'rear tandem axle', .105, 2.24, [x, .54, 0], dark, 'z');
    for (const side of [-1, 1]) {
      for (const x of [-1.05, -2.45]) for (const s2 of [-1, 1]) for (let leaf = 0; leaf < 3; leaf++)
        box(chassis, 'rear leaf spring', [.92, .022, .075], [x, .70 + leaf * .035, side * (.52 + s2 * .36)], metal, .008);
      for (const x of [3.25, 1.455]) box(chassis, 'front leaf spring', [.86, .022, .07], [x, .68, side * .52], metal, .008);
      box(chassis, 'fuel tank', [1.15, .50, .40], [-.10, .86, side * .95], metal, .10);
      box(chassis, 'air reservoir', [.72, .30, .28], [-3.15, .80, side * .92], dark, .07);
    }
    // PTO drum drive
    box(chassis, 'flange PTO unit', [.46, .32, .38], [-.35, .98, -.70], metal, .06);
    cyl(chassis, 'drum drive shaft', .055, 1.90, [-1.30, 1.05, 0], metal, 'x');

    // ---- wheels: 12 (twin steer singles, tandem duals) 315/80R22.5 ----
    const wheels = [];
    const wheelPos = [];
    for (const side of [-1, 1]) {
      for (const x of [3.25, 1.455]) wheelPos.push([x, .5375, side * 1.05]);
      for (const x of [-1.05, -2.45]) for (const z of [.72, 1.08]) wheelPos.push([x, .5375, side * z]);
    }
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); chassis.add(w.group);
    }

    // ---- M-style cab ----
    const cab = new T.Group(); cab.name = 'TGS mixer cab'; cab.userData = { partId: 'cab' }; group.add(cab);
    cabCommon(T, P, cab, h, glass, paint, dark, chrome, yellow, {
      pos: [3.48], shellH: 1.78, shellName: 'M cab shell', roofName: 'M cab roof cap',
      screenName: 'TGS cab windscreen', grilleName: 'TGS grille block', shellLen: 2.06, sw: 2.42
    });

    // ---- EM10R drum assembly (10 m³ nominal · 11.5° obliquity) ----
    const drumAssembly = new T.Group(); drumAssembly.name = 'EM10R mixer drum assembly';
    drumAssembly.userData = { partId: 'mixer_drum', nominalM3: 10, plateMm: 5, spiral: 'S420 MC', obliquityDeg: 11.5 };
    drumAssembly.position.set(-1.85, 2.28, 0); drumAssembly.rotation.z = -11.5 * Math.PI / 180; group.add(drumAssembly);
    cyl(drumAssembly, 'mixer drum barrel', 1.06, 2.60, [0, 0, 0], paint, 'x');
    cyl(drumAssembly, 'mixer drum front cone', .48, .95, [1.72, 0, 0], paint, 'x');
    cyl(drumAssembly, 'mixer drum rear cone', .70, 1.05, [-1.82, 0, 0], paint, 'x');
    for (const x of [-1.05, .85]) {
      const band = new T.Mesh(new T.TorusGeometry(1.075, .055, 10, 28), dark);
      band.name = 'drum roller band'; band.rotation.y = Math.PI / 2; band.position.set(x, 0, 0); drumAssembly.add(band);
    }
    for (const s of [-1, 1]) {
      const helix = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26, x = -1.95 + t * 3.35, ang = t * Math.PI * 3.1 + (s > 0 ? 0 : Math.PI);
        helix.push([x, Math.sin(ang) * .96, Math.cos(ang) * .96]);
      }
      tube(drumAssembly, 'mixer drum helix', helix, .055, yellow);
    }
    box(drumAssembly, 'drum drive motor', [.48, .38, .42], [1.28, -1.10, 0], metal, .07);

    // ---- discharge: chute assembly + extension chutes ----
    const chuteAssembly = new T.Group(); chuteAssembly.name = 'discharge chute assembly';
    chuteAssembly.userData = { partId: 'chute' }; chuteAssembly.position.set(-4.55, 1.86, 0); group.add(chuteAssembly);
    const chute = box(chuteAssembly, 'main discharge chute', [1.15, .38, .62], [-.45, -.38, 0], paint, .05);
    chute.rotation.z = .38;
    for (const s of [-1, 1]) {
      const ext = box(chuteAssembly, 'extension chute', [.95, .28, .48], [-1.15, -.72, s * .32], paint, .04);
      ext.rotation.z = .52; ext.rotation.y = s * .28;
    }
    box(chuteAssembly, 'chute support arm', [.12, .12, 1.15], [-.10, .05, 0], dark, .02);
    cyl(chuteAssembly, 'chute tilt ram', .055, .62, [-.28, -.22, .38], chrome, 'y');

    // ---- water tank, ladder, fenders ----
    for (const side of [-1, 1]) {
      box(group, 'water tank', [1.70, .62, .44], [-.35, 1.32, side * 1.10], metal, .12);
      box(group, 'tandem mudguard', [3.05, .10, .34], [-1.75, 1.32, side * 1.16], dark, .05);
      box(group, 'rear mudflap', [.05, .52, .42], [-3.45, .62, side * 1.12], rubber, .01);
      box(group, 'front mudflap', [.05, .42, .34], [-.18, .68, side * 1.12], rubber, .01);
    }
    for (let i = 0; i < 5; i++) box(group, 'mixer ladder rung', [.28, .045, .045], [-3.55 + i * .30, 1.10 + i * .34, -1.16], metal, .01);
    for (const side of [-1, 1]) box(group, 'mixer ladder rail', [.05, 1.75, .05], [-3.68, 1.78, -1.16 + side * .18], metal, .012);
    box(group, 'drum access platform', [1.05, .07, .55], [-3.35, 2.32, -1.05], metal, .02);
    box(group, 'rear light bar', [.12, .22, 2.10], [-4.42, .92, 0], dark, .025);
    for (const side of [-1, 1]) cyl(group, 'rear lamp', .075, .05, [-4.49, .92, side * .78], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');
    box(group, 'rear underrun bar', [.12, .14, 2.16], [-4.38, .52, 0], metal, .025);

    // ---- drum motion (PTO-driven): signed rpm −16..16 (negative = discharge
    // reverse), advance in seconds ----
    const drumState = { rpm: 0, angle: 0 };
    function setDrumSpin(rpm) {
      const v = Number.isFinite(rpm) ? Math.max(-16, Math.min(16, rpm)) : 0;
      drumState.rpm = v; return v;
    }
    function advanceDrum(seconds) {
      const dt = Number.isFinite(seconds) ? Math.max(0, Math.min(60, seconds)) : 0;
      drumState.angle += drumState.rpm / 60 * dt * Math.PI * 2;
      drumAssembly.rotation.x = drumState.angle;
      return drumState.angle;
    }
    return {
      specification: specificationMixer, group, chassis, cab, drumAssembly, chuteAssembly, wheels,
      get drumRpm() { return drumState.rpm; }, setDrumSpin, advanceDrum, dispose() { }
    };
  }


  function buildHauler(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'MAN TGS 6×4 site hauler development';
    group.userData = { ...specificationHauler, partId: 'man_hauler' };
    const mats = P.makeMaterials(T, options);
    const paint = mats.paint, dark = mats.dark, chrome = mats.chrome, rubber = mats.rubber, metal = mats.metal || mats.chrome;
    const yellow = new T.MeshStandardMaterial({ color: 0xd9a12b, roughness: .5, metalness: .12 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x0b1c2b, metalness: .25, roughness: .12, clearcoat: .6, side: T.DoubleSide });
    const h = helpers(T), box = h.box, cyl = h.cyl, tube = h.tube;

    // ============ tractor (TGS 26.510 6×4 head, WB 3.30 + 1.40) ============
    const tractor = new T.Group(); tractor.name = 'TGS 6x4 tractor head'; tractor.userData = { partId: 'tractor' }; group.add(tractor);
    for (const side of [-1, 1]) {
      box(tractor, 'chassis main rail', [6.35, .18, .14], [-.10, .72, side * .46], dark, .02);
      box(tractor, 'chassis outer flange', [6.35, .075, .045], [-.10, .845, side * .46], metal, .012);
    }
    for (let i = 0; i < 6; i++) box(tractor, 'chassis crossmember', [.09, .11, 1.04], [-3.00 + i * 1.18, .72, 0], dark, .018);
    cyl(tractor, 'front steer axle beam', .085, 2.06, [2.25, .54, 0], dark, 'z');
    for (const x of [-1.05, -2.45]) cyl(tractor, 'rear tandem axle', .105, 2.24, [x, .54, 0], dark, 'z');
    for (const side of [-1, 1]) {
      for (let leaf = 0; leaf < 2; leaf++) box(tractor, 'front leaf spring', [.86, .022, .075], [2.25, .70 + leaf * .035, side * .52], metal, .008);
      for (const x of [-1.05, -2.45]) for (const s2 of [-1, 1]) for (let leaf = 0; leaf < 3; leaf++)
        box(tractor, 'rear leaf spring', [.92, .022, .075], [x, .70 + leaf * .035, side * (.52 + s2 * .36)], metal, .008);
      box(tractor, 'fuel tank', [1.75, .62, .52], [.72, .95, side * .93], metal, .10);
      box(tractor, 'air reservoir', [.72, .30, .28], [-.15, .80, side * .92], dark, .07);
    }
    // fifth wheel + coupling furniture over the driven tandem
    box(tractor, 'fifth wheel pedestal', [.90, .22, .90], [-1.75, 1.06, 0], dark, .03);
    box(tractor, 'fifth wheel coupling', [1.14, .09, 1.00], [-1.75, 1.22, 0], metal, .03);
    for (const side of [-1, 1]) box(tractor, 'fifth wheel jaw', [.30, .12, .22], [-1.35, 1.30, side * .26], metal, .02).rotation.z = .55;
    cyl(tractor, 'trailer kingpin', .075, .12, [-1.75, 1.33, 0], chrome, 'y');
    box(tractor, 'cab rear catwalk', [.62, .05, 1.10], [1.05, 1.12, 0], metal, .015);
    tube(tractor, 'suzie coil', [[1.32, 2.10, -.10], [1.00, 2.45, -.12], [.55, 2.35, -.14], [.15, 2.05, -.16]], .028, dark);
    tube(tractor, 'suzie coil', [[1.32, 2.10, .10], [1.00, 2.45, .12], [.55, 2.35, .14], [.15, 2.05, .16]], .022, dark);
    box(tractor, 'exhaust silencer', [.62, .30, .28], [.05, .92, -1.18], metal, .06);

    // wheels: 10 (steer single + drive tandem duals) — shared real wheel study
    const wheels = [];
    const wheelPos = [];
    for (const side of [-1, 1]) {
      wheelPos.push([2.25, .5375, side * 1.05]);
      for (const x of [-1.05, -2.45]) for (const z of [.72, 1.08]) wheelPos.push([x, .5375, side * z]);
    }
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); tractor.add(w.group);
    }

    // MAN cab via the shared cab study (NN/TM family identity pins included)
    const cab = new T.Group(); cab.name = 'TGS hauler cab'; cab.userData = { partId: 'cab' }; tractor.add(cab);
    cabCommon(T, P, cab, h, glass, paint, dark, chrome, yellow, {
      pos: [2.42], shellH: 1.62, shellName: 'TGS hauler cab shell', roofName: 'TGS hauler roof cap',
      screenName: 'TGS hauler windscreen', grilleName: 'TGS hauler grille block', shellLen: 1.90, sw: 2.42
    });
    for (const side of [-1, 1]) {
      box(tractor, 'front fender', [2.36, .09, .34], [2.25, 1.12, side * 1.14], dark, .05);
      box(tractor, 'tandem mudguard', [2.95, .10, .34], [-1.75, 1.30, side * 1.16], dark, .05);
      box(tractor, 'rear mudflap', [.05, .52, .42], [-3.12, .62, side * 1.12], rubber, .01);
    }
    box(tractor, 'rear light bar', [.12, .22, 1.90], [-3.22, .92, 0], dark, .025);
    for (const side of [-1, 1]) cyl(tractor, 'rear lamp', .075, .05, [-3.29, .92, side * .72], new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .4 }), 'x');

    // ============ tipper semi-trailer (24 m³ U-body, 3 axles) ============
    const trailer = new T.Group(); trailer.name = '24 m³ U-body tipper semi-trailer';
    trailer.userData = { partId: 'tipper_semi', volumeCbm: 24, kingpin: 'JOST 2 in / 90#' };
    trailer.position.set(-1.75, 0, 0); group.add(trailer);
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

  const api = { specification, specificationMixer, build, buildMixer, specificationHauler, buildHauler };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraManConstruction = api;
})(typeof self !== 'undefined' ? self : globalThis);
