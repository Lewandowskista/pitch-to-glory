import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../../store';
import { lazyPage } from '../../ui/lazyPage';
import { format } from '../../i18n';
import { careerText as c } from '../../i18n/career';
import { hubDescription } from './hubDescription';
import { CareerLoading, CareerPage } from './shared';
import { readHubSummary, type HubSummary } from './hubSummary';
import { Button, ButtonLink } from '../../ui/kit/Button';
import { HeroPanel } from '../../ui/kit/Panel';

/**
 * The hub's body is most of the hub's code. Without a career the page shows only the story
 * intro, so the body loads when there is a save to show: from the start when the address names
 * one, beside the save itself.
 */
const loadBody = () => import('./HubBody');
const HubContent = lazyPage(() => loadBody().then((module) => ({ default: module.HubContent })));

/**
 * The hub's first card from the cached summary (hubSummary.ts), while the save loads: the next
 * match and its action. Play matchday works at once (Matchday restores the save itself);
 * anything that needs the world waits, disabled, for the live hub that replaces this card.
 */
function SummaryCard({ summary, slot }: { summary: HubSummary; slot: string }) {
  return (
    <div className="flex flex-col gap-5" data-testid="hub-summary">
      <p role="status" className="sr-only">
        {c.common.loading}
      </p>
      <HeroPanel markings aria-labelledby="next-match-heading" className="shadow-surface">
        <div className="flex flex-col gap-3.5 sm:gap-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2
              id="next-match-heading"
              className="text-xs font-extrabold tracking-[0.14em] text-gold uppercase"
            >
              {summary.eyebrow}
            </h2>
            {summary.detail && <p className="text-[0.8125rem] text-hero-muted">{summary.detail}</p>}
          </div>
          <p className="font-display text-[2rem] leading-none break-words sm:text-[2.6rem]">
            {summary.title}
          </p>
          <p className="text-sm text-hero-muted">
            {[
              summary.player.name,
              summary.player.club,
              format(c.common.level, { level: summary.player.level }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <div>
            {summary.action.match ? (
              <ButtonLink
                variant="play"
                size="lg"
                className="max-sm:w-full"
                to={`/match?save=${slot}`}
                iconEnd="ball"
              >
                {summary.action.label}
              </ButtonLink>
            ) : (
              <Button variant="play" size="lg" className="max-sm:w-full" iconEnd="arrow" disabled>
                {summary.action.label}
              </Button>
            )}
          </div>
        </div>
      </HeroPanel>
    </div>
  );
}

export default function CareerHub() {
  const [params] = useSearchParams();
  const slot = params.get('save');
  // Read once per slot: the summary is only the first impression of a cold start.
  const [summary] = useState(() => readHubSummary(slot));
  const description = useAppStore((s) =>
    s.world ? hubDescription(s.world) : summary?.description,
  );
  const placeholder = summary && slot ? <SummaryCard summary={summary} slot={slot} /> : undefined;
  const career = useAppStore((s) => Boolean(s.world?.career));
  const saved = params.has('save');
  useEffect(() => {
    if (saved || career) void loadBody().catch(() => {});
  }, [saved, career]);
  return (
    <CareerPage title={c.titles.hub} description={description} loading={placeholder}>
      {({ world, career, player, club, age }) => (
        <Suspense fallback={placeholder ?? <CareerLoading />}>
          <HubContent
            world={world}
            career={career}
            player={player}
            club={club}
            age={age}
            description={description}
          />
        </Suspense>
      )}
    </CareerPage>
  );
}
