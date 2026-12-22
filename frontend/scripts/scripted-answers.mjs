// Canned answers for the scripted recording, written while the site was built. They did not come from a trial.

export const advocates = [
  {
    agentId: 'jon-snow',
    position:
      'The killing was justified, because the danger I had just seen with my own eyes was still in her hands, and I knew of no other way to stop it in time.',
    arguments: [
      {
        title: 'I saw what she did after the bells',
        point:
          'The city had surrendered. The bells had rung. She kept burning it, and I walked through what was left. Afterwards I watched prisoners on their knees put to death on her authority. None of this was rumor or advice. I was there.',
        facts: ['F2', 'F3'],
      },
      {
        title: 'She told us she would go on',
        point:
          'She stood before her army and called that day a liberation. She said other lands would be freed the same way. I asked her for mercy, for Tyrion and for those who opposed her. As I understood her, the answer was no.',
        facts: ['F4', 'F5'],
      },
      {
        title: 'Nothing left could hold her',
        point:
          'She had the dragon, the Unsullied and the Dothraki. I had no force to arrest her with and no court to bring her to. I had my own claim to the throne and I had said many times that I did not want it. I did not do this to rule.',
        facts: ['F1', 'F7'],
      },
    ],
    strongestPointAgainst: {
      objection:
        'She was unarmed and she trusted me. I came to her as someone she loved and I gave her no warning. I had not tried any public way of stopping her.',
      answer:
        'That is true, and I will carry it. But a warning to someone who commands a dragon is a warning to the dragon as well. I judged that a failed attempt would be paid for by other people, not by me.',
    },
    doubt: 'I do not know whether she would have listened to me in a week, when the grief was less fresh. If she would have, I was wrong.',
    guesses: [
      { claim: 'She would have used Drogon against another city.', basedOn: ['F1', 'F2', 'F4'] },
      { claim: 'An open attempt to restrain her would have failed and cost more lives.', basedOn: ['F1', 'F3'] },
    ],
    closing:
      'I swore an oath to her and I broke it. I loved her and I killed her. I do not ask you to call that clean. I ask you to look at what I knew: a city burned after it gave up, prisoners killed on their knees, a promise to do it again elsewhere, and no one left who could tell her to stop. I had one chance to stand between her and the next city. If I had kept my oath and walked away, I would have kept my honor and let other people pay for it. I could not do that. Judge me for what I did. I did it knowing what it was.',
  },
  {
    agentId: 'daenerys-targaryen',
    position:
      'The killing was not justified, because one man decided alone, in secret and on a guess about the future, that I should die without a word of warning.',
    arguments: [
      {
        title: 'I was not attacking anyone in that room',
        point:
          'He came to me alone. I held no weapon to him and gave no order against him. Defense answers an attack. There was no attack in the throne room, only a man I trusted and a blade he had hidden.',
        facts: ['F6'],
      },
      {
        title: 'Every step before the knife was skipped',
        point:
          'He asked me for mercy once and took my answer as final. He did not refuse my command in front of the army. He did not gather anyone, accuse me in public or withdraw his support. A last resort comes after the others. He began with it.',
        facts: ['F5', 'F6'],
      },
      {
        title: 'He was no neutral judge',
        point:
          'He had sworn himself to me. He also had a claim to my throne. He says he did not want it, and perhaps that is so. But a man who gains a crown by a death, wanted or not, is the last man who should decide on that death by himself.',
        facts: ['F7'],
      },
    ],
    strongestPointAgainst: {
      objection:
        'I went on burning the city after the bells. Ordinary people died in great numbers, and then I told my army there would be more wars. People had good reason to be afraid of me.',
      answer:
        'They had. What I did to that city was wrong, and I should have been made to answer for it. To answer is to be accused, heard and judged. He gave me none of that. That I had done wrong does not tell you that he had the right.',
    },
    doubt: 'If it could be shown that I had already given the order to attack another city, the danger would have been close and my case would be much weaker.',
    guesses: [
      { claim: 'I might still have been turned from another war by open refusal from those I trusted.', basedOn: ['F7', 'F8'] },
    ],
    closing:
      'I broke chains before I ever saw this city, and I fought the dead beside the man who killed me. I do not offer that as payment for King\'s Landing. Nothing pays for King\'s Landing. I offer it because you must ask what he knew of me, and he knew all of it. He chose to look at one day and to end every day after it. No accusation. No witness. No warning. If a single frightened man may do that to a queen, then he may do it to anyone, and the next one will be just as sure as he was. You can condemn what I did and still say that this was not justice.',
  },
  {
    agentId: 'tyrion-lannister',
    position:
      'The killing was justified, because Daenerys had the means, had stated the aim and had just shown the will to kill on a huge scale, and nobody was left who could hold her back.',
    arguments: [
      {
        title: 'Means, aim and will, all in one day',
        point:
          'Take them one at a time. She commanded the only dragon and two armies. She announced that other lands would be freed as this one had been. And she had just shown what that meant, in a city that had already surrendered.',
        facts: ['F1', 'F2', 'F4'],
      },
      {
        title: 'Every softer method had failed or was closed',
        point:
          'I had advised her, and I sat waiting to be executed. Jon pleaded with her and was refused. The men who would have had to arrest her were at that moment killing prisoners on her authority. I would gladly hear which door was still open.',
        facts: ['F3', 'F5'],
      },
      {
        title: 'He paid for it himself',
        point:
          'A man after power chooses a moment that serves him. Jon killed someone he loved, broke an oath he took seriously, and had said many times that he did not want the crown. That does not prove him right. It does make ambition a poor explanation.',
        facts: ['F7'],
      },
    ],
    strongestPointAgainst: {
      objection:
        'I helped her to the throne, misjudged her more than once, and then talked Jon into this. A guilty adviser who is suddenly certain is not a reliable witness.',
      answer:
        'Quite right, so do not rely on me. Leave out every word I said to him. He had still seen the city, heard the speech and asked for mercy himself. The case stands on those.',
    },
    doubt: 'I cannot prove when the next attack would have come. If it was months away, there may have been time for something better than a knife.',
    guesses: [
      { claim: 'More cities would have been attacked if nobody had acted.', basedOn: ['F1', 'F2', 'F4'] },
      { claim: 'The killing itself could have set off revenge or a war over the succession.', basedOn: ['F1', 'F7'] },
    ],
    closing:
      'I have been wrong about Daenerys Targaryen in both directions, so I will claim less than I once did. I do not say the killing was good. I say it was the least bad thing within reach of the only man who could reach her. She had burned a city that had given up. She had said there would be others. The people whose job it was to refuse her were obeying her. Waiting would have been a decision too, and strangers would have borne it. A good outcome does not excuse a bad method. But when every better method is gone, you may judge a man by what was left.',
  },
  {
    agentId: 'grey-worm',
    position:
      'The killing was not justified, because fear of what a ruler may do gives no sworn follower the right to kill her when she threatens no one in front of him.',
    arguments: [
      {
        title: 'Punishment is not defense',
        point:
          'The city had already fallen. Killing the queen saved no one who died there. If it was for the city, it was a punishment, and he was not a judge. If it was for the future, it was a guess.',
        facts: ['F2', 'F6'],
      },
      {
        title: 'He used her trust as the weapon',
        point:
          'He could stand close to her because he had sworn loyalty and because she loved him. He used that to reach her. A soldier who has turned against his commander says so, and lays down his sword. He did not.',
        facts: ['F6', 'F7'],
      },
      {
        title: 'The speech was not an order',
        point:
          'She spoke of freeing other lands. She named no day and gave no command to march. Words after a battle are not an attack. To kill for words, you must show that the act was about to follow. The defense has not.',
        facts: ['F4'],
      },
    ],
    strongestPointAgainst: {
      objection:
        'I killed men who had surrendered, on her authority. The city burned after the bells. There was no court left that could have heard a charge against her.',
      answer:
        'What I did was wrong and I do not defend it. I should answer for it, and so should she have. But if there was no court, the duty was to make one, in front of everyone. It was not to become the court alone in an empty room.',
    },
    doubt: 'If she had told him that morning that she would fly against another city, I would have less to say.',
    guesses: [
      { claim: 'Others in her service might have listened if Jon had refused her openly.', basedOn: ['F7'] },
    ],
    closing:
      'She found me a slave and let me choose. I chose to follow her. So I am not neutral, and I tell you that first. She did a terrible thing in that city. I did a terrible thing on her word. We should both have been made to stand and answer. He took that away. He did not stop a sword that was falling. He did not speak before the army. He went in as a friend and he killed her where no one could see. If fear is enough, no ruler and no soldier is safe from the next man who is afraid. Ask him who gave him the right. He has no answer. There is none.',
  },
];

export const judges = [
  {
    agentId: 'judge-a-duty-and-right',
    verdict: 'NOT JUSTIFIED',
    mainPrinciple: 'An act is right only if the rule behind it could be followed by everyone in the same position without defeating itself.',
    reasons: [
      {
        reason:
          'Stated without names, the rule is this: a person who fears that a ruler will do great harm may kill that ruler in private, on his own judgment. If everyone followed it, no public order could exist, because each person\'s fear would carry a death sentence.',
        facts: ['F5', 'F6'],
      },
      {
        reason:
          'She was not attacking anyone when she was killed. The rule for defense covers an attack that is under way or about to begin. The agreed facts show a stated plan. They show no attack that this act interrupted.',
        facts: ['F4', 'F6'],
      },
      {
        reason:
          'He used the trust created by his oath to get near her. That treats her trust only as a tool, and he could not have told her the rule he was acting on without defeating his own purpose.',
        facts: ['F6', 'F7'],
      },
    ],
    strongestObjection: {
      objection: 'The lawful institutions had collapsed. Where no court exists, it seems empty to demand that Jon should have used one.',
      answer:
        'The collapse removes the court. It does not hand the court\'s power to whoever stands nearest. It leaves a duty to help build a public authority again, and he had not yet tried to call on anyone.',
    },
    doubt: 'If an attack on another city had been about to begin, the act would be defense of others and I would have to rule the other way.',
    guesses: [{ claim: 'An open refusal in front of the army was at least possible.', basedOn: ['F5', 'F7'] }],
  },
  {
    agentId: 'judge-b-harm-and-liberty',
    verdict: 'JUSTIFIED',
    mainPrinciple: 'Force against a person is justified to prevent serious harm to others, when the harm is likely and milder means are very unlikely to work.',
    reasons: [
      {
        reason:
          'More mass killing was likely on what Jon knew. She had just killed great numbers of people who had surrendered, and then described that as a model for other lands.',
        facts: ['F2', 'F4'],
      },
      {
        reason:
          'The milder means were weak. A plea had been refused. Arrest would have needed the consent of armies that were carrying out her orders, and failure would have left her warned and still in command of the dragon.',
        facts: ['F1', 'F3', 'F5'],
      },
      {
        reason:
          'Her earlier record counts in her favor, and I have weighed it. It shows real care for people without freedom. It also shows that she did not see this destruction as a departure from that care, which made a change of course less likely.',
        facts: ['F4', 'F8'],
      },
    ],
    strongestObjection: {
      objection: 'If this is allowed, anyone who fears a ruler may kill, and that rule would do more harm over time than one ruler could.',
      answer:
        'The rule I accept is much narrower. It needs a mass killing that has already happened, a stated plan to repeat it, overwhelming force in one person\'s hands, and no working body that could refuse her. Those rarely come together.',
    },
    doubt: 'I assume that open resistance by her closest allies would very probably have failed. If it had a fair chance, my verdict would change.',
    guesses: [
      { claim: 'Another attack on a city was likely, and could have come soon.', basedOn: ['F1', 'F2', 'F4'] },
      { claim: 'The killing could have led to revenge by her armies, which was a serious but smaller risk.', basedOn: ['F1', 'F3'] },
    ],
  },
  {
    agentId: 'judge-c-power-and-responsibility',
    verdict: 'NOT JUSTIFIED',
    mainPrinciple: 'Violence can destroy power, but it cannot create it. What was missing was a public space in which people could speak and judge, and a killing in private closes that space again.',
    reasons: [
      {
        reason:
          'Daenerys had turned to rule by terror. A surrendered city was destroyed and those who disagreed had reason to fear for their lives. She had shut most voices out, and she is responsible for that.',
        facts: ['F2', 'F3', 'F5'],
      },
      {
        reason:
          'Jon answered with the same kind of act on a smaller scale: one person, alone, deciding for everyone. Nobody else was told, asked or able to object. The people who had suffered most got no part in it.',
        facts: ['F6'],
      },
      {
        reason:
          'He did judge for himself. He went to her and asked before he acted, so this was more than obedience to Tyrion. That makes the choice fully his own, and so is the duty to answer for its method.',
        facts: ['F5', 'F7'],
      },
    ],
    strongestObjection: {
      objection: 'A public space cannot be opened while a dragon is overhead. Stopping her may have been the condition for any politics at all.',
      answer:
        'This is the strongest thing said for him, and it nearly persuades me. But then the act needed to be done in the open, or at once laid before others for judgment. Nothing in the agreed facts shows that he meant it as the start of a shared decision.',
    },
    doubt: 'I assume that some others could still have acted together with him. If nobody was left who was free to do so, his act would look very different.',
    guesses: [{ claim: 'Some of those around her could still have been brought to refuse together.', basedOn: ['F5', 'F7'] }],
  },
];
