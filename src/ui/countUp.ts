import { easeOutCubic } from './motion';

/**
 * Step a number from `from` to `to` over `duration` ms on animation frames, ease-out-cubic,
 * calling `onFrame` with each shown value (rounded to `decimals`). Reduced motion, a zero
 * duration or no change jump straight to the final value. Returns a cancel function. Framework
 * free, so the count-up can be tested without a browser (tests/feel.test.tsx).
 */
export function runCountUp({
  from,
  to,
  duration,
  reduced,
  decimals = 0,
  onFrame,
  frame = (callback) => requestAnimationFrame(callback),
  cancel = (id) => cancelAnimationFrame(id),
  now = () => performance.now(),
}: {
  from: number;
  to: number;
  duration: number;
  reduced: boolean;
  decimals?: number;
  onFrame: (value: number) => void;
  frame?: (callback: () => void) => number;
  cancel?: (id: number) => void;
  now?: () => number;
}): () => void {
  if (reduced || duration <= 0 || from === to) {
    onFrame(to);
    return () => {};
  }
  const unit = 10 ** decimals;
  const start = now();
  let id = 0;
  const step = () => {
    const progress = (now() - start) / duration;
    if (progress >= 1) {
      onFrame(to);
      return;
    }
    onFrame(Math.round((from + (to - from) * easeOutCubic(progress)) * unit) / unit);
    id = frame(step);
  };
  id = frame(step);
  return () => cancel(id);
}
