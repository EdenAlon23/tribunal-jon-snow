import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { judgeIds } from '../src/utils/trialState';
import type { Trial } from '../src/models/contract';
import { anyTrial, cors, record, runningTrial, serve, stream } from './support';

/** Both words, so that they can be set side by side. */
const mixed: Trial = {
  ...anyTrial,
  rulings: anyTrial.rulings.map((r, i) => ({ ...r, state: 'recorded', reason: null, ruling: { ...(r.ruling ?? anyTrial.rulings.find((x) => x.ruling)?.ruling), agentId: r.agentId, verdict: i === 1 ? 'JUSTIFIED' : 'NOT JUSTIFIED' } as NonNullable<typeof r.ruling> })),
};
const trialPage = `/trials/${anyTrial.id}`;
const strikes = (page: Page) => page.locator('[data-strike]');

/** Notes in the page itself when each hammer starts and when the last one is gone. */
async function keepLog(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const log = { falls: [] as string[], times: {} as Record<string, number[]>, begun: 0, over: 0, shifts: 0, focus: [] as string[] };
    Object.assign(window, { log });
    const before = new Map<Element, string | null>();
    new MutationObserver(() => {
      const now = [...document.querySelectorAll('[data-strike]')];
      for (const strike of before.keys()) if (!now.includes(strike)) {
        if (before.get(strike) === 'falling') Object.values(log.times).filter((t) => t.length === 1).slice(0, 1).forEach((t) => t.push(performance.now()));
        before.delete(strike);
      }
      for (const strike of now) {
        const phase = strike.getAttribute('data-strike');
        if (phase === 'falling' && before.get(strike) !== 'falling') {
          log.falls.push(strike.closest('li')?.getAttribute('data-verdict-of') ?? '');
          log.times[log.falls.at(-1) ?? ''] = [performance.now()];
          log.begun ||= performance.now();
        }
        before.set(strike, phase);
      }
      if (log.begun && !now.length) log.over ||= performance.now();
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-strike'] });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (log.begun) log.shifts += (entry as unknown as { value: number }).value;
    }).observe({ type: 'layout-shift', buffered: true });
    document.addEventListener('focusin', (e) => { if (log.begun) log.focus.push((e.target as Element).tagName); });
  });
}
interface Log { falls: string[]; times: Record<string, number[]>; begun: number; over: number; shifts: number; focus: string[] }
const readLog = (page: Page) => page.evaluate(() => (window as unknown as { log: Log }).log);

test('AC-28 one hammer falls for each ruling, within four seconds, and moves nothing else', async ({ page }) => {
  await keepLog(page);
  await page.goto(trialPage);
  await expect(strikes(page).first()).toBeAttached();
  await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
  const log = await readLog(page);
  expect(log.falls).toEqual(judgeIds);
  expect(log.over - log.begun).toBeLessThan(4000);
  expect(log.shifts).toBe(0);
  expect(log.focus).toEqual([]);
});

for (const width of [360, 768, 1440]) {
  test(`AC-28 afterwards the page looks exactly as it does without the motion at ${width} px`, async ({ browser, page: blank }) => {
    const shots: Buffer[] = [];
    const boxes: string[] = [];
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
      const page = await context.newPage();
      // The light of the hall is AC-29. Stopped, it is the picture that reduced motion shows, so it can be compared too.
      await page.addInitScript(() => localStorage.setItem('tribunal.firelight', 'stopped'));
      await record(page, mixed);
      await page.goto(trialPage);
      // On a slow machine the network is quiet before the page is drawn, and the page asks for its fonts only then.
      await expect(page.locator('.verdict')).toHaveCount(judgeIds.length);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.weight).sort())).toEqual(['400', '500', '600', '700']);
      const measure = () => page.locator('.verdict, .judge-name, .trial h2').evaluateAll((all) => JSON.stringify(all.map((e) => [e.getBoundingClientRect().height, (e as HTMLElement).offsetTop])));
      if (reducedMotion === 'no-preference') {
        await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
        boxes.push(await measure());
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
      }
      boxes.push(await measure());
      shots.push(await page.screenshot({ style: '.firelight { visibility: hidden }' }));
      const { violations } = await new AxeBuilder({ page }).include('.verdicts').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      await context.close();
    }
    expect(new Set(boxes).size).toBe(1);
    const found = await difference(blank, shots);
    if (found.most && process.env.SHOW_PICTURES) shots.forEach((shot, i) => console.log(`PICTURE ${i} ${shot.toString('base64')}`));
    expect(found).toEqual({ most: 0, pixels: 0, from: [0, 0], to: [0, 0] });
  });
}

for (const width of [360, 1440]) test(`AC-28 the fold and the strike look and move the same for either verdict and every judge at ${width} px`, async ({ page }) => {
  await record(page, mixed);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(trialPage);
  const { folded, struck } = await page.evaluate(async (ids) => {
    // The lines differ in thickness, so the outermost box starts a little higher or lower to end up in the same place.
    const offset = /^(top|bottom|inset-block-start|inset-block-end|--above|--below)$/;
    const every = (e: Element, part?: string) => { const s = getComputedStyle(e, part); return [...s].filter((name) => !name.startsWith('--') && !(e.matches('.strike') && offset.test(name))).map((name) => `${name}: ${s.getPropertyValue(name)}`); };
    // The lines and the words are what the verdict is, so there only what the strike does to them is compared.
    const touched = ['color', 'opacity', 'text-shadow', 'transform', 'translate', 'rotate', 'scale', 'filter', 'font-size', 'border-top-color', 'animation'];
    const some = (e: Element, part?: string) => { const s = getComputedStyle(e, part); return touched.map((name) => `${name}: ${s.getPropertyValue(name)}`); };
    const look = (line: Element) => [
      ...some(line), ...some(line, '::before'), ...some(line, '::after'), ...some(line.querySelector('.verdict-words') as Element),
      ...[...line.querySelectorAll('.strike, .strike *')].flatMap((e) => [`<${e.tagName} ${e.getAttribute('class')} ${e.getAttribute('d')}>`, ...every(e), ...['::before', '::after'].flatMap((part) => (getComputedStyle(e, part).content === 'none' ? ['none'] : every(e, part)))]),
    ].map((text) => text.replace(/_r_\w+?_/g, 'ID'));
    // While the first is struck, the other two still lie under the fold, and their verdicts differ.
    const lines = ids.slice(1).map((id) => () => document.querySelector(`[data-verdict-of="${id}"] .verdict:has([data-strike=waiting])`));
    while (!lines.every((line) => line())) await new Promise(requestAnimationFrame);
    const folded = lines.map((find) => {
      const line = find() as Element;
      for (const move of line.getAnimations({ subtree: true })) move.finish();
      return look(line);
    });
    const seen: Record<string, string[]> = {};
    while (Object.keys(seen).length < ids.length) {
      for (const id of ids) {
        const line = document.querySelector(`[data-verdict-of="${id}"] .verdict:has([data-strike=falling])`);
        if (!line || seen[id]) continue;
        // The fold came long ago for a judge who waited, and just now for the first one.
        const running = line.getAnimations({ subtree: true }) as CSSAnimation[];
        for (const move of running) if (move.animationName === 'fold-appears') move.finish();
        const moves = running.filter((move) => move.animationName !== 'fold-appears');
        seen[id] = moves.map((a) => JSON.stringify([a.animationName, a.effect?.getTiming(), (a.effect as KeyframeEffect).getKeyframes()]));
        for (const at of [100, 640]) {
          for (const move of moves) { move.pause(); move.currentTime = at; }
          seen[id].push(...look(line));
        }
        for (const move of moves) move.play();
      }
      await new Promise(requestAnimationFrame);
    }
    return { folded, struck: ids.map((id) => seen[id] ?? []) };
  }, judgeIds);
  const [first = [], ...others] = struck;
  const [fold = [], otherFold = []] = folded;
  expect(first.length).toBeGreaterThan(10_000);
  expect(first.join()).toContain('hammer-falls');
  // Columns differ by a fraction of a pixel, so lengths may too. Nothing else may.
  const number = /-?\d+(?:\.\d+)?(?:e-\d+)?/g;
  const same = (x: string, y = '') => x === y || (/px|matrix/.test(x) && x.replace(number, '#') === y.replace(number, '#')
    && [...x.matchAll(number)].every(([n], i) => Math.abs(Number(n) - Number([...y.matchAll(number)][i]?.[0])) < 0.2));
  const differences = (one: string[], other: string[]) => one.flatMap((line, i) => (same(line, other[i]) ? [] : [`${line} | ${other[i]}`])).slice(0, 8);
  expect(fold.length).toBeGreaterThan(5000);
  expect(otherFold.length).toBe(fold.length);
  expect(differences(fold, otherFold)).toEqual([]);
  for (const other of others) {
    expect(other.length).toBe(first.length);
    expect(differences(first, other)).toEqual([]);
  }
});

for (const width of [360, 1440]) test(`AC-28 before the hammer nothing shows which verdict it is at ${width} px`, async ({ page }) => {
  await record(page, mixed);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(trialPage);
  await expect(strikes(page).nth(2)).toBeAttached();
  // Judge B and judge C still wait. Their words are in the page, and only there.
  const looks = await page.locator('.verdict:has([data-strike=waiting])').evaluateAll((all) => all.map((e) => {
    const s = getComputedStyle(e);
    return [getComputedStyle(e.querySelector('.verdict-words') as Element).opacity, s.borderTopColor, s.borderBottomColor, e.querySelector('.strike')?.getBoundingClientRect().height].join();
  }));
  expect(looks.length).toBeGreaterThanOrEqual(2);
  expect(looks[1]).toBe(looks[0]);
  expect(looks[0]).toMatch(/^0,rgba\(0, 0, 0, 0\),rgba\(0, 0, 0, 0\),/);
  expect(await page.locator('.verdicts').ariaSnapshot()).toMatch(/Not justified[\s\S]*Justified[\s\S]*Not justified/);
});

const ends: [string, (page: Page) => Promise<unknown>][] = [
  ['a key', (page) => page.keyboard.press('Shift')],
  ['a click', (page) => page.mouse.click(5, 300)],
  ['a scroll', (page) => page.mouse.wheel(0, 60)],
];
for (const [name, act] of ends) {
  test(`AC-28 ${name} shows the verdicts at once`, async ({ page }) => {
    await keepLog(page);
    await page.goto(trialPage);
    await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
    await act(page);
    await expect(strikes(page)).toHaveCount(0, { timeout: 500 });
    await page.waitForTimeout(1200);
    expect((await readLog(page)).falls).toEqual([judgeIds[0]]);
  });
}

test('AC-28 a touch shows the verdicts at once', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(trialPage);
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
  await page.touchscreen.tap(200, 20);
  await expect(strikes(page)).toHaveCount(0, { timeout: 500 });
  await context.close();
});

test('AC-28 with reduced motion no hammer is ever there, in the trial and the tour', async ({ page }) => {
  await keepLog(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of [trialPage, '/tour/the-hall']) {
    await page.goto(path);
    await expect(page.locator('.verdict')).toHaveCount(3);
    await page.waitForTimeout(700);
    expect((await readLog(page)).falls).toEqual([]);
    await expect(strikes(page)).toHaveCount(0);
  }
});

test('AC-28 an address with #reasons goes there and skips the hammer', async ({ page }) => {
  await keepLog(page);
  await page.goto(`${trialPage}#reasons`);
  await expect(page.getByRole('heading', { name: 'The reasons' })).toBeInViewport();
  await expect(strikes(page)).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
  expect((await readLog(page)).falls).toEqual([]);
});

test('AC-28 the hammer needs nothing that the Content Security Policy forbids', async ({ page }) => {
  const policy = (JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] })
    .headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
  expect(policy).toContain('default-src');
  await page.addInitScript(() => {
    Object.assign(window, { broken: [] });
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { broken: string[] }).broken.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.route(`**${trialPage}`, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } });
  });
  await page.goto(trialPage);
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
  await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
  // The live server of these tests is not https, so the policy may refuse that and nothing else.
  expect((await page.evaluate(() => (window as unknown as { broken: string[] }).broken)).filter((b) => !b.includes('localhost:59999'))).toEqual([]);
});

test.describe('AC-28 in the tour the hammer waits until the hall is seen', () => {
  const allFall = async (page: Page) => {
    await expect(strikes(page)).toHaveCount(0, { timeout: 12_000 });
    expect((await readLog(page)).falls).toEqual(judgeIds);
  };

  test('by its own address, also when the page moves itself there', async ({ page }) => {
    await keepLog(page);
    await page.goto('/tour/the-hall');
    await expect(strikes(page).first()).toBeAttached();
    await allFall(page);
  });

  test('by the guide bar', async ({ page }) => {
    await keepLog(page);
    await page.goto('/tour/the-gate');
    await expect(page.locator('.tour-road')).toBeVisible();
    await page.waitForTimeout(600);
    expect((await readLog(page)).falls).toEqual([]);
    await page.getByRole('navigation', { name: 'Tour stops' }).getByRole('link', { name: 'The hall', exact: true }).click();
    await allFall(page);
  });

  test('by the arrow key', async ({ page }) => {
    await keepLog(page);
    await page.goto('/tour/three-chambers');
    await expect(page.locator('.tour-road')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await allFall(page);
  });

  test('by scrolling, and not while the visitor still scrolls', async ({ page }) => {
    await keepLog(page);
    await page.goto('/tour/three-chambers');
    await expect(page.locator('.tour-road')).toBeVisible();
    const seen = () => page.locator('.verdict').first().evaluate((e) => e.getBoundingClientRect().bottom < window.innerHeight - 100);
    let late = 0;
    while (late < 4) {
      await page.mouse.wheel(0, 90);
      await page.waitForTimeout(60);
      if (await seen()) late += 1;
    }
    expect((await readLog(page)).falls).toEqual([]);
    await allFall(page);
  });

  test('passing by does not use it up, and a real scroll ends it', async ({ page }) => {
    await keepLog(page);
    await page.goto('/tour/three-chambers');
    await expect(page.locator('.tour-road')).toBeVisible();
    const bar = page.getByRole('navigation', { name: 'Tour stops' });
    await bar.getByRole('link', { name: 'The ledger', exact: true }).click();
    await expect.poll(() => page.locator('#the-ledger').evaluate((e) => Math.abs(e.getBoundingClientRect().top - 24)), { timeout: 8000 }).toBeLessThan(2);
    await page.waitForTimeout(500);
    expect((await readLog(page)).falls).toEqual([]);
    await bar.getByRole('link', { name: 'The hall', exact: true }).click();
    await expect(page.locator('[data-strike=falling]').first()).toBeAttached({ timeout: 8000 });
    await page.mouse.wheel(0, 40);
    await expect(strikes(page)).toHaveCount(0, { timeout: 500 });
    expect((await readLog(page)).falls).toEqual([judgeIds[0]]);
  });
});

test('AC-28 in a running trial each ruling gets its hammer when it arrives, and "Try again" repeats none', async ({ page }) => {
  await keepLog(page);
  const id = 'live-28';
  const last = (n: number) => anyTrial.events.filter((e) => e.ruling)[n - 1]?.seq ?? 0;
  let there = 0;
  const now = (): Trial => ({ ...runningTrial(id), rulings: runningTrial(id).rulings.map((slot) => {
    const event = anyTrial.events.find((e) => e.ruling?.agentId === slot.agentId);
    return event?.ruling && event.seq <= last(there) ? { ...slot, state: 'recorded', ruling: event.ruling } : slot;
  }) });
  await serve(page, {
    trial: (route) => route.fulfill({ headers: cors, json: now() }),
    // Each stream brings one more ruling and breaks off.
    events: (route) => {
      there = Math.min(there + 1, 2);
      return route.fulfill({ headers: { ...cors, 'Content-Type': 'text/event-stream' },
        body: anyTrial.events.filter((e) => e.seq <= last(there)).map((e) => `id: ${e.seq}\nevent: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
    },
  });
  const order = anyTrial.events.flatMap((e) => (e.ruling ? [e.ruling.agentId] : []));
  await page.goto(`/trials/${id}`);
  await expect.poll(async () => (await readLog(page)).falls, { timeout: 8000 }).toEqual(order.slice(0, 1));
  await expect.poll(async () => (await readLog(page)).falls, { timeout: 8000 }).toEqual(order.slice(0, 2));
  await expect(strikes(page)).toHaveCount(0, { timeout: 4000 });
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.waitForTimeout(1500);
  expect((await readLog(page)).falls).toEqual(order.slice(0, 2));
  await expect(strikes(page)).toHaveCount(0);
});

/** Every sentence of a ruling that the eye can see, by judge. Text under something transparent does not count. */
const seenWords = (page: Page, trial: Trial) => page.evaluate((rulings) => {
  const shown = (e: Element | null): boolean => !e || (Number(getComputedStyle(e).opacity) > 0.02 && getComputedStyle(e).visibility === 'visible' && shown(e.parentElement));
  const texts = [...document.querySelectorAll('main p, main li')].filter((e) => !e.querySelector('p') && e.checkVisibility() && shown(e)).map((e) => e.textContent ?? '');
  const waiting = [...document.querySelectorAll('[data-strike=waiting]')].map((e) => e.closest('li')?.getAttribute('data-verdict-of'));
  return rulings.map((r) => ({
    id: r?.agentId, waiting: waiting.includes(r?.agentId),
    seen: [r?.mainPrinciple, r?.doubt, r?.strongestObjection.answer, ...(r?.reasons ?? []).map((x) => x.reason)].filter((words) => words && texts.some((t) => t.includes(words))).length,
  }));
}, trial.rulings.map((r) => r.ruling));

const tellTale: Trial = { ...mixed, rulings: mixed.rulings.map((r, i) => ({ ...r, ruling: r.ruling && {
  ...r.ruling, mainPrinciple: `Principle of judge ${i}.`, doubt: `Doubt of judge ${i}.`, strongestObjection: { objection: 'But.', answer: `Answer of judge ${i}.` },
  reasons: r.ruling.reasons.map((x, k) => ({ ...x, reason: `Reason ${k} of judge ${i}.` })),
} })) };

const hideable = (page: Page, hidden: boolean) => page.addInitScript((start) => {
  Object.assign(window, { away: start });
  Object.defineProperty(document, 'hidden', { get: () => (window as unknown as { away: boolean }).away });
}, hidden);
const setHidden = (page: Page, hidden: boolean) => page.evaluate((to) => {
  Object.assign(window, { away: to });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

for (const path of [trialPage, '/tour/the-hall']) {
  test(`AC-28 nothing beside the fold on ${path.split('/')[1]} gives a verdict away, and it keeps its place`, async ({ page }) => {
    await keepLog(page);
    await record(page, tellTale);
    await page.goto(path);
    const boxes = () => page.locator('.verdict-reason, .reasons-row article, .reasons-row p').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.height].map(Math.round).join(); }));
    await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
    const before = await boxes();
    expect((await page.locator('main').ariaSnapshot()).match(/Principle of judge \d/g)?.length).toBe(3);
    let looks = 0;
    for (;;) {
      const now = await seenWords(page, tellTale);
      if (!now.some((judge) => judge.waiting)) break;
      looks += 1;
      expect(now.filter((judge) => judge.waiting && judge.seen > 0)).toEqual([]);
    }
    expect(looks).toBeGreaterThan(3);
    await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
    expect((await seenWords(page, tellTale)).every((judge) => judge.seen > 0)).toBe(true);
    expect(await boxes()).toEqual(before);
  });
}

const waysToReasons: [string, (page: Page) => Promise<unknown>][] = [
  ['scrolls', (page) => page.locator('.reasons-row').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }))],
  ['searches in the page', (page) => page.evaluate(() => (window as unknown as { find: (text: string) => boolean }).find('Doubt of judge 2.'))],
  ['follows a link', (page) => page.evaluate(() => { location.hash = '#reasons'; })],
];
for (const [name, go] of waysToReasons) {
  test(`AC-28 whoever ${name} to the reasons first finds them there`, async ({ page }) => {
    await hideable(page, true); // so that no hammer is quicker than the test
    await keepLog(page);
    await record(page, tellTale);
    await page.setViewportSize({ width: 1440, height: 500 });
    await page.goto(trialPage);
    await expect(strikes(page)).toHaveCount(3);
    expect((await seenWords(page, tellTale)).map((judge) => judge.seen)).toEqual([0, 0, 0]);
    await go(page);
    await setHidden(page, false);
    await expect.poll(async () => (await seenWords(page, tellTale)).every((judge) => judge.seen > 0), { timeout: 600, intervals: [30] }).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(700);
    expect((await readLog(page)).falls).toEqual([]);
    await expect(strikes(page)).toHaveCount(0);
  });
}

for (const path of [trialPage, '/tour/the-hall']) {
  test(`AC-28 on paper there is no fold on ${path.split('/')[1]}, only the words`, async ({ page }) => {
    await hideable(page, true);
    await record(page, tellTale);
    await page.goto(path);
    await expect(strikes(page)).toHaveCount(3);
    await page.emulateMedia({ media: 'print' });
    expect((await seenWords(page, tellTale)).every((judge) => judge.seen > 0)).toBe(true);
    expect(await page.locator('.verdict').evaluateAll((all) => all.map((e) => [getComputedStyle(e).borderTopColor, getComputedStyle(e.querySelector('.verdict-words') as Element).opacity, getComputedStyle(e.querySelector('.strike') as Element).display].join()))).toEqual(Array(3).fill('rgb(43, 28, 16),1,none'));
  });
}

test('AC-28 a hidden tab keeps the hammers until it is looked at', async ({ page }) => {
  await hideable(page, true);
  await keepLog(page);
  await page.goto(trialPage);
  await expect(strikes(page)).toHaveCount(3);
  await page.waitForTimeout(1200);
  expect((await readLog(page)).falls).toEqual([]);
  await setHidden(page, false);
  await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
  expect((await readLog(page)).falls).toEqual(judgeIds);
});

test('AC-28 in a running trial a hammer waits for a hidden tab, and for a visitor who reads further down', async ({ page }) => {
  await hideable(page, false);
  await keepLog(page);
  const id = 'live-29';
  let send: (() => void) | undefined;
  await serve(page, {
    trial: (route) => route.fulfill({ headers: cors, json: runningTrial(id) }),
    events: (route) => new Promise<void>((done) => { send ??= () => void stream(route, anyTrial.events.findLastIndex((e) => e.ruling) + 1).then(done); }),
  });
  await page.goto(`/trials/${id}`);
  await expect(page.locator('.no-verdict')).toHaveCount(3);
  await page.locator('#cost').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  send?.();
  await expect(strikes(page)).toHaveCount(3);
  await page.waitForTimeout(1200);
  expect((await readLog(page)).falls).toEqual([]);
  await setHidden(page, true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);
  expect((await readLog(page)).falls).toEqual([]);
  await setHidden(page, false);
  await expect.poll(async () => (await readLog(page)).falls, { timeout: 5000 }).toEqual(judgeIds);
});

test('AC-28 on a phone each hammer waits for its own place, also after a key has shown the others', async ({ browser }) => {
  for (const early of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await keepLog(page);
    await page.goto('/tour/the-hall');
    await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
    const last = page.locator('.verdict').nth(2);
    expect(await last.evaluate((e) => e.getBoundingClientRect().top > window.innerHeight)).toBe(true);
    if (early) await page.keyboard.press('Shift');
    await expect(strikes(page)).toHaveCount(1, { timeout: early ? 500 : 5000 });
    await page.waitForTimeout(1000);
    expect((await readLog(page)).falls).toEqual(judgeIds.slice(0, early ? 1 : 2));
    await last.evaluate((e) => window.scrollBy({ top: e.getBoundingClientRect().top - 300, behavior: 'instant' }));
    await expect.poll(async () => (await readLog(page)).falls.at(-1)).toBe(judgeIds[2]);
    await context.close();
  }
});

const slowFonts = (page: Page, ms: number) => page.route('**/*.woff2', async (route) => {
  await new Promise((done) => setTimeout(done, ms));
  await route.continue().catch(() => undefined);
});
for (const width of [360, 1440]) for (const ms of [1500, 2500]) {
  test(`AC-28 fonts that come after ${ms} ms move the page at ${width} px and end no hammer`, async ({ page }) => {
    await keepLog(page);
    await slowFonts(page, ms);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/tour/the-hall', { waitUntil: 'commit' });
    await expect(page.locator('[data-strike=falling]').first()).toBeAttached({ timeout: 8000 });
    await page.waitForTimeout(5500);
    const { falls, times } = await readLog(page);
    expect(falls.length).toBeGreaterThanOrEqual(width === 1440 ? 3 : 1);
    for (const [from = 0, to = 0] of Object.values(times)) expect(to - from).toBeGreaterThan(1500);
  });
}

test('AC-28 the first hammer waits for the fonts, but not for ever', async ({ page }) => {
  await keepLog(page);
  await page.addInitScript(() => document.fonts.addEventListener('loadingdone', () => Object.assign(window, { fontsAt: performance.now() })));
  await slowFonts(page, 700);
  await page.goto(trialPage, { waitUntil: 'commit' });
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached({ timeout: 5000 });
  expect((await readLog(page)).begun).toBeGreaterThan(await page.evaluate(() => (window as unknown as { fontsAt?: number }).fontsAt ?? Infinity));
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await slowFonts(page, 60_000);
  await page.goto('/trials', { waitUntil: 'commit' });
  await page.goto(trialPage, { waitUntil: 'commit' });
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached({ timeout: 2500 });
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('AC-28 the page moving itself ends nothing', async ({ page }) => {
  await keepLog(page);
  await page.goto(trialPage);
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
  await page.evaluate(() => window.scrollBy(0, 40));
  await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
  expect((await readLog(page)).falls).toEqual(judgeIds);
});

/** How two pictures of the same place differ: by how much at most, out of 255, in how many pixels, and where. */
const difference = (page: Page, shots: Buffer[]) => page.evaluate(async (pngs) => {
  const [one, two] = await Promise.all(pngs.map(async (png) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }));
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d') as OffscreenCanvasRenderingContext2D;
    context.drawImage(image, 0, 0);
    return { width: image.width, data: context.getImageData(0, 0, image.width, image.height).data };
  }));
  if (!one || !two || one.data.length !== two.data.length) return { most: Infinity, pixels: Infinity, from: [0, 0], to: [0, 0] };
  let most = 0;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < one.data.length; i += 4) {
    const off = Math.max(...[0, 1, 2, 3].map((c) => Math.abs((one.data[i + c] ?? 0) - (two.data[i + c] ?? 0))));
    if (!off) continue;
    most = Math.max(most, off);
    xs.push((i / 4) % one.width);
    ys.push(Math.floor(i / 4 / one.width));
  }
  const edge = (list: number[], pick: 'min' | 'max') => list.reduce((e, n) => Math[pick](e, n), list[0] ?? 0);
  return { most, pixels: xs.length, from: [edge(xs, 'min'), edge(ys, 'min')], to: [edge(xs, 'max'), edge(ys, 'max')] };
}, shots.map((shot) => shot.toString('base64')));
const farthest = async (page: Page, shots: Buffer[]) => (await difference(page, shots)).most;

/** The page with every verdict still under its fold, for as long as it takes to look. */
async function waitingFolds(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(strikes(page)).toHaveCount(3);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'fold-appears' && a.playState !== 'finished').length)).toBe(0);
}

for (const width of [320, 360, 768, 1280, 1440, 1920]) {
  test(`AC-28 no hammer covers the name or the school of any judge at ${width} px`, async ({ page }) => {
    await hideable(page, true);
    await page.addInitScript(() => localStorage.setItem('tribunal.firelight', 'stopped'));
    await page.setViewportSize({ width, height: 900 });
    for (const path of [trialPage, '/tour/the-hall']) {
      await waitingFolds(page, path);
      // The film never leaves the box of the hammer, so the box covers whatever any frame of the blow can.
      const { boxes, covered } = await page.evaluate(() => {
        const names = [...document.querySelectorAll('[data-verdict-of] .judge-name')].flatMap((name) => {
          const range = document.createRange();
          range.selectNodeContents(name);
          return [...range.getClientRects()];
        });
        const hammers = [...document.querySelectorAll('.strike-hammer')].map((e) => ({ box: e.getBoundingClientRect(), clip: getComputedStyle(e).overflow }));
        return {
          boxes: hammers.map(({ box, clip }) => ({ clip, large: box.width >= 100, inside: box.right <= document.documentElement.clientWidth })),
          covered: hammers.flatMap(({ box: h }, i) => names.filter((n) => n.left < h.right && n.right > h.left && n.top < h.bottom && n.bottom > h.top).map((n) => `${i}: ${Math.round(n.left)},${Math.round(n.top)}`)),
        };
      });
      expect(boxes, path).toEqual(Array(3).fill({ clip: 'hidden', large: true, inside: true }));
      expect(covered, path).toEqual([]);
    }
  });
}

for (const width of [360, 1440]) {
  test(`AC-28 the fold lets nothing of what lies under it through at ${width} px`, async ({ page }) => {
    await hideable(page, true);
    await page.addInitScript(() => localStorage.setItem('tribunal.firelight', 'stopped'));
    await page.setViewportSize({ width, height: 900 });
    await waitingFolds(page, trialPage);
    const { x = 0, y = 0, width: wide = 0, height = 0 } = await page.locator('.verdict').first().boundingBox() ?? {};
    const clip = { x: x + 6, y: y + 4, width: wide - 12, height: height - 8 }; // the edges of the strip are uneven
    // Words that are plain to see, first in one colour and then in another. The fold has to look the same over both.
    const over = (color: string) => page.screenshot({ clip, style: `.verdict-words { opacity: 1 !important; color: ${color} !important; background: ${color}; }` });
    const shots = [await over('#fff'), await over('#000')];
    const apart = await farthest(page, shots);
    // Out of 255. The browser sometimes paints the vellum one step lighter the second time, whatever lies under it.
    expect(apart).toBeLessThanOrEqual(1);
  });
}

test('AC-28 the hammer has its size in a browser that does not know round()', async ({ page }) => {
  await hideable(page, true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitingFolds(page, trialPage);
  const sizes = await page.evaluate(() => {
    const size = () => { const { width, height } = (document.querySelector('.strike-hammer') as Element).getBoundingClientRect(); return [width, height]; };
    const known = size();
    let taken = 0;
    // Such a browser skips the whole @supports block, and drops any other declaration that uses the function.
    const forget = (rules: CSSRuleList, parent: CSSStyleSheet | CSSGroupingRule) => {
      for (let i = rules.length - 1; i >= 0; i -= 1) {
        const rule = rules[i] as CSSRule;
        if (rule instanceof CSSSupportsRule && rule.conditionText.includes('round(')) { parent.deleteRule(i); taken += 1; continue; }
        if (rule instanceof CSSStyleRule) for (const name of [...rule.style]) if (rule.style.getPropertyValue(name).includes('round(')) { rule.style.setProperty(name, 'initial'); taken += 1; }
        if ('cssRules' in rule) forget(rule.cssRules as CSSRuleList, rule as CSSGroupingRule);
      }
    };
    for (const sheet of document.styleSheets) forget(sheet.cssRules, sheet);
    return { known, unknown: size(), taken };
  });
  expect(sizes.taken).toBeGreaterThan(0);
  for (const i of [0, 1]) expect(Math.abs((sizes.unknown[i] ?? 0) - (sizes.known[i] ?? 0))).toBeLessThan(2);
});

const allRuled = (verdict: 'JUSTIFIED' | 'NOT JUSTIFIED'): Trial => ({ ...mixed, rulings: mixed.rulings.map((r) => ({ ...r, ruling: r.ruling && { ...r.ruling, verdict } })) });

for (const forcedColors of ['none', 'active'] as const) for (const width of [360, 768, 1440]) {
  test(`AC-28 before the hammer the page is the same picture for either verdict at ${width} px, forced colours ${forcedColors}`, async ({ page }) => {
    test.setTimeout(150_000);
    await hideable(page, true);
    await page.addInitScript(() => localStorage.setItem('tribunal.firelight', 'stopped'));
    await page.emulateMedia({ forcedColors });
    await page.setViewportSize({ width, height: 900 });
    for (const path of [trialPage, '/tour/the-hall']) {
      const look = async (verdict: 'JUSTIFIED' | 'NOT JUSTIFIED') => {
        await page.unrouteAll();
        await record(page, allRuled(verdict));
        await waitingFolds(page, path);
        // From the name to the fold, the height of the fold, and from the fold to what comes below the three.
        const place = await page.evaluate(() => JSON.stringify([...document.querySelectorAll('[data-verdict-of]')].map((li) => {
          const [name, fold, all] = ['.judge-name', '.strike', '.verdicts'].map((at) => (li.querySelector(at) ?? li.closest(at) as Element).getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect];
          return [fold.top - name.bottom, fold.height, all.bottom - fold.bottom].map((n) => Math.round(n * 10) / 10);
        })));
        return { place, shot: await page.screenshot() };
      };
      // The browser smooths the edge of the fold in one of a few ways, and the same verdict can get another one when it
      // is loaded again. So both are loaded until two pictures match. What gives a verdict away is in every picture.
      // This cannot see something that shows on some loads only.
      const [ones, others] = [[await look('JUSTIFIED')], [await look('NOT JUSTIFIED')]];
      expect(others[0]?.place, path).toBe(ones[0]?.place);
      const closest = async () => {
        let least = Infinity;
        for (const one of ones) for (const other of others) least = Math.min(least, await farthest(page, [one.shot, other.shot]) ?? Infinity);
        return least;
      };
      for (let more = 0; more < 9 && await closest() > 1; more += 1) {
        ones.push(await look('JUSTIFIED'));
        others.push(await look('NOT JUSTIFIED'));
      }
      expect(await closest(), path).toBeLessThanOrEqual(1);
    }
  });
}

test('AC-28 the first hammer waits for its picture, but not for ever', async ({ page }) => {
  const slowPicture = (ms: number) => page.route('**/hammer*.webp', async (route) => {
    await new Promise((done) => setTimeout(done, ms));
    await route.continue().catch(() => undefined);
  });
  await keepLog(page);
  await slowPicture(700);
  await page.goto(trialPage);
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached({ timeout: 5000 });
  const arrived = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.includes('hammer')).map((e) => (e as PerformanceResourceTiming).responseEnd));
  expect(arrived.length).toBeGreaterThan(0);
  expect((await readLog(page)).begun).toBeGreaterThan(Math.min(...arrived));
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await slowPicture(60_000);
  await page.goto('/trials', { waitUntil: 'commit' });
  await page.goto(trialPage, { waitUntil: 'commit' });
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached({ timeout: 2500 });
  await expect(strikes(page)).toHaveCount(0, { timeout: 5000 });
  expect((await readLog(page)).falls).toEqual(judgeIds);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

const closingLines = (page: Page) => page.locator('.closing li');
const sentence = 'There is no single decision. Each judge rules alone, by a different philosophy, and this court never merges their rulings into one.';
const spoken = { JUSTIFIED: 'Justified', 'NOT JUSTIFIED': 'Not justified' };
const schools = ['Judge A, Duty and Right', 'Judge B, Harm and Liberty', 'Judge C, Power and Responsibility'];
const oneMissing: Trial = { ...mixed, status: 'incomplete', rulings: mixed.rulings.map((r, i) => (i === 2 ? { ...r, state: 'not-recorded', ruling: null, reason: 'Three answers were refused.' } : r)) };

test('AC-30 the closing repeats the rulings after the last judge, and fits one window on a phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 640 });
  for (const trial of [anyTrial, mixed, oneMissing]) {
    await page.unrouteAll();
    await record(page, { ...trial, scripted: true }); // its label makes the bar higher
    await page.goto('/tour/the-hall');
    await expect(closingLines(page)).toHaveText(trial.rulings.map(({ ruling }, i) => `${schools[i]}: ${ruling ? spoken[ruling.verdict] : 'No verdict was recorded'}`));
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    const at = await page.evaluate(() => {
      const box = (selector: string) => (document.querySelector(selector) as Element).getBoundingClientRect();
      const closing = box('.closing');
      return { height: closing.height, window: box('.guide-bar').top, after: closing.top - box('.hall .verdicts').bottom, before: box('.hall a[href$="#reasons"]').top - closing.bottom };
    });
    expect(at.height).toBeLessThan(at.window);
    expect(at.after).toBeGreaterThan(0);
    expect(at.before).toBeGreaterThan(0);
  }
});

test('AC-30 both pages say once why there is no single decision, and a trial says it right under the verdicts', async ({ page }) => {
  for (const path of [trialPage, '/tour/the-hall']) {
    await page.goto(path);
    await expect(page.getByText(sentence, { exact: true })).toHaveCount(1);
  }
  await page.goto(trialPage);
  await expect(page.getByText(/judge rules alone/)).toHaveCount(1);
  await expect(page.locator('.closing')).toHaveCount(0);
  await expect(page.locator('.verdicts + p')).toHaveText(sentence);
});

for (const width of [360, 768, 1440]) {
  test(`AC-30 before its hammer no line of the closing gives a verdict away at ${width} px, and then each comes out with its own`, async ({ page }) => {
    await hideable(page, true);
    await keepLog(page);
    // High enough for the three verdicts and the closing together, so that every hammer falls.
    await page.setViewportSize({ width, height: 2200 });
    const look = async (trial: Trial) => {
      await page.unrouteAll();
      await record(page, trial);
      await waitingFolds(page, '/tour/the-hall');
      const clip = await page.locator('.closing').boundingBox() ?? { x: 0, y: Infinity, width: 0, height: 0 };
      expect(clip.y + clip.height).toBeLessThan(2100);
      return page.screenshot({ clip });
    };
    for (const forcedColors of ['active', 'none'] as const) {
      await page.emulateMedia({ forcedColors });
      expect(await farthest(page, [await look(allRuled('JUSTIFIED')), await look(allRuled('NOT JUSTIFIED'))]), forcedColors).toBeLessThanOrEqual(1);
    }
    await look(mixed);
    expect((await page.locator('.closing').ariaSnapshot()).match(/justified/gi)?.length).toBe(3);
    const box = await page.locator('.closing').boundingBox();
    await setHidden(page, false);
    const seen = await page.evaluate(async (ids) => {
      const early: string[] = [];
      let waited = 0;
      let out = 0;
      for (;;) {
        const waiting = ids.filter((id) => document.querySelector(`[data-verdict-of="${id}"] [data-strike=waiting]`));
        if (!waiting.length) return { early, waited, out };
        for (const id of ids) {
          const opacity = Number(getComputedStyle(document.querySelector(`[data-line-of="${id}"] .closing-verdict`) as Element).opacity);
          if (!waiting.includes(id)) out += opacity > 0.9 ? 1 : 0;
          else if (opacity > 0) early.push(id);
          else waited += 1;
        }
        await new Promise(requestAnimationFrame);
      }
    }, judgeIds);
    expect(seen.early).toEqual([]);
    expect(seen.waited).toBeGreaterThan(10);
    expect(seen.out).toBeGreaterThan(0);
    await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
    expect((await readLog(page)).falls).toEqual(judgeIds);
    expect(await page.locator('.closing-verdict').evaluateAll((all) => all.map((e) => getComputedStyle(e).opacity))).toEqual(['1', '1', '1']);
    expect(await page.locator('.closing').boundingBox()).toEqual(box);
  });
}

/** Notes, frame by frame, which lines are read while their verdict is out of view, and how long one of them stands empty. */
const watchLines = (page: Page) => page.addInitScript((ids) => {
  const lines = { longest: 0, read: [] as string[] };
  Object.assign(window, { lines });
  const empty: Record<string, number> = {};
  const look = () => {
    requestAnimationFrame(look);
    const edge = document.querySelector('.guide-bar')?.getBoundingClientRect().top ?? 0;
    for (const id of ids) {
      const verdict = document.querySelector(`[data-verdict-of="${id}"] .verdict`)?.getBoundingClientRect();
      const line = document.querySelector(`[data-line-of="${id}"] .closing-verdict`);
      if (!verdict || !line) continue;
      const { top, bottom } = line.getBoundingClientRect();
      if (verdict.bottom > 0 || bottom < 0 || top > edge) { empty[id] = 0; continue; }
      const shown = Number(getComputedStyle(line).opacity) === 1;
      if (shown && !lines.read.includes(id)) lines.read.push(id);
      empty[id] = shown ? 0 : (empty[id] ?? 0) + 1;
      lines.longest = Math.max(lines.longest, empty[id]);
    }
  };
  requestAnimationFrame(look);
}, judgeIds);
const readLines = (page: Page) => page.evaluate(() => (window as unknown as { lines: { longest: number; read: string[] } }).lines);
const passed = (page: Page) => page.locator('.closing').evaluate((e) => e.getBoundingClientRect().bottom < 0);
/** The view runs on by itself, and never stands still for long enough to let a hammer fall. */
const runOn = (page: Page) => page.evaluate(async () => {
  while ((document.querySelector('.closing') as Element).getBoundingClientRect().bottom > 0) {
    window.scrollBy({ top: 20, behavior: 'instant' });
    await new Promise(requestAnimationFrame);
  }
});

const waysToClosing: [string, (page: Page) => Promise<unknown>][] = [
  ['lets go of a swipe', async (page) => { await page.mouse.wheel(0, 60); await runOn(page); }],
  ['pulls the scrollbar', runOn], // the page hears of no wheel, no finger and no key
  ['walks with the arrow key', async (page) => {
    await page.evaluate(() => window.scrollBy({ top: (document.querySelector('.closing') as Element).getBoundingClientRect().top - window.innerHeight, behavior: 'instant' }));
    for (let i = 0; i < 200 && !await passed(page); i += 1) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(60); // far below the time a hammer waits for, also on a slow machine
    }
  }],
];
for (const [width, height] of [[360, 640], [1440, 900]] as const) for (const [name, go] of waysToClosing) {
  test(`AC-30 whoever ${name} past the closing never faces an empty line at ${width} px`, async ({ page }) => {
    await watchLines(page);
    await record(page, mixed);
    await page.setViewportSize({ width, height });
    await page.goto('/tour/three-chambers');
    await expect(page.locator('.tour-road')).toBeVisible();
    await expect(strikes(page)).toHaveCount(3);
    await go(page);
    expect(await passed(page)).toBe(true);
    const { longest, read } = await readLines(page);
    expect(read.toSorted()).toEqual(judgeIds);
    expect(longest).toBeLessThanOrEqual(3); // frames
  });
}

test.describe('AC-30 the tour passing by the closing uses no hammer up', () => {
  const stop = (page: Page, name: string) => page.getByRole('navigation', { name: 'Tour stops' }).getByRole('link', { name, exact: true }).click();
  const at = (page: Page, slug: string) => expect.poll(() => page.locator(`#${slug}`).evaluate((e) => Math.abs(e.getBoundingClientRect().top - 24)), { timeout: 8000 }).toBeLessThan(2);
  const travels: [string, string, (page: Page) => Promise<unknown>][] = [
    ['by a stop of the bar', 'three-chambers', (page) => stop(page, 'The ledger')],
    ['by its keys', 'three-chambers', async (page) => { await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); }],
    ['by the way back', 'three-chambers', async (page) => {
      await stop(page, 'The ledger');
      await at(page, 'the-ledger');
      await stop(page, 'Three chambers');
      await at(page, 'three-chambers');
      await page.goBack();
    }],
    ['by an address', 'the-ledger', () => Promise.resolve()],
  ];
  for (const [name, from, go] of travels) test(name, async ({ page }) => {
    await keepLog(page);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(`/tour/${from}`);
    await expect(page.locator('.tour-road')).toBeVisible();
    if (from !== 'the-ledger') await page.mouse.wheel(0, 60); // what the hand did before must not matter
    await go(page);
    await at(page, 'the-ledger');
    await page.waitForTimeout(500);
    await expect(strikes(page)).toHaveCount(3);
    expect((await readLog(page)).falls).toEqual([]);
  });

  test('until a visitor stops it, who then finds every line', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/tour/three-chambers');
    await expect(page.locator('.tour-road')).toBeVisible();
    await stop(page, 'The ledger');
    const seen = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      const closing = document.querySelector('.closing') as Element;
      const look = () => [...closing.querySelectorAll('.closing-verdict')].filter((e) => e.getBoundingClientRect().top > 0).map((e) => getComputedStyle(e).opacity);
      while (closing.getBoundingClientRect().top > 1200) await frame();
      const before = look();
      window.dispatchEvent(new WheelEvent('wheel'));
      await frame();
      // From here on the page hears of a scroll and of nothing else, so it has to know that the travel is over.
      window.scrollBy({ top: closing.getBoundingClientRect().top - 60, behavior: 'instant' });
      for (let i = 0; i < 4; i += 1) await frame();
      return { before, after: look() };
    });
    expect(seen.before).toEqual(['0', '0', '0']);
    expect(seen.after).toEqual(['1', '1', '1']);
  });
});

test('AC-30 the closing takes the same room for either verdict, also with text twice as large', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const sizes = [...[360, 768, 1440].map((width) => ['100%', width] as const), ...[320, 360, 770, 800, 830, 860, 890, 920, 1440].map((width) => ['200%', width] as const)];
  const rooms: string[][] = [];
  for (const verdict of ['JUSTIFIED', 'NOT JUSTIFIED'] as const) {
    await page.unrouteAll();
    await record(page, allRuled(verdict));
    await page.goto('/tour/the-hall');
    await expect(closingLines(page)).toHaveCount(3);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    const room: string[] = [];
    for (const [size, width] of sizes) {
      await page.setViewportSize({ width, height: 800 });
      room.push(await page.evaluate(([to, wide]) => {
        document.documentElement.style.fontSize = to as string;
        return [to, wide, ...[...document.querySelectorAll('.closing, .closing li')].map((e) => e.getBoundingClientRect().height.toFixed(1))].join(' ');
      }, [size, width]));
    }
    rooms.push(room);
  }
  expect(rooms[0]).toEqual(rooms[1]);
});

test('AC-30 no verdict in the closing is stressed', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await record(page, mixed);
  await page.goto('/tour/the-hall');
  await expect(closingLines(page)).toHaveCount(3);
  const looks = await closingLines(page).evaluateAll((lines) => lines.map((line) => [line, ...line.querySelectorAll('*')].flatMap((e) => [null, '::before', '::after'].map((part) => {
    const style = getComputedStyle(e, part);
    const told = [...style].filter((name) => /^(color|opacity|visibility|filter|transform|content|font|text|letter|word|background|border|outline|box-shadow|padding|list|animation)/.test(name) && !/origin/.test(name));
    return [e.tagName, e.className, e.getAttribute('style'), ...told.map((name) => `${name}: ${style.getPropertyValue(name)}`)].join('\n');
  }))));
  expect(looks[0]?.join()).toContain('font-weight');
  expect(looks[1]).toEqual(looks[0]); // the other verdict
  expect(looks[2]).toEqual(looks[0]);
});
