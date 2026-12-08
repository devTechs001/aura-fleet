'use strict';
// Sound engine v3 (per-vehicle identities): pure mapping layer tests —
// voice table shape, cylinder-aware firing rates, per-vehicle strengths,
// the overrun (deceleration) layer and the /state snapshot mapping.
// Rendering behaviour is covered by coach_sound_browser_smoke.cjs.
const assert = require('node:assert/strict');
const A = require('../tools/coach_systems.js');

// --- voice table: every identity is complete and distinct -----------------
const ids = Object.keys(A.engineVoices);
assert.ok(ids.length >= 11, 'expected the full engine voice table');
const seen = new Set();
for (const id of ids) {
  const v = A.engineVoices[id];
  assert.ok(v.cyl >= 4 && v.cyl <= 12, id + ' cylinder count');
  assert.ok(v.level > 0.3 && v.level <= 1, id + ' strength bounded');
  assert.ok(v.tone > 0.5 && v.tone < 2, id + ' tone bounded');
  assert.ok(v.clatter >= 0 && v.clatter < 0.5, id + ' clatter bounded');
  const key = [v.cyl, v.sub, v.tone, v.level, v.clatter].join('|');
  assert.ok(!seen.has(key), id + ' must not duplicate another voice');
  seen.add(key);
}
// Every engineVoice id the vehicle JSONs use must resolve to a real voice.
for (const id of ['om470_i6', 'garage_om470', 'man_d26', 'volvo_d11',
                  'scania_dc13', 'scania_v8', 'isuzu_di', 'vintage_om352',
                  'amg_m177_v8', 'mb_m256_i6', 'cummins_isl']) {
  assert.equal(A.voiceFor({ voice: id }), A.engineVoices[id],
    'fleet id ' + id + ' must map to its voice');
}
assert.ok(A.engineVoices.scania_v8.cyl === 8 && A.engineVoices.scania_v8.sub > 0,
  'V8 identities carry the crossplane rumble');
assert.ok(A.engineVoices.isuzu_di.level < A.engineVoices.scania_v8.level,
  'voices differ in strength (small diesel vs V8)');

// --- voiceFor: named ids resolve; unknown falls back by cylinder count ----
assert.equal(A.voiceFor({ voice: 'man_d26' }), A.engineVoices.man_d26);
const v8 = A.voiceFor({ cyl: 8 });
assert.equal(v8.cyl, 8);
assert.ok(v8.sub > 0, 'unnamed V8 keeps a rumble component');
assert.equal(A.voiceFor({ cyl: 4 }).cyl, 4);
assert.equal(A.voiceFor({}).cyl, 6, 'default identity is a six');
// Unknown ids read their configuration hint out of the name itself.
assert.equal(A.voiceFor({ voice: 'some_v8_tuned' }).cyl, 8);
assert.equal(A.voiceFor({ voice: 'test_i4_unit' }).cyl, 4);
assert.equal(A.voiceFor({ voice: 'demo_i6_engine', cyl: 4 }).cyl, 6);

// --- firing rate: sim figure wins; fallback is cylinder-aware -------------
const idle = { engine: true, ignitionState: 2, rpm: 600 };
assert.ok(Math.abs(A.mix(idle).firing - 30) < 1e-9,
  'six-cylinder fallback: 600 rpm -> 30 Hz firing');
assert.ok(Math.abs(A.mix({ ...idle, voice: 'scania_v8' }).firing - 40) < 1e-9,
  'V8 fallback: 600 rpm -> 40 Hz firing');
assert.ok(Math.abs(A.mix({ ...idle, fire: 33.5 }).firing - 33.5) < 1e-9,
  'the sim-served firingHz is authoritative when present');

// --- strengths: per-vehicle loudness at identical operating point ---------
const load = { engine: true, ignitionState: 2, rpm: 1500, load: 0.8, speed: 20 };
const e6 = A.mix(load).engine;
const eV8 = A.mix({ ...load, voice: 'scania_v8' }).engine;
const e4 = A.mix({ ...load, voice: 'isuzu_di' }).engine;
assert.ok(eV8 > e6 && e6 > e4, 'V8 strongest, small four-pot lightest');

// --- overrun: the deceleration rattle layer -------------------------------
const decel = { engine: true, ignitionState: 2, rpm: 1500, load: 0, throttle: 0, speed: 20 };
assert.ok(A.mix(decel).overrun > 0.2, 'closed throttle at speed with revs = overrun');
assert.equal(A.mix({ ...decel, throttle: 1 }).overrun, 0, 'on throttle = no overrun');
assert.equal(A.mix({ ...decel, speed: 0 }).overrun, 0, 'standstill = no overrun');
assert.equal(A.mix({ ...decel, engine: false }).overrun, 0, 'engine off = no overrun');

// --- /state snapshot mapping (sound identity + firing reach the graph) ---
const snapshot = {
  player: { u: 12, engineLoad: 0.6, ax: -1, firingHz: 37 },
  dash: { rpm: 1400, gear: 6 },
  drive: { engState: 2, retarder: 0.2 },
  audio: { voice: 'scania_v8', cyl: 8, fire: 37, rough: 0.2 },
  input: { th: 0, br: 0.4 }
};
const mapped = A.fromDrivingSnapshot(snapshot, { inside: true });
assert.equal(mapped.voice, 'scania_v8');
assert.equal(mapped.cyl, 8);
assert.equal(mapped.fire, 37);
assert.equal(mapped.ignitionState, 2);
assert.equal(mapped.throttle, 0);
const mm = A.mix(mapped);
assert.equal(mm.firing, 37);
assert.ok(mm.overrun > 0, 'snapshot throttle 0 at speed feeds the overrun layer');

// --- research firing anchors land on the measured bands -------------------
// docs/research/engine_firing_frequency.md §2: f = rpm/60 * cyl/2 (4-stroke).
const anchors = [
  [600, 6, 30], [700, 6, 35], [900, 6, 45], [1100, 6, 55],
  [1200, 6, 60], [1500, 6, 75], [1800, 6, 90],
  [1500, 5, 62.5], // Scania DC09 i5
  [750, 6, 37.5],  // MAN D2676 idle
];
for (const [rpm, cyl, exp] of anchors) {
  const m = A.mix({ engine: true, rpm, gear: 4, cyl, load: 0.6, throttle: 0.6 });
  assert.ok(Math.abs(m.firing - exp) < 1e-6, `${rpm}rpm/${cyl}cyl -> ${m.firing} != ${exp}`);
}
assert.ok(Math.abs(A.mix({ engine: true, rpm: 1300, gear: 4, cyl: 6, load: 0.5, throttle: 0.5 }).firing * 2 - 130) < 1e-6,
  'double firing (6th order i6) at 1300 rpm = the 130 Hz band');
assert.ok(Math.abs(A.mix({ engine: true, rpm: 1500, gear: 4, voice: 'scania_dc09' }).firing - 62.5) < 1e-6,
  'DC09 voice carries the 5-cylinder rate');
assert.ok(Math.abs(A.mix({ engine: true, rpm: 750, gear: 1, voice: 'man_d26' }).firing - 37.5) < 1e-6,
  'MAN D26 idle anchor');

// --- gear whine: GMF exact per gear, distinct pitch -----------------------
let prevHz = 0;
for (let gear = 1; gear <= 9; gear++) {
  const m = A.mix({ engine: true, rpm: 1500, gear, load: 0.6, throttle: 0.6 });
  const teeth = [19, 22, 25, 29, 33, 38, 43, 48, 52][gear - 1];
  assert.ok(Math.abs(m.gearHz - teeth * 1500 / 60) < 1e-6, `g${gear} GMF exact`);
  assert.ok(m.gearHz > prevHz, `g${gear} distinct pitch`);
  prevHz = m.gearHz;
}

// --- idle resonance / Jake rapping / gear rattle gates --------------------
const idleRun = A.mix({ engine: true, rpm: 620, gear: 1, load: 0.1, throttle: 0, speed: 0 });
assert.ok(idleRun.idleRes > 0.6, `idle resonance at 620 rpm (${idleRun.idleRes})`);
const revved = A.mix({ engine: true, rpm: 1500, gear: 4, load: 0.8, throttle: 1, speed: 15 });
assert.ok(revved.idleRes < 0.1, 'no idle resonance on the throttle');
const overrun = A.mix({ engine: true, rpm: 1500, gear: 4, load: 0.1, throttle: 0, speed: 15 });
assert.ok(overrun.jake > 0.4, `Jake rapping on overrun (${overrun.jake})`);
assert.ok(revved.jake < 0.1, 'no rapping under load');
assert.ok(revved.rattle < 0.05, 'no rattle on torque');
const shifting = A.mix({ engine: true, rpm: 1500, gear: 0, load: 0.1, throttle: 0, speed: 15 });
assert.ok(shifting.rattle > 0.3, `rattle with the clutch open (${shifting.rattle})`);

// --- C++ side wired: scenario + telemetry columns + tables ----------------
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'apps', 'aura_sim_cli', 'main.cpp'), 'utf8');
assert.ok(main.includes('runEngine'), 'main.cpp has the engine scenario');
assert.ok(main.includes('"engine"'), 'engine scenario dispatched');
const tel = fs.readFileSync(path.join(root, 'src', 'aura', 'sim', 'telemetry.cpp'), 'utf8');
assert.ok(tel.includes('firing_hz,gear_whine_hz'), 'telemetry carries firing/whine columns');
const am = fs.readFileSync(path.join(root, 'src', 'aura', 'world', 'audio_model.hpp'), 'utf8');
assert.ok(am.includes('kEngineResonanceBands'), 'resonance bands table');
assert.ok(am.includes('kMeshTeethPerGear'), 'per-gear mesh teeth table');
assert.ok(am.includes('idleResonanceGain') && am.includes('jakeRapGain') && am.includes('shiftRattle'),
  'idle/Jake/rattle fields');

console.log('PASS: engine voice table, cylinder-aware firing, research anchors (600rpm/6=30Hz, DC09 62.5, MAN 37.5, 1800rpm=90Hz), per-gear GMF whine, idle resonance + Jake + shift rattle gates, C++/telemetry wiring');
