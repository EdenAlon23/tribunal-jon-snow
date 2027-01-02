import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { access, anyTrial, cors, oldPanels, panels, runningTrial, serve, server, stream, summaryOf } from './support';

const id = 'live-1';
const json = (body: unknown, status = 200) => ({ status, headers: cors, json: body });
const finalVerdicts = anyTrial.rulings.map((r) => (r.ruling?.verdict === 'JUSTIFIED' ? 'Justified' : 'Not justified'));

async function start(page: Page, code: string) {
  await page.getByLabel('Access code').fill(code);
  await page.getByRole('button', { name: 'Start the trial' }).click();
}

const open = (page: Page) => page.getByRole('button', { name: 'Start a live trial (a few minutes)' });
const fold = (page: Page) => page.locator('details', { hasText: 'Other panels, with an access code' });
const running = { ...summaryOf(runningTrial('someone-elses')), startedAt: '2027-01-02T10:00:00Z' };

test('AC-31 one press starts the first open panel that can run, without a code, and leads to the trial', async ({ page }) => {
  const sent: { body: unknown; code: string | undefined }[] = [];
  let finished = false;
  await serve(page, {
    panels,
    start: (route) => {
      sent.push({ body: route.request().postDataJSON(), code: route.request().headers()['x-access-code'] });
      return route.fulfill(json({ id }, 202));
    },
    trial: (route) => route.fulfill(json(finished ? { ...anyTrial, id } : runningTrial(id))),
    events: (route) => {
      finished = true;
      return stream(route);
    },
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Run one live' }).click();
  await expect(open(page)).toBeVisible();
  expect(sent, 'nothing starts without the press').toEqual([]);
  await open(page).click();
  await expect(page).toHaveURL(new RegExp(`/trials/${id}$`));
  await expect(page.locator('.verdict')).toHaveText(finalVerdicts);
  expect(sent).toEqual([{ body: { panelId: 'free-models' }, code: undefined }]);
});

test('AC-31 a second press while the first is on its way starts nothing more', async ({ page }) => {
  let asked = 0;
  let answer: (() => void) | undefined;
  await serve(page, {
    panels,
    start: (route) => {
      asked += 1;
      answer = () => void route.fulfill(json({ title: 'Busy' }, 409));
    },
  });
  await page.goto('/trials');
  await fold(page).locator('summary').click();
  await page.getByLabel('Access code').fill(access);
  // Three presses before the browser draws again, one of them on the other way to start.
  await page.evaluate(() => {
    const [first, other] = [...document.querySelectorAll<HTMLButtonElement>('.start .button')];
    first?.click();
    first?.click();
    other?.click();
  });
  const busy = page.getByRole('button', { name: 'Starting the trial…' });
  await expect(busy).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Start the trial', exact: true })).toBeDisabled();
  await busy.click({ force: true });
  await expect.poll(() => answer !== undefined).toBe(true);
  answer?.();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(open(page)).toBeEnabled();
  expect(asked).toBe(1);
});

test('AC-31 a visitor who has gone elsewhere is not pulled to the trial', async ({ page }) => {
  let answer: (() => Promise<void>) | undefined;
  await serve(page, { panels, start: (route) => { answer = () => route.fulfill(json({ id }, 202)); } });
  await page.goto('/trials');
  await open(page).click();
  await expect.poll(() => answer !== undefined).toBe(true);
  await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Agents' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The seven agents');
  const answered = page.waitForEvent('requestfinished', (r) => r.method() === 'POST');
  await answer?.();
  await answered;
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(page).toHaveURL(/\/agents$/);
});

test('AC-17 when another trial is running the page says so and leads to it', async ({ page }) => {
  let asked = false;
  await serve(page, {
    panels,
    start: (route) => {
      asked = true;
      return route.fulfill(json({ title: 'A trial is already running.' }, 409));
    },
    trials: () => (asked ? [running] : []),
    trial: (route) => route.fulfill(json(runningTrial(running.id))),
    events: () => undefined,
  });
  await page.goto('/trials');
  await open(page).click();
  await expect(page.getByRole('alert')).toContainText('Another trial is running, and only one runs at a time. Try again when it has finished.');
  await page.getByRole('link', { name: 'Watch the trial that is running' }).click();
  await expect(page).toHaveURL(new RegExp(`/trials/${running.id}$`));
});

const plain: [number, string][] = [
  [400, 'The free models cannot be reached from the server right now. Try again later. The recorded trials below play meanwhile.'],
  [401, 'The server did not start the trial. Open this page again and try once more.'],
  [409, 'Another trial is running, and only one runs at a time. Try again when it has finished.'],
  [413, 'The server refused the request because it is too large. No trial was started.'],
  [429, 'The server takes no new trial right now. Try again later. The recorded trials below play meanwhile.'],
  [500, 'The server gave no clear answer, so the trial may have started. Look for it in the list below before you try again.'],
  [418, 'The server refused to start the trial. Try again in a minute.'],
];
for (const [status, text] of plain) {
  test(`AC-17 the button answers ${status} with a plain sentence and no word about a code`, async ({ page }) => {
    await serve(page, { panels, start: (route) => route.fulfill(json({ title: 'x' }, status)) });
    await page.goto('/trials');
    await open(page).click();
    await expect(page.getByRole('alert')).toHaveText(text);
    await expect(page.getByRole('link', { name: 'Watch the trial that is running' })).toHaveCount(0);
    await expect(open(page)).toBeEnabled();
  });
}

test('AC-16 AC-32 the panels that need the code wait in a closed fold, and the stand-in is last and not chosen', async ({ page }) => {
  const sent: unknown[] = [];
  await serve(page, { panels, start: (route) => {
    sent.push([route.request().postDataJSON(), route.request().headers()['x-access-code']]);
    return route.fulfill(json({ title: 'Unauthorized' }, 401));
  } });
  await page.goto('/trials');
  await expect(open(page)).toBeVisible();
  await expect(page.getByLabel('Access code')).toBeHidden();
  await fold(page).locator('summary').click();
  await expect(page.getByLabel('Panel').locator('option')).toHaveText(['Paid models', 'Scripted stand-in']);
  await expect(page.getByLabel('Panel')).toHaveValue('paid-models');
  await start(page, 'wrong');
  await expect(fold(page).getByRole('alert')).toHaveText('The access code is not right. Check it and try again.');
  expect(sent).toEqual([[{ panelId: 'paid-models' }, 'wrong']]);
});

const dayIsOver = 'The live trials of today are used up. New ones can start after midnight UTC. The recorded trials below play meanwhile.';
const limited = (title: string) => ({ status: 429, headers: { ...cors, 'Access-Control-Expose-Headers': 'Retry-After', 'Retry-After': '900' }, json: { title } });

test('AC-17 the button says when the day is used up', async ({ page }) => {
  await serve(page, { panels, start: (route) => route.fulfill(limited('No more trials can start today.')) });
  await page.goto('/trials');
  await open(page).click();
  await expect(page.getByRole('alert')).toHaveText(dayIsOver);
});

for (const [title, text] of [
  ['No more trials can start today.', dayIsOver],
  ['Too many wrong access codes from this address. Try again later.', 'Too many wrong codes were sent from here. Try again in about 15 minutes.'],
  ['Slow down', 'Nothing can be started now. Either the live trials of today are used up, or too many wrong codes were sent. Try again in about 15 minutes.'],
] as const) {
  test(`AC-17 with a code, the page says which limit it was: ${title}`, async ({ page }) => {
    await serve(page, { panels, start: (route) => route.fulfill(limited(title)) });
    await page.goto('/trials');
    await fold(page).locator('summary').click();
    await start(page, access);
    await expect(fold(page).getByRole('alert')).toHaveText(text);
  });
}

for (const way of ['button', 'form', 'field'] as const) {
  test(`AC-31 by the keyboard the focus stays where it is, and a second Enter starts nothing more: ${way}`, async ({ page }) => {
    let asked = 0;
    let answer: (() => void) | undefined;
    await serve(page, { panels, start: (route) => {
      asked += 1;
      answer = () => void route.fulfill(json({ title: 'x' }, 409));
    } });
    await page.goto('/trials');
    await fold(page).locator('summary').click();
    await page.getByLabel('Access code').fill(access);
    const button = page.locator(way === 'button' ? '.open-trial .button' : '.start-form .button');
    const held = way === 'field' ? page.getByLabel('Access code') : button;
    await held.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveText('Starting the trial…');
    await expect(button).toBeDisabled();
    expect(await button.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color, getComputedStyle(e).cursor])).toEqual(['rgb(87, 67, 45)', 'rgb(242, 226, 192)', 'progress']);
    await expect(held).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => answer !== undefined).toBe(true);
    answer?.();
    await expect(page.getByRole('alert')).toHaveText('Another trial is running, and only one runs at a time. Try again when it has finished.');
    await expect(button).toBeEnabled();
    await expect(held).toBeFocused();
    expect(asked).toBe(1);
  });
}

test('AC-32 there is no fold when no panel needs the code', async ({ page }) => {
  await serve(page, { panels: panels.filter((p) => !p.needsCode) });
  await page.goto('/trials');
  await expect(open(page)).toBeVisible();
  await expect(page.locator('.start details')).toHaveCount(0);
  await expect(page.getByLabel('Access code')).toHaveCount(0);
});

test('AC-16 AC-32 a server from before the field gets the form with the code, and the stand-in is not chosen', async ({ page }) => {
  await serve(page, { panels: oldPanels });
  await page.goto('/trials');
  await expect(page.getByLabel('Access code')).toBeVisible();
  await expect(page.getByLabel('Panel')).toHaveValue('free-models');
  await expect(page.getByLabel('Panel').locator('option')).toHaveText(['Free models', 'Paid models', 'Scripted stand-in']);
  await expect(open(page)).toHaveCount(0);
  await expect(page.locator('.start details')).toHaveCount(0);
});

for (const [width, height] of [[360, 740], [768, 1024], [1440, 900]] as const) {
  test(`AC-31 AC-32 at ${width} px the live trial stands above the list, its button in the first window, and every state fits`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await serve(page, { panels, start: (route) => route.fulfill(json({ title: 'x' }, 409)), trials: () => [running] });
    await page.goto('/trials');
    await expect(open(page)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.trial-list a').first()).toBeVisible();
    const below = (a: string, b: string) => page.evaluate(([x, y]) => (document.querySelector(x as string) as Element).getBoundingClientRect().bottom <= (document.querySelector(y as string) as Element).getBoundingClientRect().top, [a, b]);
    expect(await below('.start', '.trial-list')).toBe(true);
    await open(page).click();
    await expect(page.getByRole('link', { name: 'Watch the trial that is running' })).toBeVisible();
    await fold(page).locator('summary').click();
    expect(await below('.start', '.trial-list')).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  test(`AC-32 at ${width} px the list hardly moves when the server wakes up`, async ({ page }) => {
    let wake: (() => void) | undefined;
    await page.setViewportSize({ width, height });
    await serve(page, { panels });
    await page.route(`${server}/api/health`, (route) => { wake = () => void route.fulfill(json({ status: 'ok', liveTrials: true })); });
    await page.goto('/trials');
    await expect(page.getByText('The live server was asleep and is waking up.')).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => document.fonts.ready);
    const top = () => page.locator('.trial-list').evaluate((e) => e.getBoundingClientRect().top);
    await expect(page.locator('.trial-list a').first()).toBeVisible();
    const before = await top();
    wake?.();
    await expect(open(page)).toBeVisible();
    expect(Math.abs(await top() - before)).toBeLessThan(24);
  });
}

test('AC-18 a live trial is started with a code that is sent once and kept nowhere, and followed to its end', async ({ page }) => {
  let finished = false;
  await serve(page, {
    start: (route) => route.fulfill(route.request().headers()['x-access-code'] === access ? json({ id }, 202) : json({ title: 'Unauthorized' }, 401)),
    trial: (route) => route.fulfill(json(finished ? { ...anyTrial, id } : runningTrial(id))),
    events: (route) => {
      finished = true;
      return stream(route);
    },
  });
  await page.goto('/trials');
  await start(page, 'wrong');
  await expect(page.getByRole('alert')).toHaveText('The access code is not right. Check it and try again.');
  await start(page, access);
  await expect(page).toHaveURL(new RegExp(`/trials/${id}$`));
  await expect(page.locator('.verdict')).toHaveText(finalVerdicts);
  await expect(page.locator('.ledger .call')).toHaveCount(anyTrial.budget.calls.length);

  const kept = await page.evaluate(() => [
    ...Object.entries({ ...localStorage }).flat(), ...Object.entries({ ...sessionStorage }).flat(),
    document.cookie, location.href, JSON.stringify(history.state), document.documentElement.outerHTML,
    ...[...document.querySelectorAll('input')].map((i) => i.value),
  ].join('\n'));
  expect(kept).not.toContain(access);
});

test('AC-22 a start that gets no answer says the trial may be running, and shows it', async ({ page }) => {
  let started = false;
  await serve(page, {
    start: (route) => {
      started = true;
      return route.abort('timedout');
    },
    trials: () => (started ? [{ ...summaryOf(runningTrial(id)), panelName: 'Several models' }] : []),
  });
  await page.goto('/trials');
  await start(page, access);
  await expect(page.getByRole('alert')).toContainText('may have started');
  await expect(page.locator('.trial-list')).toContainText('Running now');
});

test('AC-22 a start waits as long as a sleeping server needs', async ({ page }) => {
  await page.clock.install();
  let answer: (() => void) | undefined;
  await serve(page, {
    start: (route) => {
      answer = () => void route.fulfill(json({ title: 'Unauthorized' }, 401));
    },
  });
  // The browser's own timeouts do not follow the test clock, so record what the page asks for.
  await page.addInitScript(() => {
    const original = AbortSignal.timeout.bind(AbortSignal);
    (window as unknown as { limits: number[] }).limits = [];
    AbortSignal.timeout = (ms) => {
      (window as unknown as { limits: number[] }).limits.push(ms);
      return original(ms);
    };
  });
  await page.goto('/trials');
  await start(page, access);
  await expect.poll(() => answer !== undefined).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { limits: number[] }).limits.at(-1))).toBeGreaterThanOrEqual(60_000);
  answer?.();
  await expect(page.getByRole('alert')).toContainText('The access code is not right.');
});

test('an access code typed on another keyboard is not sent', async ({ page }) => {
  let asked = 0;
  await serve(page, { start: (route) => {
    asked += 1;
    return route.abort();
  } });
  await page.goto('/trials');
  await start(page, 'שלום1234');
  await expect(page.getByRole('alert')).toContainText('The access code is not right.');
  expect(asked).toBe(0);
});

test('while a trial runs, no calls or costs are claimed', async ({ page }) => {
  await serve(page, { trial: (route) => route.fulfill(json(runningTrial(id))), events: () => undefined });
  await page.goto(`/trials/${id}`);
  await expect(page.getByText('The calls and costs appear when the trial ends.')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('$0.00');
  await expect(page.locator('main')).not.toContainText('0 calls');
});

test.describe('AC-22 when the event stream drops', () => {
  test('and the trial still runs, the page follows it again', async ({ page }) => {
    let streams = 0;
    await serve(page, {
      trial: (route) => route.fulfill(json(streams > 1 ? { ...anyTrial, id } : runningTrial(id))),
      events: (route) => {
        streams += 1;
        return streams === 1 ? route.fulfill({ status: 502, headers: cors }) : stream(route);
      },
    });
    await page.goto(`/trials/${id}`);
    await expect(page.locator('.verdict')).toHaveText(finalVerdicts, { timeout: 10_000 });
    await expect(page.locator('.connection')).toHaveCount(0);
    expect(streams).toBe(2);
  });

  test('and the trial failed meanwhile, the page says that it failed', async ({ page }) => {
    let dropped = false;
    const failure = 'The server restarted while this trial was running.';
    await serve(page, {
      trial: (route) => route.fulfill(json(dropped ? { ...runningTrial(id), status: 'failed', failure } : runningTrial(id))),
      events: (route) => {
        dropped = true;
        return stream(route, 5);
      },
    });
    await page.goto(`/trials/${id}`);
    await expect(page.getByRole('alert')).toContainText(failure, { timeout: 10_000 });
    await expect(page.locator('.floor-plan')).toContainText('No argument');
    await expect(page.locator('.floor-plan')).not.toContainText(/Writing|Waiting/);
    await expect(page.locator('.connection')).toHaveCount(0);
  });

  test('and the server stays away, the page claims nothing about the trial and lets the visitor try again', async ({ page }) => {
    let up = true;
    let asked = 0;
    await page.clock.install();
    await serve(page, {
      trial: (route) => {
        asked += 1;
        return up ? route.fulfill(json(asked > 1 ? { ...anyTrial, id } : runningTrial(id))) : route.abort();
      },
      events: (route) => {
        up = false;
        return route.fulfill({ status: 502, headers: cors });
      },
    });
    await page.goto(`/trials/${id}`);
    const notice = page.locator('.connection');
    await expect(notice).toContainText('The connection to the live server was lost.');
    // The first opening, then six more tries, each after a longer wait.
    await expect.poll(async () => {
      await page.clock.runFor(5_000); // small steps, or the requests time out on this clock too
      return asked;
    }, { timeout: 20_000, intervals: [100] }).toBe(7);
    for (let i = 0; i < 12; i += 1) await page.clock.runFor(5_000);
    await page.waitForTimeout(300);
    expect(asked, 'the page gives up after a while').toBe(7);
    await expect(page.locator('main')).not.toContainText(/running now|goes on|Reading the four arguments/i);

    up = true;
    await notice.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('.verdict')).toHaveText(finalVerdicts);
    await expect(notice).toHaveCount(0);
  });

  test('and only the finished record is missing, the page fetches it again', async ({ page }) => {
    let asked = 0;
    await serve(page, {
      trial: (route) => {
        asked += 1;
        if (asked === 1) return route.fulfill(json(runningTrial(id)));
        return asked === 2 ? route.abort() : route.fulfill(json({ ...anyTrial, id }));
      },
    });
    await page.goto(`/trials/${id}`);
    await expect(page.locator('.ledger .call')).toHaveCount(anyTrial.budget.calls.length, { timeout: 10_000 });
    await expect(page.locator('.connection')).toHaveCount(0);
  });
});
