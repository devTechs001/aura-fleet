/* End-to-end Playwright verification for integrated Nairobi CBD + Central Bus Station. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const { chromium } = require('playwright');

// Verify raw split-packet HTTP/1.1 Transfer-Encoding: chunked POST works (reverse-proxy regression)
function sendChunkedPost(port, path, jsonObj) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(jsonObj);
    const hexLen = payload.length.toString(16);
    const sock = net.createConnection({ host: '127.0.0.1', port }, () => {
      const headers =
        `POST ${path} HTTP/1.1\r\n` +
        `Host: 127.0.0.1:${port}\r\n` +
        `Content-Type: application/json\r\n` +
        `Transfer-Encoding: chunked\r\n\r\n`;
      sock.write(headers);
      // Deliberately split TCP segments between headers and chunked body
      setTimeout(() => {
        sock.write(`${hexLen}\r\n${payload}\r\n0\r\n\r\n`);
      }, 25);
    });
    let raw = '';
    sock.on('data', (d) => { raw += d.toString('utf8'); });
    sock.on('end', () => {
      const idx = raw.indexOf('\r\n\r\n');
      resolve(idx >= 0 ? JSON.parse(raw.slice(idx + 4)) : {});
    });
    sock.on('error', reject);
  });
}

(async () => {
  let executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  let args = ['--no-sandbox'];
  if (!executablePath) {
    try {
      const mod = require('@sparticuz/chromium');
      const c = mod.default || mod;
      executablePath = await c.executablePath();
      args = c.args;
    } catch {}
  }

  const ldPath = ['/tmp/al2023/lib', '/tmp', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  const browser = await chromium.launch({ executablePath, args, env: { ...process.env, LD_LIBRARY_PATH: ldPath }, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.75 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (r.status() === 404) errors.push(`404: ${r.url()}`); });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    const base = process.env.AURA_BASE_URL || 'http://127.0.0.1:8080';
    const port = Number(new URL(base).port || 8080);

    // 1. Baseline HTML & policy checks
    const rootHtml = await (await page.request.get(base + '/drive')).text();
    assert.ok(rootHtml.includes('FIRST DEPARTURE'));
    assert.ok(rootHtml.includes('Not a surveyed replica'));

    await page.goto(base + '/drive?graphics=low');
    await page.waitForFunction(() => window.__cbdTerminal?.ready, null, { timeout: 60000 });

    // 2. Verify real Nairobi source-map streaming + Central Bus Station (way/125299163) world & spawn
    const init = await page.evaluate(() => {
      const a = window.__cbdTerminal;
      return {
        scene: a.site.group.userData,
        sourceMapActive: a.state.sourceMapActive,
        activeTileCount: a.state.activeTileCount,
        rw: a.state.rw,
        p: a.state.player,
        park: a.state.dash.handbrake,
        mode: a.state.drive.mode,
        street: document.getElementById('streetName').textContent,
        drawerHidden: document.getElementById('menuDrawer').hidden,
        signalMeshes: a.site.group.getObjectByName('Streamed 3D traffic signals & signs')?.children.length || 0,
        layerToggles: document.querySelectorAll('[data-road-layer]').length,
      };
    });
    assert.equal(init.scene.geolocated, true);
    assert.equal(init.scene.sourceMapPack, true);
    assert.equal(init.sourceMapActive, true);
    assert.ok(init.activeTileCount >= 6, 'Expected C++ SourceMapStreamer 3x3 active tiles');
    assert.ok(init.scene.streamedTiles >= 6, 'Expected browser /nairobi-map/ streamed tiles');
    assert.equal(init.scene.parcelWayId, 'way/125299163');
    assert.equal(init.scene.bays, 12);
    assert.equal(init.scene.people, 64);
    assert.ok(init.scene.cbdRoads >= 2000, 'Expected full streamed road network');
    assert.ok(init.scene.cbdJunctions >= 2000, 'Expected finished junction hubs');
    assert.ok(init.scene.cbdKerbs >= 500, 'Expected 3D raised road kerbs');
    assert.ok(init.scene.cbdLaneDashes >= 100, 'Expected lane & zebra road markings');
    assert.ok(init.scene.cbdBridges >= 10, 'Expected 3D elevated viaduct decks & piers');
    assert.ok(init.signalMeshes >= 6, 'Expected 3D traffic signals from source_road_furniture.json');
    assert.ok(init.scene.cbdBuildings >= 5000, 'Expected real streamed Nairobi buildings');
    assert.equal(init.rw.trTotal, 197, 'Expected 197 OSM turn restrictions loaded');
    assert.ok(init.rw.tr >= 12, 'Expected enforced turn restrictions in active CBD window');
    assert.equal(init.layerToggles, 6, 'Expected 6 road-works layer toggles in World role tab');
    assert.ok(Math.abs(init.p.x - 1287.7) < 0.8);
    assert.ok(Math.abs(init.p.y - (-11.697)) < 0.8);
    assert.equal(init.park, true);
    assert.equal(init.mode, 0);
    assert.equal(init.street, 'Central Bus Station · Bay B01');
    assert.equal(init.drawerHidden, true, 'Info menu drawer must start closed so scene is unobstructed');

    // 3. Verify compact HUD coverage (< 8% of desktop screen!) and non-overlap
    const hudStats = await page.evaluate(() => {
      const sels = ['#topLeft', '#hud', '#controls'];
      const rects = sels.map((sel) => {
        const r = document.querySelector(sel).getBoundingClientRect();
        return { sel, l: r.left, t: r.top, r: r.right, b: r.bottom, area: Math.max(0, r.width) * Math.max(0, r.height) };
      });
      const totalArea = rects.reduce((s, r) => s + r.area, 0);
      return { rects, ratio: totalArea / (innerWidth * innerHeight) };
    });
    assert.ok(hudStats.ratio < 0.085, `HUD must stay compact (<8.5% of screen), got ${(hudStats.ratio * 100).toFixed(1)}%`);

    const assertNoPanelOverlap = async (label) => {
      const rects = await page.evaluate(() =>
        ['#topLeft', '#hud', '#controls', '#orbitTools']
          .filter((sel) => {
            const el = document.querySelector(sel);
            return el && !el.hidden && getComputedStyle(el).display !== 'none';
          })
          .map((sel) => {
            const r = document.querySelector(sel).getBoundingClientRect();
            return { sel, l: r.left, t: r.top, r: r.right, b: r.bottom };
          })
      );
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          const overlap = a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
          assert.equal(overlap, false, `${label}: ${a.sel} overlaps ${b.sel}`);
        }
      }
    };
    await assertNoPanelOverlap('desktop 1440x900');

    // 4. Test Info drawer toggle, Pause/Resume activity, and HUD hide toggle
    const initialTime = await page.evaluate(() => window.__cbdTerminal.site.time);
    await page.waitForTimeout(300);
    assert.ok((await page.evaluate(() => window.__cbdTerminal.site.time)) > initialTime);

    await page.click('#menuToggle');
    assert.equal(await page.evaluate(() => document.getElementById('menuDrawer').hidden), false);
    await page.click('#motion');
    const paused = await page.evaluate(() => window.__cbdTerminal.site.time);
    await page.waitForTimeout(280);
    assert.equal(await page.evaluate(() => window.__cbdTerminal.site.time), paused);
    await page.click('#motion');
    await page.click('#menuToggle');
    assert.equal(await page.evaluate(() => document.getElementById('menuDrawer').hidden), true);

    await page.click('#hudToggle');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('controls')).display), 'none');
    await page.click('#hudToggle');
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.getElementById('controls')).display), 'none');

    // Exercise each road-work toggle through its visible World-tab button.
    await page.click('#menuToggle');
    await page.click('[data-role="world"]');
    for (const button of await page.locator('[data-road-layer]').all()) {
      const key = await button.getAttribute('data-road-layer');
      const before = await page.evaluate((k) => window.__cbdTerminal.site.roadLayerVisibility[k], key);
      await button.click();
      assert.equal(await page.evaluate((k) => window.__cbdTerminal.site.roadLayerVisibility[k], key), !before);
      await button.click();
      assert.equal(await page.evaluate((k) => window.__cbdTerminal.site.roadLayerVisibility[k], key), before);
    }
    await page.click('#menuToggle');

    // 5. Test every gear & driving button (including single-click Depart & Auto CBD!)
    await page.click('#reverse');
    await page.waitForFunction(() => window.__cbdTerminal.state.drive.mode === -1);
    await page.click('#gearN');
    await page.waitForFunction(() => window.__cbdTerminal.state.drive.mode === 0);
    await page.click('#gearD');
    await page.waitForFunction(() => window.__cbdTerminal.state.drive.mode === 1);

    // Single-click #drive ("Depart") must release Park, select D, and roll forward on its own!
    await page.click('#reset');
    await page.waitForFunction(() => window.__cbdTerminal.state.dash.handbrake && window.__cbdTerminal.state.drive.mode === 0);
    await page.click('#drive');
    await page.waitForFunction(
      ([ix, iy]) => Math.hypot(window.__cbdTerminal.state.player.x - ix, window.__cbdTerminal.state.player.y - iy) > 2.2,
      [init.p.x, init.p.y],
      { timeout: 10000 }
    );
    const afterDepartClick = await page.evaluate(() => ({
      x: window.__cbdTerminal.state.player.x,
      y: window.__cbdTerminal.state.player.y,
      park: window.__cbdTerminal.state.dash.handbrake,
      mode: window.__cbdTerminal.state.drive.mode,
    }));
    const departDist = Math.hypot(afterDepartClick.x - init.p.x, afterDepartClick.y - init.p.y);
    assert.equal(afterDepartClick.park, false);
    assert.equal(afterDepartClick.mode, 1);
    assert.ok(departDist > 2.2, `Single click on Depart must roll coach out of B01 (moved ${departDist.toFixed(2)} m)`);

    // Hold on-screen ▲ Accel button to drive further toward the Temple Rd / Hakati Rd station exit!
    const accelBox = await page.locator('[data-key="ArrowUp"]').boundingBox();
    await page.mouse.move(accelBox.x + accelBox.width / 2, accelBox.y + accelBox.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(2200);
    await page.mouse.up();

    const outDir = 'data/generated/cbd-terminal';
    fs.mkdirSync(outDir, { recursive: true });
    await page.screenshot({ path: outDir + '/departure.png' });

    // Engage Auto CBD button and drive smoothly onto Temple Road / CBD network
    await page.click('#autopilot');
    await page.waitForFunction(
      ([ix, iy]) => Math.hypot(window.__cbdTerminal.state.player.x - ix, window.__cbdTerminal.state.player.y - iy) > 28.0,
      [init.p.x, init.p.y],
      { timeout: 18000 }
    );
    const cityPos = await page.evaluate(() => ({
      x: window.__cbdTerminal.state.player.x,
      y: window.__cbdTerminal.state.player.y,
      street: document.getElementById('streetName').textContent,
    }));
    const totalMoved = Math.hypot(cityPos.x - init.p.x, cityPos.y - init.p.y);
    assert.ok(totalMoved > 28.0, `Coach must drive across station apron toward CBD streets (moved ${totalMoved.toFixed(1)} m)`);
    await page.screenshot({ path: outDir + '/city_drive.png' });

    // Verify Nairobi Expressway Viaduct elevated corridor dispatch (>8.5 m above ground)
    const expResp = await page.request.post(base + '/terminal/dispatch', { data: { preset: 'expressway', state: true } });
    const expJson = await expResp.json();
    assert.ok(expJson.player.elevation > 8.5, `Expected Expressway viaduct elevation > 8.5 m, got ${expJson.player.elevation}`);

    // Return to Bay B01 via Reset button
    await page.click('#reset');
    await page.waitForFunction(
      (ix) => Math.abs(window.__cbdTerminal.state.player.x - ix) < 0.5 && window.__cbdTerminal.state.dash.handbrake,
      init.p.x
    );

    // 6. Verify all 14 cameras + orbit controls + screenshots
    const views = await page.evaluate(() => window.__cbdTerminal.cameraViews.map((v) => v.id));
    assert.equal(views.length, 14);
    for (const id of views) {
      await page.selectOption('#cameraSelect', id);
      await page.waitForFunction((v) => window.__cbdTerminal.camera.userData.terminalView === v, id);
      const pose = await page.evaluate(() => ({
        p: window.__cbdTerminal.camera.position.toArray(),
        q: window.__cbdTerminal.camera.quaternion.toArray(),
        fov: window.__cbdTerminal.camera.fov,
      }));
      assert.ok([...pose.p, ...pose.q, pose.fov].every(Number.isFinite), id);
    }

    const beforeOrbit = await page.evaluate(() => ({
      eye: window.__cbdTerminal.camera.position.toArray(),
      x: window.__cbdTerminal.state.player.x,
    }));
    await page.click('[data-orbit="left"]');
    await page.waitForFunction((eye) => window.__cbdTerminal.camera.position.distanceTo(new THREE.Vector3(...eye)) > 0.1, beforeOrbit.eye);
    await page.click('[data-orbit="reset"]');
    await page.waitForFunction((eye) => window.__cbdTerminal.camera.position.distanceTo(new THREE.Vector3(...eye)) < 0.05, beforeOrbit.eye);

    await page.selectOption('#cameraSelect', 'station');
    await page.waitForFunction(() => window.__cbdTerminal.camera.userData.terminalView === 'station');
    await page.waitForTimeout(200);
    await page.screenshot({ path: outDir + '/station.png' });

    await page.selectOption('#cameraSelect', 'driver');
    await page.waitForFunction(() => window.__cbdTerminal.camera.userData.terminalView === 'driver');
    await page.waitForTimeout(200);
    await page.screenshot({ path: outDir + '/driver.png' });

    await page.selectOption('#cameraSelect', 'chase');
    await page.waitForFunction(() => window.__cbdTerminal.camera.userData.terminalView === 'chase');
    await page.waitForTimeout(200);
    await page.screenshot({ path: outDir + '/chase_b01.png' });

    // 7. Compact & Mobile viewport HUD checks
    await page.setViewportSize({ width: 960, height: 540 });
    await page.waitForTimeout(200);
    await assertNoPanelOverlap('compact 960x540');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    assert.ok(await page.locator('#drive').isVisible());
    assert.ok(await page.locator('[data-key="ArrowUp"]').isVisible());
    await page.selectOption('#cameraSelect', 'orbit');
    await page.waitForFunction(() => window.__cbdTerminal.camera.userData.terminalView === 'orbit');
    await assertNoPanelOverlap('mobile 390x844 orbit');
    await page.selectOption('#cameraSelect', 'platform');
    await page.waitForFunction(() => window.__cbdTerminal.camera.userData.terminalView === 'platform');
    await assertNoPanelOverlap('mobile 390x844 platform');
    await page.screenshot({ path: outDir + '/mobile.png' });

    const dimensions = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, v: innerWidth }));
    assert.equal(dimensions.w, dimensions.v, 'No horizontal overflow');

    // 8. Policy & split-TCP chunked POST + watchdog safety verification
    const protectedWorld = await (await page.request.get(base + '/world')).json();
    assert.equal(protectedWorld.navigationReady, false);
    assert.ok(protectedWorld.error.includes('Retired city geometry'));

    await page.goto('about:blank');
    await sendChunkedPost(port, '/terminal/start', {});
    const chunkedGear = await sendChunkedPost(port, '/action', { name: 'gear_r', state: true });
    assert.equal(chunkedGear.drive.mode, -1, 'Split-TCP chunked POST /action must parse body cleanly');

    await page.request.post(base + '/input', { data: { th: 0.6, br: 0, st: 0.4 } });
    let stale = null;
    for (let attempt = 0; attempt < 15; attempt++) {
      await page.waitForTimeout(220);
      stale = await (await page.request.get(base + '/state')).json();
      if (stale.demand.br === 1 && stale.demand.th === 0) break;
    }
    assert.equal(stale.demand.th, 0);
    assert.equal(stale.demand.st, 0);
    assert.equal(stale.demand.br, 1, 'Server watchdog brakes after input stops');

    assert.deepEqual(errors, []);
    console.log(
      'PASS: Integrated Nairobi CBD + Central Bus Station (way/125299163), finished CBD roads/junctions/kerbs/bridges, compact HUD (' +
        (hudStats.ratio * 100).toFixed(1) +
        '% screen), all buttons + chunked POST + Auto CBD + 14 cameras verified!',
      { departDist: Number(departDist.toFixed(2)), totalMoved: Number(totalMoved.toFixed(1)), street: cityPos.street }
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
