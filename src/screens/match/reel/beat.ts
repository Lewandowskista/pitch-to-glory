import type { AttemptKind } from '../../../engine/match/types';
import type { ChoiceOutcome, DecisionOutcome, KeyMoment } from '../../../model/domain';
import { t } from '../../../i18n';
import { reelText as r } from '../../../i18n/reel';
import { matchFormat, matchLabel } from '../../../i18n/match';
import { causeOfResult } from '../../../engine/match/cause';
import { ratingAmount } from './card';
import { chanceMeaning, type ChanceMeaning } from '../choices';

/*
 * The outcome beat (docs/EXPERIENCE-REDESIGN-1.0.md §1.4): a ✓ or ✗, a word for what happened
 * and one cause line with the displayed chance ("Keeper's reach beat your placement · 31%"),
 * inline on the pitch for about 1.4 s; then play moves on by itself. The full factors stay in
 * the report.
 */
export interface OutcomeBeat {
  success: boolean;
  title: string;
  cause: string;
  /** The chain's rating change, on the beat that ends it: "Rating +0.4" (match tuning, P4). */
  rating?: string;
  /** What screen readers hear. */
  announce: string;
}

const attributeName = (name: string) =>
  t.world.attributes[name as keyof typeof t.world.attributes] ?? name;

/**
 * The one-line reason, from the factor that moved the odds most (engine/match/cause.ts, which
 * the chain's stored line shares): named for what it did in plain words, with the chance.
 * "Your finishing let you down · 41%". The factor's size in points stays in "Why?".
 */
export function causeText(
  outcome: Pick<DecisionOutcome, 'success' | 'probability' | 'factors'>,
  attributes: readonly string[],
): string {
  const chance = Math.round(outcome.probability * 100);
  const cause = causeOfResult(outcome.factors, outcome.success);
  if (cause.kind === 'odds' || !cause.factor)
    return matchFormat(r.beat.causeLine, {
      cause: outcome.success ? r.beat.noneUp : r.beat.noneDown,
      chance,
    });
  const family =
    cause.factor === 'match.factor.attribute' && attributes[0]
      ? 'attribute'
      : cause.factor.startsWith('match.read.')
        ? 'read'
        : 'other';
  const text = matchFormat(r.beat.cause[cause.kind][family], {
    attribute: attributes[0] ? attributeName(attributes[0]).toLowerCase() : '',
    factor: matchLabel(cause.factor),
  });
  return matchFormat(r.beat.causeLine, { cause: text, chance });
}

/** A chain step's named outcome (X1a) in the beat's words: "Past him", "Saved", "Won it". */
const OUTCOME_MEANING: Partial<Record<ChoiceOutcome, ChanceMeaning>> = {
  goal: 'score',
  save: 'keepOut',
  pass: 'complete',
  combine: 'complete',
  beat: 'through',
  turn: 'through',
  run: 'through',
  stop: 'stop',
  press: 'first',
  cover: 'stop',
  'goal-side': 'stop',
};

/** The beat for a step's outcome. */
export function outcomeBeat(
  moment: Pick<KeyMoment, 'situationId' | 'choices'>,
  outcome: DecisionOutcome,
  /** What the chain did to the live rating, when this step ended it. */
  chainRating?: number,
  /** A finish that failed but left something real (engine `attempt`): said in place of the miss. */
  attempt?: AttemptKind,
): OutcomeBeat {
  const choice = moment.choices.find((entry) => entry.id === outcome.input.choiceId);
  const meaning = choice?.outcome
    ? (OUTCOME_MEANING[choice.outcome] ?? 'success')
    : chanceMeaning(moment.situationId, outcome.input.choiceId);
  const title = attempt
    ? r.beat.attempt[attempt]
    : (outcome.success ? r.beat.success : r.beat.failure)[meaning];
  const line = causeText(outcome, choice?.attributes ?? []);
  const rating =
    chainRating === undefined
      ? undefined
      : matchFormat(r.beat.rating, { amount: ratingAmount(chainRating) });
  return {
    // A good attempt reads as a good ending, whatever the step's roll was.
    success: outcome.success || attempt !== undefined,
    title,
    cause: line,
    ...(rating ? { rating } : {}),
    announce: matchFormat(r.beat.announce, {
      title,
      cause: rating ? `${line}. ${rating}` : line,
    }),
  };
}
