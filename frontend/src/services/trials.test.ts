import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TrialSummary } from '../models/contract';
import { UnreachableError } from './http';
import { loadTrial, pickTourTrial } from './trials';

const summary = (id: string, rest: Partial<TrialSummary> = {}) => ({ id, status: 'completed', scripted: false, models: ['a'], startedAt: `2026-12-${id}T00:00:00Z`, ...rest }) as TrialSummary;

afterEach(() => vi.unstubAllGlobals());

describe('choosing the trial for the tour', () => {
  it('prefers real models over a newer scripted run', () => {
    expect(pickTourTrial([summary('24', { scripted: true }), summary('23'), summary('22')])?.id).toBe('23');
  });
  it('prefers a trial with all rulings over a newer one without', () => {
    expect(pickTourTrial([summary('24', { status: 'incomplete' }), summary('22')])?.id).toBe('22');
  });
  it('prefers the most different models, and then the newest', () => {
    const several = { models: ['a', 'b', 'c'] };
    expect(pickTourTrial([summary('25'), summary('24', several), summary('23', several), summary('22', { models: ['a', 'b'] })])?.id).toBe('24');
    expect(pickTourTrial([summary('26', { scripted: true, models: ['a', 'b', 'c', 'd'] }), summary('25')])?.id).toBe('25');
    expect(pickTourTrial([summary('26', { status: 'incomplete', models: ['a', 'b', 'c', 'd'] }), summary('25')])?.id).toBe('25');
  });
  it('never walks through a trial that stopped', () => {
    expect(pickTourTrial([summary('24', { status: 'failed' })])).toBeNull();
  });
});

describe('opening a trial', () => {
  it('AC-22 opens a recording without asking any server', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"id":"x"}'));
    vi.stubGlobal('fetch', fetch);
    expect((await loadTrial('x')).origin).toBe('recording');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]?.[0]).toBe('/recordings/x.json');
  });
  it('treats a page that the host sends for a missing file as missing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<!doctype html>')));
    await expect(loadTrial('x')).rejects.toMatchObject({ status: 404 });
  });
  it('tells a silent server from a missing trial', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    await expect(loadTrial('x')).rejects.toBeInstanceOf(UnreachableError);
  });
});
