import type { Career, Player, World } from '../../model/domain';
import { CONFIG } from '../config';
import {
  ATTRIBUTE_KEYS,
  KEEPER_KEYS,
  ageCategory,
  isKeeperKey,
  isUntrained,
  type AnyAttribute,
} from '../ageing';
import { keeperAttributesOf, ownKeeperAttributes } from '../keeping';
import { SKILL_BY_ID } from './catalogue';
import { recordGrowth } from './growth';
import { careerSoftCap } from './longevity';

const C = CONFIG.career;

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return C.levelXpRamp[level - 1] ?? curveXpToNext(level) + catchUp(level);
}
/**
 * The surcharge on a level after the early ramp (X2): the ramp's saving against the long
 * curve, shared over the levels up to `levelXpCatchUp` with weights tapering to one. Totals
 * from level `levelXpCatchUp + 1` match the curve.
 */
const CATCH_UP: readonly number[] = (() => {
  const first = C.levelXpRamp.length + 1;
  const last = C.levelXpCatchUp;
  let saving = 0;
  for (let level = 1; level < first; level++)
    saving += curveXpToNext(level) - C.levelXpRamp[level - 1]!;
  const weights = Array.from(
    { length: last - first + 1 },
    (_, index) => last + 1 - (first + index),
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const extra = weights.map((weight) => Math.floor((saving * weight) / total));
  // The rounding remainder, one XP each to the first levels, keeps the steps rising.
  for (
    let left = saving - extra.reduce((sum, value) => sum + value, 0), index = 0;
    left > 0;
    left--
  )
    extra[index++]! += 1;
  return extra;
})();
function catchUp(level: number): number {
  return CATCH_UP[level - C.levelXpRamp.length - 1] ?? 0;
}
/** The step on the long curve alone, without the early ramp (saves from before X2 climbed it). */
export function curveXpToNext(level: number): number {
  return Math.round(C.levelXpBase * C.levelXpGrowth ** (level - 1));
}
/** Total XP at which `level` is reached (level 1 starts at 0). */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let current = 1; current < level; current++) total += xpToNext(current);
  return total;
}
export function levelForXp(xp: number): number {
  let level = 1;
  let total = 0;
  while (level < C.maximumLevel && total + xpToNext(level) <= xp) {
    total += xpToNext(level);
    level++;
  }
  return level;
}
/**
 * The XP at which the current level began. Careers record it from schema 17, so a level
 * curve change never takes or grants levels; older records are read as if at the curve.
 */
export function levelStart(career: Pick<Career, 'xp' | 'level' | 'levelXp'>): number {
  return career.levelXp ?? Math.min(career.xp, xpForLevel(career.level));
}
/** Progress within the current level, for the XP bar. */
export function levelProgress(career: Pick<Career, 'xp' | 'level' | 'levelXp'>) {
  const needed = career.level >= C.maximumLevel ? 0 : xpToNext(career.level);
  return { into: career.xp - levelStart(career), needed };
}

export const careerPlayer = (world: World): Player => {
  const career = world.career;
  if (!career) throw new Error('This world has no career');
  return world.players[career.playerId]!;
};
export const careerAge = (world: World) => world.date.season - careerPlayer(world).birthSeason;

/** Attributes the career player can develop: outfield or goalkeeping sets plus mental. */
export function trainableAttributes(player: Pick<Player, 'primaryPosition'>): AnyAttribute[] {
  return [...ATTRIBUTE_KEYS, ...KEEPER_KEYS].filter(
    (key) => !isUntrained(player.primaryPosition, key),
  );
}
export function attributeValue(player: Player, key: AnyAttribute): number {
  return isKeeperKey(key) ? keeperAttributesOf(player)[key] : player.attributes[key];
}
function setAttribute(player: Player, key: AnyAttribute, value: number): void {
  const bounded = Math.max(1, Math.min(99, Math.round(value)));
  if (isKeeperKey(key)) ownKeeperAttributes(player)[key] = bounded;
  else player.attributes[key] = bounded;
}

/**
 * Attribute points needed to raise `key` by one, or null when it cannot be raised. Costs rise
 * at the age-adjusted soft cap and keep rising beyond it; before `hardCapAge` an attribute
 * stops at cap + `hardCapMargin`; physical attributes cost more from 29.
 */
export function attributeCost(world: World, key: AnyAttribute): number | null {
  const player = careerPlayer(world);
  if (isUntrained(player.primaryPosition, key)) return null;
  const value = attributeValue(player, key);
  if (value >= 99) return null;
  const age = careerAge(world);
  const cap = careerSoftCap(world, player, key, age);
  if (age < C.costs.hardCapAge && value >= cap + C.costs.hardCapMargin) return null;
  const beyond = value - (cap + C.costs.capMargin);
  const base =
    value < cap
      ? C.costs.belowCap
      : beyond < 0
        ? C.costs.nearCap
        : C.costs.beyondCap + Math.floor(beyond / C.costs.beyondCapStep);
  const category = ageCategory(key);
  const physical = category === 'pace' || category === 'physical';
  return base + (physical && age >= C.costs.physicalAge ? C.costs.physicalSurcharge : 0);
}

/** Copy only the career record and the career player, sharing the rest of the world. */
export function withCareerChange(
  world: World,
  change: (career: Career, player: Player) => void,
): World {
  const career = structuredClone(world.career!);
  const player = structuredClone(world.players[career.playerId]!);
  change(career, player);
  return { ...world, career, players: { ...world.players, [player.id]: player } };
}

export function raiseAttribute(world: World, key: AnyAttribute): World {
  const cost = attributeCost(world, key);
  if (cost === null || cost > world.career!.attributePoints)
    throw new Error('Not enough attribute points');
  return withCareerChange(world, (career, player) => {
    career.attributePoints -= cost;
    const before = attributeValue(player, key);
    setAttribute(player, key, before + 1);
    recordGrowth(career, world.date.season, 'points', attributeValue(player, key) - before);
  });
}

export type SkillState = 'unlocked' | 'available' | 'locked' | 'unavailable';
export function skillState(world: World, id: string): SkillState {
  const career = world.career!;
  const skill = SKILL_BY_ID[id];
  if (!skill) return 'unavailable';
  if (career.skills.includes(id)) return 'unlocked';
  const keeper = careerPlayer(world).primaryPosition === 'GK';
  if ((skill.for === 'keeper' && !keeper) || (skill.for === 'outfield' && keeper))
    return 'unavailable';
  return skill.prerequisites.every((p) => career.skills.includes(p)) &&
    career.level >= skill.minimumLevel &&
    career.skillPoints >= skill.pointCost
    ? 'available'
    : 'locked';
}
/** Grant a skill and its attribute bonuses; returns the points the bonuses added. */
function grantSkill(career: Career, player: Player, id: string): number {
  const skill = SKILL_BY_ID[id]!;
  career.skills.push(id);
  player.traits = [...career.skills];
  let added = 0;
  for (const [key, bonus] of Object.entries(skill.attributeBonuses) as [AnyAttribute, number][]) {
    const before = attributeValue(player, key);
    setAttribute(player, key, before + bonus);
    added += attributeValue(player, key) - before;
  }
  return added;
}
export function unlockSkill(world: World, id: string): World {
  if (skillState(world, id) !== 'available') throw new Error('Skill unavailable');
  return withCareerChange(world, (career, player) => {
    career.skillPoints -= SKILL_BY_ID[id]!.pointCost;
    recordGrowth(career, world.date.season, 'skills', grantSkill(career, player, id));
  });
}
/** The archetype's first skill is granted free at creation. */
export function grantStartingSkill(career: Career, player: Player, id: string): void {
  grantSkill(career, player, id);
}

/** Add XP, applying every level-up it reaches. Returns the levels gained. */
export function addXp(career: Career, xp: number): number {
  const before = career.level;
  career.xp += Math.max(0, Math.round(xp));
  let start = levelStart(career);
  while (career.level < C.maximumLevel && career.xp - start >= xpToNext(career.level)) {
    start += xpToNext(career.level);
    career.level++;
  }
  career.levelXp = start;
  const gained = career.level - before;
  career.attributePoints += gained * C.attributePointsPerLevel;
  career.skillPoints += gained * C.skillPointsPerLevel;
  // The debut's level-up (from level 1, which a career never returns to): one extra skill
  // point, so a tier-1 skill can be picked right after the first match. Once per career.
  if (before === 1 && gained > 0) career.skillPoints += C.debutSkillPoints;
  return gained;
}
