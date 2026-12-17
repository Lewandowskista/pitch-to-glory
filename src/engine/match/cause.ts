/**
 * The cause of a step's result (match tuning, P3): the factor that moved the odds most, named
 * for what it did. It picks by size, not by what the result needed: a result is "helped" only by
 * a factor that raised the chance, "cost" only by one that lowered it, and a result that went
 * against the odds says so. Factors under `minimumShift` are noise, and the line says it was the
 * odds ("Not this time · 41%"). Pure and shared by the engine's stored line and the beat.
 */
import type { ProbabilityFactor } from '../../model/domain';

export type CauseKind =
  /** A factor that raised the chance, and it came off. */
  | 'helped'
  /** The result went the other way to the factor that moved it most: it came off despite a drag. */
  | 'despite'
  /** A factor that lowered the chance, and it failed. */
  | 'cost'
  /** It failed although the biggest factor was with you. */
  | 'unlucky'
  /** Nothing moved the odds: the result is the chance. */
  | 'odds';

export interface Cause {
  kind: CauseKind;
  /** The deciding factor's label key (absent for `odds`). */
  factor?: string;
  /** What it moved the chance by, in whole points (signed). */
  points?: number;
}

/** A shift under this (3 points) is not a cause. */
export const MINIMUM_SHIFT = 0.03;
/** The shift is quoted in the line from this size (5 points). */
export const QUOTE_FROM = 0.05;

const BOOKKEEPING = new Set(['match.factor.base', 'match.factor.limit']);

/** The factor that moved the odds most (by size), if any moved them by `MINIMUM_SHIFT`. */
export function decidingFactor(
  factors: readonly ProbabilityFactor[],
): ProbabilityFactor | undefined {
  let top: ProbabilityFactor | undefined;
  for (const factor of factors) {
    if (BOOKKEEPING.has(factor.labelKey)) continue;
    if (Math.abs(factor.contribution) < MINIMUM_SHIFT) continue;
    if (!top || Math.abs(factor.contribution) > Math.abs(top.contribution)) top = factor;
  }
  return top;
}

/** What caused a step's result. */
export function causeOfResult(factors: readonly ProbabilityFactor[], success: boolean): Cause {
  const top = decidingFactor(factors);
  if (!top) return { kind: 'odds' };
  const helped = top.contribution > 0;
  const kind: CauseKind = success ? (helped ? 'helped' : 'despite') : helped ? 'unlucky' : 'cost';
  return {
    kind,
    factor: top.labelKey,
    ...(Math.abs(top.contribution) >= QUOTE_FROM
      ? { points: Math.round(top.contribution * 100) }
      : {}),
  };
}
