# Tribunal

Seven AI agents try one case, TRB-JS-001: was Jon Snow justified in killing Daenerys Targaryen? Four advocates argue, then three judges rule separately. The verdicts are never combined. Course project; what is graded is the discipline of the work as much as the app.

Read before changing behaviour: `docs/spec.md` (acceptance criteria AC-01 to AC-29), `docs/api-contract.md` (the boundary between the two halves).

## Rules that must hold

- Never combine the verdicts. No count, majority, score or "overall" anywhere, including variable names and CSS.
- A judge's prompt is built from a type that cannot carry another ruling. Keep it that way.
- Never store or show an answer that failed validation. Reject, retry, or record the failure.
- Reach models only through `IModelClient`. Tests never call a real model.
- Keys live in environment variables on the server. Never in code, config, logs, fixtures or `VITE_*` variables.
- Never edit a prompt version that a recorded trial used. Add `v2.md` beside `v1.md` and say in `changes` what a run showed. The hash in the record depends on it.
- `case/` is fixed. `runs/` holds what a run wrote; never edit it by hand.

## Layout

- `case/` the charge sheet. `prompts/` the seven agents, one folder each, one file per version. `config/panels/` which model plays which role, `config/models.json` which models get the schema as text.
- `backend/` .NET 10. `Tribunal.Core` (domain, contracts, no dependencies), `Tribunal.Services` (engine), `Tribunal.Data` (EF Core, model clients), `Tribunal.Api`, `Tribunal.Cli`, `tests/`.
- `frontend/` React, strict TypeScript, Vite. `src/components`, `src/pages`, `src/services`, `src/models`, `src/utils`.
- `art/` the scripts that draw every picture of the site.
- `runs/<trial id>/` exactly two files: `protocol.md`, `budget.json`. `docs/decisions/` why things are as they are.

## Checks

Run what covers your change, and paste the output rather than saying it passed.

- Backend: `dotnet build backend -warnaserror` and `dotnet test backend`. The API tests need `TRIBUNAL_TEST_DB`, a PostgreSQL connection string whose user may create databases.
- Frontend, in `frontend/`: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run e2e`

Take expected values from the spec, not from what the code returns. After writing a test for a rule, break the rule once and see it turn red.

## Trials

- `dotnet run --project backend/Tribunal.Cli -- check` before a trial, `run --panel <id> --out runs --recordings <folder>` for the trial. Copy the recording to `frontend/public/recordings/`, then run `export`, so the site shows it.
- The free OpenRouter key allows 50 requests a day, and a trial takes at least seven. Probe sparingly.
- Say in the docs only what `runs/` shows. One run of a panel shows that it works, not how a model judges (`docs/decisions/0002-what-two-runs-can-show.md`).

## Git

- Commit before every agent run and before every trial that calls a real model, then commit what it produced separately.
- One logical change per commit. The subject says what changed, the body says why. Say so when something does not work yet.
- Work on a branch, open a pull request, fill in the Merge-Readiness Pack. No green checks, no merge.
- Before a merge that changes behaviour, an agent that has not seen the work reviews it. Its findings and what came of them go in `docs/reviews/`.
- Never rewrite pushed history or change dates.

## Splitting work

Backend and frontend are built by two subagents, defined in `.claude/agents/`. They share only `docs/api-contract.md` and never edit each other's folder. Settle the contract, commit, then start them.

## Stop and ask

Before spending money on a model beyond a panel's ceiling, deploying, changing the case, the contract or the protocol format, or adding a dependency that is not in the plan.
