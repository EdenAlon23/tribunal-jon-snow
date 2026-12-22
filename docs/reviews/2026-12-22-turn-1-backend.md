# Review of the turn 1 backend

22 December 2026, commit `30348a9`, pull request 2. The reviewer was a separate agent that had not seen the code being written. It read the spec, the contract and the diff, changed nothing, and called no real model. "Executed" means it made the failure happen with a fake `claude`, fake clients or the scripted panel.

Its answer: changes needed before merging. Judge isolation, separate verdicts and validation held.

| # | Finding | How confirmed | Decision |
|---|---|---|---|
| 1 | Calls with an unknown cost count as free, so timeouts pass the ceiling: 12 calls sent under a ceiling of 0.01 | Executed | Fix. The rule was missing from AC-15 and is now there |
| 2 | Stopping the command line leaves the `claude` processes and their folders behind | Executed, 4 of 4 | Fix |
| 3 | Calls in flight when a trial stops are never recorded, and a stopped command line run writes nothing | Executed | Fix. AC-12 now says so |
| 4 | Stopping the server while someone watches a trial waits for the trial, then crashes after 30 seconds | Executed | Fix |
| 5 | The daily limit answers 429 without `Retry-After`, which the contract asks for | Executed | Fix |
| 6 | Two servers on one database end each other's trials | Executed | Fix the runner's part. One instance stays the rule |
| 7 | The AC-18 test replaces the client that holds the key, so it cannot see that client leak it | Read | Fix the test. No leak was found |
| 8 | A rate limit burns all three attempts at once | Read | Fix, before free models are used |
| 9 | A body over 30 MB gives 500 instead of 413 | Executed | Fix |

Not checked: the site, which is not in this diff.
