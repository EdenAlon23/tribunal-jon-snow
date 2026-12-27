import { useCallback } from 'react';
import type { AgentProfile, JudgeId, RulingSlot, TrialStatus, Verdict } from '../models/contract';
import { Strike, type StrikePhase } from './Strike';

const words: Record<Verdict, { text: string; form: string }> = {
  JUSTIFIED: { text: 'Justified', form: 'one-line' },
  'NOT JUSTIFIED': { text: 'Not justified', form: 'two-lines' },
};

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
            <p className="verdict no-verdict">{slot.state === 'not-recorded' ? 'No verdict was recorded' : 'No verdict yet'}</p>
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
