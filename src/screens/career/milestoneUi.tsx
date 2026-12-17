import { useEffect, useMemo, useRef, useState } from 'react';
import type { Player, World } from '../../model/domain';
import {
  freshMilestone,
  freshTierScene,
  isSceneMilestone,
  SCENE_TIERS,
  type Milestone,
} from '../../engine/career/stories/milestones';
import type { CardTier } from '../../engine/career/card';
import { growthText } from '../../i18n/growth';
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
function milestoneSvg(
  world: World,
  player: Player,
  title: string,
  line: string,
  fonts: string,
): string {
  const club = player.clubId ? world.clubs[player.clubId] : undefined;
  const age = Math.min(60, world.date.season - player.birthSeason);
  const portrait = `data:image/svg+xml,${encodeURIComponent(renderAvatar(player.avatar, age, clubDress(club)))}`;
  const words = line.split(' ');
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
    `<text x="540" y="850" text-anchor="middle" font-family="'Bebas Neue', 'Arial Narrow', sans-serif" font-size="120" fill="${TONE.gold}">${escape(title)}</text>`,
    body,
    `<text x="540" y="1250" text-anchor="middle" font-size="32" font-weight="700" fill="${TONE.heroMuted}">${escape(player.name)}</text>`,
    `</g></svg>`,
  ].join('');
}

/** What a scene shows: a milestone, or the card tier the player just reached. */
interface SceneContent {
  key: string;
  /** Every key to mark seen when the scene closes (a tier marks the tiers below it too). */
  marks: string[];
  title: string;
  line: string;
  chronicle: boolean;
  /** Full screen (first trophy, retirement, a new card tier) rather than an inline card. */
  full: boolean;
  milestone: Milestone | null;
}

const tierKey = (tier: CardTier) => `tier:${tier}`;

function sceneFor(world: World): SceneContent | null {
  const seenAlready = (key: string) => storySeen(world, key);
  const milestone = freshMilestone(world);
  if (milestone && !seenAlready(`milestone:${milestone.kind}`))
    return {
      key: `milestone:${milestone.kind}`,
      marks: [`milestone:${milestone.kind}`],
      title: h.milestones.titles[milestone.kind] ?? '',
      line: milestoneLine(world, milestone),
      chronicle: Boolean(milestone.chronicleId),
      full: isSceneMilestone(milestone.kind),
      milestone,
    };
  const tier = freshTierScene(world, (held) => seenAlready(tierKey(held)));
  if (!tier) return null;
  const name = growthText.card.tiers[tier.tier];
  return {
    key: tierKey(tier.tier),
    marks: SCENE_TIERS.slice(0, SCENE_TIERS.indexOf(tier.tier) + 1).map(tierKey),
    title: format(h.milestones.tier.title, { tier: name }),
    line: format(h.milestones.tier.line, { tier: name, overall: tier.overall }),
    chronicle: false,
    full: true,
    milestone: null,
  };
}

/**
 * A milestone scene (X3). The first trophy, a new card tier (Silver, Gold, Elite, Icon) and
 * retirement fill the screen: one tap anywhere, Esc or Continue dismisses it. Every other
 * milestone is an inline card at the top of the hub. Either way it shows once on this device,
 * offers Share and never blocks the next action once dismissed.
 */
export function MilestoneScene({ world }: { world: World }) {
  const scene = useMemo(() => sceneFor(world), [world]);
  const [closed, setClosed] = useState(false);
  const [status, setStatus] = useState('');
  const player = world.players[world.career?.playerId ?? ''];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const full = Boolean(scene?.full) && !closed;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!full || !dialog) return;
    const before = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      before?.focus?.();
    };
  }, [full]);
  if (!scene || !player || closed) return null;
  const close = () => {
    for (const key of scene.marks) markStorySeen(world, key);
    setClosed(true);
  };
  const share = async () => {
    setStatus(h.milestones.sharing);
    try {
      const { posterFonts, posterPng } = await import('./chroniclePoster');
      const blob = await posterPng(
        milestoneSvg(world, player, scene.title, scene.line, await posterFonts()),
      );
      await platform.shareFile(
        `${player.name.replace(/\s+/g, '-').toLowerCase()}-${scene.key.replace(':', '-')}.png`,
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
  const body = (big: boolean) => (
    <>
      <Artwork
        svg={svg}
        alt=""
        className={`${big ? 'h-32 w-32' : 'h-20 w-20'} shrink-0 rounded-full ring-2 ring-gold/60`}
      />
      <div className={big ? 'max-w-md text-center' : 'min-w-0 flex-[1_1_16rem]'}>
        <p className="text-xs font-extrabold tracking-[0.12em] text-muted uppercase">
          {h.milestones.eyebrow}
        </p>
        <h2
          id="milestone-heading"
          className={`font-display leading-none ${big ? 'text-6xl text-gold' : 'text-3xl'}`}
        >
          {scene.title}
        </h2>
        <p id="milestone-line" className={`mt-1 font-semibold ${big ? 'text-lg' : ''}`}>
          {scene.line}
        </p>
        {scene.chronicle && <p className="mt-0.5 text-xs text-muted">{h.milestones.chronicle}</p>}
        <p role="status" className="text-xs font-semibold text-accent empty:hidden">
          {status}
        </p>
      </div>
      <div className="flex gap-2" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="text-button" onClick={() => void share()}>
          {h.milestones.share}
        </button>
        <button type="button" className="text-button" autoFocus={big} onClick={close}>
          {h.milestones.close}
        </button>
      </div>
    </>
  );
  if (scene.full)
    return (
      <dialog
        ref={dialogRef}
        aria-labelledby="milestone-heading"
        aria-describedby="milestone-line"
        data-testid="milestone-scene"
        className="motion-enter m-0 h-dvh max-h-none w-screen max-w-none cursor-pointer bg-surface p-0 text-ink backdrop:bg-black/70"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          close();
        }}
        onClick={close}
      >
        <div className="flex h-full flex-col items-center justify-center gap-5 px-6">
          {body(true)}
        </div>
      </dialog>
    );
  return (
    <section
      aria-labelledby="milestone-heading"
      className="motion-enter flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-gold/60 bg-surface-soft px-4 py-4"
      data-testid="milestone-scene"
    >
      {body(false)}
    </section>
  );
}
