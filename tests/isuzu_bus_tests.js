'use strict';
/* Isuzu Gala SHD 12 m largest-seater bus study contract (tough-look brief). */
const assert = require('assert');
const fs = require('fs');
const T = require('../tools/web/three.min');
const P = require('../tools/vehicle_parts');
const B = require('../tools/isuzu_bus');

const spec = B.specification;
assert.equal(spec.id, 'isuzu_gala_shd');
assert.equal(spec.oemVerified, false, 'study contract: never claims OEM verification');
assert.equal(spec.visualOnly, true);
assert.ok(spec.power.includes('480 PS'), '8TD1 V8 480 PS');
assert.ok(spec.torque.includes('1,863'));
assert.ok(spec.seats.includes('60'), 'largest-seater claim pinned: 49 + 11 = 60');
assert.equal(spec.lengthMm, 12000);
assert.equal(spec.widthMm, 2490);
assert.equal(spec.heightMm, 3740);
assert.equal(spec.luggageM3, 10.2);
assert.ok(spec.wheelbaseM.includes('6.0'));
assert.ok(spec.body.includes('front door only'));
assert.equal(typeof B.build, 'function');

const bus = B.build(T, P, {});
const g = bus.group;
function find(root, name) { const out = []; const walk = o => { if (o.name === name) out.push(o); if (o.children) for (const c of o.children) walk(c); }; walk(root); return out; }
function one(root, name) { const list = find(root, name); assert.ok(list.length >= 1, name + ' missing'); return list[0]; }

assert.equal(g.name, 'Isuzu Gala SHD bus development');
assert.equal(g.userData.oemVerified, false);
assert.equal(bus.wheels.length, 6, '4x2: steer single + drive duals');
one(g, 'Gala SHD body shell'); one(g, 'Gala rear cap'); one(g, 'Gala lower skirt');
one(g, 'bus windscreen'); one(g, 'destination display');
one(g, 'Isuzu bus wordmark');
assert.equal(find(g, 'windscreen pillar').length, 2);
assert.equal(find(g, 'window pillar').length, 12, 'six bays per side');
assert.equal(find(g, 'bus window band').length, 2);
assert.equal(find(g, 'rub rail').length, 2);
assert.equal(find(g, 'rub rail lower').length, 2);
assert.equal(find(g, 'luggage bay door').length, 6, 'three bays per side');
assert.equal(find(g, 'luggage bay latch bar').length, 6);
assert.equal(find(g, 'wheel arch flare').length, 4);
one(g, 'front bumper'); one(g, 'stone guard valance');
one(g, 'headlamp cluster'); one(g, 'front fog lamp');
one(g, 'engine cover grille');
assert.equal(find(g, 'engine cover slat').length, 6);
one(g, 'rear window'); one(g, 'rear bumper'); one(g, 'rear light cluster');
one(g, 'roof air-conditioner pod'); one(g, 'roof gutter rail');
assert.equal(find(g, 'mirror housing').length, 2);
assert.equal(find(g, 'entrance door leaf').length, 2);
assert.equal(find(g, 'door window').length, 2);
one(g, 'door step well');
// wheelbase 6.0 m (front steer to drive)
{
  const front = one(g, 'wheel arch flare'); // geometry-level check via wheel positions
  const xs = bus.wheels.map(w => w.position.x);
  assert.ok(Math.abs((Math.max(...xs) - Math.min(...xs)) - 6.0) < 1e-9, 'WB 6.000 m between axles');
}
// envelope: 12.00 x 2.49 x 3.74 sheet; mirrors and bumpers included
{
  g.updateMatrixWorld(true);
  const bb = new T.Box3().setFromObject(g);
  assert.ok(bb.max.x - bb.min.x >= 11.9 && bb.max.x - bb.min.x <= 12.4, 'length band (bumpers/lamps)');
  assert.ok(bb.max.y >= 3.55 && bb.max.y <= 3.85, 'SHD height band');
  assert.ok(bb.max.z <= 1.85, 'width with mirrors');
}
// door clamp 0..1, NaN safe; headlight toggle
assert.equal(bus.setDoor(9), 1);
assert.equal(bus.setDoor(-3), 0);
assert.equal(bus.setDoor(NaN), 0);
assert.equal(bus.setDoor(Infinity), 0);
assert.equal(bus.door, 0);
assert.equal(bus.setDoor(.6), .6);
assert.equal(bus.door, .6);
assert.equal(bus.setDoor(0), 0);
assert.equal(bus.setHeadlights(true), true);
assert.equal(bus.headlights, true);
assert.equal(bus.setHeadlights(0), false);
assert.equal(bus.headlights, false);

// page contract: controls wired, inline scripts parse
const html = fs.readFileSync('tools/isuzu_bus.html', 'utf8');
assert.ok(html.includes('id="doorSlide"'), 'door control present');
assert.ok(html.includes('setDoor'), 'page drives the door');
assert.ok(html.includes('id="lightToggle"'), 'headlight control present');
assert.ok(html.includes('setHeadlights'), 'page drives the lights');
assert.ok(html.includes('AuraIsuzuBus'), 'page loads the study module');
for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script[1]);

console.log('PASS: Isuzu Gala SHD bus study — 12.0 x 2.49 x 3.74 largest-seater (60 seats), 8TD1 V8 480 PS contract, tough-look body pins (pillars, rub rails, arch flares, engine louvres), 6 real wheels on 6.0 m wheelbase, door/light interactions and page wiring');
