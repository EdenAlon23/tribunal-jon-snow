// Mirrors docs/api-contract.md, version 1.1. Change it there first.

export type Side = "defense" | "prosecution";
export type Verdict = "JUSTIFIED" | "NOT JUSTIFIED";
export type AdvocateId = "jon-snow" | "daenerys-targaryen" | "tyrion-lannister" | "grey-worm";
export type JudgeId = "judge-a-duty-and-right" | "judge-b-harm-and-liberty" | "judge-c-power-and-responsibility";
export type AgentId = AdvocateId | JudgeId;
export type Provider = "openrouter" | "claude-code" | "scripted";
export type TrialStatus = "running" | "completed" | "incomplete" | "failed";
export type FactId = string; // "F1" to "F8"

export interface CaseFile { chargeSheet: ChargeSheet; agents: AgentProfile[] } // agents in AC-04 order, then judges A, B, C

export interface ChargeSheet {
  caseId: string; version: string; title: string; source: string;
  defendant: string; deceased: string; act: string; question: string;
  allowedVerdicts: Verdict[]; judgmentType: string;
  facts: { id: FactId; text: string }[];
  openQuestions: { id: string; topic: string; text: string }[];
  evidenceRules: { id: string; text: string }[];
  noteToJudges: string; notAllowed: string;
}

export interface AgentProfile {
  id: AgentId; role: "advocate" | "judge"; side: Side | null;
  name: string; tagline: string;
  promptVersion: number; promptSha256: string; promptText: string; // the latest version, markdown without front matter; the hash is of this text
}

export interface Seat { agentId: AgentId; provider: Provider; model: string }
export interface Panel {
  id: string; name: string; description: string; stage: number;
  maxCostUsd: number; seats: Seat[]; // seven, in the same order as agents
  usable: boolean; // the server has what the panel's providers need; always false in a recording
  needsCode: boolean; // false only when every seat is a free OpenRouter model. A server from before this field leaves it out; read that as true
}

export interface TrialSummary {
  id: string; caseId: string; panelId: string; panelName: string;
  status: TrialStatus; startedAt: string; finishedAt: string | null;
  scripted: boolean; // true when any seat used the scripted provider
  models: string[]; // distinct, sorted
  totalCostUsd: number;
}

export interface Trial extends TrialSummary {
  chargeSheetVersion: string;
  seats: (Seat & { promptVersion: number; promptSha256: string })[];
  arguments: Argument[]; // in AC-04 order, only valid ones
  rulings: RulingSlot[]; // always three, judges A, B, C
  budget: Budget;
  events: TrialEvent[]; // the whole log so far, by seq
  failure: string | null; // plain sentence when status is "failed"
}

export interface Guess { claim: string; basedOn: FactId[] }
export interface Objection { objection: string; answer: string }

export interface Argument {
  agentId: AdvocateId; position: string;
  arguments: { title: string; point: string; facts: FactId[] }[]; // three
  strongestPointAgainst: Objection; doubt: string; guesses: Guess[]; closing: string;
}
export interface Ruling {
  agentId: JudgeId; verdict: Verdict; mainPrinciple: string;
  reasons: { reason: string; facts: FactId[] }[]; // two or more
  strongestObjection: Objection; doubt: string; guesses: Guess[];
}
export interface RulingSlot {
  agentId: JudgeId; state: "pending" | "recorded" | "not-recorded";
  ruling: Ruling | null; // only when recorded
  reason: string | null; // only when not-recorded
}

export type CallOutcome = "accepted" | "rejected" | "error" | "timeout";
export interface ModelCall {
  id: string; agentId: AgentId; attempt: number; provider: Provider;
  requestedModel: string; servedModel: string | null;
  startedAt: string; durationMs: number;
  inputTokens: number; cachedInputTokens: number; outputTokens: number;
  costUsd: number; costSource: "provider" | "list-price-equivalent" | "none";
  outcome: CallOutcome; detail: string | null; // why it was not accepted, or that an accepted call reported no cost
}
export interface Budget {
  trialId: string; currency: "USD"; maxCostUsd: number;
  calls: ModelCall[];
  byAgent: { agentId: AgentId; calls: number; inputTokens: number; outputTokens: number; costUsd: number }[];
  totals: { calls: number; rejectedCalls: number; /* every call not accepted */ inputTokens: number; cachedInputTokens: number; outputTokens: number; costUsd: number; modelTimeMs: number; wallTimeMs: number };
}

export interface TrialEvent {
  seq: number; // from 1, no gaps
  atMs: number; // since the trial started
  type: "trial.started" | "round.started" | "agent.started" | "agent.rejected"
      | "agent.completed" | "agent.failed" | "trial.finished";
  agentId: AgentId | null;
  round: 1 | 2 | null;
  attempt: number | null;
  message: string; // one plain sentence, safe to show
  argument: Argument | null; // agent.completed in round 1
  ruling: Ruling | null; // agent.completed in round 2
  status: TrialStatus | null; // trial.finished
}

export interface Health { status: "ok"; liveTrials: boolean }
