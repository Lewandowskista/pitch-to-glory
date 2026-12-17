import { prefetchMatchday } from './prefetchMatchday';
import { writeHubSummary } from './hubSummary';
import { pendingFixtureOf, nextFixtureOf } from './fixtureMemo';
import { Suspense, useEffect, useMemo, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAppStore } from '../../store';
import { Icon } from '../../ui/Icon';
import { Dialog } from '../../ui/Dialog';
import {
  Button,
  ButtonLink,
  CardTitle,
  Chip,
  FormGuide,
  HeroPanel,
  KeyHint,
  Panel,
  cx,
  type MatchResult,
} from '../../ui/kit';
import { CONFIG } from '../../engine/config';
import { fixtureKind } from '../../engine/career/fixtures';
import { StakeLine } from './stakesUi';
import { CardMark, SuspendedBadge, SuspendedNote } from './disciplineUi';
import { bansOf, disciplineScope, suspension } from '../../engine/world/discipline';
import { disciplineText as d, matchesLabel, scopeLabel } from '../../i18n/discipline';
import { lazyPage } from '../../ui/lazyPage';
import { chooseRecovery } from '../../engine/career/training';
import { canAnnounceFarewell, retirementState } from '../../engine/career/honours/retirement';
import { overallRating } from '../../engine/strength';
import { recentForms } from '../../engine/career/social/dressing';
import type { Career, Club, DisciplineScope, Injury, Player, World } from '../../model/domain';
import { errorText, format, t } from '../../i18n';
import { careerText as c } from '../../i18n/career';
import { calendarDate } from '../../engine/world/calendar';
import { formatGameDate } from '../../i18n/calendar';
import { CrestImage, JobProgress, Meter, ui, useEditBlock } from './shared';
import { competitionName, windowTitle, leaguePosition } from './selectors';
import {
  continueToMatchday,
  continueTournament,
  simulateCareerSeason,
  startNextCareerSeason,
} from './actions';
import {
  nationOf,
  pendingWindowFixture,
  tournamentStep,
} from '../../engine/career/honours/international';
import { NationFlag, TournamentBody, tournamentHeading } from './TournamentHub';
import { useUrlDialog } from './useUrlDialog';
import { bridgeWage, careerContract, contractExpiring } from '../../engine/career/market';
import { marketText as m } from '../../i18n/market';
import { messageText, weekly } from './marketUi';
import { useChallengeRefresh } from './lifestyleUi';
import { HonoursSummary } from './honoursHub';
import { Glyph, useHonoursAction } from './honoursUi';
import { Tutorial } from '../../ui/TutorialLoader';
import { agendaText as a } from '../../i18n/agenda';
import { ordinal, plural } from '../../i18n/locale';
import {
  advancePreview,
  hubPriorities,
  sinceValue,
  withSave,
  type AdvancePreview,
  type SessionState,
} from './agenda';
import { AdvanceDigest, AdvancePreviewText, NeedsYou, needsYouItems } from './HubPriorities';
import { GrowthStrip, Previously } from './growthUi';

const RESULT_LETTER: Record<'win' | 'draw' | 'loss', MatchResult> = {
  win: 'W',
  draw: 'D',
  loss: 'L',
};
/** A true minus for negative goal differences. */
const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0');

/** Rows of cards: each wraps under its neighbour when the screen is too narrow for both. */
const row = 'flex flex-wrap gap-5';
/** The one card action style on the hub: a footer link to the card's single destination. */
function CardLink({ to, children, small }: { to: string; children: ReactNode; small?: boolean }) {
  const [params] = useSearchParams();
  return (
    <div className="mt-auto pt-2">
      <Link
        className={cx(
          'text-button -ml-3 inline-flex items-center gap-1',
          small && 'text-[0.8125rem]',
        )}
        to={withSave(to, params.get('save'))}
      >
        {children}
      </Link>
    </div>
  );
}

/** Ambitions rank every player in the world: their code loads after the hub itself. */
const AmbitionsCard = lazyPage(() =>
  import('./ambitionsUi').then((module) => ({ default: module.AmbitionsCard })),
);

/** This week's story, while one is open. */
const StoryCard = lazyPage(() =>
  import('./storyletsUi').then((module) => ({ default: module.StoryCard })),
);
/** A milestone scene, the season's chapter and the rival's line, when one is new. */
const StoryBeats = lazyPage(() =>
  import('./chapterUi').then((module) => ({ default: module.StoryBeats })),
);
/** The end-of-season review, shown once a season is complete. */
const SeasonReviewPanel = lazyPage(() =>
  import('./reviewUi').then((module) => ({ default: module.SeasonReviewPanel })),
);

/**
 * The career hub's body, loaded beside the save (the empty hub never needs it). Release 1.0,
 * X4: one next action. The first screen holds three blocks — the next match (Play and
 * Simulate), what needs you (at most two items, hidden when nothing does) and the growth strip
 * (the player card, the next milestone and the season's targets). Below: the open story, the
 * latest of the story feed, the goals board and a five-row table.
 */
export function HubContent({
  world,
  career,
  player,
  club,
  age,
  description,
}: {
  world: World;
  career: Career;
  player: Player;
  club: Club | undefined;
  age: number;
  /** The page's description line, kept in the cached summary. */
  description?: string;
}) {
  useChallengeRefresh();
  const error = useAppStore((s) => s.worldError);
  const notice = useAppStore((s) => s.worldNotice);
  const session = useAppStore((s): SessionState =>
    s.matchSession
      ? s.matchSession.state.match.status === 'finished'
        ? 'finished'
        : 'live'
      : null,
  );
  const { hash } = useLocation();
  // Links into the hub (such as a recovery choice from Needs you) bring their target into
  // view and focus its first control.
  useEffect(() => {
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    target
      .querySelector<HTMLElement>('button:not(:disabled), a[href]')
      ?.focus({ preventScroll: true });
  }, [hash]);
  // Enter, with nothing focused and no dialog open, takes the hero's action.
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (
        event.key !== 'Enter' ||
        event.repeat ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.target !== document.body ||
        document.querySelector('[role="dialog"], [aria-modal="true"], dialog[open]')
      )
        return;
      const action = document.querySelector<HTMLElement>('[data-hub-action]');
      if (!action || action.matches(':disabled, [aria-disabled="true"]')) return;
      event.preventDefault();
      action.click();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
  // Late in a career the honours card carries the retirement decision.
  const retirement =
    retirementState(world) !== 'young' ||
    canAnnounceFarewell(world) ||
    career.farewell?.season === world.date.season;
  const priorities = hubPriorities(world, session);
  const preview = advancePreview(world, session);
  const league = club ? world.leagues[club.leagueId] : undefined;
  // Matchday's code and the clip renderer load while the hub is idle, so Play opens at once.
  useEffect(() => prefetchMatchday(), []);
  return (
    <div className="flex flex-col gap-5">
      {error && (
        <div role="alert" className="inline-error">
          {errorText(error)}
        </div>
      )}
      <p role="status" className="min-h-0 text-sm font-semibold text-accent empty:hidden">
        {notice && notice !== 'generated' ? t.world.notices[notice] : ''}
      </p>
      <Previously world={world} career={career} />
      {/* Phones read in order: the match, what needs you, then your growth. */}
      <div className={row}>
        <NextMatch
          world={world}
          career={career}
          player={player}
          club={club}
          preview={preview}
          description={description}
          className="flex-[2_1_35rem]"
        />
        <div className="flex min-w-0 flex-[1_1_18.75rem] flex-col gap-5">
          <NeedsYou world={world} items={priorities} />
          <GrowthStrip world={world} career={career} player={player} club={club} age={age} />
        </div>
      </div>
      {/* Landmarks, the season's chapter and the rival wait below the first view. */}
      <Suspense fallback={null}>
        <StoryBeats world={world} />
      </Suspense>
      {/* An injury, a ban or a rushed return: the condition card, with the recovery choice. */}
      <Condition world={world} career={career} player={player} />
      {/* The week's story follows the match, so the next action stays in the first view. */}
      {(career.stories?.some((story) => story.status !== 'resolved') ||
        world.media.some((item) => item.choices.length > 0 && item.answer === null)) && (
        <Suspense fallback={null}>
          <StoryCard world={world} />
        </Suspense>
      )}
      <AdvanceDigest world={world} />
      {world.phase === 'complete' && (
        <Suspense fallback={null}>
          <SeasonReviewPanel world={world} />
        </Suspense>
      )}
      {retirement && <HonoursSummary world={world} className="" />}
      <div className={cx(row, 'cv-below items-start')}>
        <div className="flex min-w-0 flex-[2_1_35rem] flex-col gap-5">
          <StoryFeed world={world} />
          {club && league && <LeagueTable world={world} club={club} />}
        </div>
        <div className="flex min-w-0 flex-[1_1_18.75rem] flex-col gap-5">
          <Suspense fallback={<div aria-hidden="true" className={`${ui.panel} min-h-[16rem]`} />}>
            <AmbitionsCard world={world} />
          </Suspense>
        </div>
      </div>
      <Tutorial
        track="week"
        enabled={world.phase === 'active' && career.matches.length === 0}
        steps={(tt) =>
          (['next-match', 'priorities', 'player-card', 'career-nav', 'continue'] as const).map(
            (target) => ({
              target,
              ...tt.week[target],
              // Needs you is hidden when nothing waits.
              ...(target === 'priorities' ? { when: needsYouItems(priorities).length > 0 } : {}),
            }),
          )
        }
      />
    </div>
  );
}

/** One side of the next fixture: crest, name, venue and place, and the last five results. */
function FixtureSide({
  world,
  side,
  own,
  venue,
  results,
}: {
  world: World;
  side: Club;
  own: boolean;
  venue: string | null;
  results: readonly ('win' | 'draw' | 'loss')[];
}) {
  const standing = leaguePosition(world, side.id);
  const form = results.map((result) => RESULT_LETTER[result]);
  const facts = [
    own ? null : venue,
    standing
      ? format(c.hub.standing, { rank: ordinal(standing.rank), points: standing.points })
      : null,
  ].filter(Boolean);
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:gap-2.5">
      <CrestImage crest={side.crest} alt="" className="h-[3.94rem] w-14 sm:h-[7.875rem] sm:w-28" />
      <p className="font-display text-[1.375rem] leading-none break-words sm:text-4xl">
        {side.name}
      </p>
      <p className="text-xs text-hero-muted sm:text-[0.8125rem]">
        {own && (
          <span className="text-[0.6875rem] font-extrabold tracking-[0.08em] text-gold uppercase">
            {c.hub.club}
          </span>
        )}
        {own && facts.length > 0 && ' · '}
        {facts.join(' · ')}
      </p>
      {form.length > 0 && (
        <FormGuide
          results={form}
          label={format(c.hub.formOf, { club: side.name })}
          onHero
          className="max-sm:hidden"
        />
      )}
    </div>
  );
}

/** The window match waiting: the two nations, which match of the window, and what to do. */
function WindowBody({ world }: { world: World }) {
  const window = world.international!.window!;
  const fixture = pendingWindowFixture(world)!;
  const nation = nationOf(world, window.nationId);
  const side = (id: string) => {
    const entry = nationOf(world, id);
    return (
      <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:gap-2.5">
        <NationFlag nation={entry} className="h-10 w-[3.75rem] sm:h-16 sm:w-24" />
        <p className="font-display text-[1.375rem] leading-none break-words sm:text-4xl">
          {entry.name}
        </p>
        {id === window.nationId && (
          <span className="text-[0.6875rem] font-extrabold tracking-[0.08em] text-gold uppercase">
            {c.hub.tournament.yourNation}
          </span>
        )}
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-7">
        {side(fixture.homeId)}
        <span
          aria-hidden="true"
          className="self-center pb-6 font-display text-[2.75rem] leading-[0.8] text-gold sm:text-[4rem]"
        >
          {c.common.vs.toUpperCase()}
        </span>
        <span className="sr-only">{c.common.vs}</span>
        {side(fixture.awayId)}
      </div>
      <p className="text-sm text-hero-muted">
        {[
          windowTitle(world, fixture),
          format(c.hub.window.match, {
            index: window.fixtures.indexOf(fixture) + 1,
            count: window.fixtures.length,
          }),
          fixture.homeId === window.nationId ? c.hub.window.home : c.hub.window.away,
        ].join(' · ')}
      </p>
      <p className="max-w-prose text-sm text-hero-muted">
        {format(c.hub.window.body, { nation: nation.name })}
      </p>
    </div>
  );
}

function NextMatch({
  world,
  career,
  player,
  club,
  preview,
  description,
  className,
}: {
  world: World;
  career: Career;
  player: Player;
  club: Club | undefined;
  preview: AdvancePreview;
  description?: string;
  className?: string;
}) {
  const job = useAppStore((s) => s.worldJob);
  const session = useAppStore((s) => s.matchSession);
  const dialog = useUrlDialog('confirm');
  const [params, setParams] = useSearchParams();
  const pending = pendingFixtureOf(world);
  // The player's nation's match in an international window they play themselves (0.9.0): it
  // comes before the week, so the club fixture waits behind it.
  const windowFixture = !session && !pending ? pendingWindowFixture(world) : null;
  const honours = useHonoursAction();
  // The match Continue heads for; a fixture this week the player was not picked for is
  // played without them.
  const fixture = windowFixture ? null : (pending ?? preview.fixture ?? nextFixtureOf(world));
  // Remember where this advance started, so the hub can summarize what actually happened.
  const advance = (run: () => void) => {
    const next = new URLSearchParams(params);
    next.delete('confirm');
    next.set('since', sinceValue(world.date));
    setParams(next, { replace: true });
    run();
  };
  const opponentId = fixture && (fixture.homeId === club?.id ? fixture.awayId : fixture.homeId);
  const opponent = opponentId ? world.clubs[opponentId] : undefined;
  const home = fixture?.homeId === club?.id;
  const kind = fixture ? fixtureKind(world, fixture) : null;
  const injury = career.injury;
  const awaitingRecovery = Boolean(injury && injury.recovery === null);
  const complete = world.phase === 'complete';
  // Between seasons, a tournament the player's nation is still in comes first (review phase 3).
  const step = complete ? tournamentStep(world) : null;
  const tournament =
    step && world.international?.live ? tournamentHeading(world.international.live) : null;
  // A ban that rules the player out of this fixture (the discipline phase).
  const banned = fixture && !injury ? suspension(world, career.playerId, fixture) : 0;
  // An expiring contract with nothing agreed: the next season starts on the bridge deal, so
  // say so before it does.
  const expiring = complete && contractExpiring(world);
  const busy = Boolean(job);
  const save = params.get('save');
  const action = session ? (
    <ButtonLink
      variant="play"
      size="lg"
      className="max-sm:w-full"
      to="/match"
      iconEnd="arrow"
      data-hub-action=""
    >
      {session.state.match.status === 'finished' ? c.hub.record : c.hub.resume}
    </ButtonLink>
  ) : step === 'play' ? (
    <ButtonLink
      variant="play"
      size="lg"
      className="max-sm:w-full"
      to="/match"
      iconEnd="ball"
      data-hub-action=""
    >
      {c.hub.tournament.play}
    </ButtonLink>
  ) : step === 'continue' ? (
    <Button
      variant="play"
      size="lg"
      className="max-sm:w-full"
      iconEnd="arrow"
      disabled={busy}
      onClick={() => continueTournament(false)}
      data-hub-action=""
    >
      {c.hub.tournament.continue}
    </Button>
  ) : complete ? (
    <Button
      variant="play"
      size="lg"
      className="max-sm:w-full"
      iconEnd="arrow"
      disabled={busy}
      onClick={() => (expiring ? dialog.open('next-season') : startNextCareerSeason())}
      data-hub-action=""
    >
      {c.hub.nextSeason}
    </Button>
  ) : windowFixture ? (
    <ButtonLink
      variant="play"
      size="lg"
      className="max-sm:w-full"
      to="/match"
      iconEnd="ball"
      data-hub-action=""
    >
      {c.hub.window.play}
    </ButtonLink>
  ) : pending ? (
    <ButtonLink
      variant="play"
      size="lg"
      className="max-sm:w-full"
      to="/match"
      iconEnd="ball"
      data-tour="continue"
      data-hub-action=""
    >
      {c.hub.play}
    </ButtonLink>
  ) : awaitingRecovery ? (
    <ButtonLink
      variant="play"
      size="lg"
      className="max-sm:w-full"
      to={{ search: save ? `?save=${save}` : '', hash: '#recovery' }}
      iconEnd="arrow"
      data-tour="continue"
      data-hub-action=""
    >
      {a.priorities.kinds.recovery}
    </ButtonLink>
  ) : (
    <Button
      variant="play"
      size="lg"
      className="max-sm:w-full"
      iconEnd="arrow"
      disabled={busy}
      data-tour="continue"
      data-hub-action=""
      onClick={() => advance(continueToMatchday)}
    >
      {fixture ? c.hub.continue : c.hub.continueSeason}
    </Button>
  );
  // The eyebrow says what the card is about now; its heading always names the card.
  const eyebrow = tournament
    ? tournament.title
    : complete
      ? c.hub.seasonComplete
      : windowFixture
        ? c.hub.window.eyebrow
        : pending
          ? c.hub.matchday
          : null;
  const eyebrowClass = 'text-xs font-extrabold tracking-[0.14em] text-gold uppercase';
  const homeSide = fixture ? world.clubs[fixture.homeId] : undefined;
  const awaySide = fixture ? world.clubs[fixture.awayId] : undefined;
  // Both sides' last five in one pass over the world's fixtures.
  // Once per world: the hub re-renders on every progress message while a week simulates.
  const homeId = homeSide?.id;
  const awayId = awaySide?.id;
  const forms = useMemo(
    () => (homeId && awayId ? recentForms(world, [homeId, awayId], 5) : undefined),
    [world, homeId, awayId],
  );
  const venueName = fixture?.neutral ? null : homeSide?.stadium?.name;
  const enter = c.hub.enterHint.split('{key}');
  // The cached summary a cold start shows first (hubSummary.ts): this card as it is now.
  const summaryAction = session
    ? {
        label: session.state.match.status === 'finished' ? c.hub.record : c.hub.resume,
        match: true,
      }
    : step === 'play'
      ? { label: c.hub.tournament.play, match: true }
      : step === 'continue'
        ? { label: c.hub.tournament.continue, match: false }
        : complete
          ? { label: c.hub.nextSeason, match: false }
          : windowFixture
            ? { label: c.hub.window.play, match: true }
            : pending
              ? { label: c.hub.play, match: true }
              : awaitingRecovery
                ? { label: a.priorities.kinds.recovery, match: false }
                : { label: fixture ? c.hub.continue : c.hub.continueSeason, match: false };
  const summaryDetail =
    fixture && !complete
      ? [
          formatGameDate(calendarDate(fixture.date.season, fixture.date.week, fixture.date.day)),
          venueName,
        ]
          .filter(Boolean)
          .join(' · ')
      : undefined;
  const summaryTitle =
    !step && !windowFixture && !complete && homeSide && awaySide
      ? `${homeSide.name} ${t.world.hero.versus} ${awaySide.name}`
      : (tournament?.title ?? (complete ? c.hub.seasonComplete : c.hub.nextMatch));
  const { label: actionLabel, match: actionMatch } = summaryAction;
  useEffect(() => {
    if (busy) return;
    writeHubSummary(save, {
      v: 1,
      ...(description ? { description } : {}),
      eyebrow: eyebrow ?? c.hub.nextMatch,
      title: summaryTitle,
      ...(summaryDetail ? { detail: summaryDetail } : {}),
      player: {
        name: player.name,
        ...(club ? { club: club.name } : {}),
        level: career.level,
        overall: overallRating(player),
      },
      action: { label: actionLabel, match: actionMatch },
    });
  }, [
    busy,
    save,
    world,
    description,
    eyebrow,
    summaryTitle,
    summaryDetail,
    player,
    club,
    career.level,
    actionLabel,
    actionMatch,
  ]);
  return (
    <HeroPanel
      markings
      aria-labelledby="next-match-heading"
      data-tour="next-match"
      className={cx('shadow-surface', className)}
    >
      <div className="flex flex-col gap-3.5 sm:gap-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="next-match-heading" className={eyebrow ? 'sr-only' : eyebrowClass}>
              {c.hub.nextMatch}
            </h2>
            {eyebrow && <p className={eyebrowClass}>{eyebrow}</p>}
            {tournament && (
              <span className="rounded-full bg-[rgb(255_247_228/0.14)] px-2.5 py-0.5 text-xs font-semibold">
                {tournament.round}
              </span>
            )}
            {kind && !complete && (
              <span className="rounded-full bg-[rgb(255_247_228/0.14)] px-2.5 py-0.5 text-xs font-semibold">
                {c.hub.importance[kind]}
              </span>
            )}
          </div>
          {fixture && !complete && (
            <p className="text-[0.8125rem] text-hero-muted">
              {[
                formatGameDate(
                  calendarDate(fixture.date.season, fixture.date.week, fixture.date.day),
                ),
                venueName,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        {step ? (
          <TournamentBody world={world} />
        ) : windowFixture ? (
          <WindowBody world={world} />
        ) : complete ? (
          <div>
            <p className="font-display text-[2.6rem] leading-none">{c.hub.seasonComplete}</p>
            <p className="mt-2 max-w-prose text-sm text-hero-muted">{c.hub.seasonCompleteBody}</p>
          </div>
        ) : fixture && homeSide && awaySide && club ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-7">
            <FixtureSide
              world={world}
              side={homeSide}
              own={homeSide.id === club.id}
              venue={fixture.neutral ? null : c.hub.sideHome}
              results={forms?.get(homeSide.id) ?? []}
            />
            <span
              aria-hidden="true"
              className="self-center pb-6 font-display text-[2.75rem] leading-[0.8] text-gold sm:pb-9 sm:text-[4rem]"
            >
              {c.common.vs.toUpperCase()}
            </span>
            <FixtureSide
              world={world}
              side={awaySide}
              own={awaySide.id === club.id}
              venue={fixture.neutral ? null : c.hub.sideAway}
              results={forms?.get(awaySide.id) ?? []}
            />
          </div>
        ) : (
          <div>
            <p className="font-display text-[2.2rem] leading-none">{c.hub.noFixture}</p>
            <p className="mt-2 max-w-prose text-sm text-hero-muted">{c.hub.noFixtureBody}</p>
          </div>
        )}
        {fixture && !complete && opponent && (
          <p className="text-sm text-hero-muted">
            {competitionName(world, fixture.competitionId)} ·{' '}
            {fixture.neutral ? c.common.neutral : home ? c.common.home : c.common.away}
          </p>
        )}
        {/* One stakes line; the manager's plan and the objective wait on the pre-match screen. */}
        {fixture && !complete && <StakeLine world={world} fixture={fixture} />}
        {fixture && !complete && banned > 0 && !session && (
          <SuspendedNote
            matches={banned}
            scope={disciplineScope(world, fixture)}
            className="max-sm:order-1"
          />
        )}
        {awaitingRecovery && injury && !session && (
          <div className="flex items-start gap-3 rounded-control bg-black/25 px-4 py-3.5 max-sm:order-1">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-danger text-on-danger"
            >
              <Glyph name="injury" />
            </span>
            <div className="min-w-0">
              <p className="font-bold">
                {plural(injury.weeksRemaining, c.hub.injuredHero, {
                  weeks: injury.weeksRemaining,
                  injury: c.injuries[injury.kind as keyof typeof c.injuries] ?? injury.kind,
                })}
              </p>
              <p className="text-[0.8125rem] text-hero-muted">{a.preview.recovery}</p>
            </div>
          </div>
        )}
        {!session && !windowFixture && !pending && (
          <div className="max-sm:order-1">
            <AdvancePreviewText world={world} preview={preview} />
          </div>
        )}
        <HeroCondition player={player} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {action}
          {pending && !session && (
            // Simulate this match (X4): the pre-match screen plays it out headless at once.
            <ButtonLink
              variant="secondary"
              size="lg"
              className="max-sm:flex-1"
              to={`/match?simulate=1${save ? `&save=${save}` : ''}`}
              iconEnd="arrow"
            >
              {c.hub.simulateMatch}
            </ButtonLink>
          )}
          {!complete && !session && !awaitingRecovery && (
            <button
              type="button"
              // Beside Play and Simulate a phone keeps to the two (X4's word budget).
              className={cx(
                'inline-flex min-h-11 items-center rounded-control px-2 text-sm font-semibold text-hero-ink underline underline-offset-4 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline',
                pending && 'max-sm:hidden',
              )}
              disabled={busy}
              onClick={() => dialog.open('autoplay')}
            >
              {c.hub.simulateSeason}
            </button>
          )}
          {windowFixture && (
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-control px-2 text-sm font-semibold text-hero-ink underline underline-offset-4 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
              disabled={busy || Boolean(honours.block)}
              onClick={() => honours.run({ type: 'simulate-window' })}
            >
              {c.hub.window.simulate}
            </button>
          )}
          {step === 'play' && !session && (
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-control px-2 text-sm font-semibold text-hero-ink underline underline-offset-4 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
              disabled={busy}
              onClick={() => continueTournament(true)}
            >
              {c.hub.tournament.simulate}
            </button>
          )}
          {awaitingRecovery && !session && (
            <span className="text-xs text-hero-muted">{c.hub.recoveryPaused}</span>
          )}
          {!busy && (
            <span className="ml-auto text-xs text-hero-muted max-sm:hidden">
              {enter[0]}
              <KeyHint keys={c.hub.enterKey} onHero />
              {enter[1]}
            </span>
          )}
        </div>
        <div className="text-ink">
          <JobProgress />
        </div>
      </div>
      {dialog.value === 'next-season' && expiring && (
        <Dialog
          title={c.hub.bridgeTitle}
          body={format(c.hub.bridgeBody, {
            club: world.clubs[careerContract(world).clubId]!.name,
            wage: weekly(bridgeWage(world)),
          })}
          confirmLabel={c.hub.bridgeConfirm}
          busy={busy}
          onClose={dialog.close}
          onConfirm={() => {
            dialog.close();
            startNextCareerSeason();
          }}
        />
      )}
      {dialog.value === 'autoplay' && (
        <Dialog
          title={c.hub.autoTitle}
          body={c.hub.autoBody}
          confirmLabel={c.hub.autoConfirm}
          busy={busy}
          onClose={dialog.close}
          onConfirm={() => {
            advance(() => simulateCareerSeason(true));
          }}
        />
      )}
    </HeroPanel>
  );
}

/**
 * Condition in the match card, just above its action, so fatigue can be checked before
 * playing. An injury, a ban or a rushed return adds the Condition card below.
 */
function HeroCondition({ player }: { player: Player }) {
  const values: [string, number, boolean][] = [
    [c.common.meters.fitness, player.fitness, player.fitness < 70],
    [c.common.meters.fatigue, player.fatigue, player.fatigue > 60],
    [c.common.meters.form, player.form, false],
    [c.common.meters.morale, player.morale, false],
  ];
  return (
    <div className="rounded-control bg-black/25 px-3 py-2.5">
      <dl className="grid grid-cols-4 gap-2">
        {values.map(([label, value, warn]) => (
          <div key={label} className="min-w-0">
            <dt className="truncate text-xs text-hero-muted">{label}</dt>
            <dd className={cx('font-display text-xl leading-none', warn && 'text-gold')}>
              {Math.round(value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const tableLink = (club: Club, tier: number, leagueId: string) =>
  `/world?country=${encodeURIComponent(club.countryId)}&tier=${tier}&group=${encodeURIComponent(leagueId)}&club=${encodeURIComponent(club.id)}`;

/** The club's place in its table with two neighbours either side. */
function LeagueTable({ world, club, className }: { world: World; club: Club; className?: string }) {
  const [params] = useSearchParams();
  const league = world.leagues[club.leagueId]!;
  const rows = league.standings;
  const index = rows.findIndex((entry) => entry.clubId === club.id);
  if (index < 0 || rows.length === 0) return null;
  const start = Math.max(0, Math.min(index - 2, rows.length - 5));
  const shown = rows.slice(start, start + 5);
  const T = c.hub.table;
  const head = (key: keyof typeof T.names, wide = true) => (
    <th scope="col" className={cx('px-2 py-2 text-right font-semibold', !wide && 'max-sm:hidden')}>
      <abbr title={T.names[key]} className="no-underline">
        {T.columns[key]}
      </abbr>
    </th>
  );
  return (
    <Panel aria-labelledby="league-table-heading" className={cx('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <CardTitle id="league-table-heading">{league.name}</CardTitle>
        <Link
          className="text-button -mr-3"
          to={withSave(tableLink(club, league.tier, league.id), params.get('save'))}
        >
          {T.fullTable}
        </Link>
      </div>
      <table className="w-full border-collapse text-sm tabular-nums">
        <caption className="sr-only">{format(T.caption, { league: league.name })}</caption>
        <thead>
          <tr className="text-left text-xs text-muted">
            <th scope="col" className="px-2 py-2 font-semibold">
              <abbr title={T.names.pos} className="no-underline">
                {T.columns.pos}
              </abbr>
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              {T.columns.club}
            </th>
            {head('p')}
            {head('w', false)}
            {head('d', false)}
            {head('l', false)}
            {head('gd')}
            {head('pts')}
          </tr>
        </thead>
        <tbody>
          {shown.map((entry, offset) => {
            const you = entry.clubId === club.id;
            const side = world.clubs[entry.clubId];
            const cell = 'px-2 py-2.5 text-right';
            return (
              <tr
                key={entry.clubId}
                className={you ? 'bg-accent-soft text-accent' : 'border-b border-line/60'}
              >
                <td className={cx('rounded-l-control px-2 py-2.5 font-bold')}>
                  {start + offset + 1}
                </td>
                <th scope="row" className="px-2 py-1.5 text-left font-semibold">
                  <span className="flex min-w-0 items-center gap-2.5">
                    {side && (
                      <CrestImage crest={side.crest} alt="" className="h-[1.7rem] w-6 shrink-0" />
                    )}
                    <span className="min-w-0 break-words">{side?.name ?? entry.clubId}</span>
                    {you && (
                      <span className="shrink-0 rounded-full bg-accent px-2 text-[0.6875rem] font-extrabold text-on-accent">
                        {T.you}
                      </span>
                    )}
                  </span>
                </th>
                <td className={cell}>{entry.played}</td>
                <td className={cx(cell, 'max-sm:hidden')}>{entry.won}</td>
                <td className={cx(cell, 'max-sm:hidden')}>{entry.drawn}</td>
                <td className={cx(cell, 'max-sm:hidden')}>{entry.lost}</td>
                <td className={cell}>{signed(entry.goalsFor - entry.goalsAgainst)}</td>
                <td className={cx(cell, 'rounded-r-control font-extrabold')}>{entry.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}

/** A weekly change in form or morale, from the stored history. */
function trendNote(world: World, key: 'form' | 'morale', current: number): string | null {
  const history = world.career!.social.history;
  const { season, week } = world.date;
  const previous = [...history]
    .reverse()
    .find((point) => point.season < season || (point.season === season && point.week < week));
  if (!previous) return null;
  const change = Math.round(current - previous[key]);
  return change > 0
    ? format(c.hub.conditionNote.up, { value: change })
    : change < 0
      ? format(c.hub.conditionNote.down, { value: -change })
      : c.hub.conditionNote.steady;
}

function Condition({
  world,
  career,
  player,
  className,
}: {
  world: World;
  career: Career;
  player: Player;
  className?: string;
}) {
  const injury = career.injury;
  const bans = Object.entries(bansOf(world, career.playerId)) as [DisciplineScope, number][];
  if (!injury && !career.reinjury && bans.length === 0) return null;
  const meters: [string, number, 'accent' | 'gold' | 'danger', string | null][] = [
    [c.common.meters.form, player.form, 'accent', trendNote(world, 'form', player.form)],
    [c.common.meters.morale, player.morale, 'accent', trendNote(world, 'morale', player.morale)],
    [c.common.meters.fitness, player.fitness, player.fitness < 70 ? 'danger' : 'accent', null],
    [
      c.common.meters.fatigue,
      player.fatigue,
      player.fatigue > 60 ? 'danger' : 'gold',
      format(c.hub.conditionNote.fatigue, { value: 60 }),
    ],
  ];
  return (
    <Panel aria-labelledby="condition-heading" className={cx('flex flex-col gap-4', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <CardTitle id="condition-heading">{c.hub.condition}</CardTitle>
        {injury && <Chip tone="danger">{c.hub.injuredStatus}</Chip>}
        {!injury && bans.length > 0 && (
          <SuspendedBadge matches={Math.max(...bans.map(([, matches]) => matches))} />
        )}
      </div>
      {bans.map(([scope, matches]) => (
        // Bans to serve (the discipline phase), wherever they apply.
        <p key={scope} className="flex items-center gap-2 text-sm font-semibold text-danger">
          <CardMark red />
          {format(d.suspendedLine, { matches: matchesLabel(matches), scope: scopeLabel(scope) })}
        </p>
      ))}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13.75rem),1fr))] gap-x-7 gap-y-3.5">
        {meters.map(([label, value, tone, note]) => (
          <div key={label}>
            <Meter label={label} value={value} tone={tone} />
            {note && <p className="mt-1 text-xs text-muted">{note}</p>}
          </div>
        ))}
      </div>
      {injury && <InjuryBox world={world} injury={injury} />}
      {!injury && career.reinjury && (
        <p className="flex items-center gap-2 text-sm font-semibold text-danger">
          <Icon name="warning" className="h-4 w-4 shrink-0" />
          {format(c.hub.reinjury, {
            risk: Math.round(career.reinjury.risk * 100),
            weeks: career.reinjury.weeks,
          })}
        </p>
      )}
    </Panel>
  );
}

/** Club fixtures still to play before a given week. */
function matchesBefore(world: World, week: number): number {
  const clubId = world.players[world.career!.playerId]?.clubId;
  return Object.values(world.fixtures).filter(
    (fixture) =>
      (fixture.homeId === clubId || fixture.awayId === clubId) &&
      fixture.date.season === world.date.season &&
      fixture.date.week >= world.date.week &&
      fixture.date.week < week &&
      !world.results[fixture.id],
  ).length;
}

function InjuryBox({ world, injury }: { world: World; injury: Injury }) {
  const block = useEditBlock();
  const I = CONFIG.career.injuries;
  const rushWeeks = Math.max(1, Math.ceil(injury.weeksRemaining * I.rush.durationFactor));
  const risk = Math.round(I.rush.reinjuryPerSeverity * injury.severity * 100);
  const back = world.date.week + injury.weeksRemaining;
  const choose = (recovery: 'rehab' | 'rush') => {
    const current = useAppStore.getState().world;
    if (!current || block) return;
    useAppStore.getState().setWorld(chooseRecovery(current, recovery));
  };
  const misses = (week: number) => {
    const count = matchesBefore(world, week);
    return count === 0 ? c.hub.missesNone : plural(count, c.hub.misses);
  };
  const fact = 'rounded-full bg-surface-soft px-2.5 py-0.5';
  const choice =
    'flex min-h-11 flex-col items-start gap-2 rounded-control bg-surface p-4 text-left transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-60';
  return (
    <div className="flex flex-col gap-1 rounded-control border border-danger/40 bg-danger-soft p-4 sm:p-[1.125rem]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.8125rem] font-extrabold text-danger">{c.hub.injury}</p>
          <p className="mt-0.5 font-display text-[2rem] leading-none">
            {c.injuries[injury.kind as keyof typeof c.injuries] ?? injury.kind}
          </p>
          <p className="mt-1 text-sm">
            {plural(injury.weeksRemaining, c.hub.injuryOut, { weeks: injury.weeksRemaining })} ·{' '}
            {c.injuryCause[injury.cause]}
          </p>
        </div>
        {world.phase === 'active' && (
          <span className="rounded-full border border-danger/40 bg-surface px-3 py-1 text-xs font-extrabold text-danger">
            {format(c.hub.backInWeek, { week: back })}
          </span>
        )}
      </div>
      {injury.careerThreatening && (
        <p className="mt-2 text-sm font-semibold text-danger">{c.hub.injuryThreatening}</p>
      )}
      {injury.recovery === null ? (
        <fieldset id="recovery" className="mt-3.5 min-w-0 scroll-mt-24">
          <legend className="text-sm font-extrabold">{c.hub.recoveryTitle}</legend>
          {block && <p className="mt-1 text-xs text-muted">{block}</p>}
          <div className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-2.5">
            <button
              type="button"
              className={cx(choice, 'border-2 border-accent')}
              disabled={Boolean(block)}
              onClick={() => choose('rehab')}
            >
              <span className="flex w-full items-center gap-2">
                <span
                  aria-hidden="true"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"
                >
                  <Icon name="club" className="h-4 w-4" />
                </span>
                <strong className="text-[0.9375rem]">{c.hub.rehab}</strong>
                <span className="ml-auto rounded-full bg-accent-soft px-2 text-[0.6875rem] font-extrabold text-accent">
                  {c.hub.safer}
                </span>
              </span>
              <span className="text-[0.8125rem] text-muted">
                {format(c.hub.rehabBody, { weeks: injury.weeksRemaining })}
              </span>
              <span className="flex flex-wrap gap-1.5 text-xs font-bold">
                <span className={fact}>{format(c.hub.backChip, { week: back })}</span>
                <span className={fact}>{misses(back)}</span>
              </span>
            </button>
            <button
              type="button"
              className={cx(choice, 'border border-line')}
              disabled={Boolean(block)}
              onClick={() => choose('rush')}
            >
              <span className="flex w-full items-center gap-2">
                <span
                  aria-hidden="true"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-art-gold text-gold-ink"
                >
                  <Glyph name="rival" className="h-4 w-4" />
                </span>
                <strong className="text-[0.9375rem]">{c.hub.rush}</strong>
                <span className="ml-auto rounded-full bg-art-gold px-2 text-[0.6875rem] font-extrabold text-gold-ink">
                  {c.hub.faster}
                </span>
              </span>
              <span className="text-[0.8125rem] text-muted">
                {format(c.hub.rushBody, { weeks: rushWeeks, risk })}
              </span>
              <span className="flex flex-wrap gap-1.5 text-xs font-bold">
                <span className={fact}>
                  {format(c.hub.backChip, { week: world.date.week + rushWeeks })}
                </span>
                <span className={fact}>{misses(world.date.week + rushWeeks)}</span>
              </span>
              <span className="flex items-center gap-1.5 text-xs font-bold text-danger">
                <Icon name="warning" className="h-3.5 w-3.5 shrink-0" />
                {format(c.hub.riskLine, { risk })}
              </span>
            </button>
          </div>
        </fieldset>
      ) : (
        <p className="mt-2 text-[0.8125rem] font-bold">
          {format(c.hub.recoveryChosen[injury.recovery], {
            risk: Math.round(injury.reinjuryRisk * 100),
          })}
        </p>
      )}
    </div>
  );
}

/** The story feed's latest three messages (X4); the Story tab holds the rest. */
function StoryFeed({ world }: { world: World }) {
  const [params] = useSearchParams();
  const latest = [...world.inbox].reverse().slice(0, 3);
  return (
    <Panel aria-labelledby="story-feed-heading" className="flex flex-col gap-3">
      <CardTitle id="story-feed-heading">{c.hub.storyFeed}</CardTitle>
      {latest.length ? (
        <ul className="-mx-3 grid grid-cols-[minmax(0,1fr)] gap-0.5">
          {latest.map((message) => (
            <li key={message.id}>
              <Link
                to={withSave(
                  `/career/inbox?message=${encodeURIComponent(message.id)}`,
                  params.get('save'),
                )}
                className="flex min-h-11 items-start gap-3 rounded-control px-3 py-2 transition-colors hover:bg-surface-soft"
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
                    message.read ? 'bg-line' : 'bg-accent',
                  )}
                />
                <span
                  className={cx(
                    'min-w-0 flex-1 text-sm line-clamp-2',
                    message.read ? 'font-medium' : 'font-extrabold',
                  )}
                >
                  {messageText(message).subject}
                  {!message.read && (
                    <span className="sr-only"> · {format(m.inbox.unread, { count: 1 })}</span>
                  )}
                </span>
                <span className="mt-px shrink-0 text-xs text-muted">
                  {format(c.common.week, { week: message.date.week })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={ui.muted}>{m.inbox.empty}</p>
      )}
      <CardLink to="/career/inbox">{m.hub.seeAll}</CardLink>
    </Panel>
  );
}
