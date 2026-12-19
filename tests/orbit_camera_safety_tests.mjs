import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { keepOrbitAboveGround } from '../tools/source_city_views.mjs';
const require = createRequire(import.meta.url);
const T = require('../tools/web/three.min.js');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

// Exercise the actual city-view update wrapper: a polar limit alone cannot
// protect a target panned below the ground, especially with residual damping.
const source = fs.readFileSync('tools/nakuru_models.js', 'utf8');
const wrapper = source.slice(source.indexOf('function updateCityControls(){'), source.indexOf('const skyLight='));
const camera = { position: new T.Vector3(10, 3, 20) };
const controls = { target: new T.Vector3(2, 0, 5), update() { camera.position.y -= 4; this.target.y -= 4; } };
const context = { camera, controls, keepOrbitAboveGround };
vm.createContext(context);
vm.runInContext(wrapper, context);
const initialOffset = camera.position.clone().sub(controls.target);
for (let frame = 0; frame < 2000; frame++) {
  vm.runInContext('updateCityControls()', context);
  assert.ok(camera.position.y >= 1.5 && controls.target.y >= 0);
  assert.ok(camera.position.clone().sub(controls.target).distanceTo(initialOffset) < 1e-8, 'Floor recovery preserves the orbit offset');
}
assert.ok(source.includes('controls.screenSpacePanning=false;'), 'Panning follows the ground plane');
assert.ok(source.includes('lastFrame=time;updateCityControls();'), 'Guard runs after damping on every rendered frame');
assert.equal((source.match(/controls\.update\(\)/g) || []).length, 1, 'Programmatic view changes also use the guarded wrapper');

// Recover a low eye independently of its target, retaining the viewing vector.
for (const [eyeY, targetY] of [[-30, -40], [0.1, 0], [1.7, 1.7], [40, 20], [12, 10]]) {
  const c = { position: new T.Vector3(4, eyeY, 6) }, ctrl = { target: new T.Vector3(1, targetY, 2) };
  const offset = c.position.clone().sub(ctrl.target);
  keepOrbitAboveGround(c, ctrl);
  assert.ok(c.position.y >= 1.5 && ctrl.target.y >= 0);
  assert.ok(c.position.clone().sub(ctrl.target).distanceTo(offset) < 1e-8);
  assert.equal(keepOrbitAboveGround(c, ctrl), 0, 'Floor protection is idempotent');
}

// Execute the actual 360 driving-camera pose, including render-time clamping
// when scrolling/switching cameras without a preceding mouse movement.
const html = fs.readFileSync('tools/web_preview3d.html', 'utf8');
const poseSource = html.split('// FREE_ORBIT_POSE_BEGIN')[1].split('// FREE_ORBIT_POSE_END')[0];
const ctx = {};
vm.createContext(ctx);
vm.runInContext(poseSource, ctx);
const freeOrbitPose = ctx.freeOrbitPose;
for (const elevation of [0, 9.93, -4]) {
  for (const pitch of [-1e6, 0.03, 0.24, 1.48, 1e6, NaN]) {
    for (const dist of [-1e6, 4.5, 17, 60, 1e6, NaN]) {
      for (let step = 0; step <= 72; step++) {
        const orbit = { pitch, dist, relYaw: step * Math.PI / 18 };
        const pose = freeOrbitPose(T, new T.Vector3(100, elevation, -200), 1.1, orbit, 3.68);
        assert.ok([...pose.eye.toArray(), ...pose.target.toArray()].every(Number.isFinite));
        assert.ok(pose.eye.y >= Math.max(0, elevation) + 1.5);
        assert.ok(pose.eye.y > pose.target.y, 'Exterior orbit never crosses beneath its focus');
        const expectedDistance = Number.isFinite(dist) ? Math.max(4.5, Math.min(60, dist)) : 17;
        near(pose.eye.distanceTo(pose.target), expectedDistance);
        assert.deepEqual(orbit, { pitch, dist, relYaw: step * Math.PI / 18 }, 'Pose evaluation does not mutate controls');
      }
    }
  }
}
const atYaw = yaw => freeOrbitPose(T, new T.Vector3(), 0, { pitch: 0.24, dist: 17, relYaw: yaw }, 4).eye;
assert.ok(atYaw(0).distanceTo(atYaw(Math.PI)) > 20, 'Horizontal 360 rotation is not restricted');
assert.ok(atYaw(0).distanceTo(atYaw(2 * Math.PI)) < 1e-8, 'Full rotation returns to the same pose');
assert.ok(html.includes('const pose = freeOrbitPose(THREE, busPos, ryaw, orbit, rig.hgt);'));
console.log('PASS orbit safety: below-ground pan recovery, repeated damping, street/raised views, 360 yaw, extreme zoom/pitch and elevated dispatch');
