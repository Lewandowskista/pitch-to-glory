import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { runCountUp } from '../countUp';
import { countDuration } from '../motion';
import { useReducedMotionSetting } from '../reducedMotion';
import { cx } from './cx';

/** Before paint in the browser (a new value never flashes once at its end); quiet on a server. */
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * A number that counts to its new value when it changes (XP, rating, attributes, fame,
 * objective progress): ease-out-cubic over 700ms up to three digits, 1,000ms for experience
 * and bigger numbers. It shows the value as it is on mount, unless `from` asks for a roll-up
 * ("the rating rolls up from 0"). Reduced motion jumps to the final value. Assistive technology
 * only ever reads the final value; at rest the element holds just the formatted value.
 */
export function CountUp({
  value,
  from,
  xp = false,
  decimals = 0,
  duration,
  format = (shown) => shown.toFixed(decimals),
  className,
  style,
}: {
  value: number;
  /** Roll up from this value on mount (otherwise only later changes count). */
  from?: number;
  /** Experience: always the longer count. */
  xp?: boolean;
  /** Decimal places shown while counting (a 7.4 rating: 1). */
  decimals?: number;
  /** Override the token duration, in ms. */
  duration?: number;
  format?: (shown: number) => string;
  className?: string;
  style?: CSSProperties;
}) {
  const reduced = useReducedMotionSetting();
  const [shown, setShown] = useState(from ?? value);
  const current = useRef(from ?? value);
  useBeforePaint(() => {
    const start = current.current;
    return runCountUp({
      from: start,
      to: value,
      duration: duration ?? countDuration(start, value, xp),
      reduced,
      decimals,
      onFrame: (next) => {
        current.current = next;
        setShown(next);
      },
    });
    // Counts on a new value only: a changed setting applies to the next count.
  }, [value]);
  const counting = shown !== value;
  return (
    <span
      className={cx('tabular-nums', className)}
      style={style}
      data-counting={counting || undefined}
    >
      {counting ? (
        <>
          <span aria-hidden="true">{format(shown)}</span>
          <span className="sr-only">{format(value)}</span>
        </>
      ) : (
        format(value)
      )}
    </span>
  );
}
