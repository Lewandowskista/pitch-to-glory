/**
 * A season in three chapters (release 1.0, X3): the preseason promise; a twist at 40–60% of
 * the season (a new manager, the rival's move, an injury, a contract year, losing your place);
 * the finale (a cup final, a title race, a promotion push or a fight against the drop). Read
 * from the world as it stands, so each chapter names what the season is actually about. Pure.
 */
import type { World } from '../../../model/domain';
import { CONFIG } from '../../config';
import { getSeasonWeeks } from '../../world/calendar';
import { fixtureKind } from '../fixtures';
import { leagueZones } from '../stakes';

const C = CONFIG.career.story;

export type ChapterKind =
  | 'promise'
  | 'injury'
  | 'new-manager'
  | 'rival-move'
  | 'lost-place'
  | 'contract-year'
  | 'halfway'
  | 'cup-final'
  | 'title-race'
  | 'promotion'
  | 'relegation'
  | 'run-in';
export interface SeasonChapter {
  index: 1 | 2 | 3;
  kind: ChapterKind;
  /** The week the chapter begins. */
  startWeek: number;
  params: Record<string, string | number>;
}

/** The weeks each chapter begins: 1, the twist and the finale. */
export function chapterWeeks(world: World): [number, number, number] {
  const weeks = getSeasonWeeks(world);
  return [1, Math.max(2, Math.ceil(weeks * C.twistAt)), Math.max(3, Math.ceil(weeks * C.finaleAt))];
}

function twist(world: World): SeasonChapter['kind'] {
  const career = world.career!;
  const season = world.date.season;
  const player = world.players[career.playerId]!;
  const club = world.clubs[player.clubId!]!;
  if (player.injuryId) return 'injury';
  const appointed = world.managers[club.managerId]?.appointed;
  if (appointed && appointed.season === season && appointed.week > 1) return 'new-manager';
  const rivalry = world.rivalries.find((entry) => entry.careerPlayerId === career.playerId);
  if (rivalry?.timeline.some((entry) => entry.kind === 'transfer' && entry.date.season === season))
    return 'rival-move';
  const selection = career.market.selection;
  if (
    selection.season === season &&
    selection.dropped >= 3 &&
    selection.dropped > selection.selected / 2
  )
    return 'lost-place';
  const contractId = player.contractId;
  if (contractId && world.contracts[contractId]?.end.season === season) return 'contract-year';
  return 'halfway';
}

function finale(world: World, params: SeasonChapter['params']): SeasonChapter['kind'] {
  const player = world.players[world.career!.playerId]!;
  const club = world.clubs[player.clubId!]!;
  const final = Object.values(world.fixtures).find(
    (fixture) =>
      fixture.date.season === world.date.season &&
      fixture.date.week >= world.date.week &&
      (fixture.homeId === club.id || fixture.awayId === club.id) &&
      !world.results[fixture.id] &&
      fixtureKind(world, fixture) === 'final',
  );
  if (final) {
    params.competition =
      world.competitions[final.competitionId]?.name ?? world.leagues[final.competitionId]?.name ?? '';
    return 'cup-final';
  }
  const league = world.leagues[club.leagueId];
  const rows = league?.standings ?? [];
  const rank = rows.findIndex((row) => row.clubId === club.id) + 1;
  if (!league || !rank) return 'run-in';
  params.rank = rank;
  params.league = league.name;
  const { promotion, relegation } = leagueZones(league, rows.length);
  const gap = rows[0]!.points - rows[rank - 1]!.points;
  if (rank === 1 || gap <= C.raceGap) return 'title-race';
  if (promotion > 1 && rank <= promotion + 2) return 'promotion';
  if (relegation <= rows.length && rank >= relegation - 2) return 'relegation';
  return 'run-in';
}

/** The chapter of the season the career is in, or null outside an active season at a club. */
export function seasonChapter(world: World): SeasonChapter | null {
  const career = world.career;
  const player = career ? world.players[career.playerId] : undefined;
  if (!career || !player?.clubId || world.phase !== 'active') return null;
  const club = world.clubs[player.clubId];
  if (!club) return null;
  const [, twistWeek, finaleWeek] = chapterWeeks(world);
  const week = world.date.week;
  const params: SeasonChapter['params'] = { club: club.name };
  if (week >= finaleWeek)
    return { index: 3, kind: finale(world, params), startWeek: finaleWeek, params };
  if (week >= twistWeek) {
    const kind = twist(world);
    if (kind === 'new-manager')
      params.manager = world.managers[club.managerId]?.name ?? '';
    if (kind === 'rival-move') {
      const rivalry = world.rivalries.find((entry) => entry.careerPlayerId === career.playerId);
      const move = rivalry?.timeline.filter((entry) => entry.kind === 'transfer').at(-1);
      params.rival = world.players[rivalry?.rivalPlayerId ?? '']?.name ?? '';
      params.rivalClub = String(move?.params.club ?? '');
    }
    return { index: 2, kind, startWeek: twistWeek, params };
  }
  const ambition =
    career.preseason?.season === world.date.season ? career.preseason.ambition : null;
  if (ambition) {
    params.ambition = ambition.kind;
    params.target = ambition.target;
  }
  return { index: 1, kind: 'promise', startWeek: 1, params };
}
