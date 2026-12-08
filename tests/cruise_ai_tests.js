const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../tools/cruise_ai');

test('AASHTO cornering: unbalanced lateral acceleration comfort limits and curve balance', () => {
  // Green Book Table III-6: 0.17 g at 32 km/h, falling to 0.10 g at 113 km/h.
  assert.equal(C.aLatComfortG(32), 0.17);
  assert.equal(C.aLatComfortG(113), 0.10);
  assert.ok(C.aLatComfortG(70) < 0.17 && C.aLatComfortG(70) > 0.10);
  // v = sqrt(a_lat * R): R = 100 m at 0.17 g -> 46.5 km/h.
  const v = C.speedForCurvature(100, { aLatG: 0.17 });
  assert.ok(Math.abs(v * 3.6 - 46.5) < 0.5, `R100 speed ${v * 3.6}`);
  // Wet derate (locked-wheel 0.40 vs 0.65 dry -> 0.7 factor) lowers speed.
  const wet = C.speedForCurvature(100, { aLatG: 0.17, wet: true });
  assert.ok(wet < v * 0.9);
  // Superelevation banks part of the load -> higher speed at equal comfort.
  const banked = C.speedForCurvature(100, { aLatG: 0.17, superelevation: 0.04 });
  assert.ok(banked > v);
  // Design braking 3.4 m/s^2 (AASHTO 11.2 ft/s^2): 20 m/s -> stop needs 58.8 m.
  assert.ok(Math.abs(C.brakingDistance(20, 0) - 58.8) < 0.5);
});

test('roundabouts: give-way gap acceptance, follow-up, HCM entry capacity', () => {
  // HCM 2010 (7th ed.) single-lane defaults: t_c 4.98 s, t_f 2.61 s.
  assert.equal(C.HCM.criticalGapS, 4.98);
  assert.equal(C.HCM.followUpS, 2.61);
  assert.equal(C.gapAccept(6), true);
  assert.equal(C.gapAccept(4.9), false);
  assert.equal(C.followUpClear(2.0), false);
  assert.equal(C.followUpClear(3.0), true);
  // C_e = (3600/t_f) e^(-B V_c): 0 circulating -> 3600/2.61 = 1379 pce/h.
  assert.ok(Math.abs(C.entryCapacityPceh(0) - 1379) < 2);
  assert.ok(Math.abs(C.entryCapacityPceh(600) - 748) < 10); // monotone falling
  // Give way: circulating stream has priority - entry rejects short gaps.
  const rb = C.createRoundabout({ radiusM: 20 });
  rb.step(0.1, { circulatingGapS: 2 });
  assert.equal(rb.getState(), 'yield'); // 2 s < t_c: wait
  rb.step(0.1, { circulatingGapS: 8 });
  assert.equal(rb.getState(), 'circulate'); // gap accepted
  // Circulating speed follows the curve balance at ~0.72 R inscribed (20-35 km/h).
  const vCirc = rb.getCirculatingSpeedMps() * 3.6;
  assert.ok(vCirc > 15 && vCirc < 36, `circulating ${vCirc} km/h`);
  assert.ok(rb.getLatG() <= 0.20);
});

test('whole-system cruise plan: look-ahead braking into corners and roundabouts', () => {
  const plan = C.planWay([
    { type: 'straight', lengthM: 120, limitKmh: 80 },
    { type: 'curve', radiusM: 80, lengthM: 60, limitKmh: 80 },
    { type: 'straight', lengthM: 80, limitKmh: 80 },
    { type: 'roundabout', radiusM: 20, lengthM: 30, limitKmh: 40 },
    { type: 'straight', lengthM: 100, limitKmh: 80 },
  ], { v0: 22 });
  const [straight, curve, mid, rbt, exit] = plan.rows;
  assert.equal(straight.targetKmh, 80);
  // R = 80 m at the comfort limit for its entry speed -> ~36 km/h, lateral g sane.
  assert.ok(curve.targetKmh > 30 && curve.targetKmh < 42, `curve ${curve.targetKmh}`);
  assert.ok(curve.latG <= 0.20);
  // The look-ahead rule caps the STRAIGHT BEFORE the roundabout below 80.
  assert.ok(rbt.targetKmh < 35, `roundabout entry ${rbt.targetKmh}`);
  assert.ok(rbt.latG <= 0.20);
  // Exit re-accelerates to the limit.
  assert.equal(exit.targetKmh, 80);
  // Every planned segment respects its speed limit.
  for (const r of plan.rows) assert.ok(r.targetKmh <= r.limitKmh + 1e-9);
  // Wet plans are slower on curves.
  const wet = C.planWay([{ type: 'curve', radiusM: 80, lengthM: 60, limitKmh: 80 }], { wet: true });
  assert.ok(wet.rows[0].targetMps < curve.targetKmh / 3.6 + 1e-9);
});

test('runCruise CLI + telemetry lat_g column + CI wiring', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'apps', 'aura_sim_cli', 'main.cpp'), 'utf8');
  assert.ok(main.includes('"runCruise"') || main.includes("runCruise"));
  assert.ok(main.includes('cruise_ai.hpp'));
  const t = fs.readFileSync(path.join(__dirname, '..', 'src', 'aura', 'sim', 'telemetry.hpp'), 'utf8');
  assert.ok(t.includes('latG'), 'telemetry.hpp tracks latG');
  const ci = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.ok(ci.includes('cruise_ai_tests.js'));
});

test('web preview autopilot drives the researched CruiseAi system', () => {
  const wp = fs.readFileSync(path.join(__dirname, '..', 'tools', 'web_preview.cpp'), 'utf8');
  // The old fixed-cruise + ad-hoc gap system is gone from the autopilot.
  assert.ok(!wp.includes('(fwd - 15.0) * 0.45'), 'old ad-hoc gap rule removed');
  assert.ok(!/cruise = std::clamp\(\(d - 3\.0\) \* 0\.30/.test(wp), 'old stop ramp removed');
  // Look-ahead planning + braking envelopes + car-follow all come from the
  // pinned contract now.
  assert.ok(wp.includes('sim::CruiseAi::planSpeedsKmh'), 'look-ahead plan speeds');
  assert.ok(wp.includes('sim::CruiseAi::brakingDistance'), 'braking envelopes');
  assert.ok(wp.includes('sim::CruiseAi::kBrakeMps2'), 'researched 3.4 m/s^2 decel');
  assert.ok(wp.includes('#include "aura/sim/cruise_ai.hpp"'), 'contract included');
});
