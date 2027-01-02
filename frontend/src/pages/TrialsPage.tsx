import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Loading, ScriptedTag } from '../components/Notices';
import { OpenTrial, StartTrialForm, type Refusal } from '../components/StartTrialForm';
import type { TrialSummary } from '../models/contract';
import { hasLiveServer, liveHealth, livePanels, liveTrials, startTrial } from '../services/liveServer';
import { HttpError } from '../services/http';
import { recordedTrials } from '../services/recordings';
import { formatDate, formatUsd, statusText } from '../utils/format';
import { openPanel, panelsWithCode } from '../utils/panels';
import { isSendableCode, mayBeRunning, openStartProblem, startProblem, unsendableCode } from '../utils/startProblem';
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
  /** The list as it is now. Empty when the server does not say. */
  const askAgain = async () => {
    try {
      const now = await liveTrials();
      setNewer(now);
      return now;
    } catch {
      return [];
    }
  };

  return (
    <div className="page reading">
      <title>Trials. Tribunal</title>
      <h1>Trials</h1>
      <p className="lead opening">Every run of the case, with the models that took part. Open one to see its three verdicts.</p>
      <section className="start" aria-labelledby="start-name">
        <h2 id="start-name">A live trial</h2>
        <LiveState live={live} askAgain={askAgain} />
      </section>
      {recorded.state === 'loading' && <Loading>Fetching the recorded trials…</Loading>}
      {recorded.state === 'failed' && <p className="notice" role="alert">The recorded trials did not load. Check your connection and open the page again.</p>}
      {recorded.state === 'ready' && trials.length === 0 && <p className="notice">No trial has been recorded yet.</p>}
      {trials.length > 0 && <TrialList trials={trials} />}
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

/** The two ways to start a trial. Each shows its own answer, and only one can be on its way. */
type Way = 'open' | 'code';

function LiveState({ live, askAgain }: { live: Loaded<Live | null>; askAgain: () => Promise<TrialSummary[]> }) {
  const navigate = useNavigate();
  const [starting, setStarting] = useState<Way | null>(null);
  const [refused, setRefused] = useState<(Refusal & { way: Way }) | null>(null);
  const pressed = useRef(false); // presses can come faster than the page is drawn
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const start = async (way: Way, panelId: string, accessCode: string | null) => {
    if (pressed.current) return;
    if (accessCode !== null && !isSendableCode(accessCode)) return setRefused({ way, text: unsendableCode, runningId: null });
    pressed.current = true;
    setStarting(way);
    setRefused(null);
    try {
      const { id } = await startTrial(panelId, accessCode);
      // The buttons stay locked until the trial is on the screen. Whoever has left the page is not pulled back.
      if (here.current) void navigate(`/trials/${id}`);
    } catch (error) {
      const { status, message, retryAfterSeconds } = error instanceof HttpError ? error : { status: null, message: '', retryAfterSeconds: null };
      const refusal = { way, text: (way === 'open' ? openStartProblem : startProblem)(status, message, retryAfterSeconds), runningId: null };
      pressed.current = false;
      setStarting(null);
      setRefused(refusal);
      if (!mayBeRunning(status)) return;
      const running = (await askAgain()).find((t) => t.status === 'running');
      if (running) setRefused((now) => (now === refusal ? { ...refusal, runningId: running.id } : now));
    }
  };

  if (live.state === 'loading') return <Waking />;
  if (live.state === 'failed') {
    return <p role="status">The live server is not answering, so no trial can be started now. The recorded trials below work without it.</p>;
  }
  if (!live.value) return <p>This copy of the site has no live server. It plays recorded trials only.</p>;
  if (!live.value.liveTrials) return <p>The live server is running, but it is not set up to start trials.</p>;

  const open = openPanel(live.value.panels);
  const others = panelsWithCode(live.value.panels);
  const state = (way: Way) => ({ busy: starting === way, locked: starting !== null, refusal: refused?.way === way ? refused : null });
  const form = others.length > 0 && <StartTrialForm panels={others} {...state('code')} onStart={(panelId, code) => void start('code', panelId, code)} />;
  if (!open) return form || <p>No panel can run on this server, because it has no access to their models.</p>;
  return (
    <>
      <OpenTrial {...state('open')} onStart={() => void start('open', open.id, null)} />
      {form && <details><summary>Other panels, with an access code</summary>{form}</details>}
    </>
  );
}

function Waking() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p className="waking" role="status">
      {slow ? 'The live server was asleep and is waking up. This can take a minute. The recorded trials work meanwhile.' : 'Asking the live server…'}
    </p>
  );
}
