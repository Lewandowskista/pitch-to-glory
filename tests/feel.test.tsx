import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EASE, MOTION, countDuration, easeOutCubic, staggerDelay } from '../src/ui/motion';
import { runCountUp } from '../src/ui/countUp';
import { CountUp } from '../src/ui/kit/CountUp';
import { HAPTIC_PATTERNS, platform, type HapticKind } from '../src/platform';
import { haptic, hapticsEnabled, resetHapticsForTest } from '../src/ui/haptics';
import {
  forgetHubSummary,
  readHubSummary,
  writeHubSummary,
} from '../src/screens/career/hubSummary';
import { decodeWorld, encodeWorld } from '../src/workers/worldCodec';

/** The feel system (X5a): motion tokens, count-ups, haptics, the hub's cached summary. */
const css = readFileSync('src/styles/tokens.css', 'utf8');
const token = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim();
const ms = (name: string) => Number(token(name)?.replace('ms', ''));

describe('motion tokens', () => {
  it('match between the stylesheet and the code', () => {
    expect(ms('motion-press')).toBe(MOTION.press);
    expect(ms('motion-release')).toBe(MOTION.release);
    expect(ms('motion-enter')).toBe(MOTION.enter);
    expect(ms('motion-exit')).toBe(MOTION.exit);
    expect(ms('motion-shared')).toBe(MOTION.shared);
    expect(ms('motion-stagger')).toBe(MOTION.stagger);
    expect(ms('motion-count')).toBe(MOTION.count);
    expect(ms('motion-count-xp')).toBe(MOTION.countXp);
    expect(ms('motion-fill')).toBe(MOTION.fill);
    expect(ms('motion-reduced')).toBe(MOTION.reduced);
    expect(Number(token('press-scale'))).toBe(MOTION.pressScale);
    expect(Number(token('press-scale-wide'))).toBe(MOTION.pressScaleWide);
    expect(token('motion-enter-rise')).toBe(`${MOTION.enterRise}px`);
    for (const [name, curve] of Object.entries(EASE))
      expect(token(`ease-${name}`), name).toBe(`cubic-bezier(${curve.join(', ')})`);
  });

  it('keep the approved values', () => {
    expect(MOTION).toMatchObject({ press: 80, release: 150, enter: 220, exit: 160, shared: 300 });
    expect(MOTION.pressScale).toBe(0.96);
    expect(EASE.enter).toEqual([0.05, 0.7, 0.1, 1]);
    expect(MOTION.sheet).toEqual({ stiffness: 400, damping: 36 });
    expect(MOTION.stagger).toBeGreaterThanOrEqual(30);
    expect(MOTION.stagger).toBeLessThanOrEqual(40);
    expect(MOTION.reduced).toBeLessThanOrEqual(150);
  });

  it('stagger at most six items and count longer for experience and big numbers', () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(2)).toBeCloseTo(0.07);
    expect(staggerDelay(40)).toBe(staggerDelay(5));
    expect(countDuration(26, 27)).toBe(700);
    expect(countDuration(340, 999)).toBe(700);
    expect(countDuration(900, 1200)).toBe(1000);
    expect(countDuration(10, 20, true)).toBe(1000);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
  });
});

describe('count-up', () => {
  it('jumps to the final value under reduced motion', () => {
    const frames: number[] = [];
    const frame = vi.fn(() => 1);
    runCountUp({
      from: 26,
      to: 27,
      duration: 700,
      reduced: true,
      onFrame: (v) => frames.push(v),
      frame,
    });
    expect(frames).toEqual([27]);
    expect(frame).not.toHaveBeenCalled();
  });

  it('counts with ease-out-cubic and ends exactly on the value', () => {
    let now = 0;
    const queue: (() => void)[] = [];
    const frames: number[] = [];
    runCountUp({
      from: 0,
      to: 340,
      duration: 1000,
      reduced: false,
      onFrame: (v) => frames.push(v),
      frame: (callback) => queue.push(callback),
      now: () => now,
    });
    while (queue.length) {
      now += 100;
      queue.shift()!();
    }
    expect(frames.at(-1)).toBe(340);
    expect(frames.length).toBe(10);
    // Ease-out: most of the way in the first half.
    expect(frames[4]!).toBeGreaterThan(340 * 0.8);
    expect(frames).toEqual([...frames].sort((a, b) => a - b));
  });

  it('stops when cancelled and keeps decimals', () => {
    let now = 0;
    const queue: (() => void)[] = [];
    const frames: number[] = [];
    const cancel = vi.fn();
    const stop = runCountUp({
      from: 6,
      to: 7.4,
      duration: 700,
      reduced: false,
      decimals: 1,
      onFrame: (v) => frames.push(v),
      frame: (callback) => queue.push(callback),
      cancel,
      now: () => now,
    });
    now = 350;
    queue.shift()!();
    stop();
    expect(cancel).toHaveBeenCalled();
    expect(frames).toHaveLength(1);
    expect(Number.isInteger(frames[0]! * 10)).toBe(true);
  });

  it('renders the value at rest, or its starting point for a roll-up', () => {
    expect(renderToString(<CountUp value={27} />)).toContain('>27<');
    const rolling = renderToString(<CountUp value={7.4} from={0} decimals={1} />);
    // The visible number starts at 0; assistive technology reads only the final value.
    expect(rolling).toContain('aria-hidden="true">0.0<');
    expect(rolling).toContain('sr-only">7.4<');
  });
});

describe('haptics', () => {
  afterEach(() => resetHapticsForTest());
  const adapter = (supported: boolean, stored: unknown = null) => ({
    supportsHaptics: () => supported,
    haptic: vi.fn<(kind: HapticKind) => Promise<void>>(() => Promise.resolve()),
    readPreferences: () => stored,
  });

  it('do nothing where the device cannot vibrate', () => {
    const device = adapter(false);
    haptic('goal', device);
    expect(device.haptic).not.toHaveBeenCalled();
  });

  it('play where supported, on by default, and respect the device setting', () => {
    const device = adapter(true);
    haptic('level-up', device);
    expect(device.haptic).toHaveBeenCalledWith('level-up');
    resetHapticsForTest();
    const off = adapter(true, { haptics: false });
    expect(hapticsEnabled(off)).toBe(false);
    haptic('success', off);
    expect(off.haptic).not.toHaveBeenCalled();
  });

  it('use short patterns, and the web adapter is a quiet no-op without the Vibration API', async () => {
    expect(HAPTIC_PATTERNS).toEqual({
      selection: 10,
      confirm: 15,
      success: [15, 40, 25],
      failure: 35,
      goal: [25, 50, 25, 50, 60],
      'level-up': [20, 30, 20, 30, 80],
    });
    expect(platform.supportsHaptics()).toBe(false);
    await expect(platform.haptic('goal')).resolves.toBeUndefined();
  });
});

describe('the hub’s cached summary', () => {
  afterEach(() => vi.unstubAllGlobals());
  const summary = {
    v: 1 as const,
    eyebrow: 'Next match',
    title: 'Gateshead Town v Matlock Albion',
    player: { name: 'Luca Moretti', club: 'Gateshead Town', level: 2, overall: 26 },
    action: { label: 'Play matchday', match: true },
  };

  it('is kept per slot, read back only when valid, and forgotten', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    writeHubSummary('1', summary);
    expect(readHubSummary('1')).toEqual(summary);
    expect(readHubSummary('2')).toBeNull();
    expect(readHubSummary('9')).toBeNull();
    store.set('ptg-hub-summary-2', JSON.stringify({ ...summary, v: 2 }));
    expect(readHubSummary('2')).toBeNull();
    store.set('ptg-hub-summary-3', '{not json');
    expect(readHubSummary('3')).toBeNull();
    forgetHubSummary(1);
    expect(readHubSummary('1')).toBeNull();
  });

  it('reads nothing where storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(readHubSummary('1')).toBeNull();
  });
});

describe('the world codec', () => {
  it('still encodes exactly JSON.stringify, wide records in groups', async () => {
    const players: Record<string, unknown> = {};
    for (let i = 0; i < 2500; i++)
      players[`player:${i}`] = { id: i, name: `P ${i}`, gone: undefined };
    players['player:7'] = undefined;
    const world = { seed: 's', players, clubs: { a: { id: 'a' } }, leagues: {}, note: 'é ✓' };
    const encoded = encodeWorld(world, 64);
    expect(new TextDecoder().decode(encoded.bytes)).toBe(JSON.stringify(world));
    expect(encoded.parts.filter((part) => part.kind === 'entries')).toHaveLength(3);
    const decoded = await decodeWorld(encoded, { yieldControl: () => Promise.resolve() });
    expect(decoded).toEqual(JSON.parse(JSON.stringify(world)));
  });
});
