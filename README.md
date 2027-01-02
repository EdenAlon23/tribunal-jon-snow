# Tribunal

Four AI advocates argue. Three AI judges rule, separately. Was Jon Snow justified in killing Daenerys Targaryen?

The three verdicts are printed side by side and never combined.

**See it: [tribunal-jon-snow.vercel.app](https://tribunal-jon-snow.vercel.app)**. Take the tour, or go straight to the trials.

The [trials page](https://tribunal-jon-snow.vercel.app/trials) also runs a full live trial with one press, by free models and without a code. One runs at a time, five a day. Panels that could cost money need an access code. The first visit after a quiet spell waits about a minute while the free server wakes.

## What a trial is

1. Two advocates for the defense (Jon Snow, Tyrion Lannister) and two for the prosecution (Daenerys Targaryen, Grey Worm) each get the same charge sheet and their own profile. None sees another's argument.
2. Three judges, with profiles based on Kant, Mill and Arendt, each get the charge sheet and all four arguments. None sees another ruling, or that one exists.
3. The program checks every answer. An incomplete one is thrown away and the agent is asked again. It gets three attempts in all.
4. A run leaves two files: `protocol.md` with the arguments and the three verdicts side by side, and `budget.json` with every call, its tokens and its cost.

## Runs so far

| Stage | Run | Files |
|---|---|---|
| One model in all seven seats | `20261222-171726-one-model-c32d` | [protocol](runs/20261222-171726-one-model-c32d/protocol.md), [budget](runs/20261222-171726-one-model-c32d/budget.json) |
| Two models: one for the advocates, another for the judges through OpenRouter | `20261222-175300-two-models-2be0` | [protocol](runs/20261222-175300-two-models-2be0/protocol.md), [budget](runs/20261222-175300-two-models-2be0/budget.json) |
| A different model in each of the seven seats, the judges through OpenRouter | `20261223-065438-several-models-d1d1` | [protocol](runs/20261223-065438-several-models-d1d1/protocol.md), [budget](runs/20261223-065438-several-models-d1d1/budget.json) |
| Four free models through OpenRouter, nothing paid | `20261223-065808-free-models-885d` | [protocol](runs/20261223-065808-free-models-885d/protocol.md), [budget](runs/20261223-065808-free-models-885d/budget.json) |

Why the OpenRouter models are [free ones](docs/decisions/0001-free-models.md), and [what a few runs can and cannot show](docs/decisions/0002-what-two-runs-can-show.md).

## Run it

The site plays the recorded trials and needs no server:

```
cd frontend && npm ci && npm run dev
```

A trial from the command line (.NET 10). The scripted panel calls no model and costs nothing:

```
dotnet run --project backend/Tribunal.Cli -- run --panel scripted --out /tmp/runs
```

The API also needs PostgreSQL and these variables: `ConnectionStrings__Tribunal`, `Tribunal__AccessCode`, `Tribunal__AllowedOrigins__0`, and `OPENROUTER_API_KEY` for the OpenRouter panels. The key stays on the server.

## Where things are

- [Framing](docs/problem.md): the problem, what done means, what is out of scope
- [Specification](docs/spec.md): 30 acceptance criteria, and a log of what changed and why
- [Charge sheet](case/TRB-JS-001/charge-sheet.json), the specification of the case
- [Prompts](prompts): seven agents, one file per version
- [API contract](docs/api-contract.md) between [backend](backend) and [frontend](frontend)
- [Art](art): the scripts that render every picture on the site
- [Decisions](docs/decisions), [reviews](docs/reviews), [briefs to the agents](docs/briefs), [context file](CLAUDE.md)

A student project. The characters belong to their owners; nothing here is official.
