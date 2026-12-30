import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { anyTrial, record } from './support';

const pages = ['/', '/tour/four-rooms', '/trials', `/trials/${anyTrial.id}`, '/agents', '/how-it-was-built', '/nowhere'];

for (const path of pages) {
  test(`AC-24 ${path} meets WCAG 2.2 AA and fits 360 px`, async ({ page }) => {
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      // The network can be quiet before the page is drawn, and an empty page breaks no rule.
      await expect(page.locator('main').getByRole('heading').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `sideways scroll at ${width}`).toBeLessThanOrEqual(0);
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `at ${width}`).toEqual([]);
    }
  });
}

test('AC-18 the built files hold no key, code or server setting', () => {
  const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(js|css|html|json|md)$/.test(f.name));
  expect(files.length).toBeGreaterThan(5);
  for (const file of files) {
    expect(readFileSync(join(file.parentPath, file.name), 'utf8'), file.name).not.toMatch(/sk-or-|sk-ant-|sk-[A-Za-z0-9]{20}|OPENROUTER_API_KEY|Tribunal__|ANTHROPIC_API_KEY/);
  }
});

test('AC-19 markup in a model answer is shown, not run', async ({ page }) => {
  const evil = '<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>';
  const text = JSON.stringify(anyTrial);
  const trial = JSON.parse(text) as typeof anyTrial;
  for (const a of trial.arguments) a.position = evil;
  for (const r of trial.rulings) if (r.ruling) r.ruling.mainPrinciple = evil;
  await page.route(`**/recordings/${anyTrial.id}.json`, (route) => route.fulfill({ json: trial }));
  await page.goto(`/trials/${anyTrial.id}`);
  await expect(page.getByText(evil).first()).toBeVisible();
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
});

test('AC-24 one long word or model name does not scroll the page sideways at 360 px', async ({ page }) => {
  const long = 'nvidia/nemotron-3.5-super-vl:free'.repeat(5).slice(0, 140);
  const word = 'x'.repeat(140);
  const trial = JSON.parse(JSON.stringify(anyTrial)) as typeof anyTrial;
  for (const a of trial.arguments) {
    Object.assign(a, { position: word, doubt: word, closing: word });
    for (const p of a.arguments) Object.assign(p, { title: word, point: word });
    a.guesses = [{ claim: word, basedOn: ['F1'] }];
  }
  for (const { ruling } of trial.rulings) if (ruling) Object.assign(ruling, { mainPrinciple: word, doubt: word });
  for (const call of trial.budget.calls) Object.assign(call, { requestedModel: word, servedModel: long, outcome: 'rejected', detail: word });
  for (const seat of trial.seats) seat.model = long;
  trial.models = [long];
  trial.panelName = word;
  await page.setViewportSize({ width: 360, height: 800 });
  await record(page, trial);
  for (const path of [`/trials/${trial.id}`, '/trials', '/tour/four-rooms', '/tour/the-hall', '/tour/the-ledger']) {
    await page.goto(path);
    await expect(page.locator('main').getByRole('heading').first()).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    // Every box is checked too, because a clipped page would hide the overflow.
    const wide = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => !e.closest('svg') && e.checkVisibility() && e.getBoundingClientRect().right > window.innerWidth + 1).map((e) => e.className || e.tagName));
    expect(wide, path).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  }
});

test('AC-24 moving to another page moves the focus into it, without a ring around the whole page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).not.toBeFocused();
  await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Agents' }).press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The seven agents');
  await expect(page.locator('main')).toBeFocused();
  expect(await page.locator('main').evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('none');
});
