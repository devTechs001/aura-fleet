// AuraFleet production-line FSM (phase C, slice 1) — a declarative view of
// the 22-step manufacturing line: WHY each step is gated, not just that it
// is. The authoritative run logic stays in AuraEngineerYard's production
// session (run/isDone/evidence + the C++ plant data); this module derives
// the per-step PHASE for the UI from that state, so the two can never
// disagree about the sequence. House pattern: IIFE attach + CommonJS.
(function (root, factory) {
  const api = factory(root);
  root.AuraLineFSM = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Per-step phase, derived (never mutated here):
  //  passed            — the step completed with passing evidence
  //  rejected          — the plant rejected / did not evaluate this step
  //  awaiting_garage   — next step, but garage commissioning is incomplete
  //  awaiting_evidence — next step, plant evidence not loaded yet
  //  ready             — next step, gate open (buildable now)
  //  locked            — a later step behind the sequence
  const PHASES = ['passed', 'rejected', 'awaiting_garage', 'awaiting_evidence', 'ready', 'locked'];
  const PHASE_LABEL = {
    passed: 'Passed — QC evidence held',
    rejected: 'Rejected — gate did not pass; re-run with evidence',
    awaiting_garage: 'Locked — commission the garage first',
    awaiting_evidence: 'Awaiting plant evidence…',
    ready: 'Ready to build — gate open',
    locked: 'Locked — earlier steps must pass first'
  };

  // ctx: { count, garageReady: boolean, evidenceOk: boolean|null (null =
  // loading), nextIndex: number, isDone(i), rejectedIndex: number|-1 }
  function derivePhases(ctx) {
    const out = [];
    const nextIndex = ctx.nextIndex == null ? -1 : ctx.nextIndex;
    for (let i = 0; i < (ctx.count || 0); i++) {
      let phase;
      if (ctx.isDone(i)) phase = 'passed';
      else if (i === nextIndex && ctx.rejectedIndex === i) phase = 'rejected';
      else if (i === nextIndex && !ctx.garageReady) phase = 'awaiting_garage';
      else if (i === nextIndex && ctx.evidenceOk === null) phase = 'awaiting_evidence';
      else if (i === nextIndex && ctx.evidenceOk === false) phase = 'rejected';
      else if (i === nextIndex) phase = 'ready';
      else phase = 'locked';
      out.push(phase);
    }
    return out;
  }

  // StepView marker/class mapping shared by the typed StepList and tests.
  function marker(phase) {
    return phase === 'passed' ? '✓' : phase === 'rejected' ? '×' : phase === 'ready' ? '▶' : '·';
  }
  function rowClass(phase, base) {
    return (base || 'step') + (phase === 'passed' ? ' done' : phase === 'rejected' ? ' rejected' : phase === 'ready' ? ' next' : ' gated');
  }

  return Object.freeze({
    PHASES: Object.freeze(PHASES),
    PHASE_LABEL: Object.freeze(PHASE_LABEL),
    derivePhases: derivePhases,
    marker: marker,
    rowClass: rowClass
  });
});
