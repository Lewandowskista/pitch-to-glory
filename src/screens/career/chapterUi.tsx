import { useMemo, useState } from 'react';
import type { World } from '../../model/domain';
import { seasonChapter, type SeasonChapter } from '../../engine/career/stories/chapters';
import { ambitionGoal } from '../../engine/career/preseason';
import { format } from '../../i18n';
import { ordinal } from '../../i18n/locale';
import { preseasonText as p } from '../../i18n/preseason';
import { storyHubText as h } from '../../i18n/storyHub';
import { rivalFoil, type RivalFoil } from '../../engine/career/stories/foil';
import { plural } from '../../i18n/locale';
import { MilestoneScene } from './milestoneUi';
import { markStorySeen, storySeen } from './storySeen';

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** A chapter's line, with its names filled in. */
export function chapterLine(world: World, chapter: SeasonChapter): string {
  const params = { ...chapter.params };
  if (typeof params.rank === 'number') params.rank = ordinal(params.rank);
  if (chapter.kind === 'promise') {
    const ambition = world.career?.preseason?.ambition;
    if (!ambition || world.career?.preseason?.season !== world.date.season)
      return format(h.chapters.lines.fresh!, params);
    params.goal = lowerFirst(
      format(p.goalTargets[ambitionGoal(world, ambition)], { target: ambition.target }),
    );
  }
  return format(h.chapters.lines[chapter.kind] ?? '', params);
}

/**
 * The season's chapter card (X3): when a chapter begins — the preseason promise, the twist,
 * the finale — one card names what the season is now about, once on this device. It is a
 * natural stopping point, and says so.
 */
export function ChapterCard({ world }: { world: World }) {
  const chapter = useMemo(() => seasonChapter(world), [world]);
  const key = chapter ? `chapter:${world.date.season}:${chapter.index}` : '';
  const [closed, setClosed] = useState<string | null>(null);
  const fresh = useMemo(() => Boolean(key) && !storySeen(world, key), [world, key]);
  if (!chapter || !fresh || closed === key) return null;
  return (
    <section
      aria-labelledby="chapter-heading"
      className="motion-enter flex flex-wrap items-center gap-x-5 gap-y-2 rounded-control border-l-4 border-l-gold bg-surface-soft px-4 py-3"
      data-testid="chapter-card"
    >
      <div className="min-w-0 flex-[1_1_18rem]">
        <h2
          id="chapter-heading"
          className="text-xs font-extrabold tracking-[0.12em] text-muted uppercase"
        >
          {format(h.chapters.label, { index: chapter.index })} ·{' '}
          <span className="text-ink">{h.chapters.names[chapter.index]}</span>
        </h2>
        <p className="mt-1 font-semibold">{chapterLine(world, chapter)}</p>
        <p className="mt-0.5 text-xs text-muted">{h.chapters.pause}</p>
      </div>
      <button
        type="button"
        className="text-button"
        onClick={() => {
          markStorySeen(world, key);
          setClosed(key);
        }}
      >
        {h.chapters.next}
      </button>
    </section>
  );
}

/** The rival's line, with the season's comparison. */
export function foilLine(foil: RivalFoil): string {
  const p = foil.params;
  const head =
    foil.kind === 'moved'
      ? format(h.foil.moved, p)
      : foil.kind === 'met'
        ? format(h.foil.met[String(p.outcome)] ?? h.foil.met.drawn!, p)
        : plural(Number(p.goals), h.foil.scored, p);
  return `${head} ${format(p.measure === 'clean-sheets' ? h.foil['clean-sheets'] : h.foil.goals, p)}`;
}

/** The rival as a weekly foil (X3): one line on the hub when something changed. */
export function RivalLine({ world }: { world: World }) {
  const foil = useMemo(() => rivalFoil(world), [world]);
  if (!foil) return null;
  return (
    <p
      className="flex flex-wrap items-baseline gap-x-2 rounded-control bg-surface-soft px-3.5 py-2.5 text-sm"
      data-testid="rival-foil"
    >
      <span className="text-xs font-extrabold text-muted uppercase">{h.foil.label}</span>
      <span className="font-semibold">{foilLine(foil)}</span>
    </p>
  );
}

/** The story beats that open the hub: a milestone scene, the season's chapter, the rival. */
export function StoryBeats({ world }: { world: World }) {
  return (
    <>
      <MilestoneScene world={world} />
      <ChapterCard world={world} />
      <RivalLine world={world} />
    </>
  );
}
