'use strict';
/* Site menu polish contract (user: "clean, hidable, scaled, more
 * usages/functions"). One shared enhancer — tools/site_menu.js — serves a
 * grouped quick-filter panel on every page: collapsible categories with
 * persistence, S/M/L density scale, on-this-page jumps, page-control
 * shortcuts, current-page highlight, keyboard (M / / / Esc / arrows),
 * copy-link. Legacy link strips fold away. Retired routes stay unlinked. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('tools/site_menu.js', 'utf8');

// parses standalone and exposes its directory for the pins below
new Function(src);
const menu = require('../tools/site_menu.js');
assert.ok(menu.AURA_SITE_MENU, 'site_menu.js exports its contract');
assert.ok(Array.isArray(menu.DIRECTORY) && menu.DIRECTORY.length >= 5, 'directory groups');

// clean + more functions: filter, keyboard, scale, copy, section jumps, controls
for (const token of ['afmFilter', 'applyFilter', 'ArrowDown', 'Escape',
  "key === 'm'", "key === '/'", 'afm-scale-btn', 'Copy link',
  'On this page', 'Page controls', 'afm-here', 'afm-strip-toggle',
  'localStorage', 'prefers-reduced-motion']) {
  assert.ok(src.includes(token), 'site_menu.js offers: ' + token);
}

// hidable + scaled: fold state per group and per strip, three densities
assert.ok(src.includes("store.get('grp."), 'group collapse persisted');
assert.ok(src.includes("store.get('strip"), 'legacy strip fold persisted');
assert.ok(/SCALE = \{[^}]*s:/.test(src) && /l:/.test(src), 'S/M/L density scale');

// the directory must only point at live, non-retired routes
const RETIRED = ['/drive', '/2d', '/index', '/nairobi'];
const hrefs = [];
for (const g of menu.DIRECTORY) for (const [, href] of g.items) hrefs.push(href);
assert.ok(hrefs.length >= 20, 'directory carries the site');
for (const href of hrefs) {
  assert.ok(menu.safePath(href), 'safe link ' + href);
  for (const r of RETIRED) {
    assert.ok(!(href === r || href === r + '/'), 'never resurrect ' + r);
  }
}
for (const need of ['/workshop', '/man', '/isuzu-bus', '/man-construction', '/bus-station', '/atlas']) {
  assert.ok(hrefs.includes(need), 'directory includes ' + need);
}

// every real page carries the enhancer; the retired /2d target does not
const pages = fs.readdirSync('tools').filter(f => f.endsWith('.html'));
let wired = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join('tools', page), 'utf8');
  if (page === 'web_preview3d.html') {
    assert.ok(!html.includes('/site-menu.js'), 'retired /2d page stays untouched');
    continue;
  }
  assert.ok(html.includes('<script src="/site-menu.js"></script>'), page + ' carries the site menu');
  wired++;
}
assert.ok(wired >= 25, 'wired across the real pages (' + wired + ')');

// the preview server routes the enhancer as JavaScript
const server = fs.readFileSync('tools/web_preview.cpp', 'utf8');
assert.ok(server.includes('route == "/site-menu.js"'), 'served /site-menu.js route');
assert.ok(/site_menu\.js", ""\)[\s\S]{0,120}application\/javascript/.test(server), 'served as javascript');

console.log('PASS: site menu — clean grouped panel, hidable groups + strips, S/M/L scale, quick filter, on-page jumps, page-control shortcuts, keyboard + persisted state (' + wired + ' pages)');
