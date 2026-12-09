/* Optional actual Nairobi source-pack WebGL regression. No synthetic map fallback. */
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(process.env.AURA_PLAYWRIGHT_MODULE || 'playwright');
const base = (process.env.AURA_NAIROBI_MAP_URL || 'http://127.0.0.1:8080/nairobi-map').replace(/\/$/, '');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.AURA_CHROMIUM_EXECUTABLE || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: .65 });
    p.setDefaultTimeout(120000);
    const errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.emulateMedia({ reducedMotion: 'reduce' });
    const manifest = await (await p.request.get(base + '/index.json')).text();
    assert.equal(JSON.parse(manifest).buildingModels, 615961);
    await p.goto(base + '/');
    await p.waitForFunction(() => window.__sourceCity3d?.activeLoads === 0 && __sourceCity3d.environment.roadFurniture?.available);
    const initial = await p.evaluate(() => __sourceCity3d.environment.roadFurniture);
    assert.deepEqual(initial.available, { traffic_signals: 21, traffic_sign: 5, stop: 3 });
    assert.ok(initial.loaded.barriers > 0 && initial.loaded.drains > 0, 'CBD contains mapped guard-rail/drain forms');
    assert.equal(initial.collision, false); assert.equal(initial.sourceAnchorsUnchanged, true);
    await p.selectOption('#menuSection', 'Roads');
    await p.locator('#roadFurnitureLighting').uncheck();
    await p.waitForFunction(() => !__sourceCity3d.environment.roadFurniture.lampsEnabled);
    assert.equal(await p.locator('#mappedLamps').isChecked(), false);
    await p.selectOption('#menuSection', 'Sky');
    await p.locator('#mappedLamps').check();
    await p.locator('#duskPreview').check();
    await p.waitForFunction(() => __sourceCity3d.environment.dusk && __sourceCity3d.environment.roadFurniture.lampsEnabled);
    assert.equal(await p.locator('#roadFurnitureLighting').isChecked(), true);
    assert.equal(await p.evaluate(() => __sourceCity3d.environment.pointLights), 0, 'Dusk remains illustrative glow, not invented point-light simulation');
    await p.locator('#duskPreview').uncheck();
    await p.selectOption('#menuSection', 'Roads');

    // A real explicit sign with clear roadside placement; no invented speed text.
    await p.fill('#roadFurnitureSearch', '12886379603');
    await p.selectOption('#roadFurnitureMatch', 'node/12886379603');
    await p.waitForFunction(() => __sourceCity3d.activeLoads === 0 && __sourceCity3d.environment.roadFurniture.loaded.signs > 0);
    assert.ok((await p.locator('#roadFurnitureEvidence').textContent()).includes('not surveyed signage'));
    const warmed = await p.evaluate(() => ({ geometries: __sourceCity3d.geometries, programs: __sourceCity3d.shaderPrograms, tiles: __sourceCity3d.loadedTileIds.join(','), loaded: __sourceCity3d.environment.roadFurniture.loaded }));
    for (let round = 0; round < 3; round++) {
      for (const id of ['roadFurnitureSigns', 'roadFurnitureBarriers', 'roadFurnitureDrains']) await p.locator('#' + id).uncheck();
      await p.waitForFunction(() => { const s = __sourceCity3d.environment.roadFurniture.loaded; return s.signs + s.references + s.barriers + s.drains === 0; });
      for (const id of ['roadFurnitureSigns', 'roadFurnitureBarriers', 'roadFurnitureDrains']) await p.locator('#' + id).check();
      await p.waitForFunction(expected => { const f = __sourceCity3d.environment.roadFurniture; return f.signs && f.barriers && f.drains && JSON.stringify(f.loaded) === JSON.stringify(expected); }, warmed.loaded);
    }
    const after = await p.evaluate(() => ({ geometries: __sourceCity3d.geometries, programs: __sourceCity3d.shaderPrograms, tiles: __sourceCity3d.loadedTileIds.join(','), loaded: __sourceCity3d.environment.roadFurniture.loaded }));
    assert.deepEqual(after, warmed, 'Restored furniture has identical counts, tile set and warmed geometry/shader resource counts');
    assert.equal(await (await p.request.get(base + '/index.json')).text(), manifest);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // Wrong source-bound sign index must fail closed; tile-derived forms remain independent.
    await p.route(/source_road_furniture(?:\.[a-f0-9]+)?\.json/, async route => {
      const response = await route.fetch(), data = await response.json();
      data.manifestSha256 = 'stale';
      await route.fulfill({ response, json: data });
    });
    await p.reload();
    await p.waitForFunction(() => window.__sourceCity3d?.activeLoads === 0 && document.querySelector('#roadFurnitureEvidence').textContent.includes('No substitute'));
    const stale = await p.evaluate(() => __sourceCity3d.environment.roadFurniture);
    assert.equal(stale.available, null); assert.equal(stale.loaded.signs, 0); assert.equal(stale.loaded.references, 0);
    assert.ok(stale.loaded.barriers > 0 && stale.loaded.drains > 0);
    assert.deepEqual(errors, []);
    console.log('PASS actual Nairobi road furniture: mapped guard rails/drains, guarded explicit sign, synchronized lamp/dusk controls, repeated leak-free toggles, mobile, unchanged manifest and stale sidecar rejection.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
