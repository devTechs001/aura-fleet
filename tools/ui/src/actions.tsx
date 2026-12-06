import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';

// HudActions — B2b remainder: the top-left launcher bar's four quick
// actions (ignition, mode, camera, x-ray) migrate from direct DOM writes +
// addEventListener to a typed component. Strangler contract: the legacy
// updateHud() pushes an immutable snapshot; clicks call back into the
// page's original handlers (act/setView/xray logic unchanged). Without the
// bundle the static HTML + legacy listeners are the fallback.
export interface ActionsSnapshot {
  ignLabel: string;
  ignGood: boolean;
  ignWarn: boolean;
  modeLabel: string;
  modeOn: boolean;
  camLabel: string;
  xrayOn: boolean;
}

function same(a: ActionsSnapshot, b: ActionsSnapshot | null): boolean {
  if (!b) return false;
  return a.ignLabel === b.ignLabel && a.ignGood === b.ignGood && a.ignWarn === b.ignWarn &&
    a.modeLabel === b.modeLabel && a.modeOn === b.modeOn &&
    a.camLabel === b.camLabel && a.xrayOn === b.xrayOn;
}

export interface ActionsCallbacks {
  onIgnition: () => void;
  onMode: () => void;
  onCamera: () => void;
  onXray: () => void;
}

function Actions(props: { s: ActionsSnapshot; cb: ActionsCallbacks }) {
  const { s, cb } = props;
  return (
    <>
      <button
        id="ignQuickBtn"
        class={'pillBtn active' + (s.ignGood ? ' good' : '') + (s.ignWarn ? ' warn' : '')}
        title="Start / Stop Engine Ignition [Enter]"
        onClick={cb.onIgnition}
      >
        <svg class="ico" viewBox="0 0 24 24"><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.8 0" /></svg> <span id="ignBtnTxt">{s.ignLabel}</span>
      </button>
      <button
        id="modeQuickBtn"
        class={'pillBtn' + (s.modeOn ? ' on' : '')}
        title="Toggle Manual vs Autopilot [G]"
        onClick={cb.onMode}
      >
        <svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /><path d="M12 3v6.5M4.5 16.5l5.5-3.2M19.5 16.5l-5.5-3.2" /></svg> <span id="modeQuickTxt">{s.modeLabel}</span>
      </button>
      <button
        id="camQuickBtn"
        class="pillBtn"
        title="Cycle Cockpit / Chase / 360° View [C]"
        onClick={cb.onCamera}
      >
        <svg class="ico" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg> <span id="camQuickTxt">{s.camLabel}</span>
      </button>
      <button
        id="xrayQuickBtn"
        class={'pillBtn' + (s.xrayOn ? ' on' : '')}
        title="Toggle X-Ray Mechanical Cutaway [X]"
        onClick={cb.onXray}
      >
        <svg class="ico" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg> X-RAY
      </button>
    </>
  );
}

export function mountHudActions(container: Element, cb: ActionsCallbacks): { setActions: (s: ActionsSnapshot) => void } {
  let last: ActionsSnapshot | null = null;
  const Host = () => {
    const [snap, setSnap] = useState<ActionsSnapshot | null>(null);
    useEffect(() => {
      (container as any).__setActions = (next: ActionsSnapshot) => {
        if (!same(next, last)) { last = next; setSnap(Object.assign({}, next)); }
      };
    }, []);
    return snap ? <Actions s={snap} cb={cb} /> : null;
  };
  render(<Host />, container);
  return {
    setActions: (next: ActionsSnapshot) => {
      const fn = (container as any).__setActions;
      if (fn) fn(next);
    }
  };
}
