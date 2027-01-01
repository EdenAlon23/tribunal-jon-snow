import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Verdicts } from '../components/Verdicts';
import type { AgentProfile, JudgeId, RulingSlot, TrialStatus, Verdict } from '../models/contract';
import { useStrikes } from '../pages/useStrikes';
import { judgeIds } from '../utils/trialState';

const agents = judgeIds.map((id) => ({ id, name: `${id}: Profile` }) as AgentProfile);
const slot = (agentId: JudgeId, verdict: Verdict | null): RulingSlot => ({
  agentId, state: verdict ? 'recorded' : 'pending', reason: null,
  ruling: verdict && { agentId, verdict, mainPrinciple: 'Duty', reasons: [], answerToOtherSide: '', guesses: [], doubt: '' } as unknown as RulingSlot['ruling'],
});
const slots = (...verdicts: (Verdict | null)[]) => judgeIds.map((id, i) => slot(id, verdicts[i] ?? null));
let onTheWay = false;
const travelling = () => onTheWay;
function Page({ given, status, skip }: { given: RulingSlot[]; status: TrialStatus; skip: boolean }) {
  return <Verdicts agents={agents} slots={given} status={status} withPrinciple strikes={useStrikes(given, { running: status === 'running', skip, travelling })} />;
}
const page = (given: RulingSlot[], status: TrialStatus = 'completed', skip = false) => <Page given={given} status={status} skip={skip} />;

const strikeAt = (id: JudgeId) => document.querySelector(`[data-verdict-of="${id}"] [data-strike]`);
const falling = () => judgeIds.filter((id) => strikeAt(id)?.getAttribute('data-strike') === 'falling');
const left = () => document.querySelectorAll('[data-strike]').length;

/** Lets time pass in small steps and notes every hammer that starts to fall, in order. */
async function watch(ms: number): Promise<JudgeId[]> {
  const seen: JudgeId[] = [];
  let before = falling();
  for (let t = 0; t < ms; t += 20) {
    await act(() => vi.advanceTimersByTimeAsync(20));
    const now = falling();
    seen.push(...now.filter((id) => !before.includes(id)));
    before = now;
  }
  return seen;
}

let reduced = false;
/** jsdom loads no pictures. */
let pictureThere = true;
beforeEach(() => {
  vi.useFakeTimers();
  pictureThere = true;
  vi.stubGlobal('Image', class { src = ''; get complete() { return pictureThere; } });
  reduced = false;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query.includes('reduce') }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the hammer', () => {
  it('AC-28 falls once for each judge who ruled, in the order of the page, and is over within four seconds', async () => {
    render(page(slots('JUSTIFIED', 'NOT JUSTIFIED', 'JUSTIFIED')));
    expect(await watch(4000)).toEqual(judgeIds);
    expect(left()).toBe(0);
    expect(await watch(4000)).toEqual([]);
  });

  it('AC-28 waits for the picture of the hammer, but no longer than a second', async () => {
    pictureThere = false;
    const { unmount } = render(page(slots('JUSTIFIED', 'JUSTIFIED', 'JUSTIFIED')));
    expect(await watch(700)).toEqual([]);
    pictureThere = true;
    expect(await watch(280)).toEqual([judgeIds[0]]);
    unmount();
    pictureThere = false;
    render(page(slots('JUSTIFIED', 'JUSTIFIED', 'JUSTIFIED')));
    expect(await watch(960)).toEqual([]);
    expect(await watch(320)).toEqual([judgeIds[0]]);
    expect(await watch(4000)).toEqual([judgeIds[1], judgeIds[2]]);
  });

  it('AC-28 waits while the page moves the view by itself, however slowly, and falls after the arrival', async () => {
    onTheWay = true;
    render(page(slots('JUSTIFIED', 'JUSTIFIED', 'NOT JUSTIFIED')));
    expect(await watch(2000)).toEqual([]);
    expect(left()).toBe(3);
    onTheWay = false;
    expect(await watch(4000)).toEqual(judgeIds);
  });

  it('AC-28 does not fall for a judge without a ruling', async () => {
    render(page(slots('JUSTIFIED', null, 'JUSTIFIED'), 'incomplete'));
    expect(strikeAt(judgeIds[1] as JudgeId)).toBeNull();
    expect(await watch(4000)).toEqual([judgeIds[0], judgeIds[2]]);
  });

  it('AC-28 is the same drawing for either verdict and for every judge', async () => {
    render(page(slots('JUSTIFIED', 'NOT JUSTIFIED', 'JUSTIFIED')));
    const drawings = judgeIds.map((id) => strikeAt(id)?.outerHTML.replace(/_r_\w+_/g, 'ID'));
    expect(drawings[0]).toContain('strike-hammer');
    expect(drawings[0]).toContain('<svg');
    expect(new Set(drawings).size).toBe(1);
  });

  it('AC-28 leaves the verdicts in the text of the page from the first moment', () => {
    render(page(slots('JUSTIFIED', 'NOT JUSTIFIED', 'JUSTIFIED')));
    expect(left()).toBe(3);
    expect([...document.querySelectorAll('.verdict')].map((e) => e.textContent)).toEqual(['Justified', 'Not justified', 'Justified']);
    for (const words of screen.getAllByText(/justified/i)) expect(words.closest('[aria-hidden], [hidden], [inert]')).toBeNull();
    for (const strike of document.querySelectorAll('[data-strike]')) expect(strike.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    ['key', () => fireEvent.keyDown(document.body, { key: 'a' })],
    ['click', () => fireEvent.click(document.body)],
    ['press', () => fireEvent.pointerDown(document.body)],
    ['touch', () => fireEvent.touchStart(document.body)],
    ['wheel', () => fireEvent.wheel(document.body)],
  ])('AC-28 a %s shows every verdict at once', async (_name, visitor) => {
    render(page(slots('JUSTIFIED', 'JUSTIFIED', 'NOT JUSTIFIED')));
    expect(await watch(600)).toEqual([judgeIds[0]]);
    visitor();
    expect(left()).toBe(0);
    expect(await watch(4000)).toEqual([]);
  });

  it('AC-28 a scroll that no hand made ends nothing', async () => {
    render(page(slots('JUSTIFIED', 'JUSTIFIED', 'NOT JUSTIFIED')));
    expect(await watch(600)).toEqual([judgeIds[0]]);
    fireEvent.scroll(window);
    expect(falling()).toEqual([judgeIds[0]]);
    expect(await watch(4000)).toEqual([judgeIds[1], judgeIds[2]]);
  });

  it('AC-28 with reduced motion nothing falls, not for a ruling that arrives either', async () => {
    reduced = true;
    const { rerender } = render(page(slots('JUSTIFIED', null, null), 'running'));
    rerender(page(slots('JUSTIFIED', 'JUSTIFIED', null), 'running'));
    expect(left()).toBe(0);
    rerender(page(slots('JUSTIFIED', 'JUSTIFIED', 'NOT JUSTIFIED')));
    expect(left()).toBe(0);
    expect(await watch(4000)).toEqual([]);
  });

  it('AC-28 on a running trial falls when a ruling arrives, and never again for an earlier one', async () => {
    const { rerender } = render(page(slots(null, null, null), 'running'));
    expect(await watch(1000)).toEqual([]);
    rerender(page(slots(null, 'JUSTIFIED', null), 'running'));
    expect(await watch(400)).toEqual([judgeIds[1]]);
    await watch(3000);
    rerender(page(slots('NOT JUSTIFIED', 'JUSTIFIED', null), 'running'));
    expect(await watch(4000)).toEqual([judgeIds[0]]);
    rerender(page(slots('NOT JUSTIFIED', 'JUSTIFIED', 'JUSTIFIED'), 'completed'));
    expect(await watch(4000)).toEqual([judgeIds[2]]);
    rerender(page(slots('NOT JUSTIFIED', 'JUSTIFIED', 'JUSTIFIED'), 'completed'));
    expect(await watch(4000)).toEqual([]);
  });

  it('AC-28 does not fall for a ruling that was there before a running trial was opened', async () => {
    render(page(slots('JUSTIFIED', null, null), 'running'));
    expect(left()).toBe(0);
    expect(await watch(4000)).toEqual([]);
  });

  it('AC-28 a click shows the verdicts even before the first hammer, and scrolling only delays it', async () => {
    render(page(slots('JUSTIFIED', 'JUSTIFIED', 'NOT JUSTIFIED')));
    for (let i = 0; i < 10; i += 1) {
      fireEvent.scroll(window);
      fireEvent.keyDown(document.body, { key: 'ArrowDown' });
      expect(await watch(200)).toEqual([]);
    }
    expect(left()).toBe(3);
    fireEvent.click(document.body);
    expect(left()).toBe(0);
    expect(await watch(4000)).toEqual([]);
  });

  it('AC-28 is skipped for the rulings that are there when an address leads further down', async () => {
    render(page(slots('JUSTIFIED', 'JUSTIFIED', 'JUSTIFIED'), 'completed', true));
    expect(left()).toBe(0);
    expect(await watch(4000)).toEqual([]);
  });
});
