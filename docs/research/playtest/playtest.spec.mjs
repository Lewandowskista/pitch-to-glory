import { test, expect } from '@playwright/test';
import { mkdirSync, appendFileSync } from 'node:fs';
const OUT = process.env.OUT;
mkdirSync(OUT, { recursive: true });
const LOG = `${OUT}/log.jsonl`;
const log = (o) => appendFileSync(LOG, JSON.stringify(o) + '\n');
const step = (s) => {
  log({ step: s });
  console.log('STEP', s);
};
const POS = process.env.POS ?? 'ST';
const ARCH = process.env.ARCH ?? 'Finisher';
const MATCHES = Number(process.env.MATCHES ?? 3);
const CALLS =
  '[data-testid="halftime-talk"] button, [data-testid="injury-decision"] button, [data-testid="substitution-talk"] button, .match-captain-options button';
let shots = 0;
const shot = async (page, name) => {
  if (shots++ < 40)
    await page.screenshot({ path: `${OUT}/${String(shots).padStart(2, '0')}-${name}.png` });
};

test('playtest', async ({ page }) => {
  // Keep this run out of the owner's PostHog data: block analytics outright, and decline consent.
  await page.context().route(/posthog/i, (r) => r.abort());
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning')
      log({ console: m.type(), text: m.text().slice(0, 300) });
  });
  page.on('pageerror', (e) => log({ pageerror: e.message.slice(0, 300) }));
  await page.addInitScript(() => {
    try {
      const k = 'ptg-preferences';
      const s = JSON.parse(localStorage.getItem(k) ?? 'null') ?? {
        theme: 'system',
        fontScale: 1,
        reducedMotion: false,
        backupReminder: true,
        simulationOnly: false,
      };
      localStorage.setItem(k, JSON.stringify({ ...s, tutorial: { week: true, match: true } }));
    } catch {
      /* storage unavailable: the tutorial shows */
    }
  });
  const t0 = Date.now();
  await page.goto('/');
  for (const name of [/^No thanks/i, /^Decline/i, /Only essential/i, /^Not now/i]) {
    const b = page.getByRole('button', { name });
    if (
      await b
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await b.first().click();
      log({ consent: String(name) });
      break;
    }
  }
  await shot(page, 'title');
  step('start');
  await page.getByRole('link', { name: 'Start a career', exact: true }).click();
  await page
    .getByLabel('Player name', { exact: true })
    .fill(POS === 'ST' ? 'Luca Ferrand' : 'Tomás Reyna');
  await page.getByRole('radio', { name: /England/ }).check({ force: true });
  await page.getByLabel('Player name', { exact: true }).press('Enter');
  await page
    .getByRole('button', { name: /^Continue/ })
    .first()
    .click();
  step('position');
  await page
    .getByRole('radio', { name: new RegExp('^' + POS) })
    .first()
    .check({ force: true });
  const arch = page.getByRole('radio', { name: new RegExp('^' + ARCH) });
  if (await arch.count()) await arch.first().check({ force: true });
  else
    await page
      .locator('input[type=radio][name*="archetype" i]')
      .first()
      .check({ force: true })
      .catch(() => {});
  await shot(page, 'wizard-position');
  await page
    .getByRole('button', { name: /^Continue/ })
    .first()
    .click();
  step('world');
  const build = page.getByRole('button', { name: 'Build world', exact: true });
  await expect(build.or(page.getByText(/World ready/))).toBeVisible({ timeout: 30000 });
  const tb = Date.now();
  if (await build.isVisible()) await build.click();
  await expect(page.getByText(/World ready/)).toBeVisible({ timeout: 120000 });
  log({ worldBuildSeconds: (Date.now() - tb) / 1000 });
  await expect(page.getByText(/World ready/)).toBeVisible({ timeout: 120000 });
  await page
    .getByRole('button', { name: /^Continue/ })
    .first()
    .click();
  await shot(page, 'wizard-trials');
  log({ trials: (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 600) });
  step('trial');
  await page.locator('input[name="trial"]').first().check({ force: true });
  await page
    .getByRole('button', { name: /^Continue/ })
    .first()
    .click();
  await page.getByRole('radio', { name: 'Save in slot 1', exact: true }).check({ force: true });
  await page.getByRole('button', { name: /^Sign for / }).click();
  await expect(page.getByRole('heading', { name: 'Career hub', exact: true })).toBeVisible({
    timeout: 60000,
  });
  log({ phase: 'wizard', seconds: (Date.now() - t0) / 1000 });
  await shot(page, 'hub');
  log({ hub: (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 900) });

  for (let m = 0; m < MATCHES; m++) {
    const play = page.getByRole('link', { name: 'Play matchday', exact: true });
    for (let w = 0; w < 10 && !(await play.isVisible().catch(() => false)); w++) {
      const cont = page.getByRole('button', { name: /^(Continue|Advance)/ }).first();
      if (await cont.isVisible().catch(() => false)) await cont.click();
      else await page.goto('/career?save=1');
      await page.waitForTimeout(2500);
    }
    step('play ' + m);
    await play.click();
    const state = page.getByTestId('match-state');
    const briefing = page.getByRole('button', {
      name: 'Go to the pre-match briefing',
      exact: true,
    });
    await expect
      .poll(
        async () =>
          (await state.getAttribute('data-status').catch(() => null)) === 'preview' ||
          (await briefing.isVisible().catch(() => false)),
        { timeout: 120000 },
      )
      .toBe(true);
    if ((await state.getAttribute('data-status')) !== 'preview')
      await briefing.click().catch(() => {});
    await expect(state).toHaveAttribute('data-status', 'preview', { timeout: 30000 });
    if (m === 0) await shot(page, 'prematch');
    log({
      match: m,
      prematch: (
        await page
          .getByTestId('pre-match')
          .innerText()
          .catch(() => '')
      )
        .replace(/\s+/g, ' ')
        .slice(0, 500),
    });
    await page.getByRole('button', { name: 'Kick off', exact: true }).click();
    const start = Date.now();
    let decisions = 0,
      chains = new Set(),
      clipShot = false,
      tickerShot = false,
      lastBeat = '',
      beats = {};
    let beatStart = Date.now();
    // Match 0: play in real time (no skipping) to measure the real length. Later: skip with Space.
    const skip = m > 0;
    for (let turn = 0; turn < 5000; turn++) {
      const status = await state.getAttribute('data-status').catch(() => null);
      if (
        status === 'finished' ||
        (await page
          .getByTestId('final-result')
          .isVisible()
          .catch(() => false))
      )
        break;
      const beat = await state.getAttribute('data-beat').catch(() => null);
      if (beat !== lastBeat) {
        beats[lastBeat] = (beats[lastBeat] ?? 0) + (Date.now() - beatStart);
        beatStart = Date.now();
        lastBeat = beat;
      }
      if (beat === 'ticker' && !tickerShot && m === 0) {
        tickerShot = true;
        await shot(page, 'ticker');
      }
      if (beat === 'clip' && !clipShot && m === 0) {
        clipShot = true;
        await page.waitForTimeout(700);
        await shot(page, 'clip');
      }
      const card = page.locator('.reel-card');
      if (beat === 'card' && (await card.isVisible().catch(() => false))) {
        const moment = await state.getAttribute('data-moment');
        chains.add(String(moment).split(/[:#-]/)[0]);
        const choices = await card.locator('button[data-choice]').allInnerTexts();
        const head = (await card.innerText()).replace(/\s+/g, ' ').slice(0, 400);
        if (decisions < 3 || (m === 0 && decisions < 6)) await shot(page, `m${m}-card${decisions}`);
        await page.waitForTimeout(450);
        // Vary picks: cycle 1,2,3 across decisions, within the choices shown.
        const pick = (decisions % Math.max(1, choices.length)) + 1;
        await page.keyboard.press(String(pick));
        decisions++;
        await page.waitForTimeout(1600);
        const outcome = (
          await page
            .getByTestId('outcome-beat')
            .innerText()
            .catch(() => '')
        )
          .replace(/\s+/g, ' ')
          .slice(0, 200);
        const minute = await state.getAttribute('data-minute').catch(() => null);
        log({
          match: m,
          minute,
          moment,
          head,
          choices: choices.map((c) => c.replace(/\s+/g, ' ')),
          pick,
          outcome,
        });
        continue;
      }
      const call = page.locator(CALLS).first();
      if (
        (beat === 'wait' || status === 'halftime') &&
        (await call.isVisible().catch(() => false))
      ) {
        log({ match: m, call: (await call.innerText()).slice(0, 80) });
        await call.click();
        continue;
      }
      if (skip && beat !== 'wait' && beat !== 'idle') await page.keyboard.press('Space');
      await page.waitForTimeout(skip ? 150 : 250);
    }
    const seconds = (Date.now() - start) / 1000;
    await page.waitForTimeout(1500);
    const result = (
      await page
        .getByTestId('final-result')
        .innerText()
        .catch(() => '')
    )
      .replace(/\s+/g, ' ')
      .slice(0, 200);
    const report = (
      await page
        .getByTestId('match-report')
        .innerText()
        .catch(() => '')
    )
      .replace(/\s+/g, ' ')
      .slice(0, 1200);
    log({
      match: m,
      done: true,
      realtime: !skip,
      seconds,
      decisions,
      chains: chains.size,
      beatsMs: beats,
      result,
      report,
    });
    await shot(page, `m${m}-report`);
    const levelUp = page.getByTestId('level-up');
    if (await levelUp.isVisible().catch(() => false)) {
      if (m < 2) await shot(page, `m${m}-levelup`);
      await page.keyboard.press('Escape');
    }
    const next = page.getByRole('link', { name: /Next match|Back to the hub|Continue/ }).first();
    if (await next.isVisible().catch(() => false)) await next.click();
    else await page.goto('/career?save=1');
    await page.waitForTimeout(2000);
    if (
      !(await page
        .getByRole('heading', { name: 'Career hub', exact: true })
        .isVisible()
        .catch(() => false))
    )
      await page.goto('/career?save=1');
  }
  await shot(page, 'hub-after');
  log({ hubAfter: (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 900) });
});
