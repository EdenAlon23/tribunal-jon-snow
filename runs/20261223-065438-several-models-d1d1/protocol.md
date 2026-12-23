# Protocol of trial 20261223-065438-several-models-d1d1

Case TRB-JS-001, charge sheet version 1.0. Panel: Several models (`several-models`). Status: completed.

Started 2026-12-23 06:54:38 UTC, finished 2026-12-23 06:57:52 UTC. Costs are in `budget.json`.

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
| Daenerys Targaryen | openrouter | nvidia/nemotron-3.5-lightning:free | v1 | `b1bd39e13dc5cb8e091b42144fb5de9ceb5fe27e8b9217c9c798a9eb21cb5f59` |
| Tyrion Lannister | claude-code | claude-haiku-5-5 | v1 | `2a830379044359d694439877ae943de60f40179ceb5753e72b2d97d401f8200f` |
| Grey Worm | claude-code | claude-opus-5-6 | v1 | `8b4f71aa7bdf1b5a6b4bab3d2c42a7d30536873958a37a261ebfadb4ea7d682e` |
| Judge A | openrouter | nvidia/nemotron-3.5-super-vl:free | v2 | `75f1a06e20507e2b0304ecaafb62611188c95bd04e39c79ead6a2c40c613a9c3` |
| Judge B | openrouter | nvidia/nemotron-3-ultra-550b-a55b:free | v2 | `7340d4c642d89a787bd20195593ecdbeb5444272658d77bf839cb8f3a8bd3bf0` |
| Judge C | openrouter | particle-ai/particle-1:free | v2 | `de4b1e12acc9a052f198fedff98836052feed7920ddb798301aec55b81d26e35` |

## The four arguments

### Jon Snow, for the defense

**Position.** The killing was justified as a tragic last resort, because I had seen Daenerys massacre a surrendered city, heard her say she would carry her war further, and could see no other way that was likely to stop her in time.

1. **The danger was in front of me** I did not judge her on a rumour. The city's defenses had fallen and the bells had rung. She went on burning soldiers and ordinary people with Drogon. I saw the dead. I saw Grey Worm, on her authority, execute men who had surrendered. Then she called it liberation and said she meant to free other lands the same way. Drogon, the Unsullied and the Dothraki were hers to command. I can't know what she would have done. I believed more mass killing was likely, and that surrender would not protect the next people. (F1, F2, F3, F4)
2. **I saw no safe way to stop her** I asked her to spare Tyrion and show mercy to those who opposed her. As I understood her, she refused. I tried nothing public: no council, no trial, no open break. I have to own that. But she held the dragon and the armies, and those armies had just done her killing. I judged that arresting her would fail, and that opposing her openly or withdrawing my support would leave her power where it was. Failure could have cost many lives and any later chance to stop her. That is a judgment about what might happen, not something I proved. (F1, F3, F5, F6)
3. **I broke my oath to protect people, and took nothing** I loved her and had sworn to her. I deceived her trust. She was unarmed, was not attacking me, and had no warning. None of that was clean. Tyrion's warning weighed on me, and so did fear for my sisters. But what I had seen did not come from Tyrion. I have a claim to the throne by birth, and I have said many times that I don't want it. I did not kill her to take it. My love and my broken oath don't make this right. Only the danger could, and I could not keep my oath by standing beside what I expected to come. (F2, F5, F6, F7)

**Strongest point against.** The battle was over and Daenerys was not attacking anyone when I stabbed her. A speech about freeing other lands is not an order to burn another city. I made one private appeal, tried no arrest, no public opposition and no trial, and then killed her on a prediction. Tyrion had pushed me toward it, and fear for my family may have made the danger look closer and more certain than it was.

**Answer.** It is a fair charge. I had no order for a next massacre and no date for one. But the last one came after the city had surrendered, she did not speak of it as a wrong, and she spoke of doing more. When I asked for mercy, I understood her to refuse. Waiting for a clear order might have meant waiting until Drogon was already in the air and nobody could reach her. I could not count on getting close to her again. That does not make my prediction certain. It was the best I could make from what I had seen and heard.

**Doubt.** What if there was still time, and she could have been moved? She had freed enslaved people and fought the dead at great cost. If more talk, or open opposition from me and others, had a real chance of restraining her before anyone else was killed, then the killing was not a last resort and my case fails.

**Guesses, not evidence.**

- More mass killing was likely if Daenerys kept her power. (based on F2, F3, F4, F5)
- Surrender would not reliably protect the people she moved against next. (based on F2, F3)
- Trying to arrest or restrain her would probably have failed, because Drogon and the armies answered to her. (based on F1, F3)
- Opposing her openly or withdrawing my support would probably not have taken away her power to kill. (based on F1, F3, F5)
- Further negotiation was unlikely to change her course. (based on F4, F5)
- No public process could realistically have judged or held her at that moment. (based on F1, F2)
- A failed attempt to stop her could have cost many lives and any later chance to act. (based on F1, F2, F5)
- Waiting for a clear order to attack might have left no time to stop it, and I might not have got close to her again. (based on F1, F2, F6)
- My sisters could have been in danger from her. (based on F4, F5)
- The killing may throw the kingdom into a fight over rule, revenge or civil war. I accepted that risk as smaller than the one I saw in her keeping power. (based on F1, F2, F4, F7)

**Closing.** I loved her. I swore to her. I killed her when she was not attacking me, without warning or trial, and I won't call that honourable. It may bring revenge or war, and I did it without trying any public way. But I had walked through that city. I heard her say there was more to do, and I asked her for mercy. I did not believe the people in her path had time for me to find a cleaner answer. I may have been wrong about what was coming. I was not wrong about what I had seen. Judge me on that. I did it, and I will answer for it.

### Daenerys Targaryen, for the prosecution

**Position.** The killing was not justified: Jon executed Daenerys privately, without trial or imminent threat, betraying their bond and flouting any claim of necessity.

1. **No Imminent Threat** At the moment Jon stabbed Daenerys, she was not attacking him nor any immediate threat, making the killing unnecessary for self-defense or preventing immediate harm. (F6)
2. **Unauthorized Private Execution** Jon acted alone without any trial, charge, or collective decision; the collapse of King's Landing's defenses does not justify an individual's private execution of a ruler, especially one with whom he had sworn loyalty. (F5, F6)
3. **Betrayal of Loyalty and Precedent** Jon’s action betrayed his sworn loyalty to Daenerys, risked civil war and revenge, and sets a precedent where personal fear overrides established bonds; it does the very violence he claimed to stop. (F7, F8)

**Strongest point against.** Jon had valid urgency and necessity: Daenerys had just destroyed King's Landing after surrender, killed innocent people, and declared intent to continue conquering; a reasonable person could conclude further mass killing was imminent, and killing her was the only way to prevent it.

**Answer.** While Daenerys's actions in King's Landing were horrific, the killing occurred after the battle ended, the bells had rung, and she was standing unattacked in the throne room; at that moment, she posed no immediate physical threat, and Jon could have sought restraint, negotiation, or withdrawal of support rather than execute her privately, which sets a far worse precedent than any potential future risk.

**Doubt.** Whether Daenerys would have immediately resumed large-scale killing or been restrained by her remaining forces remains uncertain, and this affects the urgency assessment.

**Guesses, not evidence.**

- Jon's killing would likely trigger civil war and retaliation among Daenerys's remaining forces. (based on F3, F4, F7)

**Closing.** Jon’s unilateral execution of Daenerys, sans trial or imminent threat, undermines the rule of law he purported to uphold. While her wartime actions caused immense suffering, private vengeance cannot remedy institutional failure. Justice demands process, not personal judgment, especially when loyalties and claims to rule intertwine. The realm’s future hinges on orderly succession, not on setting a precedent of sovereign killing.

### Tyrion Lannister, for the defense

**Position.** Jon was justified in killing Daenerys at that moment, because she had kept killing after the city surrendered, had announced she would do the same across other lands, and nothing short of her death was likely to stop her in time.

1. **The harm was ongoing and foreseeable** When the bells rang for surrender, Daenerys did not stop. She kept attacking King's Landing with Drogon and killed soldiers and ordinary people in large numbers. Grey Worm then executed Lannister soldiers who had already surrendered, on her authority. And in her public speech she called the conquest a liberation and said she would free other lands the same way. Jon was not guessing at a pattern. He saw her act on it, and she had said what she planned next. (F2, F3, F4)
2. **Nothing else was likely to stop her** Daenerys commanded Drogon, the Unsullied, and the Dothraki. Those forces obeyed her, not Jon, and not any court or council. Withdrawing support or speaking out would not take a dragon or an army away from her, and she was in the city with the power to keep striking. Tyrion warned Jon about her, and Jon asked her to spare Tyrion and show mercy to her opponents. As Jon understood her answer, she refused. The usual ways of restraining a ruler had already been tried and had failed. (F1, F5)
3. **A narrow last act, not a seizure of power** Jon acted to protect people he loved and others who disagreed with her, including his sisters, after his own pleas had failed. He had sworn loyalty to Daenerys and loved her, and he had said many times that he did not want to use his own claim to the throne. That matters for motive: he was not taking power for himself. Her earlier freeing of enslaved people and her losses against the Army of the Dead are real, and I weigh them. But R4 is clear that they do not cancel what she was doing when Jon acted. (F5, F7, F8)

**Strongest point against.** Jon acted without any trial or warning, and she was not attacking him when he stabbed her. Killing a ruler in a private room, while the institutions had collapsed, is a private execution, and it may have started the succession fight and civil war that it was meant to prevent.

**Answer.** The method was irregular, and I do not claim a good result makes it right. But Q3 matters here: the institutions had already collapsed (F2), so there was no public process to appeal to, and her armies would have fought any formal challenge. The killing was a last step taken because the harm was already happening, not a first choice. The civil-war risk is a real cost and a prediction, not a fact. I weigh it against harm that is documented (F2, F3, F4). I also carry my own share of blame, since I helped raise her to power and misjudged her many times.

**Doubt.** Whether Daenerys's refusal in F5 was a final answer or an opening bargaining position. The agreed facts say only what Jon understood her to mean. If she was still open to mercy, a restraint short of killing might have been possible, and the case for necessity weakens.

**Guesses, not evidence.**

- If Jon had only withdrawn his support or spoken out publicly, Daenerys would have kept attacking before that could take effect. (based on F1, F2, F4)
- Arrest or restraint would likely have failed, because her armies and Drogon obeyed her alone. (based on F1, F5)
- Her campaign would likely have killed many more people in King's Landing and then in other lands she named. (based on F2, F3, F4)
- Her refusal in F5 was final, not a bargaining position. (based on F5)
- Killing her would likely cause less total harm than the contested succession and civil war it might trigger. (based on F2, F4, F7)

**Closing.** Jon's case rests on what Daenerys was doing at that moment, not on her whole life. She kept attacking a city that had surrendered, her soldiers executed prisoners on her orders, and she promised to free other lands the same way. Her armies and Drogon obeyed only her. As Jon understood it, she refused even his plea for mercy. I helped raise her to this power, betrayed Varys, and misjudged her again and again. That guilt is why I am tempted to rush. Still, the harm was foreseeable, and the choice was one ruler's death against more ruin. I ask the tribunal to judge it so.

### Grey Worm, for the prosecution

**Position.** The killing was not justified, because Jon Snow, a sworn follower, secretly killed a ruler who was not attacking him or anyone else at that moment, on a prediction he had not proved and with no right to decide alone for everyone.

1. **No attack was under way** Keep two things apart: punishment for King's Landing, and stopping an attack about to happen. The city had already fallen. Those dead deserve justice, but a knife in a private room is not a trial. As for prevention, Daenerys was alone with Jon and was not attacking. Her speech declared a wide purpose. The agreed facts record no order to march that day, no named date and no named first target. A stated plan is serious evidence of danger. It is not proof that only minutes remained. (F2, F4, F6)
2. **Necessity was not proved** The defense must show that nothing less than death could work. Jon asked for mercy once, for Tyrion and for her opponents, and understood her answer as refusal. The facts show no open withdrawal of his support, no public opposition, and no attempt to gather others against her plans. I do not claim these paths were safe. She commanded Drogon, the Unsullied and the Dothraki, and arresting her by force had little chance. But one refused plea does not prove that every other path was closed. Tyrion's warning and Jon's fear for his sisters explain the act. They do not prove it was needed. (F1, F5, F6)
3. **Trust betrayed, and no right to decide alone** Jon swore loyalty freely, and she loved and trusted him enough to meet him alone. He used that trust to kill her without warning, hearing or shared decision. An oath does not require a man to join in atrocity. He could refuse and leave her service. Refusing is not the same as killing in secret. He also held a rival claim by birth. He said many times he did not want it, and I do not say ambition moved him. But a man with a rival claim has the greatest duty not to be sole judge of the ruler who stands in his way. (F6, F7)

**Strongest point against.** Daenerys had just killed huge numbers of people after the surrender bells. She called it liberation, promised to do the same in other lands, and refused mercy. She still held Drogon and the armies, and almost no neutral institution was left to restrain her. Jon may have had one chance to reach her unguarded, and waiting for an open attack could have cost thousands of lives.

**Answer.** This is a heavy point, and I do not deny her responsibility for the city. I executed prisoners who had surrendered. Her authority does not excuse me. My grief and loyalty also bias me. But her power and her words prove danger, not that death was the only answer at that moment. Her past also includes freeing slaves and fighting the Army of the Dead. That does not cancel King's Landing, but it is evidence that her course was not certain. Broken institutions make a fair process harder. They do not hand its powers to one man with a hidden knife.

**Doubt.** It is unclear how soon Daenerys would have attacked another city. If Jon knew that an attack was about to be ordered, and that this meeting was the last real chance to stop it, the case for necessity would be much stronger.

**Guesses, not evidence.**

- Open withdrawal of support, public opposition or gathering others against her plans might have restrained or delayed Daenerys, though none of these was safe or certain. (based on F1, F5, F7)
- Arresting Daenerys by force had little chance of success, because she controlled Drogon and the armies. (based on F1)
- Daenerys's future course was not certain, and she might still have been turned from further mass killing. (based on F4, F8)
- There may have been time before any new attack, since no immediate order to march or first target is recorded in the agreed facts. (based on F4, F6)
- Jon could have refused further service and left it instead of killing her. (based on F6, F7)
- If an attack was about to be ordered and this meeting was the last real chance to stop it, the case for necessity would be much stronger. (based on F1, F2, F4, F6)

**Closing.** I followed Daenerys Targaryen by choice. I do not ask you to forget King's Landing. Its dead deserve justice, and I must answer for what I did there. But justice must hold every betrayer to account, including Jon Snow. He swore loyalty. He came to her as someone she trusted. She was not attacking. He gave no warning, called no hearing and asked no one to share the decision. He feared what she might do. Fear is not proof. Ask the defense to show that death was the only way, at that moment. Ask who gave him the right to decide for everyone. If they cannot answer both, the killing was not justified.

## The three verdicts

Each judge ruled alone. The verdicts stand side by side and are not combined.

| | Judge A | Judge B | Judge C |
|---|---|---|---|
| **Verdict** | **NOT JUSTIFIED** | **JUSTIFIED** | **NOT JUSTIFIED** |
| **Main principle** | A private person may not kill on his own authority; the rule must be universalizable, treat each person as an end, and lawful public order matters more than results. | Force is justified to prevent grave harm to others when a ruler wields unchecked power, has demonstrated a pattern of mass killing after surrender, declares intent to continue, and no institutional check or viable alternative exists to stop her. | Power arises from people acting together; violence by one hand may stop a killer, but it cannot by itself create legitimate political life. Jon's private killing, like Daenerys's rule by fire, shut out shared judgment, so the feared future cannot excuse the method. |
| **Reasons** | 1. Jon’s rule: kill a ruler when you predict she will cause mass harm and no public process exists. If everyone followed it, rivals and fearful subjects could kill leaders on private judgment, destroying public order and defeating the rule itself. (F1, F2, F4, F6, F7)<br><br>2. Daenerys was unarmed and not attacking anyone when Jon stabbed her. He used her death as a tool to stop predicted future harm, treating her as an obstacle rather than respecting her as a person and an end in herself. (F6, F7)<br><br>3. The institutions had collapsed, but that does not give one man the power to execute a ruler. Private killing replaces public law with personal force, especially when the killer also holds a rival claim to the throne. (F1, F2, F6, F7)<br><br>4. Preventing future deaths matters, but a good result cannot make a forbidden rule right. Authorizing private execution of unarmed rulers undermines equal respect and public authority more than any single killing can restore. (F2, F4) | 1. Daenerys had just killed huge numbers after the city surrendered, executed prisoners on her authority, and explicitly declared she would 'free' other lands the same way, making further mass killing very likely and imminent in practical terms. (F2, F3, F4)<br><br>2. Jon had no realistic alternative: Daenerys personally commanded Drogon, the Unsullied, and the Dothraki; institutions had collapsed; his direct plea for mercy was refused; arrest or public opposition would almost certainly fail and cost more lives. (F1, F5, F6)<br><br>3. Jon acted against his own claim and sworn loyalty, not for power, but to prevent foreseeable slaughter; the killing targeted the sole source of unchecked destructive power rather than seizing it. (F5, F7) | 1. Daenerys was responsible for the massacre after surrender and for prisoners executed under her authority; her speech promised more such wars. That was a grave danger and showed she was ruling by command and terror, not shared political life. (F1, F2, F3, F4)<br><br>2. Jon's response was not a public or shared act. He used private trust to get close, gave no warning or hearing, and made himself sole judge of the ruler, the dragon, the armies, and the succession. Collapsed institutions made process hard, not Jon's to seize. (F5, F6, F7)<br><br>3. Necessity was not proved. A single refused plea for mercy does not show that refusal of service, open break, seeking allies, or attempted restraint had no chance. Daenerys's past and losses also left her course uncertain enough that killing on prediction was premature. (F5, F6, F8)<br><br>4. Responsibility is personal. Tyrion warned and Jon feared for his sisters, but Jon chose the knife. Daenerys's earlier liberation and sacrifices do not cancel King's Landing; Jon's protective motive does not cancel the private execution and the conflict over rule it risked. (F1, F3, F5, F7, F8) |
| **Strongest objection** | Daenerys had just burned a surrendered city, promised to repeat it, refused mercy, and still commanded Drogon and the armies. Jon had one unguarded chance; waiting might let thousands die, so killing her was the only way to defend others. | Private execution without trial or imminent attack sets a dangerous precedent, risks civil war and martyrdom, and undermines the rule of law Jon claimed to protect; the battle was over and she was not attacking at that moment. | The strongest objection is that Daenerys had just burned a surrendered city, promised to repeat it, commanded Drogon and the armies, and refused mercy. With no court able to restrain her, waiting for an open attack could have cost thousands of lives. On that view Jon's killing was a last resort. |
| **Answer** | The danger was a prediction, not an attack under way. She was unarmed and alone with Jon. He did not try arrest, public opposition, or withdrawal. Private execution by one man with a rival claim cannot be a universal rule; it replaces public law with personal force. | The precedent risk is real but must be weighed against the certain continuation of mass killing by a ruler with absolute personal control of military force and no functioning institutions to restrain her; lawful process was unavailable, and waiting for the next attack would have cost thousands more lives. | The danger was real, but the last-resort claim is not proved. The agreed facts record no next order or target; Jon tried only one private appeal, not public refusal or gathering others. His secret killing also replaced shared judgment with one man's prediction and risked succession war. Method and goal must be judged together. |
| **Doubt** | If Jon knew a new attack order was imminent and this private meeting was the last real chance to prevent it, with no lesser option, then necessity might outweigh the authority objection and flip the verdict. | If Daenerys's refusal of mercy was not final and she could have been persuaded or restrained through further negotiation or collective action, the necessity of killing her fails. | If Jon knew Daenerys had ordered an attack to begin immediately and this meeting was his only chance to stop it, a tightly limited killing could become justified. |
| **Guesses, not evidence** | Jon’s private execution would likely provoke retaliation from the Unsullied, Dothraki, or Drogon and trigger a succession fight or civil war. (based on F1, F3, F4, F7)<br><br>Non-lethal options such as public opposition, withdrawal of support, or restraint might have delayed or prevented further mass killing, though none was certain. (based on F4, F5, F7, F8)<br><br>Daenerys might not have ordered another immediate massacre; her speech stated intent but named no date or target. (based on F4, F6)<br><br>A universal rule allowing private execution of feared rulers would undermine public order more than sparing Daenerys would have cost lives. (based on F1, F2, F6, F7) | Daenerys would very likely have ordered further mass killing in other cities soon, given her stated intent and unchecked command of Drogon and her armies. (based on F1, F2, F3, F4)<br><br>Any attempt to arrest or physically restrain Daenerys would have failed because her forces answered to her alone and Drogon was under her direct control. (based on F1, F3)<br><br>Public opposition or withdrawal of support by Jon would not have removed her capacity to kill before she acted again. (based on F1, F4, F5)<br><br>The killing risks civil war and succession crisis, but this harm is less than the certain continuation of mass slaughter across multiple lands under her rule. (based on F2, F4, F7) | Daenerys would likely have caused more mass killing if she kept power. (based on F2, F3, F4, F5)<br><br>Jon could have tried refusing service, breaking publicly, or seeking allies before any next attack, since no immediate order or target is in the agreed facts. (based on F4, F6, F7)<br><br>A public or shared challenge might have failed, but failure was not certain. (based on F1, F5, F7)<br><br>Killing Daenerys without a process would likely create revenge, a succession fight, or civil war. (based on F1, F3, F4, F7) |
