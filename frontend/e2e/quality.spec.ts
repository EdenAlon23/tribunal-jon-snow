import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { anyTrial } from './support';

const pages = ['/', '/tour/four-rooms', '/trials', `/trials/${anyTrial.id}`, '/agents', '/how-it-was-built', '/nowhere'];

for (const path of pages) {
  test(`AC-24 ${path} meets WCAG 2.2 AA and fits 360 px`, async ({ page }) => {
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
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
