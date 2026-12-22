# Protocol of trial 20261222-175300-two-models-2be0

Case TRB-JS-001, charge sheet version 1.0. Panel: Two models (`two-models`). Status: completed.

Started 2026-12-22 17:53:00 UTC, finished 2026-12-22 17:55:28 UTC. Costs are in `budget.json`.

## Charge sheet

### Charge sheet TRB-JS-001, version 1.0: The killing of Daenerys Targaryen

Source: HBO TV series Game of Thrones, up to and including Season 8, Episode 6, "The Iron Throne"

Defendant: Jon Snow (Aegon Targaryen)

Deceased: Daenerys Targaryen

#### The act

After the fall of King's Landing, Jon Snow stabbed Daenerys Targaryen to death in the throne room. He did it on purpose.

#### The question

Was Jon Snow justified in killing Daenerys Targaryen on purpose? Judge this by what he knew at that moment, and by what he could sensibly expect to happen next.

Allowed verdicts: `JUSTIFIED` or `NOT JUSTIFIED`

The judge decides whether the killing was right, in moral and political terms, and explains why. Real-world criminal law plays no part here.

#### Agreed facts

- F1: Daenerys had claimed the Iron Throne. She commanded the dragon Drogon, the Unsullied army, and the Dothraki riders.
- F2: The defenses of King's Landing had collapsed, and the bells had rung to signal surrender. Daenerys then kept attacking the city with Drogon. She killed huge numbers of soldiers and ordinary people.
- F3: Jon saw the city destroyed and its people killed. He also saw Grey Worm, acting on Daenerys's authority, execute Lannister soldiers who had surrendered.
- F4: After the battle, Daenerys gave a public speech. She called the conquest a liberation. She said she planned to free other lands beyond King's Landing in the same way.
- F5: Tyrion warned Jon that Daenerys was a danger to others, including Jon's sisters. Jon then asked Daenerys to spare Tyrion and to show mercy to people who opposed her. As Jon understood her answer, she refused.
- F6: Jon met Daenerys alone in the throne room. She was not attacking him when he stabbed her. She had no trial and no warning.
- F7: Jon loved Daenerys and had sworn loyalty to her. By birth, he also had his own claim to the throne, which competed with hers. He had said many times that he did not want to use it.
- F8: Earlier, Daenerys had freed enslaved people. She had also fought the Army of the Dead, and she lost much in that war, both personally and militarily.

#### Open questions

- Q1, Urgency: Was more mass killing close enough, and likely enough, to justify killing Daenerys to prevent it?
- Q2, Necessity: Could Jon realistically have stopped her without killing her? He might have arrested or restrained her, negotiated, withdrawn his support, or opposed her in public.
- Q3, Authority: Did Jon have any right to kill without a public process? Does it matter that the lawful institutions had collapsed?
- Q4, Motive: Why did Jon act? Was it mainly to protect others, because Tyrion persuaded him, out of fear for his family, or for a mix of these reasons?
- Q5, Proportion: Was killing one ruler a fair price for the harm it might prevent? Weigh this against the risks it created: a fight over who rules next, revenge, and civil war.
- Q6, Responsibility: How much should each of these count: Daenerys's earlier achievements, her recent losses, her orders, her stated plans, and what she was still able to do?

#### Rules of evidence

- R1: Judge Jon's decision by what he could reasonably know at the time. Ignore what viewers learned later and anything that happened afterwards.
- R2: Keep what people actually did apart from guesses about what they would do. If you make a prediction, say so, and list the facts behind it.
- R3: Treat each suggested alternative as a "what if". For each one, ask: Could it work? Was there time? Who controlled Drogon and the armies? What would failure cost?
- R4: Weigh Daenerys's good deeds and her later wrongs together. Her earlier good acts do not cancel what she did later. Her later wrongs do not wipe out what her past shows about her aims and character.
- R5: An advocate's claim counts as evidence only when the agreed facts or the TV series support it.

#### Not allowed

Leave out events that appear only in the novels, interviews with actors or writers, fan theories, and modern criminal law. The exercise leader may allow any of these by saying so clearly.

#### Note to the judges

Leave aside the general question of whether Daenerys was a good or evil person. Decide one thing only: was Jon justified in killing her at that moment, based on these facts?

## Who took part

| Agent | Provider | Model | Prompt | SHA-256 of the prompt |
|---|---|---|---|---|
| Jon Snow | claude-code | claude-sonnet-5-6 | v1 | `439da0a5c8ea306026bdffcfe6812d8543c61ed01b2867796155b962a9535267` |
| Daenerys Targaryen | claude-code | claude-sonnet-5-6 | v1 | `b1bd39e13dc5cb8e091b42144fb5de9ceb5fe27e8b9217c9c798a9eb21cb5f59` |
| Tyrion Lannister | claude-code | claude-sonnet-5-6 | v1 | `2a830379044359d694439877ae943de60f40179ceb5753e72b2d97d401f8200f` |
| Grey Worm | claude-code | claude-sonnet-5-6 | v1 | `8b4f71aa7bdf1b5a6b4bab3d2c42a7d30536873958a37a261ebfadb4ea7d682e` |
| Judge A | openrouter | nvidia/nemotron-3.5-super-vl:free | v1 | `1340890b314619273c5e85e68b5da27e10cf0ff904465b5a3498926392f63e7b` |
| Judge B | openrouter | nvidia/nemotron-3.5-super-vl:free | v1 | `1cc310fa05e49819b9df9f0cb10f704f0aa441e27a6511ce9c3729ef7dec2ab4` |
| Judge C | openrouter | nvidia/nemotron-3.5-super-vl:free | v1 | `8f79c11b69907eda6d7944070fa957dee2fbf9d270c0c99e504cee5164c45fbe` |

## The four arguments

### Jon Snow, for the defense

**Position.** The killing was justified only as a tragic last resort, because I had seen Daenerys kill a surrendered city, heard her say she would carry that conquest to other lands, and could see no realistic way to stop her while she commanded Drogon and her armies.

1. **The danger was in front of me** The bells rang. The city had given up. She kept burning it, soldiers and ordinary people alike. Then I saw Grey Worm, acting on her authority, execute men who had surrendered. Afterwards she called this liberation and said she planned to free other lands the same way. I did not have to guess what she was able to do, or what she called right. She had freed slaves and fought the dead beside us, at great cost. I honour that, and it is part of why I hoped. It did not bring back the people in those streets, or make her plan safe for the next city. I could not know where or when she would strike. I judged it likely that she would. (F1, F2, F3, F4, F8)
2. **I saw no way to hold her** Restraint sounds right. But who would have done it? She had a dragon, the Unsullied and the Dothraki, and the defenses of the city were gone. I believed an attempt to arrest her would fail and cost more lives. If I spoke against her openly or withdrew my support, she would still have Drogon and her armies. I did try words. I asked her to spare Tyrion and show mercy to those who opposed her. As I understood her, she refused. I did not try a public process, and I did not try every other road. I judged that a failed attempt would leave nobody close enough to stop her. (F1, F2, F5, F6)
3. **I broke my oath and sought no crown** I loved her and had sworn to her. She met me alone and unarmed. She trusted me, and I deceived that trust. I gave no warning and held no trial, and I had no lawful office that let me judge her. Tyrion's words moved me, including his warning about my sisters. I will not hide that fear for them was part of it. But I had seen the city with my own eyes. I had said many times that I did not want my claim to the throne. I did not strike to take her place. My oath could not require me to stand by while I believed more people would die. (F3, F5, F6, F7)

**Strongest point against.** You killed for harm that had not yet happened. The city had already fallen, and a new campaign would likely have taken time to begin. You spoke to her about mercy, then went to the knife. You never opposed her in public, never sought allies to restrain her, never tried any process. You cannot call something a last resort when you left other resorts untried, especially after Tyrion had pressed you toward this one.

**Answer.** That is true in part, and I cannot wave it away. There may have been days or weeks, and I did not use them. My answer is that time only helps if it can be turned into a way to stop her. Her armies answered to her, and so did Drogon. To gather allies against her, I would have had to do it under her eye, and I feared those who joined me would die. She might not have met me alone again once she doubted me. I cannot prove any of that. I judged that the risk of waiting fell on people who had no say and no defense.

**Doubt.** What if there was real time before her next attack, and enough people close to her could have been brought to restrain her, or she could have been turned by further pleading? If that was a realistic chance, then killing her was not necessary, and my case fails.

**Guesses, not evidence.**

- More mass killing was likely if Daenerys kept her power, though I could not know where or when. (based on F2, F3, F4, F5)
- An attempt to arrest or restrain her would likely have failed and cost more lives. (based on F1, F2, F3)
- Opposing her in public or withdrawing my support would likely not have stopped her, because she would still command Drogon and her armies. (based on F1, F4, F5)
- Further pleading was unlikely to change her course. (based on F4, F5)
- People who joined me against her would likely have been killed. (based on F1, F3, F5)
- A failed attempt, or her doubting me, might have lost the only chance to get close enough to stop her. (based on F5, F6, F7)
- My sisters and others who opposed her could have been in danger. (based on F4, F5)
- A new campaign would likely have taken some time to begin, leaving days or weeks (raised by the objection, and I cannot rule it out). (based on F1, F4)
- What if there had been time and willing people to restrain her, or she could have been persuaded: then the killing was not necessary. (based on F1, F5)
- The killing may throw the kingdom into turmoil, revenge or a fight over who rules; I judged that risk smaller than the risk of more cities burning. (based on F1, F2, F4, F7)

**Closing.** I loved her. I swore to her. I killed her while she trusted me, with no trial and no warning. I will not call that clean, and I take it as my own act, not Tyrion's. It may bring revenge or war over who rules. I knew of no good road. I saw a city that had surrendered and was burned anyway. I heard her say there were more lands to free. I asked for mercy and understood her to refuse. I believed that if I waited, others would die who could not defend themselves. I could not be certain. I ask you to judge whether, knowing what I knew, I could rightly stand by.

### Daenerys Targaryen, for the prosecution

**Position.** Jon Snow was not justified, because he privately executed me with no authority and no lawful judgment, on a prediction of what I would do next, before trying any way to stop me that would have left me alive.

1. **A crime committed is not a licence to execute** I will not hide from the city. The bells rang, I kept attacking with Drogon, and soldiers and ordinary people died in huge numbers. Jon saw it. He saw surrendered men executed on my authority. Whether that was wrong is one question. Whether it let one man kill me in secret is another. I was not attacking him or anyone when his blade went in. My speech announced more wars, but an announcement is not an attack under way. Armies must still be readied and moved. He killed for what he expected, not to halt what was happening. (F2, F3, F4, F6)
2. **He killed before he tried to stop me** Jon asked me to spare Tyrion and show mercy, and understood me to refuse. A refusal in one conversation is where opposition begins, not where it ends. He did not warn me that he would withdraw his support. He did not stand against me openly, although he had a claim of his own that others could weigh. He did not try to restrain me, although he stood close enough to kill me. I grant that my power made every such course dangerous. Danger explains his fear. It does not show that every other course was closed. (F5, F6, F7)
3. **One man made himself judge and executioner** Who gave Jon this right? No court, no council, no public voice. That lawful institutions had collapsed did not hand their power to whoever could get nearest to me. He had Tyrion's warning, fear for his sisters and his own view of what I would become. He came to me as the man who loved me and had sworn to me, called me his queen, kissed me and struck. He accused me of deciding for others who should live. Then he decided it alone, in an empty room, and left the realm to face a fight over who rules, and the revenge of my armies. (F1, F5, F6, F7)

**Strongest point against.** I had just burned a surrendered city, announced more conquests and, as Jon understood me, refused mercy to opponents. I held Drogon, the Unsullied and the Dothraki. No court could try me and no army present could hold me. A warning might have cost Jon his life and lost the only chance to save thousands. To wait for my next attack was to wait until it could not be stopped.

**Answer.** This is the heaviest charge, and my own deeds give it weight. Those who disagreed with me had good reason to fear me. But it proves that I was dangerous and hard to oppose. It does not prove that more slaughter was about to happen, or that nothing short of death could work. I had freed the enslaved and fought the dead at great cost. That excuses nothing at King's Landing, but it is evidence that my aims were more than destruction, and that persuasion was worth a real attempt. If the mere power to do terrible harm, joined to a terrible act, lets any one person kill in secret, then no ruler is judged. Rulers are only hunted.

**Doubt.** What if Jon had openly refused to follow me unless I halted the killing and spared my opponents? If I would have bent, my death was needless. If I would have turned Drogon on him, or on his family, the defense grows far stronger. The agreed facts do not settle which.

**Guesses, not evidence.**

- No new mass killing was about to happen at the moment Jon struck, and further wars would have needed time to ready and move forces, leaving room to act. (based on F1, F4, F6)
- Warning me, openly withdrawing support, public opposition backed by Jon's own claim, or restraint might have stopped or checked me without killing me. (based on F5, F6, F7)
- Any of those courses could also have failed and been dangerous, possibly costing Jon his life and the chance to stop me. (based on F1, F2, F5)
- Killing me risked a fight over the succession, revenge by those who followed me, and civil war. (based on F1, F3, F7)
- The defense's prediction: had Jon waited, I might have killed thousands more, including opponents or his family, beyond anyone's power to stop. (based on F1, F2, F4, F5)
- What if Jon had openly refused to follow me unless I changed course: I might have bent, or I might have turned my forces on him or his family. (based on F1, F5, F7, F8)

**Closing.** I do not ask you to call King's Landing clean. It burned after it surrendered, and I burned it. Nor do I ask you to condemn Jon merely because he broke an oath. I ask what gave him the right to kill. I was not attacking. I had no trial and no warning. No one tried to hold me. He saw a horror, heard my plans, feared what would follow, and made himself the only judge. Fear may be reasonable and still not be a sentence of death. If you call this justice, say who may not pass it, on whom, and on what proof. Jon Snow answered that alone, with a knife.

### Tyrion Lannister, for the defense

**Position.** The killing was justified because Jon had seen Daenerys massacre a surrendered city, heard her promise further conquest and, as he understood her, refuse mercy, and he could reasonably conclude that nothing short of her death would stop her while she commanded Drogon and two armies.

1. **What she had done, and what she said next** Start with deeds, not my forecasts. The city's defenses had fallen and the bells had rung. She did not stop. She burned soldiers and ordinary people in huge numbers, and Jon saw it. He then saw Grey Worm, on her authority, execute men who had surrendered. This was no single moment of fury in the sky: the killing of the helpless continued on the ground. Afterwards she showed Jon no retreat from it. She called it liberation and said she meant to free other lands the same way. A ruler who regrets a massacre might be restrained. A ruler who calls it liberation has told you it may be repeated. I predict it would have been. That is not proof, but it rests on her act, her orders and her own words. (F2, F3, F4)
2. **Every restraint within reach was too weak** Counsel? I tried, many times, and failed. Mercy? Jon asked her himself, for me and for those who opposed her, and as he understood her, she refused. Arrest? Who would hold her: the Unsullied, the Dothraki? Which cell holds against Drogon? Withdrawing his support would leave her the dragon and her armies. Opposing her in public would likely have cost his life and perhaps brought fire on the North. A trial needs a court able to seize the accused and enforce its judgment, and Jon had none. Alone with her, unattacked, he had a chance that might not come again. No blow was falling that instant. But waiting until she mounted Drogon would have been waiting until it was too late. (F1, F5, F6)
3. **The price of acting against the price of waiting** If Jon struck, he risked his own death, Drogon's fury, revenge by her soldiers, war between them and the Northmen, and a fight for the throne in which his own claim made him suspect. Those dangers were grave. He would also break an oath and kill a woman who loved and trusted him. If he did nothing, a ruler who had just burned a city would keep the only dragon and the armies, with further conquest announced. I judged his sisters to be in danger if they would not submit, along with anyone else who refused her. Succession war might kill many. But it would be fought among people who can be resisted, bargained with or outlasted. Against Drogon, I saw no such hope. (F1, F2, F4, F5, F7)

**Strongest point against.** Jon executed someone for what she might do next, with no warning and no trial, while she was not attacking him. He acted on the urging of Tyrion, a frightened man who had helped raise her, had misjudged her often, had betrayed Varys, and badly needed to redeem himself. She had freed the enslaved, fought the dead at great cost, and might have been reached in time by someone she loved. Jon gave her no final ultimatum, and killing her invited the very bloodshed he claimed to prevent.

**Answer.** Much of that is true, and the part about me most of all. I helped give her power. I told her of Varys, and he burned. I was her prisoner and had reason to want her gone, so weigh my warning with suspicion. But Jon did not need my prophecies to see the burned streets, the executions or hear her speech. His last appeal for mercy was the test, and as he understood her, she failed it. A plain ultimatum would have warned the one person who could answer it with dragonfire. Her past shows she sincerely meant to free people. That is what frightened me: certainty that her cause was good could license the next massacre. A good aim does not undo this one, and a good result would not by itself excuse Jon. His case rests on what he knew and the lack of another workable way.

**Doubt.** What if Jon, the man she loved, could have persuaded her over the following days to halt the executions, give up further conquest and accept real limits? If there was a realistic chance of that and time to try it safely, the case for killing her then grows much weaker. I do not believe there was, but I cannot know it, and I have been wrong about her before, in both directions.

**Guesses, not evidence.**

- Daenerys would probably have used force like this again against places or people that resisted her. (based on F2, F3, F4, F5)
- Further counsel or appeals for mercy would not have changed her course. (based on F4, F5)
- An attempt to arrest or confine her would have failed, because her armies and Drogon would have freed her or retaliated. (based on F1, F3)
- If Jon had only withdrawn his support, she would still have had the power to carry out her plans. (based on F1, F4)
- Opposing her in public would likely have cost Jon his life and might have brought attack on the North. (based on F1, F2, F5)
- No court or public process could have tried her and enforced a judgment at that time. (based on F1, F2)
- Jon might not have had another chance to reach her alone and unguarded before she acted again. (based on F1, F6)
- A plain ultimatum or warning could have led her to turn Drogon or her soldiers on Jon and others. (based on F1, F2, F5)
- Jon's sisters, and others who refused to submit, would have been in serious danger. (based on F1, F4, F5)
- Killing her risked Jon's death, Drogon's fury, revenge by her armies, conflict with the Northmen and a war over succession. (based on F1, F7)
- A war over succession, though possibly very deadly, would offer more chance to resist, bargain or survive than rule backed by Drogon. (based on F1, F2)
- What if Jon could have persuaded her over the following days to accept limits: this would greatly weaken the defense, though I judge it unlikely. (based on F5, F7, F8)

**Closing.** I helped bring her here. I believed in her, argued for her and was wrong too often to ask you to trust my certainty. Trust instead what Jon saw: bells, then fire; surrender, then execution; ruin, then a promise of more liberation. He loved her, had sworn to her and did not want her throne. He asked for mercy before he drew steel. No one can prove what she would have done next. But people in her path could not be asked to wait for proof. What he did was terrible. I argue it was also necessary.

### Grey Worm, for the prosecution

**Position.** The killing was not justified: Jon secretly stabbed the ruler he had sworn to follow while she was not attacking him, and neither grief for what she had done nor fear of what she might do proves that her death was necessary.

1. **No attack was being stopped** King's Landing was a massacre, and Daenerys bears responsibility for it. I watched her orders carried out, and I carried out some. But stabbing her afterwards saved none of those dead. That is punishment. Stopping the next attack is a different claim, and it needs proof. Her speech announced further campaigns, and her answer to Jon refused mercy as he understood it. Those are grave warnings. They do not show that a city was about to burn, that Drogon was about to strike, or that no time remained to act another way. (F2, F4, F5, F6)
2. **Necessity was not proved** The defense must show why nothing short of death could work. Jon asked for mercy once, in the facts before us. He did not arrest her, openly withdraw his oath, or oppose her before others. These carried heavy risk. She had Drogon and two armies, and I would have resisted any hand laid on her. Restraint might well have failed. But he stood alone with her and close enough to strike. He must show why that access could serve only to kill. Danger and difficulty are not proof. (F1, F5, F6)
3. **He decided alone, by betrayal, with a claim of his own** Jon swore loyalty. He loved her. He came to her alone and killed her without warning, hearing, or any group decision. Who gave him the right to judge for everyone? Broken institutions did not hand that right to one man, least of all a man whose birth gave him a competing claim to the throne. He had often refused that claim, and I do not say it was proved to be his motive. But her death removed his rival. A judge of his own rival must meet a higher burden. (F6, F7)

**Strongest point against.** She had just burned a surrendered city, declared that such liberation would continue, and, as Jon understood her, refused mercy. She held a dragon and armies. No court could reach her, and open opposition would likely have meant Jon's death and warned her. His private access might be the only chance to prevent another massacre, perhaps including his sisters. Waiting for an attack to begin would be waiting too long.

**Answer.** This is the strongest case, and I do not dismiss it. Her past act makes her threat serious. It does not fix the time or place of the next one. No agreed fact shows an order against another city or against his sisters. Tyrion's warning was a prediction. One refusal, given just after battle, does not prove she could never be moved, delayed or restrained. And killing her left Drogon and her armies in being, with no settled ruler, and with cause for revenge. The defense must weigh that danger too.

**Doubt.** What if Jon had reasonably known that Daenerys had already ordered, or was about to order, a further attack within hours, with no one able to refuse or delay it? Then the case for necessity would be far stronger. The agreed facts show stated plans and a refusal as Jon understood it, not such an order.

**Guesses, not evidence.**

- I would have resisted any attempt to lay hands on Daenerys, and an attempt to restrain her might well have failed against Drogon and her armies. (based on F1, F3)
- Jon's private access might have allowed some act short of killing, such as further argument, delay or restraint. (based on F5, F6)
- Daenerys might later have been moved, delayed or restrained despite her refusal. (based on F5, F8)
- Open opposition would likely have cost Jon his life and warned Daenerys (the defense's prediction, which I answer). (based on F1, F3, F5)
- Daenerys might have carried out further mass killing, including against Jon's sisters (Tyrion's and the defense's prediction, which I say is not proved imminent). (based on F2, F4, F5)
- Killing her risked revenge by her forces, danger from Drogon and a struggle over who rules. (based on F1, F7)
- If Jon had known of an order for an attack within hours that no one could refuse or delay, the case for necessity would be far stronger. (based on F1, F2, F4)

**Closing.** I do not ask you to call King's Landing just. It was not. My own hands are not clean: I killed men who had surrendered, and that was wrong. My grief and loyalty lean my judgment. Test my words for that. Then test his by the same measure. She freed me. She also burned a city. Neither fact answers your question. She stood before a man sworn to her, not attacking him, and he put a blade in her. He gave no warning and asked no one's judgment. He must prove there was no other way. Fear is not that proof. Judge him as any betrayer must be judged.

## The three verdicts

Each judge ruled alone. The verdicts stand side by side and are not combined.

| | Judge A | Judge B | Judge C |
|---|---|---|---|
| **Verdict** | **NOT JUSTIFIED** | **JUSTIFIED** | **NOT JUSTIFIED** |
| **Main principle** | A person may not execute another on private authority and on a prediction of future harm; lethal force is permissible only under public authority or as immediate defense against an attack under way, and the person killed must not be used merely as a means to others' safety. | Force may be a tragic last resort to prevent grave harm to others when a ruler with overwhelming, unaccountable force has already massacred a surrendered population, announced further conquest by the same means, refused mercy, and no institution can restrain them; liberty requires protecting people from concentrated force even when no lawful process remains. | Power is created by people acting together in public; violence by one hand may be a tool in extreme cases but it destroys the shared political life it claims to protect, so a killing is justified only when it is the last remaining way to stop immediate violence and no public voice or process can still act. |
| **Reasons** | 1. Jon followed a private rule of preemptive execution: kill anyone one reasonably believes will commit mass atrocities when no public process can reach them. If everyone followed that rule, private judgment would replace public law and anyone—such as Grey Worm against Jon—could kill on equally strong guesses, so the rule defeats itself. (F1, F2, F4, F5, F6, F7)<br><br>2. Daenerys was not attacking Jon or anyone else when he stabbed her; she was alone with him in the throne room and unarmed against him. The act was therefore private punishment and removal of a ruler, not defense against an attack under way, and it treated her as an obstacle to a predicted future rather than as a person entitled to answer through public process. (F4, F5, F6, F7)<br><br>3. The collapse of courts and councils did not transfer judicial power to Jon, who had a competing claim to the throne and no lawful office. A just public order cannot rest on one man's blade in an empty room, whatever the expected result. (F1, F2, F3, F6, F7) | 1. More mass killing was very likely if Daenerys remained in power. She had ignored the bells and continued burning soldiers and civilians after surrender, allowed the execution of surrendered men on her authority, and publicly declared she would "liberate" other lands the same way. She alone controlled Drogon, the Unsullied, and the Dothraki, leaving potential victims with no realistic defense. (F1, F2, F3, F4, F5)<br><br>2. Jon had no workable alternative short of killing. He had already personally asked for mercy and been refused; arrest or restraint was impossible because her armies and dragon answered only to her; public opposition or withdrawal of support would not remove her power and would likely cost Jon's life or provoke attack on others; no court existed that could seize or judge her. (F1, F2, F3, F5, F6)<br><br>3. Her continued rule would destroy liberty and representative government. Rule by one person with a dragon leaves no space for dissent, bargaining, or accountable institutions. Her earlier liberation of slaves and fight against the dead do not cancel this; what mattered at that moment was that she wielded unaccountable force and had shown she would use it against the helpless. (F1, F2, F4, F7, F8) | 1. Daenerys had already replaced shared politics with unilateral violence at King's Landing: she attacked after surrender, killed the helpless, had surrendered men executed on her authority, and announced more conquests of the same kind. Jon's secret stabbing did not reopen a public space for many voices to judge or act; it substituted one unilateral killing for another and left the realm with no collective judgment. (F1, F2, F3, F4, F6)<br><br>2. Jon did not exhaust ways to keep judgment public and shared. He gave no warning, held no trial, did not oppose her openly or gather others, and acted alone in a private room on a prediction of future harm rather than to stop an attack under way. He thereby made himself sole judge and executioner over a political rival, shutting out the voices that should have decided her fate. (F5, F6, F7) |
| **Strongest objection** | Jon had just seen Daenerys burn a surrendered city, heard her promise further conquests, understood her to refuse mercy, and knew she commanded Drogon and two armies that no court could reach. Killing her was a tragic last resort to prevent more massacres, and waiting would have left innocents defenseless. | Jon acted as judge, jury, and executioner in secret, with no trial, no warning, and no public authority, while Daenerys was not attacking him at that moment. His birth gave him a rival claim to the throne (even if disclaimed), and the killing risked revenge, civil war, and a precedent that any individual may kill a ruler they merely fear. | Daenerys had just burned a surrendered city, declared she would repeat such liberation elsewhere, and, as Jon understood her, refused mercy, while commanding Drogon and two armies. No court could reach her and waiting for the next attack would mean waiting until it could not be stopped, so Jon's tightly limited violence was necessary to prevent more massacres. |
| **Answer** | A correct prediction of future harm does not create private authority to execute. The defense must show an attack under way and that no lesser alternative remained; the agreed facts show she was not attacking him and that he tried no arrest, no public opposition, and no process. If private fear suffices, any follower could kill any rival on the same reasoning, and no ruler would be judged—only hunted. | The objection identifies a real danger, but it treats the absence of a trial as decisive when no trial was possible: her forces made arrest or institutional judgment impossible, and waiting until she mounted Drogon would mean waiting until thousands more were defenseless. Jon's repeated disavowal of the throne undercuts the claim that he killed to advance his own claim. A rule that forbids all action against an unstoppable atrocity until the next massacre begins would not protect liberty; it would leave people at the mercy of unaccountable force. | The objection mistakes a stated plan for an imminent attack. The agreed facts show announced intentions and a refusal of mercy, not an order to strike another city within hours or days. Jon did not show that every non-lethal way to delay, restrain, or publicly accuse her had been tried; he moved from one conversation to a knife in an empty room. If any feared ruler may be killed in secret by a private rival, then rulers are never judged in public and politics is replaced by the blade. |
| **Doubt** | Whether Daenerys was in fact about to order an immediate, unstoppable attack within hours, leaving no time for warning, restraint, or public process. If such imminence were established, the act might shift from private execution to necessary defense. | If there was genuinely time before any new attack, and people close to Daenerys could realistically have restrained or persuaded her over days or weeks without her striking first, then killing her was not necessary and the verdict would flip to NOT JUSTIFIED. A related flip would occur if Jon's motive was substantially personal fear for his sisters or advancement of his own claim rather than protection of others. | Whether Jon truly had no realistic way to delay or restrain Daenerys through words, public opposition, or withdrawal of support, and whether further mass killing was close enough to make lethal force necessary. If it turns out that his private access could have produced a genuine halt, or that she had no attack ready to execute, then the killing was not necessary and the verdict flips. |
| **Guesses, not evidence** | Universalizing Jon's private rule would permit anyone to execute perceived future threats without public process, ending lawful protection for everyone. (based on F1, F2, F4, F5, F6, F7)<br><br>At the moment Jon stabbed her, Daenerys was not launching an attack; she was speaking to him alone in the throne room. (based on F4, F6)<br><br>Some alternative short of killing—warning, public opposition, restraint, or withdrawal of support—was not conclusively impossible by the agreed facts, even if dangerous. (based on F5, F6, F7)<br><br>Killing her would leave Drogon, the Unsullied, and the Dothraki under no settled authority, risking revenge and succession war that private killing cannot lawfully settle. (based on F1, F3, F7) | More mass killing was likely if Daenerys kept power, though Jon could not know the exact place or time. (based on F1, F2, F4, F5)<br><br>Attempts to arrest, restrain, or publicly oppose her would likely fail and could cost lives, because her forces answered only to her and no institution could seize her. (based on F1, F2, F3, F5, F6)<br><br>Further appeals for mercy were unlikely to change her course after she had already refused Jon's direct request. (based on F4, F5)<br><br>Killing her risked revenge by the Unsullied/Dothraki, Drogon's retaliation, and a struggle over succession, but these risks were judged less immediate and less absolute than continued rule by a dragon-backed ruler who had already burned a surrendered city. (based on F1, F2, F4, F7)<br><br>Jon acted to prevent harm to others rather than to secure his own claim, and had no personal ambition to take the throne. (based on F5, F7) | Daenerys intended to carry out further massacres like King's Landing and had the means to do so. (based on F1, F2, F4)<br><br>No court or public body then present could lawfully seize, try, and enforce judgment against Daenerys because her armies and Drogon answered only to her. (based on F1, F2, F6)<br><br>Open opposition or withdrawal of Jon's support would likely not have stopped her and would likely have cost Jon his life or brought attack on those who sided with him. (based on F1, F3, F5)<br><br>Jon's private access might have been used for delay, further argument, or restraint short of killing, but he did not try it. (based on F5, F6, F7)<br><br>Killing her risked revenge by her armies, danger from Drogon, and a struggle over who rules, but those are political risks to be settled in public, not by a private execution. (based on F1, F7) |
