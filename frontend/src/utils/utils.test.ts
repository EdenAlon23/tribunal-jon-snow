import { describe, expect, it } from 'vitest';
import type { Trial, TrialEvent } from '../models/contract';
import { formatClock, formatDuration, formatUsd } from './format';
import { halts, neighbours, stops } from './halts';
import { parseMarkdown, plain, sectionOf } from './markdown';
import { alongRails, lengthAtHeight, roundedPath } from './road';
import { agentStates, applyEvent, judgeIds, replaySpeed } from './trialState';

const event = (seq: number, rest: Partial<TrialEvent>): TrialEvent => ({
  seq, atMs: seq * 1000, type: 'agent.started', agentId: null, round: null, attempt: null, message: '', argument: null, ruling: null, status: null, ...rest,
});

describe('tour order', () => {
  it('AC-21 has seven stops in the order of the trial, with each advocate alone', () => {
    expect(stops.map((s) => s.name)).toEqual(['The gate', 'The record', 'Four rooms', 'The passage', 'Three chambers', 'The hall', 'The ledger']);
    expect(halts.filter((h) => h.stop === 3)).toHaveLength(4);
    expect(neighbours('the-gate').previous).toBeUndefined();
    expect(neighbours('grey-worm').next?.slug).toBe('the-passage');
    expect(neighbours('the-ledger').next).toBeUndefined();
  });
});

describe('road', () => {
  const rails = [{ x: 100, top: 0, bottom: 100 }, { x: 300, top: 200, bottom: 400 }];

  it('crosses between rails at half height', () => {
    expect(alongRails(rails)).toEqual([{ x: 100, y: 0 }, { x: 100, y: 150 }, { x: 300, y: 150 }, { x: 300, y: 400 }]);
  });

  it('keeps lines that run together apart', () => {
    const [, turn, arrive] = alongRails(rails, 7);
    expect(turn).toEqual({ x: 107, y: 143 });
    expect(arrive).toEqual({ x: 307, y: 143 });
  });

  it('never rounds a corner by more than half of a short stretch', () => {
    expect(roundedPath([{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 100, y: 10 }], 24)).toBe('M0 0L0 5Q0 10 5 10L100 10');
  });

  it('turns a height into a length, past the level stretches', () => {
    expect(lengthAtHeight([0, 10, 10, 10, 20], 10, 10)).toBe(30);
    expect(lengthAtHeight([0, 10, 20], 10, -5)).toBe(0);
  });
});

describe('trial state', () => {
  const trial = { events: [], arguments: [], status: 'running', rulings: judgeIds.map((agentId) => ({ agentId, state: 'pending', ruling: null, reason: null })) } as unknown as Trial;

  it('follows an agent through a refused answer', () => {
    const events = [event(1, { agentId: 'grey-worm' }), event(2, { agentId: 'grey-worm', type: 'agent.rejected' })];
    expect(agentStates(events)['grey-worm']).toBe('working');
    expect(agentStates(events)['jon-snow']).toBe('waiting');
    expect(agentStates([...events, event(3, { agentId: 'grey-worm', type: 'agent.failed' })])['grey-worm']).toBe('failed');
  });

  it('leaves nobody at work once a stopped trial is over', () => {
    const events = [event(1, { agentId: 'jon-snow' }), event(2, { agentId: 'jon-snow', type: 'agent.completed' }), event(3, { agentId: 'grey-worm' })];
    const states = agentStates(events, true);
    expect(states['jon-snow']).toBe('done');
    expect(states['grey-worm']).toBe('failed');
    expect(states[judgeIds[0] as 'judge-a-duty-and-right']).toBe('failed');
  });

  it('records a judge without a verdict and leaves the others alone', () => {
    const next = applyEvent(trial, event(1, { type: 'agent.failed', agentId: judgeIds[1] as string as 'judge-b-harm-and-liberty', round: 2, message: 'Three answers were refused.' }));
    expect(next.rulings.map((r) => r.state)).toEqual(['pending', 'not-recorded', 'pending']);
    expect(next.rulings[1]?.reason).toBe('Three answers were refused.');
  });

  it('ignores an event that a resumed stream sends twice', () => {
    const once = applyEvent(trial, event(1, {}));
    expect(applyEvent(once, event(1, {}))).toBe(once);
  });

  it('plays a short trial at its own speed and a long one faster', () => {
    expect(replaySpeed([event(1, { atMs: 20_000 })])).toBe(1);
    expect(replaySpeed([event(1, { atMs: 400_000 })])).toBe(10);
  });
});

describe('markdown', () => {
  const blocks = parseMarkdown('# Title\n\nOne **two**\nthree <b>four</b>\n\n## The three books behind this judge\n\n- *A*: first\n- *B*: second\n\n## Next\n\n1. x');

  it('AC-19 keeps markup in a text as text', () => {
    expect(blocks[1]?.kind === 'paragraph' && plain(blocks[1].content)).toBe('One two three <b>four</b>');
  });

  it('finds a section and stops at the next heading', () => {
    const [list, ...rest] = sectionOf(blocks, 'the three books');
    expect(rest).toEqual([]);
    expect(list?.kind === 'list' && list.items.map(plain)).toEqual(['A: first', 'B: second']);
    expect(sectionOf(blocks, 'missing')).toEqual([]);
  });
});

describe('format', () => {
  it('writes money, time and clock plainly', () => {
    expect([formatUsd(0), formatUsd(0.0123), formatUsd(1.5)]).toEqual(['$0.00', '$0.0123', '$1.50']);
    expect([formatDuration(400), formatDuration(21_400), formatDuration(75_200)].map((t) => t.replaceAll('\u00a0', ' '))).toEqual(['under 1 s', '21 s', '1 min 15 s']);
    expect(formatClock(65_000)).toBe('1:05');
  });
});
