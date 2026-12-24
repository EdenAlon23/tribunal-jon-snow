import { useCallback, useRef } from 'react';
import type { AgentProfile, JudgeId, RulingSlot, TrialStatus, Verdict } from '../models/contract';
import { Strike } from './Strike';
import { useStrikes, type StrikePhase } from './useStrikes';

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

interface Props {
  slots: RulingSlot[];
  agents: AgentProfile[];
  status: TrialStatus;
  working?: JudgeId[];
  withPrinciple?: boolean;
  /** False while nobody can tell what the judges are doing. */
  known?: boolean;
  /** The address leads further down the page, so the verdicts that are there already are simply shown. */
  skipMotion?: boolean;
  /** True while the page itself moves the view. */
  travelling?: () => boolean;
}

const standing = () => false;

/** Three separate rulings, next to each other. Nothing here may relate one to another. */
export function Verdicts({ slots, agents, status, working = [], withPrinciple = false, known = true, skipMotion = false, travelling = standing }: Props) {
  const list = useRef<HTMLUListElement>(null);
  const ruled = slots.filter((slot) => slot.ruling).map((slot) => slot.agentId);
  const { phaseOf, rest } = useStrikes({ list, ruled, running: status === 'running', skip: skipMotion, travelling });
  return (
    <ul ref={list} className="verdicts" aria-label="The three verdicts">
      {slots.map((slot) => (
        <li key={slot.agentId} data-verdict-of={slot.agentId}>
          <JudgeName agent={agents.find((a) => a.id === slot.agentId)} />
          {slot.ruling ? (
            <VerdictLine verdict={slot.ruling.verdict} phase={phaseOf(slot.agentId)} judge={slot.agentId} onEnd={rest} />
          ) : (
            <p className="verdict no-verdict">{slot.state === 'not-recorded' ? 'No verdict was recorded' : 'No verdict yet'}</p>
          )}
          {withPrinciple && slot.ruling && <p className="verdict-reason">{slot.ruling.mainPrinciple}</p>}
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
    <p className={`verdict ${form}${phase ? ' under-hammer' : ''}`}>
      <span className="verdict-words">{text}</span>
      {phase && <Strike phase={phase} onEnd={end} />}
    </p>
  );
}
