# Tribunal specification

Version 13, 2 January 2027. This file is a hypothesis. When a run shows it is wrong, change it here first and add a line to the [log](#revisions).

The charge sheet, [case/TRB-JS-001/charge-sheet.json](../case/TRB-JS-001/charge-sheet.json), is the specification of the *case*: what is agreed, what is open, what counts as evidence and which verdicts exist. This file is the specification of the *system* that tries it.

## 1. Goal

One run takes the charge sheet and a panel (which model plays which role) and produces two files:

- `protocol.md`: the charge sheet, four arguments, and three verdicts side by side.
- `budget.json`: tokens, cost, time and model of every call, with totals.

A web app shows trials, live or recorded, and guides a visitor through every step.

## 2. Acceptance criteria

Each one is checkable, yes or no. The test that proves it carries the id in its name.

### The trial

- **AC-01** Round one makes one separate call per advocate, four in all. Each gets the same charge sheet and only its own profile.
- **AC-02** Round two starts only after all four arguments are valid. Each of the three judges gets the charge sheet, all four arguments and the verdict format.
- **AC-03** No judge's input ever contains any part of another judge's ruling. No advocate's input contains another advocate's argument.
- **AC-04** All judges in a trial get byte-identical arguments in the same order: Jon Snow, Daenerys Targaryen, Tyrion Lannister, Grey Worm. The sides alternate so neither speaks in one block.
- **AC-05** Nothing in the API, the files or the interface combines the verdicts: no count, no majority, no overall result.

### Valid answers

- **AC-06** An argument is accepted only with a position, exactly three points that each cite at least one real fact id, an objection with its answer, a doubt, and a closing of 1 to 120 words.
- **AC-07** A ruling is accepted only with the exact verdict `JUSTIFIED` or `NOT JUSTIFIED`, a principle, at least two reasons that each cite at least one real fact id, an objection with its answer, and a doubt.
- **AC-08** Guesses are listed separately, each with at least one fact behind it, and shown as guesses. The list may be empty.
- **AC-09** Prose, invalid JSON, a missing field, an empty reply, a cut-off reply and a timeout are all rejected. The call is retried from scratch, three attempts at most, and every attempt is logged with its cost.
- **AC-10** If an advocate fails three times the trial ends as `failed`, because judges must hear all four. If a judge fails three times the others still stand, the trial ends as `incomplete`, and the protocol says in that judge's column that no verdict was recorded. An invalid ruling is never stored.
- **AC-25** A provider that turns a request away because it is busy (HTTP 429 or 503) has not answered, so this does not use up one of the three attempts. The agent is asked again after longer and longer waits, or after the wait the provider names when that is longer still, for ten minutes of waiting at most. So a provider that keeps naming one second is not flooded. When the provider names a wait longer than what is left, the agent gives up at once. Every refusal is stored as a call.
- **AC-26** A model that its provider cannot hold to a schema gets the schema as text in its prompt instead. Its answer passes the same checks as any other. Which models these are is written in `config/models.json`.
- **AC-27** A trial on the server that is still running after 30 minutes is stopped and recorded as `failed`, with the reason. Only one trial runs at a time, so without this a slow one would keep everyone else out. What was stored before stays, and the next trial can start.

### The record

- **AC-11** Every trial records the charge sheet version, the panel, and for every agent the prompt version and the SHA-256 of the text the model was given.
- **AC-12** Every model call, failed attempts included, is stored with the requested model, the model that served it, tokens in and out, cost, duration and outcome. A call that was cut off because the trial was stopped is stored too, as an error. A run stopped from the command line still writes its two files.
- **AC-13** The budget's totals equal the sum of its calls.
- **AC-14** A charge sheet with no defendant, act, question, facts, or with other verdicts than the two allowed, is refused before any model is called.

### Money and safety

- **AC-15** Every panel has a cost ceiling. The trial stops before a call when what it has spent has reached the ceiling. Agents in a round run side by side, so a trial can pass the ceiling by the calls already in flight, four at most. When a call to a paid provider ends without a known cost, for example a timeout, its cost stays recorded as unknown and one seventh of the ceiling, one seat's share, counts towards the ceiling. A request the provider turns away with an HTTP error in the 400s or a 503 was never answered and costs nothing. The scripted stand-in costs nothing and has no ceiling.
- **AC-16** Anyone may start a trial over HTTP with a panel in which every seat is a free OpenRouter model, because that cannot cost money. Every other panel needs the access code. A wrong or missing code gets 401 and calls no model. With no code configured, nobody can start those.
- **AC-17** At most one trial runs at a time over HTTP, and at most a configured number a day, five unless set otherwise. OpenRouter allows 50 free requests a day. A trial takes about eight when the models answer, and far more when they are busy, because each agent is asked again. So the free models can be used up before the five trials are. Whoever meets a limit is told in plain words which one it is and when to come back, and can watch the trial that is running.
- **AC-18** No key or access code reaches the browser bundle, a log line or a stored record.
- **AC-19** Model output is untrusted text. The app renders it as text, never as HTML.

### The site

- **AC-20** The first thing a visitor sees on a trial is the three verdicts, together, side by side on a wide screen. Reasons follow, full arguments wait below.
- **AC-21** The guided tour walks through the whole trial in order, by keyboard, mouse or touch, and can be left and rejoined at any stop.
- **AC-22** A recorded trial plays with no backend. If the backend is asleep or down, the site says so and the recordings still work.
- **AC-23** A trial played by the scripted stand-in, not a model, is labelled as such everywhere it appears.
- **AC-24** The site works at 360 px width, meets WCAG 2.2 AA contrast, and respects reduced motion.
- **AC-28** On a trial and in the hall of the tour, a hammer falls once for each judge who ruled and that judge's verdict appears under it. Every ruling gets the same strike, whatever it says, so the motion never ranks, counts or joins them, and nothing else a visitor can see on the page gives a verdict away before its hammer falls. A judge without a ruling gets no strike. A hammer waits until the place of its verdict is in view in a visible tab, also when the ruling arrives in a running trial. A ruling that was there when a running trial was opened is simply shown. The verdicts can be read by a screen reader from the start. Once a hammer has started, any key, click, touch or scroll by the visitor shows every verdict in view at once; before that, scrolling only delays it, because that is how people arrive. The page moving itself does not count. With reduced motion nothing moves. When all three are in view, the last strike is over within four seconds of the first. Opening the trial again plays it again.
- **AC-29** The site looks like a medieval court: vellum pages in a stone hall at night, on every page. Where the screen leaves room beside the page, torches burn on the walls and their light moves. Nothing there covers or shifts the page, takes a click, is read by a screen reader or says anything about the case. It is the same on every page and whatever the verdicts are. It stands still with reduced motion and in a hidden tab, and a visitor can stop it with one button that is remembered. Where there is no room, the page has its full width and the hall shows in the header only. Text keeps a contrast of at least 4.5 to 1 on what is behind it.
- **AC-30** After the last judge in the hall of the tour, a visitor finds a short closing: each judge by name and school with that judge's own verdict, one short entry each, in the order the judges always have, and one plain sentence that says why there is no single decision. On a trial the same sentence stands right under the three verdicts. The closing only repeats. It groups nothing, ranks nothing and says nothing about how the rulings relate (AC-05), a judge without a ruling is listed as such, and it gives no verdict away before its hammer falls (AC-28). At 360 px the whole closing fits in one window.
- **AC-31** A visitor starts a live trial with free models by one press, without typing or choosing anything, and is taken to the trial to watch it. The button says what will happen and roughly how long it takes. The front page leads to it. Nothing starts without the press, and a second press while the first is on its way starts nothing more.
- **AC-32** The live trial stands above the list of trials, so that it is found. The panels that need the access code wait in a closed fold below the button, and there the scripted stand-in is never the one chosen when a panel that calls models can run.

## 3. Boundaries

- Most of this is plain code. A model is used for the seven roles and nowhere else: not to repair JSON, not to summarise, not to compare.
- Every model is reached through one interface, `IModelClient`. The trial engine does not know which provider answers.
- The isolation in AC-03 is built into the types: the object a judge's prompt is built from has no field that could hold a ruling.
- Only the server holds keys.

## 4. How it is checked

| What | How |
|---|---|
| Engine, validation, isolation, budget | xUnit with scripted models that misbehave on purpose |
| Isolation | Each scripted agent plants a unique marker in its answer; the test searches every other prompt for it |
| Database rules | Tests against a real PostgreSQL |
| Site | Vitest for logic, Playwright for the tour, the verdict screen and the no-backend path |
| Secrets | A scan on every push, and a check of the built bundle |

The quality of the arguments is a different question. It is read by a person, and what is learned goes into the next version of a prompt.

## 5. Known pitfalls

- A judge may write three paragraphs and never rule. The protocol then looks complete and is wrong.
- A judge may hedge inside the verdict field ("JUSTIFIED, but"). That is not one of the two verdicts.
- A model may cite F9. There are eight facts.
- A call may hang. Every call has a timeout.
- Grey Worm's own profile mentions that he arrested Jon after the killing. Rule R1 forbids using what happened afterwards.
- A free model is often busy for minutes. Three quick attempts are then over before it is free again.
- Seven roles on one model share that model's blind spots, so agreement between the judges then means little.
- A provider may silently serve another model than the one asked for. Record both.

## 6. The path from one model to several

1. `one-model`: all seven roles on one model. It proves the engine, the format and the isolation.
2. `two-models`: advocates on one, judges on another. No model rules on its own argument.
3. `several-models`: distinct models across the judges, through OpenRouter. This is the target.

Each stage is a file in [config/panels](../config/panels), and every stage's protocol and budget stay in the repository so the stages can be compared.

## Revisions

| Version | Date | What changed, and what showed it was needed |
|---|---|---|
| 1 | 2026-12-22 | First version, from the asset pack and the course page |
| 2 | 2026-12-22 | Building the engine showed four gaps: a ceiling of zero blocked the scripted panel, parallel calls can overshoot a ceiling, "its text" did not say whether the hash covers the front matter, and nothing said a guess needs a fact |
| 3 | 2026-12-22 | A fresh review of the backend ([findings](reviews/2026-12-22-turn-1-backend.md)) sent 12 calls past a ceiling of 0.01 because timeouts counted as free, and stopped a trial whose calls then had no record. AC-12 and AC-15 now say what happens |
| 4 | 2026-12-22 | First probes of free models on OpenRouter: three of four answered 429 again and again. Under version 3 seven such refusals would use up the ceiling although nothing ran. AC-15 now counts them as nothing |
| 5 | 2026-12-23 | Probes at a quiet hour. `particle-ai/particle-1:free` answered 5 times in 10 minutes and was busy the rest, which three attempts within half a minute would miss. Two Nvidia models gave valid answers with the schema in the prompt, but the client refuses models without strict schemas. AC-25 and AC-26 are new |
| 6 | 2026-12-23 | A fresh review of turn 3 ([findings](reviews/2026-12-23-turn-3.md)) let a stub name a wait of one second again and again: the engine sent 2404 requests in one round. AC-25 now takes the longer wait. It also worked out that one trial could keep the server busy for about an hour, hence AC-27 |
| 7 | 2026-12-24 | The first live trial on the server ended with three verdicts that were simply there. The owner asked for a judge's hammer before them and for the verdicts themselves to move, in the mood of the series. AC-28 is new, and says what the motion may not suggest |
| 8 | 2026-12-24 | A fresh review of turn 5 ([findings](reviews/2026-12-24-turn-5.md)) read two verdicts from the reasons beside the ice before their hammers fell, and saw hammers fall in a hidden tab and below the edge of a phone. AC-28 now covers the text around a verdict, and each hammer waits until its own place is seen |
| 9 | 2026-12-27 | The owner asked for a medieval site with motion around the page, and called the hammer that broke ice a little childish. AC-29 is new. AC-28 stays as it is, because what it asks for was right and only the drawing was not |
| 10 | 2027-01-01 | The owner walked the tour on a phone, where the three rulings stand one below the other with their principles between them, reached the end and asked where the final verdict was. The hall said that nobody adds the rulings up, but far above, before the first judge. AC-30 is new. It first asked for one line each; on a phone a long name leaves no room for the verdict beside it, so it says one short entry |
| 11 | 2027-01-02 | The course asks for a hosted application that runs a full live trial, and the owner wants the lecturer to start one without typing a code, while nobody else can. AC-31 is new. The owner also opened a recorded trial twice while looking for the form, which stood below the list, and the form had the scripted stand-in chosen, because panels come in order of stage. The only trial ever run on the live server was indeed a scripted one. AC-32 is new |
| 12 | 2027-01-02 | Before anything of version 11 was built the owner dropped the private link as too complicated: a link to the repository and a link to the site have to be enough, and the lecturer runs a trial from there. So AC-31 is now one button for everyone, AC-16 opens the panels that cannot cost money, and AC-17 counts for more, because a stranger can use up the day |
| 13 | 2027-01-02 | The fresh review of turn 8 ([findings](reviews/2027-01-02-turn-8.md)) showed that AC-17 counted the requests of a good day only: a test in the repository has one busy trial sending 56. The limit of five stays, and the sentence no longer promises that five will fit |
