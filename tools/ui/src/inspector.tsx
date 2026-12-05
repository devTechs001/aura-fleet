import { h, render } from 'preact';
import { useState, useEffect } from 'preact/hooks';

// Part Inspector — the first typed Preact panel (phase B2a). Additive: the
// legacy workshop panels keep working; this component renders a part data
// sheet into #inspectorMount whenever a showroom/brand-showcase part is
// picked. Legacy state stays authoritative; the component only receives
// immutable part specs via inspectPart().
export interface PartSpec {
  id: string;
  label: string;
  caption?: string;
  imageUrl?: string;
  source?: string;
  meshCount?: number;
}

type Listener = (part: PartSpec | null) => void;
let current: PartSpec | null = null;
const listeners = new Set<Listener>();

export function inspectPart(part: PartSpec | null): void {
  current = part;
  listeners.forEach(fn => fn(current));
}

const dlStyle: h.JSX.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'auto 1fr',
  gap: '2px 10px',
  fontSize: '11.5px',
  margin: '10px 0'
};
const dtStyle: h.JSX.CSSProperties = { color: '#e8bd69', fontWeight: 600 };
const ddStyle: h.JSX.CSSProperties = { margin: 0, color: '#c4d6ce' };

function Inspector() {
  const [part, setPart] = useState<PartSpec | null>(current);
  useEffect(() => {
    const fn: Listener = p => setPart(p);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  if (!part) {
    return (
      <p class="hint">Pick a part from the showroom or brand lists — its data sheet appears here.</p>
    );
  }
  return (
    <div class="inspector">
      <b>{part.label}</b>
      <br />
      <small class="muted">{part.source || 'Showroom part'}</small>
      {part.caption ? <p style={{ fontSize: '12px', color: '#c8d8d3' }}>{part.caption}</p> : null}
      {part.imageUrl ? (
        <img
          src={part.imageUrl}
          alt="Part reference photo"
          style={{ width: '100%', borderRadius: 8, border: '1px solid #3c5c63', marginTop: 8 }}
        />
      ) : null}
      <dl style={dlStyle}>
        <dt style={dtStyle}>Part ID</dt>
        <dd style={ddStyle}><code>{part.id}</code></dd>
        <dt style={dtStyle}>Built meshes</dt>
        <dd style={ddStyle}>{part.meshCount != null ? String(part.meshCount) : '—'}</dd>
        <dt style={dtStyle}>Manufacture</dt>
        <dd style={ddStyle}>One piece at a time · QC gates per station</dd>
        <dt style={dtStyle}>QC evidence</dt>
        <dd style={ddStyle}>Gate data lands in Phase C</dd>
      </dl>
      <small class="muted">Procedural geometry from references — not OEM or licensed.</small>
    </div>
  );
}

export function mountInspector(container: Element): void {
  render(<Inspector />, container);
}
