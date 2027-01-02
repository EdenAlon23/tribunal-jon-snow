import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Trial, Verdict } from '../src/models/contract';
import { anyTrial, record } from './support';

const trialPage = `/trials/${anyTrial.id}`;
const pages = ['/', '/tour/the-gate', '/tour/the-hall', '/trials', trialPage, '/agents', '/how-it-was-built', '/nowhere'];
const ruled = (verdict: Verdict): Trial => ({
  ...anyTrial,
  rulings: anyTrial.rulings.map((r) => ({ ...r, state: 'recorded', reason: null, ruling: { ...(r.ruling ?? anyTrial.rulings.find((x) => x.ruling)?.ruling), agentId: r.agentId, verdict } as NonNullable<typeof r.ruling> })),
});

/** The page is drawn, has its fonts and has stopped growing. The network can be quiet before any of that is true. */
const settled = async (page: Page) => {
  await expect(page.locator('main').getByRole('heading').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  let before = '';
  await expect.poll(async () => {
    const now = await page.evaluate(() => `${document.documentElement.scrollHeight} ${document.body.textContent}`);
    const same = now === before;
    before = now;
    return same;
  }, { intervals: [300], timeout: 20_000 }).toBe(true);
};
/** Everything around the text that is running now. The hammer is AC-28. */
const moving = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => {
  const on = (a.effect as KeyframeEffect | null)?.target;
  return a.playState === 'running' && on?.closest('.stone-hall, .courtroom, .gate-stone');
}).length);
/** The two margins, as a visitor sees them. */
const margins = async (page: Page) => {
  const { width = 0, height = 0 } = page.viewportSize() ?? {};
  const side = await page.locator('.sheet').evaluate((e) => Math.floor(e.getBoundingClientRect().left) - 60); // the page throws a shadow this far
  const shot = (x: number) => page.screenshot({ clip: { x, y: 0, width: side, height }, style: '.firelight { visibility: hidden }' });
  return [await shot(0), await shot(width - side)].map((b) => b.toString('base64'));
};

test('AC-29 the hall is the same on every page and whatever the verdicts are', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const seen = new Set<string>();
  const built = new Set<string>();
  const look = async (path: string) => {
    await page.goto(path);
    await expect(page.locator('main').getByRole('heading').first()).toBeVisible();
    await settled(page);
    seen.add((await margins(page)).join());
    built.add(await page.locator('.stone-hall').evaluate((e) => e.outerHTML));
  };
  for (const path of pages) await look(path);
  for (const verdict of ['JUSTIFIED', 'NOT JUSTIFIED'] as const) {
    await page.unrouteAll();
    await record(page, ruled(verdict));
    for (const path of [trialPage, '/tour/the-hall']) await look(path);
  }
  expect(built.size).toBe(1);
  expect(seen.size).toBe(1);
});

test('AC-29 the motion is the same for either verdict', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const seen = new Set<string>();
  for (const verdict of ['JUSTIFIED', 'NOT JUSTIFIED'] as const) {
    await page.unrouteAll();
    await record(page, ruled(verdict));
    await page.goto(trialPage);
    await expect(page.locator('.verdict')).toHaveCount(3);
    seen.add(await page.evaluate(() => JSON.stringify(document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest('.stone-hall'))
      .map((a) => [(a as CSSAnimation).animationName, a.effect?.getTiming(), (a.effect as KeyframeEffect).getKeyframes()]))));
  }
  expect(seen.size).toBe(1);
  expect([...seen][0]).toContain('fire-burns');
});

test('AC-29 the hall covers nothing, shifts nothing, takes no click and says nothing', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { shifts: 0 });
    new PerformanceObserver((list) => { for (const e of list.getEntries()) (window as unknown as { shifts: number }).shifts += (e as unknown as { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of pages) {
    await page.goto(path);
    await settled(page);
    await page.waitForTimeout(400);
    const found = await page.evaluate(() => {
      const hall = document.querySelector('.stone-hall') as HTMLElement;
      const hit: string[] = [];
      for (let x = 5; x < innerWidth; x += 45) for (let y = 5; y < innerHeight; y += 45) if (hall.contains(document.elementFromPoint(x, y))) hit.push(`${x},${y}`);
      // What a closed fold holds has no place on the page, and the browser may measure it or not.
      const all = [...document.querySelectorAll('.site-header *, main *')].filter((e) => e.checkVisibility());
      const boxes = () => all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); });
      const before = boxes();
      const { zIndex, pointerEvents, position } = getComputedStyle(hall);
      hall.style.display = 'none';
      const after = boxes();
      const moved = all.flatMap((e, i) => (before[i] === after[i] ? [] : [`${e.tagName} ${e.getAttribute('class')} ${before[i]} > ${after[i]}`]));
      hall.style.display = '';
      return { hit, moved, zIndex, pointerEvents, position };
    });
    expect(found, path).toEqual({ hit: [], moved: [], zIndex: '-1', pointerEvents: 'none', position: 'fixed' });
    expect(await page.locator('.stone-hall').getAttribute('aria-hidden')).toBe('true');
    // The hall alone. Late fonts may move the page, and that has nothing to do with it.
    await page.evaluate(() => Object.assign(window, { shifts: 0 }));
    await page.waitForTimeout(400);
    if (!path.startsWith('/trials/') && path !== '/tour/the-hall') expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts), path).toBe(0);
  }
});

test('AC-29 torches burn beside the page, only by transform and opacity, and the two are not in step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/trials');
  await settled(page);
  expect(await moving(page)).toBeGreaterThan(8);
  const [before, after] = [await margins(page), await page.waitForTimeout(500).then(() => margins(page))];
  expect(after[0]).not.toBe(before[0]);
  expect(after[1]).not.toBe(before[1]);
  const { changed, times } = await page.evaluate(() => {
    const all = document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest('.stone-hall'));
    return {
      changed: [...new Set(all.flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k))))].filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)).sort(),
      times: all.filter((a) => (a as CSSAnimation).animationName === 'fire-burns').map((a) => a.effect?.getTiming().duration),
    };
  });
  expect(changed).toEqual(['opacity', 'transform']);
  expect(new Set(times).size).toBe(2);
});

const quiet = async (page: Page) => {
  await expect.poll(() => moving(page)).toBe(0);
  const before = await page.screenshot();
  await page.waitForTimeout(500);
  expect((await page.screenshot()).equals(before)).toBe(true);
};

for (const path of ['/', '/tour/the-gate', '/trials']) {
  test(`AC-29 with reduced motion ${path} stands still and offers no button`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await settled(page);
    await quiet(page);
    await expect(page.locator('.stone-hall')).toBeVisible();
    await expect(page.locator('.firelight')).toBeHidden();
  });

  test(`AC-29 one button stops ${path} by the keyboard, on every page and after a reload`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    await settled(page);
    expect(await moving(page)).toBeGreaterThan(8);
    const button = page.getByRole('button', { name: 'Stop the firelight' });
    const key = path.startsWith('/tour') ? 'Shift+Tab' : 'Tab'; // the tour puts the keyboard at its stop, past the header
    for (let i = 0; i < 12 && !(await button.evaluate((e) => e === document.activeElement)); i += 1) await page.keyboard.press(key);
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Start the firelight' })).toBeFocused();
    await quiet(page);
    await page.reload();
    await settled(page);
    await quiet(page);
    await page.goto(path === '/' ? '/agents' : '/');
    await settled(page);
    await quiet(page);
    await page.getByRole('button', { name: 'Start the firelight' }).click();
    expect(await moving(page)).toBeGreaterThan(8);
  });
}

test('AC-29 the light stands still while the tab is hidden', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { away: false });
    Object.defineProperty(document, 'hidden', { get: () => (window as unknown as { away: boolean }).away });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settled(page);
  const turn = (away: boolean) => page.evaluate((to) => { Object.assign(window, { away: to }); document.dispatchEvent(new Event('visibilitychange')); }, away);
  await turn(true);
  await quiet(page);
  await turn(false);
  await expect.poll(() => moving(page)).toBeGreaterThan(8);
});

test('AC-29 the button works when the browser refuses to store anything', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('denied', 'SecurityError'); } }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/trials');
  await page.getByRole('button', { name: 'Stop the firelight' }).click();
  await quiet(page);
  expect(errors).toEqual([]);
});

for (const width of [360, 768, 1279]) {
  test(`AC-29 at ${width} px the page has its full width, the hall shows in the header only, and nothing for the margins is fetched`, async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => asked.push(new URL(r.url()).pathname));
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/trials', '/agents', '/nowhere']) {
      await page.goto(path);
      await settled(page);
      await expect(page.locator('.stone-hall')).toBeHidden();
      await expect(page.locator('.firelight')).toBeHidden();
      expect(await page.locator('.sheet').evaluate((e) => [e.getBoundingClientRect().left, e.getBoundingClientRect().width])).toEqual([0, width]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await page.locator('.site-header').evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('wall-a');
    }
    if (width === 360) for (const path of ['/', '/tour/the-gate']) {
      await page.goto(path);
      await settled(page);
      await expect(page.locator('.firelight')).toBeHidden();
      expect(await moving(page)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    expect(asked.filter((path) => /wall-[bc]|flame/.test(path))).toEqual([]);
    expect(asked.some((path) => path.includes('wall-a'))).toBe(true);
  });
}

test('AC-29 at 768 px the button is there only where something burns', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  for (const path of ['/', '/tour/the-gate']) {
    await page.goto(path);
    await settled(page);
    expect(await moving(page)).toBeGreaterThan(3);
    await page.getByRole('button', { name: 'Stop the firelight' }).click();
    await quiet(page);
    await page.getByRole('button', { name: 'Start the firelight' }).click();
  }
});

test('AC-29 the hall needs nothing that the Content Security Policy forbids', async ({ page }) => {
  const policy = (JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] })
    .headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
  expect(policy).toContain('default-src');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    Object.assign(window, { broken: [] });
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { broken: string[] }).broken.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  for (const path of ['/', '/tour/the-gate']) {
    await page.route((url) => url.pathname === path, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } });
    });
    await page.goto(path);
    await settled(page);
    expect(await moving(page)).toBeGreaterThan(8);
    expect(await page.evaluate(() => (window as unknown as { broken: string[] }).broken)).toEqual([]);
  }
});

/**
 * Measures every text on what is really behind it: the same screen with the letters taken away, pixel by pixel.
 * Shadows under the letters are taken away too, so they are not needed to pass. The light is held at each of its extremes.
 */
async function measure(page: Page, path: string): Promise<{ text: string; ratio: number }[]> {
  const texts = await page.evaluate(() => {
    // The box of a line is taller than its letters.
    const letters = (r: DOMRect, spare: number): [number, number, number, number] => [r.left, r.top + r.height * spare, r.width, r.height * (1 - 2 * spare)];
    return [...document.querySelectorAll('header *, main *, footer *')].flatMap((e) => {
    if (!e.checkVisibility() || ![...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return [];
    const range = document.createRange();
    const color = e.closest('svg') ? getComputedStyle(e).fill : getComputedStyle(e).color;
    const bar = document.querySelector('.guide-bar');
    const edge = bar && !bar.contains(e) ? bar.getBoundingClientRect().top : innerHeight;
    // The large initial has a colour of its own.
    const initial = e.matches('.opening') ? getComputedStyle(e, '::first-letter').color : color;
    return [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).flatMap((n) => {
      range.selectNodeContents(n);
      return [...range.getClientRects()].filter((r) => r.width > 2 && r.height > 2 && r.top >= 0 && r.left >= 0 && r.bottom <= edge && r.right <= innerWidth)
        .map((r, i) => ({ text: (n.textContent ?? '').trim().slice(0, 40), color: i === 0 ? initial : color, box: letters(r, i === 0 && initial !== color ? 0.25 : 0.12) }));
    });
    });
  });
  expect(texts.length, path).toBeGreaterThan(3);
  const worst: { text: string; ratio: number }[] = [];
  for (const light of ['', '.wall-b { opacity: 1 !important }', '.wall-b, .wall-c { opacity: 1 !important }']) {
    const shot = await page.screenshot({ style: `* { color: transparent !important; text-shadow: none !important; transition: none !important } svg text { fill: transparent !important } .opening::first-letter { color: transparent !important } ${light}` });
    worst.push(...await page.evaluate(async ({ png, texts: all }) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
      context.drawImage(image, 0, 0);
      const level = (r: number, g: number, b: number) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * ([0.2126, 0.7152, 0.0722][i] as number), 0);
      return all.map(({ text, color, box }) => {
        const [r = 0, g = 0, b = 0] = (color.match(/[\d.]+/g) ?? []).map(Number);
        const ink = level(r, g, b);
        const { data } = context.getImageData(...(box.map(Math.round) as [number, number, number, number]));
        let ratio = 21;
        for (let i = 0; i < data.length; i += 4) {
          const behind = level(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
          ratio = Math.min(ratio, (Math.max(ink, behind) + 0.05) / (Math.min(ink, behind) + 0.05));
        }
        return { text, ratio: Math.round(ratio * 100) / 100 };
      });
    }, { png: shot.toString('base64'), texts }));
  }
  return worst;
}

for (const width of [360, 768, 1280, 1440, 2560]) {
  test(`AC-29 every text keeps 4.5 to 1 on the pixels behind it at ${width} px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    for (const path of [...pages, '/tour/four-rooms', '/tour/three-chambers', '/tour/the-ledger']) {
      await page.goto(path);
      await settled(page);
      const found = (await measure(page, path)).sort((a, b) => a.ratio - b.ratio);
      console.log(`contrast ${width} ${path}: ${found[0]?.ratio} "${found[0]?.text}"`);
      expect(found.filter(({ ratio }) => ratio < 4.5), path).toEqual([]);
    }
  });
}

for (const [width, height] of [[1440, 900], [1920, 950]] as const) {
  test(`AC-29 the front page shows the three seats, the question, the introduction and the way in at once at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await settled(page);
    const box = async (at: ReturnType<Page['locator']>) => { const b = await at.boundingBox(); return { top: b?.y ?? NaN, bottom: (b?.y ?? NaN) + (b?.height ?? NaN), height: b?.height ?? NaN }; };
    const picture = await box(page.locator('.courtroom'));
    const question = await box(page.getByRole('heading', { level: 1 }));
    const button = await box(page.getByRole('link', { name: 'Walk through the trial' }));
    expect(picture.top).toBeGreaterThan(0);
    expect(picture.height).toBeGreaterThan(300);
    // The picture is cut above, never below, where the steps to the seats are.
    expect(Math.abs((await box(page.locator('.court-picture'))).bottom - picture.bottom)).toBeLessThan(1);
    expect(question.top).toBeGreaterThan(picture.bottom);
    expect(question.height).toBeLessThan(90); // one line
    expect((await box(page.locator('.lead'))).bottom).toBeLessThan(button.top);
    expect(button.bottom).toBeLessThanOrEqual(height);
    // The quiet second way in stands beside the button and pushes nothing (AC-31).
    const live = await box(page.getByRole('link', { name: 'Run one live' }));
    expect(live.top).toBeGreaterThanOrEqual(button.top);
    expect(live.bottom).toBeLessThanOrEqual(button.bottom);
  });
}

test('AC-29 what burns in the court and at the gate moves only by transform and opacity', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [path, place] of [['/', '.courtroom'], ['/tour/the-gate', '.gate-stone']] as const) {
    await page.goto(path);
    await settled(page);
    const changed = await page.evaluate((at) => document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest(at))
      .flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k))), place);
    expect([...new Set(changed)].filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)).sort(), path).toEqual(['opacity', 'transform']);
  }
});

for (const [width, height] of [[768, 1024], [1280, 720], [1366, 768], [1440, 900], [1920, 950], [2560, 1300]] as const) {
  test(`AC-29 the flames stand in their cups and baskets, in view, at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // Where the cups and the baskets open, in parts of the whole picture (art/court.py and art/gate.py).
    for (const [path, picture, across, down] of [['/', '.court-picture', [0.113, 0.887], 0.465], ['/tour/the-gate', '.gate-picture', [0.139, 0.861], 0.41]] as const) {
      await page.goto(path);
      await settled(page);
      const { flames, shape, spare } = await page.locator(picture).evaluate((e) => {
        const at = e.getBoundingClientRect();
        const frame = (e.parentElement as Element).getBoundingClientRect();
        const burning = [...e.querySelectorAll('.fire')].map((f) => f.getBoundingClientRect());
        return {
          // How far the picture reaches beyond its frame, and how far the flames keep within it.
          spare: [frame.top - at.top, at.bottom - frame.bottom, ...burning.flatMap((f) => [f.top - frame.top, frame.bottom - f.bottom])],
          shape: at.width / at.height,
          flames: [...e.querySelectorAll('.fire')].map((f) => { const r = f.getBoundingClientRect(); return { x: ((r.left + r.right) / 2 - at.left) / at.width, foot: (r.bottom - at.top) / at.height }; }),
        };
      });
      expect(shape, path).toBeCloseTo(path === '/' ? 2.5 : 1600 / 720, 1);
      expect(flames.length, path).toBe(2);
      for (const room of spare) expect(room, path).toBeGreaterThan(-1);
      flames.forEach(({ x, foot }, i) => {
        expect(Math.abs(x - (across[i] ?? NaN)), path).toBeLessThan(0.004);
        expect(foot, path).toBeGreaterThan(down);
        expect(foot, path).toBeLessThan(down + 0.05);
      });
    }
  });
}

for (const width of [360, 1280, 1920]) {
  test(`AC-29 the focus ring in the header and on the skip link stands out from the stone at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/trials');
    await settled(page);
    const targets = ['.skip', '.wordmark', ...[1, 2, 3, 4].map((n) => `.site-header nav a:nth-child(${n})`)];
    for (const target of targets) {
      await page.keyboard.press('Tab');
      await expect(page.locator(target)).toBeFocused();
      const ring = await page.locator(target).evaluate((e) => {
        const s = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        const out = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
        return { style: s.outlineStyle, color: s.outlineColor, wide: parseFloat(s.outlineWidth), box: [r.left - out, r.top - out, r.width + 2 * out, r.height + 2 * out] as const };
      });
      expect(ring.style, target).not.toBe('none');
      expect(ring.wide, target).toBeGreaterThanOrEqual(2);
      const shot = await page.screenshot({ style: '* { outline-color: transparent !important }' });
      const lost = await page.evaluate(async ({ png, ring: { color, wide, box: [x, y, w, h] } }) => {
        const image = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d') as OffscreenCanvasRenderingContext2D;
        context.drawImage(image, 0, 0);
        const level = (rgb: number[]) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * ([0.2126, 0.7152, 0.0722][i] as number), 0);
        const own = level((color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number));
        let [pale, all] = [0, 0];
        for (const [left, top, wd, ht] of [[x, y, w, wide], [x, y + h - wide, w, wide], [x, y, wide, h], [x + w - wide, y, wide, h]] as const) {
          const { data } = context.getImageData(Math.round(left), Math.round(top), Math.round(wd), Math.round(ht));
          for (let i = 0; i < data.length; i += 4) {
            if (!data[i + 3]) continue; // beyond the window
            const behind = level([...data.slice(i, i + 3)]);
            all += 1;
            if ((Math.max(own, behind) + 0.05) / (Math.min(own, behind) + 0.05) < 3) pale += 1;
          }
        }
        return pale / all;
      }, { png: shot.toString('base64'), ring });
      // It may cross a letter that has its own colour. Everywhere else it has 3 to 1 on what is behind it.
      expect(lost, target).toBeLessThan(0.1);
    }
  });
}

for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 950]] as const) {
  test(`AC-29 with a real scrollbar the button stays on the wall when the page is scrolled at ${width} by ${height}`, async ({ playwright, launchOptions, baseURL }) => {
    const browser = await playwright.chromium.launch({ ...launchOptions, ignoreDefaultArgs: ['--hide-scrollbars'] });
    const page = await browser.newPage({ viewport: { width, height }, baseURL: baseURL ?? '' });
    await page.goto('/how-it-was-built');
    await settled(page);
    expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBeGreaterThan(10);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
    for (const name of ['Stop the firelight', 'Start the firelight']) {
      const button = page.getByRole('button', { name });
      const box = await button.boundingBox();
      // The torn edge of the page reaches up to 14 px beyond its box.
      expect(box?.x, name).toBeGreaterThanOrEqual(await page.locator('.sheet').evaluate((e) => e.getBoundingClientRect().right + 14));
      expect((box?.x ?? NaN) + (box?.width ?? NaN), name).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
      await button.click();
    }
    await browser.close();
  });
}

test('AC-29 in forced colours the large initial paints nothing over the question', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await settled(page);
    const clip = await page.getByRole('heading', { level: 1 }).boundingBox() ?? { x: 0, y: 0, width: 0, height: 0 };
    const [whole, alone] = [await page.screenshot({ clip }), await page.screenshot({ clip, style: '.lead { visibility: hidden }' })];
    expect(whole.equals(alone), `${width}`).toBe(true);
  }
});

test('AC-29 on paper there is no court and no gate', async ({ page }) => {
  await page.emulateMedia({ media: 'print' });
  for (const [path, place] of [['/', '.courtroom'], ['/tour/the-gate', '.gate-stone']] as const) {
    await page.goto(path);
    await settled(page);
    await expect(page.locator(place)).toBeAttached();
    await expect(page.locator(place)).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1024, 768], [1920, 950]] as const) {
  test(`AC-29 on arrival the bar of the tour leaves the name of the gate free at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/tour/the-gate');
    await settled(page);
    const bar = await page.locator('.guide-bar').evaluate((e) => e.getBoundingClientRect().top);
    expect(await page.locator('#gate-name').evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(bar);
    expect(await page.locator('.gate-stone').evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(150);
  });
}
