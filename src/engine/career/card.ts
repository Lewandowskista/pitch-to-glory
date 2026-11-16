/**
 * Growth you can see (release 1.0, X2): the player card's tier, the squad status ladder, the
 * hub's one "next milestone", the Coach's plan for spending attribute points and the skill
 * branches read as named archetypes. Pure derivations from the saved world (no save fields),
 * so the hub, the report, the profile and their tests agree.
 */
import type { Career, SkillBranch, World } from '../../model/domain';
import { CONFIG } from '../config';
import { ABILITY_WEIGHTS, overallRating } from '../strength';
import { ATTRIBUTE_KEYS, KEEPER_KEYS, isKeeperKey, type AnyAttribute } from '../ageing';
import {
  attributeCost,
  attributeValue,
  careerPlayer,
  levelProgress,
  raiseAttribute,
} from './progression';
import { currentRole } from './market/rules';
import { SKILL_BY_ID } from './catalogue';

const K = CONFIG.career.card;

export type CardTier = 'bronze' | 'silver' | 'gold' | 'elite' | 'icon';
export const CARD_TIERS: readonly CardTier[] = ['bronze', 'silver', 'gold', 'elite', 'icon'];

/** The overall at which a tier starts (Bronze from the bottom). */
export function tierFloor(tier: CardTier): number {
  return tier === 'bronze' ? 1 : K.tiers[tier];
}

/** The card a given overall earns: Bronze < 55, Silver 55–69, Gold 70–79, Elite 80–87, Icon 88+. */
export function cardTier(overall: number): CardTier {
  if (overall >= K.tiers.icon) return 'icon';
  if (overall >= K.tiers.elite) return 'elite';
  if (overall >= K.tiers.gold) return 'gold';
  if (overall >= K.tiers.silver) return 'silver';
  return 'bronze';
}

/** The next tier and the overall it starts at, or null on an Icon card. */
export function nextTier(overall: number): { tier: CardTier; at: number } | null {
  const index = CARD_TIERS.indexOf(cardTier(overall));
  const tier = CARD_TIERS[index + 1];
  return tier ? { tier, at: tierFloor(tier) } : null;
}

/** The squad status ladder, lowest first. */
export type SquadStatus = 'youth' | 'backup' | 'rotation' | 'key' | 'star' | 'captain' | 'legend';
export const SQUAD_STATUSES: readonly SquadStatus[] = [
  'youth',
  'backup',
  'rotation',
  'key',
  'star',
  'captain',
  'legend',
];

/**
 * Where the career player stands at their club: the contract's role (the loan's while on
 * loan), raised to Star for a key player who is the squad's best, Captain while captaining the
 * club and Legend once the club has granted a testimonial.
 */
export function squadStatus(world: World): SquadStatus {
  const career = world.career!;
  const player = careerPlayer(world);
  const clubId = player.clubId;
  if (clubId && (career.testimonials ?? []).includes(clubId)) return 'legend';
  if (clubId && career.captaincy?.clubId === clubId) return 'captain';
  const role = currentRole(world);
  if (role !== 'key') return role;
  const club = clubId ? world.clubs[clubId] : undefined;
  const own = overallRating(player);
  const best = (club?.playerIds ?? []).every((id) => {
    const other = world.players[id];
    return !other || other.id === player.id || other.retired || overallRating(other) <= own;
  });
  return best ? 'star' : 'key';
}

/** The hub's single next milestone, with what it needs; the copy lives in the i18n files. */
export type Milestone =
  | { kind: 'tier'; tier: CardTier; at: number; overall: number; gap: number }
  | { kind: 'stat'; stat: 'goals' | 'assists' | 'cleanSheets'; target: number; gap: number }
  | { kind: 'level'; level: number; xp: number; points: number }
  | { kind: 'max' };

/** The season's line for the stat that defines the player's position. */
function seasonStat(career: Career, season: number, stat: 'goals' | 'assists' | 'cleanSheets') {
  let total = 0;
  for (const match of career.matches) {
    if (match.season !== season || match.minutes <= 0) continue;
    total +=
      stat === 'cleanSheets'
        ? match.cleanSheet
          ? 1
          : 0
        : stat === 'goals'
          ? match.goals
          : match.assists;
  }
  return total;
}
const STAT_BY_POSITION: Record<string, 'goals' | 'assists' | 'cleanSheets'> = {
  GK: 'cleanSheets',
  CB: 'cleanSheets',
  LB: 'cleanSheets',
  RB: 'cleanSheets',
  DM: 'assists',
  CM: 'assists',
  AM: 'assists',
  LW: 'goals',
  RW: 'goals',
  ST: 'goals',
};

/**
 * One next milestone, the nearest kind of progress first: a card tier within reach, then a
 * round season target within reach (goals for forwards, assists for midfielders, clean sheets
 * for the back line), otherwise the next level and the points it brings.
 */
export function nextMilestone(world: World): Milestone {
  const career = world.career!;
  const player = careerPlayer(world);
  const overall = overallRating(player);
  const tier = nextTier(overall);
  if (tier && tier.at - overall <= K.tierWindow)
    return { kind: 'tier', tier: tier.tier, at: tier.at, overall, gap: tier.at - overall };
  const stat = STAT_BY_POSITION[player.primaryPosition] ?? 'goals';
  const value = seasonStat(career, world.date.season, stat);
  const target = (Math.floor(value / K.statStep) + 1) * K.statStep;
  if (value > 0 && target - value <= K.statWindow)
    return { kind: 'stat', stat, target, gap: target - value };
  const progress = levelProgress(career);
  if (progress.needed <= 0) return { kind: 'max' };
  return {
    kind: 'level',
    level: career.level + 1,
    xp: Math.max(1, progress.needed - progress.into),
    points: CONFIG.career.attributePointsPerLevel,
  };
}

/** How much an attribute counts toward the overall at the player's position. */
function overallWeight(position: string, key: AnyAttribute): number {
  if (position === 'GK') return isKeeperKey(key) ? 1 : 0.25;
  if (isKeeperKey(key)) return 0;
  return (
    ABILITY_WEIGHTS[position as keyof typeof ABILITY_WEIGHTS][
      key as keyof typeof ABILITY_WEIGHTS.ST
    ] ?? 1
  );
}

export interface CoachPlanStep {
  key: AnyAttribute;
  from: number;
  to: number;
}

/**
 * The Coach's plan (X2): spend every attribute point the way the overall rewards most — each
 * point goes to the attribute with the best weight per cost at the player's position, the
 * lowest value first on a tie, then the attribute's order. Deterministic; returns the new world
 * and what was raised (one entry per attribute, first value to last).
 */
export function coachPlan(world: World): { world: World; steps: CoachPlanStep[] } {
  let current = world;
  const steps = new Map<AnyAttribute, CoachPlanStep>();
  const position = careerPlayer(world).primaryPosition;
  const keys: readonly AnyAttribute[] = [...ATTRIBUTE_KEYS, ...KEEPER_KEYS];
  for (let guard = 0; guard < 500; guard++) {
    const points = current.career!.attributePoints;
    const player = careerPlayer(current);
    let best: { key: AnyAttribute; score: number; value: number } | null = null;
    for (const key of keys) {
      const cost = attributeCost(current, key);
      const weight = overallWeight(position, key);
      if (cost === null || cost > points || weight <= 0) continue;
      const score = weight / cost;
      const value = attributeValue(player, key);
      if (!best || score > best.score || (score === best.score && value < best.value))
        best = { key, score, value };
    }
    if (!best) break;
    const from = best.value;
    current = raiseAttribute(current, best.key);
    const to = attributeValue(careerPlayer(current), best.key);
    const step = steps.get(best.key);
    steps.set(best.key, { key: best.key, from: step?.from ?? from, to });
  }
  return { world: current, steps: [...steps.values()] };
}

/** Skill branches as the identity they build (X2), ranked by the skills unlocked in each. */
export interface Archetype {
  branch: SkillBranch;
  rank: number;
}
/** The player's archetypes, strongest first; empty until a skill is unlocked. */
export function archetypes(career: Pick<Career, 'skills'>): Archetype[] {
  const ranks = new Map<SkillBranch, number>();
  for (const id of career.skills) {
    const skill = SKILL_BY_ID[id];
    if (skill) ranks.set(skill.branch, (ranks.get(skill.branch) ?? 0) + 1);
  }
  return [...ranks.entries()]
    .map(([branch, rank]) => ({ branch, rank }))
    .sort((a, b) => b.rank - a.rank || (a.branch < b.branch ? -1 : 1));
}
