import { expect, test } from '@playwright/test';
import { relatesVerdicts } from '../src/test/relations';
import { halts } from '../src/utils/halts';
import { anyTrial, caseFile, cors, record, server } from './support';

const verdicts = (page: import('@playwright/test').Page) => page.getByRole('list', { name: 'The three verdicts' }).getByRole('listitem');

test('AC-20 the three verdicts come first, together, side by side', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/trials/${anyTrial.id}`);
  await expect(verdicts(page)).toHaveCount(3);
  const boxes = await verdicts(page).evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
  expect(new Set(boxes.map((b) => b.top)).size).toBe(1);
  expect(boxes.every((b) => b.bottom < 900)).toBe(true);
  const reasons = await page.getByRole('heading', { name: 'The reasons' }).boundingBox();
  const full = await page.getByRole('heading', { name: 'The four arguments' }).boundingBox();
  expect(reasons?.y).toBeGreaterThan(boxes[0]?.bottom ?? 0);
  expect(full?.y).toBeGreaterThan(reasons?.y ?? 0);
  await expect(page.locator('details.argument[open]')).toHaveCount(0);
  await expect(page.locator('details.argument')).toHaveCount(4);
});

test('AC-20 on a phone all three verdicts fit the first screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trials/${anyTrial.id}`);
  await expect(verdicts(page).nth(2)).toBeInViewport({ ratio: 1 });
});

test('AC-05 no page relates the verdicts to each other, in its text, its title or its labels', async ({ page }) => {
  for (const path of ['/', ...halts.map((h) => `/tour/${h.slug}`), '/trials', `/trials/${anyTrial.id}`, '/agents', '/how-it-was-built']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    const said = await page.evaluate(() => {
      const attributes = ['title', 'alt', 'aria-label', 'aria-description', 'aria-valuetext', 'placeholder'];
      const labels = [...document.querySelectorAll('*')].flatMap((e) => attributes.map((name) => e.getAttribute(name) ?? ''));
      // The agents' own words, the case, the prompts and the log may use any number. Everything else is the site speaking.
      document.querySelectorAll('.reasons-row, .verdict-reason, .event-log, .argument, .advocate .room, .charge, .prompt, .record, .chamber, .ledger tbody').forEach((e) => e.remove());
      return [document.title, ...labels, document.body.innerText].join('\n');
    });
    // Names of models and panels hold digits that mean nothing here.
    const names = [anyTrial.panelName, ...anyTrial.models];
    expect(relatesVerdicts(names.reduce((text, name) => text.replaceAll(name, ''), said)), path).toEqual([]);
  }
});

test('AC-08 a cited fact opens in place', async ({ page }) => {
  await page.goto(`/trials/${anyTrial.id}`);
  const first = anyTrial.rulings[0]?.ruling?.reasons[0]?.facts[0] ?? '';
  await page.getByRole('button', { name: `Show agreed fact ${first}` }).first().click();
  await expect(page.locator('.fact-popover')).toContainText(caseFile.chargeSheet.facts.find((f) => f.id === first)?.text ?? 'missing');
  await page.keyboard.press('Escape');
  await expect(page.locator('.fact-popover')).toBeHidden();
});

test('AC-22 a recorded trial plays with no backend', async ({ page }) => {
  await page.goto(`/trials/${anyTrial.id}`);
  const log = page.getByRole('log').getByRole('listitem');
  await expect(log).toHaveCount(anyTrial.events.length);
  await page.getByRole('button', { name: 'Replay the trial' }).click();
  await expect(log).not.toHaveCount(anyTrial.events.length);
  await expect(page.getByRole('log')).toContainText(anyTrial.events[0]?.message ?? '');
  await page.getByRole('button', { name: 'Pause the replay' }).click();
  await expect(page.getByRole('button', { name: 'Go on with the replay' })).toBeVisible();
  const [protocol] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download the protocol' }).click()]);
  expect(await protocol.failure()).toBeNull();
});

test('AC-22 with the backend down the site says so and the recordings still open', async ({ page }) => {
  await page.goto('/trials');
  await expect(page.getByText('The live server is not answering, so no trial can be started now. The recorded trials above work without it.')).toBeVisible();
  await page.locator('.trial-list a').first().click();
  await expect(verdicts(page)).toHaveCount(3);
});

test('AC-22 while the backend wakes up the site says so', async ({ page }) => {
  await page.route(`${server}/api/health`, () => undefined);
  await page.goto('/trials');
  await expect(page.getByText('The live server was asleep and is waking up.')).toBeVisible({ timeout: 6000 });
  await expect(page.locator('.trial-list a').first()).toBeVisible();
});

test('AC-23 a scripted trial is labelled wherever it appears, and a real one is not', async ({ page }) => {
  const places = ['/tour/the-gate', '/tour/the-hall', `/trials/${anyTrial.id}`];
  await record(page, { ...anyTrial, scripted: true });
  for (const path of places) {
    await page.goto(path);
    const place = path.startsWith('/tour') ? page.locator(`#${path.split('/').at(-1)}`) : page.locator('.trial');
    await expect(place.locator('.scripted-note')).toBeVisible();
  }
  await page.goto('/trials');
  await expect(page.getByText('Scripted, no model')).toBeVisible();

  await page.unrouteAll();
  await record(page, { ...anyTrial, scripted: false, panelName: 'One model', models: ['some-model'] });
  for (const path of [...places, '/trials']) {
    await page.goto(path);
    await expect(page.getByText('Jon Snow').first().or(page.locator('.trial-list a')).first()).toBeAttached();
    await expect(page.locator('.scripted-note, .scripted-tag')).toHaveCount(0);
  }
});

test('AC-10 a judge without a verdict has an empty place with the reason, in the trial and the tour', async ({ page }) => {
  const rulings = anyTrial.rulings.map((r, i) => (i === 1 ? { ...r, state: 'not-recorded' as const, ruling: null, reason: 'Three answers were refused.' } : r));
  await record(page, { ...anyTrial, status: 'incomplete', rulings });
  for (const path of [`/trials/${anyTrial.id}`, '/tour/the-hall']) {
    await page.goto(path);
    await expect(verdicts(page).nth(1)).toContainText('No verdict was recorded');
    await expect(verdicts(page).nth(1)).toContainText('Three answers were refused.');
    await expect(verdicts(page)).toHaveCount(3);
  }
});

test('AC-10 a trial that stopped says why and shows no verdict', async ({ page }) => {
  await record(page, {
    ...anyTrial, status: 'failed', failure: 'Grey Worm gave no valid argument in three attempts.', arguments: anyTrial.arguments.slice(0, 3),
    rulings: anyTrial.rulings.map((r) => ({ ...r, state: 'pending', ruling: null })),
  });
  await page.goto(`/trials/${anyTrial.id}`);
  await expect(page.getByRole('alert')).toContainText('Grey Worm gave no valid argument in three attempts.');
  await expect(page.getByText('The trial stopped before this judge could rule.')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'The reasons' })).toHaveCount(0);
  await page.goto('/tour/the-gate');
  await expect(page.getByRole('alert')).toContainText('The tour could not be opened');
});

test('a trial that does not exist says so', async ({ page }) => {
  await page.route(`${server}/api/trials/nope`, (route) => route.fulfill({ status: 404, headers: cors, json: { title: 'Not found' } }));
  await page.goto('/trials/nope');
  await expect(page.getByRole('alert')).toContainText('There is no trial with this address');
});

test('with nothing recorded the list says so', async ({ page }) => {
  await page.route('**/recordings/index.json', (route) => route.fulfill({ json: [] }));
  await page.goto('/trials');
  await expect(page.getByText('No trial has been recorded yet.')).toBeVisible();
});
