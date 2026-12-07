'use strict';
// Motion continuity + gauge alignment: the render pose must glide between
// stepped server polls (no leaps, bounded accel), and a value gauge's arc,
// ticks and needle must share ONE angle mapping.
const assert = require('node:assert/strict');
const AuraCoachSystems = require('../tools/coach_systems.js');

// ---- poseGlider: continuity through stepped 10 Hz polls -------------------
{
  const g = AuraCoachSystems.poseGlider();
  const dt = 1 / 60;
  // Constant speed 20 m/s straight line, server polls at 10 Hz with 2 m steps.
  const speed = 20, poll = 1 / 10;
  let t = 0, prev = null, maxStep = 0, maxAccel = 0, prevSpeed = 0, prevPos = null;
  let pollX = 0;
  for (let i = 0; i < 300; i++) {
    if (i % 6 === 0) pollX = speed * t; // authoritative sample every ~0.1 s
    const s = g.update({ x: pollX, y: 0, yaw: 0, u: speed, v: 0, yawRate: 0, steer: 0 }, dt);
    if (prev) {
      const step = Math.hypot(s.x - prev.x, s.y - prev.y);
      maxStep = Math.max(maxStep, step);
      const vNow = step / dt;
      maxAccel = Math.max(maxAccel, Math.abs(vNow - prevSpeed));
      prevSpeed = vNow;
    }
    prev = s; t += dt;
    // Physical bounds: no leap may exceed the true speed with generous margin.
    if (prevPos) assert.ok(Math.hypot(s.x - prevPos.x, s.y - prevPos.y) <= speed * dt * 1.75 + 1e-9,
      'frame step must stay near speed*dt');
    prevPos = { x: s.x, y: s.y };
  }
  assert.ok(maxStep <= speed * dt * 1.75, `frame step ${maxStep.toFixed(3)} m must not leap (bound ${(speed * dt * 1.75).toFixed(3)})`);
  assert.ok(maxAccel <= 25, `frame accel ${maxAccel.toFixed(1)} m/s^2 must stay bounded (robotic/leap check)`);
  // Convergence: tracker position close to the authoritative line.
  assert.ok(Math.abs(prev.y) < 0.2, 'no lateral drift');
  assert.ok(Math.abs(prev.x - speed * t) < 3.0, 'tracker rides the authoritative trajectory');
}

// ---- poseGlider: stepped yaw is smooth (no robotic stair-steps) -----------
{
  const g = AuraCoachSystems.poseGlider();
  const dt = 1 / 60;
  let prevYaw = 0, maxYawStep = 0, prevRate = 0, maxRateJump = 0;
  for (let i = 0; i < 240; i++) {
    const t = i * dt;
    const yawSample = (Math.floor(t * 10) / 10) * 0.5; // 10 Hz stair-steps of 0.05 rad
    const s = g.update({ x: 0, y: 0, yaw: yawSample, u: 0, v: 0, yawRate: 0.5, steer: 0 }, dt);
    if (i > 120) {
      const step = Math.abs(s.yaw - prevYaw);
      maxYawStep = Math.max(maxYawStep, step);
      const rate = step / dt;
      maxRateJump = Math.max(maxRateJump, Math.abs(rate - prevRate));
      prevRate = rate;
    }
    prevYaw = s.yaw;
  }
  assert.ok(maxYawStep <= 0.5 * dt * 1.75 + 1e-6, `yaw step ${maxYawStep.toFixed(4)} must stay smooth`);
  assert.ok(maxRateJump <= 2.5, 'yaw-rate stays continuous (no robotic snaps)');
}

// ---- poseGlider: teleport resets, filters stay finite ---------------------
{
  const g = AuraCoachSystems.poseGlider();
  for (let i = 0; i < 30; i++) g.update({ x: i * 0.5, y: 0, yaw: 0, u: 10, v: 0, yawRate: 0 }, 1 / 60);
  const s = g.update({ x: 500, y: 300, yaw: 2, u: 0, v: 0, yawRate: 0 }, 1 / 60);
  assert.ok(Math.abs(s.x - 500) < 1e-6 && Math.abs(s.y - 300) < 1e-6, 'teleport snaps cleanly');
  for (let i = 0; i < 60; i++) {
    const q = g.update({ x: 500 + i * 0.1, y: 300, yaw: 2, u: 6, v: 0, yawRate: 0 }, 1 / 60);
    assert.ok(Number.isFinite(q.x) && Number.isFinite(q.yaw) && Number.isFinite(q.u), 'state finite after reset');
  }
}

// ---- gaugeLayout: arc, ticks and needle share one mapping ----------------
{
  const A0 = 0.76 * Math.PI, A1 = 2.24 * Math.PI;
  const gl = AuraCoachSystems.gaugeLayout(145, 143, 89, 120, { startAngle: A0, endAngle: A1 });
  assert.ok(Math.abs(gl.angleFor(0) - A0) < 1e-9, '0 sits at the arc start');
  assert.ok(Math.abs(gl.angleFor(120) - A1) < 1e-9, 'max sits at the arc end');
  assert.ok(Math.abs(gl.angleFor(60) - (A0 + A1) / 2) < 1e-9, 'mid value sits mid-arc');
  // Clamping: over-range values can never leave the dial.
  assert.ok(Math.abs(gl.angleFor(250) - A1) < 1e-9, 'over-max clamps to the end');
  assert.ok(Math.abs(gl.angleFor(-10) - A0) < 1e-9, 'under-min clamps to the start');
  // Ticks land exactly on the value mapping (alignment: no drifting scale).
  for (let i = 0; i <= 8; i++) {
    const ta = gl.tickAngle(i, 8);
    const va = gl.angleFor((i / 8) * 120);
    assert.ok(Math.abs(ta - va) < 1e-9, `tick ${i} aligns with its value angle`);
  }
  // Needle point: on the circle radius at the mapped angle.
  const [px, py] = gl.pointAt(90, 89);
  const a = gl.angleFor(90);
  assert.ok(Math.abs(Math.hypot(px - 145, py - 143) - 89) < 1e-9, 'needle tip rides the dial circle');
  assert.ok(Math.abs(px - (145 + Math.cos(a) * 89)) < 1e-9, 'needle x uses the mapped angle');
  void A0; void A1;
}

// Mercedes tell-tale semantics (ISO 2575 classes): the cluster lamp map is
// pure and bounded - every lamp resolves to a class color or stays dark.
{
  const T = AuraCoachSystems.tellTales;
  const dark = T({});
  for (const [k, v] of Object.entries(dark)) {
    if (k === 'program') assert.equal(v, 'comfort', 'default program is Comfort');
    else assert.equal(v, null, `idle state keeps ${k} dark`);
  }
  const lit = T({ parkBrake: true, epbc: true, doors: true, fuel: 0.05,
    coolant: 99, engine: true, rpm: 200, retarder: 3, headlights: true,
    highBeam: true, shiftProgram: 'economy', warn: true, hazard: true,
    indL: true, absFault: true });
  assert.equal(lit.park, 'red', 'park brake is a red stop lamp');
  assert.equal(lit.coolant, 'red', 'overtemp is red');
  assert.equal(lit.oil, 'red', 'oil pressure at idle rpm is red');
  assert.equal(lit.warn, 'red');
  for (const k of ['epbc', 'door', 'fuel', 'abs', 'hazard'])
    assert.equal(lit[k], 'amber', `${k} is amber warning class`);
  assert.equal(lit.ret, 'green');
  assert.equal(lit.indL, 'green');
  assert.equal(lit.beam, 'blue', 'main beam is blue');
  assert.equal(lit.program, 'economy');
  assert.equal(T({ shiftProgram: 'manual' }).program, 'manual');
  assert.equal(T({ shiftProgram: 'manual' }).park, null);
  // Running engine with healthy pressure: oil lamp dark again.
  assert.equal(T({ engine: true, rpm: 1200 }).oil, null);
}
console.log('PASS: pose glider keeps motion continuous through stepped polls (bounded step/accel, smooth yaw, clean teleports), gauge layout keeps arc/ticks/needle on one angle mapping and Mercedes tell-tale classes resolve with physical thresholds');
