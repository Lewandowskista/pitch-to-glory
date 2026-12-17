/**
 * The rival as a weekly foil (release 1.0, X3): one line for the hub when something changed
 * in the rival's career since last week — a move, a meeting on the pitch, goals — with the
 * season's comparison. Null in a quiet week. Pure.
 */
import type { World } from '../../../model/domain';
import { backLine, rivalOf, rivalOutput, rivalryOf, seasonLines } from '../social/rival';
import { weeksSince } from './milestones';

export type FoilKind = 'moved' | 'met' | 'scored';
export interface RivalFoil {
  kind: FoilKind;
  params: Record<string, string | number>;
}

export function rivalFoil(world: World): RivalFoil | null {
  const career = world.career;
  const rivalry = rivalryOf(world);
  const rival = rivalOf(world);
  if (!career || !rivalry || !rival || rival.retired) return null;
  const recent = (date: { season: number; week: number }) => {
    const since = weeksSince(world, date);
    return since >= 0 && since <= 1;
  };
  const position = world.players[career.playerId]!.primaryPosition;
  const lines = seasonLines(world);
  const tally = lines
    ? {
        yours: rivalOutput(lines.career, position),
        theirs: rivalOutput(lines.rival, position),
        measure: backLine(position) ? 'clean-sheets' : 'goals',
      }
    : { yours: 0, theirs: 0, measure: 'goals' };
  const latest = rivalry.timeline.at(-1);
  if (latest && recent(latest.date)) {
    if (latest.kind === 'transfer')
      return {
        kind: 'moved',
        params: { rival: rival.name, club: String(latest.params.club ?? ''), ...tally },
      };
    if (latest.kind === 'head-to-head')
      return {
        kind: 'met',
        params: {
          rival: rival.name,
          outcome: String(latest.params.outcome ?? 'drawn'),
          score: String(latest.params.score ?? ''),
          ...tally,
        },
      };
  }
  const scored = [...world.media]
    .reverse()
    .find(
      (item) =>
        item.author === 'rival' &&
        (item.textKey === 'rival.goal' || item.textKey === 'rival.brace') &&
        recent(item.date),
    );
  if (scored)
    return {
      kind: 'scored',
      params: { rival: rival.name, goals: Number(scored.params.goals ?? 1), ...tally },
    };
  return null;
}
