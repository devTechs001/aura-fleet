/* Optional real-WebGL geometry regression; synthetic fixture, not source-city coverage. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.AURA_PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const threeBuild = process.env.AURA_THREE_BUILD || path.join(root, '.cache/natural-view/node_modules/three/build');

(async () => {
  // Serve only the fixture and local module assets. No map downloads or fabricated source receipts.
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://fixture');
    if (url.pathname === '/') {
      res.setHeader('Content-Type', 'text/html');
      return res.end('<!doctype html><title>3D road surface regression</title><body style="margin:0"></body>');
    }
    const match = /^\/(tools|vendor)\/([a-zA-Z0-9_.-]+\.(?:mjs|js))$/.exec(url.pathname);
    if (!match) { res.writeHead(404); return res.end(); }
    const file = path.join(match[1] === 'vendor' ? threeBuild : path.join(root, 'tools'), match[2]);
    try { res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(file)); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
  let browser;
  try {
    browser = await chromium.launch({
      headless: true, executablePath: process.env.AURA_CHROMIUM_EXECUTABLE || undefined,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const result = await page.evaluate(async () => {
      const T = await import('/vendor/three.module.js');
      const W = await import('/tools/source_road_works.mjs');
      const { ROAD_MATERIALS } = await import('/tools/source_city_materials.mjs');
      const scene = new T.Scene();
      scene.background = new T.Color(0x0000ff);
      const renderer = new T.WebGLRenderer({ antialias: false });
      renderer.setSize(640, 640); document.body.append(renderer.domElement);
      const target = new T.WebGLRenderTarget(640, 640);
      const camera = new T.OrthographicCamera(-25, 25, 25, -25, .1, 200);
      camera.position.set(20, 100, -10); camera.up.set(0, 0, -1); camera.lookAt(20, 0, -10);
      camera.updateMatrixWorld();
      const material = new T.MeshBasicMaterial({ color: 0xff0000 });
      const roadMaterials = Object.fromEntries(Object.keys(ROAD_MATERIALS).map(k => [k, material]));
      const works = W.createRoadWorksMaterials(T);
      const bridge = { sourceId: 'way/1', anchorXY: [0, 0], widthM: 8, localPoints: [[0, 0, 6], [30, 0, 6], [30, 30, 6]], rampIn: false, rampOut: false, rampLenM: 0, isPath: false, surface: 'asphalt', heightStatus: 'estimate' };
      const source = JSON.stringify(bridge);
      const group = W.buildElevatedBridgeGroup(T, bridge, null, roadMaterials, works, { laneMarkings: false });
      const deck = group.children.find(o => o.userData.bulkLayer === 'bridgeDeck');
      // Render only the surface to isolate gaps from side walls and piers.
      scene.add(deck);
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      const pixel = new Uint8Array(4), probe = new T.Vector3(31, 6, 1).project(camera);
      renderer.readRenderTargetPixels(target, Math.floor((probe.x + 1) * 320), Math.floor((probe.y + 1) * 320), 1, 1, pixel);
      const ray = new T.Raycaster(new T.Vector3(28.7, 50, -1.2), new T.Vector3(0, -1, 0));
      deck.updateMatrixWorld();
      const insideHits = ray.intersectObject(deck).length;
      renderer.setRenderTarget(null); renderer.render(scene, camera);
      // Warm and rebuild real geometry; disposal must return to the same count.
      W.disposeRoadWorksGroup(group); deck.removeFromParent(); deck.geometry.dispose();
      renderer.render(scene, camera);
      const baseline = renderer.info.memory.geometries;
      for (let i = 0; i < 4; i++) {
        const next = W.buildElevatedBridgeGroup(T, bridge, null, roadMaterials, works);
        scene.add(next); renderer.render(scene, camera);
        W.disposeRoadWorksGroup(next); renderer.render(scene, camera);
      }
      const after = renderer.info.memory.geometries;
      const unchanged = source === JSON.stringify(bridge);
      target.dispose(); material.dispose(); works.dispose(); renderer.dispose();
      return { outerCornerPixel: Array.from(pixel), insideHits, baseline, after, unchanged };
    });
    assert.ok(result.outerCornerPixel[0] > 240 && result.outerCornerPixel[2] < 10, 'The former outside bend gap must be covered by deck pixels');
    assert.equal(result.insideHits, 1, 'The inside bend must have exactly one surface, not overlapping per-edge rectangles');
    assert.equal(result.after, result.baseline, 'Repeated real-Three rebuild/dispose must not leak geometries');
    assert.equal(result.unchanged, true);
    assert.deepEqual(errors, []);
    console.log('PASS 3D road surface WebGL fixture: outside bend gap covered, inside overlap removed, immutable profile, no geometry leaks or browser errors.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
