import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { Panel } from '../models/contract';
import { formatUsd } from '../utils/format';

/** Why a trial could not be started, in a plain sentence, and the trial that is running instead if there is one. */
export interface Refusal { text: string; runningId: string | null }

interface State {
  /** This way of starting is waiting for its answer. */
  busy: boolean;
  /** A trial is being started, here or the other way. The buttons keep the focus, so whoever gets a press must ignore it. */
  locked: boolean;
  refusal: Refusal | null;
}

function Refused({ id, refusal }: { id?: string; refusal: Refusal }) {
  return (
    <div id={id} className="form-problem" role="alert">
      <p>{refusal.text}</p>
      {refusal.runningId && <p><Link to={`/trials/${refusal.runningId}`}>Watch the trial that is running</Link></p>}
    </div>
  );
}

/** One press, nothing to type and nothing to choose. */
export function OpenTrial({ busy, locked, refusal, onStart }: State & { onStart: () => void }) {
  return (
    <div className="open-trial">
      <p>Free models play all seven roles. A trial usually takes a few minutes, longer when they are busy, and you can watch it from start to end.</p>
      <button type="button" className="button" aria-disabled={locked} onClick={onStart}>{busy ? 'Starting the trial…' : 'Start a live trial (a few minutes)'}</button>
      {refusal && <Refused refusal={refusal} />}
    </div>
  );
}

interface FormProps extends State {
  /** Only panels that can run, the one to offer first at the front. */
  panels: Panel[];
  onStart: (panelId: string, accessCode: string) => void;
}

export function StartTrialForm({ panels, busy, locked, refusal, onStart }: FormProps) {
  const [panelId, setPanelId] = useState(panels[0]?.id ?? '');
  const panel = panels.find((p) => p.id === panelId);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get('access-code');
    onStart(panelId, typeof code === 'string' ? code : '');
  };

  return (
    <form className="start-form" onSubmit={submit}>
      <label htmlFor="panel">Panel</label>
      <select id="panel" value={panelId} onChange={(e) => setPanelId(e.target.value)}>
        {panels.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {panel && <p className="hint">{panel.description}{panel.maxCostUsd > 0 && ` It stops at ${formatUsd(panel.maxCostUsd)}.`}</p>}
      <label htmlFor="access-code">Access code</label>
      <input id="access-code" name="access-code" type="password" autoComplete="off" required aria-describedby={refusal ? 'start-problem' : undefined} />
      <button type="submit" className="button" aria-disabled={locked}>{busy ? 'Starting the trial…' : 'Start the trial'}</button>
      {refusal && <Refused id="start-problem" refusal={refusal} />}
    </form>
  );
}
