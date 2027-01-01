import { expect, test } from '@playwright/test';
import { anyTrial } from './support';

const trialPage = `/trials/${anyTrial.id}`;
// For one run only: says when the picture of the hammer is asked for, when it is there, and when the hammer falls.
for (let n = 0; n < 150; n++) test(`waits ${n}`, async ({ page }) => {
  const net: string[] = [];
  page.on('request', (r) => r.url().includes('hammer') && net.push(`asked ${r.resourceType()} ${r.url().split('/').pop()}`));
  page.on('requestfailed', (r) => r.url().includes('hammer') && net.push(`failed ${r.failure()?.errorText}`));
  page.on('requestfinished', (r) => r.url().includes('hammer') && net.push('finished'));
  await page.addInitScript(() => {
    const log: string[] = []; Object.assign(window, { diag: log });
    const t = () => Math.round(performance.now()); const Real = window.Image; let pic: HTMLImageElement | undefined;
    window.Image = function () { const i = new Real(); pic = i; log.push(`new ${t()}`); i.addEventListener('load', () => log.push(`load ${t()}`)); i.addEventListener('error', () => log.push(`error ${t()}`)); return i; } as unknown as typeof Image;
    const entries = () => performance.getEntriesByType('resource').filter((e) => e.name.includes('hammer')).map((e) => `${Math.round(e.startTime)}-${Math.round((e as PerformanceResourceTiming).responseEnd)}`).join();
    new MutationObserver(() => { if (document.querySelector('[data-strike=falling]') && !log.some((l) => l.startsWith('fall'))) log.push(`fall ${t()} complete ${pic?.complete} width ${pic?.naturalWidth} entries ${entries()} all ${performance.getEntriesByType('resource').length}`); }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await page.route('**/hammer*.webp', async (route) => { net.push('held'); await new Promise((d) => setTimeout(d, 450)); net.push('let go'); await route.continue().catch((e: unknown) => net.push(`continue: ${String(e)}`)); });
  await page.goto(trialPage);
  await expect(page.locator('[data-strike=falling]').first()).toBeAttached({ timeout: 5000 });
  const late = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.includes('hammer')).length);
  console.log(`DIAG late:${late} ${(await page.evaluate(() => (window as unknown as { diag: string[] }).diag)).join(' | ')} || ${net.join(', ')}`);
  expect(late).toBeGreaterThan(0);
});
