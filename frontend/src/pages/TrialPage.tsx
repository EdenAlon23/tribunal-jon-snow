import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ArgumentPoints, ArgumentRest, RulingReasons } from '../components/Answers';
import { EventLog } from '../components/EventLog';
import { FactProvider } from '../components/Facts';
import { FloorPlan } from '../components/FloorPlan';
import { Ledger } from '../components/Ledger';
import { Loading, Problem, ScriptedNote } from '../components/Notices';
import { JudgeName, Verdicts } from '../components/Verdicts';
import type { CaseFile } from '../models/contract';
import { HttpError } from '../services/http';
import { followTrial } from '../services/liveServer';
import { recordedCase } from '../services/recordings';
import { loadTrial, trialFileUrl, type LoadedTrial } from '../services/trials';
import { formatDate, statusText } from '../utils/format';
import { agentStates, applyEvent, judgeIds, replaySpeed } from '../utils/trialState';
import { useLoaded } from './useLoaded';

export function TrialPage() {
  const id = useParams().id ?? '';
  const loaded = useLoaded(id, () => Promise.all([recordedCase(), loadTrial(id)]));
  if (loaded.state === 'loading') return <Loading>Opening the trial. If it is on the live server, waking it can take a minute.</Loading>;
  if (loaded.state === 'failed') {
    const missing = loaded.error instanceof HttpError && loaded.error.status === 404;
    return (
      <Problem title={missing ? 'There is no trial with this address' : 'The trial could not be opened'}>
        <p>{missing ? 'It may have been removed, or the address may be cut off.' : 'The live server is not answering. Recorded trials work without it.'}</p>
        <p><Link to="/trials">See all trials</Link></p>
      </Problem>
    );
  }
  const [caseFile, trial] = loaded.value;
  return <TrialView key={id} caseFile={caseFile} first={trial} />;
}

function useLive(first: LoadedTrial) {
  const [loaded, setLoaded] = useState(first);
  const [connection, setConnection] = useState<'open' | 'reconnecting' | 'lost'>('open');
  const { id, status } = first.trial;
  useEffect(() => {
    if (status !== 'running') return;
    return followTrial(id, {
      onConnection: setConnection,
      onEvent: (event) => {
        setLoaded((now) => ({ ...now, trial: applyEvent(now.trial, event) }));
        // The finished record holds the budget and the reason for a failure, which events do not carry.
        if (event.type === 'trial.finished') loadTrial(id).then(setLoaded, () => setConnection('lost'));
      },
    });
  }, [id, status]);
  return { loaded, connection };
}

function TrialView({ caseFile, first }: { caseFile: CaseFile; first: LoadedTrial }) {
  const { loaded, connection } = useLive(first);
  const { trial } = loaded;
  const { agents, chargeSheet } = caseFile;
  const { hash } = useLocation();
  const states = agentStates(trial.events);
  const running = trial.status === 'running';

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, [hash]);

  return (
    <FactProvider sheet={chargeSheet}>
      <title>{`${trial.panelName}, ${formatDate(trial.startedAt)}. Tribunal`}</title>
      <div className="page trial">
        <header className="trial-head">
          <h1>Three verdicts</h1>
          <p>Was Jon Snow justified in killing Daenerys Targaryen?</p>
        </header>
        <div className="room verdict-room">
          <Verdicts slots={trial.rulings} agents={agents} status={trial.status} working={judgeIds.filter((id) => states[id] === 'working')} />
        </div>
        {trial.scripted && <ScriptedNote />}
        {trial.failure && <p className="notice" role="alert"><strong>This trial stopped before the end.</strong> {trial.failure}</p>}
        {connection !== 'open' && (
          <p className="notice" role="status">
            {connection === 'reconnecting' ? 'The connection dropped. Trying again.' : 'The connection to the live server was lost. The trial goes on there. Open this page again to follow it.'}
          </p>
        )}
        <p className="trial-meta">{statusText[trial.status]}. Panel: {trial.panelName}. {formatDate(trial.startedAt)}. Each judge rules alone and sees no other ruling.</p>

        {trial.rulings.some((slot) => slot.ruling) && (
          <section aria-labelledby="reasons">
            <h2 id="reasons">The reasons</h2>
            <div className="reasons-row">
              {trial.rulings.map(({ agentId, ruling, reason }) => (
                <article key={agentId}>
                  <JudgeName agent={agents.find((a) => a.id === agentId)} />
                  {ruling ? <RulingReasons ruling={ruling} /> : <p>{reason ?? 'This judge has not ruled.'}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        <Course loaded={loaded} running={running} />

        <section aria-labelledby="arguments">
          <h2 id="arguments">The four arguments</h2>
          <p>In the order the judges read them.</p>
          {trial.arguments.length === 0 && <p className="notice">No argument has been accepted yet.</p>}
          {trial.arguments.map((argument) => {
            const agent = agents.find((a) => a.id === argument.agentId);
            return (
              <details key={argument.agentId} className="argument">
                <summary><strong>{agent?.name}</strong> {agent?.side === 'defense' ? 'for the defense' : 'for the prosecution'}</summary>
                <div><ArgumentPoints argument={argument} /><ArgumentRest argument={argument} /></div>
              </details>
            );
          })}
        </section>

        <section aria-labelledby="cost">
          <h2 id="cost">What it took</h2>
          <Ledger budget={trial.budget} agents={agents} scripted={trial.scripted} />
          {!running && (
            <p className="onward">
              <a href={trialFileUrl(loaded, 'protocol.md')} download={`${trial.id}-protocol.md`}>Download the protocol</a>
              <a href={trialFileUrl(loaded, 'budget.json')} download={`${trial.id}-budget.json`}>Download the budget</a>
            </p>
          )}
          <details>
            <summary>Open the exact version of every prompt that was used</summary>
            <p>Charge sheet version {trial.chargeSheetVersion}. The code after each prompt is the SHA-256 of its file.</p>
            <ul className="hashes">
              {trial.seats.map((seat) => (
                <li key={seat.agentId}>
                  <strong>{agents.find((a) => a.id === seat.agentId)?.name}</strong>, {seat.model}, prompt version {seat.promptVersion}
                  <code>{seat.promptSha256}</code>
                </li>
              ))}
            </ul>
          </details>
        </section>
      </div>
    </FactProvider>
  );
}

/** How the trial went: live while it runs, and afterwards as a replay of its recorded events. */
function Course({ loaded: { trial }, running }: { loaded: LoadedTrial; running: boolean }) {
  const [clock, setClock] = useState<number | null>(null); // null: show everything that happened
  const [playing, setPlaying] = useState(false);
  const last = useRef(0);
  const speed = replaySpeed(trial.events);
  const end = trial.events.at(-1)?.atMs ?? 0;
  const shown = clock === null ? trial.events : trial.events.filter((e) => e.atMs <= clock);

  useEffect(() => {
    if (!playing) return;
    last.current = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const passed = (now - last.current) * speed;
      last.current = now;
      setClock((at) => Math.min(end, (at ?? 0) + passed));
    }, 100);
    return () => clearInterval(timer);
  }, [playing, speed, end]);

  const done = clock !== null && clock >= end;
  if (done && playing) {
    setPlaying(false);
    setClock(null);
  }

  const press = () => {
    if (clock === null) setClock(0);
    setPlaying(!playing);
  };

  return (
    <section aria-labelledby="course" className="course">
      <div className="course-plan"><FloorPlan states={agentStates(shown)} /></div>
      <div className="course-words">
        <h2 id="course">How it went</h2>
        {running ? <p>This trial is running now. New lines appear as things happen.</p> : (
          <>
            <p>{speed > 1 ? `The replay runs ${speed} times faster than the trial did.` : 'The replay runs at the speed of the trial.'}</p>
            <button type="button" className="button" onClick={press}>
              {playing ? 'Pause the replay' : clock === null ? 'Replay the trial' : 'Go on with the replay'}
            </button>
          </>
        )}
        <EventLog events={shown} />
      </div>
    </section>
  );
}
