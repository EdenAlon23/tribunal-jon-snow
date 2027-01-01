/**
 * What AC-05 forbids in words: anything that counts the verdicts, sets them against each other or adds them up.
 * The site has to say that it does not do this, so its own sentences about it are allowed, each by name.
 */
const allowedSentences = [
  'If they disagree, the disagreement is the result.',
  'Three judges rule on it, each in a sealed chamber.',
  'Three rulings come in by three doors and are read out side by side.',
  'the two verdicts that are allowed.',
  'the record says that no verdict was recorded.',
  'Three separate verdicts',
  'The three rulings are never combined, not on this site and not in the files.',
  'the judges share its blind spots, and their agreement means little.',
];

/** Plain names of things. Allowed only when nothing is claimed about them, so "three judges found" is still caught. */
const allowedNames = ['three verdicts', 'three judges', 'three rulings'];

/** One judge without a ruling: the words alone, or after the name and school of that judge. With anything more they may be a claim. */
const oneMissing = /^\s*(?:Judge [A-C], \w+ and \w+:\s+)?No verdict (?:was recorded|yet)\s*$/;

const amount = String.raw`(?:\d+|one|two|three|both|all|most|half|more|none|neither|every|no)`;
const relations = [
  /\b(?:disagree\w*|agree(?:s|ing|ment)?)\b/i,
  /\b(?:judges?|they|rulings?|verdicts?|all|both|two|three)\s+(?:\w+\s+)?agreed\b/i, // but "agreed fact" is a name in the case
  /\bsplit\b/i,
  /\b(?:majority|minority|unanim\w+|consensus|concur\w*|dissent\w*|overall|tally|score|outvoted?)\b/i,
  /\b[0-3]\s*[-\u2010-\u2015:/]\s*[0-3]\b/,
  new RegExp(String.raw`\b${amount}\s+(?:of|out of|to|against|versus|vs\.?)\s+(?:the\s+)?(?:${amount}|judges?|verdicts?|rulings?)\b`, 'i'),
  new RegExp(String.raw`\b${amount}\s+(?:\w+\s+)?(?:judges?|verdicts?|rulings?)\b`, 'i'),
  /\bfinal (?:verdict|result|ruling)\b/i,
  /\b(?:tribunal|court|judges) (?:finds?|found|rules?d?|decides?d?)\b/i,
];

/** The phrases in a text that relate the verdicts to each other. Each line is judged by itself. */
export function relatesVerdicts(text: string): string[] {
  return text.split('\n').filter((line) => !oneMissing.test(line)).flatMap((line) => {
    let rest = line;
    for (const sentence of allowedSentences) rest = rest.replace(sentence, '');
    for (const name of allowedNames) rest = rest.replace(new RegExp(String.raw`(?<!\ball )\b${name}(?=\s*(?:$|[.,;:]))`, 'gi'), '');
    return relations.map((pattern) => pattern.exec(rest)?.[0]).filter((hit) => hit !== undefined).map((hit) => `"${hit}" in "${line.trim()}"`);
  });
}
