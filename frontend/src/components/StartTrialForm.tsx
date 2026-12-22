import { useState, type FormEvent } from 'react';
import type { Panel } from '../models/contract';
import { formatUsd } from '../utils/format';

interface Props {
  panels: Panel[];
  /** Resolves to a plain sentence when the trial could not be started. */
  onStart: (panelId: string, accessCode: string) => Promise<string | null>;
}

export function StartTrialForm({ panels, onStart }: Props) {
  const usable = panels.filter((p) => p.usable);
  const [panelId, setPanelId] = useState(usable[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const panel = usable.find((p) => p.id === panelId);
  if (usable.length === 0) return <p>No panel can run on this server, because it has no access to their models.</p>;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get('access-code');
    setBusy(true);
    setProblem(null);
    setProblem(await onStart(panelId, typeof code === 'string' ? code : ''));
    setBusy(false);
  };

  return (
    <form className="start-form" onSubmit={submit}>
      <label htmlFor="panel">Panel</label>
      <select id="panel" value={panelId} onChange={(e) => setPanelId(e.target.value)}>
        {usable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {panel && <p className="hint">{panel.description}{panel.maxCostUsd > 0 && ` It stops at ${formatUsd(panel.maxCostUsd)}.`}</p>}
      <label htmlFor="access-code">Access code</label>
      <input id="access-code" name="access-code" type="password" autoComplete="off" required aria-describedby={problem ? 'start-problem' : undefined} />
      <button type="submit" className="button" disabled={busy}>{busy ? 'Starting the trial…' : 'Start the trial'}</button>
      {problem && <p id="start-problem" className="form-problem" role="alert">{problem}</p>}
    </form>
  );
}
