'use strict';
// Sound engine v4 layers — researched physical bounds:
//  * off-road tyre energy (snap-out 200-1000 Hz family + gravel crackle)
//  * creep groan (15-500 Hz, near standstill) and squeal (1-5 kHz, fast)
//  * per-layout combustion order structure (I6 smooth, I4 1st-order
//    imbalance, crossplane V8 bank burble)
//  * brand horn mapping to researched HELLA sets
const assert = require('node:assert/strict');
const A = require('../tools/coach_systems.js');

// --- off-road layer gates on rough surfaces at speed ---------------------
const tarmac = A.mix({ engine: true, rpm: 1400, speed: 20, rough: 0.1, brake: 0, throttle: 1 });
const gravel = A.mix({ engine: true, rpm: 1400, speed: 20, rough: 0.8, brake: 0, throttle: 1 });
assert.equal(tarmac.offroad, 0, 'smooth asphalt produces no off-road layer');
assert.ok(gravel.offroad > 0.02, 'rough surface at speed produces the off-road layer');
assert.equal(A.mix({ engine: true, rpm: 1400, speed: 0, rough: 0.8 }).offroad, 0,
  'standstill produces no tyre noise');

// --- creep groan: only braking near standstill ---------------------------
const groanCreep = A.mix({ engine: true, speed: 1.2, brake: 0.5, throttle: 0 });
const groanFast = A.mix({ engine: true, speed: 25, brake: 0.5, throttle: 0 });
const groanIdle = A.mix({ engine: true, speed: 0, brake: 0.5, throttle: 0 });
assert.ok(groanCreep.groan > 0.02, 'light braking at walking pace = stick-slip groan');
assert.equal(groanFast.groan, 0, 'no groan at cruising speed');
assert.equal(groanIdle.groan, 0, 'no groan at standstill (no stick-slip motion)');

// --- squeal: high-speed braking only ------------------------------------
assert.ok(A.mix({ speed: 22, brake: 0.8, engine: true }).squeal > 0,
  'fast braking carries the 1-5 kHz squeal family');
assert.equal(A.mix({ speed: 4, brake: 0.8, engine: true }).squeal, 0,
  'no squeal at creep speed');

// --- combustion order structure -----------------------------------------
const smooth = A.mix({ rpm: 1500, engine: true, voice: 'om470_i6' });
const four = A.mix({ rpm: 1500, engine: true, voice: 'isuzu_di' });
const v8 = A.mix({ rpm: 1500, engine: true, voice: 'scania_v8' });
assert.ok(Math.abs(smooth.firing - 75) < 1e-9, 'I6 at 1500 rpm fires at 75 Hz (3rd order)');
assert.ok(Math.abs(four.firing - 50) < 1e-9, 'I4 at 1500 rpm fires at 50 Hz (2nd order)');
assert.ok(Math.abs(v8.firing - 100) < 1e-9, 'V8 at 1500 rpm fires at 100 Hz (4th order)');
assert.ok(A.engineLayouts.i6.half < A.engineLayouts.v8cross.half,
  'inline six is smooth (weak half orders); crossplane V8 burbles');
assert.ok(A.engineVoices.scania_v8.layout === 'v8cross');
assert.ok(A.engineVoices.isuzu_di.layout === 'i4');
assert.ok(A.engineVoices.om470_i6.layout === 'i6');
assert.ok(A.engineVoices.mb_m256_i6.layout === 'i6', 'Mercedes six keeps inline-six order structure');

// --- brand horns map to researched sets ---------------------------------
assert.equal(A.hornFor('om470_i6'), 'air');      // CA34 300/350
assert.equal(A.hornFor('garage_om470'), 'air');
assert.equal(A.hornFor('mb_m256_i6'), 'air');
assert.equal(A.hornFor('man_d26'), 'trumpet');   // TE30 410/510
assert.equal(A.hornFor('isuzu_di'), 's92e');     // S92E 300/400
assert.equal(A.hornFor('scania_v8'), 'ca32');    // CA32 370/415
assert.equal(A.hornFor('unknown_engine'), 'disc');
for (const h of A.horns) {
  assert.ok(h.hz.every(f => f >= 250 && f <= 550), h.id + ' in commercial horn range');
  assert.ok(h.level > 0.1 && h.level <= 0.3, h.id + ' level bounded');
}

console.log('PASS: off-road/creep-groan/squeal family gating, per-layout firing orders (2nd/3rd/4th), smooth I6 vs burbling V8 half orders, researched brand horn sets');
