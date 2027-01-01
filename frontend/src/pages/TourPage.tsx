import { useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ArgumentPoints, ArgumentRest } from '../components/Answers';
import { FactProvider } from '../components/Facts';
import { GuideBar } from '../components/GuideBar';
import { GateStone } from '../components/GateStone';
import { Ledger } from '../components/Ledger';
import { InlineText, Markdown } from '../components/Markdown';
import { Loading, Problem, ScriptedNote } from '../components/Notices';
import { Aisle, Door } from '../components/Room';
import { TourRoad } from '../components/TourRoad';
import { Closing, JudgeName, splitName, Verdicts } from '../components/Verdicts';
import type { AdvocateId, AgentProfile, CaseFile, Trial } from '../models/contract';
import { recordedCase } from '../services/recordings';
import { loadTourTrial } from '../services/trials';
import { countWords, formatCount, formatDate } from '../utils/format';
import { findHalt, tourPath, type Halt, type HaltSlug } from '../utils/halts';
import { parseMarkdown, sectionOf } from '../utils/markdown';
import { advocateIds, judgeIds } from '../utils/trialState';
import { useLoaded } from './useLoaded';
import { useStrikes } from './useStrikes';
import { useTravel } from './useTravel';

export function TourPage() {
  const halt = findHalt(useParams().stop);
  const loaded = useLoaded('tour', () => Promise.all([recordedCase(), loadTourTrial()]));
  if (!halt) return <Navigate to={tourPath('the-gate')} replace />;
  if (loaded.state === 'loading') return <Loading>Opening the gate…</Loading>;
  if (loaded.state === 'failed') {
    return (
      <Problem title="The tour could not be opened">
        <p>The recorded trial did not load. Check your connection and open the page again.</p>
      </Problem>
    );
  }
  const [caseFile, trial] = loaded.value;
  return <Tour caseFile={caseFile} trial={trial} halt={halt} />;
}

function Tour({ caseFile, trial, halt }: { caseFile: CaseFile; trial: Trial; halt: Halt }) {
  const plan = useRef<HTMLDivElement>(null);
  const { goTo, travelling } = useTravel(halt.slug);
  const { chargeSheet: sheet, agents } = caseFile;
  const agent = (id: string) => agents.find((a) => a.id === id);
  return (
    <FactProvider sheet={sheet}>
      <title>{`${halt.name}. Tribunal tour`}</title>
      <div className="tour" ref={plan}>
        <Gate caseFile={caseFile} trial={trial} />
        <Record caseFile={caseFile} />
        {advocateIds.map((id, i) => <AdvocateRoom key={id} id={id} agent={agent(id)} trial={trial} intro={i === 0} />)}
        <Passage trial={trial} agents={agents} />
        <Chambers agents={agents} />
        <Hall trial={trial} agents={agents} travelling={travelling} />
        <section id="the-ledger" className="block ledger-block" aria-labelledby="ledger-name">
          <Aisle name="the-ledger" />
          <div>
            <h2 id="ledger-name" tabIndex={-1} data-arrive>The ledger</h2>
            <p className="lead">Seven agents spoke. This is every call it took, which model answered, and what it cost.</p>
            <Ledger budget={trial.budget} agents={agents} scripted={trial.scripted} />
            <p className="onward">
              <Link className="button" to={`/trials/${trial.id}`}>Read the whole trial</Link>
              <Link to="/agents">Read what each agent was told</Link>
            </p>
          </div>
        </section>
        <TourRoad plan={plan} />
      </div>
      <GuideBar at={halt} scripted={trial.scripted} onTravel={goTo} />
    </FactProvider>
  );
}

function Gate({ caseFile: { chargeSheet: sheet }, trial }: { caseFile: CaseFile; trial: Trial }) {
  const cut = sheet.question.indexOf('?') + 1;
  return (
    <section id="the-gate" className="gate" aria-labelledby="gate-name">
      <div className="gate-front">
        <h1 tabIndex={-1} data-arrive>{sheet.question.slice(0, cut)}</h1>
        <p className="gate-measure">{sheet.question.slice(cut).trim()}</p>
        <div className="charge">
          <h3>The charge</h3>
          <p>{sheet.act}</p>
        </div>
        {trial.scripted
          ? <ScriptedNote>A trial by real models will take its place in this tour.</ScriptedNote>
          : <p className="tour-source">You are walking through a trial recorded on {formatDate(trial.startedAt)}.</p>}
      </div>
      <div className="gate-wall">
        <GateStone />
        <h2 id="gate-name">The gate</h2>
        <i data-rail="the-gate" aria-hidden="true" />
      </div>
    </section>
  );
}

function Record({ caseFile: { chargeSheet: sheet } }: { caseFile: CaseFile }) {
  return (
    <section id="the-record" className="block room record" aria-labelledby="record-name">
      <Door wall="top" /><Door wall="bottom" />
      <Aisle name="the-record" />
      <div>
        <h2 id="record-name" tabIndex={-1} data-arrive>The record</h2>
        <p className="lead">All seven agents get this same sheet. It says what is settled, what they must argue about, and what they may not use.</p>
        <h3>What is agreed</h3>
        <dl className="facts">
          {sheet.facts.map((fact) => <div key={fact.id}><dt>{fact.id}</dt><dd>{fact.text}</dd></div>)}
        </dl>
        <div className="record-halves">
          <div>
            <h3>What is open</h3>
            <dl className="open-questions">
              {sheet.openQuestions.map((q) => <div key={q.id}><dt>{q.topic}</dt><dd>{q.text}</dd></div>)}
            </dl>
          </div>
          <div>
            <h3>What is not evidence</h3>
            <p>{sheet.notAllowed}</p>
            <h4>How the rest is weighed</h4>
            <ul className="rules">{sheet.evidenceRules.map((rule) => <li key={rule.id}>{rule.text}</li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function AdvocateRoom({ id, agent, trial, intro }: { id: AdvocateId; agent: AgentProfile | undefined; trial: Trial; intro: boolean }) {
  const argument = trial.arguments.find((a) => a.agentId === id);
  const side = agent?.side ?? 'defense';
  const slug: HaltSlug = id === 'jon-snow' ? 'four-rooms' : id;
  const { speaksFor, epithet } = readTagline(agent?.tagline ?? '');
  return (
    <section id={slug} aria-labelledby={`${id}-name`}>
      {intro && (
        <div className="block rooms-intro">
          <Aisle name="rooms-intro" />
          <div>
            <h2 tabIndex={-1} data-arrive>Four rooms</h2>
            <p className="lead">Two advocates for the defense, two for the prosecution. Each works in a closed room and never hears the other three. An argument leaves by the one door and joins the road.</p>
          </div>
        </div>
      )}
      <article className={`advocate ${side}`} aria-labelledby={`${id}-name`}>
        <div className="plate">
          <h3 id={`${id}-name`} tabIndex={-1} {...(intro ? {} : { 'data-arrive': true })}>{agent?.name ?? id}</h3>
          <p className="side-line">
            <svg width="44" height="8" aria-hidden="true"><path className={`strand ${side}`} d="M0 4H44" /></svg>
            {side === 'defense' ? 'For the defense' : 'For the prosecution'}{speaksFor && `, ${speaksFor}`}
          </p>
          <p className="epithet">{epithet}</p>
        </div>
        <Aisle name={id} />
        <div className="room">
          <Door wall="side" data-door={id} data-side={side} />
          {argument ? (
            <>
              <ArgumentPoints argument={argument} />
              <details>
                <summary>Open the objection, the doubt, the guesses and the closing words</summary>
                <ArgumentRest argument={argument} />
              </details>
            </>
          ) : <p>No argument was recorded.</p>}
        </div>
      </article>
    </section>
  );
}

/** "Defense — speaks for himself · The reluctant protector" holds two things worth showing. */
function readTagline(tagline: string) {
  const [role = '', epithet = ''] = tagline.split(' · ');
  return { speaksFor: role.split(' — ')[1] ?? '', epithet };
}

function Passage({ trial, agents }: { trial: Trial; agents: AgentProfile[] }) {
  return (
    <section id="the-passage" className="block passage" aria-labelledby="passage-name">
      <div className="passage-text">
        <h2 id="passage-name" tabIndex={-1} data-arrive>The passage</h2>
        <p className="lead">Only here do the four arguments meet. Nobody shortens, corrects or explains them. Each judge gets the same words in the same order, so no side speaks in one block.</p>
      </div>
      <Aisle name="the-passage" />
      <div className="bundle">
        <h3>What each judge is handed</h3>
        <ol>
          {trial.arguments.map((argument) => {
            const agent = agents.find((a) => a.id === argument.agentId);
            const said = [argument.position, ...argument.arguments.flatMap((p) => [p.title, p.point]), argument.strongestPointAgainst.objection,
              argument.strongestPointAgainst.answer, argument.doubt, ...argument.guesses.map((g) => g.claim), argument.closing];
            return (
              <li key={argument.agentId}>
                <svg width="28" height="8" aria-hidden="true"><path className={`strand ${agent?.side ?? 'defense'}`} d="M0 4H28" /></svg>
                <strong>{agent?.name}</strong> {formatCount(countWords(said.join(' ')))} words
              </li>
            );
          })}
        </ol>
        <p>With them go the charge sheet, the judge&rsquo;s own profile and the form the answer must have. Nothing else.</p>
      </div>
    </section>
  );
}

function Chambers({ agents }: { agents: AgentProfile[] }) {
  return (
    <section id="three-chambers" className="chambers-section" aria-labelledby="chambers-name">
      <div className="block chambers-intro">
        <div>
          <h2 id="chambers-name" tabIndex={-1} data-arrive>Three sealed chambers</h2>
          <p className="lead">Each judge reasons from three books of one thinker. No door joins the chambers. A judge is never told what another judge thinks, or that a ruling already exists.</p>
        </div>
        <Aisle name="three-chambers" />
      </div>
      <div className="chambers-row">
        <Aisle name="beside-chambers" />
        <div className="chambers">
          {judgeIds.map((id) => <Chamber key={id} agent={agents.find((a) => a.id === id)} />)}
        </div>
      </div>
    </section>
  );
}

function Chamber({ agent }: { agent: AgentProfile | undefined }) {
  if (!agent) return null;
  const prompt = parseMarkdown(agent.promptText);
  const books = sectionOf(prompt, 'the three books').find((b) => b.kind === 'list');
  const questions = sectionOf(prompt, 'questions this judge');
  return (
    <article className="chamber" aria-label={splitName(agent).short}>
      <Door wall="top" data-judge-door={agent.id} />
      <JudgeName agent={agent} />
      <p className="tagline">{agent.tagline}</p>
      <h4>The question</h4>
      <Markdown blocks={sectionOf(prompt, 'main focus')} />
      {books?.kind === 'list' && (
        <>
          <h4>The books</h4>
          <ul className="books">{books.items.map((item, i) => <li key={i}><InlineText content={item} /></li>)}</ul>
        </>
      )}
      {questions.length > 0 && <details><summary>Open the questions this judge must ask</summary><Markdown blocks={questions} /></details>}
      <Door wall="bottom" data-exit={agent.id} />
    </article>
  );
}

function Hall({ trial, agents, travelling }: { trial: Trial; agents: AgentProfile[]; travelling: () => boolean }) {
  const strikes = useStrikes(trial.rulings, { running: false, travelling });
  return (
    <section id="the-hall" className="block room hall" aria-labelledby="hall-name">
      <Door wall="top" /><Door wall="bottom" />
      <Aisle name="the-hall" />
      <div>
        <div className="hall-openings" aria-hidden="true">
          {judgeIds.map((id) => <span key={id}><Door wall="top" data-niche={id} /></span>)}
        </div>
        <h2 id="hall-name" tabIndex={-1} data-arrive>The hall</h2>
        <p className="lead">Three rulings come in by three doors and are read out side by side. Nobody adds them up. If they disagree, the disagreement is the result.</p>
        <Verdicts slots={trial.rulings} agents={agents} status={trial.status} withPrinciple strikes={strikes} />
        <Closing slots={trial.rulings} agents={agents} strikes={strikes} />
        <p><Link to={`/trials/${trial.id}#reasons`}>Read the reasons for each ruling</Link></p>
        {trial.scripted && <ScriptedNote />}
      </div>
    </section>
  );
}
