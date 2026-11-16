import type { Club, Player } from '../../model/domain';
import { cardTier, type CardTier } from '../../engine/career/card';
import { overallRating } from '../../engine/strength';
import { format } from '../../i18n/locale';
import { growthText as g } from '../../i18n/growth';
import { CountUp } from '../../ui/kit/CountUp';
import { cx } from '../../ui/kit/cx';
import { CrestImage, PlayerPortrait } from './portraits';

/** Each tier's fill and ink (design tokens `--color-tier-*`). */
const TIER_CLASS: Record<CardTier, string> = {
  bronze: 'bg-tier-bronze text-tier-bronze-ink',
  silver: 'bg-tier-silver text-tier-silver-ink',
  gold: 'bg-tier-gold text-tier-gold-ink',
  elite: 'bg-tier-elite text-tier-elite-ink',
  icon: 'bg-tier-icon text-tier-icon-ink',
};

/**
 * The player card (release 1.0, X2): the hero object of the career's growth — portrait,
 * overall, position, club crest and the tier the overall earns (Bronze to Icon). It appears on
 * the hub, the match report and the profile; the overall counts to a new value when it moves,
 * and the fill changes with the tier. One accessible image with the card's facts.
 */
export function PlayerCard({
  player,
  age,
  club,
  position,
  overall: shown,
  from,
  size = 'md',
  className,
}: {
  player: Player;
  age: number;
  club?: Club | null;
  /** The position as shown ("ST"). */
  position: string;
  /** The overall to show (the player's own when absent). */
  overall?: number;
  /** Count up from this overall on mount (a growth beat). */
  from?: number;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const overall = shown ?? overallRating(player);
  const tier = cardTier(overall);
  const small = size === 'sm';
  return (
    <div
      role="img"
      aria-label={format(g.card.label, {
        name: player.name,
        tier: g.card.tiers[tier],
        overall,
        position,
      })}
      data-testid="player-card"
      data-tier={tier}
      className={cx(
        'relative isolate flex shrink-0 flex-col items-center overflow-hidden rounded-panel shadow-surface transition-colors duration-500',
        small ? 'w-[5.5rem] gap-0.5 px-1.5 pt-1.5 pb-2' : 'w-[8.5rem] gap-1 px-2.5 pt-2.5 pb-3',
        TIER_CLASS[tier],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(160deg,rgb(255_255_255/0.22),transparent_45%,rgb(0_0_0/0.18))]"
      />
      <span aria-hidden="true" className="flex w-full items-start justify-between">
        <span className="flex flex-col items-center leading-none">
          <span
            className={cx('font-display leading-none', small ? 'text-[1.75rem]' : 'text-[2.75rem]')}
          >
            <CountUp value={overall} {...(from !== undefined ? { from } : {})} />
          </span>
          <span className="text-[0.625rem] font-extrabold tracking-[0.08em]">{position}</span>
        </span>
        {club && (
          <CrestImage
            crest={club.crest}
            alt=""
            className={small ? 'h-[1.4rem] w-5' : 'h-[2.1rem] w-[1.875rem]'}
          />
        )}
      </span>
      <PlayerPortrait
        player={player}
        age={age}
        club={club}
        className={small ? '-mt-1 h-12 w-12' : '-mt-2 h-[4.75rem] w-[4.75rem]'}
      />
      <span
        aria-hidden="true"
        className={cx(
          'w-full truncate text-center font-extrabold tracking-[0.1em] uppercase',
          small ? 'text-[0.5625rem]' : 'text-[0.6875rem]',
        )}
      >
        {g.card.tiers[tier]}
      </span>
    </div>
  );
}
