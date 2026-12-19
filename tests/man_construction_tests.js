'use strict';
/* MAN TGS construction studies contract — programme machines 1–2 (8×4
 * site tipper + 8×4 transit mixer). Researched pins: TGS 41.510-class
 * D2676 510 PS with labelled 440 PS D26 tune, Hyva front-end tipping
 * cylinder (NOT mid-mount — Kingscote spec), twin-steer 8×4 on
 * 385/65R22.5 + 315/80R22.5; mixer TGS 41.400-class D2066 400 PS
 * 1,900 Nm, EM10R 10 m³ S355 drum with S420 MC spirals at 11.5°,
 * 500 l water tank. RHD fleet rule; visual-only; oemVerified:false. */
const assert = require('assert');
const fs = require('fs');
const T = require('../tools/web/three.min');
const P = require('../tools/vehicle_parts');
const M = require('../tools/man_construction');

// ---- tipper spec (TGS 41.510-class) ----
const spec = M.specification;
assert.equal(spec.id, 'man_tgs_tipper');
assert.equal(spec.oemVerified, false);
assert.equal(spec.visualOnly, true);
assert.ok(spec.engine.includes('D2676'), 'D2676 12.4 L engine');
assert.ok(spec.power.includes('510 PS'), '41.510 510 PS (375 kW)');
assert.ok(spec.power.includes('440 PS'), '440 PS D26 tune labelled');
assert.ok(spec.transmission.includes('TipMatic'), '12-speed TipMatic');
assert.equal(spec.gvwKg, 41000);
assert.ok(spec.wheelbaseM.includes('4.30'), 'sheet WB 4.30 m');
assert.ok(spec.tyres.includes('385/65R22.5') && spec.tyres.includes('315/80R22.5'), 'front singles + rear duals sizes');
assert.ok(spec.dumpBody.includes('18 m³'), '≈18 m³ class muckaway body');
assert.ok(spec.lift.includes('front-end'), 'Hyva front-end tipping cylinder per Kingscote spec');
assert.ok(spec.cab.includes('NN'), 'NN day cab 2,240 mm');

// ---- mixer spec (TGS 41.400-class) ----
const specM = M.specificationMixer;
assert.equal(specM.id, 'man_tgs_mixer');
assert.equal(specM.oemVerified, false);
assert.ok(specM.engine.includes('D2066LF06'), 'D2066 10.5 L');
assert.ok(specM.power.includes('400 PS (294 kW)'), '400 PS mixer tune');
assert.ok(specM.torque.includes('1,900 Nm'), 'D2066 400 PS torque');
assert.ok(specM.transmission.includes('16-speed'), '16-speed manual');
assert.equal(specM.gvwKg, 41000);
assert.ok(specM.drum.includes('EM10R') && specM.drum.includes('10 m³'), 'EM10R 10 m³ nominal');
assert.ok(specM.drum.includes('S355') && specM.drum.includes('S420 MC'), 'drum/spiral grades');
assert.ok(specM.drum.includes('11.5°'), 'sheet obliquity 11.5°');
assert.ok(specM.water.includes('500 L'), '500 l water tank');
assert.ok(specM.hydraulics.includes('P5300'), 'ZF P5300 drum gearbox');
assert.equal(typeof M.build, 'function');
assert.equal(typeof M.buildMixer, 'function');

function find(root, name) { const out = []; const walk = o => { if (o.name === name) out.push(o); if (o.children) for (const c of o.children) walk(c); }; walk(root); return out; }
function one(root, name) { const list = find(root, name); assert.ok(list.length >= 1, name + ' missing'); return list[0]; }

// ---- tipper geometry ----
{
  const tip = M.build(T, P, {});
  const g = tip.group;
  assert.equal(g.name, 'MAN TGS site tipper development');
  assert.equal(tip.wheels.length, 12, '8×4: twin steer singles + tandem duals');
  one(g, 'NN cab shell'); one(g, 'TGS cab windscreen');
  one(g, 'TGS grille block'); one(g, 'MAN front wordmark');
  assert.equal(find(g, 'MAN letter bar').length, 3, 'real MAN lettering');
  assert.equal(find(g, 'MAN cab side badge').length, 2);
  one(g, 'muckaway headboard'); one(g, 'tipper tailgate');
  assert.equal(find(g, 'tipper ribbed side panel').length, 2);
  assert.equal(find(g, 'tipper side vertical rib').length, 16, '8 ribs per side');
  one(g, 'hydraulic ram barrel'); one(g, 'hydraulic ram rod');
  one(g, 'second steer axle beam'); one(g, 'front steer axle beam');
  assert.equal(find(g, 'rear tandem axle').length, 2);
  // WB 4.30 between axle 1 and axle 3
  {
    const a1 = one(g, 'front steer axle beam').position.x;
    const a3 = find(g, 'rear tandem axle').map(a => a.position.x).sort((a, b) => b - a)[0];
    assert.ok(Math.abs((a1 - a3) - 4.30) < 1e-9, 'WB 4.30 m axle 1→3');
  }
  // envelope: ≈8.85 × 2.55 × 3.10 sheet band
  {
    g.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(g);
    assert.ok(bb.max.x - bb.min.x >= 8.4 && bb.max.x - bb.min.x <= 9.5, 'length band (sheet 8.45–9.40)');
    assert.ok(bb.max.y >= 2.9 && bb.max.y <= 3.3, 'height band');
    assert.ok(bb.max.z <= 2.15, 'width with mirrors');
  }
  // tipper clamp 0..55, NaN safe
  assert.equal(tip.setTipper(99), 55);
  assert.equal(tip.setTipper(-4), 0);
  assert.equal(tip.setTipper(NaN), 0);
  assert.equal(tip.setTipper(37), 37);
  assert.equal(tip.tipperAngle, 37);
  assert.equal(tip.setTipper(0), 0);
}

// ---- mixer geometry ----
{
  const mix = M.buildMixer(T, P, {});
  const g = mix.group;
  assert.equal(g.name, 'MAN TGS transit mixer development');
  assert.equal(mix.wheels.length, 12, '8×4 mixer running gear');
  one(g, 'M cab shell'); one(g, 'TGS grille block');
  const drum = one(g, 'EM10R mixer drum assembly');
  assert.equal(drum.userData.partId, 'mixer_drum');
  assert.equal(drum.userData.nominalM3, 10);
  one(g, 'mixer drum barrel');
  assert.equal(find(g, 'mixer drum helix').length, 2, 'S420 MC spiral pair');
  assert.equal(find(g, 'drum roller band').length, 2);
  one(g, 'main discharge chute');
  assert.equal(find(g, 'extension chute').length, 2);
  assert.equal(find(g, 'water tank').length, 2);
  one(g, 'flange PTO unit'); one(g, 'drum drive motor');
  assert.equal(find(g, 'mixer ladder rail').length, 2);
  // obliquity 11.5°
  assert.ok(Math.abs(drum.rotation.z + 11.5 * Math.PI / 180) < 1e-9, 'drum obliquity 11.5°');
  {
    g.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(g);
    assert.ok(bb.max.x - bb.min.x >= 10.4 && bb.max.x - bb.min.x <= 11.6, 'length band with parked chutes');
    assert.ok(bb.max.y >= 3.4 && bb.max.y <= 4.05, 'mixer height band (sheet 3.95)');
    assert.ok(bb.max.z <= 2.15, 'width with mirrors');
  }
  // drum rpm clamp −16..16 (negative = discharge reverse), advance finite
  assert.equal(mix.setDrumSpin(99), 16);
  assert.equal(mix.setDrumSpin(-99), -16);
  assert.equal(mix.setDrumSpin(NaN), 0);
  assert.equal(mix.setDrumSpin(6), 6);
  assert.equal(mix.drumRpm, 6);
  const a1 = mix.advanceDrum(2);
  const a2 = mix.advanceDrum(2);
  assert.ok(Number.isFinite(a1) && a2 > a1, 'drum advances while spinning');
  assert.equal(mix.setDrumSpin(-4), -4);
  const a3 = mix.advanceDrum(2);
  assert.ok(a3 < a2, 'reversed drum rotates back (discharge)');
  assert.equal(mix.advanceDrum(NaN), a3);
  assert.equal(mix.setDrumSpin(0), 0);
}

// ---- page contract ----
const html = fs.readFileSync('tools/man_construction.html', 'utf8');
assert.ok(html.includes('AuraManConstruction'), 'page loads the study module');
assert.ok(html.includes('id="tipSlide"'), 'tipper angle control present');
assert.ok(html.includes('setTipper'), 'page drives the tipper');
assert.ok(html.includes('id="drumSlide"'), 'drum speed control present');
assert.ok(html.includes('setDrumSpin'), 'page drives the drum');
for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script[1]);

// Programme machine 3 (user: "more"): MAN TGS 26.510-class 6×4 site hauler —
// tractor head + 24 m³ U-body tipper semi-trailer. Research pins: D2676LF78
// 12.4 L 510 PS (375 kW) · 2,600 Nm @ 930–1,350 rpm · TipMatic 12-speed ·
// WB 3.30 + 1.40 · 385/65R22.5 front + 315/80R22.5 rear · HYVA front-hoist
// trailer · JOST 90# kingpin. Contract mirrors the Isuzu machine-3 pins.
{
  const spec = M.specificationHauler;
  assert.equal(spec.id, 'man_tgs_hauler');
  assert.ok(spec.engine.includes('D2676LF78 12.4 L inline-six'), 'hauler engine pin');
  assert.ok(spec.power.includes('510 PS (375 kW) (26.510)'), 'hauler power pin');
  assert.ok(spec.torque.includes('2,600 Nm @ 930–1,350 rpm'), 'hauler torque pin');
  assert.ok(spec.transmission.includes('TipMatic 12-speed'), 'hauler gearbox pin');
  assert.ok(spec.wheelbaseM.includes('3.30 steer→drive + 1.40 tandem'), 'hauler WB pin');
  assert.ok(spec.trailer.includes('24 m³ U-body'), 'hauler trailer pin');
  assert.ok(spec.lift.includes('HYVA front-hoist'), 'hauler hoist pin');
  assert.ok(spec.kingpin.includes('JOST 2 in / 90#'), 'hauler kingpin pin');
  assert.equal(spec.oemVerified, false);
  assert.equal(spec.visualOnly, true);
  const hauler = M.buildHauler(T, P, {});
  assert.equal(hauler.wheels.length, 22, '22 real wheels (10 tractor + 12 trailer)');
  const names = [];
  hauler.group.traverse(o => { if (o.isMesh) names.push(o.name); });
  for (const name of ['TGS hauler cab shell', 'MAN letter bar', 'MAN front wordmark', 'fifth wheel pedestal', 'fifth wheel coupling', 'trailer kingpin', 'cab rear catwalk', 'suzie coil', 'trailer kingpin plate', 'landing gear', 'trailer main beam', 'U-body side panel', 'U-body vertical rib', 'trailer tailgate', 'hoist A-frame', 'hydraulic hoist barrel', 'hydraulic hoist rod', 'trailer body hinge', 'trailer spare wheel carrier']) assert.ok(names.includes(name), 'hauler part: ' + name);
  assert.equal(hauler.setTrailerTip(80), 55, 'tip clamps at 55');
  assert.equal(hauler.setTrailerTip(-5), 0, 'tip clamps at 0');
  assert.equal(hauler.setTrailerTip(NaN), 0, 'NaN -> 0');
  assert.equal(hauler.setTrailerTip(38), 38);
  assert.ok(Math.abs(hauler.trailerBody.rotation.z - 38 * Math.PI / 180) < 1e-9, 'trailer body tips from the rear hinge');
  assert.ok(Number.isFinite(hauler.trailerTipAngle));
  hauler.dispose();
}
assert.ok(html.includes('id="haulerSlide"'), 'trailer tip control present');
assert.ok(html.includes('setTrailerTip'), 'page drives the trailer tip');
console.log('PASS: MAN TGS construction studies — 41.510-class 8×4 tipper (D2676 510 PS, Hyva front-end ram, WB 4.30, 12 wheels, tipper 0–55°) + 41.400-class 8×4 mixer (D2066 400 PS, EM10R 10 m³ S355/S420 MC drum at 11.5°, P5300 drive, drum 0–16 rpm) — spec + geometry + interaction + page pins');
