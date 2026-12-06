# UI Architecture & Realism Plan

Status as of 2026-12-04 (slices 10–11). This document records the agreed
realism plan, the current UI inventory, the module conventions, and how to
extend the UI layer. It is the reference for Phase B work.

## 1. The realism decision (recorded)

"Realism" for this project comes from three levers, executed in order:

| Phase | Lever | State |
|---|---|---|
| **A — rendering** | ACES tone mapping, sRGB output, PMREM image-based lighting, PCFSoft player-following sun shadows, per-surface `envMapIntensity` | **Done** (PR #61) |
| **B — UI architecture** | 1st cut: dependency-free `AuraUI` primitives (store / panel toggler / kit list) behind a stable seam. 2nd cut **B2a done**: npm/Vite/TS/Preact toolchain, first typed panel (Part Inspector) behind the seam, committed bundle + boot/CI integration. B2b (legacy panel migration) continues. | **In progress** |
| **C — process depth** | **Slice 1 landed:** declarative LineFSM (per-step phases: passed/rejected/awaiting_garage/awaiting_evidence/ready/locked), 22-step torque/QC/tool spec sheets (`data/manufacturing/step_specs.json`) rendered by the typed StepSpec panel in the inspector, × markers on rejected steps. Slice 2: **rework loops** — a rejected gate on the current step records the
failed attempt, re-requests plant evidence after correction, and renders its
attempt history in the spec sheet; session gains recordAttempt/history/
reworks. Next: FSM consuming real gate evidence per joint. | **In progress** |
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

## 6. Phase B2 — the typed panel layer

**B2a (landed):** the toolchain is live and the first typed panel ships.

- `package.json` (preact, vite, typescript) + `package-lock.json` committed;
  `node_modules/` stays out of Git. `npm run build` → Vite lib build (IIFE)
  → `tools/ui/dist/ui-bundle.js`; `npm run typecheck` → `tsc --noEmit`
  (strict, preact JSX).
- The **built bundle is committed** (14.7 kB) so the C++ route
  `/ui-bundle.js` works without npm — snapshot-restored sandboxes and
  offline boots included. CI (`ci.yml`) runs `npm ci && npm run build &&
  npx tsc --noEmit && git diff --exit-code tools/ui/dist`, which keeps the
  committed bundle honest against its sources.
- `tools/run_preview.py` rebuilds the bundle when sources are newer than
  `dist` (running `npm ci` only if `node_modules/.bin/vite` is missing) and
  falls back to the committed bundle if the rebuild fails — the self-healing
  boot never breaks over the UI layer.
- First component: **`tools/ui/src/inspector.tsx`** — the Part Inspector
  panel (`window.AuraUIPreact.mountInspector/inspectPart`). Both workshop
  kit lists (showroom plinths + brand showcase) push part specs (id, label,
  caption, image URL, mesh count) into it; the yard plinth records now carry
  `meshCount`. Strictly additive — without the bundle every legacy panel
  works exactly as before.

**B2b (in progress):** legacy panels migrate onto typed components with the
strangler pattern — legacy state stays authoritative and pushes snapshots
into components, then state moves into the store seam. **First migration
landed:** the production order's 22-step rows render through
`AuraUIPreact.mountStepList` (`tools/ui/src/steps.tsx`) — `update()` pushes a
`StepView[]` snapshot (done/next/gated), picks flow back through `onPick`
into the unchanged legacy gate logic, and `scrollToStep` replaces the raw
`children[i].scrollIntoView`. Without the bundle the original inline loop
still renders (explicit fallback, covered by test). **Second + third migrations landed (B2b):** the drive HUD's telemetry pod
(speed/gear/rpm/fuel/balance, `hud.tsx`) and the top-left quick-action
strip (ignition/mode/camera/x-ray, `actions.tsx`) render through typed
components — `updateHud()` pushes immutable snapshots each frame with
change detection; clicks call the page's original handlers; panel-side
controls, `#paxBar`, `#hudFlags` and `#vehQuickBadge` stay legacy, and the
direct-write + listener paths remain as the explicit no-bundle fallbacks.
Third migration landed: the passenger strip (`pax.tsx`) renders its
count + state inside `#paxBar` — the container's legacy door-toggle click
works via bubbling, visibility/state logic stays in `updateHud()`.
Remaining legacy chrome: command-menu drawer + hudFlags. Phase C (FSM production
line, torque/QC data) consumes the inspector panel — its QC row is already
a placeholder for gate evidence.

## 6b. Styling layer (slice 13)

`tools/ui/ui.css` — served at `/ui.css`, linked by the workshop AFTER its
inline `<style>` so refinements win on equal specificity. Design tokens as
CSS custom properties (`--af-accent`, `--af-panel`, `--af-focus`, …),
frosted panel chrome (backdrop-filter over the 3D canvas), always-visible
`:focus-visible` outlines, `prefers-reduced-motion` respected. Offline
constraint enforced by test: **no external `url()` assets** — system-ui
stack only. The B2 Preact components style through the same tokens.

## 7. Conventions going forward

- No framework inside the 3D scene builders — imperative THREE only.
- All UI state flows through the store seam (no scattered module globals for
  new features).
- Every new UI module: dual export, node-testable logic, `node --check`,
  suite entry, route entry, and an entry in this document.
- Renderer changes land only behind the `graphics=low` guard and must keep
  the WebGL context-loss recovery path working.
