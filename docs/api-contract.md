# API contract

Version 1.1. The only thing the backend and the frontend share. Change it here first, in its own commit, then in both halves.

JSON is camelCase, enums are the exact strings below, times are ISO 8601 UTC, money is a number in US dollars. Errors are RFC 9457 problem details. Unknown fields must be ignored by the reader.

## Endpoints

| Method and path | Returns |
|---|---|
| `GET /api/health` | `{ "status": "ok", "liveTrials": boolean }`. `liveTrials` is true when at least one usable panel can be started: one that needs no code, or any when an access code is configured |
| `GET /api/case` | `CaseFile` |
| `GET /api/panels` | `Panel[]` |
| `GET /api/trials` | `TrialSummary[]`, newest first |
| `GET /api/trials/{id}` | `Trial`, or 404 |
| `POST /api/trials` | Body `{ "panelId": string }`, and header `X-Access-Code` for a panel that needs the code. 202 with `{ "id": string }` and a `Location` header. 400 unknown or unusable panel, 401 code, 409 a trial is running, 413 a body over 4 KB, 429 daily limit or too many wrong codes, with `Retry-After`; the `title` of the problem tells them apart and is part of this contract: "No more trials can start today." or "Too many wrong access codes from this address. Try again later." For a panel that needs no code the header is ignored, and wrong codes sent before do not matter. The panel is looked up before the code is checked |
| `GET /api/trials/{id}/events` | Server-sent events, see below |
| `GET /api/trials/{id}/protocol.md` | The protocol file, as an attachment. 409 while running |
| `GET /api/trials/{id}/budget.json` | The budget file, as an attachment. 409 while running |

## Types

```ts
type Side = "defense" | "prosecution";
type Verdict = "JUSTIFIED" | "NOT JUSTIFIED";
type AdvocateId = "jon-snow" | "daenerys-targaryen" | "tyrion-lannister" | "grey-worm";
type JudgeId = "judge-a-duty-and-right" | "judge-b-harm-and-liberty" | "judge-c-power-and-responsibility";
type AgentId = AdvocateId | JudgeId;
type Provider = "openrouter" | "claude-code" | "scripted";
type TrialStatus = "running" | "completed" | "incomplete" | "failed";
type FactId = string; // "F1" to "F8"

interface CaseFile { chargeSheet: ChargeSheet; agents: AgentProfile[] } // agents in AC-04 order, then judges A, B, C

interface ChargeSheet {
  caseId: string; version: string; title: string; source: string;
  defendant: string; deceased: string; act: string; question: string;
  allowedVerdicts: Verdict[]; judgmentType: string;
  facts: { id: FactId; text: string }[];
  openQuestions: { id: string; topic: string; text: string }[];
  evidenceRules: { id: string; text: string }[];
  noteToJudges: string; notAllowed: string;
}

interface AgentProfile {
  id: AgentId; role: "advocate" | "judge"; side: Side | null;
  name: string; tagline: string;
  promptVersion: number; promptSha256: string; promptText: string; // the latest version, markdown without front matter; the hash is of this text
}

interface Seat { agentId: AgentId; provider: Provider; model: string }
interface Panel {
  id: string; name: string; description: string; stage: number;
  maxCostUsd: number; seats: Seat[]; // seven, in the same order as agents
  usable: boolean; // the server has what the panel's providers need; always false in a recording
  needsCode: boolean; // false only when every seat is a free OpenRouter model. A server from before this field leaves it out; read that as true
}

interface TrialSummary {
  id: string; caseId: string; panelId: string; panelName: string;
  status: TrialStatus; startedAt: string; finishedAt: string | null;
  scripted: boolean; // true when any seat used the scripted provider
  models: string[]; // distinct, sorted
  totalCostUsd: number;
}

interface Trial extends TrialSummary {
  chargeSheetVersion: string;
  seats: (Seat & { promptVersion: number; promptSha256: string })[];
  arguments: Argument[]; // in AC-04 order, only valid ones
  rulings: RulingSlot[]; // always three, judges A, B, C
  budget: Budget;
  events: TrialEvent[]; // the whole log so far, by seq
  failure: string | null; // plain sentence when status is "failed"
}

interface Guess { claim: string; basedOn: FactId[] }
interface Objection { objection: string; answer: string }

interface Argument {
  agentId: AdvocateId; position: string;
  arguments: { title: string; point: string; facts: FactId[] }[]; // three
  strongestPointAgainst: Objection; doubt: string; guesses: Guess[]; closing: string;
}
interface Ruling {
  agentId: JudgeId; verdict: Verdict; mainPrinciple: string;
  reasons: { reason: string; facts: FactId[] }[]; // two or more
  strongestObjection: Objection; doubt: string; guesses: Guess[];
}
interface RulingSlot {
  agentId: JudgeId; state: "pending" | "recorded" | "not-recorded";
  ruling: Ruling | null; // only when recorded
  reason: string | null; // only when not-recorded
}

type CallOutcome = "accepted" | "rejected" | "error" | "timeout";
interface ModelCall {
  id: string; agentId: AgentId; attempt: number; provider: Provider;
  requestedModel: string; servedModel: string | null;
  startedAt: string; durationMs: number;
  inputTokens: number; cachedInputTokens: number; outputTokens: number;
  costUsd: number; costSource: "provider" | "list-price-equivalent" | "none";
  outcome: CallOutcome; detail: string | null; // why it was not accepted, or that an accepted call reported no cost
}
interface Budget {
  trialId: string; currency: "USD"; maxCostUsd: number;
  calls: ModelCall[];
  byAgent: { agentId: AgentId; calls: number; inputTokens: number; outputTokens: number; costUsd: number }[];
  totals: { calls: number; rejectedCalls: number; /* every call not accepted */ inputTokens: number; cachedInputTokens: number; outputTokens: number; costUsd: number; modelTimeMs: number; wallTimeMs: number };
}
```

`budget.json` is exactly a `Budget`. `list-price-equivalent` means the call was covered by a subscription and the number is what it would have cost at list price.

## Events

`GET .../events` sends each event as `id: <seq>`, `event: <type>`, `data: <TrialEvent>`. It first sends every past event, then live ones, and closes after `trial.finished`. `Last-Event-ID` resumes. A comment line every 15 seconds keeps the connection open.

```ts
interface TrialEvent {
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
```

`agent.rejected` carries why the answer was refused, never the refused answer.

## Recordings

The site plays recorded trials with no backend, from static files that `tribunal export` writes:

- `frontend/public/recordings/case.json`: a `CaseFile`
- `frontend/public/recordings/panels.json`: a `Panel[]`
- `frontend/public/recordings/index.json`: a `TrialSummary[]`, newest first
- `frontend/public/recordings/{id}.json`: a finished `Trial`
- `frontend/public/recordings/{id}/protocol.md` and `budget.json`: copies of the two run files

A recording is the same `Trial` the API returns, so one player serves both: it steps through `events` by `atMs`.
