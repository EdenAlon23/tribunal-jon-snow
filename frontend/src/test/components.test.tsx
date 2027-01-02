import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ArgumentPoints, ArgumentRest, RulingReasons } from '../components/Answers';
import { Ledger } from '../components/Ledger';
import { OpenTrial, StartTrialForm } from '../components/StartTrialForm';
import { Closing, noSingleDecision, Verdicts } from '../components/Verdicts';
import type { AgentProfile, Argument, Budget, ModelCall, Panel, Ruling, RulingSlot } from '../models/contract';
import { relatesVerdicts } from './relations';
import { openPanel, panelsWithCode } from '../utils/panels';
import { openStartProblem, startProblem } from '../utils/startProblem';
import { judgeIds } from '../utils/trialState';

const agents = [
  { id: judgeIds[0], name: 'Judge A: Duty and Right' }, { id: judgeIds[1], name: 'Judge B: Harm and Liberty' }, { id: judgeIds[2], name: 'Judge C: Power and Responsibility' },
] as AgentProfile[];
const ruling = (i: number, verdict: Ruling['verdict'], rest: Partial<Ruling> = {}): Ruling => ({
  agentId: judgeIds[i] as Ruling['agentId'], verdict, mainPrinciple: 'A principle.', reasons: [{ reason: 'One.', facts: ['F1'] }, { reason: 'Two.', facts: ['F2'] }],
  strongestObjection: { objection: 'But.', answer: 'Still.' }, doubt: 'Perhaps.', guesses: [], ...rest,
});
const recorded = (r: Ruling): RulingSlot => ({ agentId: r.agentId, state: 'recorded', ruling: r, reason: null });
const argument: Argument = {
  agentId: 'jon-snow', position: 'It was <b>right</b>.', arguments: [1, 2, 3].map((n) => ({ title: `Title ${n}`, point: `Point ${n}`, facts: ['F2'] })),
  strongestPointAgainst: { objection: 'o', answer: 'a' }, doubt: 'd', guesses: [{ claim: 'She would go on.', basedOn: ['F2', 'F4'] }],
  closing: '<img src=x onerror="document.title=1"><script>alert(1)</script>',
};

describe('verdicts', () => {
  it('AC-05 shows each verdict under its own judge and nothing that relates them', () => {
    render(<Verdicts status="completed" agents={agents} slots={[recorded(ruling(0, 'JUSTIFIED')), recorded(ruling(1, 'JUSTIFIED')), recorded(ruling(2, 'NOT JUSTIFIED'))]} />);
    const items = screen.getAllByRole('listitem');
    expect(items.map((i) => i.textContent)).toEqual([
      'Judge A Duty and RightJustified', 'Judge B Harm and LibertyJustified', 'Judge C Power and ResponsibilityNot justified',
    ]);
  });

  it('AC-05 does not call it agreement when all three are the same', () => {
    const { container } = render(<Verdicts status="completed" agents={agents} slots={[0, 1, 2].map((i) => recorded(ruling(i, 'JUSTIFIED')))} />);
    const said = [...container.querySelectorAll('*')].flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? '').concat(e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? ''));
    expect(relatesVerdicts(said.join('\n'))).toEqual([]);
  });

  it('AC-10 says in the judge\'s own column that no verdict was recorded, and why', () => {
    render(<Verdicts status="incomplete" agents={agents} slots={[recorded(ruling(0, 'JUSTIFIED')),
      { agentId: judgeIds[1] as Ruling['agentId'], state: 'not-recorded', ruling: null, reason: 'Three answers were refused.' }, recorded(ruling(2, 'NOT JUSTIFIED'))]} />);
    const column = within(screen.getAllByRole('listitem')[1] as HTMLElement);
    column.getByText('No verdict was recorded');
    column.getByText('Three answers were refused.');
  });

  it('says what a judge is doing while the trial runs', () => {
    render(<Verdicts status="running" working={[judgeIds[1] as Ruling['agentId']]} agents={agents} slots={judgeIds.map((agentId) => ({ agentId, state: 'pending', ruling: null, reason: null }))} />);
    expect(screen.getAllByText('Reading the four arguments.')).toHaveLength(1);
    expect(screen.getAllByText('Waiting for the four arguments.')).toHaveLength(2);
  });
});

describe('the closing', () => {
  const missing = (i: number): RulingSlot => ({ agentId: judgeIds[i] as Ruling['agentId'], state: 'not-recorded', ruling: null, reason: 'Three answers were refused.' });
  const lines = () => screen.getAllByRole('listitem').map((line) => line.textContent);

  it('AC-30 repeats each ruling on a line of its own, in the order of the judges', () => {
    render(<Closing agents={agents} slots={[recorded(ruling(0, 'NOT JUSTIFIED')), recorded(ruling(1, 'JUSTIFIED')), recorded(ruling(2, 'NOT JUSTIFIED'))]} />);
    expect(lines()).toEqual(['Judge A, Duty and Right: Not justified', 'Judge B, Harm and Liberty: Justified', 'Judge C, Power and Responsibility: Not justified']);
    screen.getByText('There is no single decision. Each judge rules alone, by a different philosophy, and this court never merges their rulings into one.');
  });

  it('AC-30 lists a judge without a ruling in the words used above', () => {
    render(<Closing agents={agents} slots={[recorded(ruling(0, 'JUSTIFIED')), missing(1), { ...missing(2), state: 'pending' }]} />);
    expect(lines()).toEqual(['Judge A, Duty and Right: Justified', 'Judge B, Harm and Liberty: No verdict was recorded', 'Judge C, Power and Responsibility: No verdict yet']);
  });

  it('AC-30 says nothing that relates the verdicts, whatever they are', () => {
    const each = (i: number) => [recorded(ruling(i, 'JUSTIFIED')), recorded(ruling(i, 'NOT JUSTIFIED')), missing(i)];
    for (const a of each(0)) for (const b of each(1)) for (const c of each(2)) {
      const { container, unmount } = render(<Closing agents={agents} slots={[a, b, c]} />);
      const said = [...container.querySelectorAll('h3, li, p')].map((e) => e.textContent ?? '');
      expect(said).toHaveLength(5);
      expect(said.at(-1)).toBe(noSingleDecision);
      expect(relatesVerdicts(said.join('\n'))).toEqual([]);
      unmount();
    }
  });
});

describe('answers', () => {
  it('AC-19 shows markup in an answer as the characters it is made of', () => {
    const { container } = render(<><ArgumentPoints argument={argument} /><ArgumentRest argument={argument} /></>);
    expect(container.querySelector('b, img, script')).toBeNull();
    screen.getByText('It was <b>right</b>.');
    screen.getByText(argument.closing);
  });

  it('AC-08 lists guesses apart, as guesses, with the facts behind them', () => {
    const { container } = render(<ArgumentRest argument={argument} />);
    screen.getByRole('heading', { name: 'Guesses, not facts' });
    expect(container.querySelector('.guesses li')?.textContent).toBe('She would go on. Guessed from F2F4');
  });

  it('AC-08 says so when a ruling lists no guesses', () => {
    render(<RulingReasons ruling={ruling(0, 'JUSTIFIED')} />);
    screen.getByText('None were listed.');
  });
});

describe('ledger', () => {
  const call = (rest: Partial<ModelCall>): ModelCall => ({
    id: '1', agentId: judgeIds[2] as ModelCall['agentId'], attempt: 1, provider: 'openrouter', requestedModel: 'model-a', servedModel: 'model-a', startedAt: '2026-12-22T09:00:00Z',
    durationMs: 2000, inputTokens: 10, cachedInputTokens: 0, outputTokens: 5, costUsd: 0.01, costSource: 'provider', outcome: 'accepted', detail: null, ...rest,
  });
  it('shows refused calls with the reason, and both models when another one answered', () => {
    const budget = { calls: [call({ outcome: 'rejected', detail: 'No verdict.' }), call({ id: '2', attempt: 2, servedModel: 'model-b' })],
      totals: { calls: 2, rejectedCalls: 1, inputTokens: 20, cachedInputTokens: 0, outputTokens: 10, costUsd: 0.02, modelTimeMs: 4000, wallTimeMs: 4000 } } as unknown as Budget;
    render(<Ledger budget={budget} agents={agents} scripted={false} />);
    screen.getByText('Refused. No verdict.');
    screen.getByText('Judge C, attempt 2');
    screen.getByText('model-b (asked for model-a), 2 s');
    screen.getByText('2 calls, 1 not accepted');
  });
});

describe('ledger costs', () => {
  const show = (calls: Partial<ModelCall>[], costUsd: number, scripted = false) => {
    const full = calls.map((c, i) => ({
      id: String(i), agentId: judgeIds[0], attempt: 1, provider: 'openrouter', requestedModel: 'm', servedModel: 'm', startedAt: `2026-12-22T09:00:0${i}Z`, durationMs: 1,
      inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsd: 0, costSource: 'provider', outcome: 'accepted', detail: null, ...c,
    }));
    const budget = { calls: full, totals: { calls: full.length, rejectedCalls: 0, inputTokens: 1, cachedInputTokens: 0, outputTokens: 1, costUsd, modelTimeMs: 1, wallTimeMs: 1 } } as unknown as Budget;
    render(<Ledger budget={budget} agents={agents} scripted={scripted} />);
    return screen.getAllByRole('rowheader').map((h) => h.parentElement?.lastElementChild?.textContent);
  };

  it('AC-12 shows a cost nobody reported as unknown, with the reason, and the total as a lower bound', () => {
    expect(show([{ costUsd: 0.25 }, { costSource: 'none', detail: 'The provider reported no cost.' }], 0.25)).toEqual(['$0.25', 'unknown', 'at least $0.25']);
    screen.getByText('The provider reported no cost.');
  });
  it('shows a free or refused call as free', () => {
    expect(show([{ costSource: 'provider' }], 0)).toEqual(['$0.00', '$0.00']);
  });
  it('AC-23 shows the scripted stand-in as free, because it is', () => {
    expect(show([{ provider: 'scripted', costSource: 'none' }], 0, true)).toEqual(['$0.00', '$0.00']);
  });
});

describe('starting a live trial', () => {
  const seat = (provider: string) => [{ provider }];
  const panels = [
    { id: 'stand-in', name: 'Stand-in', description: 'No model.', usable: true, needsCode: true, maxCostUsd: 0, seats: seat('scripted') },
    { id: 'paid', name: 'Paid', description: 'All on one.', usable: true, needsCode: true, maxCostUsd: 3, seats: seat('openrouter') },
    { id: 'away', name: 'Away', usable: false, needsCode: false, seats: seat('openrouter') },
    { id: 'free', name: 'Free', usable: true, needsCode: false, seats: seat('openrouter') },
    { id: 'also-free', name: 'Also free', usable: true, needsCode: false, seats: seat('openrouter') },
  ] as unknown as Panel[];
  const old = panels.map((p) => ({ ...p, needsCode: undefined })) as unknown as Panel[];

  it('AC-31 takes the first panel that can run and needs no code', () => {
    expect(openPanel(panels)?.id).toBe('free');
  });
  it('AC-32 keeps the panels that need the code, the stand-in last', () => {
    expect(panelsWithCode(panels).map((p) => p.id)).toEqual(['paid', 'stand-in']);
  });
  it('AC-16 reads a missing field as a panel that needs the code', () => {
    expect(openPanel(old)).toBeUndefined();
    expect(panelsWithCode(old).map((p) => p.id)).toEqual(['paid', 'free', 'also-free', 'stand-in']);
  });

  it('AC-16 the form sends the panel and the code, and shows why a start failed', () => {
    const onStart = vi.fn();
    render(<StartTrialForm panels={panelsWithCode(panels)} busy={false} locked={false} refusal={{ text: startProblem(401), runningId: null }} onStart={onStart} />);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Paid', 'Stand-in']);
    fireEvent.change(screen.getByLabelText('Access code'), { target: { value: 'wrong' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Start the trial' }).closest('form') as HTMLFormElement);
    expect(screen.getByRole('alert').textContent).toBe('The access code is not right. Check it and try again.');
    expect(onStart).toHaveBeenCalledWith('paid', 'wrong');
  });

  const answers = [400, 401, 409, 413, 429, 418, null];
  it('AC-17 has a different sentence for every refusal in the contract, with and without a code', () => {
    expect(new Set(answers.map((s) => startProblem(s))).size).toBe(7);
    expect(new Set(answers.map((s) => openStartProblem(s))).size).toBe(7);
    for (const text of answers.map((s) => openStartProblem(s))) expect(text).not.toMatch(/\bcodes?\b|choose/i);
  });
  it.each([[900, 'in about 15 minutes'], [61, 'in about 2 minutes'], [20, 'in about a minute'], [5 * 3600, 'in about 5 hours'], [3600, 'in about an hour'], [null, 'later']] as const)('AC-17 with a code, a limit says when to come back (%s seconds)', (seconds, when) => {
    expect(startProblem(429, 'Something else', seconds)).toBe(`Nothing can be started now. Either the live trials of today are used up, or too many wrong codes were sent. Try again ${when}.`);
    expect(startProblem(429, 'Too many wrong access codes from this address. Try again later.', seconds)).toBe(`Too many wrong codes were sent from here. Try again ${when}.`);
    expect(openStartProblem(429, 'Something else', seconds)).toBe(`The server takes no new trial right now. Try again ${when}. The recorded trials below play meanwhile.`);
  });
  it('AC-05 says nothing that relates the verdicts', () => {
    const { container } = render(<OpenTrial busy={false} locked={false} refusal={null} onStart={() => undefined} />);
    expect(relatesVerdicts([container.textContent, ...answers.map((s) => startProblem(s)), ...answers.map((s) => openStartProblem(s))].join('\n'))).toEqual([]);
  });
});

describe('a start without a clear answer', () => {
  it.each([null, 500, 502, 504])('AC-22 never says that no trial was started (%s)', (status) => {
    expect(startProblem(status)).toContain('may have started');
    expect(openStartProblem(status)).toContain('may have started');
  });
});

describe('the words AC-05 forbids', () => {
  it.each([
    '2-1', '2–1', '3 : 0', '2/3', 'Two judges found him justified', 'The judges disagree', 'The judges agreed', 'A split tribunal', '2 of 3', 'two to one', 'Two out of three',
    'Three judges found', 'All three verdicts', 'Both rulings', 'Most judges', 'No judge found it justified', 'By a majority', 'Overall', 'The final verdict', 'The court finds', 'Not all judges agree',
  ])('AC-05 catches "%s"', (claim) => {
    expect(relatesVerdicts(`Finished. ${claim}. 22 December 2026.`)).not.toEqual([]);
  });

  it.each([
    'For Judge A and Judge B no verdict was recorded.', 'In all three chambers no verdict was recorded.', 'No verdict was recorded, so the others stand.',
    'No verdict was recorded as justified', 'Judge A, Duty and Right: No verdict was recorded, so the others stand.', 'Judge A and Judge B, Harm and Liberty: No verdict yet',
  ])('AC-05 catches "%s", because it says more than that one ruling is missing', (claim) => {
    expect(relatesVerdicts(claim)).not.toEqual([]);
  });

  it.each(['No verdict was recorded', 'No verdict yet', 'Judge C, Power and Responsibility: No verdict was recorded', 'Three verdicts', 'The three verdicts', 'Three judges.', 'Show agreed fact F2', 'What is agreed', '22 December 2026', 'Judge A ruled'])('leaves "%s" alone', (name) => {
    expect(relatesVerdicts(name)).toEqual([]);
  });
});

describe('the source', () => {
  it('AC-05 has no name for a combined result', async () => {
    const files = import.meta.glob('../{components,pages,services,models,utils,styles}/**/*.{ts,tsx,css}', { query: '?raw', import: 'default' });
    const names = Object.keys(files).filter((f) => !f.includes('.test.'));
    expect(names.length).toBeGreaterThan(20);
    for (const name of names) {
      expect(readFileSync(name.replace('../', 'src/'), 'utf8'), name).not.toMatch(/majority|minority|unanim|overall|tally|score|consensus|dissent|(?:verdict|ruling)s?(?:Count|Total|Split|Sum|Tie)|(?:count|total|sum|split|combine)d?(?:Of|The)?(?:Verdict|Ruling)|judgesAgree|disagrees|split-|agreement-/i);
    }
  });
});
