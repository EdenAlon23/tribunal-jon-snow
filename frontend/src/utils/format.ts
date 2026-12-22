import type { ModelCall, TrialStatus } from '../models/contract';

const whole = new Intl.NumberFormat('en-US');
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const formatCount = (n: number) => whole.format(n);
export const formatDate = (iso: string) => day.format(new Date(iso));

/** Two decimals from ten cents up, four below, so that a small call does not look free. */
export function formatUsd(n: number): string {
  return `$${n.toFixed(n === 0 || n >= 0.1 ? 2 : 4)}`;
}

/** The number and its unit are held together, so that a line never starts with a lone "s". */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (ms > 0 && seconds === 0) return 'under 1\u00a0s';
  if (seconds < 60) return `${seconds}\u00a0s`;
  return `${Math.floor(seconds / 60)}\u00a0min ${seconds % 60}\u00a0s`;
}

export function formatClock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

export const statusText: Record<TrialStatus, string> = {
  running: 'Running now',
  completed: 'Finished',
  incomplete: 'Finished, but incomplete',
  failed: 'Stopped before the end',
};

export const outcomeText: Record<ModelCall['outcome'], string> = {
  accepted: 'Accepted',
  rejected: 'Refused',
  error: 'Error',
  timeout: 'No answer in time',
};
