import { h, render } from 'preact';
import { useState, useEffect } from 'preact/hooks';

// StepList — the first B2b migration (strangler pattern): the production
// order's step rows move from an inline DOM loop to a typed component.
// Legacy state stays authoritative: the workshop pushes a StepView[] snapshot
// on every update() and receives onPick callbacks; nothing else changes.
export interface StepView {
  id: string;
  title: string;
  station: string;
  done: boolean;
  next: boolean;
  gated: boolean;
}

const rowStyle: h.JSX.CSSProperties = { cursor: 'pointer' };

function StepRow(props: { step: StepView; onPick: (s: StepView) => void; register: (id: string, el: HTMLButtonElement | null) => void }) {
  const { step, onPick, register } = props;
  const cls = 'step' + (step.done ? ' done' : step.next ? ' next' : step.gated ? ' gated' : '');
  return (
    <button
      class={cls}
      data-step-id={step.id}
      style={rowStyle}
      ref={(el: HTMLButtonElement | null) => register(step.id, el)}
      onClick={() => onPick(step)}
    >
      <span class="mk">{step.done ? '✓' : step.next ? '▶' : '·'}</span>
      <span>
        <b>{step.title}</b>
        <small>{step.station}</small>
      </span>
    </button>
  );
}

function StepList(props: { steps: StepView[]; onPick: (s: StepView) => void; register: (id: string, el: HTMLButtonElement | null) => void }) {
  return (
    <>{props.steps.map(s => <StepRow key={s.id} step={s} onPick={props.onPick} register={props.register} />)}</>
  );
}

export function mountStepList(
  container: Element,
  onPick: (s: StepView) => void
): { setSteps: (steps: StepView[]) => void; scrollToStep: (id: string) => void } {
  const rows = new Map<string, HTMLButtonElement>();
  const register = (id: string, el: HTMLButtonElement | null) => {
    if (el) rows.set(id, el); else rows.delete(id);
  };
  const Host = () => {
    const [steps, setSteps] = useState<StepView[]>([]);
    useEffect(() => {
      (container as any).__setSteps = (next: StepView[]) => setSteps(next.slice());
    }, []);
    return <StepList steps={steps} onPick={onPick} register={register} />;
  };
  render(<Host />, container);
  return {
    setSteps: (next: StepView[]) => {
      const fn = (container as any).__setSteps;
      if (fn) fn(next);
    },
    scrollToStep: (id: string) => {
      const row = rows.get(id);
      if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    }
  };
}
