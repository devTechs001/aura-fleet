'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const {chromium} = require(process.env.AURA_PLAYWRIGHT_MODULE || 'playwright');

const base = (process.env.AURA_NAIROBI_MAP_URL || 'http://127.0.0.1:8082/nairobi-map').replace(/\/$/, '');
const out = process.env.AURA_NAIROBI_FURNISHING_OUT || '.cache/nairobi-landscape-furnishing-review';
const EXPECTED_LANDSCAPE = {
  calming: 77,
  cover: 3073,
  lamp: 740,
  tree: 1155,
  forest: 1990,
  raisedCalming: 49,
  referenceCalming: 28,
};
const EXPECTED_FURNISHINGS = {
  bus_stop: 395,
  crossing: 373,
  waste_basket: 86,
  drinking_water: 2191,
  bench: 153,
};
const PINNED_MANIFEST_SHA256 = '1762a65fc2f47cbd907b471404db0fe25e66ae2cba135b670e572ee756836483';

async function waitSettled(page, predicate = () => true) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.waitForFunction(predicate);
  await page.waitForFunction(() => __sourceCity3d.activeLoads === 0);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

(async () => {
  fs.mkdirSync(out, {recursive: true});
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
    const context = await browser.newContext({viewport: {width: 1280, height: 900}, deviceScaleFactor: 1});
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.emulateMedia({reducedMotion: 'reduce'});

    const rawManifest = await (await page.request.get(base + '/index.json')).body();
    const manifestSha = crypto.createHash('sha256').update(rawManifest).digest('hex');
    assert.equal(manifestSha, PINNED_MANIFEST_SHA256);
    const manifest = JSON.parse(rawManifest.toString('utf8'));
    assert.equal(manifest.city.id, 'nairobi');
    assert.equal(manifest.buildingModels, 615961);
    assert.equal(manifest.tiles.length, 698);
    assert.equal(manifest.navigationReady, false);

    await page.goto(base + '/');
    await page.waitForFunction(
      () =>
        window.__sourceCity3d?.city === 'nairobi' &&
        __sourceCity3d.buildingModels > 1000 &&
        Boolean(__sourceCity3d.environment?.landscape?.available) &&
        Boolean(__sourceCity3d.environment?.furnishings?.available) &&
        __sourceCity3d.activeLoads === 0
    );

    const initial = await page.evaluate(() => __sourceCity3d);
    assert.deepEqual(initial.environment.landscape.available, EXPECTED_LANDSCAPE);
    assert.deepEqual(initial.environment.furnishings.available, EXPECTED_FURNISHINGS);
    assert.equal(initial.environment.landscape.collision, false);
    assert.equal(initial.environment.furnishings.collision, false);
    assert.equal(initial.environment.pointLights, 0);

    // Camera modes + exact-path browsing parity with other source cities.
    await page.selectOption('#cameraView', 'street');
    await page.waitForFunction(() => __sourceCity3d.cameraView.mode === 'street');
    const street = await page.evaluate(() => __sourceCity3d.cameraView);
    assert.ok(street.sourceId.startsWith('way/'));
    assert.ok(Math.abs(street.position[1] - 1.7) < 0.01);
    assert.equal(street.collision, false);
    await page.selectOption('#cameraView', 'plan');
    await page.waitForFunction(() => __sourceCity3d.cameraView.mode === 'plan');
    await page.selectOption('#cameraView', 'elevated');

    await page.selectOption('#menuSection', 'Roads');
    await page.selectOption('#roadTypeFilter', 'paths');
    assert.match(await page.locator('#pathCoverage').textContent(), /4165 distinct/);
    assert.match(await page.locator('#allRoadCounts').textContent(), /4,165 matching/);
    await page.locator('#pathEmphasis').check();
    await page.waitForFunction(() => __sourceCity3d.environment.pathways.highlight === true);

    // Sky -> Landscape: conservative raised bump + reference-only calming + cover inspection.
    await page.selectOption('#menuSection', 'Sky');
    assert.equal(await page.locator('#landscapeReview').isHidden(), false);
    assert.match(await page.locator('#landscapeCounts').textContent(), /3073 vegetation polygons \(1990 forest\/wood\), 1155 tree nodes, 740 lamps, 77 traffic-calming features/);
    await page.selectOption('#landscapeKind', 'calming');
    await page.locator('#landscapeSearch').fill('node/10951243516');
    await page.selectOption('#landscapeMatch', 'calming:node/10951243516');
    await waitSettled(page, () => __sourceCity3d.environment.landscape.raisedLoaded > 0);
    assert.match(await page.locator('#landscapeEvidence').textContent(), /aligned to way\/988011985/);
    assert.match(await page.locator('#landscapeEvidence').textContent(), /No surveyed bump dimensions or collision/);
    await page.screenshot({path: out + '/nairobi-calming-bump.png'});

    await page.locator('#landscapeSearch').fill('node/474541859');
    await page.selectOption('#landscapeMatch', 'calming:node/474541859');
    await waitSettled(page, () => __sourceCity3d.environment.landscape.referenceLoaded > 0);
    assert.match(await page.locator('#landscapeEvidence').textContent(), /Reference only:/);
    assert.match(await page.locator('#landscapeEvidence').textContent(), /No built shape asserted/);

    await page.selectOption('#landscapeKind', 'cover');
    await page.locator('#landscapeSearch').fill('Havilah ranch');
    await page.selectOption('#landscapeMatch', 'cover:way/1446461833');
    await waitSettled(page);
    assert.match(await page.locator('#landscapeEvidence').textContent(), /Camera shows derived polygon-bounds centre/);

    // Sky -> Furnishings: illustrative 3D bench + reference bus-stop + warmed GPU stability.
    assert.equal(await page.locator('#furnishingReview').isHidden(), false);
    await page.locator('#furnishingSearch').fill('bench');
    const firstBench = await page.locator('#furnishingMatch option').nth(1).getAttribute('value');
    assert.ok(firstBench && firstBench.startsWith('node/'));
    await page.selectOption('#furnishingMatch', firstBench);
    await waitSettled(page, () => __sourceCity3d.environment.furnishings.formsLoaded > 0);
    assert.match(await page.locator('#furnishingEvidence').textContent(), /illustrative-form/);
    assert.match(await page.locator('#furnishingEvidence').textContent(), /No collision/);
    await page.screenshot({path: out + '/nairobi-furnishing-bench.png'});

    await page.locator('#furnishingSearch').fill('node/541352243');
    await page.selectOption('#furnishingMatch', 'node/541352243');
    await waitSettled(page, () => __sourceCity3d.environment.furnishings.referencesLoaded > 0);
    assert.match(await page.locator('#furnishingEvidence').textContent(), /Railway Stage/);
    assert.match(await page.locator('#furnishingEvidence').textContent(), /reference-symbol/);

    const warmed = await page.evaluate(() => ({
      geometries: __sourceCity3d.geometries,
      programs: __sourceCity3d.shaderPrograms,
      boundaries: __sourceCity3d.environment.furnishings.boundariesLoaded,
    }));
    assert.ok(warmed.boundaries > 0, 'Expected loaded CBD tiles to include 1.4m wall/fence boundary frames');
    for (let i = 0; i < 3; i++) {
      await page.locator('#furnishingLayer').uncheck();
      await page.waitForFunction(() => !__sourceCity3d.environment.furnishings.visible);
      await page.locator('#furnishingLayer').check();
      await page.waitForFunction(() => __sourceCity3d.environment.furnishings.visible);
      await page.locator('#mappedCalming').uncheck();
      await page.waitForFunction(() => !__sourceCity3d.environment.landscape.visible);
      await page.locator('#mappedCalming').check();
      await page.waitForFunction(() => __sourceCity3d.environment.landscape.visible);
    }
    const after = await page.evaluate(() => __sourceCity3d);
    assert.equal(after.geometries, warmed.geometries);
    assert.equal(after.shaderPrograms, warmed.programs);
    assert.equal(after.environment.pointLights, 0);
    assert.equal(after.failedTiles, 0);

    await page.locator('#detailsLayer').uncheck();
    await page.waitForFunction(() => !__sourceCity3d.environment.furnishings.visible && !__sourceCity3d.environment.landscape.visible);
    await page.locator('#detailsLayer').check();
    await page.waitForFunction(() => __sourceCity3d.environment.furnishings.visible && __sourceCity3d.environment.landscape.visible);

    await page.setViewportSize({width: 390, height: 844});
    await page.selectOption('#menuSection', 'Explore');
    await page.selectOption('#cameraView', 'street');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({path: out + '/nairobi-furnishing-mobile.png'});

    const rawAfter = await (await page.request.get(base + '/index.json')).body();
    assert.equal(crypto.createHash('sha256').update(rawAfter).digest('hex'), PINNED_MANIFEST_SHA256);
    assert.deepEqual(errors, []);
    await context.close();

    // Fail-closed stale sidecar verification.
    const staleCtx = await browser.newContext({viewport: {width: 1280, height: 800}});
    const stalePage = await staleCtx.newPage();
    const staleErrors = [];
    stalePage.on('pageerror', e => staleErrors.push(String(e)));
    await stalePage.route('**/landscape_features*.json*', async route => {
      const resp = await route.fetch();
      const body = await resp.json();
      body.manifestSha256 = '0'.repeat(64);
      await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(body)});
    });
    await stalePage.route('**/source_furnishings*.json*', async route => {
      const resp = await route.fetch();
      const body = await resp.json();
      body.manifestSha256 = '0'.repeat(64);
      await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(body)});
    });
    await stalePage.goto(base + '/');
    await stalePage.waitForFunction(() => window.__sourceCity3d?.city === 'nairobi' && __sourceCity3d.activeLoads === 0);
    const staleState = await stalePage.evaluate(() => ({
      landscape: __sourceCity3d.environment.landscape,
      furnishings: __sourceCity3d.environment.furnishings,
      landscapeDisabled: document.querySelector('#landscapeMatch').disabled,
      furnishingDisabled: document.querySelector('#furnishingMatch').disabled,
      landscapeText: document.querySelector('#landscapeCounts').textContent,
      furnishingText: document.querySelector('#furnishingCounts').textContent,
    }));
    assert.equal(staleState.landscape.available, null);
    assert.equal(staleState.landscape.raisedLoaded, 0);
    assert.equal(staleState.furnishings.available, null);
    assert.equal(staleState.furnishings.formsLoaded, 0);
    assert.equal(staleState.landscapeDisabled, true);
    assert.equal(staleState.furnishingDisabled, true);
    assert.match(staleState.landscapeText, /Landscape manifest identity mismatch/);
    assert.match(staleState.furnishingText, /Invalid furnishings manifest binding/);
    assert.deepEqual(staleErrors, []);
    await staleCtx.close();

    fs.writeFileSync(
      out + '/nairobi-furnishing-audit.json',
      JSON.stringify({manifestSha, initialLandscape: initial.environment.landscape, initialFurnishings: initial.environment.furnishings, street, warmed, staleState}, null, 2)
    );
    console.log('PASS Nairobi whole-upload landscape, conservative traffic calming, mapped furnishings, 1.4m boundary frames, path filter, stale-sidecar rejection and unchanged manifest.');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
