import type { World } from '../../model/domain';
import { format } from '../../i18n';
import { careerText as c } from '../../i18n/career';
import { getSeasonWeeks } from '../../engine/world/calendar';

/** "Season 2026 · Week 15 of 34", plus what to do first while a recovery choice waits. */
export function hubDescription(world: World | null): string | undefined {
  const career = world?.career;
  if (!world || !career) return undefined;
  const weeks = getSeasonWeeks(world);
  const line =
    world.phase === 'complete'
      ? format(c.hub.seasonDone, { season: world.date.season })
      : format(c.hub.seasonWeek, {
          season: world.date.season,
          week: Math.min(world.date.week, weeks),
          weeks,
        });
  return career.injury?.recovery === null && world.phase === 'active'
    ? format(c.hub.recoveryFirst, { line })
    : line;
}
