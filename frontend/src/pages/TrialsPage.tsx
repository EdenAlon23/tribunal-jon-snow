import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Loading, ScriptedTag } from '../components/Notices';
import { StartTrialForm } from '../components/StartTrialForm';
import type { TrialSummary } from '../models/contract';
import { hasLiveServer, liveHealth, livePanels, liveTrials, startTrial } from '../services/liveServer';
import { HttpError } from '../services/http';
import { recordedTrials } from '../services/recordings';
import { formatDate, formatUsd, statusText } from '../utils/format';
import { isSendableCode, startIsUncertain, startProblem, unsendableCode } from '../utils/startProblem';
import { useLoaded, type Loaded } from './useLoaded';

interface Live { liveTrials: boolean; panels: Awaited<ReturnType<typeof livePanels>>; trials: TrialSummary[] }

async function askServer(): Promise<Live | null> {
  if (!hasLiveServer) return null;
  const health = await liveHealth();
  const [panels, trials] = await Promise.all([livePanels(), liveTrials()]);
  return { liveTrials: health.liveTrials, panels, trials };
}

export function TrialsPage() {
  const recorded = useLoaded('recorded', recordedTrials);
  const live = useLoaded('live', askServer);

  const [newer, setNewer] = useState<TrialSummary[] | null>(null);

  const fromServer = newer ?? (live.state === 'ready' && live.value ? live.value.trials : []);
  const fromFiles = recorded.state === 'ready' ? recorded.value : [];
  const trials = [...fromServer, ...fromFiles.filter((t) => !fromServer.some((s) => s.id === t.id))]
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  return (
    <div className="page reading">
      <title>Trials. Tribunal</title>
      <h1>Trials</h1>
      <p className="lead opening">Every run of the case, with the models that took part. Open one to see its three verdicts.</p>
      {recorded.state === 'loading' && <Loading>Fetching the recorded trials…</Loading>}
      {recorded.state === 'failed' && <p className="notice" role="alert">The recorded trials did not load. Check your connection and open the page again.</p>}
      {recorded.state === 'ready' && trials.length === 0 && <p className="notice">No trial has been recorded yet.</p>}
      {trials.length > 0 && <TrialList trials={trials} />}
      <section className="start" aria-labelledby="start-name">
        <h2 id="start-name">Start a live trial</h2>
        <LiveState live={live} onUncertain={() => void liveTrials().then(setNewer, () => undefined)} />
      </section>
    </div>
  );
}

function TrialList({ trials }: { trials: TrialSummary[] }) {
  return (
    <ul className="trial-list">
      {trials.map((t) => (
        <li key={t.id}>
          <h2><Link to={`/trials/${t.id}`}>{t.panelName}, {formatDate(t.startedAt)}</Link></h2>
          {t.scripted && <ScriptedTag />}
          <p>{statusText[t.status]}. {t.scripted ? 'No model was called.' : `${t.models.join(', ')}. Recorded cost ${formatUsd(t.totalCostUsd)}.`}</p>
        </li>
      ))}
    </ul>
  );
}

function LiveState({ live, onUncertain }: { live: Loaded<Live | null>; onUncertain: () => void }) {
  const navigate = useNavigate();
  const start = async (panelId: string, accessCode: string) => {
    if (!isSendableCode(accessCode)) return unsendableCode;
    try {
      const { id } = await startTrial(panelId, accessCode);
      void navigate(`/trials/${id}`);
      return null;
    } catch (error) {
      const status = error instanceof HttpError ? error.status : null;
      if (startIsUncertain(status)) onUncertain();
      return startProblem(status);
    }
  };
  if (live.state === 'loading') return <Waking />;
  if (live.state === 'failed') {
    return <p role="status">The live server is not answering, so no trial can be started now. The recorded trials above work without it.</p>;
  }
  if (!live.value) return <p>This copy of the site has no live server. It plays recorded trials only.</p>;
  if (!live.value.liveTrials) return <p>The live server is running, but it is not set up to start trials.</p>;
  return <StartTrialForm panels={live.value.panels} onStart={start} />;
}

function Waking() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p role="status">
      {slow ? 'The live server was asleep and is waking up. This can take a minute. The recorded trials work meanwhile.' : 'Asking the live server…'}
    </p>
  );
}
