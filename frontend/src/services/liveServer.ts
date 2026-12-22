import type { Health, Panel, Trial, TrialEvent, TrialSummary } from '../models/contract';
import { requestJson } from './http';

const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const trialUrl = (id: string) => `${base}/api/trials/${encodeURIComponent(id)}`;

/** A free host puts a quiet server to sleep. Waking it can take about a minute. */
const wakeUpMs = 75_000;

export const hasLiveServer = base !== '';
export const liveHealth = () => requestJson<Health>(`${base}/api/health`, {}, wakeUpMs);
export const livePanels = () => requestJson<Panel[]>(`${base}/api/panels`);
export const liveTrials = () => requestJson<TrialSummary[]>(`${base}/api/trials`, {}, wakeUpMs);
export const liveTrial = (id: string) => requestJson<Trial>(trialUrl(id), {}, wakeUpMs);
export const liveFileUrl = (id: string, file: 'protocol.md' | 'budget.json') => `${trialUrl(id)}/${file}`;

export const startTrial = (panelId: string, accessCode: string) =>
  requestJson<{ id: string }>(`${base}/api/trials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Access-Code': accessCode },
    body: JSON.stringify({ panelId }),
  }, wakeUpMs);

const eventTypes: TrialEvent['type'][] = [
  'trial.started', 'round.started', 'agent.started', 'agent.rejected', 'agent.completed', 'agent.failed', 'trial.finished',
];

export interface EventHandlers {
  onEvent: (event: TrialEvent) => void;
  /** True while the browser is trying to reconnect by itself. */
  onConnection: (state: 'open' | 'reconnecting' | 'lost') => void;
}

/** Follows a running trial. The browser resumes after a dropped connection with Last-Event-ID. */
export function followTrial(id: string, handlers: EventHandlers): () => void {
  const source = new EventSource(`${trialUrl(id)}/events`);
  source.onopen = () => handlers.onConnection('open');
  source.onerror = () => handlers.onConnection(source.readyState === EventSource.CLOSED ? 'lost' : 'reconnecting');
  for (const type of eventTypes) {
    source.addEventListener(type, (message: MessageEvent<string>) => {
      const event = JSON.parse(message.data) as TrialEvent;
      if (event.type === 'trial.finished') source.close();
      handlers.onEvent(event);
    });
  }
  return () => source.close();
}
