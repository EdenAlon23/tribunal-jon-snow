import { expect, test, type Page } from '@playwright/test';
import { anyTrial, record } from './support';
import { halts, stops } from '../src/utils/halts';

const inView = (page: Page, slug: string) =>
  expect.poll(() => page.locator(`#${slug}`).evaluate((e) => Math.round(e.getBoundingClientRect().top)), { timeout: 8000 });

test('AC-21 the keyboard walks every stop in order and back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tour');
  await expect(page).toHaveURL(/\/tour\/the-gate$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Was Jon Snow justified');
  // The road is drawn once the page listens to the keyboard.
  await expect(page.locator('.tour-road')).toBeVisible();
  for (const halt of halts.slice(1)) {
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(new RegExp(`/tour/${halt.slug}$`));
    await expect(page.locator(`#${halt.slug}`)).toBeInViewport();
  }
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/the-hall$/);
});

test('AC-21 the mouse travels along the road, and the arrival has focus', async ({ page }) => {
  await page.goto('/tour/the-gate');
  await page.getByRole('link', { name: 'Next: The record' }).click();
  await inView(page, 'the-record').toBe(24);
  await expect(page.getByRole('heading', { name: 'The record' })).toBeFocused();
  await page.getByRole('navigation', { name: 'Tour stops' }).getByRole('link', { name: 'The passage' }).click();
  await inView(page, 'the-passage').toBe(24);
  await page.goBack();
  await expect(page).toHaveURL(/the-record$/);
  await inView(page, 'the-record').toBe(24);
});

test('AC-21 scrolling by hand moves the address along', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/tour/the-gate');
  await expect(page.locator('.tour-road')).toBeVisible();
  await page.locator('#tyrion-lannister').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY));
  await expect(page).toHaveURL(/tyrion-lannister$/);
  await page.getByRole('link', { name: 'Next: Grey Worm' }).tap();
  await expect(page).toHaveURL(/grey-worm$/);
  await inView(page, 'grey-worm').toBe(24);
  await context.close();
});

test('AC-21 scrolling fast past several stops does not pull the view back', async ({ page }) => {
  await page.goto('/tour/the-gate');
  await expect(page.locator('.tour-road')).toBeVisible();
  const moved = await page.evaluate(async () => {
    // A headless browser may leave out a frame, so do not wait for one for ever.
    const frame = () => Promise.race([new Promise(requestAnimationFrame), new Promise((done) => setTimeout(done, 100))]);
    const down = ['the-record', 'four-rooms', 'daenerys-targaryen', 'tyrion-lannister', 'grey-worm', 'the-passage', 'three-chambers', 'the-hall'];
    let worst = 0;
    for (let round = 0; round < 5; round += 1) {
      for (const id of [...down, ...down.slice(0, -1).reverse(), ...down.slice(1)]) {
        document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
        await frame();
      }
      const left = window.scrollY;
      await new Promise((done) => setTimeout(done, 400));
      worst = Math.max(worst, Math.abs(window.scrollY - left));
    }
    return worst;
  });
  expect(moved).toBeLessThan(2);
  await expect(page).toHaveURL(/\/tour\/the-hall$/);
});

test('AC-21 a visitor can leave and come back at any stop', async ({ page }) => {
  for (const { slug, stop } of stops) {
    await page.goto(`/tour/${slug}`);
    await expect(page.locator(`#${slug}`)).toBeInViewport();
    await expect(page.getByRole('navigation', { name: 'Tour stops' }).locator('[aria-current=step]')).toContainText(stops[stop - 1]?.name ?? '');
    // The keyboard goes on from the stop, not from the top of the page.
    await expect(page.locator(`#${slug} [data-arrive]`).first()).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await page.locator(`#${slug}`).evaluate((e) => {
      const now = document.activeElement as Element;
      return now !== document.body && Boolean(e.compareDocumentPosition(now) & Node.DOCUMENT_POSITION_FOLLOWING);
    })).toBe(true);
  }
  await page.goto('/');
  await page.getByRole('link', { name: 'Go back to where you were: The ledger' }).click();
  await expect(page).toHaveURL(/the-ledger$/);
});

test('AC-21 an unknown stop leads to the gate', async ({ page }) => {
  await page.goto('/tour/the-cellar');
  await expect(page).toHaveURL(/the-gate$/);
});

test('AC-24 with reduced motion the view cuts to the next room', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tour/the-gate');
  await expect(page.locator('.tour-road')).toBeVisible();
  const heights = await page.evaluate(async () => {
    const seen: number[] = [];
    window.addEventListener('scroll', () => seen.push(window.scrollY));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    return new Set(seen).size;
  });
  expect(heights).toBe(1);
});

for (const width of [360, 390, 768, 1440]) {
  test(`the road and the arguments never cross a text at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/tour/the-gate');
    await expect(page.locator('.tour-road')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const hits = await page.evaluate(() => {
      const road = document.querySelector('.tour-road') as SVGSVGElement;
      const origin = road.getBoundingClientRect();
      const texts = [...document.querySelectorAll('.tour h1, .tour h2, .tour h3, .tour h4, .tour p, .tour li, .tour dd, .tour dt, .tour summary, .tour td')].filter((e) => e.checkVisibility()).flatMap((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map((r) => ({ r, text: e.textContent?.slice(0, 40) }));
      });
      const found = new Set<string>();
      for (const path of road.querySelectorAll<SVGPathElement>('path.strand, path.road-bed, path.ruling-line')) {
        const length = path.getTotalLength();
        for (let i = 0; i < length; i += 8) {
          const p = path.getPointAtLength(i);
          const x = p.x + origin.left;
          const y = p.y + origin.top;
          for (const { r, text } of texts) if (x > r.left && x < r.right && y > r.top && y < r.bottom) found.add(`${path.getAttribute('class')}: ${text}`);
        }
      }
      return [...found];
    });
    expect(hits).toEqual([]);
  });
}

for (const width of [390, 1440]) {
  test(`AC-24 the tour bar never hides what has focus at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/tour/the-gate');
    await expect(page.locator('.tour-road')).toBeVisible();
    const seen = new Set<string>();
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press('Tab');
      const now = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement;
        const bar = document.querySelector('.guide-bar') as HTMLElement;
        if (!e.closest('.tour')) return null;
        return { text: e.textContent, hidden: e.getBoundingClientRect().bottom > bar.getBoundingClientRect().top };
      });
      if (!now) continue;
      seen.add(now.text ?? '');
      expect(now.hidden, now.text ?? '').toBe(false);
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  test(`AC-23 every stop of a scripted trial shows the label on its first screen at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await record(page, { ...anyTrial, scripted: true });
    for (const { slug } of halts) {
      await page.goto(`/tour/${slug}`);
      await expect(page.locator('.guide-bar').getByText('Scripted, no model')).toBeInViewport({ ratio: 1 });
    }
    await page.unrouteAll();
    await record(page, { ...anyTrial, scripted: false });
    await page.goto('/tour/the-hall');
    await expect(page.locator('.tour-road')).toBeVisible();
    await expect(page.getByText(/scripted/i)).toHaveCount(0);
  });
}

test('AC-24 the tour bar never breaks a stop name inside a word', async ({ page }) => {
  for (const width of [768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    for (const { slug } of halts) {
      await page.goto(`/tour/${slug}`);
      await expect(page.locator('.guide-bar .station-name')).toHaveCount(7);
      await page.evaluate(() => document.fonts.ready);
      const broken = await page.locator('.guide-bar .station-name').evaluateAll((names) => names.flatMap((name) => {
        const text = name.firstChild as Text;
        return [...text.data.matchAll(/\S+/g)].filter((word) => {
          const range = document.createRange();
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          return new Set([...range.getClientRects()].map((r) => r.top)).size > 1;
        }).map((word) => word[0]);
      }));
      expect(broken, `${slug} at ${width} px`).toEqual([]);
    }
  }
});
