# Saved bulk manufacturing lots — simulation batch 02

Implemented and verified: **2026-12-06**.

## Open and use

Open `/workshop?panel=bulk`, then **Saved lot workflow ↓**. The live preview
continues to use the fictional manufacturing yard and the explicitly selected
legacy test world; this change does not restore Nairobi map inputs.

1. Choose vehicle, seating configuration and coach count in the existing
   planner. All of its [source and capacity limitations](research/bulk_vehicle_parts_and_seating.md)
   remain in force.
2. **Create saved lot from plan** freezes that plan, its source, assumptions
   and per-line demand into a new local lot with an `AFL-…` ID.
3. **Release draft to simulated production** unlocks recording. This is a
   user action, not a dispatch to a factory.
4. Select an assembly line, enter a whole-number unit count and a simulated
   supplier batch label. **Stage receipt** adds that many units to the
   line's staged balance, never beyond outstanding demand.
5. **Record fabrication → QC** moves staged units into the inspection queue.
6. **Record QC acceptance** moves queued units to accepted. **Reject → hold**
   moves them to held stock instead. **Record rework → QC** moves held units
   back into the queue; they must still be accepted separately.
7. **Close lot** unlocks only after every required unit on every line has been
   marked accepted. A closed lot is read-only. Export JSON before deleting
   the local lot to begin another one.

These actions are **user-recorded simulation declarations**, not measured
physical inspection results, fabrication animations or evidence of real
component manufacture. Closing the lot does **not** assemble a vehicle,
install parts, award ownership, issue a certificate or change the separate
22-step C++ manufacturing checklist.

## State and quantity rules

```text
draft ── release ──> working ── all lines accepted + close ──> complete

missing demand ── stage receipt ──> staged
staged ── record fabrication ──> QC queue
QC queue ── accept ──> accepted
QC queue ── reject ──> held
held ── record rework ──> QC queue
```

For every BOM line:

`staged + queued + accepted + held <= frozen required quantity`

`sum(supplier receipt quantities) = staged + queued + accepted + held`

- Receipt, fabrication and QC actions cannot exceed their available balance.
- Rejected units still count against demand. They cannot be replaced by
  over-receiving, accepted directly, or discarded silently. This prototype
  supports rework, **not scrap / replacement / consumable replenishment**.
- A simulated supplier label is required for receiving (1–64 characters);
  up to 20 distinct labels per line are retained. Reusing a label adds to its
  receipt total. These are manual labels, not verified supplier identities.
- Each accepted line must reach exactly its required quantity before closure.
- Planner edits never rewrite an existing lot, even if the vehicle, quantity
  or seating option is changed. The lot shows its own model and frozen count.
- Kits and individual components are not summed into a misleading total
  “parts manufactured” number. Progress is **accepted BOM lines / total lines**.

Example: a one-coach M/3 lot needs six wheel-end brake assemblies. Receive six,
record fabrication for six, accept four and reject two. The line remains
unfinished with two held. Record rework for those two and then accept them;
that line is now ready, but the other BOM lines still gate lot closure.

## Saving, export and recovery

- One lot is stored in **browser localStorage** under
  `aurafleet.bulk_lot.v1`; schema `aurafleet.bulk_lot/1`.
- This is **not server-side or account-based storage**. Reloading the same
  preview origin in the same browser restores the lot. A different preview
  host, browser profile, private session or cleared site data may not.
- A mutation is computed and validated before writing. The UI adopts the
  new state only after `setItem` succeeds. A quota/access failure displays an
  error rather than claiming unsaved progress. The prior record is not
  intentionally cleared or replaced on failed writes.
- On load, schema, frozen profile, exact line IDs/demand, integer balances,
  receipt totals, dates, history size and event sequence are checked.
  Incompatible or malformed records block creation and editing; they are
  **not silently reset**. Export the unreadable record as text for recovery,
  or explicitly delete it with confirmation.
- Exact raw-value comparison detects a stale writer before save/delete, and
  storage events block mutation when another tab changes the record. Use
  **Reload saved lot** to continue. This is **not an atomic database lock**;
  only one active writer tab is supported.
- **Export saved lot · JSON** includes frozen plan/source/assumptions,
  balances, supplier receipt labels and quantities, state, revision, dates,
  and up to **100 recent actions**. The UI shows the most recent 12. A counter
  records older omitted actions; per-line receipt totals are retained.
- **Delete local lot…** requires confirmation and has no undo. There is no
  archive browser or JSON import feature yet. An export is an external backup,
  not a promise of built-in restoration.
- The snapshot must still match the current authored research profile when
  loading. If a future profile changes, the old lot is treated as incompatible
  rather than silently migrated to different requirements. Export before
  updating the app where practical.

This ledger is editable browser data, not tamper-proof evidence or serialized
part traceability. Units from multiple receipts are pooled per assembly line;
they are not individually linked to QC outcomes. No unit serial numbers,
supplier certificates, material traceability, prices, procurement, shipping,
physical test data or engineering approvals are claimed.

## Implementation

| File | Responsibility |
|---|---|
| `tools/bulk_lots.js` | Pure lifecycle reducer, frozen-plan validation, quantity invariants, bounded history, local-storage repository |
| `tools/bulk_lots_ui.js` | Browser controls, status/error handling, save/reload, exports, confirmation and stale-tab handling |
| `tools/engineer_yard.html` | Saved-lot section within the existing bulk panel; labelled controls and scroll-contained balance table |
| `tools/web_preview.cpp` | Explicit `/bulk-lots.js` and `/bulk-lots-ui.js` script routes |
| `tests/bulk_lots_tests.js` | Lifecycle, corruption, overdraw, rework, closure, history limits, receipts, stale tabs and storage errors |
| `tests/bulk_lots_browser_smoke.cjs` | Live controls, frozen plan, reload persistence, complete workflow, downloads, quota errors, conflicts and corruption |

No new runtime dependency is required. The existing part studies remain a
fixed-size scene; lot quantities do not spawn thousands of extra meshes.

### Verified checks

```sh
node tests/bulk_lots_tests.js
node tests/bulk_parts_tests.js
node tests/vehicle_parts_tests.js
node tests/engineer_yard_tests.js
node tests/ui_tests.js
node tests/ui_bundle_tests.js
npm run typecheck
# Preview running, with Playwright and Chromium available:
node tests/bulk_lots_browser_smoke.cjs
node tests/bulk_parts_browser_smoke.cjs
```

All listed checks passed. The C++ web preview rebuilt successfully with both
new script routes. Browser checks ran with software-rendered Chromium and
verified unchanged garage commissioning / C++ checklist progress, narrow-screen
horizontal containment, persisted reject/rework state after reload, guarded
closure, JSON export, unreadable-record text backup, explicit deletion,
quota failure and stale-tab blocking. Browser tools remain in ignored `.cache/`.

## Remaining work

This is the first **saved local workflow**, not a full factory simulation.
Next steps include model-year/market ID reconciliation (especially MAN C vs L),
verified layouts and actual component compatibility, server-backed multi-user
inventory, archived lots and safe import/migrations, scrap/replacement and
materials, serial-level provenance, measured QC gates, progressive physical
assembly, persistent fleet ownership and vehicle-specific validation. The
published maximum seating figures still do not establish Kenyan road legality.
