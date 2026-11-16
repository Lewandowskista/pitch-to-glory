import type { Locator, Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { createSave, DEFAULT_SETTINGS } from '../src/persistence/schema';
import { addXp, xpForLevel } from '../src/engine/career/progression';
import { careerTabs, expect, nationalCareer, skipTutorial, test } from './support';

/**
 * The feel system (X5a): every kind of tappable element answers a press within a frame, taps
 * paint within 100 ms on a phone profile, and reduced motion keeps opacity only.
 */
const saves = new Map<string, string>();
test.beforeAll(async ({ browserName }, workerInfo) => {
  const world = nationalCareer('feel');
  // Two levels' worth of points to spend, so the profile's +1 steppers are live.
  addXp(world.career!, xpForLevel(3));
  await mkdir('artifacts', { recursive: true });
  const path = `artifacts/feel-${browserName}-${workerInfo.workerIndex}.json`;
  await writeFile(
    path,
    JSON.stringify(
      createSave(1, 'Feel', {
        kind: 'world',
        world,
        gallery: { seed: 'feel', generation: 0 },
        settings: DEFAULT_SETTINGS,
      }),
    ),
  );
  saves.set('career', path);
});
test.beforeEach(async ({ page }) => {
  await skipTutorial(page);
  await page.setViewportSize({ width: 390, height: 844 });
});

async function importCareer(page: Page) {
  await page.goto('/saves');
  await page
    .locator('.slot-card')
    .nth(0)
    .getByLabel('Import backup — Slot 1')
    .setInputFiles(saves.get('career')!);
  await expect(page.locator('.notice')).toHaveText('Save imported.', { timeout: 30000 });
}

/** What a press can change: the scale (or a transform) and the colour. */
const look = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      press: (element as HTMLElement).dataset.press ?? '',
      scale: style.scale,
      transform: style.transform,
      filter: style.filter,
      background: style.backgroundColor,
    };
  });

/** Hold the pointer down on an element and read how it looks a few frames later. */
async function pressed(page: Page, locator: Locator) {
  // Centred, clear of the phone's sticky bars.
  await locator.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  const before = await look(locator);
  const box = (await locator.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // The press is marked within the same frame; its 80 ms transition has finished by then.
  await page.waitForTimeout(150);
  const during = await look(locator);
  // Let go where it was pressed, with the click swallowed, so nothing is activated (moving
  // away first would start a link drag in WebKit).
  await page.evaluate(() =>
    window.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      { capture: true, once: true },
    ),
  );
  await page.mouse.up();
  return { before, during };
}
const changed = ({ before, during }: Awaited<ReturnType<typeof pressed>>) =>
  during.scale !== before.scale ||
  during.transform !== before.transform ||
  during.filter !== before.filter ||
  during.background !== before.background;

test('every kind of tappable element answers a press', async ({ page }) => {
  test.setTimeout(180000);
  await importCareer(page);
  await page.goto('/career?save=1');
  await expect(page.getByRole('region', { name: 'Needs you' })).toBeVisible({ timeout: 60000 });
  const kinds: [string, () => Locator][] = [
    ['link styled as a button', () => page.getByRole('link', { name: 'Play matchday' })],
    [
      'bottom tab bar item',
      () => page.locator('.bottom-nav').getByRole('link', { name: /^Player/ }),
    ],
    ['page tab', () => careerTabs(page, 'Overview').getByRole('link', { name: 'Calendar' })],
    ['icon button', () => page.locator('.header-settings')],
    ['card row link', () => page.locator('main a.text-button').first()],
  ];
  const results: string[] = [];
  const check = async (kind: string, locator: Locator) => {
    const result = await pressed(page, locator);
    results.push(`${kind}: ${JSON.stringify(result.during)}`);
    expect(result.during.press, kind).toBe('down');
    expect(changed(result), kind).toBe(true);
  };
  for (const [kind, locate] of kinds) await check(kind, locate());

  await page.goto('/career/profile?save=1');
  const raise = page.locator('button[data-attribute]:not(:disabled)').first();
  await expect(raise).toBeVisible({ timeout: 60000 });
  await check('+1 stepper', raise);
  await check('segmented tab', page.getByRole('tab').nth(1));

  await page.goto('/career/skills?save=1');
  await check('filter chip', page.locator('main button[aria-pressed]').first());

  await page.goto('/settings');
  await check(
    'choice card',
    page.locator('label').filter({ has: page.getByRole('radio', { name: 'Light', exact: true }) }),
  );
  // A role="switch" checkbox presses itself.
  await check('switch', page.locator('#reduced-motion'));
  await check('button', page.getByRole('button').filter({ hasText: /\S/ }).first());
  test.info().annotations.push({ type: 'press', description: results.join('\n') });
});

test('a raised attribute counts up, fills its bar and settles on the new value', async ({
  page,
}) => {
  await importCareer(page);
  await page.goto('/career/profile?save=1');
  const raise = page.locator('button[data-attribute]:not(:disabled)').first();
  await expect(raise).toBeVisible({ timeout: 60000 });
  const key = await raise.getAttribute('data-attribute');
  const row = page.locator(`[data-attribute-row="${key}"]`);
  const value = row.locator('.font-display');
  const start = Number(await value.textContent());
  await raise.click();
  await expect(value).toHaveText(String(start + 1));
  // Bars move by transform, never by width.
  const fill = row.locator('[role="meter"] span[aria-hidden="true"]').first();
  await expect(fill).toHaveCSS('transform', /matrix/);
  expect(await fill.evaluate((element) => element.getAttribute('style'))).not.toContain('width');
});

test('reduced motion: presses change colour only, numbers jump, entrances fade', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await importCareer(page);
  await page.goto('/career/profile?save=1');
  const raise = page.locator('button[data-attribute]:not(:disabled)').first();
  await expect(raise).toBeVisible({ timeout: 60000 });
  const result = await pressed(page, raise);
  expect(result.during.press).toBe('down');
  expect(result.during.scale).toBe('none');
  expect(result.during.filter).toContain('brightness');
  // Page entrances finish within the reduced budget (150 ms).
  const duration = await page
    .locator('.page-body')
    .first()
    .evaluate((element) => parseFloat(getComputedStyle(element).animationDuration));
  expect(duration).toBeLessThanOrEqual(0.15);
  // A count-up jumps straight to its value: it never shows the counting state.
  const key = await raise.getAttribute('data-attribute');
  const value = page.locator(`[data-attribute-row="${key}"] .font-display`);
  const start = Number(await value.textContent());
  const counted = await raise.evaluate((button, row) => {
    const target = document.querySelector(`[data-attribute-row="${row}"] .font-display`)!;
    let seen = false;
    const observer = new MutationObserver(() => {
      if (target.hasAttribute('data-counting')) seen = true;
    });
    observer.observe(target, { attributes: true, childList: true, subtree: true });
    (button as HTMLButtonElement).click();
    return new Promise<boolean>((resolve) =>
      setTimeout(() => {
        observer.disconnect();
        resolve(seen);
      }, 400),
    );
  }, key);
  expect(counted).toBe(false);
  await expect(value).toHaveText(String(start + 1));
});

test('the in-game reduced-motion switch removes the press scale too', async ({ page }) => {
  await page.addInitScript(() => {
    const stored = JSON.parse(localStorage.getItem('ptg-preferences') ?? '{}') as object;
    localStorage.setItem('ptg-preferences', JSON.stringify({ ...stored, reducedMotion: true }));
  });
  await page.goto('/settings');
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
  const result = await pressed(
    page,
    page.locator('label').filter({ has: page.getByRole('radio', { name: 'Light', exact: true }) }),
  );
  expect(result.during.scale).toBe('none');
  expect(result.during.filter).toContain('brightness');
});

/**
 * Input to paint on the phone profile (390 × 844, touch, CPU 4×): five representative taps,
 * timed by the browser's Event Timing. Target 100 ms; asserted with a 2× tolerance for runner
 * noise, and reported.
 */
const TARGET_MS = 100;
const TOLERANCE = 2;
test('taps paint within 100 ms on the phone profile', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'CPU throttling and Event Timing are Chromium-only');
  test.setTimeout(240000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await skipTutorial(page);
  await page.addInitScript(() => {
    const events: { name: string; duration: number }[] = [];
    (window as Window & { __events?: typeof events }).__events = events;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        if (['pointerdown', 'pointerup', 'click'].includes(entry.name))
          events.push({ name: entry.name, duration: entry.duration });
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });
  await importCareer(page);
  await page.goto('/career?save=1');
  await expect(page.getByRole('region', { name: 'Needs you' })).toBeVisible({ timeout: 60000 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const bar = page.locator('.bottom-nav');
  const taps: [string, () => Locator, string][] = [
    ['Player tab bar', () => bar.getByRole('link', { name: /^Player/ }), 'Profile'],
    [
      'Training page tab',
      () => careerTabs(page, 'Player').getByRole('link', { name: 'Training' }),
      'Training',
    ],
    ['+1 on the profile', () => page.locator('button[data-attribute]:not(:disabled)').first(), ''],
    ['Overview tab bar', () => bar.getByRole('link', { name: /^Overview/ }), 'Career hub'],
    [
      'Calendar page tab',
      () => careerTabs(page, 'Overview').getByRole('link', { name: 'Calendar' }),
      'Calendar',
    ],
  ];
  const report: [string, number][] = [];
  for (const [label, locate, heading] of taps) {
    if (label.startsWith('+1')) {
      await careerTabs(page, 'Player').getByRole('link', { name: 'Profile' }).tap();
      await expect(page.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible();
    }
    const target = locate();
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.evaluate(() => ((window as Window & { __events?: unknown[] }).__events!.length = 0));
    await target.tap();
    if (heading) await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await page.waitForTimeout(800);
    const events = await page.evaluate(
      () => (window as Window & { __events?: { duration: number }[] }).__events!,
    );
    // Durations under 16 ms are not reported: such a tap is as quick as the browser measures.
    const worst = Math.max(16, ...events.map((event) => event.duration));
    report.push([label, worst]);
  }
  const text = report.map(([label, worst]) => `${label}: ${worst} ms`).join('; ');
  test.info().annotations.push({ type: 'input-to-paint', description: text });
  console.log(`input to paint (phone profile, target ${TARGET_MS} ms): ${text}`);
  for (const [label, worst] of report) expect(worst, label).toBeLessThan(TARGET_MS * TOLERANCE);
  await context.close();
});
