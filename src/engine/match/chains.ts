/**
 * Decision chains (engine match-22, release 1.0 X1a; docs/EXPERIENCE-REDESIGN-1.0.md section
 * 1.1 and the interface in 1.7; docs/MATCH-BALANCING.md "Decision chains").
 *
 * A match's key moments are four to six chains, each two or three linked decisions in one phase
 * of play: a read, an action and a finish. When a chain comes due its finish is drawn as a key
 * moment's situation always was (the position's weights, the score's tilt, the opposition's
 * style); the lead-in steps before it come from the chain catalogue (chainTable.ts). Every step
 * is a key moment of its own, with its odds, factors and pitch; a lead-in that comes off stages
 * a read of the next step (a named factor), one that fails ends the chain with its declared
 * consequence, which the engine plays out. The finish resolves as a key moment always has.
 *
 * Expected goals: a chain carries the budget a key moment had (the player's share of the team's
 * expected goals over the chains of the match). An attacking finish is worth the budget ÷ the
 * reference reach for each lead-in before it, so the chain realises its budget at the reference
 * player; a lead-in option's value is what the next step is worth when it comes off (looked
 * ahead under each read it may face, playing it well) and its consequence when it does not, so
 * the value hint, the profile's dominance tally and auto-play all read the chain.
 *
 * The director is honest: the hero beat, the close game's climax and the drought change which
 * situations come up, never the odds.
 */
import type {
  ChoiceOutcome,
  DecisionChoice,
  DecisionOutcome,
  KeyMoment,
  MatchEvent,
  MomentRead,
  OutcomeBand,
  Position,
} from '../../model/domain';
import { createRng } from '../rng';
import type {
  AttemptKind,
  ChainCast,
  ChainKind,
  ChainOutcome,
  ChainState,
  ChainSummary,
  KeyedLine,
  MatchSession,
} from './types';
import { MATCH_CONFIG as C } from './tuning';
import type { ChoiceTemplate, Situation } from './situations';
import { UNLOCKS_22, situationOf, templateOf } from './situations22';
import { READS } from './readTable';
import {
  CHAIN_WEIGHTS,
  EDGES,
  FINISH_FAMILY,
  LEAD_IN_DEPTH,
  LEAD_IN_OPTIONS,
  OPTION_EDGES,
  SET_PIECE_READS,
  allowsThree,
  chainPath,
  choiceClass,
  finishKind,
} from './chainTable';
import {
  buildChoices,
  expectedImpact,
  round6,
  situationWeights,
  type ContextRead,
  type DecisionContext,
} from './decisions';
import { causeOfResult } from './cause';
import { contextReads, drawReads, markedBy } from './reads';
import { openMoment, withBookings } from './moments';
import { chance, event, finisher, line } from './events';
import { addRating, creditAttempt, creditDecision, errorCredit } from './report';
import { shotEnding } from './shots';
import { referenceOdds, resolveChoice, rollBooking } from './resolve';
import { momentCount } from './bench';
import { provideChains } from './chainRuntime';
import {
  addedStamp,
  clockKey,
  onPitch,
  opposingStyle,
  playedSlot,
  selectedSide,
  sideTeam,
} from './shared';

const K = C.chains;
const POSITIVE: ReadonlySet<ChainOutcome> = new Set([
  'goal',
  'assist',
  'chance',
  'attempt',
  'stop',
  'won',
]);

// ── Planning ──────────────────────────────────────────────────────────────────

// ── Values ────────────────────────────────────────────────────────────────────

/** An option's band by its chance (`chains.bands`). */
export const outcomeBand = (probability: number): OutcomeBand =>
  probability >= K.bands.likely ? 'likely' : probability >= K.bands.even ? 'even' : 'long';

/**
 * How the game and the player's instruction tilt what a bold option leaves (match tuning, P1).
 * Late in the match (`chains.tilt.from`), a side behind values the big edge more and the
 * cautious one less (the more goals behind, up to `margin`); a side ahead the other way round.
 * A bold risk level (`tactics.risk`) adds `risk`, a careful one takes it away. The tilt scales
 * an edge's distance from 1, so an average of games leaves the chance a chain makes unchanged.
 */
function edgeTilt(next: MatchSession): number {
  const T = K.tilt;
  const m = next.state.match;
  const side = selectedSide(next.setup);
  const margin = m.score[side]! - m.score[1 - side]!;
  const lateness =
    m.minute >= T.from ? Math.max(-T.margin, Math.min(T.margin, -margin)) / T.margin : 0;
  const risk = m.tactics.risk === 'high' ? 1 : m.tactics.risk === 'low' ? -1 : 0;
  return round6(lateness * T.urgency + risk * T.risk);
}
/**
 * An edge's value as the chains play it: its distance from 1 spread by `chains.edgeSpread`
 * (match tuning, P1), so the cautious option pays visibly less than the bold one. The
 * reference reach (`leadInReference`) uses the same value, so a chain played at the reference
 * still realises its budget.
 */
const spreadValue = (name: string | undefined): number => {
  const base = name ? (EDGES[name]?.value ?? 1) : 1;
  return round6(Math.max(0.4, 1 + (base - 1) * K.edgeSpread));
};
/** An edge's value for this match (attacking chains only: a defending edge is the danger left). */
export function edgeValue(next: MatchSession, name: string | undefined, finish: string): number {
  const base = spreadValue(name);
  if (base === 1 || situationOf(finish)?.phase === 'defence') return base;
  return round6(Math.max(0.5, 1 + (base - 1) * (1 + edgeTilt(next))));
}

/** What a finish's chance is the chance of: a goal, a pass, beating your man, a stop, a save. */
function finishOutcome(template: ChoiceTemplate): ChoiceOutcome {
  if (template.direct === 'for') return 'goal';
  if (template.direct === 'against') return 'save';
  if (template.opponent === 'attacker' && template.event !== 'pass')
    return template.event === 'save' ? 'save' : 'stop';
  if (template.event === 'pass') return 'pass';
  if (template.event === 'dribble') return 'beat';
  return 'stop';
}
/** A finish's declared consequence of failing, from what failure leads to. */
function finishFailure(template: ChoiceTemplate, choice: DecisionChoice) {
  if (template.foulOnSuccess) return 'card' as const;
  if (template.direct === 'for') return 'missed' as const;
  if (template.direct === 'against') return 'goal' as const;
  if (template.opponent === 'attacker') return 'shot' as const;
  return choice.stakes.failureConcede >= 0.03 ? ('counter' as const) : ('lost' as const);
}

/**
 * A lead-in step at the reference (decision chains' calibration): over its options and the
 * states of its read (by their weights), at the options' base odds, the chance of getting
 * through (`pass`), that chance times the edge it leaves (`reach`, the edge's `value`), and the
 * expected goals its failure gives away in a chain of `family` (`against`: a break the other
 * way, or the ball lost deep before a build-up finish). Defending lead-ins' consequences are the
 * chain's danger, already in its budget (`chains.danger`), so they count none here.
 */
interface LeadInReference {
  pass: number;
  reach: number;
  against: number;
}
const REFERENCE = new Map<string, LeadInReference>();
function leadInReference(situationId: string, family: string): LeadInReference {
  const key = `${situationId}:${family}`;
  const known = REFERENCE.get(key);
  if (known) return known;
  const options = situationOf(situationId)?.choices ?? [];
  const reads = READS[situationId] ?? [];
  let pass = 0,
    reach = 0,
    against = 0;
  for (const option of options) {
    let odds = option.base;
    for (const read of reads) {
      const total = read.states.reduce((sum, state) => sum + state.weight, 0);
      odds *=
        read.states.reduce((sum, state) => sum + state.weight * (state.odds[option.id] ?? 1), 0) /
        total;
    }
    const edge = edgeOf(option.id, true);
    const failed = LEAD_IN_OPTIONS[option.id]?.ifFailed;
    pass += odds;
    reach += odds * spreadValue(edge);
    if (failed === 'counter')
      against +=
        (1 - odds) * (family === 'build' ? K.consequences.lostDeep : K.consequences.counter);
  }
  const n = Math.max(1, options.length);
  const reference = {
    pass: round6(pass / n),
    reach: round6(reach / n),
    against: round6(against / n),
  };
  REFERENCE.set(key, reference);
  return reference;
}

/**
 * The finish's budget: an attacking finish is worth the chain's budget ÷ the reference reach of
 * each lead-in before it (`leadInReference`: its chance times the edge it leaves, so a chain
 * played at the reference realises its budget, as a key moment does whatever the choice; a
 * family with a fixed reach in `chains.reach` takes that); a defending or keeping finish faces
 * the chain's danger. A lead-in's own budget is never read (its stakes are the chain's).
 */
function finishBudget(
  chain: Pick<ChainState, 'path' | 'budget'>,
  /** The edges along the way (`Edge.value`), multiplied out. */
  value = 1,
): { for: number; against: number } {
  const family = FINISH_FAMILY[chain.path[chain.path.length - 1]!] ?? 'attack';
  const fixed = K.reach[family];
  let divisor = 1;
  for (let step = 0; step < chain.path.length - 1; step++)
    divisor = round6(divisor * (fixed ?? leadInReference(chain.path[step]!, family).reach));
  // An edge makes the chance bigger (in possession) or the danger smaller (defending).
  const finish = chain.path[chain.path.length - 1]!;
  const attack = situationOf(finish)?.phase !== 'defence';
  return {
    for: round6((chain.budget.for / divisor) * (attack ? value : 1)),
    against: round6(Math.min(0.95, chain.budget.against * (attack ? 1 : value))),
  };
}
/**
 * The breaks the other way a match's chains give away at the reference (expected goals), for
 * the opposition's background to give up as it gives up the defence share (minute.ts): every
 * chain the position plays (`momentCount`), by its finish's weight, two or three steps long
 * (`chains.threeSteps`), each lead-in reached at the reference. Without it a chain's failed
 * lead-ins added goals for the opposition on top of its expected goals.
 */
const COUNTERS = new Map<string, number>();
export function expectedCounters(next: MatchSession): number {
  const player = next.setup.players[next.setup.selectedPlayerId]!;
  const keeper = player.primaryPosition === 'GK';
  const position = playedSlot(next).position;
  const role = next.state.match.tactics.role;
  const key = `${position}:${role}:${keeper}`;
  let perChain = COUNTERS.get(key);
  if (perChain === undefined) {
    const pool = situationWeights(position, role, { drama: true, rules22: true }).filter(
      (w) => FINISH_FAMILY[w.situation.id] !== undefined,
    );
    const along = (path: readonly string[], family: string) => {
      let reached = 1,
        given = 0;
      for (const step of path.slice(0, -1)) {
        const lead = leadInReference(step, family);
        given += reached * lead.against;
        reached *= lead.pass;
      }
      return given;
    };
    let total = 0,
      weight = 0;
    for (const { situation, weight: w } of pool) {
      const family = FINISH_FAMILY[situation.id]!;
      const three = allowsThree(situation.id, keeper) ? K.threeSteps : 0;
      const given =
        family === 'attack' || family === 'build'
          ? (1 - three) * along(chainPath(situation.id, 2, keeper), family) +
            three * along(chainPath(situation.id, 3, keeper), family)
          : 0;
      total += w * given;
      weight += w;
    }
    perChain = weight ? round6(total / weight) : 0;
    COUNTERS.set(key, perChain);
  }
  return round6(perChain * momentCount(next));
}
/** What a failed lead-in leads to, in expected goals for and against. */
function consequence(
  chain: ChainState,
  ifFailed: string,
  value: number,
): { for: number; against: number } {
  const Q = K.consequences;
  const family = FINISH_FAMILY[chain.path[chain.path.length - 1]!];
  const finish = finishBudget(chain, value);
  switch (ifFailed) {
    case 'counter':
      return { for: 0, against: family === 'build' ? Q.lostDeep : Q.counter };
    case 'foul-won':
      return { for: Q.foulWon, against: 0 };
    case 'foul':
      return {
        for: 0,
        against: round6(Math.max(Q.counter, Math.min(0.95, finish.against * Q.foul))),
      };
    case 'beaten':
      return { for: 0, against: round6(Math.min(0.95, finish.against * Q.beaten)) };
    default:
      return { for: 0, against: 0 };
  }
}
/** The edge a lead-in option leaves for the next step, when it comes off or (a set piece) not. */
const edgeOf = (optionId: string, success: boolean): string | undefined =>
  OPTION_EDGES[optionId]?.[success ? 'success' : 'failure'];
/**
 * An edge as a step's read: its named factor (`match.read.edge.<state>`) and the odds of each
 * option it bears on, by what the option does (`EDGES`).
 */
export function edgeRead(
  situation: Situation,
  state: string,
): { read: MomentRead; factor: ContextRead } {
  const multipliers = EDGES[state]?.odds ?? {};
  const odds: Record<string, number> = {};
  for (const template of [...situation.choices, ...(UNLOCKS_22[situation.id] ?? [])]) {
    const multiplier = multipliers[choiceClass(template)];
    if (multiplier !== undefined && multiplier !== 1) odds[template.id] = multiplier;
  }
  return {
    read: { id: 'edge', state },
    factor: { key: `match.read.edge.${state}`, source: 'attribute', odds },
  };
}
/** At most three options a step: the weakest base choice gives way (a skill's never does). */
function capChoices(choices: DecisionChoice[]): DecisionChoice[] {
  const out = [...choices];
  while (out.length > 3) {
    const base = out.filter((choice) => !choice.requiredTraitId);
    const pool = base.length ? base : out;
    const weakest = pool.reduce((low, choice) =>
      expectedImpact(choice).net < expectedImpact(low).net ? choice : low,
    );
    out.splice(out.indexOf(weakest), 1);
  }
  return out;
}
/**
 * The final step's floor (P3): unless the finish is a hard chance (`chains.hardFinishes`, said
 * so by its stakes line), its best option is lifted to `chains.floor` by a named factor, so a
 * chain that reaches its last step never faces three long shots. The shown chance is the true
 * one.
 */
function withFloor(choices: DecisionChoice[], situationId: string): DecisionChoice[] {
  if (K.hardFinishes.includes(situationId) || !choices.length) return choices;
  const best = choices.reduce((top, choice) =>
    choice.probability > top.probability ? choice : top,
  );
  if (best.probability >= K.floor) return choices;
  const lifted = {
    ...best,
    probability: K.floor,
    factors: [
      ...best.factors,
      {
        labelKey: 'match.factor.floor',
        source: 'attribute' as const,
        contribution: round6(K.floor - best.probability),
      },
    ],
  };
  return choices.map((choice) => (choice === best ? lifted : choice));
}
/**
 * A step's choices finished for the chain: a lead-in option's stakes are the next step's value
 * when it comes off and its consequence when not; a finish keeps its stakes and at most three
 * options. Every option names its outcome, its band and its declared consequence.
 */
function decorateStep(
  next: MatchSession,
  chain: ChainState,
  index: number,
  choices: DecisionChoice[],
  context: DecisionContext,
  /** The edges so far, multiplied out. */
  value: number,
): DecisionChoice[] {
  const after = (edge: string | undefined) =>
    round6(value * edgeValue(next, edge, chain.path[chain.path.length - 1]!));
  const situationId = chain.path[index]!;
  const finish = index === chain.path.length - 1;
  const setPiece = SET_PIECE_READS.has(situationId);
  const shaped = finish
    ? withFloor(capChoices(choices), situationId)
    : choices.map((choice) => {
        const won = edgeOf(choice.id, true),
          lost = edgeOf(choice.id, false);
        const success = continuation(next, chain, index + 1, won, after(won), context);
        const failure = setPiece
          ? continuation(next, chain, index + 1, lost, after(lost), context)
          : consequence(chain, LEAD_IN_OPTIONS[choice.id]?.ifFailed ?? 'lost', value);
        return {
          ...choice,
          stakes: {
            successGoal: success.for,
            successConcede: success.against,
            failureGoal: failure.for,
            failureConcede: failure.against,
          },
        };
      });
  return shaped.map((choice) => {
    const option = LEAD_IN_OPTIONS[choice.id];
    const template = templateOf(situationId, choice.id);
    return {
      ...choice,
      outcome: option?.outcome ?? (template ? finishOutcome(template) : 'stop'),
      band: outcomeBand(choice.probability),
      ifFailed: option?.ifFailed ?? (template ? finishFailure(template, choice) : 'lost'),
    };
  });
}
/**
 * What the step at `index` is worth, played well, with the edge the step before left: the best
 * option's expected goals for and against, averaged over the reads still to be drawn (by their
 * weights; a matchup read is known).
 */
function continuation(
  next: MatchSession,
  chain: ChainState,
  index: number,
  edge: string | undefined,
  value: number,
  base: DecisionContext,
): { for: number; against: number } {
  const situation = situationOf(chain.path[index]!)!;
  const budget = finishBudget(chain, value);
  const sample = drawReads(next, situation, chain.opponents);
  const edged = edge ? edgeRead(situation, edge) : undefined;
  let combos: { reads: MomentRead[]; weight: number }[] = [{ reads: [], weight: 1 }];
  for (const read of READS[situation.id] ?? []) {
    const known = read.kind ? sample.find((entry) => entry.id === read.id) : undefined;
    if (known) {
      combos = combos.map((combo) => ({ reads: [...combo.reads, known], weight: combo.weight }));
      continue;
    }
    const total = read.states.reduce((sum, state) => sum + state.weight, 0);
    combos = combos.flatMap((combo) =>
      read.states.map((state) => ({
        reads: [...combo.reads, { id: read.id, state: state.id }],
        weight: (combo.weight * state.weight) / total,
      })),
    );
  }
  const marked = markedBy(next);
  let goalsFor = 0,
    goalsAgainst = 0;
  for (const combo of combos) {
    const factors = [
      ...(edged ? [edged.factor] : []),
      ...contextReads(situation, combo.reads, marked),
    ];
    const context: DecisionContext = { ...base, situation, budget };
    if (factors.length) context.reads = factors;
    else delete context.reads;
    const choices = withBookings(
      next,
      decorateStep(next, chain, index, buildChoices(context), context, value),
      combo.reads,
    );
    let best = choices[0]!;
    let bestNet = expectedImpact(best).net;
    for (const choice of choices.slice(1)) {
      const net = expectedImpact(choice).net;
      if (net > bestNet) {
        best = choice;
        bestNet = net;
      }
    }
    const impact = expectedImpact(best);
    goalsFor += combo.weight * impact.for;
    goalsAgainst += combo.weight * impact.against;
  }
  return { for: round6(goalsFor), against: round6(goalsAgainst) };
}

// ── Opening ───────────────────────────────────────────────────────────────────

/** A situation's budget weight in a chain: the chain catalogue's where it has one. */
const chainWeight = (situation: Situation, end: 'attack' | 'defence') =>
  CHAIN_WEIGHTS[situation.id]?.[end] ??
  (end === 'attack' ? situation.attackWeight : situation.defenceWeight);
/**
 * A chain's budget: as a key moment's (`momentBudget`), the player's share of each side's
 * expected goals over the match's chains, by the situation's weight against the position's
 * mix, with the chain catalogue's weights for the set pieces and last-ditch situations whose
 * value is fixed or capped (`CHAIN_WEIGHTS`), a defending finish's danger × `chains.danger`
 * (getting there first is worth something), and at most `chains.maximumBudget` each way.
 */
function chainBudget(
  situation: Situation,
  weights: readonly { situation: Situation; weight: number }[],
  shares: { attack: number; defence: number },
  expected: { own: number; opposition: number },
  count: number,
): { for: number; against: number } {
  const total = weights.reduce((sum, w) => sum + w.weight, 0);
  const mean = (end: 'attack' | 'defence') =>
    weights.reduce((sum, w) => sum + w.weight * chainWeight(w.situation, end), 0) / total;
  const attack = mean('attack'),
    defence = mean('defence');
  const cap = K.maximumBudget;
  return {
    for: attack
      ? round6(
          Math.min(
            cap,
            (expected.own * shares.attack * chainWeight(situation, 'attack')) / (count * attack),
          ),
        )
      : 0,
    against: defence
      ? round6(
          Math.min(
            cap,
            ((expected.opposition * shares.defence * chainWeight(situation, 'defence')) /
              (count * defence)) *
              (situation.phase === 'defence' ? K.danger : 1),
          ),
        )
      : 0,
  };
}

/** Whether the selected player's chains are judged as an attacker's (for the hero beat). */
const attacking = (next: MatchSession) => next.state.shares.attack >= next.state.shares.defence;
/** A chain's worth for the hero beat: expected goals for an attacker, danger for the rest. */
const worth = (next: MatchSession, budget: { for: number; against: number }) =>
  attacking(next) ? budget.for : budget.against;

/**
 * A chain comes due: its finish is drawn (the hero beat and the drought from the situations
 * worth `hero.prize`, the climax from those that take three steps), its length, path, budget
 * and cast; the chain-start line is logged and the first step opens.
 */
export function openChain(next: MatchSession): void {
  const s = next.state,
    m = s.match,
    setup = next.setup;
  const player = setup.players[setup.selectedPlayerId]!;
  const keeper = player.primaryPosition === 'GK';
  const clock = clockKey(s);
  const side = selectedSide(setup);
  const margin = m.score[side]! - m.score[1 - side]!;
  const marked = markedBy(next);
  const weights = situationWeights(playedSlot(next).position, m.tactics.role, {
    drama: true,
    state: { minute: m.minute, margin },
    opponentStyle: opposingStyle(setup),
    rules22: true,
    twoFooted: player.foot === 'both' || player.traits.includes('two-footed'),
    ...(marked ? { marked } : {}),
  });
  const last = s.momentMinutes[s.momentMinutes.length - 1];
  const climax = s.director?.climax === true && m.minute === last && s.momentMinutes.length > 0;
  const director = s.director ?? {};
  const heroDue =
    director.hero !== undefined && director.hero === m.minute && !s.added && !director.heroDone;
  const droughtDue =
    setup.drought === true && ((s.chains?.length ?? 0) === 0 || heroDue) && !director.heroDone;
  const budgetOf = (situation: Situation) =>
    chainBudget(
      situation,
      weights,
      s.shares,
      { own: s.expectedGoals[side]!, opposition: s.expectedGoals[1 - side]! },
      momentCount(next),
    );
  let pool = weights.filter((w) => FINISH_FAMILY[w.situation.id] !== undefined);
  if (climax) {
    const three = pool.filter((w) => allowsThree(w.situation.id, keeper));
    if (three.length) pool = three;
  }
  const special = heroDue || droughtDue;
  if (special) {
    // Open play at the player's end of it (a set piece is never the hero's): those worth the
    // hero's prize where there are any, else all of them, the budget raised to it below.
    const phase = attacking(next) ? 'attack' : 'defence';
    const open = pool.filter(
      (w) => w.situation.phase === phase && FINISH_FAMILY[w.situation.id] !== 'set-piece',
    );
    if (open.length) pool = open;
    const rich = pool.filter((w) => worth(next, budgetOf(w.situation)) >= K.hero.prize);
    if (rich.length) pool = rich;
  }
  const rng = createRng(`${setup.seed}:situation:${clock}`);
  let finish = pool[pool.length - 1]!.situation;
  let target = rng.next() * pool.reduce((sum, w) => sum + w.weight, 0);
  for (const w of pool) {
    target -= w.weight;
    if (target < 0) {
      finish = w.situation;
      break;
    }
  }
  const stream = createRng(`${setup.seed}:chain:${clock}`);
  const three = allowsThree(finish.id, keeper);
  const roll = stream.next();
  const steps: 2 | 3 = three && (climax || roll < K.threeSteps) ? 3 : 2;
  const path = chainPath(finish.id, steps, keeper);
  // The budget at the reference player; the hero's is at least the hero's prize.
  const raw = budgetOf(finish);
  const budget = special
    ? attacking(next)
      ? { for: round6(Math.max(raw.for, K.hero.prize)), against: raw.against }
      : { for: raw.for, against: round6(Math.max(raw.against, K.hero.prize)) }
    : raw;
  // The opponents every step faces, drawn once (the cast).
  const opposition = side === 0 ? m.away : m.home;
  const theirs = onPitch(opposition);
  const pick = (positions: Position[]) => {
    const pool = theirs.filter((id) => positions.includes(setup.players[id]!.primaryPosition));
    return stream.pick(pool.length ? pool : theirs);
  };
  const opponents = {
    keeper: pick(['GK']),
    defender: pick(['CB', 'LB', 'RB', 'DM']),
    attacker: pick(['ST', 'LW', 'RW', 'AM']),
  };
  const kind: ChainKind = finishKind(finish.id, keeper);
  // The prize on the stakes header: the chain's expected goals at the start (the reference
  // player's), or the danger it faces.
  const prize = finish.phase === 'defence' ? budget.against : budget.for;
  const index = s.chains?.length ?? 0;
  const id = `${clock}-${index}`;
  const chain: ChainState = {
    id,
    kind,
    minute: m.minute,
    ...addedStamp(s),
    side: finish.phase === 'defence' ? ((1 - side) as 0 | 1) : side,
    steps,
    step: 0,
    stakes: stakesLine(next, kind, climax, special && heroDue, prize),
    prize,
    ...(climax ? { climax: true as const } : {}),
    ...(heroDue ? { hero: true as const } : {}),
    results: [],
    path,
    budget,
    opponents,
    weight: decisiveWeight(next, finish.id, climax),
    ratingFrom: s.stats.rating,
  };
  const start = event(
    next,
    'chain-start',
    player.clubId!,
    player.id,
    line(next, 'match.commentary.chain-start', side),
  );
  start.chainId = id;
  s.decisionChain = chain;
  openChainStep(next);
}
/** How much a chain counts toward the rating: see `chains.decisive`. */
function decisiveWeight(next: MatchSession, finish: string, climax: boolean): number {
  const T = K.decisive;
  const m = next.state.match;
  const side = selectedSide(next.setup);
  const close = Math.abs(m.score[side]! - m.score[1 - side]!) <= 1;
  let weight = 1;
  if (T.situations.includes(finish)) weight *= T.situation;
  if (climax || (m.minute >= T.late && close)) weight *= T.closeLate;
  return round6(Math.min(T.cap, weight));
}
/** The stakes header: the kind of chain, a climax's or hero's words, the minute and the score. */
function stakesLine(
  next: MatchSession,
  kind: ChainKind,
  climax: boolean,
  hero: boolean,
  prize: number,
): KeyedLine {
  const s = next.state,
    m = s.match;
  const side = selectedSide(next.setup);
  const own = m.score[side]!,
    against = m.score[1 - side]!;
  const state = own === against ? 'level' : own > against ? 'ahead' : 'behind';
  return {
    key: climax
      ? `match.chain.stakes.climax.${state}`
      : hero
        ? `match.chain.stakes.hero.${kind}`
        : `match.chain.stakes.${kind}`,
    params: {
      minute: m.minute,
      ...(s.added ? { added: s.added } : {}),
      for: own,
      against,
      prize: Math.round(prize * 100),
    },
  };
}
/** Open the chain's current step as a key moment. */
function openChainStep(next: MatchSession): void {
  const s = next.state,
    setup = next.setup;
  const chain = s.decisionChain!;
  const situation = situationOf(chain.path[chain.step]!)!;
  const finish = situationOf(chain.path[chain.path.length - 1]!)!;
  const lead = chain.step < chain.path.length - 1;
  const edge = chain.staged?.find((read) => read.id === 'edge')?.state;
  openMoment(next, undefined, {
    situation,
    scene: finish,
    depth: lead ? (LEAD_IN_DEPTH[situation.id] ?? 0) : 0,
    budget: finishBudget(chain, chain.value ?? 1),
    ...(edge ? { edge: edgeRead(situation, edge) } : {}),
    opponents: chain.opponents,
    stream: `${setup.seed}:chain:${chain.id}:${chain.step}`,
    suffix: `chain:${chain.id}:${chain.step}`,
    replace: chain.step > 0,
    ...(lead ? { variants: K.leadInVariants } : {}),
    decorate: (choices, context) =>
      decorateStep(next, chain, chain.step, choices, context, chain.value ?? 1),
    fields: { chainId: chain.id, step: chain.step, steps: chain.steps },
  });
  const moment = s.currentMoment!;
  moment.chainCast = castOf(next, chain, moment);
}
/**
 * Who a step involves: you, the direct opponent, up to two teammates and two opponents, the
 * keeper, and up to four others nearest the ball, drawn faint.
 */
function castOf(next: MatchSession, chain: ChainState, moment: KeyMoment): ChainCast {
  const setup = next.setup;
  const you = setup.selectedPlayerId;
  const side = selectedSide(setup);
  const ownTeam = new Set(side === 0 ? setup.home.playerIds : setup.away.playerIds);
  const cast = moment.cast;
  const attack = chain.side === side;
  const opponent = cast?.presser ?? (attack ? chain.opponents.defender : chain.opponents.attacker);
  const named = [cast?.runner, cast?.crosser, ...(cast?.free ?? []), ...(cast?.cover ?? [])];
  const unique = (ids: (string | undefined)[]) => [
    ...new Set(ids.filter((id): id is string => !!id && id !== you && id !== opponent)),
  ];
  const keeper = cast?.keeper ?? (attack ? chain.opponents.keeper : undefined);
  const teammates = unique(named.filter((id) => id && ownTeam.has(id)))
    .filter((id) => id !== keeper)
    .slice(0, 2);
  const defenders = unique(named.filter((id) => id && !ownTeam.has(id)))
    .filter((id) => id !== keeper)
    .slice(0, 2);
  const taken = new Set([you, opponent, keeper, ...teammates, ...defenders]);
  const ball = moment.frame.ball;
  const ghosts = moment.frame.players
    .filter((p) => !taken.has(p.id))
    .map((p) => ({ id: p.id, gap: (p.point.x - ball.x) ** 2 + (p.point.y - ball.y) ** 2 }))
    .sort((a, b) => a.gap - b.gap || (a.id < b.id ? -1 : 1))
    .slice(0, 4)
    .map((p) => p.id);
  return {
    you,
    ...(opponent ? { opponent } : {}),
    teammates,
    defenders,
    ...(keeper && keeper !== you ? { keeper } : {}),
    ghosts,
  };
}

// ── Answering ─────────────────────────────────────────────────────────────────

/** The one-line reason for a step's result: the factor that moved the odds most, and the chance. */
function causeOf(choice: DecisionChoice, success: boolean): KeyedLine {
  const cause = causeOfResult(choice.factors, success);
  return {
    key: `match.chain.cause.${cause.kind}`,
    params: {
      ...(cause.factor ? { factor: cause.factor } : {}),
      ...(cause.points !== undefined ? { points: cause.points } : {}),
      chance: Math.round(choice.probability * 100),
    },
  };
}

/**
 * Answer the chain's current step. A lead-in that comes off (or a set piece's read) stages the
 * next step's read and opens it in the same minute: 'continued'. A failed lead-in plays its
 * consequence and the finish resolves as a key moment; either ends the chain: 'ended', and the
 * caller plays the rest of the minute.
 */
export function answerChainStep(next: MatchSession, choiceId: string): 'continued' | 'ended' {
  const s = next.state,
    m = s.match;
  const chain: ChainState = { ...s.decisionChain!, results: [...s.decisionChain!.results] };
  s.decisionChain = chain;
  const moment = s.currentMoment!;
  const choice = moment.choices.find((entry) => entry.id === choiceId);
  if (!choice) throw new Error('Invalid decision choice');
  const finish = chain.step === chain.path.length - 1;
  const first = m.events.length;
  let outcome: ChainOutcome;
  let attempt: AttemptKind | undefined;
  let success: boolean;
  if (!finish) {
    const answer = resolveLeadIn(next, moment, choice);
    success = answer.success;
    chain.results.push({
      step: chain.step,
      choiceId,
      probability: choice.probability,
      success,
      cause: causeOf(choice, success),
    });
    if ((success || answer.setPiece) && !s.sentOff) {
      const edge = edgeOf(choiceId, success);
      chain.staged = edge ? [{ id: 'edge', state: edge }] : [];
      if (edge)
        chain.value = round6(
          (chain.value ?? 1) * edgeValue(next, edge, chain.path[chain.path.length - 1]!),
        );
      chain.step++;
      openChainStep(next);
      return 'continued';
    }
    outcome = answer.outcome;
  } else {
    resolveChoice(next, choiceId);
    const decision = m.events
      .slice(first)
      .find((entry) => entry.outcome?.input.momentId === moment.id);
    success = decision?.outcome?.success ?? false;
    chain.results.push({
      step: chain.step,
      choiceId,
      probability: choice.probability,
      success,
      cause: causeOf(choice, success),
    });
    const result = finishResult(next, moment, choice, success, first);
    outcome = result.outcome;
    attempt = result.attempt;
    // A good attempt rates a little above zero instead of the miss's cost (`chains.attemptRating`).
    if (attempt)
      creditAttempt(
        next,
        templateOf(moment.situationId, choice.id)!.family,
        referenceOdds(choice, true),
        K.attemptRating,
      );
  }
  endChain(next, outcome, attempt);
  return 'ended';
}

/** A lead-in step: its roll, its line, its credit and, failed, its consequence played out. */
function resolveLeadIn(
  next: MatchSession,
  moment: KeyMoment,
  choice: DecisionChoice,
): { success: boolean; setPiece: boolean; outcome: ChainOutcome } {
  const s = next.state,
    m = s.match,
    setup = next.setup;
  const option = LEAD_IN_OPTIONS[choice.id];
  if (!option) throw new Error('Invalid decision choice');
  const template = option.template;
  const { goals: scored, assists: assisted } = s.stats;
  const rng = createRng(`${setup.seed}:decision:${m.minute}:${moment.id}:${choice.id}`);
  const roll = rng.next(),
    success = roll < choice.probability;
  const p = setup.players[setup.selectedPlayerId]!,
    side = selectedSide(setup);
  const decided: DecisionOutcome = {
    input: { momentId: moment.id, choiceId: choice.id },
    success,
    roll,
    probability: choice.probability,
    factors: choice.factors,
  };
  event(
    next,
    template.event,
    p.clubId!,
    p.id,
    line(next, `match.commentary.${template.commentary}.${success ? 'success' : 'failure'}`, side),
    decided,
  );
  if (template.stat === 'passes') {
    s.stats.passesAttempted++;
    if (success) s.stats.passesCompleted++;
  }
  const setPiece = SET_PIECE_READS.has(moment.situationId);
  let card: string | undefined;
  let conceded = false;
  if (!success && !setPiece) {
    if (option.ifFailed === 'foul') card = rollBooking(next, moment, choice, decided, success);
    if (choice.stakes.failureConcede > 0) {
      conceded = chance(
        next,
        1 - side,
        finisher(next, 1 - side, rng),
        choice.stakes.failureConcede,
        rng,
        'match.commentary.counter',
      );
      if (conceded) {
        s.stats.errors++;
        addRating(next, 'errors', errorCredit(next));
      }
    }
    if (choice.stakes.failureGoal > 0)
      chance(
        next,
        side,
        finisher(next, side, rng, p.id),
        choice.stakes.failureGoal,
        rng,
        'match.commentary.chance',
      );
  }
  // The decision's credit against the reference player's odds, and its par: the goals a
  // reference player's failure would concede. What the next step is worth is that step's.
  const reference = referenceOdds(choice, true);
  // A foul won is half a success (`chains.foulWonCredit`): the move stopped, a set piece came.
  const credit =
    success || setPiece ? success : option.ifFailed === 'foul-won' ? K.foulWonCredit : false;
  creditDecision(next, template.family, credit, reference, {
    scored,
    assisted,
    goals: 0,
    assists: 0,
    danger: 0,
    conceded: setPiece ? 0 : round6((1 - reference) * choice.stakes.failureConcede),
  });
  const outcome: ChainOutcome = card
    ? 'card'
    : conceded
      ? 'conceded'
      : option.ifFailed === 'foul'
        ? 'foul'
        : option.ifFailed === 'foul-won'
          ? 'won'
          : 'lost';
  return { success, setPiece, outcome };
}

/** How a chain that reached its finish ended, from what the finish led to. */
function finishResult(
  next: MatchSession,
  moment: KeyMoment,
  choice: DecisionChoice,
  success: boolean,
  first: number,
): { outcome: ChainOutcome; attempt?: AttemptKind } {
  const setup = next.setup,
    m = next.state.match;
  const side = selectedSide(setup);
  const you = setup.selectedPlayerId;
  const template = templateOf(moment.situationId, choice.id);
  const events = m.events.slice(first);
  const own = sideTeam(next, side),
    theirs = sideTeam(next, 1 - side);
  const goals = events.filter((entry) => entry.kind === 'goal');
  const done = (outcome: ChainOutcome) => ({ outcome });
  if (template?.foulOnSuccess && success) return done('foul');
  if (events.some((entry) => entry.kind === 'card' && entry.playerId === you)) return done('card');
  if (goals.some((entry) => entry.teamId === theirs)) return done('conceded');
  if (goals.some((entry) => entry.teamId === own && entry.playerId === you)) return done('goal');
  if (goals.some((entry) => entry.teamId === own && entry.assistId === you)) return done('assist');
  if (goals.some((entry) => entry.teamId === own)) return done('chance');
  if (!template) return done(success ? 'won' : 'lost');
  if (template.direct === 'for') {
    // A shot that did not go in was always a chance; one saved, blocked, turned round the post
    // or off the woodwork is said so (a shot off target stays a plain chance).
    if (success) return done('chance');
    const good = goodAttempt(next, events, own, theirs, you);
    return good.outcome === 'attempt' ? good : done('chance');
  }
  if (template.direct === 'against' || template.opponent === 'attacker') {
    if (success) return done('stop');
    return goodAttempt(next, events, own, theirs, you);
  }
  if (!success) return goodAttempt(next, events, own, theirs, you);
  return done(
    events.some((entry) => entry.kind === 'shot' && entry.teamId === own) ? 'chance' : 'won',
  );
}

/**
 * A failed finish that still left something real (match-22 `attempt`), judged from the events
 * the finish produced: a shot of yours saved, parried to a corner, blocked or off the woodwork;
 * a teammate's shot from your final ball; defending, the attacker's shot that missed with
 * nothing conceded. A shot off target, or nothing at all, stays 'lost'.
 */
function goodAttempt(
  next: MatchSession,
  events: readonly MatchEvent[],
  own: string,
  theirs: string,
  you: string,
): { outcome: ChainOutcome; attempt?: AttemptKind } {
  const lost = { outcome: 'lost' as const };
  const good = (attempt: AttemptKind) => ({ outcome: 'attempt' as const, attempt });
  const kind = next.state.decisionChain!.kind;
  if (kind === 'defence' || kind === 'keeper')
    return events.some((entry) => entry.kind === 'shot' && entry.teamId === theirs)
      ? good('missed')
      : lost;
  const shots = events.filter((entry) => entry.kind === 'shot' && entry.teamId === own);
  const mine = shots.find((entry) => entry.playerId === you);
  if (mine) {
    const ending = shotEnding(mine);
    return ending === 'catch' || ending === 'smother' || ending === 'punch'
      ? good('saved')
      : ending === 'parry'
        ? good('corner')
        : ending === 'block'
          ? good('blocked')
          : ending === 'woodwork'
            ? good('woodwork')
            : lost;
  }
  return shots.length > 0 ? good('teammate') : lost;
}

/** The chain is over: its summary, its end line, and the director's note of its worth. */
function endChain(next: MatchSession, outcome: ChainOutcome, attempt?: AttemptKind): void {
  const s = next.state,
    setup = next.setup;
  const chain = s.decisionChain!;
  const summary: ChainSummary = {
    id: chain.id,
    kind: chain.kind,
    minute: chain.minute,
    ...(chain.addedTime ? { addedTime: chain.addedTime } : {}),
    outcome,
    ...(attempt ? { attempt } : {}),
    positive: POSITIVE.has(outcome),
    steps: chain.steps,
    ...(chain.prize !== undefined ? { prize: chain.prize } : {}),
    ...(chain.climax ? { climax: true as const } : {}),
    ...(chain.hero ? { hero: true as const } : {}),
    results: chain.results,
    ...(chain.ratingFrom !== undefined
      ? { rating: Math.round((s.stats.rating - chain.ratingFrom) * 100) / 100 }
      : {}),
  };
  s.chains = [...(s.chains ?? []), summary];
  delete s.decisionChain;
  if ((chain.prize ?? 0) >= K.hero.prize && !s.director?.heroDone)
    s.director = { ...s.director, heroDone: true };
  const player = setup.players[setup.selectedPlayerId]!;
  const end = event(
    next,
    'chain-end',
    player.clubId!,
    player.id,
    line(
      next,
      `match.commentary.chain-${attempt ? `attempt-${attempt}` : outcome}`,
      selectedSide(setup),
    ),
  );
  end.chainId = chain.id;
  end.chainOutcome = outcome;
  if (attempt) end.chainAttempt = attempt;
}

// The engine reaches the chains through the runtime (chainRuntime.ts): they register as they load.
provideChains({ openChain, answerChainStep, expectedCounters });
