import type { AdvocateId, AgentId, Argument, JudgeId, RulingSlot, Trial, TrialEvent } from '../models/contract';

export const advocateIds: AdvocateId[] = ['jon-snow', 'daenerys-targaryen', 'tyrion-lannister', 'grey-worm'];
export const judgeIds: JudgeId[] = ['judge-a-duty-and-right', 'judge-b-harm-and-liberty', 'judge-c-power-and-responsibility'];

export type AgentState = 'waiting' | 'working' | 'done' | 'failed';

/** What each agent was doing after the given events. When the trial is `over`, nobody who has not finished ever will. */
export function agentStates(events: TrialEvent[], over = false): Record<AgentId, AgentState> {
  const states = Object.fromEntries([...advocateIds, ...judgeIds].map((id) => [id, 'waiting'])) as Record<AgentId, AgentState>;
  for (const { agentId, type } of events) {
    if (!agentId) continue;
    if (type === 'agent.started' || type === 'agent.rejected') states[agentId] = 'working';
    else if (type === 'agent.completed') states[agentId] = 'done';
    else if (type === 'agent.failed') states[agentId] = 'failed';
  }
  if (over) for (const id of [...advocateIds, ...judgeIds]) if (states[id] !== 'done') states[id] = 'failed';
  return states;
}

/** Adds one event to a running trial. An event that was already seen changes nothing, because a stream may resend. */
export function applyEvent(trial: Trial, event: TrialEvent): Trial {
  if (trial.events.some((e) => e.seq === event.seq)) return trial;
  const next: Trial = { ...trial, events: [...trial.events, event].sort((a, b) => a.seq - b.seq) };
  if (event.argument) {
    const all = [...trial.arguments.filter((a) => a.agentId !== event.argument?.agentId), event.argument];
    next.arguments = advocateIds.map((id) => all.find((a) => a.agentId === id)).filter((a): a is Argument => a !== undefined);
  }
  if (event.ruling) {
    const ruling = event.ruling;
    next.rulings = replaceSlot(trial.rulings, { agentId: ruling.agentId, state: 'recorded', ruling, reason: null });
  } else if (event.type === 'agent.failed' && event.round === 2) {
    next.rulings = replaceSlot(trial.rulings, { agentId: event.agentId as JudgeId, state: 'not-recorded', ruling: null, reason: event.message });
  }
  if (event.type === 'trial.finished' && event.status) next.status = event.status;
  return next;
}

const replaceSlot = (slots: RulingSlot[], slot: RulingSlot) => slots.map((s) => (s.agentId === slot.agentId ? slot : s));

/** A long trial is replayed faster, so that it takes about this long. */
const replayTargetMs = 40_000;

export function replaySpeed(events: TrialEvent[]): number {
  const length = events.at(-1)?.atMs ?? 0;
  return Math.max(1, Math.round(length / replayTargetMs));
}
