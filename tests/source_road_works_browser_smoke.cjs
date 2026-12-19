'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(process.env.AURA_PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.AURA_PREVIEW_URL || 'http://127.0.0.1:8080';

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.AURA_CHROMIUM_EXECUTABLE || undefined,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 0.75 });
    const errors = [];
    p.setDefaultTimeout(120000);
    p.on('pageerror', e => errors.push(String(e)));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.emulateMedia({ reducedMotion: 'reduce' });

    // 1. Full deep audit on /nairobi-map/
    await p.goto(`${base}/nairobi-map/`);
    await p.waitForFunction(() => window.__sourceCity3d?.city === 'nairobi' && __sourceCity3d.loadedTiles > 0 && __sourceCity3d.activeLoads === 0);

    const initial = await p.evaluate(() => __sourceCity3d);
    const bw = initial.environment.bulkRoadWorks;
    assert.equal(bw.junctionFills, true);
    assert.equal(bw.shouldersKerbs, true);
    assert.equal(bw.laneMarkings, true);
    assert.equal(bw.bridgeDecks, true);
    assert.ok(bw.addedJunctions > 0, 'Expected shared-node junction fills in Nairobi CBD');
    assert.ok(bw.kerbSegments > 0, 'Expected raised urban kerb segments in Nairobi CBD');
    assert.ok(bw.markedFragments > 0 && bw.dashCount > 0, 'Expected source-tagged lane markings in Nairobi CBD');
    assert.equal(bw.availableLaneTaggedWays, 1347);
    assert.equal(bw.availableBridges, 717);
    assert.equal(bw.constructionDeferredWays, 2);
    assert.equal(bw.tunnelDeferredWays, 77);
    assert.ok(bw.loadedBridges > 0, 'Expected elevated 3D bridges loaded near Nairobi CBD');
    assert.equal(bw.sourceCenterlinesUnchanged, true);
    assert.equal(bw.pinnedTileReceiptsUnchanged, true);
    assert.equal(bw.collision, false);
    assert.equal(bw.engineered, false);
    assert.equal(bw.heightStatus, 'estimate');
    assert.equal(initial.environment.roadGradeReview.geometryAdded, false);

    await p.selectOption('#menuSection', 'Roads');

    // Verify Kangawa Road (way/881142923, construction=yes + bridge=yes) is NEVER in active 3D bridges
    await p.fill('#elevatedBridgeSearch', '881142923');
    await p.waitForFunction(() => document.querySelector('#elevatedBridgeCounts').textContent.startsWith('0 matching'));
    await p.fill('#elevatedBridgeSearch', '');
    await p.waitForFunction(() => document.querySelector('#elevatedBridgeWay').options.length > 5);

    // Select an estimated 3D bridge and verify inspection card + 3D highlight
    const pickedBridgeId = await p.evaluate(() => document.querySelector('#elevatedBridgeWay').options[1].value);
    await p.selectOption('#elevatedBridgeWay', pickedBridgeId);
    await p.waitForFunction(id => __sourceCity3d.environment.bulkRoadWorks.selectedBridge === id && __sourceCity3d.activeLoads === 0, pickedBridgeId);
    const bridgeEvidence = await p.locator('#elevatedBridgeEvidence').textContent();
    assert.ok(bridgeEvidence.includes('estimate') && bridgeEvidence.includes('not surveyed engineering'));

    // Clear bridge selection before leak-parity toggle loop so tile set stays fixed
    await p.selectOption('#elevatedBridgeWay', '');
    await p.waitForFunction(() => __sourceCity3d.environment.bulkRoadWorks.selectedBridge === '' && __sourceCity3d.activeLoads === 0);
    await p.waitForTimeout(500);

    const warmed = await p.evaluate(() => ({
      geometries: __sourceCity3d.geometries,
      programs: __sourceCity3d.shaderPrograms,
      tiles: __sourceCity3d.loadedTileIds.join(','),
    }));

    // Toggle all 4 bulk road construction layers OFF -> verify 0 counts -> ON -> verify exact geometry & program parity
    for (let round = 0; round < 2; round++) {
      await p.locator('#roadJunctionFills').uncheck();
      await p.locator('#roadShouldersKerbs').uncheck();
      await p.locator('#roadLaneMarkings').uncheck();
      await p.locator('#roadBridgeDecks').uncheck();
      await p.waitForFunction(() => {
        const b = __sourceCity3d.environment.bulkRoadWorks;
        return !b.junctionFills && !b.shouldersKerbs && !b.laneMarkings && !b.bridgeDecks &&
          b.addedJunctions === 0 && b.kerbSegments === 0 && b.dashCount === 0 && b.loadedBridges === 0;
      });
      await p.locator('#roadJunctionFills').check();
      await p.locator('#roadShouldersKerbs').check();
      await p.locator('#roadLaneMarkings').check();
      await p.locator('#roadBridgeDecks').check();
      await p.waitForFunction(() => {
        const b = __sourceCity3d.environment.bulkRoadWorks;
        return b.junctionFills && b.shouldersKerbs && b.laneMarkings && b.bridgeDecks &&
          b.addedJunctions > 0 && b.kerbSegments > 0 && b.dashCount > 0 && b.loadedBridges > 0;
      });
    }

    const afterToggles = await p.evaluate(() => ({
      geometries: __sourceCity3d.geometries,
      programs: __sourceCity3d.shaderPrograms,
      tiles: __sourceCity3d.loadedTileIds.join(','),
    }));
    assert.equal(afterToggles.tiles, warmed.tiles);
    assert.equal(afterToggles.geometries, warmed.geometries, 'Repeated bulk road layer toggles must not leak BufferGeometries');
    assert.equal(afterToggles.programs, warmed.programs, 'Repeated bulk road layer toggles must not leak WebGL shader programs');

    // Mobile responsive layout check (390x844 + 2 RAF ticks)
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow on mobile');
    await p.setViewportSize({ width: 1280, height: 860 });

    // 2. Verify all 5 regional source-city maps load bulk road construction cleanly
    const regionalExpected = [
      ['nakuru', '/nakuru-map/', 22],
      ['eldoret', '/eldoret-map/', 70],
      ['kisumu', '/kisumu-map/', 148],
      ['kakamega', '/kakamega-map/', 631],
      ['mombasa', '/mombasa-map/', 8],
    ];
    for (const [city, route, expectedBridges] of regionalExpected) {
      await p.goto(`${base}${route}`);
      await p.waitForFunction(c => window.__sourceCity3d?.city === c && __sourceCity3d.loadedTiles > 0 && __sourceCity3d.activeLoads === 0, city);
      const state = await p.evaluate(() => __sourceCity3d.environment.bulkRoadWorks);
      assert.ok(state.addedJunctions > 0, `${city}: expected shared-node junction fills`);
      assert.ok(state.kerbSegments + state.shoulderSegments > 0, `${city}: expected kerbs/shoulders`);
      assert.equal(state.availableBridges, expectedBridges, `${city}: expected ${expectedBridges} elevated bridges`);
      assert.equal(state.collision, false);
      assert.equal(state.pinnedTileReceiptsUnchanged, true);
    }

    assert.deepEqual(errors, [], `Unexpected console/page errors: ${errors.join(' | ')}`);
    console.log('PASS source_road_works_browser_smoke: all 6 source cities (Nairobi, Nakuru, Eldoret, Kisumu, Kakamega, Mombasa) verified with zero WebGL/console errors and zero geometry/shader leaks.');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
