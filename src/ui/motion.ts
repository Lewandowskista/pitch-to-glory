/**
 * Motion tokens for code: list staggers (seconds, for Framer Motion delays), count-ups and bar
 * fills (milliseconds). The CSS side is `src/styles/tokens.css` (`--motion-*`, `--ease-*`);
 * `tests/feel.test.tsx` keeps the two equal. Transform and opacity only: nothing here animates
 * layout.
 */
type Bezier = readonly [number, number, number, number];

export const EASE = {
  press: [0.2, 0, 0, 1],
  release: [0.34, 1.56, 0.64, 1],
  /** Emphasized decelerate: things arriving. */
  enter: [0.05, 0.7, 0.1, 1],
  /** A quick ease-in: things leaving. */
  exit: [0.3, 0, 1, 1],
  /** Ease-out-cubic: count-ups and bar fills. */
  count: [0.33, 1, 0.68, 1],
} as const satisfies Record<string, Bezier>;

export const MOTION = {
  press: 80,
  release: 150,
  pressScale: 0.96,
  pressScaleWide: 0.985,
  enter: 220,
  enterRise: 8,
  exit: 160,
  shared: 300,
  stagger: 35,
  /** Items after the sixth arrive with the sixth. */
  staggerMax: 6,
  count: 700,
  countXp: 1000,
  fill: 800,
  /** Reduced motion: opacity only, never longer than this. */
  reduced: 150,
  /** Bottom sheets: a spring that settles without a visible bounce (Framer Motion). */
  sheet: { stiffness: 400, damping: 36 },
} as const;

const seconds = (ms: number) => ms / 1000;

/** The delay of a list item, in seconds: 35ms apart, capped at the sixth item. */
export function staggerDelay(index: number): number {
  return seconds(Math.min(Math.max(0, index), MOTION.staggerMax - 1) * MOTION.stagger);
}

/** The count-up length: 700ms up to three digits, longer for bigger numbers and experience. */
export function countDuration(from: number, to: number, xp = false): number {
  if (xp) return MOTION.countXp;
  return Math.max(Math.abs(from), Math.abs(to)) < 1000 ? MOTION.count : MOTION.countXp;
}

/** Ease-out-cubic, the count-up and fill curve, for code that steps a value itself. */
export const easeOutCubic = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
