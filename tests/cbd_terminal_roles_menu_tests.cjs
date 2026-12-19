'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const {
  cameraViews,
  roleDefinitions,
  corridorTargets,
  formatRoleTelemetry,
} = require(path.join(ROOT, 'tools/cbd_terminal.js'));

// 1. Exported role deck definitions & Nairobi corridor targets
assert.equal(cameraViews.length, 14, '14 camera views must remain intact');
assert.deepEqual(
  roleDefinitions.map((r) => r.id),
  ['driver', 'dispatch', 'engineer', 'world', 'fleet'],
  'Five operator roles must be exported in canonical order'
);
assert.equal(corridorTargets.length, 10, 'Ten georeferenced Nairobi corridor & viaduct presets expected');
assert.ok(corridorTargets.some((c) => c.id === 'bay_b01' && c.cell[0] === 0 && c.cell[1] === -1));
assert.ok(corridorTargets.some((c) => c.id === 'expressway' && c.cell[0] === 0 && c.cell[1] === -1));
assert.ok(corridorTargets.some((c) => c.id === 'westlands' && c.cell[0] === -1 && c.cell[1] === 0));
assert.ok(corridorTargets.some((c) => c.id === 'kiambu_rd' && c.cell[0] === 1 && c.cell[1] === 1));

// 2. Role telemetry formatting from C++ SimLoopBridge JSON payload
const tel = formatRoleTelemetry({
  vehicle: 'mercedes_tourismo',
  sourceMapActive: true,
  activeTileCount: 9,
  mapCell: [-1, 0],
  terminals: [{ id: 100 }, { id: 101 }, { id: 102 }, { id: 103 }],
  player: {
    x: -1284.6,
    y: 1991.2,
    u: 11.1,
    elevation: 1682.4,
    slope: 0.032,
    tirePressure: [845, 855],
    fzF: 59200,
    fzR: 111800,
  },
  dash: { rpm: 1340, gear: 5, shiftMode: 0, epbcArmed: true, fuel: 0.72 },
  drive: { mode: 1, engState: 2, retarder: 0.5 },
  body: { bay: [0.98, 0.91, 1.0], derate: 0.0 },
  pax: { onboard: 28, cap: 55, boarded: 34, alight: 6 },
  tod: { h: 18.25, phase: 'DUSK' },
  weather: { rain: 0.42, fog: 0.1 },
  surf: { mu: 0.64 },
  car: { bal: 91450 },
});

assert.equal(tel.rpm, '1340 · RUN');
assert.equal(tel.shift, 'E · G5 · ePBC');
assert.equal(tel.fuel, '72% · R50%');
assert.equal(tel.pax, '28 / 55');
assert.equal(tel.flow, '+34 / −6');
assert.equal(tel.stops, '4 stages');
assert.equal(tel.tyres, '845 / 855 kPa');
assert.equal(tel.health, '91% · OK');
assert.equal(tel.axle, '59 / 112 kN');
assert.equal(tel.tod, '18:15 · DUSK');
assert.equal(tel.grip, 'μ 0.64 · Rain 42%');
assert.equal(tel.stream, '[-1,0] · 9 tiles');
assert.equal(tel.bal, '€91,450');
assert.equal(tel.cert, 'Tourismo · AFC-001');
assert.equal(tel.elev, '1682.4 m · 3.2%');

// 3. Browser /drive HTML contract: compact closed HUD + 5 ARIA role tabs + offline safety
const html = fs.readFileSync(path.join(ROOT, 'tools/cbd_terminal.html'), 'utf8');
assert.ok(html.includes('FIRST DEPARTURE'), 'Header eyebrow FIRST DEPARTURE must remain intact');
assert.ok(html.includes('Not a surveyed replica'), 'Honest scope statement must remain intact');
assert.match(html, /<aside id="menuDrawer"[^>]*\bhidden\b/, '#menuDrawer must start hidden for compact HUD');
assert.ok(!/https?:\/\//i.test(html), 'tools/cbd_terminal.html must remain 100% offline-safe with zero external URLs');

for (const role of roleDefinitions) {
  assert.match(
    html,
    new RegExp(`<button\\b(?=[^>]*\\bid="tab-${role.id}")(?=[^>]*\\brole="tab")(?=[^>]*\\bdata-role="${role.id}")[^>]*>`),
    `Missing ARIA tab button for role=${role.id}`
  );
  assert.match(
    html,
    new RegExp(`<section\\b(?=[^>]*\\bid="rolePanel-${role.id}")(?=[^>]*\\brole="tabpanel")[^>]*>`),
    `Missing ARIA tabpanel for role=${role.id}`
  );
}

// Persistent #motion button must live outside rolePanels so it is always reachable when drawer opens
const firstPanelIdx = html.indexOf('id="rolePanel-driver"');
const motionIdx = html.indexOf('id="motion"');
assert.ok(motionIdx > 0 && motionIdx < firstPanelIdx, '#motion must remain in the persistent drawer header above role panels');

// Every corridor preset in corridorTargets must have a matching [data-dispatch] button in HTML
for (const target of corridorTargets) {
  assert.ok(
    html.includes(`data-dispatch="${target.id}"`),
    `Missing [data-dispatch="${target.id}"] button in tools/cbd_terminal.html`
  );
}

for (const layerKey of [
  'junctionFills',
  'shouldersKerbs',
  'laneMarkings',
  'bridgeDecks',
  'roadFurniture',
  'constructionReview',
]) {
  assert.ok(
    html.includes(`data-road-layer="${layerKey}"`),
    `Missing [data-road-layer="${layerKey}"] toggle in tools/cbd_terminal.html`
  );
}

// 4. Native Godot 4.6 GDExtension & GDScript parity check
const extCpp = fs.readFileSync(path.join(ROOT, 'engine/godot/aura_extension.cpp'), 'utf8');
for (const method of [
  'get_gear_mode',
  'relocate_to_world_point',
  'cycle_shift_program',
  'toggle_epbc',
  'set_time_of_day',
  'set_weather_rain',
  'set_weather_fog',
  'set_livery_index',
]) {
  assert.ok(extCpp.includes(`D_METHOD("${method}"`), `AuraSimLoop missing ClassDB binding for ${method}`);
}

const gdScript = fs.readFileSync(path.join(ROOT, 'godot/scripts/native_world_driver.gd'), 'utf8');
for (const tabTitle of ['Driver', 'Dispatch', 'Engineer', 'World']) {
  assert.ok(gdScript.includes(`"${tabTitle}"`), `native_world_driver.gd missing ${tabTitle} role tab`);
}
assert.ok(gdScript.includes('relocate_to_world_point'), 'native_world_driver.gd must wire corridor relocation');

console.log('cbd_terminal_roles_menu_tests passed: 5 roles, 10 corridors, telemetry & Godot parity verified');
