// Writes the scripted recording and the static case and panel files until `tribunal export` replaces them.
// Run from frontend/: npm run recording:scripted
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { advocates, judges } from './scripted-answers.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const out = join(repo, 'frontend/public/recordings');
const id = 'scripted-2026-12-22';
const startedAt = Date.parse('2026-12-22T09:00:00Z');

const chargeSheet = JSON.parse(readFileSync(join(repo, 'case/TRB-JS-001/charge-sheet.json'), 'utf8'));
const panels = ['scripted', 'one-model'].map((name) => ({
  ...JSON.parse(readFileSync(join(repo, `config/panels/${name}.json`), 'utf8')),
  usable: false, // no server stands behind a static file
}));
const panel = panels[0];

const agents = [...advocates, ...judges].map(({ agentId }) => {
  const folder = agentId.startsWith('judge-') ? 'judges' : 'advocates';
  const file = readFileSync(join(repo, 'prompts', folder, agentId, 'v1.md'));
  const [, head, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(file.toString('utf8'));
  const field = (key) => new RegExp(`^${key}: "?(.*?)"?$`, 'm').exec(head)?.[1] ?? null;
  return {
    id: agentId,
    role: field('role'),
    side: field('side'),
    name: field('name'),
    tagline: field('tagline'),
    promptVersion: Number(field('version')),
    promptSha256: createHash('sha256').update(file).digest('hex'),
    promptText: body.trim(),
  };
});
const agent = (agentId) => agents.find((a) => a.id === agentId);
const short = (agentId) => agent(agentId).name.split(':')[0];

// Token counts are estimated from the length of the texts, so the ledger has something to show.
const tokens = (value) => Math.round((typeof value === 'string' ? value : JSON.stringify(value)).length / 4);
const sheetTokens = tokens(chargeSheet);

const events = [];
const calls = [];
const emit = (atMs, type, rest) =>
  events.push({
    seq: 0, atMs, type, agentId: null, round: null, attempt: null, message: '', argument: null, ruling: null, status: null, ...rest,
  });

function call(agentId, attempt, start, durationMs, inputTokens, answer, refused) {
  calls.push({
    id: `${agentId}-${attempt}`, agentId, attempt, provider: 'scripted', requestedModel: 'scripted', servedModel: 'scripted',
    startedAt: new Date(startedAt + start).toISOString(), durationMs,
    inputTokens, cachedInputTokens: 0, outputTokens: tokens(answer), costUsd: 0, costSource: 'none',
    outcome: refused ? 'rejected' : 'accepted', detail: refused ?? null,
  });
}

emit(0, 'trial.started', { message: 'The trial has started. The charge sheet is complete.' });
emit(200, 'round.started', { round: 1, message: 'Round one: four advocates write their arguments, each alone.' });

const advocateTimes = [21400, 25800, 28900, 18600];
advocates.forEach((argument, i) => {
  const { agentId } = argument;
  const start = 300 + i * 100;
  const input = sheetTokens + tokens(agent(agentId).promptText);
  emit(start, 'agent.started', { agentId, round: 1, attempt: 1, message: `${short(agentId)} is reading the charge sheet and writing an argument.` });
  emit(start + advocateTimes[i], 'agent.completed', { agentId, round: 1, attempt: 1, argument, message: `${short(agentId)}'s argument is complete and was accepted.` });
  call(agentId, 1, start, advocateTimes[i], input, argument);
});

const roundTwo = 30200;
emit(roundTwo, 'round.started', { round: 2, message: 'Round two: the same four arguments go to each of the three judges.' });
const judgeTimes = [27300, 31500, 24800];
const refusal = 'The verdict field said more than one of the two allowed verdicts.';
judges.forEach((ruling, i) => {
  const { agentId } = ruling;
  const start = roundTwo + 100 + i * 100;
  const input = sheetTokens + tokens(advocates) + tokens(agent(agentId).promptText);
  const name = short(agentId);
  const reading = `${name} is reading the four arguments.`;
  emit(start, 'agent.started', { agentId, round: 2, attempt: 1, message: reading });
  let begin = start;
  let attempt = 1;
  if (i === 2) {
    const wasted = 19600;
    emit(start + wasted, 'agent.rejected', { agentId, round: 2, attempt: 1, message: `${name}'s answer was refused and will be asked for again. ${refusal}` });
    call(agentId, 1, start, wasted, input, 'x'.repeat(2400), refusal);
    begin = start + wasted + 100;
    attempt = 2;
    emit(begin, 'agent.started', { agentId, round: 2, attempt, message: `${name} is starting again from the beginning.` });
  }
  emit(begin + judgeTimes[i], 'agent.completed', { agentId, round: 2, attempt, ruling, message: `${name} has ruled: ${ruling.verdict}.` });
  call(agentId, attempt, begin, judgeTimes[i], input, ruling);
});

const wallTimeMs = Math.max(...events.map((e) => e.atMs)) + 200;
emit(wallTimeMs, 'trial.finished', { status: 'completed', message: 'The trial is over. Three rulings are recorded.' });
events.sort((a, b) => a.atMs - b.atMs).forEach((e, i) => (e.seq = i + 1));

const sum = (list, key) => list.reduce((total, c) => total + c[key], 0);
const budget = {
  trialId: id, currency: 'USD', maxCostUsd: panel.maxCostUsd, calls,
  byAgent: agents.map(({ id: agentId }) => {
    const own = calls.filter((c) => c.agentId === agentId);
    return { agentId, calls: own.length, inputTokens: sum(own, 'inputTokens'), outputTokens: sum(own, 'outputTokens'), costUsd: 0 };
  }),
  totals: {
    calls: calls.length, rejectedCalls: calls.filter((c) => c.outcome !== 'accepted').length,
    inputTokens: sum(calls, 'inputTokens'), cachedInputTokens: 0, outputTokens: sum(calls, 'outputTokens'),
    costUsd: 0, modelTimeMs: sum(calls, 'durationMs'), wallTimeMs,
  },
};

const summary = {
  id, caseId: chargeSheet.caseId, panelId: panel.id, panelName: panel.name, status: 'completed',
  startedAt: new Date(startedAt).toISOString(), finishedAt: new Date(startedAt + wallTimeMs).toISOString(),
  scripted: true, models: ['scripted'], totalCostUsd: 0,
};
const trial = {
  ...summary, chargeSheetVersion: chargeSheet.version,
  seats: panel.seats.map((seat) => ({ ...seat, promptVersion: agent(seat.agentId).promptVersion, promptSha256: agent(seat.agentId).promptSha256 })),
  arguments: advocates,
  rulings: judges.map((ruling) => ({ agentId: ruling.agentId, state: 'recorded', ruling, reason: null })),
  budget, events, failure: null,
};

const facts = (ids) => `(${ids.join(', ')})`;
const guesses = (list) => ['**Guesses**', '', ...(list.length ? list.map((g) => `- ${g.claim} ${facts(g.basedOn)}`) : ['- None']), ''];
const row = (cells) => `| ${cells.join(' | ')} |`;
const perJudge = (label, read) => row([label, ...judges.map(read)]);
const protocol = [
  `# Protocol: ${chargeSheet.title}`, '',
  '> Scripted stand-in. These answers were written in advance. No model took part in this trial.', '',
  `Case ${chargeSheet.caseId}, charge sheet version ${chargeSheet.version}. Trial ${id}. Panel: ${panel.name}.`, '',
  '## Charge sheet', '',
  `**Defendant:** ${chargeSheet.defendant}`, '', `**Deceased:** ${chargeSheet.deceased}`, '', `**Act:** ${chargeSheet.act}`, '', `**Question:** ${chargeSheet.question}`, '',
  '### Agreed facts', '', ...chargeSheet.facts.map((f) => `- **${f.id}** ${f.text}`), '',
  '## Arguments', '',
  ...advocates.flatMap((a) => [
    `### ${agent(a.agentId).name}, ${agent(a.agentId).side}`, '', a.position, '',
    ...a.arguments.map((p, i) => `${i + 1}. **${p.title}.** ${p.point} ${facts(p.facts)}`), '',
    `**Strongest point against:** ${a.strongestPointAgainst.objection}`, '', `**Answer:** ${a.strongestPointAgainst.answer}`, '',
    `**Doubt:** ${a.doubt}`, '', ...guesses(a.guesses), `**Closing:** ${a.closing}`, '',
  ]),
  '## Verdicts', '',
  row(['', ...judges.map((j) => agent(j.agentId).name)]), row(['---', '---', '---', '---']),
  perJudge('Verdict', (j) => `**${j.verdict}**`), perJudge('Main principle', (j) => j.mainPrinciple),
  perJudge('Reasons', (j) => j.reasons.map((r) => `${r.reason} ${facts(r.facts)}`).join('<br><br>')),
  perJudge('Strongest objection', (j) => j.strongestObjection.objection), perJudge('Answer', (j) => j.strongestObjection.answer),
  perJudge('Doubt', (j) => j.doubt), perJudge('Guesses', (j) => j.guesses.map((g) => `${g.claim} ${facts(g.basedOn)}`).join('<br>') || 'None'), '',
].join('\n');

const write = (path, value) => writeFileSync(join(out, path), typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
mkdirSync(join(out, id), { recursive: true });
write('case.json', { chargeSheet, agents });
write('panels.json', panels);
write('index.json', [summary]);
write(`${id}.json`, trial);
write(`${id}/protocol.md`, protocol);
write(`${id}/budget.json`, budget);
