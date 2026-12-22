import type { CaseFile, Panel, Trial, TrialSummary } from '../models/contract';
import { requestJson } from './http';

const root = `${import.meta.env.BASE_URL}recordings`;

export const recordedCase = () => requestJson<CaseFile>(`${root}/case.json`);
export const recordedPanels = () => requestJson<Panel[]>(`${root}/panels.json`);
export const recordedTrials = () => requestJson<TrialSummary[]>(`${root}/index.json`);
export const recordedTrial = (id: string) => requestJson<Trial>(`${root}/${encodeURIComponent(id)}.json`);
export const recordedFileUrl = (id: string, file: 'protocol.md' | 'budget.json') => `${root}/${encodeURIComponent(id)}/${file}`;
