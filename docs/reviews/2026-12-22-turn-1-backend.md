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

## What came of it

All nine were fixed the same day, each with a test that was red before the fix or when the fix was broken on purpose.

| # | Commit |
|---|---|
| 1 | `c69b5b9`, then `e80be56` for refused requests |
| 2 | `65c1e11` |
| 3 | `64deb69` |
| 4 | `81d328a` |
| 5 | `f441192` |
| 6 | `317ae71` |
| 7 | `d9fd953` |
| 8 | `25fe135` |
| 9 | `82ae554` |

Known and left: closing the terminal window is not handled, `kill -9` leaves an empty run folder, and the server must run as a single instance.
