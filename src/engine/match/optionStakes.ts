/**
 * What an option pays and costs in rating (match tuning, P1): the decision credit the engine
 * will add if it comes off or fails (`creditDecision`), plus what the moment itself adds: a
 * goal, the chance a pass makes, the stop a defender or keeper makes, the goal a failure may
 * concede. Presentation only: it reads the session and moves nothing. A cautious option pays
 * little and costs a lot when it fails, a bold one the other way round, so the card shows the
 * trade-off as well as the chance. The moment's par (what a reference player averages) is
 * the same whichever option is taken and is left out; the chain's outcome line shows the real
 * change.
 */
import type { ChainFailure, ChoiceOutcome, DecisionChoice, KeyMoment } from '../../model/domain';
import { MATCH_CONFIG as C } from './tuning';
import type { MatchSession } from './types';
import { assistCredit, errorCredit, goalCredit, momentScale, stopCredit } from './report';
import { referenceOdds } from './resolve';
import { templateOf } from './situations22';

const R = C.rating22;
const round2 = (value: number) => Math.round(value * 100) / 100;

/** What coming off does, for the chip's name. */
export type GainKind = 'goal' | 'chance' | 'stop' | 'save' | ChoiceOutcome;
export interface OptionStakes {
  /** Rating points if it comes off (positive) and if it fails (negative), to two decimals. */
  gain: number;
  cost: number;
  gainKind: GainKind;
  costKind: ChainFailure;
}

export function optionStakes(
  session: MatchSession,
  moment: Pick<KeyMoment, 'situationId' | 'budget' | 'step' | 'steps'>,
  choice: DecisionChoice,
): OptionStakes {
  const template = templateOf(moment.situationId, choice.id);
  const family = template?.family ?? 'dribbling';
  const reference = referenceOdds(choice, true);
  const scale = momentScale(session);
  const weight = R.decision[family];
  const lead = moment.step !== undefined && moment.steps !== undefined && moment.step < moment.steps - 1;
  const concede = choice.stakes.failureConcede;
  let gain = weight * (1 - reference) * scale;
  let cost = -weight * reference * scale;
  let gainKind: GainKind = choice.outcome ?? 'goal';
  if (!lead && template) {
    if (template.direct === 'for') {
      gain += goalCredit(session);
      gainKind = 'goal';
    } else if (template.family === 'defending' || template.family === 'goalkeeping') {
      const danger =
        template.fixed ??
        template.againstShare *
          moment.budget.against *
          (template.opponent === 'attacker' ? C.decision.defensiveEdge : 1);
      gain += stopCredit(session, danger, reference);
      gainKind = template.direct === 'against' ? 'save' : 'stop';
    } else if (template.scorer === 'self') {
      gain += choice.stakes.successGoal * goalCredit(session);
    } else if (template.assist) {
      gain += choice.stakes.successGoal * assistCredit(session);
      gainKind = 'chance';
    }
  }
  // A failure that gives a goal away costs the error's credit, in proportion to its chance.
  cost += concede * errorCredit(session);
  if (choice.ifFailed === 'foul-won') cost += weight * C.chains.foulWonCredit * scale;
  return {
    gain: round2(gain),
    cost: round2(cost),
    gainKind,
    costKind: choice.ifFailed ?? (concede >= 0.99 ? 'goal' : 'lost'),
  };
}
