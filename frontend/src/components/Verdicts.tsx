import type { AgentProfile, JudgeId, RulingSlot, TrialStatus, Verdict } from '../models/contract';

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
}

/** Three separate rulings, next to each other. Nothing here may relate one to another. */
export function Verdicts({ slots, agents, status, working = [], withPrinciple = false, known = true }: Props) {
  return (
    <ul className="verdicts" aria-label="The three verdicts">
      {slots.map((slot) => (
        <li key={slot.agentId} data-verdict-of={slot.agentId}>
          <JudgeName agent={agents.find((a) => a.id === slot.agentId)} />
          {slot.ruling ? (
            <p className={`verdict ${words[slot.ruling.verdict].form}`}>{words[slot.ruling.verdict].text}</p>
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
