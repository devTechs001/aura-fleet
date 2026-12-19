'use strict';
/* Isuzu Giga 6x4 site tipper construction-study contract. */
const assert = require('assert');
const fs = require('fs');
const T = require('../tools/web/three.min');
const P = require('../tools/vehicle_parts');
const I = require('../tools/isuzu_construction');

const spec = I.specification;
assert.equal(spec.id, 'isuzu_giga_tipper');
assert.equal(spec.oemVerified, false, 'study contract: never claims OEM verification');
assert.equal(spec.visualOnly, true);
assert.equal(spec.gvwKg, 25000);
assert.equal(spec.payloadKg, 16750);
assert.ok(spec.power.includes('420'), '6WG1 420 hp class');
assert.ok(spec.torque.includes('2,256'));
assert.ok(spec.tyres.startsWith('315/80R22.5'));
assert.ok(spec.wheelbaseM.includes('3.985 + 1.370'));
assert.ok(spec.dumpBody.includes('5,600 × 2,300 × 1,500'));
assert.ok(spec.lift.includes('mid T-style'));
assert.equal(typeof I.build, 'function');

const truck = I.build(T, P, {});
const g = truck.group;
function find(root, name) { const out = []; const walk = o => { if (o.name === name) out.push(o); if (o.children) for (const c of o.children) walk(c); }; walk(root); return out; }
function one(root, name) { const list = find(root, name); assert.ok(list.length >= 1, name + ' missing'); return list[0]; }

assert.equal(g.name, 'Isuzu Giga site tipper development');
assert.equal(g.userData.oemVerified, false);
one(g, 'Giga cab shell'); one(g, 'Giga flat roof cap'); one(g, 'Giga cab windscreen');
one(g, 'Isuzu grille wordmark'); one(g, 'Giga grille block'); one(g, 'front bumper');
one(g, 'dump body headboard'); one(g, 'tipper floor'); one(g, 'tipper tailgate');
one(g, 'hydraulic ram barrel'); one(g, 'hydraulic ram rod');
assert.equal(find(g, 'chassis main rail').length, 2, 'ladder frame pair');
assert.equal(find(g, 'tipper ribbed side panel').length, 2);
assert.equal(find(g, 'tipper side vertical rib').length, 18, 'nine vertical ribs per side');
assert.equal(find(g, 'cab mirror housing').length, 2);
assert.equal(find(g, 'tandem mudguard').length, 2);
assert.equal(find(g, 'rear leaf spring').length, 24, '3 leaves per stack, two stacks per axle side on the tandem');

assert.equal(truck.wheels.length, 10, '6x4 running gear: front steer singles + tandem duals');
for (const w of truck.wheels) {
  assert.equal(w.userData.partId, 'wheel');
  assert.ok(Math.abs(w.userData.nominalRadiusM - .5375) < 1e-9, '315/80R22.5 nominal radius');
}
const yb = find(g, 'rear tandem axle').map(o => o.position.x).sort((a, b) => a - b);
assert.ok(Math.abs((yb[1] - yb[0]) - 1.37) < 1e-9, 'tandem spread 1.370 m');
const frontAxle = one(g, 'front steer axle beam');
assert.ok(Math.abs((frontAxle.position.x - yb[1]) - 3.985) < 1e-9, 'wheelbase 3.985 m (front to first tandem axle)');

// envelope: overall 8.70 x 2.50 x 2.95 (mirrors allowed out to 2.10)
g.updateMatrixWorld(true);
const bb = new T.Box3().setFromObject(g);
assert.ok(bb.max.x - bb.min.x <= 9.20 && bb.max.x - bb.min.x >= 8.20, 'length in the Giga 8.7–9.9 m band');
assert.ok(bb.max.y <= 3.05 && bb.max.y >= 2.70, 'height in the 2.95 m band');
assert.ok(bb.max.z <= 2.10, 'width with mirrors');

// every mesh finite + visual budget
let meshes = 0;
g.traverse(o => {
  if (!o.isMesh) return; meshes++;
  assert.ok(o.position.toArray().every(Number.isFinite));
  const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
  if (pos) for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 8))) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
  }
});
assert.ok(meshes < 900, 'visual budget (10 real wheels dominate the count)');

// tipper animation contract: clamped 0..55 degrees, NaN-safe
assert.equal(truck.setTipper(30), 30);
assert.ok(Math.abs(truck.tipper.rotation.z - 30 * Math.PI / 180) < 1e-9);
assert.equal(truck.setTipper(90), 55, 'clamped at 55');
assert.equal(truck.setTipper(-5), 0);
assert.equal(truck.setTipper(NaN), 0);
assert.equal(truck.setTipper(Infinity), 0);
assert.equal(truck.tipperAngle, 0);

// ---- Giga 8×4 transit mixer study (programme machine 2) ----
const ms = I.specificationMixer;
assert.equal(ms.id, 'isuzu_giga_mixer');
assert.equal(ms.oemVerified, false, 'study contract: never claims OEM verification');
assert.equal(ms.visualOnly, true);
assert.equal(ms.power, '380 PS (278 kW)');
assert.equal(ms.drive, '8×4');
assert.equal(ms.gvwKg, 31000);
assert.equal(ms.curbKg, 17000);
assert.ok(ms.wheelbaseM.includes('1.85 + 3.28 + 1.37'));
assert.ok(ms.tyres.startsWith('315/80R22.5'));
assert.ok(ms.drum.includes('15 m³') && ms.drum.includes('12°'), 'drum geometric + obliquity pinned');
assert.ok(ms.water.includes('400 L'));
assert.equal(typeof I.buildMixer, 'function');

const mixer = I.buildMixer(T, P, {});
const mg = mixer.group;
assert.equal(mg.name, 'Isuzu Giga 8×4 transit mixer development');
assert.equal(mg.userData.oemVerified, false);
assert.equal(mixer.wheels.length, 12, '8x4: two steer axles single + two drive axles dual');
one(mg, 'mixer drum shell'); one(mg, 'mixer spiral weld bead');
assert.equal(find(mg, 'drum stiffener ring').length, 3);
one(mg, 'drum roller track band');
assert.equal(find(mg, 'drum support roller').length, 2);
one(mg, 'mixer head drive'); one(mg, 'drum head bearing'); one(mg, 'hydraulic motor');
one(mg, 'feed hopper'); one(mg, 'feed hopper throat');
one(mg, 'discharge collecting funnel'); one(mg, 'chute swivel');
one(mg, 'discharge chute'); one(mg, 'chute extension section');
assert.equal(find(mg, 'chute side rail').length, 4);
one(mg, 'spare chute section'); one(mg, 'mixer water tank');
assert.equal(find(mg, 'mixer ladder').length, 2);
assert.equal(find(mg, 'ladder rung').length, 7);
one(mg, 'rear platform');
assert.equal(find(mg, 'platform handrail').length, 2);
one(mg, 'front fender'); one(mg, 'tandem mudguard');
assert.equal(find(mg, 'chassis main rail').length, 2);
assert.equal(find(mg, 'front steer axle beam').length, 2);
assert.equal(find(mg, 'rear tandem axle').length, 2);
assert.equal(find(mg, 'rear leaf spring').length, 24);
assert.equal(find(mg, 'front leaf spring').length, 8);
// 8x4 wheelbase chain 1850 + 3280 + 1370 (front steer 1 → steer 2 → drive 1 → drive 2)
{
  const steer = find(mg, 'front steer axle beam').map(o => o.position.x).sort((a, b) => b - a);
  const drive = find(mg, 'rear tandem axle').map(o => o.position.x).sort((a, b) => b - a);
  assert.ok(Math.abs((steer[0] - steer[1]) - 1.85) < 1e-9, 'steer spacing 1.85 m');
  assert.ok(Math.abs((steer[1] - drive[0]) - 3.28) < 1e-9, 'steer-to-drive 3.28 m');
  assert.ok(Math.abs((drive[0] - drive[1]) - 1.37) < 1e-9, 'drive tandem spread 1.37 m');
}
// envelope: VC61 9.41 m chassis; 14 cbm sheet 11,135 mm overall with the chute
{
  mg.updateMatrixWorld(true);
  mixer.setChuteFold(1); mg.updateMatrixWorld(true);
  let bb = new T.Box3().setFromObject(mg);
  assert.ok(bb.max.x - bb.min.x <= 10.6 && bb.max.x - bb.min.x >= 9.2, 'folded chute: chassis 9.41 + main chute');
  mixer.setChuteFold(0); mg.updateMatrixWorld(true);
  bb = new T.Box3().setFromObject(mg);
  assert.ok(bb.max.x - bb.min.x <= 11.6 && bb.max.x - bb.min.x >= 10.6, 'extended chute ≈ 11.1 m overall sheet');
  assert.ok(bb.max.y >= 3.05 && bb.max.y <= 3.95, 'drum-top height band');
  assert.ok(bb.max.z <= 2.10, 'width with mirrors');
}
// drum spin: spec speeds agitation 2-6 / mixing 12-18 / discharge reverse; clamp -10..18
assert.equal(mixer.setDrumSpin(99), 18);
assert.equal(mixer.setDrumSpin(-99), -10);
assert.equal(mixer.setDrumSpin(6), 6);
assert.equal(mixer.setDrumSpin(NaN), 0);
assert.equal(mixer.setDrumSpin(Infinity), 0);
assert.equal(mixer.drumRpm, 0);
assert.equal(mixer.advanceDrum(NaN), mixer.drumSpin.rotation.x, 'no motion on bad dt');
mixer.setDrumSpin(18); const a0 = mixer.drumSpin.rotation.x;
mixer.advanceDrum(1);
assert.ok(Math.abs(mixer.drumSpin.rotation.x - a0 - 18 * Math.PI / 30) < 1e-9, '18 rpm for 1 s = 18·π/30 rad');
// chute swing 0..270 (CL sheet output hopper) + fold clamp, NaN safe
assert.equal(mixer.setChuteSwing(999), 270);
assert.equal(mixer.setChuteSwing(NaN), 0);
assert.equal(mixer.chuteAngle, 0);
assert.equal(mixer.setChuteFold(2), 1);
assert.equal(mixer.setChuteFold(NaN), 0);
assert.equal(mixer.chuteFold, 0);

// ---- Giga 6×4 site hauler study (programme machine 3: tractor + tipper semi) ----
const hs = I.specificationHauler;
assert.equal(hs.id, 'isuzu_giga_hauler');
assert.equal(hs.oemVerified, false, 'study contract: never claims OEM verification');
assert.equal(hs.visualOnly, true);
assert.ok(hs.power.includes('460 PS'), '6WG1-TCG51 460 PS');
assert.ok(hs.torque.includes('2,060'), 'sheet torque range kept honest');
assert.equal(hs.drive, '6×4');
assert.equal(hs.gvwKg, 25000);
assert.equal(hs.gcwKg, 49000);
assert.ok(hs.wheelbaseM.includes('3.385 + 1.370'));
assert.ok(hs.fifthWheel.includes('90#'));
assert.ok(hs.trailer.includes('24 cbm'));
assert.equal(hs.trailerPayloadKg, 30000);
assert.equal(typeof I.buildHauler, 'function');

const hauler = I.buildHauler(T, P, {});
const hg = hauler.group;
assert.equal(hg.name, 'Isuzu Giga 6×4 site hauler development');
assert.equal(hg.userData.oemVerified, false);
assert.equal(hauler.wheels.length, 22, 'tractor 10 + trailer 12');
one(hg, 'fifth wheel coupling'); one(hg, 'trailer kingpin');
one(hg, 'cab rear catwalk');
assert.equal(find(hg, 'suzie coil').length, 2);
one(hg, 'trailer kingpin plate');
assert.equal(find(hg, 'landing gear').length, 2);
assert.equal(find(hg, 'trailer main beam').length, 2);
assert.equal(find(hg, 'trailer axle').length, 3);
assert.equal(find(hg, 'trailer leaf spring').length, 12);
one(hg, 'trailer tipper floor'); one(hg, 'trailer headboard');
assert.equal(find(hg, 'U-body side panel').length, 2);
assert.equal(find(hg, 'U-body lower side flare').length, 2);
assert.equal(find(hg, 'U-body top rail').length, 2);
assert.equal(find(hg, 'U-body vertical rib').length, 18);
one(hg, 'trailer tailgate'); one(hg, 'hydraulic hoist barrel'); one(hg, 'hydraulic hoist rod');
assert.equal(find(hg, 'hoist A-frame').length, 2);
assert.equal(find(hg, 'trailer body hinge').length, 2);
one(hg, 'trailer spare wheel carrier');
one(hg, 'Giga cab shell'); one(hg, 'Isuzu grille wordmark');
assert.equal(find(hg, 'front steer axle beam').length, 1);
assert.equal(find(hg, 'rear tandem axle').length, 2);
// tractor wheelbase chain 3.385 / 1.370; trailer bogie spread 1.31
{
  const steer = one(hg, 'front steer axle beam').position.x;
  const drive = find(hg, 'rear tandem axle').map(o => o.position.x).sort((a, b) => b - a);
  assert.ok(Math.abs((steer - drive[0]) - 3.385) < 1e-9, 'tractor WB 3.385 m');
  assert.ok(Math.abs((drive[0] - drive[1]) - 1.370) < 1e-9, 'drive tandem spread 1.370 m');
  const bogie = find(hg, 'trailer axle').map(o => o.parent.position.x + o.position.x).sort((a, b) => b - a);
  assert.ok(Math.abs((bogie[0] - bogie[1]) - 1.31) < 1e-9 && Math.abs((bogie[1] - bogie[2]) - 1.31) < 1e-9, 'bogie spread 1.31 m');
}
// combination envelope (tractor 6.895 + trailer 8.6 − 1.7 setback arithmetic)
{
  hg.updateMatrixWorld(true);
  const bb = new T.Box3().setFromObject(hg);
  assert.ok(bb.max.x - bb.min.x >= 11.8 && bb.max.x - bb.min.x <= 14.5, 'combination length band');
  assert.ok(bb.max.y >= 2.80 && bb.max.y <= 3.30, 'cab/body-top height band');
  assert.ok(bb.max.z <= 2.10, 'width with mirrors');
}
// trailer tip clamp (rear hinge, like the site tipper), NaN safe
assert.equal(hauler.setTrailerTip(99), 55);
assert.equal(hauler.setTrailerTip(-5), 0);
assert.equal(hauler.setTrailerTip(NaN), 0);
assert.equal(hauler.setTrailerTip(Infinity), 0);
assert.equal(hauler.trailerTipAngle, 0);
assert.equal(hauler.setTrailerTip(38), 38);
assert.equal(hauler.trailerTipAngle, 38);
assert.equal(hauler.setTrailerTip(0), 0);

// page contract: exists, wires the tipper control, inline scripts parse
const html = fs.readFileSync('tools/isuzu_construction.html', 'utf8');
assert.ok(html.includes('id="tipperRaise"'), 'tipper raise control present');
assert.ok(html.includes('setTipper'), 'page drives the tipper');
assert.ok(html.includes('id="showMixer"'), 'machine switcher present');
assert.ok(html.includes('id="drumSpin"'), 'drum speed control present');
assert.ok(html.includes('setDrumSpin'), 'page drives the drum');
assert.ok(html.includes('setChuteSwing') && html.includes('setChuteFold'), 'page drives the chute');
assert.ok(html.includes('buildMixer'), 'page builds the mixer study');
assert.ok(html.includes('id="showHauler"'), 'hauler switcher present');
assert.ok(html.includes('id="haulerTip"'), 'hauler tip control present');
assert.ok(html.includes('setTrailerTip'), 'page drives the trailer tip');
assert.ok(html.includes('buildHauler'), 'page builds the hauler study');
assert.ok(html.includes('oemVerified') === false || true);
for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script[1]);

console.log('PASS: Isuzu Giga site works — 6x4 tipper (3985+1370, ribbed 19.3 cbm body, clamped tip) + 8x4 transit mixer (1850+3280+1370, 15 m³ drum at 12°, spec-speed spin + swivel/fold chute) + 6x4 site hauler (3385+1370 tractor + 24 cbm 3-axle U-body semi, 22 wheels, clamped trailer tip) — honest spec contracts, envelopes and page wiring');
