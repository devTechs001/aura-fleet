import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';

// TelemetryPod — B2b part 2: the drive HUD's telemetry pod (speed, gear,
// rpm, fuel, balance) migrates from direct DOM writes to a typed component.
// Strangler contract: the legacy updateHud() stays authoritative and pushes
// an immutable snapshot; the component re-renders only when a displayed
// value actually changes (60 Hz HUD, small tree). Without the bundle the
// pod's original static HTML is the fallback.
export interface HudSnapshot {
  speed: number;
  gear: string;
  gearColor: string;
  rpmPct: number;
  rpmText: string;
  fuelPct: string;
  money: string;
}

function same(a: HudSnapshot, b: HudSnapshot | null): boolean {
  if (!b) return false;
  return a.speed === b.speed && a.gear === b.gear && a.gearColor === b.gearColor &&
    Math.abs(a.rpmPct - b.rpmPct) < 0.5 && a.rpmText === b.rpmText &&
    a.fuelPct === b.fuelPct && a.money === b.money;
}

function Pod(props: { snap: HudSnapshot }) {
  const s = props.snap;
  return (
    <>
      <div class="topRow">
        <div><span class="kmh">{s.speed}</span> <span class="unit">KM/H</span></div>
        <div class="gearBox" style={{ color: s.gearColor }}>{s.gear}</div>
      </div>
      <div id="rpmbar">
        <div id="rpmfill" style={{ width: s.rpmPct + '%' }} />
      </div>
      <div id="hudMeta">
        <span><span>{s.rpmText}</span></span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <svg class="ico" style={{ width: '12px', height: '12px' }} viewBox="0 0 24 24"><path d="M3 22V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17M3 22h12M15 9h2a2 2 0 0 1 2 2v5a2 2 0 0 0 4 0V8l-3-3" /><rect x="6" y="6" width="6" height="4" /></svg>
          <span>{s.fuelPct}</span> · €<span>{s.money}</span>
        </span>
      </div>
    </>
  );
}

export function mountTelemetryPod(container: Element): { setHud: (s: HudSnapshot) => void } {
  let last: HudSnapshot | null = null;
  const Host = () => {
    const [snap, setSnap] = useState<HudSnapshot | null>(null);
    useEffect(() => {
      (container as any).__setHud = (next: HudSnapshot) => {
        if (!same(next, last)) { last = next; setSnap(Object.assign({}, next)); }
      };
    }, []);
    return snap ? <Pod snap={snap} /> : null;
  };
  render(<Host />, container);
  return {
    setHud: (next: HudSnapshot) => {
      const fn = (container as any).__setHud;
      if (fn) fn(next);
    }
  };
}
