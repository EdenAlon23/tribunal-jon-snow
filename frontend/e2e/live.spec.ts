import { expect, test, type Page } from '@playwright/test';
import { access, anyTrial, cors, runningTrial, serve, stream, summaryOf } from './support';

const id = 'live-1';
const json = (body: unknown, status = 200) => ({ status, headers: cors, json: body });
const finalVerdicts = anyTrial.rulings.map((r) => (r.ruling?.verdict === 'JUSTIFIED' ? 'Justified' : 'Not justified'));

async function start(page: Page, code: string) {
  await page.getByLabel('Access code').fill(code);
  await page.getByRole('button', { name: 'Start the trial' }).click();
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
