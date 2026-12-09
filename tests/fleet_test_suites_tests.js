'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const THREE = require('../tools/web/three.min.js');
const VehicleParts = require('../tools/vehicle_parts.js');

const ScaniaIrizar = require('../tools/scania_irizar.js');
const ScaniaMfg = require('../tools/scania_manufacturing.js');
const ManCoach = require('../tools/man_coach.js');
const ManMfg = require('../tools/man_manufacturing.js');
const IsuzuBus = require('../tools/isuzu_bus.js');
const IsuzuConstruction = require('../tools/isuzu_construction.js');

const root = path.resolve(__dirname, '..');

// 1. Scania Irizar i8 (/scania) — non-mutating DC13 dyno + 6-gate complete suite
{
  const site = ScaniaMfg.buildSite(THREE, VehicleParts, ScaniaIrizar);
  const order = ScaniaMfg.createOrder();
  ScaniaMfg.applyOrder(site.assembly, order);
  assert.equal(order.totals().installed, 0);

  const eng = ScaniaMfg.runTestSuite(site, order, 'engine');
  assert.equal(eng.pass, true);
  assert.equal(eng.orderUnchanged, true);
  assert.equal(eng.gates.length, 3);
  assert.equal(order.totals().installed, 0, 'Scania engine dyno must not install kits');

  const full = ScaniaMfg.runTestSuite(site, order, 'complete');
  assert.equal(full.pass, true);
  assert.equal(full.orderUnchanged, true);
  assert.equal(full.gates.length, 6);
  assert.equal(order.totals().installed, 0, 'Scania complete suite must not install kits');

  assert.equal(ScaniaMfg.resetTestSuite(site), true);
  assert.equal(site.kit.donor.getState().engineRunning, false);
  site.dispose();
}

// 2. MAN Lion's Coach C (/man) — non-mutating D2676 LOH dyno + 6-gate complete suite
{
  const site = ManMfg.buildSite(THREE, VehicleParts, ManCoach);
  const order = ManMfg.createOrder();
  ManMfg.applyOrder(site.assembly, order);
  assert.equal(order.totals().installed, 0);
  assert.equal(order.totals().roadReleased, false);

  const eng = ManMfg.runTestSuite(site, order, 'engine');
  assert.equal(eng.pass, true);
  assert.equal(eng.orderUnchanged, true);
  assert.equal(eng.gates.length, 3);
  assert.equal(order.totals().installed, 0, 'MAN engine dyno must not install kits');

  const full = ManMfg.runTestSuite(site, order, 'complete');
  assert.equal(full.pass, true);
  assert.equal(full.orderUnchanged, true);
  assert.equal(full.gates.length, 6);
  assert.equal(order.totals().installed, 0, 'MAN complete suite must not install kits');
  assert.equal(order.totals().roadReleased, false, 'road release must remain disabled');

  assert.equal(ManMfg.resetTestSuite(site), true);
  site.dispose();
}

// 3. Isuzu Gala SHD (/isuzu-bus) — non-mutating E13C/8TD1 dyno + 6-gate complete suite
{
  const bus = IsuzuBus.build(THREE, VehicleParts);
  const snapBefore = bus.group.children.map(c => c.position.toArray());
  const countBefore = bus.group.children.length;

  const eng = bus.runTestSuite('engine');
  assert.equal(eng.pass, true);
  assert.equal(eng.positionsUnchanged, true);
  assert.equal(eng.gates.length, 3);

  const full = bus.runTestSuite('complete');
  assert.equal(full.pass, true);
  assert.equal(full.positionsUnchanged, true);
  assert.equal(full.gates.length, 6);
  assert.equal(bus.group.children.length, countBefore, 'must not add unclaimed meshes');
  assert.deepEqual(bus.group.children.map(c => c.position.toArray()), snapBefore,
    'must restore kitting/exploded positions');

  bus.spinWheels(1.4);
  assert.equal(bus.resetTestSuite(), true);
  assert.equal(bus.wheelSpin, 0);
}

// 4. Isuzu Giga 6x4 Tipper & Giga 8x4 Transit Mixer (/isuzu) — non-mutating suites
{
  const tipper = IsuzuConstruction.build(THREE, VehicleParts);
  tipper.setTipper(22);
  const tipEng = tipper.runTestSuite('engine');
  assert.equal(tipEng.pass, true);
  assert.equal(tipEng.statePreserved, true);
  assert.equal(tipEng.gates.length, 3);
  const tipFull = tipper.runTestSuite('complete');
  assert.equal(tipFull.pass, true);
  assert.equal(tipFull.statePreserved, true);
  assert.equal(tipFull.gates.length, 6);
  assert.equal(tipper.tipperAngle, 22, 'tipper hoist angle must be restored');
  tipper.spinWheels(2.1);
  assert.equal(tipper.resetTestSuite(), true);
  assert.equal(tipper.wheelSpin, 0);

  const mixer = IsuzuConstruction.buildMixer(THREE, VehicleParts);
  mixer.setDrumSpin(6);
  mixer.setChuteSwing(90);
  mixer.setChuteFold(0.4);
  const mixEng = mixer.runTestSuite('engine');
  assert.equal(mixEng.pass, true);
  assert.equal(mixEng.statePreserved, true);
  assert.equal(mixEng.gates.length, 3);
  const mixFull = mixer.runTestSuite('complete');
  assert.equal(mixFull.pass, true);
  assert.equal(mixFull.statePreserved, true);
  assert.equal(mixFull.gates.length, 6);
  assert.equal(mixer.drumRpm, 6, 'mixer drum rpm must be restored');
  assert.equal(mixer.chuteAngle, 90, 'mixer chute swing must be restored');
  assert.equal(mixer.chuteFold, 0.4, 'mixer chute fold must be restored');
  mixer.spinWheels(1.8);
  assert.equal(mixer.resetTestSuite(), true);
  assert.equal(mixer.wheelSpin, 0);
}

// 5. HTML contract across all 4 works pages
for (const rel of [
  'tools/scania_manufacturing.html',
  'tools/man_manufacturing.html',
  'tools/isuzu_bus.html',
  'tools/isuzu_construction.html',
]) {
  const html = fs.readFileSync(path.join(root, rel), 'utf8');
  for (const id of [
    'id="mfgTestSuite"',
    'id="runEngineTest"',
    'id="runVehicleTestSuite"',
    'id="resetTestSuite"',
    'id="mfgTestSummary"',
    'id="mfgTestGates"',
  ]) {
    assert.ok(html.includes(id), `${rel} missing ${id}`);
  }
  assert.ok(!html.includes('certified:true'), `${rel} must not claim certification`);
  for (const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    if (script[1].trim()) new Function(script[1]);
  }
}

console.log('PASS fleet_test_suites_tests: Scania i8, MAN Lion\'s Coach, Isuzu Gala SHD, and Isuzu Giga 6x4/8x4 engine dyno + complete vehicle test suites verified.');
