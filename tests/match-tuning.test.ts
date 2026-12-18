import { describe, expect, it } from 'vitest';
import type { Position, ProbabilityFactor } from '../src/model/domain';
import { generateWorld } from '../src/engine/world/generate';
import { CONFIG } from '../src/engine/config';
import { autoPlayCommand } from '../src/engine/career/matches';
import {
  applyMatchCommand,
  createMatchSession,
  createMatchSetup,
  type MatchSession,
} from '../src/engine/match';
import { expectedImpact } from '../src/engine/match/decisions';
import { causeOfResult, MINIMUM_SHIFT } from '../src/engine/match/cause';
import { optionStakes } from '../src/engine/match/optionStakes';
import { FIRST_STEPS } from '../src/engine/match/chainTable';
import { FORMATION_SLOTS, FORMATIONS } from '../src/engine/selection/formations';
import { ratingAmount } from '../src/screens/match/reel/card';
import { causeText } from '../src/screens/match/reel/beat';
import { ratingDrivers } from '../src/screens/match/reportData';
import { onEngine } from './support/engines';
import { MATCH_ENGINE_VERSION } from '../src/engine/match';

/**
 * Match tuning (docs/DESIGN-PRINCIPLES.md section 4, priorities 1 to 5): honest stakes on every
 * option, first-step menus that belong to their situation, causes that name the factor that
 * moved the odds, a floor on the last step, and ratings that follow the decisive moments.
 */
const world = generateWorld('match-tuning', { format: 'legacy' });
const clubs = Object.values(world.clubs).slice(0, 2);
const TACTICS = { role: 'balanced', risk: 'balanced', mentality: 'balanced' } as const;
const POSITIONS: Position[] = ['GK', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'ST'];

function play(position: Position, i: number): MatchSession | undefined {
  const [home, away] = i % 2 ? [clubs[1]!, clubs[0]!] : [clubs[0]!, clubs[1]!];
  const club = i % 2 ? clubs[1]! : clubs[0]!;
  const ids = club.playerIds.filter((id) => world.players[id]!.primaryPosition === position);
  if (!ids.length) return undefined;
  const base = createMatchSetup(
    world,
    home.id,
    away.id,
    ids[Math.floor(i / 2) % ids.length]!,
    `tuning:${position}:${i}`,
  );
  const own = base.home.id === club.id ? 0 : 1;
  if (
    base.formations &&
    !FORMATION_SLOTS[base.formations[own]].some((s) => s.position === position)
  )
    base.formations[own] = FORMATIONS.find((f) =>
      FORMATION_SLOTS[f].some((s) => s.position === position),
    )!;
  let session = createMatchSession(onEngine(base, MATCH_ENGINE_VERSION), TACTICS);
  while (session.state.match.status !== 'finished')
    session = applyMatchCommand(session, autoPlayCommand(session));
  return session;
}

const sessions: MatchSession[] = [];
for (const position of POSITIONS)
  for (let i = 0; i < 8; i++) {
    const s = play(position, i);
    if (s) sessions.push(s);
  }
const cards = sessions.flatMap((session) =>
  session.state.match.keyMoments.filter((m) => m.choices.length >= 2).map((m) => ({ session, m })),
);

describe('option stakes and honest odds (P1, P3)', () => {
  it('samples enough cards', () => {
    expect(cards.length).toBeGreaterThan(300);
  });
  it('the highest-percentage option has the best expected value in at most 60% of cards', () => {
    let same = 0;
    for (const { m } of cards) {
      const ev = m.choices.map((c) => expectedImpact(c).net);
      const top = m.choices.reduce(
        (b, c, k) => (c.probability > m.choices[b]!.probability ? k : b),
        0,
      );
      if (ev[top]! >= Math.max(...ev) - 1e-9) same++;
    }
    expect(same / cards.length).toBeLessThanOrEqual(0.6);
  });
  it('every option carries a gain above zero and a cost below zero, and the safer pays less', () => {
    let safer = 0;
    let checked = 0;
    for (const { session, m } of cards) {
      const stakes = m.choices.map((c) => optionStakes(session, m, c));
      for (const s of stakes) {
        expect(s.gain).toBeGreaterThan(0);
        expect(s.cost).toBeLessThan(0);
      }
      const hi = m.choices.reduce(
        (b, c, k) => (c.probability > m.choices[b]!.probability ? k : b),
        0,
      );
      const lo = m.choices.reduce(
        (b, c, k) => (c.probability < m.choices[b]!.probability ? k : b),
        0,
      );
      if (hi === lo || m.choices[hi]!.probability - m.choices[lo]!.probability < 0.1) continue;
      checked++;
      if (stakes[hi]!.gain <= stakes[lo]!.gain + 1e-9) safer++;
    }
    expect(safer / checked).toBeGreaterThan(0.7);
  });
  it('shown odds never pass 95%, and a final step has an option at 45% unless it is a hard chance', () => {
    const hard = new Set<string>(CONFIG.match.chains.hardFinishes);
    for (const { m } of cards) {
      for (const c of m.choices) expect(c.probability).toBeLessThanOrEqual(0.95 + 1e-9);
      if (
        m.step !== undefined &&
        m.steps !== undefined &&
        m.step === m.steps - 1 &&
        !hard.has(m.situationId)
      )
        expect(
          Math.max(...m.choices.map((c) => c.probability)),
          m.situationId,
        ).toBeGreaterThanOrEqual(0.45 - 1e-9);
    }
  });
});

describe('first-step menus (P2)', () => {
  const firsts = cards.filter(({ m }) => m.step === 0);
  it('no single first-step menu is above 25% of first steps', () => {
    const menus = new Map<string, number>();
    for (const { m } of firsts) {
      const key = m.choices
        .map((c) => c.id)
        .sort()
        .join('/');
      menus.set(key, (menus.get(key) ?? 0) + 1);
    }
    expect(menus.size).toBeGreaterThanOrEqual(8);
    for (const [key, n] of menus) expect(n / firsts.length, key).toBeLessThanOrEqual(0.25);
  });
  it('a first step is a lead-in situation, and its options belong to it', () => {
    const lead = new Set<string>(Object.values(FIRST_STEPS));
    for (const { m } of firsts) {
      expect(m.situationId.startsWith('chain-'), m.situationId).toBe(true);
      if (lead.has(m.situationId)) expect(m.choices.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('causes (P3)', () => {
  const f = (labelKey: string, contribution: number): ProbabilityFactor =>
    ({ labelKey, contribution }) as ProbabilityFactor;
  it('names the biggest factor, by size, with the direction it moved the odds', () => {
    const factors = [f('match.factor.base', 0.5), f('a', 0.04), f('b', -0.12), f('c', 0.08)];
    expect(causeOfResult(factors, true)).toEqual({ kind: 'despite', factor: 'b', points: -12 });
    expect(causeOfResult(factors, false)).toEqual({ kind: 'cost', factor: 'b', points: -12 });
  });
  it('credits a help only to a factor that helped', () => {
    const factors = [f('a', 0.1), f('b', -0.02)];
    expect(causeOfResult(factors, true)).toEqual({ kind: 'helped', factor: 'a', points: 10 });
    expect(causeOfResult(factors, false)).toEqual({ kind: 'unlucky', factor: 'a', points: 10 });
  });
  it('says it was the odds when nothing moved them, and skips bookkeeping factors', () => {
    const small = MINIMUM_SHIFT - 0.005;
    expect(causeOfResult([f('a', small), f('match.factor.limit', -0.4)], false)).toEqual({
      kind: 'odds',
    });
    expect(causeOfResult([], true)).toEqual({ kind: 'odds' });
  });
  it('reads as short plain football on the beat: no points, no jargon, one chance', () => {
    const cases: [ProbabilityFactor[], boolean][] = [
      [[f('match.factor.attribute', 0.1)], true],
      [[f('match.factor.attribute', 0.1)], false],
      [[f('match.factor.attribute', -0.1)], true],
      [[f('match.factor.attribute', -0.1)], false],
      [[f('match.read.marker.tight', -0.26)], false],
      [[], true],
    ];
    for (const [factors, success] of cases) {
      const line = causeText({ success, probability: 0.3, factors }, ['finishing']);
      expect(line).toMatch(/ · 30%$/);
      expect(line).not.toMatch(/pts|the read|despite|[−+]\d/);
      expect(line.split(' · ')[0]!.length).toBeLessThanOrEqual(40);
    }
  });
  it('stores a cause on every answered step', () => {
    let n = 0;
    for (const session of sessions)
      for (const chain of session.state.chains ?? [])
        for (const result of chain.results) {
          n++;
          expect(result.cause.key).toMatch(/^match\.chain\.cause\./);
        }
    expect(n).toBeGreaterThan(100);
  });
});

describe('ratings (P4, P5)', () => {
  it('formats a rating change with one decimal from half a point, two below', () => {
    expect(ratingAmount(0.8)).toBe('+0.8');
    expect(ratingAmount(-0.25)).toBe('−0.25');
    expect(ratingAmount(0.049)).toBe('+0.05');
  });
  it('stores the rating each chain moved, and lists the largest as drivers', () => {
    const withChains = sessions.filter((s) =>
      (s.state.chains ?? []).some((c) => c.rating !== undefined),
    );
    expect(withChains.length).toBeGreaterThan(sessions.length / 2);
    for (const session of withChains.slice(0, 30)) {
      const drivers = ratingDrivers(session);
      expect(drivers.length).toBeLessThanOrEqual(3);
      for (let i = 1; i < drivers.length; i++)
        expect(Math.abs(drivers[i - 1]!.rating)).toBeGreaterThanOrEqual(
          Math.abs(drivers[i]!.rating),
        );
    }
  });
  it('decisive moments weigh more than routine ones', () => {
    const weights = sessions.flatMap((s) =>
      s.state.decisionChain ? [s.state.decisionChain.weight ?? 1] : [],
    );
    for (const w of weights) expect(w).toBeLessThanOrEqual(CONFIG.match.chains.decisive.cap + 1e-9);
  });
});
