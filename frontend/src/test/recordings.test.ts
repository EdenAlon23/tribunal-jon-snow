import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Budget, CaseFile, Guess, Panel, Trial, TrialSummary } from '../models/contract';
import { countWords } from '../utils/format';
import { advocateIds, judgeIds } from '../utils/trialState';

// Vitest runs from frontend/.
const folder = 'public/recordings';
const read = <T>(path: string) => JSON.parse(readFileSync(join(folder, path), 'utf8')) as T;
const caseFile = read<CaseFile>('case.json');
const index = read<TrialSummary[]>('index.json');
const factIds = caseFile.chargeSheet.facts.map((f) => f.id);
const citesFacts = (ids: string[]) => ids.length > 0 && ids.every((id) => factIds.includes(id));
const guessesAreGrounded = (guesses: Guess[]) => guesses.every((g) => g.claim !== '' && citesFacts(g.basedOn));

describe('recorded files fit the contract', () => {
  it('case.json holds the charge sheet as it stands and the seven agents in order', () => {
    expect(caseFile.chargeSheet).toEqual(JSON.parse(readFileSync('../case/TRB-JS-001/charge-sheet.json', 'utf8')));
    expect(caseFile.agents.map((a) => a.id)).toEqual([...advocateIds, ...judgeIds]);
  });

  it('every prompt is the latest version on disk, with the hash of the text the model is given', () => {
    for (const agent of caseFile.agents) {
      const agentFolder = `../prompts/${agent.role}s/${agent.id}`;
      expect(agent.promptVersion).toBe(Math.max(...readdirSync(agentFolder).map((f) => Number(/^v(\d+)\.md$/.exec(f)?.[1] ?? 0))));
      const file = readFileSync(join(agentFolder, `v${agent.promptVersion}.md`), 'utf8');
      expect(agent.promptText).toBe(file.replace(/^---\n[\s\S]*?\n---\n/, '').trim());
      expect(agent.promptSha256).toBe(createHash('sha256').update(agent.promptText).digest('hex'));
    }
  });

  it('every panel seats the seven agents in order', () => {
    for (const panel of read<Panel[]>('panels.json')) expect(panel.seats.map((s) => s.agentId)).toEqual([...advocateIds, ...judgeIds]);
  });
});

describe.each(index.map((t) => t.id))('recording %s', (id) => {
  const trial = read<Trial>(`${id}.json`);

  it('matches its line in the index and has both run files', () => {
    expect(trial).toMatchObject(index.find((t) => t.id === id) as TrialSummary);
    expect(existsSync(join(folder, id, 'protocol.md'))).toBe(true);
    expect(read<Budget>(`${id}/budget.json`)).toEqual(trial.budget);
  });

  it('holds only complete arguments, in order', () => {
    const expected = advocateIds.filter((a) => trial.arguments.some((x) => x.agentId === a));
    expect(trial.arguments.map((a) => a.agentId)).toEqual(expected);
    for (const a of trial.arguments) {
      expect(a.arguments).toHaveLength(3);
      expect(a.arguments.every((p) => citesFacts(p.facts))).toBe(true);
      expect(countWords(a.closing)).toBeGreaterThan(0);
      expect(countWords(a.closing)).toBeLessThanOrEqual(120);
      expect(guessesAreGrounded(a.guesses)).toBe(true);
    }
  });

  it('has a slot for each judge, with a complete ruling or a reason', () => {
    expect(trial.rulings.map((r) => r.agentId)).toEqual(judgeIds);
    for (const { state, ruling, reason } of trial.rulings) {
      if (state !== 'recorded') {
        expect(ruling).toBeNull();
        continue;
      }
      expect(reason).toBeNull();
      expect(['JUSTIFIED', 'NOT JUSTIFIED']).toContain(ruling?.verdict);
      expect(ruling?.reasons.length).toBeGreaterThanOrEqual(2);
      expect(ruling?.reasons.every((r) => citesFacts(r.facts))).toBe(true);
      expect(guessesAreGrounded(ruling?.guesses ?? [])).toBe(true);
    }
  });

  it('has a budget whose totals are the sum of its calls', () => {
    const { calls, totals } = trial.budget;
    const sum = (key: 'inputTokens' | 'outputTokens' | 'costUsd' | 'durationMs') => calls.reduce((n, c) => n + c[key], 0);
    expect([totals.calls, totals.inputTokens, totals.outputTokens]).toEqual([calls.length, sum('inputTokens'), sum('outputTokens')]);
    expect(totals.costUsd).toBeCloseTo(sum('costUsd'), 6);
  });

  it('numbers its events from one without gaps, and ends with the end', () => {
    expect(trial.events.map((e) => e.seq)).toEqual(trial.events.map((_, i) => i + 1));
    expect(trial.events.at(-1)?.type).toBe('trial.finished');
  });

  it('AC-23 is marked as scripted when any seat was scripted', () => {
    expect(trial.scripted).toBe(trial.seats.some((s) => s.provider === 'scripted'));
  });
});
