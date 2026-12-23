# 1. Use free models for the several-model stage

22 December 2026. Accepted.

**The question.** The project has to move from one model to several distinct ones through OpenRouter, and the owner wants to spend no money.

**The decision.** OpenRouter seats use models that OpenRouter offers for free. Other seats use `claude-code`, which runs on a subscription the owner already has. A panel file names the exact model of every seat, so moving a seat to a paid model later is a change of one line.

**What was tried.** One request to each model, with the real advocate schema:

| Model | Answer on the evening of 22 December |
|---|---|
| `nvidia/nemotron-3.5-super-vl:free` | Valid, in 75 to 120 seconds for a judge |
| `z-ai/glm-5.3:free` | 429, busy, for about 20 minutes |
| `prime-intellect/intellect-4:free` | 429, busy, for about 20 minutes |
| `particle-ai/particle-1:free` | 429, busy, for about 20 minutes |
| `recursive/flint-v1.1:free` | 404: no provider that keeps to a strict schema |

**What it costs us.** Free models are slow, are often busy, and allow 50 requests a day. A trial needs seven, and up to 21 when answers are refused. Requests turned away as busy come on top, up to 14 for each agent. So the panels of the next stage are tried at a quiet hour, and the site shows recorded trials and does not depend on a model being free at that moment.

**What was turned down.** Paid models would cost about a cent a trial, but need credit on the account. Loosening the schema would let more models in, but then an incomplete answer is more likely, and the schema is part of the contract.

**Later: 23 December.** In the morning `particle-ai/particle-1:free` answered now and then. The other two were still busy. `nvidia/nemotron-3-ultra-550b-a55b:free` (20 seconds) and `nvidia/nemotron-3.5-lightning:free` (109 seconds) take no strict schema, but gave valid answers with the schema in the prompt. This changes one thing that was turned down above: a model without a strict schema may take a seat, because every answer passes the same checks anyway (AC-26).
