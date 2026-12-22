import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { CaseFile, Trial, TrialSummary } from '../src/models/contract';

// Playwright runs from frontend/. The tests read whatever is recorded, so new recordings do not break them.
const read = <T>(path: string) => JSON.parse(readFileSync(`public/recordings/${path}`, 'utf8')) as T;
const index = read<TrialSummary[]>('index.json');

export const caseFile = read<CaseFile>('case.json');
export const anyTrial = read<Trial>(`${(index.find((t) => t.status === 'completed') as TrialSummary).id}.json`);
export const server = 'http://localhost:59999';

export const summaryOf = (trial: Trial): TrialSummary => ({
  id: trial.id, caseId: trial.caseId, panelId: trial.panelId, panelName: trial.panelName, status: trial.status,
  startedAt: trial.startedAt, finishedAt: trial.finishedAt, scripted: trial.scripted, models: trial.models, totalCostUsd: trial.totalCostUsd,
});

/** Puts one changed trial in place of all recordings. */
export async function record(page: Page, trial: Trial): Promise<void> {
  await page.route('**/recordings/index.json', (route) => route.fulfill({ json: [summaryOf(trial)] }));
  await page.route(`**/recordings/${trial.id}.json`, (route) => route.fulfill({ json: trial }));
}

export const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
