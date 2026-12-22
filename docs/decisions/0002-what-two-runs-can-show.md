# 2. What a second run can show, and what it cannot

22 December 2026. Accepted.

**The question.** In the first real trial, by one model, Judge C ruled JUSTIFIED. In the second, with another model on the bench, Judge C ruled NOT JUSTIFIED. The message of commit `e21d5e9` says this happened on the same facts and depends on the model.

**The correction.** That says too much. The charge sheet and the prompt were the same. The four arguments were not: the advocates wrote new ones in the second run. So two things changed at once, the model and the arguments, and there is one run of each. The change of verdict may come from either, or from chance. Pushed history is not rewritten, so the correction stands here.

**The decision.** The runs show that the engine works with different models, and nothing about which model judges how. To say more, the same arguments would have to go to the same judge on two models, several times each. That is not in the spec and is not planned.

**What the second run did show about the prompts**, for the next version of them:

- Judge A wrote that Daenerys was "unarmed". The charge sheet does not say so. The judge took it from Jon Snow's argument, whose prompt tells him to admit it. The ruling neither traced it to a fact nor listed it as a guess. The checks compare fact numbers, so they cannot catch this. Either the prompt should stop asking for a fact that is not agreed, or the judges should be told that a claim in an argument is not a fact.
- The rulings of the first run are long. The table that sets them side by side is hard to read.
