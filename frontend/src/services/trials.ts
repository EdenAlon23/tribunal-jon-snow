import type { Trial, TrialSummary } from '../models/contract';
import { HttpError } from './http';
import { hasLiveServer, liveFileUrl, liveTrial } from './liveServer';
import { recordedFileUrl, recordedTrial, recordedTrials } from './recordings';

export interface LoadedTrial {
  trial: Trial;
  origin: 'recording' | 'server';
}

/** A recording wins over the server, so a recorded trial opens at once with no backend. */
export async function loadTrial(id: string): Promise<LoadedTrial> {
  try {
    return { trial: await recordedTrial(id), origin: 'recording' };
  } catch (error) {
    if (!hasLiveServer || !(error instanceof HttpError && error.status === 404)) throw error;
  }
  return { trial: await liveTrial(id), origin: 'server' };
}

export const trialFileUrl = (loaded: LoadedTrial, file: 'protocol.md' | 'budget.json') =>
  (loaded.origin === 'recording' ? recordedFileUrl : liveFileUrl)(loaded.trial.id, file);

/** The tour walks one trial: real models before the stand-in, all rulings before a missing one, the most different models, and then the newest. */
export function pickTourTrial(trials: TrialSummary[]): TrialSummary | null {
  const rank = (t: TrialSummary) => (t.scripted ? 2 : 0) + (t.status === 'completed' ? 0 : 1);
  const walkable = trials.filter((t) => t.status === 'completed' || t.status === 'incomplete');
  return walkable.toSorted((a, b) => rank(a) - rank(b) || b.models.length - a.models.length || b.startedAt.localeCompare(a.startedAt))[0] ?? null;
}

export async function loadTourTrial(): Promise<Trial> {
  const picked = pickTourTrial(await recordedTrials());
  if (!picked) throw new HttpError(404, 'No recorded trial yet.');
  return recordedTrial(picked.id);
}
