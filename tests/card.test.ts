import { describe, expect, it } from 'vitest';
import type { World } from '../src/model/domain';
import { CONFIG } from '../src/engine/config';
import {
  archetypes,
  cardTier,
  coachPlan,
  nextMilestone,
  nextTier,
  squadStatus,
} from '../src/engine/career/card';
import {
  addXp,
  attributeValue,
  curveXpToNext,
  levelForXp,
  xpToNext,
} from '../src/engine/career/progression';
import { overallRating } from '../src/engine/strength';
import { validateWorld } from '../src/persistence/worldSchema';
import { nationalCareer } from './support/world';

/** Growth you can see (release 1.0, X2): card tiers, status, milestones, Coach's plan. */
const clone = (world: World): World => JSON.parse(JSON.stringify(world)) as World;
const base = nationalCareer();
const me = (world: World) => world.players[world.career!.playerId]!;

describe('the player card', () => {
  it('reads Bronze < 55, Silver 55–69, Gold 70–79, Elite 80–87, Icon 88+', () => {
    expect([1, 54, 55, 69, 70, 79, 80, 87, 88, 99].map(cardTier)).toEqual([
      'bronze',
      'bronze',
      'silver',
      'silver',
      'gold',
      'gold',
      'elite',
      'elite',
      'icon',
      'icon',
    ]);
    expect(nextTier(40)).toEqual({ tier: 'silver', at: 55 });
    expect(nextTier(79)).toEqual({ tier: 'elite', at: 80 });
    expect(nextTier(90)).toBeNull();
  });
});

describe('the early level ramp', () => {
  it('levels a debut up and then follows the long curve', () => {
    expect(xpToNext(1)).toBe(CONFIG.career.levelXpRamp[0]);
    // A 90-minute debut against the weakest opposition earns more than the first step.
    expect(xpToNext(1)).toBeLessThanOrEqual(36);
    for (let level = 1; level < 12; level++)
      expect(xpToNext(level + 1)).toBeGreaterThanOrEqual(xpToNext(level));
    expect(xpToNext(CONFIG.career.levelXpRamp.length + 1)).toBe(
      curveXpToNext(CONFIG.career.levelXpRamp.length + 1),
    );
    expect(levelForXp(4500)).toBeGreaterThanOrEqual(10);
  });
  it('loads a career saved mid-level on the old curve and gives it the levels at its next XP', () => {
    const old = clone(base);
    old.career!.xp = 300;
    old.career!.levelXp = 0;
    old.career!.level = 1;
    expect(() => validateWorld(clone(old))).not.toThrow();
    const gained = addXp(old.career!, 1);
    expect(gained).toBe(2);
    expect(old.career!.levelXp).toBe(xpToNext(1) + xpToNext(2));
    expect(old.career!.attributePoints).toBe(2 * CONFIG.career.attributePointsPerLevel);
  });
});

describe('the squad status ladder', () => {
  it('starts from the contract role and climbs to captain and legend', () => {
    const world = clone(base);
    const role = world.contracts[me(world).contractId!]!.role;
    expect(['youth', 'backup', 'rotation', 'key', 'star']).toContain(squadStatus(world));
    if (role !== 'key') expect(squadStatus(world)).toBe(role);
    const clubId = me(world).clubId!;
    world.career!.captaincy = { clubId, since: { ...world.date } };
    expect(squadStatus(world)).toBe('captain');
    world.career!.testimonials = [clubId];
    expect(squadStatus(world)).toBe('legend');
  });
  it('names a key player who is the best in the squad a star', () => {
    const world = clone(base);
    world.contracts[me(world).contractId!]!.role = 'key';
    for (const key of Object.keys(
      me(world).attributes,
    ) as (keyof World['players'][string]['attributes'])[])
      me(world).attributes[key] = 99;
    expect(squadStatus(world)).toBe('star');
  });
});

describe('the next milestone', () => {
  it('names a tier within reach first, then a season target, then the next level', () => {
    const world = clone(base);
    const player = me(world);
    for (const key of Object.keys(player.attributes) as (keyof typeof player.attributes)[])
      player.attributes[key] = 53;
    expect(overallRating(player)).toBe(53);
    expect(nextMilestone(world)).toMatchObject({ kind: 'tier', tier: 'silver', at: 55, gap: 2 });
    for (const key of Object.keys(player.attributes) as (keyof typeof player.attributes)[])
      player.attributes[key] = 40;
    const level = nextMilestone(world);
    expect(level).toMatchObject({ kind: 'level', level: world.career!.level + 1 });
    world.career!.matches = [
      {
        fixtureId: 'f',
        season: world.date.season,
        week: 1,
        competitionId: 'c',
        opponentId: 'o',
        home: true,
        score: [4, 0],
        result: 'win',
        minutes: 90,
        rating: 8,
        goals: 4,
        assists: 0,
        cleanSheet: true,
        xp: 100,
        auto: false,
      },
    ];
    const stat = player.primaryPosition === 'ST' ? 'goals' : null;
    if (stat) expect(nextMilestone(world)).toEqual({ kind: 'stat', stat, target: 5, gap: 1 });
  });
});

describe("the Coach's plan", () => {
  it('spends every affordable point where the overall gains most, deterministically', () => {
    const world = clone(base);
    world.career!.attributePoints = 5;
    const before = overallRating(me(world));
    const first = coachPlan(world);
    const again = coachPlan(world);
    expect(again.steps).toEqual(first.steps);
    expect(first.world.career!.attributePoints).toBeLessThan(5);
    expect(first.steps.length).toBeGreaterThan(0);
    for (const step of first.steps) {
      expect(attributeValue(me(first.world), step.key)).toBe(step.to);
      expect(step.to).toBeGreaterThan(step.from);
    }
    expect(overallRating(me(first.world))).toBeGreaterThanOrEqual(before);
    // The input world is untouched.
    expect(world.career!.attributePoints).toBe(5);
  });
  it('does nothing without points', () => {
    const world = clone(base);
    world.career!.attributePoints = 0;
    const plan = coachPlan(world);
    expect(plan.steps).toEqual([]);
    expect(plan.world).toBe(world);
  });
});

describe('skill archetypes', () => {
  it('ranks branches by the skills unlocked in each', () => {
    expect(archetypes({ skills: [] })).toEqual([]);
    expect(archetypes({ skills: ['clinical-finisher', 'finesse-shot'] })[0]).toEqual({
      branch: 'finishing',
      rank: 2,
    });
  });
});
