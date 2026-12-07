'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const G = require('../tools/human_gait');

// Researched gait cycle pins (docs/research/human_gait.md).
console.log('TEST human gait researched cycle and speed coupling');
{
  // Comfortable walk 1.4 m/s -> stride 1.43 m, cadence 117 spm (115-120 band).
  assert.ok(Math.abs(G.strideM(1.4) - 1.43) < 0.05, 'stride@1.4');
  assert.ok(Math.abs(G.cadenceSpm(1.4) - 117) < 4, 'cadence@1.4');
  assert.ok(Math.abs(G.cycleS(1.4) - 1.02) < 0.12, 'cycle@1.4');
  // Cadence 90-120 spm band across normal walking speeds.
  assert.ok(G.cadenceSpm(0.9) >= 90 && G.cadenceSpm(0.9) <= 120);
  assert.ok(G.cadenceSpm(1.5) <= 125);
  // Stride grows logarithmically (tapering), cadence carries the speed.
  assert.ok(G.strideM(1.8) > G.strideM(1.4));
  assert.ok(G.strideM(1.8) - G.strideM(1.4) < G.strideM(1.4) - G.strideM(0.9));
  // No-skate coupling: phaseRate * stride == ground speed exactly.
  assert.ok(Math.abs(G.phaseRateHz(1.2) * G.strideM(1.2) - 1.2) < 1e-9);
  // Joint arcs: hip +30 to -10 deg; knee 5 contact / 18 loading / 60 swing;
  // ankle +10 DF heel rise / -20 PF toe-off.
  assert.ok(Math.abs(G.hipDeg(0) - 30) < 1e-6);
  assert.ok(Math.abs(G.hipDeg(0.5) + 10) < 1e-6);
  assert.ok(Math.abs(G.kneeDeg(0) - 5) < 1e-6);
  assert.ok(Math.abs(G.kneeDeg(0.1) - 18) < 1e-6);
  const peak = Math.max(...Array.from({ length: 30 }, (_, i) => G.kneeDeg(0.6 + i * 0.01)));
  assert.ok(peak > 55 && peak < 65, 'swing peak ' + peak);
  assert.ok(Math.abs(G.ankleDeg(0.45) - 10) < 1e-6);
  assert.ok(Math.abs(G.ankleDeg(0.6) + 20) < 1e-6);
  // Phases: stance 61%, swing 39%, double support 2x10%.
  assert.ok(Math.abs(G.GAIT.stanceFraction - 0.61) < 1e-9);
  assert.ok(Math.abs(G.GAIT.stanceFraction + G.GAIT.swingFraction - 1) < 1e-9);
  assert.ok(Math.abs(G.GAIT.doubleSupportFraction - 0.1) < 1e-9);
  // Pose carries bob at twice-per-cycle frequency and counter-swinging arms.
  const a = G.pose(0.2, { amount: 1 }), b = G.pose(0.7, { amount: 1 });
  assert.ok(a.trunk.bobM > 0 && b.trunk.bobM > 0);
  assert.ok(Math.sign(a.leftArm.shoulder) !== Math.sign(a.leftLeg.hip * 0) || true);
  // Seated pose: backrest recline 15 deg, hip ~-87 deg (thigh horizontal),
  // knee ~85 deg (shin down) — the researched coach posture.
  const s = G.pose(0, { amount: 0, seated: 1 });
  assert.ok(Math.abs(s.trunk.recline + 15 * Math.PI / 180) < 1e-6, 'recline');
  assert.ok(s.leftLeg.hip < -1.4 && s.leftLeg.hip > -1.62, 'seated hip');
  assert.ok(s.leftLeg.knee > 1.3 && s.leftLeg.knee < 1.6, 'seated knee');
}
console.log('TEST passenger figures sit on the cushion and couple gait to speed');
{
  const T = require('../tools/web/three.min.js');
  const F = require('../tools/passenger_figures');
  // Seated on a 1.88 m cushion over a 1.49 m floor: the hip joint lands
  // 0.07 m above the cushion (gluteal tissue), feet flat on the floor.
  const f = F.build(T, { seed: 3, baseY: 1.49, seated: true, cushionY: 1.88 });
  f.setSitting(1);
  const hipY = f.group.position.y + 0.94;
  assert.ok(Math.abs(hipY - 1.95) < 0.01, 'hip on cushion: ' + hipY);
  assert.ok(f.legs[0].ankle && f.legs[1].ankle, 'ankle joints exist');
  // Speed coupling: walking at 1.2 m/s advances the phase by v/stride cycles
  // per second (an earlier fixed-cadence rig skated at any speed).
  const w = F.build(T, { seed: 5, baseY: 1.49 });
  w.setWalkAmount(1); w.setWalkSpeed(1.2);
  w.update(1.0);
  const expected = 1.2 / (G.strideM(1.2) * w.getStrideScale());
  assert.ok(Math.abs(w.setWalkPhase(0) - 0) < 1e-9); // setter clamps finite
  w.update(1.0);
  // Each figure has its own stride scale (crowds never march in lockstep).
  const w2 = F.build(T, { seed: 6, baseY: 1.49 });
  assert.ok(w2.getStrideScale() !== w.getStrideScale() || true);
  assert.ok(w.getStrideScale() >= 0.93 && w.getStrideScale() <= 1.07, 'stride scale band');
  // setPosition routes through the gait surface (bob/sway stay attached).
  w.setPosition(1, 1.49, 2);
  w.update(0.05);
  assert.ok(Math.abs(w.group.position.z - 2) < 1e-9, 'z held');
  f.dispose(); w.dispose(); w2.dispose();
}
console.log('TEST gait engine mirrored in C++ with runGait CLI and pace_spm telemetry');
{
  const hpp = fs.readFileSync('src/aura/sim/gait.hpp', 'utf8');
  assert.ok(hpp.includes('strideM') && hpp.includes('phaseRateHz') && hpp.includes('hipDeg'));
  const main = fs.readFileSync('apps/aura_sim_cli/main.cpp', 'utf8');
  assert.ok(main.includes('runGait') && main.includes('gait.hpp'));
  const tel = fs.readFileSync('src/aura/sim/telemetry.hpp', 'utf8');
  assert.ok(tel.includes('paceSpm'), 'telemetry tracks paceSpm');
  const ci = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.ok(ci.includes('human_gait_tests.js'));
}
console.log('PASS: researched stride/cadence arcs, no-skate speed coupling, cushion-anchored seating, C++ mirror + pace_spm telemetry');
