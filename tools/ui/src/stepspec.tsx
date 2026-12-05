import { h, render } from 'preact';
import { useState } from 'preact/hooks';

// StepSpec — phase C slice 1: the per-step manufacturing data sheet
// (torque table, QC gates, tools) shown when a production step is picked.
// Specs come from /step-specs.json (illustrative training values, not OEM
// data); the disclaimer renders with every sheet.
export interface StepSpec {
  torques: [string, string][];
  qc: string[];
  tools: string[];
}

const dtStyle: h.JSX.CSSProperties = { color: 'var(--af-accent, #e8bd69)', fontWeight: 600, whiteSpace: 'nowrap' };
const ddStyle: h.JSX.CSSProperties = { margin: 0, color: '#c4d6ce' };

function SpecSheet(props: { spec: StepSpec }) {
  const { spec } = props;
  return (
    <div class="stepspec">
      <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 10px', fontSize: '11.5px', margin: '10px 0' }}>
        <dt style={dtStyle}>Torque</dt>
        <dd style={ddStyle}>{spec.torques.length
          ? spec.torques.map(([k, v]) => <div key={k}>{k} — <b>{v}</b></div>)
          : <i>no torque items on this step</i>}</dd>
        <dt style={dtStyle}>QC gates</dt>
        <dd style={ddStyle}>{spec.qc.map(q => <div key={q}>• {q}</div>)}</dd>
        <dt style={dtStyle}>Tools</dt>
        <dd style={ddStyle}>{spec.tools.join(', ')}</dd>
      </dl>
      <small class="muted">Illustrative training values — not OEM service data.</small>
    </div>
  );
}

export interface AttemptRecord {
  n: number;
  ok: boolean;
  log: string;
}

export function mountStepSpec(container: Element, specs: Record<string, StepSpec>) {
  const Host = () => {
    const [cur, setCur] = useState<{ id: string; spec: StepSpec; attempts: AttemptRecord[] } | null>(null);
    (container as any).__showStepSpec = (id: string, meta?: { attempts?: AttemptRecord[] }) => {
      const spec = specs[id];
      if (spec) setCur({ id, spec, attempts: (meta && meta.attempts) || [] });
    };
    if (!cur) {
      return <p class="hint">Pick a production step — its torque, QC gate and tool sheet appears here.</p>;
    }
    const fails = cur.attempts.filter(a => !a.ok).length;
    return (
      <>
        <small class="muted">step {cur.id}</small>
        <SpecSheet spec={cur.spec} />
        {cur.attempts.length ? (
          <div class="reworkHist">
            <small class="muted">
              Rework history — {cur.attempts.length} attempt{cur.attempts.length > 1 ? 's' : ''}
              {fails ? `, ${fails} rejected` : ''}:
            </small>
            {cur.attempts.map(a => (
              <div key={a.n} class={'attempt' + (a.ok ? ' ok' : ' fail')}>
                #{a.n} — {a.ok ? 'passed' : 'rejected'}{a.log ? ` · ${a.log}` : ''}
              </div>
            ))}
          </div>
        ) : null}
      </>
    );
  };
  render(<Host />, container);
  return {
    show: (id: string, meta?: { attempts?: AttemptRecord[] }) => {
      const fn = (container as any).__showStepSpec;
      if (fn) fn(id, meta);
    }
  };
}
