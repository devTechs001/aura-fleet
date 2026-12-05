# UI Architecture & Realism Plan

Status as of 2026-12-04 (slices 10–11). This document records the agreed
realism plan, the current UI inventory, the module conventions, and how to
extend the UI layer. It is the reference for Phase B work.

## 1. The realism decision (recorded)

"Realism" for this project comes from three levers, executed in order:

| Phase | Lever | State |
|---|---|---|
| **A — rendering** | ACES tone mapping, sRGB output, PMREM image-based lighting, PCFSoft player-following sun shadows, per-surface `envMapIntensity` | **Done** (PR #61) |
| **B — UI architecture** | 1st cut: dependency-free `AuraUI` primitives (store / panel toggler / kit list) extracted behind a stable seam. 2nd cut (B2): TypeScript + Preact panels behind the same seam, Vite toolchain. | **In progress** (this PR) |
| **C — process depth** | Formal state machine for the production line (stations = states, QC gates = guards), per-joint torque specs, richer QC evidence | Planned |
| Backlog | `WebGPURenderer` (three.js r186+ line, auto WebGL2 fallback), glTF/KTX2 part pipeline, Rapier physics for hands-on part handling | Backlog |

A full React-Three-Fiber port was **considered and rejected**: R3F wants a
component per mesh, which fights the part-builder pattern
(`buildScaniaChassis` etc. return imperative THREE groups) and buys no
realism for this codebase. The scene layer stays imperative THREE; only the
*panels/HUD* become declarative.

## 2. Current UI inventory

| Surface | File | Size | Notes |
|---|---|---|---|
| Drive simulator (world, HUD, audio, cockpit rig) | `tools/web_preview3d.html` | ~6.8k lines | Single inline classic script; shared globals (renderer, scene, camera). Served at `/` and `/drive`. |
| Workshop (yard, production order, showroom) | `tools/engineer_yard.html` | ~450 lines | Inline script; now uses `AuraUI` primitives. Served at `/workshop`. |
| Part builders (shared by drive + yard + tests) | `tools/vehicle_parts.js` | ~2.5k lines | IIFE attach + CommonJS dual export. |
| Yard 3D module | `tools/engineer_yard.js` | ~500 lines | Same dual-export pattern. |
| **UI primitives** | `tools/ui.js` | ~100 lines | **New (B1).** Served at `/ui.js`. |

## 3. The `AuraUI` seam (Phase B1)

`tools/ui.js` follows the house pattern — IIFE attaching to `globalThis`
(`AuraUI.*` as a classic script) with a CommonJS export so the node suites
test it without a browser. Three primitives:

- **`AuraUI.createStore(initial)`** — minimal observable state. `set(patch)`
  applies an Object.assign patch, freezes the next state, notifies
  subscribers with `(state, prev)`; `subscribe(fn)` returns an unsubscribe
  function. Immutability contract: previous state objects are never mutated.
- **`AuraUI.createPanelToggler(doc, [[panelId, buttonId], ...])`** — exactly
  one panel visible, `aria-expanded` kept in sync on every controlling
  button, `show(null)` hides all, buttons wired automatically.
- **`AuraUI.renderKitList(doc, container, items, onPick)`** — one button per
  kit item, `data-kit-id` attribute, `onPick(item)` receives the item (not
  the event). Used by the showroom-hall plinth list and the brand-showcase
  row in the workshop.

The workshop's `showPanel` is now `AuraUI.createPanelToggler(...).show`
(with identical call sites), and both kit-button loops go through
`renderKitList` with their focus/caption/photo callbacks.

## 4. Testing pattern (no browser)

`tests/ui_tests.js` uses a minimal DOM stub (`getElementById` auto-creating
elements with `hidden`/`attrs`, `createElement`, containers with
`appendChild`) to test the store semantics, the aria behaviour and the kit
list. New UI primitives must ship the same way — pure logic first, DOM
persistence only at the edges. Run with the other suites:

```
node tests/ui_tests.js   # and the rest of tests/*.js
```

## 5. Routes

The C++ server (`tools/web_preview.cpp`) serves the UI layer explicitly:

- `/` and `/drive` → `tools/web_preview3d.html`
- `/workshop` → `tools/engineer_yard.html`
- `/three.js`, `/vehicle-parts.js`, `/engineer-yard.js`, **`/ui.js`** → the
  matching file under `tools/`, `application/javascript`, no-store headers.

When adding a UI file: create `tools/<name>.js` in the IIFE-attach +
CommonJS pattern, add a route branch next to the others, add a test, keep
the file dependency-free (the offline constraint: no CDN, no external
assets).

## 6. Phase B2 — the planned second cut

1. `npm` toolchain: `package.json`, Vite, TypeScript, Preact (registry is
   reachable from the sandbox; `node_modules` stays out of Git).
2. Panels migrate to typed Preact components that consume the **same
   `AuraUI` store contract** — the seam from B1 is the migration boundary.
3. The drive HUD (speed/pedals/gears/audio indicators) is the highest-value
   first target; the workshop production panel follows.
4. `run_preview.sh` gains a `vite build` step with a source-mode fallback so
   the self-healing boot keeps working when `node_modules` is absent.
5. CI: add `npm ci && npm run build` to the workflow before the existing
   steps; the C++ routes gain a `/assets/` handler for built bundles.

## 7. Conventions going forward

- No framework inside the 3D scene builders — imperative THREE only.
- All UI state flows through the store seam (no scattered module globals for
  new features).
- Every new UI module: dual export, node-testable logic, `node --check`,
  suite entry, route entry, and an entry in this document.
- Renderer changes land only behind the `graphics=low` guard and must keep
  the WebGL context-loss recovery path working.
