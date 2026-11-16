import { useEffect, useState, type ReactNode } from 'react';
import { cx } from './cx';

const clamp01 = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0);

/**
 * The moving part of every bar: a full-width fill moved by a transform (never a width), so a
 * change animates on the compositor over `--motion-fill` (800ms, ease-out-cubic). A solid
 * fill slides into place, which keeps its rounded end; a gradient (`stretch`) scales with
 * `scaleX` from the left, so it keeps its whole colour run. Put it inside a track with
 * `overflow-hidden` and the track's radius. It shows its value as it is on mount,
 * unless `from` (a fraction) asks for a fill-up; reduced motion moves it without animating
 * (the global reduced-motion rule in responsive.css).
 */
export function BarFill({
  fraction,
  from,
  stretch = false,
  className,
}: {
  /** 0–1. */
  fraction: number;
  /** Fill up from this fraction on mount. */
  from?: number;
  /** Scale instead of slide: for gradient fills. */
  stretch?: boolean;
  className?: string;
}) {
  const [armed, setArmed] = useState(from === undefined);
  useEffect(() => {
    if (armed) return;
    // Two frames: the start position paints once before the transition to the value.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setArmed(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [armed]);
  const shown = clamp01(armed ? fraction : (from ?? fraction));
  return (
    <span
      aria-hidden="true"
      className={cx(
        'block h-full w-full transition-transform duration-[var(--motion-fill)] ease-count',
        stretch ? 'origin-left' : 'rounded-full',
        className,
      )}
      style={{
        transform: stretch ? `scaleX(${shown})` : `translateX(${(shown - 1) * 100}%)`,
      }}
    />
  );
}

export type ProgressTone = 'accent' | 'gold' | 'xp' | 'danger' | 'info';
const FILL: Record<ProgressTone, string> = {
  accent: 'bg-accent',
  gold: 'bg-meter-gold',
  xp: 'bg-gradient-to-r from-accent to-gold',
  danger: 'bg-danger',
  info: 'bg-info',
};

/**
 * An animated progress bar: the track, a `BarFill` and the progressbar semantics (objective
 * progress, level progress, a growth beat's XP). `label` names it for assistive technology;
 * `valueText` is what it reads ("340 of 500 XP"). Visible labels and numbers are the caller's
 * (pair it with `CountUp`).
 */
export function ProgressBar({
  value,
  max = 100,
  from,
  label,
  valueText,
  tone = 'accent',
  size = 'md',
  track = 'bg-track',
  className,
  children,
}: {
  value: number;
  max?: number;
  /** Fill up from this value (same scale as `value`) on mount. */
  from?: number;
  label: string;
  valueText?: string;
  tone?: ProgressTone;
  /** Bar height: sm 8px, md 10px, lg 12px. */
  size?: 'sm' | 'md' | 'lg';
  /** The track colour utility (on a hero: `bg-night/50`). */
  track?: string;
  className?: string;
  /** Marks drawn over the track (a target tick). */
  children?: ReactNode;
}) {
  const safeMax = Math.max(1, max);
  const bounded = Math.max(0, Math.min(safeMax, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(bounded)}
      aria-valuetext={valueText}
      className={cx(
        'relative overflow-hidden rounded-full',
        size === 'sm' ? 'h-2' : size === 'lg' ? 'h-3' : 'h-2.5',
        track,
        className,
      )}
    >
      <BarFill
        fraction={bounded / safeMax}
        from={from === undefined ? undefined : from / safeMax}
        stretch={tone === 'xp'}
        className={FILL[tone]}
      />
      {children}
    </div>
  );
}
