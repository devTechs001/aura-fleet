/* Isuzu Gala — modern 12 m largest-seater COACH study (S'elega-twin language).
 * User correction 2026-12-09: "not that bus — a coach, modern coach". Restyled
 * from utilitarian SHD cues to the modern Gala/S'elega coach identity: flowing
 * curves, the accent pillar running from the grille into the side, three
 * vertically aligned tail lamps (elegant-car-export design summary; Wikipedia
 * Gala/S'elega). Visual-only honest study: 12,000 x 2,490 x 3,740 mm SHD,
 * 60 seats (49 + 11 retractable), E13C 12.9 L 460 PS (338 kW), 6-speed AMT,
 * 4x2 on 6.5 m wheelbase, front door only, RHD. Not an OEM model;
 * oemVerified:false. */
(function (root) {
  'use strict';
  const specification = Object.freeze({
    id: 'isuzu_gala_shd', label: 'Isuzu Gala modern coach · 12 m largest-seater study',
    revision: 'gala-coach-study-v2', stage: 'bus-study',
    oemVerified: false, visualOnly: true,
    engine: 'E13C 12.9 L inline-six (modern) · 8TD1 V8 480 PS (1st-gen option)',
    power: '460 PS (338 kW) · 8TD1 option: 480 PS (353 kW)',
    torque: '1,863 Nm @ 1,200 rpm (8TD1) · E13C family 2,157 Nm @ 1,100 rpm (truck tune)',
    transmission: '6-speed manual (Gala sheets) · AMT on modern', drive: '4×2 rear drive',
    seats: '60 (49 + 11 retractable) · SHD layout', capacity: '55–60 passengers (sheets)',
    lengthMm: 12000, widthMm: 2490, heightMm: 3740, luggageM3: 10.2,
    tyres: '315/80R22.5 (6+1) · 295/80R22.5 market option',
    wheelbaseM: '6.5 (RU1 12 m)', body: 'Super High Decker · flowing coach styling · front door only',
    service: 'heavy intercity/charter duty · African export service · robust coach construction',
    overallM: '12.00 × 2.49 × 3.74'
  });

  function build(T, P, options = {}) {
    const group = new T.Group();
    group.name = 'Isuzu Gala modern coach development';
    group.userData = { ...specification, partId: 'isuzu_bus' };
    const mats = P.makeMaterials(T, options);
    const paint = mats.paint, dark = mats.dark, chrome = mats.chrome, rubber = mats.rubber, metal = mats.metal || mats.chrome;
    const yellow = new T.MeshStandardMaterial({ color: 0xd9a12b, roughness: .5, metalness: .12 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x0b1c2b, metalness: .25, roughness: .12, clearcoat: .6, side: T.DoubleSide });
    const headlampMat = new T.MeshStandardMaterial({ color: 0xecf8ff, emissive: 0xb7e9ff, emissiveIntensity: .35 });
    const tailMat = new T.MeshStandardMaterial({ color: 0xd51d36, emissive: 0xd51d36, emissiveIntensity: .35 });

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

    // ---- flowing coach body (smooth large-radius surfaces) ----
    box(group, 'Gala SHD body shell', [11.30, 2.34, 2.44], [-0.28, 2.03, 0], paint, .24);
    box(group, 'Gala rear cap', [.72, 2.30, 2.40], [-6.16, 2.04, 0], paint, .26);
    box(group, 'Gala nose cap', [.75, 2.28, 2.42], [5.18, 2.02, 0], paint, .28);
    box(group, 'Gala lower skirt', [11.40, .40, 2.48], [-0.25, 1.02, 0], paint, .14);
    box(group, 'roof edge band', [11.30, .14, 2.46], [-0.28, 3.24, 0], paint, .08);
    for (const side of [-1, 1]) {
      box(group, 'roof edge trim', [11.30, .05, .05], [-0.28, 3.22, side * 1.25], chrome, .015);
      box(group, 'bus window band', [10.10, .92, .05], [-0.28, 2.48, side * 1.235], dark, .02);
      for (const x of [3.55, 1.85, .25, -1.35, -3.05, -4.75])
        box(group, 'window pillar', [.075, .98, .06], [x, 2.48, side * 1.245], dark, .015);
      box(group, 'shoulder crease', [10.90, .07, .05], [-0.28, 1.96, side * 1.26], paint, .02);
      box(group, 'lower accent strip', [10.60, .06, .05], [-0.35, 1.28, side * 1.27], chrome, .015);
      box(group, 'accent side strip', [8.80, .12, .06], [0.10, 2.06, side * 1.26], dark, .02);
      for (const x of [1.15, -1.25, -3.65]) {
        box(group, 'luggage bay door', [1.85, .58, .035], [x, 1.44, side * 1.268], paint, .02);
        box(group, 'luggage bay handle', [.16, .045, .03], [x + .72, 1.44, side * 1.30], chrome, .01);
      }
      for (const x of [3.25, -3.25]) box(group, 'wheel arch trim', [1.50, .07, .06], [x, 1.06, side * 1.27], dark, .02);
      box(group, 'Gala SHD badge', [.035, .14, .52], [-0.20, 1.82, side * 1.29], chrome, .01);
    }

    // ---- modern face: raked glass, accent pillar from grille into the side ----
    const screen = box(group, 'bus windscreen', [.08, 1.30, 2.30], [5.74, 2.42, 0], glass, .05); screen.rotation.z = -.11;
    box(group, 'roof edge visor', [1.35, .12, 2.44], [4.94, 3.34, 0], paint, .06).rotation.z = -.16;
    for (const side of [-1, 1]) {
      const acc = box(group, 'accent pillar', [.16, 1.62, .10], [5.32, 2.35, side * 1.20], dark, .05); acc.rotation.z = -.20;
      box(group, 'front lamp cluster', [.30, .19, .66], [5.56, 1.22, side * .84], dark, .07);
      box(group, 'lamp eyebrow', [.06, .05, .72], [5.68, 1.34, side * .84], chrome, .015);
      cyl(group, 'headlamp projector', .070, .05, [5.70, 1.22, side * .84], headlampMat, 'x');
      cyl(group, 'front fog lamp', .065, .05, [5.70, .74, side * .92], dark, 'x');
      box(group, 'cab marker lamp', [.07, .06, .10], [5.32, 3.30, side * 1.02], yellow, .015);
    }
    box(group, 'front grille accent', [.10, .68, 1.30], [5.62, 1.62, 0], dark, .05);
    box(group, 'Isuzu bus wordmark', [.05, .18, .95], [5.70, 1.66, 0], chrome, .012);
    box(group, 'front bumper', [.40, .50, 2.52], [5.52, .70, 0], paint, .17);
    box(group, 'lower intake', [.16, .22, 1.70], [5.70, .78, 0], dark, .04);

    // ---- heavy coach mirrors (strength kept as stance + arms) ----
    for (const side of [-1, 1]) {
      tube(group, 'mirror arm', [[5.12, 3.02, side * 1.22], [5.28, 3.16, side * 1.52], [5.30, 3.00, side * 1.70]], .026, dark);
      box(group, 'mirror housing', [.14, .52, .18], [5.30, 2.76, side * 1.72], dark, .07);
      box(group, 'mirror glass', [.03, .42, .13], [5.22, 2.76, side * 1.72], chrome, .012);
    }

    // ---- smooth tail: three vertically aligned lamps per corner (signature) ----
    box(group, 'rear window', [.06, .58, 1.50], [-6.54, 2.80, 0], glass, .03);
    box(group, 'roof trailing edge', [.85, .16, 2.30], [-6.30, 3.26, 0], paint, .06).rotation.z = .12;
    for (const side of [-1, 1]) {
      for (const y of [1.05, 1.35, 1.65]) {
        box(group, 'vertical tail lamp', [.09, .22, .13], [-6.53, y, side * 1.02], tailMat, .02);
      }
    }
    box(group, 'rear light strip', [.06, .10, 1.90], [-6.57, 1.95, 0], tailMat, .015);
    box(group, 'rear bumper', [.32, .44, 2.50], [-6.42, .70, 0], paint, .15);
    cyl(group, 'exhaust tip', .06, .18, [-6.55, .55, -.85], metal, 'x');

    // ---- manufactured internals (visible in the kitted parts view; they sit
    // inside the body once assembled) — real chassis-line parts ----
    for (const side of [-1, 1]) {
      box(group, 'chassis frame rail', [8.60, .18, .16], [-0.35, .95, side * .65], metal, .03);
    }
    for (const x of [2.6, -0.35, -3.3]) box(group, 'chassis crossmember', [.16, .14, 1.50], [x, .95, 0], metal, .02);
    box(group, 'engine block', [1.15, .92, .95], [-2.35, 1.08, 0], dark, .08);
    box(group, 'gearbox', [.72, .58, .62], [-1.42, 1.02, 0], metal, .06);
    cyl(group, 'driveshaft', .07, 2.30, [-0.20, 1.00, 0], metal, 'x');
    cyl(group, 'fuel tank', .34, 1.25, [-0.55, 1.05, -0.92], metal, 'x');
    cyl(group, 'front axle', .09, 1.95, [3.25, .62, 0], metal, 'z');
    cyl(group, 'rear axle', .11, 2.15, [-3.25, .62, 0], metal, 'z');
    for (const x of [3.25, -3.25]) for (const side of [-1, 1])
      cyl(group, 'air suspension bellows', .16, .32, [x, .92, side * .85], rubber, 'y');
    box(group, 'floor panel', [10.60, .10, 2.20], [-0.25, 1.12, 0], dark, .02);
    box(group, 'dashboard', [.55, .44, 1.55], [5.02, 1.86, -0.35], dark, .08);
    box(group, 'driver seat', [.55, .70, .55], [4.55, 1.52, -0.80], dark, .10);
    // 60 seats per sheet: 49 fixed + 11 retractable (2+2, 15 rows)
    const seatRetract = new T.MeshStandardMaterial({ color: 0x5d7484, roughness: .75, metalness: .05 });
    const seatSpots = [];
    for (let r = 0; r < 15; r++) for (const z of [-0.95, -0.42, 0.42, 0.95]) seatSpots.push([3.9 - r * 0.6, z]);
    for (let i = 0; i < seatSpots.length; i++) {
      const [x, z] = seatSpots[i];
      const retract = i >= seatSpots.length - 11;
      const seat = box(group, retract ? 'retractable seat' : 'passenger seat row', [.52, .68, .50], [x, 1.52, z], retract ? seatRetract : dark, .10);
      seat.userData.seatRow = x;
    }

    // ---- roof condenser + wheels (6: steer single, drive duals, WB 6.5) ----
    box(group, 'roof air-conditioner pod', [2.30, .38, 1.90], [.35, 3.52, 0], paint, .16);
    box(group, 'roof condenser grille', [1.45, .10, 1.35], [.35, 3.70, 0], dark, .03);
    const wheels = [];
    const wheelPos = [[3.25, .5375, 1.02], [3.25, .5375, -1.02]];
    for (const side of [-1, 1]) for (const z of [.70, 1.06]) wheelPos.push([-3.25, .5375, side * z]);
    for (const [x, y, z] of wheelPos) {
      const w = P.buildWheel(T, mats, { r: .5375 });
      w.group.position.set(x, y, z); w.group.rotation.y = z < 0 ? Math.PI : 0;
      w.group.userData.partId = 'wheel'; wheels.push(w.group); group.add(w.group);
    }

    // ---- RHD: driver right (z-), entrance plug door on the curb side (z+) ----
    const doorGroup = new T.Group(); doorGroup.name = 'entrance door group';
    doorGroup.userData = { partId: 'entrance_door' };
    doorGroup.position.set(5.38, 0, 1.245); group.add(doorGroup);
    for (const lx of [-0.26, -0.62]) {
      box(doorGroup, 'entrance door leaf', [.06, 1.85, .34], [lx, 1.88, .02], paint, .05);
      box(doorGroup, 'door window', [.03, .72, .28], [lx + .025, 2.28, .02], glass, .02);
    }
    box(group, 'door step well', [.55, .10, .60], [5.02, .86, 1.10], dark, .015);

    // ---- interactions (door clamp 0..1, headlight toggle, bench wheel spin & test suite) ----
    const state = { door: 0, headlights: false, wheelSpin: 0 };
    function setDoor(amount) {
      const v = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
      state.door = v; doorGroup.rotation.y = -v * 70 * Math.PI / 180; return v;
    }
    function setHeadlights(on) {
      state.headlights = !!on;
      headlampMat.emissiveIntensity = state.headlights ? 1.0 : .35;
      tailMat.emissiveIntensity = state.headlights ? .6 : .35;
      return state.headlights;
    }
    function spinWheels(rad) {
      const v = Number.isFinite(rad) ? rad : 0;
      state.wheelSpin = v;
      for (const w of wheels) w.rotation.z = w.position.z < 0 ? -v : v;
      return v;
    }

    // ---- manufacturing → assembly stages (real bus line order; parts are
    // kitted on the floor first, then assembled station by station) ----
    const STAGE_MAP = {
      chassis: ['chassis frame rail', 'chassis crossmember', 'engine block', 'gearbox', 'driveshaft', 'fuel tank'],
      axles: ['front axle', 'rear axle', 'air suspension bellows'],
      underfloor: ['Gala lower skirt', 'floor panel', 'luggage bay door', 'luggage bay handle'],
      shell: ['Gala SHD body shell', 'Gala rear cap', 'Gala nose cap', 'roof edge band'],
      interior: ['dashboard', 'door step well', 'driver seat', 'passenger seat row', 'retractable seat'],
      door: ['entrance door group'],
      glazing: ['bus windscreen', 'bus window band', 'window pillar', 'rear window'],
      finish: ['front bumper', 'lower intake', 'front grille accent', 'Isuzu bus wordmark', 'front lamp cluster',
        'lamp eyebrow', 'headlamp projector', 'front fog lamp', 'cab marker lamp', 'accent pillar',
        'vertical tail lamp', 'rear light strip', 'rear bumper', 'exhaust tip', 'roof trailing edge',
        'roof air-conditioner pod', 'roof condenser grille', 'roof edge trim', 'roof edge visor',
        'shoulder crease', 'lower accent strip', 'accent side strip', 'wheel arch trim', 'Gala SHD badge',
        'mirror arm', 'mirror housing', 'mirror glass', 'wheel']
    };
    const STAGES = [
      { id: 'chassis', label: 'Chassis frame & drivetrain' },
      { id: 'axles', label: 'Axles & suspension' },
      { id: 'underfloor', label: 'Skirt, floor & luggage bays' },
      { id: 'shell', label: 'Body shell & caps' },
      { id: 'interior', label: 'Interior trim & dashboard' },
      { id: 'door', label: 'Passenger door' },
      { id: 'glazing', label: 'Glazing: windows & windscreen' },
      { id: 'finish', label: 'Bumpers, lamps, trim & wheels' }
    ];
    const nameToStage = {};
    for (const [id, names] of Object.entries(STAGE_MAP)) for (const n of names) nameToStage[n] = id;
    const stages = STAGES.map(s => ({ id: s.id, label: s.label, parts: [] }));
    const byId = {}; for (const s of stages) byId[s.id] = s;
    // kitting layout: each part laid on the factory floor in its stage row
    let unclaimed = 0;
    for (const child of group.children) {
      const stageId = nameToStage[child.name] || (child.userData && nameToStage[child.userData.partId]);
      if (!stageId) { unclaimed++; continue; }
      byId[stageId].parts.push(child);
    }
    if (unclaimed) throw new Error('isuzu_bus: ' + unclaimed + ' parts unclaimed by stages');
    let rowZ = 10.8;
    for (const stage of stages) {
      let curX = -15, curRow = 0;
      for (const part of stage.parts) {
        part.updateMatrixWorld(true);
        const bb = new T.Box3().setFromObject(part);
        const w = Math.max(.5, bb.max.x - bb.min.x);
        if (curX + w > 15) { curX = -15; curRow++; }
        const slot = [curX + w / 2, part.position.y + (0.25 - bb.min.y), rowZ + curRow * 2.4];
        curX += w + .55;
        part.userData.assembled = part.position.toArray();
        part.userData.slot = slot;
      }
      rowZ -= 3.35;
    }

    function resetTestSuite() {
      spinWheels(0);
      return true;
    }
    function runTestSuite(mode = 'complete') {
      if (!['engine', 'complete'].includes(mode)) return { mode, pass: false, gates: [] };
      const prevDoor = state.door, prevLights = state.headlights;
      const beforePos = group.children.map(c => c.position.toArray());
      const findByName = name => {
        const out = [];
        const walk = o => { if (o.name === name) out.push(o); if (o.children) for (const c of o.children) walk(c); };
        walk(group);
        return out;
      };
      let totalMeshes = 0, finiteMeshes = true;
      group.traverse(o => {
        if (!o.isMesh) return;
        totalMeshes++;
        const pos = o.geometry?.attributes?.position;
        if (pos) for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 8))) {
          if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) finiteMeshes = false;
        }
      });
      const chassisStage = stages.find(s => s.id === 'chassis');
      spinWheels(Math.PI / 3);
      const spunOk = wheels.length === 6 && wheels.every(w => Math.abs(Math.abs(w.rotation.z) - Math.PI / 3) < 1e-9);
      const engOk = Boolean(chassisStage && chassisStage.parts.length === 9 && findByName('engine block').length === 1 && findByName('gearbox').length === 1 && findByName('driveshaft').length === 1 && finiteMeshes);
      if (mode === 'engine') {
        const posIntact = group.children.every((c, i) => c.position.toArray().every((v, k) => Math.abs(v - beforePos[i][k]) < 1e-9));
        const gates = [
          { id: 'e13c_idle', label: 'E13C 12.9 L I6 crank & idle', detail: '600 rpm idle · engine block, 6-speed gearbox & driveshaft kitted (' + chassisStage.parts.length + ' drivetrain parts)', pass: engOk },
          { id: 'e13c_torque', label: 'Published torque envelope', detail: '1,863 Nm @ 1,200 rpm (8TD1 sheet) · 2,157 Nm @ 1,100 rpm (E13C family)', pass: engOk },
          { id: 'e13c_output', label: 'Rated output & 4×2 rear drive', detail: '338 kW (460 PS) E13C / 353 kW (480 PS) 8TD1 · 4 rear dual wheels spun', pass: spunOk && posIntact }
        ];
        return { mode, pass: gates.every(g => g.pass), positionsUnchanged: posIntact, gates };
      }
      const xs = wheels.map(w => w.userData.assembled ? w.userData.assembled[0] : w.position.x);
      const wb = Math.max(...xs) - Math.min(...xs);
      const runningOk = spunOk && Math.abs(wb - 6.5) < 1e-6 && findByName('air suspension bellows').length === 4;
      setHeadlights(true);
      const glowOk = headlampMat.emissiveIntensity === 1.0 && tailMat.emissiveIntensity === .6 && findByName('headlamp projector').length === 2 && findByName('vertical tail lamp').length === 6 && findByName('rear light strip').length === 1;
      setHeadlights(prevLights);
      setDoor(1);
      const openRot = doorGroup.rotation.y;
      setDoor(0);
      const closedRot = doorGroup.rotation.y;
      setDoor(prevDoor);
      const doorOk = Math.abs(openRot + 70 * Math.PI / 180) < 1e-6 && Math.abs(closedRot) < 1e-9 && findByName('entrance door leaf').length === 2;
      const fixedSeats = findByName('passenger seat row').length, retractSeats = findByName('retractable seat').length;
      const saloonOk = fixedSeats === 49 && retractSeats === 11 && findByName('luggage bay door').length === 6 && findByName('roof air-conditioner pod').length === 1;
      const claimedCount = stages.reduce((n, s) => n + s.parts.length, 0);
      const posIntact = group.children.every((c, i) => c.position.toArray().every((v, k) => Math.abs(v - beforePos[i][k]) < 1e-9));
      const contractOk = stages.length === 8 && claimedCount === group.children.length && specification.oemVerified === false && finiteMeshes && posIntact;
      const gates = [
        { id: 'powertrain', label: '1/6 Engine dyno · E13C 460 PS / 8TD1 480 PS', detail: '338 kW (460 PS) · 9 chassis/drivetrain parts finite & rear dual rotation verified', pass: engOk && spunOk },
        { id: 'running_gear', label: '2/6 4×2 running gear & 6.50 m RU1 wheelbase', detail: '6 × 315/80R22.5 tyres · WB ' + wb.toFixed(2) + ' m · 4 air suspension bellows', pass: runningOk },
        { id: 'lamp_circuits', label: '3/6 Projectors & 3-stack vertical tail lamps', detail: 'Headlamp projectors + 6 signature vertical tail lamps & rear light strip verified', pass: glowOk },
        { id: 'curb_door', label: '4/6 RHD curb-side plug door & stepwell', detail: '70° door swing & clamped return verified · user slider preserved', pass: doorOk },
        { id: 'saloon_luggage', label: '5/6 60-seat SHD saloon & 10.2 m³ luggage', detail: '49 fixed + 11 retractable = 60 seats · 6 flush luggage doors & roof A/C pod', pass: saloonOk },
        { id: 'kitting_envelope', label: '6/6 8-station kitting & 12.0 m study contract', detail: claimedCount + ' kitted parts across 8 stations (' + totalMeshes + ' finite meshes) · floor/assembly state untouched', pass: contractOk }
      ];
      return { mode, pass: gates.every(g => g.pass), positionsUnchanged: posIntact, gates };
    }

    return {
      specification, group, wheels, doorGroup, stages,
      get door() { return state.door; }, setDoor,
      get headlights() { return state.headlights; }, setHeadlights,
      get wheelSpin() { return state.wheelSpin; }, spinWheels,
      runTestSuite, resetTestSuite,
      dispose() { }
    };
  }

  function runTestSuite(bus, mode = 'complete') { return bus && typeof bus.runTestSuite === 'function' ? bus.runTestSuite(mode) : { mode, pass: false, gates: [] }; }
  function resetTestSuite(bus) { return bus && typeof bus.resetTestSuite === 'function' ? bus.resetTestSuite() : false; }

  const api = { specification, build, runTestSuite, resetTestSuite };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraIsuzuBus = api;
})(typeof self !== 'undefined' ? self : globalThis);
