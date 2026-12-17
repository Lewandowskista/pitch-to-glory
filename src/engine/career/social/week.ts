import { trustCeiling } from '../facts';
import type {
  CareerMatchRecord,
  CareerSocial,
  Fixture,
  MoralePart,
  World,
} from '../../../model/domain';
import { promiseRollover, promiseWeek } from '../stories/promise';
import { storiesWeek } from '../stories/storylets';
import { createRng } from '../../rng';
import type { RewardScale } from '../../match/rewards';
import { adjustRelationship, postMessage } from '../market/records';
import { currentRole, relationshipValue } from '../market/rules';
import {
  adjustCliques,
  chemistry,
  dressingWeek,
  ensureTeammates,
  recentResults,
  syncCliques,
} from './dressing';
import { mediaWeek } from './media';
import { careerDrive } from './drive';
import { lifestyleMorale } from '../lifestyle/lifestyle';
import { recordHeadToHead, rivalOf, rivalSeasonEnd, rivalTransfer, startRivalry } from './rival';
import {
  boundPart,
  careerClub,
  careerPlayer,
  careerRoom,
  cultureFit,
  MORALE_PARTS,
  S,
} from './rules';

const M = S.morale;
const EXPECTED_STARTS = { key: 0.9, rotation: 0.7, backup: 0.4, youth: 0.5 } as const;
const clampPercent = (value: number) => Math.round(Math.max(0, Math.min(100, value)));

/**
 * A new career's social record. Routine press (after a match, before a big one) is answered
 * for the player in the team-first tone from the start (release 1.0, X3 and plan step 6.7);
 * the Media page turns it off.
 */
export function initialSocial(): CareerSocial {
  return { history: [], morale: null, answered: 0, coverage: 0, pressTone: 'team' };
}

/**
 * The parts of the player's weekly morale target, each bounded, so the UI can show exactly
 * why morale is rising or falling.
 */
export function moraleParts(world: World): Record<MoralePart, number> {
  const career = world.career!;
  const player = careerPlayer(world);
  const club = careerClub(world);
  const results = recentResults(world, club.id, 4);
  const score = results.reduce((sum, r) => sum + (r === 'win' ? 1 : r === 'loss' ? -1 : 0), 0);
  const selection = career.market.selection;
  const matchdays = selection.selected + selection.dropped;
  const playing =
    player.injuryId || matchdays < 3
      ? 0
      : (selection.selected / matchdays - EXPECTED_STARTS[currentRole(world)]) * 20;
  const situation =
    (player.injuryId ? M.injury : 0) +
    (career.market.transferRequest && !selection.promiseBroken ? M.transferRequest : 0);
  const parts: Record<MoralePart, number> = {
    results: boundPart(score * M.resultsPerPoint, M.resultsLimit),
    playingTime: boundPart(playing, M.playingTime),
    trust: boundPart((relationshipValue(world, 'manager', club.managerId) - 50) * M.trust),
    chemistry: boundPart((chemistry(world) - 50) * M.chemistry),
    dressingRoom: boundPart((careerRoom(world).mood - 50) * M.dressingRoom),
    cultureFit: boundPart((cultureFit(world, player, club).value - 50) * M.cultureFit),
    ambition: boundPart(careerDrive(world)?.value ?? 0),
    fans: boundPart((relationshipValue(world, 'fans', club.id) - 50) * M.fans),
    media: boundPart(career.social.coverage * M.media),
    lifestyle: career.style ? boundPart(lifestyleMorale(world)) : 0,
    situation: boundPart(situation),
  };
  return parts;
}

/**
 * Manager trust, fan affection and the dressing room react to a match the player played;
 * a meeting with the rival's club counts in the rivalry. Called from the single commit path.
 * A match on engine match-22 (`scale`, release 1.0 step 5.3) is judged on its compressed
 * ratings' bands, which keep the share of great, good and poor matches.
 */
export function socialMatch(
  world: World,
  record: CareerMatchRecord,
  fixture: Fixture,
  scale: RewardScale = null,
): void {
  if (!world.career?.social) return;
  const P = S.performance;
  const bands = scale ? P.ratings22 : P;
  const club = careerClub(world);
  const band =
    record.rating >= bands.greatRating
      ? 'great'
      : record.rating >= bands.goodRating
        ? 'good'
        : record.rating < bands.poorRating
          ? 'poor'
          : null;
  if (band) {
    adjustRelationship(world, 'manager', club.managerId, P.trust[band]);
    adjustRelationship(world, 'fans', club.id, P.fans[band]);
  }
  if (record.goals) adjustRelationship(world, 'fans', club.id, P.fans.goal * record.goals);
  // A stance taken to the press is judged by this result.
  const stance = world.career.social.stance;
  if (stance && record.result !== 'draw') {
    const effects = S.stance[stance.tone as keyof typeof S.stance]?.[
      record.result === 'win' ? 'win' : 'loss'
    ] as { fame?: number; fans?: number; trust?: number } | undefined;
    if (effects) {
      if (effects.fame) world.career.fame = Math.max(0, world.career.fame + effects.fame);
      if (effects.fans) adjustRelationship(world, 'fans', club.id, effects.fans);
      if (effects.trust) adjustRelationship(world, 'manager', club.managerId, effects.trust);
    }
    delete world.career.social.stance;
  }
  const C = S.cliques;
  const clique = scale ? C.ratings22 : C;
  if (record.rating >= clique.goodRating) adjustCliques(world, C.performance);
  else if (record.rating < clique.poorRating) adjustCliques(world, -C.performance);
  recordHeadToHead(world, fixture);
}

/**
 * The career's social week, after the market week: dressing room, rival, media and the
 * morale and form record. Mutates the world, which the caller owns.
 */
export function socialWeek(world: World): void {
  const career = world.career!;
  const rng = createRng(`${world.seed}:social:${world.date.season}:${world.date.week}`);
  const player = careerPlayer(world);
  const matches = career.matches.filter(
    (m) => m.season === world.date.season && m.week === world.date.week,
  );
  dressingWeek(world, matches.length > 0);
  const moved = rivalTransfer(world, rng);
  const sentiment = mediaWeek(world, rng, matches);
  if (moved) {
    const rival = rivalOf(world)!;
    postMessage(world, 'rival-transfer', {
      rival: rival.name,
      club: moved.club.name,
      fee: moved.fee,
    });
  }
  // Standing has to be kept up: trust and affection drift toward a middling level.
  const D = S.relationshipDecay;
  const club = careerClub(world);
  for (const entry of world.relationships)
    if (
      entry.sourceId === player.id &&
      ((entry.kind === 'manager' && entry.targetId === club.managerId) ||
        (entry.kind === 'fans' && entry.targetId === club.id))
    )
      entry.value = Math.round((entry.value + (D.toward - entry.value) * D.rate) * 10) / 10;
  // A manager who holds grievances (review phase 5) trusts the player only so far.
  const ceiling = trustCeiling(world, club.managerId);
  for (const entry of world.relationships)
    if (
      entry.sourceId === player.id &&
      entry.kind === 'manager' &&
      entry.targetId === club.managerId &&
      entry.value > ceiling
    )
      entry.value = ceiling;
  const social = career.social;
  social.coverage =
    Math.round(
      Math.max(-10, Math.min(10, social.coverage * S.media.coverageDecay + sentiment * 0.5)) * 10,
    ) / 10;
  const parts = moraleParts(world);
  const target = clampPercent(
    S.moraleBase + MORALE_PARTS.reduce((sum, part) => sum + parts[part], 0),
  );
  social.morale = { target, parts };
  player.morale = clampPercent(player.morale + (target - player.morale) * S.moraleStep);
  if (!matches.length && !player.injuryId)
    player.form = clampPercent(player.form + (S.formRest - player.form) * S.formRestStep);
  social.history.push({
    season: world.date.season,
    week: world.date.week,
    morale: player.morale,
    form: player.form,
  });
  promiseWeek(world);
  storiesWeek(world);
  if (social.history.length > S.historyLimit)
    social.history.splice(0, social.history.length - S.historyLimit);
}

/** Season change: the rival comparison closes and the dressing room regroups. */
export function socialRollover(world: World): void {
  rivalSeasonEnd(world, world.date.season - 1);
  promiseRollover(world);
  syncCliques(world);
  ensureTeammates(world);
}

/**
 * The social records a career needs: its rival, the club's cliques and key teammates.
 * Used at career creation and when migrating careers saved before milestone 6.
 */
export function attachSocial(world: World): void {
  const career = world.career!;
  career.social ??= initialSocial();
  if (!world.rivalries.length)
    startRivalry(world, createRng(`${world.seed}:rival:${career.playerId}`));
  syncCliques(world);
  ensureTeammates(world);
}
