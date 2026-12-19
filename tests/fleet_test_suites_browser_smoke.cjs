'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.AURA_PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.AURA_ENV_URL || 'http://127.0.0.1:8080';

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
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.5 }));
    const checkMobile = async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(r)));
    };

    // 1. /scania — DC13 dyno + 6-gate complete suite without installing kits
    await page.goto(base + '/scania', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.scaniaFactory);
    await page.evaluate(() => localStorage.removeItem(AuraScaniaManufacturing.STORAGE_KEY));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.scaniaFactory);
    assert.equal(await page.locator('#installed').textContent(), '0/26');
    await page.locator('#runEngineTest').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 3);
    assert.match(await page.locator('#mfgTestSummary').textContent(), /PASS/i);
    assert.equal(await page.locator('#installed').textContent(), '0/26');
    await page.locator('#runVehicleTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 6);
    assert.match(await page.locator('#mfgTestSummary').textContent(), /PASS/i);
    assert.equal(await page.locator('#installed').textContent(), '0/26');
    await page.locator('#resetTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li').count(), 0);
    await checkMobile();

    // 2. /man — D2676 LOH dyno + 6-gate complete suite without installing kits
    await page.goto(base + '/man', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.manFactory);
    await page.evaluate(() => localStorage.removeItem(AuraManManufacturing.STORAGE_KEY));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.manFactory);
    assert.equal(await page.locator('#installed').textContent(), '0/21');
    await page.locator('#runEngineTest').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 3);
    assert.match(await page.locator('#mfgTestSummary').textContent(), /PASS/i);
    assert.equal(await page.locator('#installed').textContent(), '0/21');
    await page.locator('#runVehicleTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 6);
    assert.match(await page.locator('#mfgTestSummary').textContent(), /PASS/i);
    assert.equal(await page.locator('#installed').textContent(), '0/21');
    await page.locator('#resetTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li').count(), 0);
    await checkMobile();
    console.log('stage 2/5: /man passed');

    // 3. /isuzu-bus — Gala SHD E13C/8TD1 dyno + 6-gate complete suite
    await page.goto(base + '/isuzu-bus', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.isuzuBusWorks?.bus);
    await page.locator('#runEngineTest').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 3);
    assert.match(await page.locator('#mfgTestSummary').textContent(), /PASS/i);
    await page.locator('#runVehicleTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 6);
    assert.match(await page.locator('#mfgTestSummary').textContent(), /PASS/i);
    await page.locator('#resetTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li').count(), 0);
    await checkMobile();
    console.log('stage 3/5: /isuzu-bus passed');

    // 4. /isuzu — Giga 6x4 Tipper + Giga 8x4 Transit Mixer tab-aware suites
    await page.goto(base + '/isuzu', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.isuzuSiteWorks?.truck && window.isuzuSiteWorks?.mixer);
    await page.locator('#tipperRaise').fill('22');
    await page.locator('#tipperRaise').dispatchEvent('input');
    await page.locator('#runEngineTest').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 3);
    await page.locator('#runVehicleTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 6);
    assert.equal(await page.inputValue('#tipperRaise'), '22');

    // Switch to Transit Mixer tab -> clears previous verdict and tests 6UZ1 + PTO
    await page.locator('#showMixer').click();
    assert.equal(await page.locator('#mfgTestGates li').count(), 0);
    await page.locator('#runEngineTest').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 3);
    await page.locator('#runVehicleTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li.pass').count(), 6);
    assert.match(await page.locator('#mfgTestSummary').textContent(), /PASS/i);
    await page.locator('#resetTestSuite').click();
    assert.equal(await page.locator('#mfgTestGates li').count(), 0);
    await checkMobile();
    console.log('stage 4/5: /isuzu tipper + mixer passed');

    // 5. Nairobi 3D Roads — estimated elevated flyover piers, abutments, DEM skirts & provenance badge
    const injectedWorld = {
      sourceDraft: true,
      sourceAttribution: 'OpenStreetMap contributors',
      trafficSide: 'left',
      vehicle: 'mercedes_tourismo',
      paint: { r: 0.9, g: 0.9, b: 0.9 },
      presentation: {},
      scenario: {},
      lanes: [
        {
          surface: 0, w: 7.5, n: 2, t: 0, i: 0,
          pavementKey: '777:0', sourceNodes: [1, 2], surfaceTagged: true,
          pts: [
            [0, 0, 0, 0], [50, 0, 50, 0.5], [100, 0, 100, 10.0],
            [160, 0, 160, 10.5], [220, 0, 220, 10.5],
            [270, 0, 270, 3.0], [320, 0, 320, 3.0],
          ],
          ground: [0, 0.5, 2.0, 2.5, 2.5, 3.0, 3.0],
        },
      ],
      zones: [], trees: [], rivers: [], riverWidths: [], riverFlowSpeeds: [],
      speedHumps: [], bridges: [], terminals: [],
      flyovers: [
        [0, 160, 0, 120, 8.0, 100, 220, 50, 'Estimated Viaduct Test', 'estimate',
         'clearance from crossed road class', 'medium', true, true],
      ],
      terrainPatches: [], mudpits: [], fords: [],
      buildings: [], sourceBuildings: [], lights: [], crossings: [],
      gasStations: [], curves: [], groundDatumM: 1650.0,
      tunnels: [{ wayId: 901, name: 'Test Underpass', status: 'topology-only', lanes: [0] }],
    };

    const previewHtml = fs.readFileSync(path.resolve(__dirname, '../tools/web_preview3d.html'), 'utf8');
    await page.route(url => url.pathname === '/preview3d-smoke', route => route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: previewHtml,
    }));
    await page.route(url => url.pathname === '/world', route => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(injectedWorld),
    }));
    await page.goto(base + '/preview3d-smoke?graphics=low', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(
      window._elevatedRoadAudit &&
      window._roadStdMats?.length > 0 &&
      document.getElementById('elevatedEstimateBadge')
    ));
    const audit = await page.evaluate(() => ({
      audit: window._elevatedRoadAudit,
      badge: document.getElementById('elevatedEstimateBadge')?.textContent || '',
      pierMeshes: scene.children.filter(o => o.userData?.type === 'flyoverPier').length,
      capMeshes: scene.children.filter(o => o.userData?.type === 'flyoverPierCap').length,
      abutmentMeshes: scene.children.filter(o => o.userData?.type === 'flyoverAbutment').length,
      skirtMeshes: scene.children.filter(o => o.userData?.type === 'flyoverSkirt').length,
    }));
    assert.equal(audit.audit.estimatedFlyovers, 1);
    assert.equal(audit.audit.tunnels, 1);
    assert.ok(audit.audit.piers >= 1 && audit.pierMeshes === 1 && audit.capMeshes === 1, 'expected instanced piers & caps');
    assert.ok(audit.audit.abutments >= 1 && audit.abutmentMeshes === 1, 'expected instanced abutments');
    assert.ok(audit.audit.rampSkirts >= 1 && audit.skirtMeshes >= 1, 'expected DEM ramp retaining skirts');
    assert.match(audit.badge, /heights: estimate/);
    await page.unrouteAll({ behavior: 'ignoreErrors' });

    assert.deepEqual(errors, []);
    console.log('PASS fleet_test_suites_browser_smoke: /scania, /man, /isuzu-bus, /isuzu (tipper+mixer), mobile viewports, and 3D estimated flyover piers/abutments/skirts/badge verified in headless Chromium.');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
