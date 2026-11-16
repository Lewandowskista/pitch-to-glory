import type { MatchPlan } from '../../engine/career/brief';
import { format } from '../../i18n';
import { briefText as b } from '../../i18n/brief';

/** The plan in words: the bold role line, the instruction, and the closing note (if any). */
export function planText(plan: MatchPlan): { headline: string; instruction: string; note: string } {
  const where = b.where[plan.position];
  const params = {
    opponent: plan.params.opponent,
    side: plan.params.side ? b.sides[plan.params.side] : '',
    target: plan.params.target ?? b.fallback.target[plan.group],
    danger: plan.params.danger ?? b.fallback.danger,
  };
  return {
    headline: format(b.roles[plan.role], { where }),
    instruction: format(b.plans[plan.key] ?? '', params),
    note: plan.note ? format(b.notes[plan.note], params) : '',
  };
}
