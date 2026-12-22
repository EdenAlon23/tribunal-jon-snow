import { readFileSync } from 'node:fs';
import type { Page, Route } from '@playwright/test';
import type { CaseFile, Trial, TrialSummary } from '../src/models/contract';

// Playwright runs from frontend/. The tests read whatever is recorded, so new recordings do not break them.
const read = <T>(path: string) => JSON.parse(readFileSync(`public/recordings/${path}`, 'utf8')) as T;
const index = read<TrialSummary[]>('index.json');

/** Names of models and panels hold digits and words that say nothing about a verdict. */
export const recordedNames = index.flatMap((t) => [t.panelName, ...t.models]);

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

export const access = 'Winter-4417-crow';

export const runningTrial = (id: string): Trial => ({
  ...anyTrial, id, status: 'running', finishedAt: null, arguments: [], events: [], totalCostUsd: 0,
  rulings: anyTrial.rulings.map((r) => ({ ...r, state: 'pending', ruling: null })),
  budget: { ...anyTrial.budget, trialId: id, calls: [], byAgent: [], totals: { calls: 0, rejectedCalls: 0, inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, costUsd: 0, modelTimeMs: 0, wallTimeMs: 0 } },
});

/** The events as the server sends them, broken off after `until` events when that is given. */
export const stream = (route: Route, until?: number) => route.fulfill({
  headers: { ...cors, 'Content-Type': 'text/event-stream' },
  body: anyTrial.events.slice(0, until).map((e) => `id: ${e.seq}\nevent: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''),
});

interface Behaviour {
  start?: (route: Route) => unknown;
  trials?: () => TrialSummary[];
  trial?: (route: Route) => unknown;
  events?: (route: Route) => unknown;
}

/** Stands in for the live server. What a test does not describe answers like a healthy, empty one. */
export async function serve(page: Page, behaviour: Behaviour): Promise<void> {
  await page.route(`${server}/api/**`, (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'OPTIONS') return void route.fulfill({ status: 204, headers: cors });
    if (path === '/api/health') return void route.fulfill({ headers: cors, json: { status: 'ok', liveTrials: true } });
    if (path === '/api/panels') return void route.fulfill({ headers: cors, json: [{ id: 'p', name: 'Several models', description: 'Three models.', stage: 3, maxCostUsd: 3, seats: [], usable: true }] });
    if (path === '/api/trials' && request.method() === 'POST') return void (behaviour.start ?? ((r) => r.abort()))(route);
    if (path === '/api/trials') return void route.fulfill({ headers: cors, json: behaviour.trials?.() ?? [] });
    if (path.endsWith('/events')) return void (behaviour.events ?? ((r) => stream(r)))(route);
    return void (behaviour.trial ?? ((r) => r.fulfill({ status: 404, headers: cors, json: {} })))(route);
  });
}
