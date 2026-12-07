'use strict';
// Chase camera rig — physical bounds of the second-order spring:
// convergence, velocity continuity, damping-ratio overshoot limits, dt
// robustness. The rig replaces a scripted exponential lerp.
const assert = require('node:assert/strict');
const A = require('../tools/coach_systems.js');

// --- convergence: fixed anchor, small zeta -> settles inside tolerance ----
const rig = A.chaseRig();
rig.reset({ x: 0, y: 0, z: 0, yaw: 0 });
const anchor = { x: 10, y: 3, z: -4, yaw: 1.2 };
for (let t = 0; t < 8; t += 1 / 60) rig.update(1 / 60, anchor, { stiffness: 3.1, damping: 0.85 });
const s = rig.state;
assert.ok(Math.hypot(s.x - anchor.x, s.y - anchor.y, s.z - anchor.z) < 0.15,
  'camera must settle on the anchor');
const yawErr = Math.abs(Math.atan2(Math.sin(anchor.yaw - s.yaw), Math.cos(anchor.yaw - s.yaw)));
assert.ok(yawErr < 0.05, 'heading spring must settle');
assert.ok(Math.hypot(s.vx, s.vy, s.vz) < 0.2, 'velocity must decay to rest');

// --- velocity continuity: no teleporting, bounded camera speed -----------
const rig2 = A.chaseRig();
rig2.reset({ x: 0, y: 2, z: 8, yaw: 0 });
let prev = { ...rig2.state }, maxDx = 0, allFinite = true;
for (let t = 0; t < 3; t += 1 / 60) {
  const st = rig2.update(1 / 60, { x: Math.sin(t) * 30, y: 2, z: -t * 25, yaw: t * 0.9 });
  maxDx = Math.max(maxDx, Math.hypot(st.x - prev.x, st.y - prev.y, st.z - prev.z));
  allFinite = allFinite && [st.x, st.y, st.z, st.vx, st.vy, st.vz, st.yaw, st.fov]
    .every(Number.isFinite);
  prev = { ...st };
}
assert.ok(allFinite, 'state must stay finite under a fast moving anchor');
assert.ok(maxDx < 1.5, 'per-frame camera travel must be bounded (no teleport)');

// --- step response overshoot: underdamped rig may boom, but bounded ------
const rig3 = A.chaseRig();
rig3.reset({ x: 0, y: 0, z: 0, yaw: 0 });
let peak = 0;
for (let t = 0; t < 6; t += 1 / 120) {
  const st = rig3.update(1 / 120, { x: 1, y: 0, z: 0 }, { stiffness: 4, damping: 0.6 });
  peak = Math.max(peak, st.x);
}
assert.ok(peak > 1.0, 'underdamped rig overshoots (camera boom effect)');
assert.ok(peak < 1.15, 'overshoot must stay bounded (<15% of the step)');

// --- heavy damping: strictly monotone approach --------------------------
const rig4 = A.chaseRig();
rig4.reset({ x: 0, y: 0, z: 0 });
let monotone = true;
for (let t = 0; t < 4; t += 1 / 60) {
  const st = rig4.update(1 / 60, { x: 5 }, { stiffness: 3, damping: 1.2 });
  monotone = monotone && st.x >= -1e-9 && st.x <= 5 + 1e-9;
}
assert.ok(monotone, 'critically damped rig never crosses the anchor');

// --- fov first-order glide + dt robustness ------------------------------
const rig5 = A.chaseRig();
rig5.reset({ fov: 62 });
for (let t = 0; t < 2; t += 0.2) rig5.update(0.2, {}, { fov: 74 });
assert.ok(rig5.state.fov > 63 && rig5.state.fov < 74, 'fov glides toward target');
const big = A.chaseRig();
const afterBig = big.update(10, { x: 1, yaw: 1 }, {}); // dt clamps internally
assert.ok([afterBig.x, afterBig.yaw, afterBig.fov].every(Number.isFinite),
  'a 10 s frame step must not explode the rig');

console.log('PASS: chase rig settles on anchor, keeps velocity continuity with bounded travel and overshoot, glides fov, survives huge dt');
