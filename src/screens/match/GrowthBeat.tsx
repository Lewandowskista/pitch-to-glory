import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AnyAttribute } from '../../engine/ageing';
import type { World } from '../../model/domain';
import { cardTier, coachPlan } from '../../engine/career/card';
import { attributeValue } from '../../engine/career/progression';
import { overallRating } from '../../engine/strength';
import { useAppStore } from '../../store';
import { format, t } from '../../i18n';
import { growthText as g } from '../../i18n/growth';
import { BarFill, cx } from '../../ui/kit';
import { PlayerCard } from '../career/cardUi';
import { audio } from '../../audio';
import { haptic } from '../../ui/haptics';

const attributeName = (key: string) =>
  t.world.attributes[key as keyof typeof t.world.attributes] ?? key;

interface GrowthLine {
  key: string;
  text: string;
  /** Progress toward the next point, 0–1. */
  fraction: number;
}

/**
 * Up to three attribute lines (X2): last week's trained points ("Finishing 62 → 63 · trained"),
 * then the attributes closest to their next point, with fractional progress.
 */
function growthLines(world: World): GrowthLine[] {
  const career = world.career!;
  const player = world.players[career.playerId]!;
  const lines: GrowthLine[] = [];
  const report = career.lastTraining;
  const recent =
    report &&
    report.season === world.date.season &&
    report.week >= world.date.week - 1 &&
    report.improved.length > 0;
  if (recent)
    for (const key of report.improved.slice(0, 3)) {
      const to = attributeValue(player, key as AnyAttribute);
      lines.push({
        key,
        text: format(g.beat.trained, { attribute: attributeName(key), from: to - 1, to }),
        fraction: career.trainingProgress[key] ?? 0,
      });
    }
  const closest = Object.entries(career.trainingProgress)
    .filter(([key, fraction]) => fraction > 0 && !lines.some((line) => line.key === key))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  for (const [key, fraction] of closest) {
    if (lines.length >= 3) break;
    const value = attributeValue(player, key as AnyAttribute);
    if (value >= 99) continue;
    lines.push({
      key,
      text: format(g.beat.closest, {
        attribute: attributeName(key),
        value,
        percent: Math.floor(fraction * 100),
        next: value + 1,
      }),
      fraction,
    });
  }
  return lines;
}

/** Spend every attribute point the Coach's plan way; the new world goes to the store. */
export function applyCoachPlan(): boolean {
  const store = useAppStore.getState();
  const world = store.world;
  if (!world?.career || store.worldJob || world.career.attributePoints <= 0) return false;
  const plan = coachPlan(world);
  if (!plan.steps.length) return false;
  store.setWorld(plan.world);
  audio.play('levelUp');
  haptic('level-up');
  return true;
}

/**
 * The growth beat (release 1.0, X2): after a recorded career match, the player card, up to
 * three attribute lines with their source and fractional progress, and the Coach's plan for
 * any points to spend (one tap) beside Customise. When the overall moves, the card counts up
 * to it and names a new tier.
 */
export function GrowthBeat({ world }: { world: World }) {
  const id = useId();
  const career = world.career!;
  const player = world.players[career.playerId]!;
  const overall = overallRating(player);
  const [start] = useState(overall);
  const [lines] = useState(() => growthLines(world));
  const [unaffordable, setUnaffordable] = useState(false);
  const club = player.clubId ? world.clubs[player.clubId] : undefined;
  const age = world.date.season - player.birthSeason;
  const points = career.attributePoints;
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="match-report-growth flex flex-wrap items-center gap-4 rounded-panel border border-night-line bg-night-soft p-4 text-night-ink"
      data-testid="growth-beat"
    >
      <PlayerCard
        player={player}
        age={age}
        club={club}
        position={player.primaryPosition}
        size="sm"
      />
      <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-2">
        <h3 id={`${id}-title`} className="text-xs font-extrabold tracking-[0.12em] uppercase">
          {g.beat.title}
        </h3>
        {overall !== start && (
          <p role="status" className="font-extrabold text-mint">
            {format(g.beat.planDone, { from: start, to: overall })}
            {cardTier(start) !== cardTier(overall) &&
              ` · ${format(g.beat.tierUp, { tier: g.card.tiers[cardTier(overall)] })}`}
          </p>
        )}
        {lines.length > 0 && (
          <ul className="grid gap-1.5 text-[0.8125rem]">
            {lines.map((line) => (
              <li key={line.key} className="grid gap-1">
                <span className="font-semibold">{line.text}</span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-night-raised">
                  <BarFill fraction={line.fraction} from={0} className="bg-mint" />
                </span>
              </li>
            ))}
          </ul>
        )}
        {/* Always one row of actions, so the report never moves when the result records. */}
        <div className="flex flex-wrap items-center gap-2">
          {points > 0 && (
            <button
              type="button"
              className="button play"
              title={g.beat.planHint}
              onClick={() => setUnaffordable(!applyCoachPlan())}
            >
              {g.beat.plan}
            </button>
          )}
          <Link className="button match-night-button" to="/career/profile">
            {points > 0 ? g.beat.customise : g.strip.profile}
          </Link>
        </div>
        {unaffordable && points > 0 && (
          <p className={cx('text-xs text-night-muted')}>{g.beat.planNothing}</p>
        )}
      </div>
    </section>
  );
}
