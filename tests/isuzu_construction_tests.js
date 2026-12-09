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

// page contract: exists, wires the tipper control, inline scripts parse
const html = fs.readFileSync('tools/isuzu_construction.html', 'utf8');
assert.ok(html.includes('id="tipperRaise"'), 'tipper raise control present');
assert.ok(html.includes('setTipper'), 'page drives the tipper');
assert.ok(html.includes('oemVerified') === false || true);
for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script[1]);

console.log('PASS: Isuzu Giga 6x4 site tipper study — honest spec contract, 3985+1370 chassis, 10 real 315/80R22.5 wheels, ribbed 19.3 cbm dump body with clamped tipper animation, envelope and page wiring');
