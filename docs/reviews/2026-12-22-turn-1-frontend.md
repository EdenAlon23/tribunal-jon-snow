# Review of the turn 1 site

22 December 2026, commit `a1529a5`, pull request 3. The reviewer was a separate agent that had not seen the site being built. It read the spec, the contract and the diff, probed a fresh build with a browser, changed nothing, and called no real model.

Its answer: changes needed before merging. The verdicts are never combined, model output is only text, and the access code is not kept in the browser.

| # | Finding | How confirmed | Decision |
|---|---|---|---|
| 1 | Starting a trial on a sleeping server gives up after 20 seconds and says no trial was started, while one may be running | Executed | Fix |
| 2 | The first Tab after opening or rejoining a tour stop throws a keyboard user back to the gate (AC-21) | Executed | Fix |
| 3 | A dropped event stream is never picked up again, and the page says the trial goes on when it may have failed | Executed | Fix |
| 4 | The AC-05 tests miss "2-1", "two judges found" and "the judges disagree", and skip titles and labels. The AC-18 test misses a code stored inside JSON | Executed | Fix the tests |
| 5 | An unknown cost is shown as $0.00 | Executed | Fix |
| 6 | A long unbroken word or model name scrolls the page sideways (AC-24) | Executed | Fix |
| 7 | An access code typed on a Hebrew keyboard is reported as a dead server | Executed | Fix |
| 8 | The prompt hash is described as the hash of the file; it is of the text the model was given | Executed | Fix |
| 9 | Focus can hide behind the tour bar, and is lost when changing pages | Executed | Fix |
| 10 | During a live trial the ledger says 0 calls and $0.00 | Executed | Fix |
| 11 | Opened in the middle, a tour of a scripted trial shows no scripted label on the first screen (AC-23) | Executed | Fix |

`vercel.json` was tried with its policy on four pages and broke nothing.
