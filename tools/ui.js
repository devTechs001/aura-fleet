// AuraFleet UI primitives (phase B, first cut) — the shared, dependency-free
// layer for the workshop/drive panels: a tiny reactive store, an aria-correct
// panel toggler and a kit-list renderer. House pattern: IIFE attach to root
// (classic script, no bundler yet) + CommonJS export for the node suites.
// Phase B2 will move panels onto TS + Preact behind this same seam.
(function (root, factory) {
  const api = factory(root);
  root.AuraUI = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // createStore(initial): minimal observable state. set() applies a patch,
  // freezes the next state and notifies subscribers with (state, prev).
  function createStore(initial) {
    let state = Object.freeze(Object.assign({}, initial || {}));
    const subs = new Set();
    return {
      get: function () { return state; },
      set: function (patch) {
        const prev = state;
        state = Object.freeze(Object.assign({}, state, patch || {}));
        subs.forEach(function (fn) { fn(state, prev); });
        return state;
      },
      subscribe: function (fn) {
        subs.add(fn);
        return function unsubscribe() { subs.delete(fn); };
      }
    };
  }

  // createPanelToggler(doc, [[panelId, buttonId], ...]) -> { show(name) }.
  // Exactly one panel visible; aria-expanded on every controlling button.
  // show(null) hides all. Buttons are wired automatically.
  function createPanelToggler(doc, pairs) {
    function show(name) {
      for (const pair of pairs || []) {
        const panelId = pair[0], buttonId = pair[1];
        const open = panelId === name;
        const panel = doc.getElementById(panelId);
        const button = doc.getElementById(buttonId);
        if (panel) panel.hidden = !open;
        if (button) button.setAttribute('aria-expanded', String(open));
      }
    }
    for (const pair of pairs || []) {
      const button = doc.getElementById(pair[1]);
      if (button) button.onclick = function () { show(pair[0]); };
    }
    return { show: show };
  }

  // renderKitList(doc, container, items, onPick) -> Map(id -> button).
  // One button per kit item; onPick(item) receives the item, not the event.
  function renderKitList(doc, container, items, onPick) {
    const buttons = new Map();
    for (const item of items || []) {
      const b = doc.createElement('button');
      b.textContent = item.label || item.id || '';
      if (item.id) b.setAttribute('data-kit-id', item.id);
      b.onclick = function () { onPick(item); };
      if (container) container.appendChild(b);
      buttons.set(item.id, b);
    }
    return buttons;
  }

  return Object.freeze({
    createStore: createStore,
    createPanelToggler: createPanelToggler,
    renderKitList: renderKitList
  });
});
