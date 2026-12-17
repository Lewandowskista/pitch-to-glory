import { useMemo, useState } from 'react';
import type { Player, World } from '../../model/domain';
import { freshMilestone, type Milestone } from '../../engine/career/stories/milestones';
import { clubDress, renderAvatar } from '../../engine/assets/avatar';
import { TONE } from '../../engine/assets/illustration';
import { platform } from '../../platform';
import { track } from '../../analytics';
import { format } from '../../i18n';
import { storyHubText as h } from '../../i18n/storyHub';
import { Artwork } from '../../ui/Artwork';
import { markStorySeen, storySeen } from './storySeen';

/** A milestone's line, with its names filled in. */
export function milestoneLine(world: World, milestone: Milestone): string {
  const params: Record<string, string | number> = { ...milestone.params };
  const player = world.players[world.career?.playerId ?? ''];
  if (milestone.kind === 'first-cap' && !params.nation && player)
    params.nation = world.countries[player.nationalityId]?.name ?? '';
  return format(h.milestones.lines[milestone.kind] ?? '', params);
}

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );

/** A 1080 × 1350 card for a milestone, in the Chronicle poster's colours. */
function milestoneSvg(world: World, player: Player, milestone: Milestone, fonts: string): string {
  const club = player.clubId ? world.clubs[player.clubId] : undefined;
  const age = Math.min(60, world.date.season - player.birthSeason);
  const portrait = `data:image/svg+xml,${encodeURIComponent(renderAvatar(player.avatar, age, clubDress(club)))}`;
  const words = milestoneLine(world, milestone).split(' ');
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length < 34) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const body = lines
    .slice(0, 6)
    .map(
      (line, index) =>
        `<text x="540" y="${930 + index * 56}" text-anchor="middle" font-size="40" font-weight="600" fill="${TONE.heroInk}">${escape(line)}</text>`,
    )
    .join('');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">`,
    `<defs>${fonts}</defs>`,
    `<rect width="1080" height="1350" fill="${TONE.plate}"/>`,
    `<rect x="40" y="40" width="1000" height="1270" rx="40" fill="${TONE.field}"/>`,
    `<image href="${portrait}" x="300" y="150" width="480" height="528"/>`,
    `<g font-family="Inter, 'Segoe UI', Arial, sans-serif">`,
    `<text x="540" y="740" text-anchor="middle" font-size="30" font-weight="800" letter-spacing="6" fill="${TONE.gold}">${escape(h.milestones.eyebrow.toUpperCase())}</text>`,
    `<text x="540" y="850" text-anchor="middle" font-family="'Bebas Neue', 'Arial Narrow', sans-serif" font-size="120" fill="${TONE.gold}">${escape(h.milestones.titles[milestone.kind] ?? '')}</text>`,
    body,
    `<text x="540" y="1250" text-anchor="middle" font-size="32" font-weight="700" fill="${TONE.heroMuted}">${escape(player.name)}</text>`,
    `</g></svg>`,
  ].join('');
}

/**
 * A milestone scene (X3): the career's landmarks — debut, first goal, promotion and the rest
 * — as a card of their own at the top of the hub, once on this device, with Share and a note
 * that the Chronicle keeps it. It never blocks the next action.
 */
export function MilestoneScene({ world }: { world: World }) {
  const milestone = useMemo(() => freshMilestone(world), [world]);
  const key = milestone ? `milestone:${milestone.kind}` : '';
  const [closed, setClosed] = useState(false);
  const [status, setStatus] = useState('');
  const player = world.players[world.career?.playerId ?? ''];
  const seen = useMemo(() => !key || storySeen(world, key), [world, key]);
  if (!milestone || !player || seen || closed) return null;
  const close = () => {
    markStorySeen(world, key);
    setClosed(true);
  };
  const share = async () => {
    setStatus(h.milestones.sharing);
    try {
      const { posterFonts, posterPng } = await import('./chroniclePoster');
      const blob = await posterPng(milestoneSvg(world, player, milestone, await posterFonts()));
      await platform.shareFile(
        `${player.name.replace(/\s+/g, '-').toLowerCase()}-${milestone.kind}.png`,
        blob,
        'image/png',
      );
      track('shared', { what: 'milestone', method: 'file' });
      setStatus(h.milestones.saved);
    } catch {
      setStatus(h.milestones.failed);
    }
  };
  const club = player.clubId ? world.clubs[player.clubId] : undefined;
  const svg = renderAvatar(
    player.avatar,
    Math.min(60, world.date.season - player.birthSeason),
    clubDress(club),
    'milestone',
  );
  return (
    <section
      aria-labelledby="milestone-heading"
      className="motion-enter flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-gold/60 bg-surface-soft px-4 py-4"
      data-testid="milestone-scene"
    >
      <Artwork svg={svg} alt="" className="h-20 w-20 shrink-0 rounded-full ring-2 ring-gold/60" />
      <div className="min-w-0 flex-[1_1_16rem]">
        <p className="text-xs font-extrabold tracking-[0.12em] text-muted uppercase">
          {h.milestones.eyebrow}
        </p>
        <h2 id="milestone-heading" className="font-display text-3xl leading-none">
          {h.milestones.titles[milestone.kind] ?? ''}
        </h2>
        <p className="mt-1 font-semibold">{milestoneLine(world, milestone)}</p>
        {milestone.chronicleId && (
          <p className="mt-0.5 text-xs text-muted">{h.milestones.chronicle}</p>
        )}
        <p role="status" className="text-xs font-semibold text-accent empty:hidden">
          {status}
        </p>
      </div>
      <div className="flex gap-2">
        <button type="button" className="text-button" onClick={() => void share()}>
          {h.milestones.share}
        </button>
        <button type="button" className="text-button" onClick={close}>
          {h.milestones.close}
        </button>
      </div>
    </section>
  );
}
