import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Career, Club, Player, World } from '../../model/domain';
import {
  SQUAD_STATUSES,
  archetypes,
  cardTier,
  nextMilestone,
  squadStatus,
} from '../../engine/career/card';
import { ambitionGoal, ambitionMeasure } from '../../engine/career/preseason';
import { goalProgress } from '../../engine/career/coaching';
import { overallRating } from '../../engine/strength';
import { format, t } from '../../i18n';
import { plural } from '../../i18n/locale';
import { growthText as g } from '../../i18n/growth';
import { preseasonText as p } from '../../i18n/preseason';
import { coachingText as k } from '../../i18n/coaching';
import { Icon } from '../../ui/Icon';
import { CardTitle, Panel, cx } from '../../ui/kit';
import { PlayerCard } from './cardUi';
import { readHubSummary } from './hubSummary';
import { withSave } from './agenda';
import { XpBar } from './shared';

/** The one next milestone, in words. */
export function milestoneText(world: World): string {
  const next = nextMilestone(world);
  switch (next.kind) {
    case 'tier':
      return plural(next.gap, g.milestone.tier, { tier: g.card.tiers[next.tier], at: next.at });
    case 'stat':
      return plural(next.gap, g.milestone[next.stat], { target: next.target });
    case 'level':
      return format(g.milestone.level, next);
    case 'max':
      return g.milestone.max;
  }
}

const attributeName = (key: string) =>
  t.world.attributes[key as keyof typeof t.world.attributes] ?? key;

/**
 * The season contract in two lines (X2): the manager's target for the season and the
 * player's own ambition, each with its progress. Nothing when neither is set.
 */
function SeasonTargets({ world, career }: { world: World; career: Career }) {
  const goal = career.coaching?.goal?.season === world.date.season ? career.coaching.goal : null;
  const ambition =
    career.preseason?.season === world.date.season ? career.preseason.ambition : null;
  if (!goal && !ambition) return null;
  const rows: [string, string, string][] = [];
  if (goal)
    rows.push([
      g.strip.manager,
      format(k.goal.kinds[goal.kind], {
        target: goal.target,
        attribute: goal.attribute ? attributeName(goal.attribute) : '',
      }),
      format(g.strip.progress, { value: goalProgress(world, goal), target: goal.target }),
    ]);
  if (ambition)
    rows.push([
      g.strip.ambition,
      format(p.goalTargets[ambitionGoal(world, ambition)], { target: ambition.target }),
      format(g.strip.progress, {
        value: ambitionMeasure(world, ambition),
        target: ambition.target,
      }),
    ]);
  return (
    <dl className="grid gap-1 border-t border-line pt-2.5 text-[0.8125rem]">
      {rows.map(([label, text, progress]) => (
        <div key={label} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <dt className="shrink-0 text-xs font-extrabold text-muted uppercase">{label}</dt>
          <dd className="min-w-0 flex-1 font-semibold">{text}</dd>
          <dd className="shrink-0 text-xs font-bold text-muted tabular-nums">{progress}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The growth strip (X2, X4): the player card with its tier, the squad status, the XP bar, the
 * one next milestone and the season's targets. When the overall moved since the hub was last
 * shown on this device, the card counts up to it and says so.
 */
export function GrowthStrip({
  world,
  career,
  player,
  club,
  age,
}: {
  world: World;
  career: Career;
  player: Player;
  club: Club | undefined;
  age: number;
}) {
  const [params] = useSearchParams();
  const save = params.get('save');
  // Read before the hub writes this visit's summary: what the card showed last time.
  const [before] = useState(() => readHubSummary(save)?.player.overall);
  const overall = overallRating(player);
  const status = useMemo(() => squadStatus(world), [world]);
  const style = archetypes(career)[0];
  const moved = before !== undefined && before !== overall;
  return (
    <Panel aria-labelledby="growth-heading" data-tour="player-card" className="flex flex-col gap-3">
      <CardTitle id="growth-heading" className="sr-only">
        {g.strip.title}
      </CardTitle>
      <div className="flex items-center gap-3.5">
        <Link
          to={withSave('/career/profile', save)}
          aria-label={g.strip.profile}
          className="rounded-panel"
        >
          <PlayerCard
            player={player}
            age={age}
            club={club}
            position={player.primaryPosition}
            size="sm"
            {...(moved ? { from: before } : {})}
          />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="font-bold break-words">{player.name}</p>
          <p className="flex flex-wrap gap-1.5 text-xs font-bold">
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">
              <span className="sr-only">{g.card.status}: </span>
              {g.card.statuses[status]}
            </span>
            {style && (
              <span className="rounded-full bg-surface-soft px-2 py-0.5">
                {format(g.card.style, {
                  archetype: g.archetypes[style.branch] ?? style.branch,
                  rank: style.rank,
                })}
              </span>
            )}
          </p>
          {moved && (
            <p className="text-xs font-extrabold text-accent" data-testid="overall-moved">
              {format(g.beat.overall, { from: before, to: overall })}
              {cardTier(before) !== cardTier(overall) &&
                ` · ${format(g.beat.tierUp, { tier: g.card.tiers[cardTier(overall)] })}`}
            </p>
          )}
          <XpBar career={career} />
        </div>
      </div>
      <p className="flex items-center gap-2 text-sm font-semibold" data-testid="next-milestone">
        <span
          aria-hidden="true"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-art-gold text-gold-ink"
        >
          <Icon name="arrow" className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0">
          <span className="sr-only">{g.strip.next}: </span>
          {milestoneText(world)}
        </span>
      </p>
      <SeasonTargets world={world} career={career} />
    </Panel>
  );
}

/** Whether "Previously" has been shown since the app opened. */
let previouslyShown = false;

/**
 * "Previously…" (X4): on the first visit to the hub after opening the game, one line on the
 * last match ("Won 2–1 at Matlock · you scored · rated 7.4"); the next match is the card below.
 */
export function Previously({ world, career }: { world: World; career: Career }) {
  const [show] = useState(() => !previouslyShown);
  useEffect(() => {
    previouslyShown = true;
  }, []);
  const last = career.matches.at(-1);
  if (!show || !last) return null;
  const opponent = world.clubs[last.opponentId]?.name ?? '';
  const you = [
    last.goals > 0 ? plural(last.goals, g.previously.you.goals) : '',
    last.assists > 0 ? plural(last.assists, g.previously.you.assists) : '',
    last.minutes > 0 ? format(g.previously.you.rating, { rating: last.rating.toFixed(1) }) : '',
  ].filter(Boolean);
  return (
    <p
      className={cx(
        'flex flex-wrap items-baseline gap-x-2 rounded-control bg-surface-soft px-3.5 py-2.5 text-sm',
      )}
      data-testid="previously"
    >
      <span className="text-xs font-extrabold text-muted uppercase">{g.previously.label}</span>
      <span className="font-semibold">
        {[
          format(g.previously.result, {
            result: g.previously.results[last.result],
            score: `${last.score[0]}–${last.score[1]}`,
            venue: last.home ? g.previously.venue.home : g.previously.venue.away,
            opponent,
          }),
          ...you,
        ].join(' · ')}
      </span>
    </p>
  );
}

/**
 * The profile's card panel (X2): the player card, the squad status ladder (Youth → Legend)
 * with the current rung marked, the next milestone and the skill archetypes.
 */
export function CardPanel({
  world,
  career,
  player,
  club,
  age,
}: {
  world: World;
  career: Career;
  player: Player;
  club: Club | undefined;
  age: number;
}) {
  const status = useMemo(() => squadStatus(world), [world]);
  const current = SQUAD_STATUSES.indexOf(status);
  const styles = archetypes(career);
  return (
    <Panel aria-labelledby="card-panel-heading" className="flex flex-wrap items-start gap-5">
      <PlayerCard player={player} age={age} club={club} position={player.primaryPosition} />
      <div className="flex min-w-0 flex-[1_1_16rem] flex-col gap-3">
        <CardTitle id="card-panel-heading">{g.card.status}</CardTitle>
        <ol className="flex flex-wrap gap-1.5" aria-label={g.card.status}>
          {SQUAD_STATUSES.map((rung, index) => (
            <li
              key={rung}
              aria-current={index === current ? 'step' : undefined}
              className={cx(
                'rounded-full px-2.5 py-1 text-xs font-bold',
                index === current
                  ? 'bg-accent text-on-accent'
                  : index < current
                    ? 'bg-accent-soft text-accent'
                    : 'bg-surface-soft text-muted',
              )}
            >
              {g.card.statuses[rung]}
            </li>
          ))}
        </ol>
        <p className="text-sm font-semibold">
          <span className="text-xs font-extrabold text-muted uppercase">{g.strip.next} · </span>
          {milestoneText(world)}
        </p>
        {styles.length > 0 && (
          <p className="flex flex-wrap gap-1.5 text-xs font-bold">
            {styles.map((style) => (
              <span key={style.branch} className="rounded-full bg-surface-soft px-2 py-0.5">
                {format(g.card.style, {
                  archetype: g.archetypes[style.branch] ?? style.branch,
                  rank: style.rank,
                })}
              </span>
            ))}
          </p>
        )}
      </div>
    </Panel>
  );
}
