# Framing

## Problem

A hard moral decision put to a language model comes back as one smooth answer. The reader cannot see which principle produced it, what the other side would say, or which assumption it hangs on. Ask again and the answer may change without saying so.

The Tribunal takes one such decision, case TRB-JS-001, whether Jon Snow was justified in killing Daenerys Targaryen, and puts it before seven agents. Four advocates argue it. Three judges, each reasoning from different principles, rule on it separately. The reader gets the disagreement itself, laid side by side, with the cost of producing it.

## Who it is for

- A reader who wants to compare the three rulings and trace each one to facts and arguments.
- The person running a trial, who needs to know what ran, on which models, with which prompt versions, and what it cost.

## Done means

The work is done when every acceptance criterion in [spec.md](spec.md) has a passing check, and a trial run by several distinct models is in the repository with its protocol and its budget.

## Out of scope

- Combining the three verdicts in any form: no majority, no count, no summary ruling, no "overall" label.
- Cases other than TRB-JS-001, and editing the charge sheet in the browser. The case is fixed.
- More or fewer agents, or advocates that answer each other. There are two rounds and no rebuttals.
- User accounts. Starting a paid trial needs an access code; reading needs nothing.
- Judging whether a ruling is *good*. The gates check that a ruling is complete, well formed and traceable.
