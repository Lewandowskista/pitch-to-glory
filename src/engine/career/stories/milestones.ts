/**
 * Milestone scenes (release 1.0, X3): ten landmarks of a career — debut, first goal (a first
 * clean sheet for a keeper or defender), first start, promotion, first senior cap, first
 * trophy, a hundred appearances, the captaincy, the dream move and retirement — each a
 * full-screen card when it happens. Read from the Chronicle, the match records and the season
 * history, so nothing is stored. Pure.
 */
import type { GameDate, World } from '../../../model/domain';
import { CONFIG } from '../../config';
import { getSeasonWeeks } from '../../world/calendar';
import { overallRating } from '../../strength';
import { CARD_TIERS, cardTier, type CardTier } from '../card';

const C = CONFIG.career.story;

export type MilestoneKind =
  | 'debut'
  | 'first-goal'
  | 'first-clean-sheet'
  | 'first-start'
  | 'promotion'
  | 'first-cap'
  | 'first-trophy'
  | 'appearances'
  | 'captaincy'
  | 'dream-move'
  | 'retirement';
export interface Milestone {
  kind: MilestoneKind;
  date: Pick<GameDate, 'season' | 'week'>;
  params: Record<string, string | number>;
  /** The Chronicle entry that records it, when there is one. */
  chronicleId: string | null;
}

/** Weeks from a date to now, counting a season as this world's length. */
export function weeksSince(world: World, date: Pick<GameDate, 'season' | 'week'>): number {
  return (world.date.season - date.season) * getSeasonWeeks(world) + world.date.week - date.week;
}

/** Every milestone the career has reached, oldest first. */
export function careerMilestones(world: World): Milestone[] {
  const career = world.career;
  if (!career) return [];
  const own = world.chronicle.filter((entry) => entry.playerId === career.playerId);
  const found: Milestone[] = [];
  const first = (kind: string, where?: (params: Record<string, string | number>) => boolean) =>
    own.find((entry) => entry.kind === kind && (!where || where(entry.params)));
  const fromEntry = (kind: MilestoneKind, entry: (typeof own)[number] | undefined) => {
    if (entry)
      found.push({ kind, date: entry.date, params: { ...entry.params }, chronicleId: entry.id });
  };
  fromEntry('debut', first('debut'));
  fromEntry('first-goal', first('first-goal'));
  if (!first('first-goal')) fromEntry('first-clean-sheet', first('first-clean-sheet'));
  // A first start, when the debut came off the bench.
  const played = career.matches.filter((match) => match.minutes > 0);
  const start = played.find((match) => match.cameOn === undefined);
  if (start && played[0] && start !== played[0])
    found.push({
      kind: 'first-start',
      date: start,
      params: { opponent: world.clubs[start.opponentId]?.name ?? '' },
      chronicleId: null,
    });
  fromEntry('first-cap', first('cap', (params) => params.level === 'senior'));
  fromEntry('first-trophy', first('trophy'));
  fromEntry(
    'appearances',
    first('apps-milestone', (params) => params.appearances === C.appearances),
  );
  const captain = own.find(
    (entry) =>
      entry.kind === 'story' && entry.params.story === 'captaincy' && entry.params.outcome === 'named',
  );
  if (captain) fromEntry('captaincy', captain);
  else if (career.captaincy)
    found.push({
      kind: 'captaincy',
      date: career.captaincy.since,
      params: { club: world.clubs[career.captaincy.clubId]?.name ?? '' },
      chronicleId: null,
    });
  // The first move up to a bigger club in a top division.
  const moves = career.market.moves.filter(
    (move) => move.kind === 'transfer' || move.kind === 'pre-contract',
  );
  const dream = moves.find((move) => {
    const to = world.clubs[move.toClubId];
    const from = move.fromClubId ? world.clubs[move.fromClubId] : undefined;
    return (
      to &&
      world.leagues[to.leagueId]?.tier === 1 &&
      to.reputation >= (from?.reputation ?? 0) + C.dreamGap
    );
  });
  if (dream)
    found.push({
      kind: 'dream-move',
      date: dream.date,
      params: { club: world.clubs[dream.toClubId]?.name ?? '', fee: dream.fee },
      chronicleId:
        own.find(
          (entry) =>
            entry.kind === 'move' &&
            entry.clubId === dream.toClubId &&
            entry.date.season === dream.date.season,
        )?.id ?? null,
    });
  // Promotion with the club the player finished the season at.
  const club = world.clubs[world.players[career.playerId]?.clubId ?? ''];
  for (const summary of world.history) {
    const movement = summary.movements.find((entry) => entry.clubId === club?.id);
    const from = world.leagues[movement?.fromLeagueId ?? '']?.tier;
    const to = world.leagues[movement?.toLeagueId ?? '']?.tier;
    const playedThere = career.matches.some((match) => match.season === summary.season);
    if (club && from !== undefined && to !== undefined && to < from && playedThere) {
      found.push({
        kind: 'promotion',
        date: { season: summary.season, week: getSeasonWeeks(world) },
        params: { club: club.name, league: world.leagues[movement!.toLeagueId]?.name ?? '' },
        chronicleId: null,
      });
      break;
    }
  }
  fromEntry('retirement', first('retirement'));
  return found.sort((a, b) => a.date.season - b.date.season || a.date.week - b.date.week);
}

/** The newest milestone reached in the last `freshWeeks` weeks, for its scene. */
export function freshMilestone(world: World): Milestone | null {
  const recent = careerMilestones(world).filter((milestone) => {
    const since = weeksSince(world, milestone.date);
    return since >= 0 && since <= C.freshWeeks;
  });
  return recent.at(-1) ?? null;
}

/**
 * Which milestones get a full-screen scene (the owner's choice for X3): the first trophy and
 * retirement, and a new card tier. Every other milestone stays an inline card on the hub.
 */
export const SCENE_MILESTONES: ReadonlySet<MilestoneKind> = new Set(['first-trophy', 'retirement']);
export const isSceneMilestone = (kind: MilestoneKind): boolean => SCENE_MILESTONES.has(kind);

/** The card tiers that earn a scene: Silver and up (Bronze is where every career starts). */
export const SCENE_TIERS: readonly CardTier[] = CARD_TIERS.filter((tier) => tier !== 'bronze');

/**
 * The highest card tier the career player holds that has not had its scene yet, or null.
 * `seen` says whether a tier's scene was already shown on this device.
 */
export function freshTierScene(
  world: World,
  seen: (tier: CardTier) => boolean,
): { tier: CardTier; overall: number } | null {
  const player = world.players[world.career?.playerId ?? ''];
  if (!player) return null;
  const overall = overallRating(player);
  const held = cardTier(overall);
  if (!SCENE_TIERS.includes(held) || seen(held)) return null;
  return { tier: held, overall };
}
