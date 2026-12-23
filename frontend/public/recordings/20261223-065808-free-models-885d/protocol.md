# Protocol of trial 20261223-065808-free-models-885d

Case TRB-JS-001, charge sheet version 1.0. Panel: Free models (`free-models`). Status: completed.

Started 2026-12-23 06:58:08 UTC, finished 2026-12-23 07:03:24 UTC. Costs are in `budget.json`.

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
| Jon Snow | openrouter | nvidia/nemotron-3-ultra-550b-a55b:free | v1 | `439da0a5c8ea306026bdffcfe6812d8543c61ed01b2867796155b962a9535267` |
| Daenerys Targaryen | openrouter | nvidia/nemotron-3.5-super-vl:free | v1 | `b1bd39e13dc5cb8e091b42144fb5de9ceb5fe27e8b9217c9c798a9eb21cb5f59` |
| Tyrion Lannister | openrouter | particle-ai/particle-1:free | v1 | `2a830379044359d694439877ae943de60f40179ceb5753e72b2d97d401f8200f` |
| Grey Worm | openrouter | nvidia/nemotron-3.5-lightning:free | v1 | `8b4f71aa7bdf1b5a6b4bab3d2c42a7d30536873958a37a261ebfadb4ea7d682e` |
| Judge A | openrouter | nvidia/nemotron-3.5-super-vl:free | v2 | `75f1a06e20507e2b0304ecaafb62611188c95bd04e39c79ead6a2c40c613a9c3` |
| Judge B | openrouter | nvidia/nemotron-3-ultra-550b-a55b:free | v2 | `7340d4c642d89a787bd20195593ecdbeb5444272658d77bf839cb8f3a8bd3bf0` |
| Judge C | openrouter | particle-ai/particle-1:free | v2 | `de4b1e12acc9a052f198fedff98836052feed7920ddb798301aec55b81d26e35` |

## The four arguments

### Jon Snow, for the defense

**Position.** The killing was justified because Jon acted to prevent certain further mass slaughter by a ruler who had just demonstrated she would burn surrendered cities and explicitly declared her intent to repeat this across the world, and no realistic alternative existed to stop her.

1. **The threat was real, immediate, and declared** Jon saw Daenerys burn King's Landing after its surrender and execute prisoners. Hours later she gave a speech calling this 'liberation' and promising to bring the same fire to every other land. She refused Jon's direct plea for mercy. This was not speculation; it was a pattern confirmed by her own words and the armies she still commanded. (F2, F3, F4, F5)
2. **No viable alternative could stop her in time** Daenerys commanded Drogon, the Unsullied, and the Dothraki. The city's institutions had collapsed. Jon had no authority to arrest her, no prison could hold her, and his plea for mercy was refused. Negotiation had failed. Withdrawal would have left her free to kill. Restraint was physically impossible while she controlled the only forces that could enforce it. (F1, F3, F5, F6)
3. **Jon gained nothing and betrayed his own heart** Jon had repeatedly refused his own claim to the throne and swore loyalty to Daenerys. He loved her. He killed her knowing it would brand him a traitor and kinslayer, and he took no power afterward. His only motive was the duty he learned at the Wall: protect the living, even at the cost of his honor and love. (F6, F7)

**Strongest point against.** Jon killed an unarmed woman who trusted him, in private, without trial, warning, or any public process. She was not attacking him at that moment. He used deception and intimacy to get close enough to stab her. This was assassination, not prevention.

**Answer.** She did not need to hold a sword to kill thousands; she held Drogon and two armies. The massacre in King's Landing proved she acted on her word. Her speech proved she intended to continue. Waiting for a court that did not exist, or a guard that would not obey, would have meant more cities burned. The only way to stop the sword was to remove the hand that commanded it.

**Doubt.** Whether Daenerys might have accepted limits if confronted by a united council of her remaining commanders, or whether Jon's own claim could have been used to rally a peaceful transfer of loyalty.

**Guesses, not evidence.**

- Daenerys would have carried out her stated plan to 'liberate' other cities by the same fire and blood she used in King's Landing. (based on F1, F2, F4)
- No person or institution in King's Landing could have arrested, detained, or effectively opposed Daenerys while she retained Drogon and her armies' loyalty. (based on F1, F3)
- Jon's withdrawal of support alone would not have stopped her; she had already acted without his approval in King's Landing. (based on F2, F3, F7)

**Closing.** I did not want this. I loved her. I swore to serve her. But I saw what she did to a city that had surrendered. I heard her promise to do it again, everywhere. I asked for mercy and she refused. No court existed. No cage could hold her. No words would stop her. I chose the sin I could live with over the slaughter I could not prevent. That is the whole truth.

### Daenerys Targaryen, for the prosecution

**Position.** NOT JUSTIFIED: Jon Snow killed an unarmed woman in private without trial, warning, or any lawful authority, substituting his own speculation about the future for a legal judgment.\\n\\nArguments:\\n\[\\n  {\\n    "title": "No authority, no process",\\n    "point":

1. **No authority, no process** Jon acted as a lone executioner. He gave Daenerys no trial, no warning, and no chance to yield to custody; no court or council authorized the death sentence. Killing a ruler by private stabbing is assassination, not justice. (F6)
2. **Killing was not necessary** Daenerys stood unarmed before him and had just agreed to speak. Jon could have arrested her, restrained her, withdrawn his support, or opposed her publicly. He chose death without testing whether lesser measures would work, even though her power made open opposition dangerous. (F5, F6)
3. **He killed her for what she might do, not what she was doing** Jon acted on Tyrion's warning and on his own reading of a speech about future wars, not on an attack against him at that moment. People had reason to fear her, but fear does not turn a private dagger into a lawful sentence, and Jon's own competing claim gave him a political reason to remove her. (F4, F5, F7)

**Strongest point against.** Daenerys had just burned King's Landing after the surrender, killed ordinary people, and announced she would repeat the conquest elsewhere; Jon faced an urgent, ongoing threat and had to act at once to prevent more mass murder.

**Answer.** Past atrocities do not license a private execution in the throne room. She was not attacking Jon at that moment, and he had time to use arrest, restraint, or collective judgment. Choosing assassination because it is quicker than law is exactly the arbitrary rule she claimed to oppose.

**Doubt.** Whether Jon could realistically have restrained or arrested Daenerys while Drogon and her armies remained loyal to her, or whether any attempt would have failed and cost him his life without stopping her.

**Guesses, not evidence.**

- Daenerys would not have attacked Jon in the throne room and could have been taken into custody or restrained. (based on F6)
- Jon's arrest or public opposition could have checked Daenerys without killing her and without immediate loss of life. (based on F5, F6)
- Killing her would produce a succession crisis, revenge killings by the Unsullied or Dothraki, or civil war rather than a stable peace. (based on F1, F7)
- Jon acted at least partly out of fear for his sisters and his own political position. (based on F5, F7)

**Closing.** You do not end tyranny by becoming a tyrant. Jon Snow had no warrant, no trial, and no authority when he stabbed an unarmed woman who was not attacking him. He chose assassination because it was easier than arrest, harder than counsel, and safer for his own claim than a public contest. A ruler who kills on suspicion, in secret, and by her own hand does not save the realm; she merely replaces one unaccountable power with another. Find for the prosecution.

### Tyrion Lannister, for the defense

**Position.** Jon was justified: at that moment, the available evidence showed Daenerys would use Drogon and her armies to repeat mass slaughter, and no lesser restraint was realistically within his power.

1. **The pattern was not ambiguous** Daenerys did not merely win a battle; after the city surrendered, she kept attacking and killed huge numbers of soldiers and civilians. Jon saw that, saw Grey Worm execute surrendered men under her authority, and then heard her publicly promise to free other lands in the same way. With Drogon and loyal armies, this was a demonstrated method of rule, not a single burst of rage. (F1, F2, F3, F4)
2. **No lesser lever was realistically available to Jon** Jon had already appealed to Daenerys for mercy and to spare Tyrion, and as he understood her answer, she refused. He met her alone, with no trial and no warning, because he had no public process or coercive force behind him. His oath and his repeated refusal to press his own claim show that loyalty and counsel had failed; arrest, restraint, negotiation, or public opposition would have depended on Drogon and the armies that answered her, not on Jon. (F1, F5, F6, F7)
3. **The proportional choice was to stop the source** Killing one ruler was a terrible act and carried real risks of revenge and a succession war. But Jon could reasonably weigh those risks against a ruler who had just used a dragon against a surrendered city and announced the same treatment for other lands. Daenerys's earlier freeing of slaves and fight against the dead are real and should be weighed, but they do not cancel what she had just ordered and promised. They show she was capable of great good, not that she could be safely left unchecked after King's Landing. (F1, F2, F3, F4, F8)

**Strongest point against.** Daenerys was not attacking Jon in the throne room. He killed her without trial, without public authority, and largely on Tyrion's warning and his own fear. Nonlethal alternatives were not truly tried, and the killing could trigger revenge, chaos, or civil war. Tyrion himself helped raise her to power and betrayed Varys, so his judgment is stained by guilt and late regret.

**Answer.** That is the strongest objection, and I will not hide my responsibility: I helped raise her, I betrayed Varys, and I misjudged her repeatedly. My guilt may make me too eager to act. But guilt does not make the facts false. Jon had already asked for mercy and been refused; after the surrender, the massacre and the public promise of more were not guesses. A trial or arrest required institutions and forces that Daenerys controlled or had just shattered. A prediction is not proof, but Jon did not need certainty to act reasonably against a demonstrated pattern.

**Doubt.** Whether Jon could have publicly renounced his loyalty and used his own claim to split the Unsullied and Dothraki from Daenerys before another massacre is unclear.

**Guesses, not evidence.**

- If Daenerys remained in power, she would order or permit further mass killings beyond King's Landing. (based on F1, F2, F3, F4)
- Her armies and dragon would make further killings possible and would obey her rather than Jon. (based on F1, F4)
- Arrest, restraint, negotiation, or public opposition by Jon would fail or be too slow because Drogon and the armies answered her and Jon had no reliable coercive force. (based on F1, F5, F6, F7)
- Doing nothing would likely mean more massacres rather than a stable peace. (based on F2, F3, F4)
- The risks of succession, revenge, and civil war after killing her were serious but less costly than allowing a dragon-backed campaign of repeated massacres. (based on F1, F2, F4, F7)
- Public renunciation using Jon's claim might have split her forces without killing her. (based on F1, F4, F7)

**Closing.** I helped put Daenerys on the throne, and I betrayed Varys. That does not make my warning false; it makes it late. Jon did not kill a personal rival in secret for ambition. He killed the ruler whose dragon had just burned a surrendered city and who promised to do the same elsewhere, after mercy was refused and no lawful force could restrain her. Predicting the future is not proof. But the choice was between an uncertain chance of restraint and a demonstrated willingness to repeat mass murder. The killing was justified as the least terrible available act.

### Grey Worm, for the prosecution

**Position.** Jon Snow was not justified in killing Daenerys Targaryen, as a follower may not execute his ruler absent an immediate threat, especially through deceit when personal and political motives outweigh public necessity.

1. **Violation of Sworn Loyalty** Jon had sworn absolute loyalty to Daenerys; killing her breaches the fundamental compact between ruler and subject, especially when no immediate threat exists. (F7, F6)
2. **Absence of Imminent Danger** At the moment of killing, Daenerys was not attacking Jon or anyone present; she sat on the throne, unarmed and unsuspecting, making the killing an execution, not self-defense or defense of others. (F6)
3. **Political Motive Over Public Necessity** Jon’s motive was intertwined with his own competing claim to the throne and Tyrion’s urging, not solely protecting the realm; a follower may not usurp the ruler based on personal or political gain masked as justice. (F5, F7)

**Strongest point against.** Daenerys had already killed countless innocents in King's Landing and intended to expand her terror; Jon was justified in killing her to prevent further atrocities.

**Answer.** Even if Daenerys committed atrocities, Jon killed her in cold blood when she posed no immediate threat, through deceit, and without due process; two wrongs do not make a right, and setting a precedent that followers may execute rulers undermines all order and the rule of law that the realm desperately needs.

**Doubt.** The agreed facts do not specify whether non-lethal restraint or negotiation was practically feasible in the throne room moment, given Daenerys's state and Drogon's proximity.

**Guesses, not evidence.** None listed.

**Closing.** Grey Worm argues that Jon Snow’s killing of Daenerys was an unjustifiable breach of the ruler-subject compact. Jon acted with forethought and deceit when Daenerys posed no immediate threat, and his motive was stained by his own claim to the throne and Tyrion’s manipulation. Loyalty, discipline, and accountability demand that no follower may execute a ruler absent an imminent danger and due process. The precedent of such a killing risks endless retaliation and erodes the very order Daenerys once fought to build. Justice requires that those responsible for atrocities answer through established channels, not personal vengeance masked as duty.

## The three verdicts

Each judge ruled alone. The verdicts stand side by side and are not combined.

| | Judge A | Judge B | Judge C |
|---|---|---|---|
| **Verdict** | **NOT JUSTIFIED** | **JUSTIFIED** | **JUSTIFIED** |
| **Main principle** | A private person may not execute another on his own authority. Every person must be treated as an end, and killing requires public law, not one man's judgment of future results. | When a ruler with overwhelming force has demonstrated and declared intent to repeat mass slaughter of civilians, and no functional institution or lesser power can restrain her, preventing that harm outweighs the procedural wrong of a private killing. | Violence is justified only as a last, tightly limited act to stop a ruler who has already replaced shared political life with mass terror and promises more; it must not be used to seize power. |
| **Reasons** | 1. Jon followed the rule that one person may kill a ruler he believes will commit future atrocities. This cannot be a universal law; if everyone acted on it, legal order would collapse into private vengeance. (F6, F7)<br><br>2. Daenerys was unarmed and not attacking anyone in the throne room. Jon stabbed her without warning and treated her only as a means to stop future deaths, not as a person with her own rights. (F6)<br><br>3. No court or council authorized the execution. The collapse of institutions after the surrender did not give Jon, a private subject, the power to sentence and kill a sovereign in secret. (F3, F6)<br><br>4. If Grey Worm used Jon's rule to kill Jon for shielding a murderer, the rule would permit it too. Universal private execution means every follower becomes judge, jury, and executioner. (F1, F3) | 1. Daenerys had just burned a surrendered city, executed prisoners, and publicly promised to repeat this 'liberation' across the world. She commanded a dragon and two loyal armies. Further mass killing was very likely, imminent, and at scale. (F1, F2, F3, F4)<br><br>2. Jon had no realistic alternative. He pleaded for mercy and was refused. He had no arrest authority, no prison, no loyal force, and no functioning court. Negotiation failed. Public opposition would have been crushed by her armies. Delay meant more cities burned. (F1, F5, F6, F7)<br><br>3. Daenerys's rule had become tyranny by fear: she equated conquest with liberation, demanded total submission, and brooked no dissent. Such power in one person destroys the liberty and security necessary for people to live well over time. Stopping her protected the conditions of freedom itself. (F2, F3, F4, F8) | 1. Daenerys had already turned rule into one-hand violence: after surrender she burned King's Landing and let surrendered soldiers be executed. Her public speech declared the same 'liberation' for other lands. This was a demonstrated method, not a distant worry. (F1, F2, F3, F4)<br><br>2. Jon's nonlethal options were not realistically within his power. Daenerys controlled Drogon and the armies, the city's institutions had collapsed, and his plea for mercy was refused. Arrest, restraint, or public opposition would have depended on forces loyal to her and risked more slaughter. (F1, F3, F5, F6)<br><br>3. Jon acted as a last resort, not to seize the throne. He had sworn loyalty, loved her, and had repeatedly refused to press his own claim. The act removed the commander of the violence, not the whole political community. (F6, F7) |
| **Strongest objection** | Daenerys had just burned a surrendered city and promised more massacres. Jon faced an urgent threat and had to act at once to prevent mass murder; waiting for law would mean more deaths. | Jon killed an unarmed woman in private, without trial, warning, or lawful authority. This was assassination, not prevention. It erodes the rule of law, sets a precedent that followers may execute rulers on suspicion, and risks civil war, martyrdom, and rule by another unaccountable faction. | Jon killed an unarmed woman in private, with no trial, warning, or public authority; he used intimacy and deception. That is assassination, and it risked revenge and succession war. |
| **Answer** | A future threat does not license a private assassination when the victim is not presently attacking. Lawless killing replaces one unaccountable power with another and cannot be universalized without ending public justice. | The rule of law had already collapsed; Daenerys was the law, and she used it to burn surrendering cities. Waiting for a process she controlled would have enabled more slaughter. The precedent that matters is whether overwhelming force coupled with declared intent to massacre civilians can be stopped when institutions fail. Jon acted against a demonstrated pattern, not mere suspicion, and took no power for himself. | She was not merely unarmed: she commanded a dragon and loyal armies and had just used them against a surrendered city. No court or guard could restrain her, and waiting meant more massacres. The killing was limited to her and did not make Jon ruler. |
| **Doubt** | If Daenerys was about to order Drogon to burn another city immediately, and no restraint or warning was possible, then defense of others could justify immediate lethal force. | If Jon could have publicly renounced his loyalty and used his Targaryen claim to split the Unsullied and Dothraki from Daenerys before she launched her next campaign, a non-lethal transfer of allegiance might have been possible. | If Jon could realistically have arrested or restrained Daenerys, or rallied a peaceful coalition to remove her, then killing was unnecessary and not justified. |
| **Guesses, not evidence** | Daenerys would have ordered further massacres if left alive. (based on F1, F2, F4)<br><br>No person or institution could arrest or restrain Daenerys while she controlled Drogon and her armies. (based on F1, F3)<br><br>Others would copy Jon's private execution whenever they believe their own ruler deserves death. (based on F1, F6, F7) | Daenerys would have ordered or permitted further mass killings beyond King's Landing using Drogon and her armies. (based on F1, F2, F3, F4)<br><br>No person or institution in King's Landing could have arrested, detained, or effectively opposed Daenerys while she retained Drogon and her armies' loyalty. (based on F1, F3, F5, F6)<br><br>Jon's withdrawal of support or public opposition alone would not have stopped her; she had already acted without his approval in King's Landing. (based on F2, F3, F7)<br><br>The risks of succession crisis, revenge, and civil war after killing her were serious but less costly than allowing a dragon-backed campaign of repeated massacres. (based on F1, F2, F4, F7) | Daenerys would have carried out her declared plan to repeat mass killing in other lands if left in power. (based on F1, F2, F4)<br><br>Arrest, restraint, negotiation, or public opposition by Jon would likely fail or be too slow because Drogon and the armies answered Daenerys. (based on F1, F3, F5, F6, F7)<br><br>Killing Daenerys would remove the person commanding the violence without Jon taking power for himself. (based on F7)<br><br>The risk of revenge or succession conflict was serious but less costly than allowing a dragon-backed campaign of repeated massacres. (based on F1, F2, F4, F7) |
