import { readFileSync } from 'node:fs';
import type { Page, Route } from '@playwright/test';
import type { CaseFile, Panel, Trial, TrialSummary } from '../src/models/contract';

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

const seats = (provider: Panel['seats'][number]['provider'], model: string): Panel['seats'] => anyTrial.seats.map(({ agentId }) => ({ agentId, provider, model }));
/** What the server sends, in its order: by stage, so the stand-in comes first. Two panels are open, and the first of them cannot run. */
export const panels: Panel[] = [
  { id: 'scripted', name: 'Scripted stand-in', description: 'No model is called.', stage: 0, maxCostUsd: 0, seats: seats('scripted', 'stand-in'), usable: true, needsCode: true },
  { id: 'one-model', name: 'One model', description: 'One model in every seat.', stage: 1, maxCostUsd: 3, seats: seats('claude-code', 'some-model'), usable: false, needsCode: true },
  { id: 'free-but-away', name: 'Away', description: 'Not set up here.', stage: 2, maxCostUsd: 3, seats: seats('openrouter', 'away:free'), usable: false, needsCode: false },
  { id: 'free-models', name: 'Free models', description: 'Four free models.', stage: 3, maxCostUsd: 3, seats: seats('openrouter', 'some-model:free'), usable: true, needsCode: false },
  { id: 'paid-models', name: 'Paid models', description: 'Models that cost money.', stage: 3, maxCostUsd: 3, seats: seats('openrouter', 'some-model'), usable: true, needsCode: true },
];
/** A server from before the field. */
export const oldPanels = panels.map((panel) => ({ ...panel, needsCode: undefined }));

interface Behaviour {
  panels?: unknown[];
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
    if (path === '/api/panels') return void route.fulfill({ headers: cors, json: behaviour.panels ?? oldPanels });
    if (path === '/api/trials' && request.method() === 'POST') return void (behaviour.start ?? ((r) => r.abort()))(route);
    if (path === '/api/trials') return void route.fulfill({ headers: cors, json: behaviour.trials?.() ?? [] });
    if (path.endsWith('/events')) return void (behaviour.events ?? ((r) => stream(r)))(route);
    return void (behaviour.trial ?? ((r) => r.fulfill({ status: 404, headers: cors, json: {} })))(route);
  });
}
