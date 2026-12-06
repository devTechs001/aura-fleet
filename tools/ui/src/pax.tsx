import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';

// PaxStrip — B2b remainder: the drive HUD's passenger-state strip (count +
// boarding/alighting/doors state) migrates from direct DOM writes to a
// typed component mounted INSIDE #paxBar. The container stays legacy — its
// click listener (door toggle) keeps working via bubbling — and only the
// content becomes typed. Visibility (display flex/none) and the state
// logic remain in updateHud(); without the bundle the static HTML is the
// fallback.
export interface PaxSnapshot {
  countText: string;
  stateText: string;
}

function same(a: PaxSnapshot, b: PaxSnapshot | null): boolean {
  if (!b) return false;
  return a.countText === b.countText && a.stateText === b.stateText;
}

function Pax(props: { s: PaxSnapshot }) {
  return (
    <>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
        <svg class="ico" style={{ width: '13px', height: '13px' }} viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
        <span id="paxCountTxt">{props.s.countText}</span>
      </span>
      <span id="paxStateTxt" style={{ color: '#86efac' }}>{props.s.stateText}</span>
    </>
  );
}

export function mountHudPassenger(container: Element): { setPax: (s: PaxSnapshot) => void } {
  let last: PaxSnapshot | null = null;
  const Host = () => {
    const [snap, setSnap] = useState<PaxSnapshot | null>(null);
    useEffect(() => {
      (container as any).__setPax = (next: PaxSnapshot) => {
        if (!same(next, last)) { last = next; setSnap(Object.assign({}, next)); }
      };
    }, []);
    return snap ? <Pax s={snap} /> : null;
  };
  render(<Host />, container);
  return {
    setPax: (next: PaxSnapshot) => {
      const fn = (container as any).__setPax;
      if (fn) fn(next);
    }
  };
}
