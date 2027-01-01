import { useCallback } from 'react';
import type { AgentProfile, JudgeId, RulingSlot, TrialStatus, Verdict } from '../models/contract';
import { Strike, type StrikePhase } from './Strike';

const words: Record<Verdict, { text: string; form: string }> = {
  JUSTIFIED: { text: 'Justified', form: 'one-line' },
  'NOT JUSTIFIED': { text: 'Not justified', form: 'two-lines' },
};

const withoutRuling = (slot: RulingSlot) => (slot.state === 'not-recorded' ? 'No verdict was recorded' : 'No verdict yet');

/** "Judge A: Duty and Right" is a name and a profile. */
export function splitName(agent: AgentProfile): { short: string; profile: string } {
  const [short = agent.name, profile = ''] = agent.name.split(': ');
  return { short, profile };
}

export function JudgeName({ agent }: { agent: AgentProfile | undefined }) {
  if (!agent) return null;
  const { short, profile } = splitName(agent);
  return <h3 className="judge-name">{short} <span>{profile}</span></h3>;
}

function waitingText(status: TrialStatus, reading: boolean): string {
  if (status === 'failed') return 'The trial stopped before this judge could rule.';
  return reading ? 'Reading the four arguments.' : 'Waiting for the four arguments.';
}

export interface Strikes {
  /** Nothing when the verdict is there for everyone to see. */
  phaseOf: (id: JudgeId) => StrikePhase | undefined;
  show: (ids: JudgeId[]) => void;
}

/** For words that would give a verdict away: they come out with its strike. strike.css says how. */
export const besideFold = (phase: StrikePhase | undefined) => (phase ? ` beside-fold ${phase}` : '');

const atRest: Strikes = { phaseOf: () => undefined, show: () => undefined };

interface Props {
  slots: RulingSlot[];
  agents: AgentProfile[];
  status: TrialStatus;
  working?: JudgeId[];
  withPrinciple?: boolean;
  /** False while nobody can tell what the judges are doing. */
  known?: boolean;
  /** Where the hammers are. Without it every verdict is simply there. */
  strikes?: Strikes;
}

/** Three separate rulings, next to each other. Nothing here may relate one to another. */
export function Verdicts({ slots, agents, status, working = [], withPrinciple = false, known = true, strikes: { phaseOf, show } = atRest }: Props) {
  return (
    <ul className="verdicts" aria-label="The three verdicts">
      {slots.map((slot) => (
        <li key={slot.agentId} data-verdict-of={slot.agentId}>
          <JudgeName agent={agents.find((a) => a.id === slot.agentId)} />
          {slot.ruling ? (
            <VerdictLine verdict={slot.ruling.verdict} phase={phaseOf(slot.agentId)} judge={slot.agentId} onEnd={show} />
          ) : (
            <p className="verdict no-verdict">{withoutRuling(slot)}</p>
          )}
          {withPrinciple && slot.ruling && (
            <p className={`verdict-reason${besideFold(phaseOf(slot.agentId))}`} data-principle-of={slot.agentId}>{slot.ruling.mainPrinciple}</p>
          )}
          {!slot.ruling && (known || slot.reason) && <p className="verdict-reason">{slot.reason ?? waitingText(status, working.includes(slot.agentId))}</p>}
        </li>
      ))}
    </ul>
  );
}

/** AC-30. Present tense, because a trial page says it before the judges have ruled, too. */
export const noSingleDecision = 'There is no single decision. Each judge rules alone, by a different philosophy, and this court never merges their rulings into one.';

/** The end of the hall. It repeats every ruling by itself, and a line gets its verdict with the strike above. */
export function Closing({ slots, agents, strikes: { phaseOf } = atRest }: Pick<Props, 'slots' | 'agents' | 'strikes'>) {
  return (
    <div className="closing">
      <h3 id="closing-name">How the trial ends</h3>
      <ul aria-labelledby="closing-name">
        {slots.map((slot) => {
          const agent = agents.find((a) => a.id === slot.agentId);
          const { short, profile } = agent ? splitName(agent) : { short: slot.agentId, profile: '' };
          return (
            <li key={slot.agentId} data-line-of={slot.agentId}>
              {short}{profile && `, ${profile}`}:{' '}
              <span className="closing-place" data-room={words['NOT JUSTIFIED'].text}>
                <span className={`closing-verdict${besideFold(phaseOf(slot.agentId))}`}>{slot.ruling ? words[slot.ruling.verdict].text : withoutRuling(slot)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p>{noSingleDecision}</p>
    </div>
  );
}

/** The words are there from the start. While a strike waits or falls it only lies over them. */
function VerdictLine({ verdict, phase, judge, onEnd }: { verdict: Verdict; phase: StrikePhase | undefined; judge: JudgeId; onEnd: (ids: JudgeId[]) => void }) {
  const end = useCallback(() => onEnd([judge]), [onEnd, judge]);
  const { form, text } = words[verdict];
  return (
    <p className={`verdict ${form}${phase ? ' under-hammer' : ''}`} data-words={phase && text}>
      <span className="verdict-words">{text}</span>
      {phase && <Strike phase={phase} onEnd={end} />}
    </p>
  );
}
