import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { judgeIds } from '../src/utils/trialState';
import type { Trial } from '../src/models/contract';
import { anyTrial, cors, record, runningTrial, serve } from './support';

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
    const log = { falls: [] as string[], begun: 0, over: 0, shifts: 0, focus: [] as string[] };
    Object.assign(window, { log });
    const before = new Map<Element, string | null>();
    new MutationObserver(() => {
      const now = [...document.querySelectorAll('[data-strike]')];
      for (const strike of now) {
        const phase = strike.getAttribute('data-strike');
        if (phase === 'falling' && before.get(strike) !== 'falling') {
          log.falls.push(strike.closest('li')?.getAttribute('data-verdict-of') ?? '');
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
interface Log { falls: string[]; begun: number; over: number; shifts: number; focus: string[] }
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
  test(`AC-28 afterwards the page looks exactly as it does without the motion at ${width} px`, async ({ browser }) => {
    const shots: Buffer[] = [];
    const boxes: string[] = [];
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
      const page = await context.newPage();
      await record(page, mixed);
      await page.goto(trialPage);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      const measure = () => page.locator('.verdict, .judge-name, .trial h2').evaluateAll((all) => JSON.stringify(all.map((e) => [e.getBoundingClientRect().height, (e as HTMLElement).offsetTop])));
      if (reducedMotion === 'no-preference') {
        await expect(page.locator('[data-strike=falling]').first()).toBeAttached();
        boxes.push(await measure());
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await expect(strikes(page)).toHaveCount(0, { timeout: 6000 });
      }
      boxes.push(await measure());
      shots.push(await page.screenshot());
      const { violations } = await new AxeBuilder({ page }).include('.verdicts').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      await context.close();
    }
    expect(new Set(boxes).size).toBe(1);
    expect(shots[0]?.equals(shots[1] as Buffer)).toBe(true);
  });
}

test('AC-28 the motion is the same for either verdict', async ({ page }) => {
  await record(page, mixed);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(trialPage);
  const motions = await page.evaluate(async (ids) => {
    const seen: Record<string, string> = {};
    while (Object.keys(seen).length < ids.length) {
      for (const id of ids) {
        const line = document.querySelector(`[data-verdict-of="${id}"] .verdict:has([data-strike=falling])`);
        if (!line || seen[id]) continue;
        // The words differ in width, so sizes are read from what lies over them.
        seen[id] = JSON.stringify([
          line.getAnimations({ subtree: true }).map((a) => [(a as CSSAnimation).animationName, ((a.effect as KeyframeEffect).target as Element).getAttribute('class')?.replace(/ (one|two)-lines?/, ''),
            a.effect?.getComputedTiming().delay, a.effect?.getComputedTiming().duration, (a.effect as KeyframeEffect).getKeyframes()]).filter(([name]) => name !== 'frost-forms'),
          ...[...line.querySelectorAll('.strike, .strike-hammer')].map((e) => { const s = getComputedStyle(e); return [...[s.width, s.height, s.left].map((x) => Math.round(parseFloat(x) * 10)), s.zIndex, s.filter]; }),
        ]);
      }
      await new Promise(requestAnimationFrame);
    }
    return ids.map((id) => seen[id] ?? '');
  }, judgeIds);
  expect(motions[0]).toContain('hammer-falls');
  expect(motions[0]).toContain('iron-cools');
  for (const motion of motions) {
    let at = 0;
    while (at < motion.length && motion[at] === motions[0]?.[at]) at += 1;
    expect(motion.slice(at, at + 200), 'differs from the first one from here').toBe(motions[0]?.slice(at, at + 200));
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
  ['a scroll without a wheel', (page) => page.evaluate(() => window.scrollBy(0, 40))],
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
