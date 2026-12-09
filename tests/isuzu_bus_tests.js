'use strict';
/* Isuzu Gala modern coach study contract (12 m largest-seater).
 * Deliberate pin bump 2026-12-09: user correction "not that bus — a coach,
 * modern coach" — the study was restyled from utilitarian SHD bus cues to the
 * modern Gala/S'elega coach language (flowing curves, accent pillar from the
 * grille into the side, three vertically aligned tail lamps). Pins updated to
 * the modern coach (E13C 460 PS, WB 6.5 RU1 sheet); the largest-seater claim
 * (60 seats) and the 12 m SHD envelope are unchanged. */
const assert = require('assert');
const fs = require('fs');
const T = require('../tools/web/three.min');
const P = require('../tools/vehicle_parts');
const B = require('../tools/isuzu_bus');

const spec = B.specification;
assert.equal(spec.id, 'isuzu_gala_shd');
assert.equal(spec.oemVerified, false, 'study contract: never claims OEM verification');
assert.equal(spec.visualOnly, true);
assert.ok(spec.power.includes('460 PS'), 'modern E13C 460 PS (338 kW)');
assert.ok(spec.power.includes('480 PS'), '8TD1 option 480 PS (353 kW) labelled');
assert.ok(spec.engine.includes('E13C'), 'modern powertrain');
assert.ok(spec.torque.includes('1,863'), '8TD1 sheet torque kept honest and labelled');
assert.ok(spec.torque.includes('2,157'), 'E13C family truck-tune torque labelled');
assert.ok(spec.transmission.includes('6-speed'), '6-speed manual per Gala sheets, AMT noted as modern');
assert.ok(spec.seats.includes('60'), 'largest-seater claim pinned: 49 + 11 = 60');
assert.equal(spec.lengthMm, 12000);
assert.equal(spec.widthMm, 2490);
assert.equal(spec.heightMm, 3740);
assert.equal(spec.luggageM3, 10.2);
assert.ok(spec.wheelbaseM.includes('6.5'), 'RU1 12 m wheelbase 6.5');
assert.ok(spec.body.includes('flowing coach styling'));
assert.ok(spec.body.includes('front door only'));
assert.equal(typeof B.build, 'function');

const bus = B.build(T, P, {});
const g = bus.group;
function find(root, name) { const out = []; const walk = o => { if (o.name === name) out.push(o); if (o.children) for (const c of o.children) walk(c); }; walk(root); return out; }
function one(root, name) { const list = find(root, name); assert.ok(list.length >= 1, name + ' missing'); return list[0]; }

assert.equal(g.name, 'Isuzu Gala modern coach development');
assert.equal(g.userData.oemVerified, false);
assert.equal(bus.wheels.length, 6, '4x2: steer single + drive duals');
// modern coach identity: flowing surfaces + signature accents
one(g, 'Gala SHD body shell'); one(g, 'Gala rear cap'); one(g, 'Gala nose cap'); one(g, 'Gala lower skirt');
one(g, 'bus windscreen'); one(g, 'roof edge visor');
assert.equal(find(g, 'accent pillar').length, 2, 'signature accent pillar from the grille');
assert.equal(find(g, 'accent side strip').length, 2, 'accent continues along the flank');
one(g, 'front grille accent'); one(g, 'Isuzu bus wordmark');
assert.equal(find(g, 'front lamp cluster').length, 2);
assert.equal(find(g, 'lamp eyebrow').length, 2);
assert.equal(find(g, 'vertical tail lamp').length, 6, 'three vertically aligned tail lamps per corner');
one(g, 'rear light strip'); one(g, 'roof trailing edge');
assert.equal(find(g, 'window pillar').length, 12, 'darkened pillars — wrap-around glazing');
assert.equal(find(g, 'bus window band').length, 2);
assert.equal(find(g, 'shoulder crease').length, 2);
assert.equal(find(g, 'lower accent strip').length, 2);
assert.equal(find(g, 'luggage bay door').length, 6, 'three flush bays per side');
assert.equal(find(g, 'luggage bay handle').length, 6);
assert.equal(find(g, 'wheel arch trim').length, 4);
one(g, 'front bumper'); one(g, 'lower intake');
assert.equal(find(g, 'front fog lamp').length, 2);
one(g, 'rear window'); one(g, 'rear bumper');
one(g, 'roof air-conditioner pod'); one(g, 'roof condenser grille');
assert.equal(find(g, 'roof edge trim').length, 2);
assert.equal(find(g, 'mirror housing').length, 2);
assert.equal(find(g, 'passenger seat row').length, 49, '49 fixed seats per sheet');
assert.equal(find(g, 'retractable seat').length, 11, '11 retractable seats per sheet (49 + 11 = 60)');
assert.equal(find(g, 'entrance door leaf').length, 2);
assert.equal(find(g, 'door window').length, 2);
one(g, 'door step well');
// wheelbase 6.5 m (RU1 12 m sheet)
{
  const xs = bus.wheels.map(w => w.position.x);
  assert.ok(Math.abs((Math.max(...xs) - Math.min(...xs)) - 6.5) < 1e-9, 'WB 6.500 m between axles');
}
// envelope: 12.00 x 2.49 x 3.74 sheet; bumpers/mirrors included
{
  g.updateMatrixWorld(true);
  const bb = new T.Box3().setFromObject(g);
  assert.ok(bb.max.x - bb.min.x >= 11.9 && bb.max.x - bb.min.x <= 12.7, 'length band (12.0 sheet + spoiler/glass corners)');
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

// manufacturing → assembly contract (user: "start with parts manufacturing
// then assemble") — 8 stations in real bus-line order; every top-level part
// claimed exactly once; kitted slots + assembled poses finite and distinct.
{
  assert.ok(Array.isArray(bus.stages) && bus.stages.length === 8, '8 assembly stations');
  assert.deepEqual(bus.stages.map(s => s.id),
    ['chassis', 'axles', 'underfloor', 'shell', 'interior', 'door', 'glazing', 'finish']);
  assert.ok(bus.stages[0].label.includes('Chassis'), 'station 1 = chassis & drivetrain (line order)');
  assert.ok(bus.stages[3].label.includes('Body shell'), 'station 4 = body shell');
  assert.ok(bus.stages[6].label.includes('Glazing'), 'station 7 = glazing');
  const claimed = new Set();
  for (const s of bus.stages) {
    assert.ok(s.parts.length > 0, s.id + ' has parts');
    for (const p of s.parts) {
      assert.ok(!claimed.has(p.uuid), 'part claimed twice: ' + p.name);
      claimed.add(p.uuid);
      assert.ok(p.userData.assembled && p.userData.slot, p.name + ' has poses');
      for (const v of [...p.userData.assembled, ...p.userData.slot]) assert.ok(Number.isFinite(v), p.name + ' pose finite');
      const moved = Math.abs(p.userData.slot[0] - p.userData.assembled[0]) + Math.abs(p.userData.slot[1] - p.userData.assembled[1]) + Math.abs(p.userData.slot[2] - p.userData.assembled[2]);
      assert.ok(moved > 0.5, p.name + ' kitted away from its assembled spot');
    }
  }
  assert.equal(claimed.size, g.children.length, 'every top-level part belongs to a station');
  assert.equal(bus.stages.find(s => s.id === 'chassis').parts.length, 9, 'frame rails 2 + crossmembers 3 + engine + gearbox + driveshaft + tank');
  // accuracy pass 2026-12-09: seat parts now match the sheet claim 49 + 11 = 60
  assert.equal(bus.stages.find(s => s.id === 'interior').parts.length, 63, 'dash + step well + driver + 49 fixed + 11 retractable');
  assert.equal(bus.stages.find(s => s.id === 'door').parts.length, 1, 'door group travels as one unit');
  assert.equal(bus.stages.find(s => s.id === 'glazing').parts.length, 16, 'windscreen + 2 bands + 12 pillars + rear window');
}

// page contract: controls wired, inline scripts parse
const html = fs.readFileSync('tools/isuzu_bus.html', 'utf8');
assert.ok(html.includes('id="doorSlide"'), 'door control present');
assert.ok(html.includes('setDoor'), 'page drives the door');
assert.ok(html.includes('id="lightToggle"'), 'headlight control present');
assert.ok(html.includes('setHeadlights'), 'page drives the lights');
assert.ok(html.includes('AuraIsuzuBus'), 'page loads the study module');
assert.ok(html.includes('id="assembleBtn"'), 'assemble control present');
assert.ok(html.includes('id="resetBtn"'), 'reset-to-parts control present');
assert.ok(html.includes('Parts manufacturing'), 'page leads with parts manufacturing');
assert.ok(html.includes('stages'), 'page walks the assembly stations');
for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script[1]);

console.log('PASS: Isuzu Gala modern coach study — 12.0 x 2.49 x 3.74 largest-seater (60 seats), modern E13C 460 PS contract, coach identity pins (accent pillar + side strip, three vertical tail lamps, flowing surfaces), 6 real wheels on 6.5 m wheelbase, 8-station parts-manufacturing→assembly contract (real bus-line order, every part kitted + claimed), door/light interactions and page wiring');
