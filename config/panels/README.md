# Panels

A panel says which model plays which of the seven roles. One file per panel, checked at start-up. `stage` orders the path from one model to several, see section 6 of the spec.

`provider` is one of:

- `scripted`: canned answers for tests and local work. Costs nothing and is always labelled.
- `claude-code`: a separate, tool-less `claude -p` process for each call, on the machine that runs the CLI. Never usable from the hosted server.
- `openrouter`: any model on OpenRouter. Needs `OPENROUTER_API_KEY` on the server.
