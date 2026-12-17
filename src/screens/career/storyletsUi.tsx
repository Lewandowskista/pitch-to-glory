import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { World } from '../../model/domain';
import {
  answerStoryCard,
  currentStoryCard,
  type CardChip,
  type StoryCardModel,
} from '../../engine/career/stories/cards';
import type { CastMember } from '../../engine/career/stories/cast';
import type { Memory } from '../../engine/career/stories/memory';
import { clubDress, renderAvatar } from '../../engine/assets/avatar';
import { useAppStore } from '../../store';
import { track } from '../../analytics';
import { format } from '../../i18n';
import { storyletsText as t } from '../../i18n/storylets';
import { storyText as s } from '../../i18n/story';
import { socialText } from '../../i18n/social';
import { plural } from '../../i18n/locale';
import { Artwork } from '../../ui/Artwork';
import { storyChoice, storyScene, storyTitle } from './storyText';
import { withSave } from './agenda';
import { ui, useEditBlock } from './shared';

type Params = Record<string, string | number>;

/** A member of the cast, head and shoulders, in their club's kit when they have one. */
export function CastPortrait({
  world,
  member,
  className = '',
}: {
  world: World;
  member: CastMember;
  className?: string;
}) {
  const club = member.clubId ? world.clubs[member.clubId] : undefined;
  const svg = useMemo(
    () => renderAvatar(member.avatar, Math.min(110, member.age), clubDress(club), `cast-${member.role}`),
    [member.avatar, member.age, member.role, club],
  );
  return (
    <Artwork svg={svg} alt={format(s.portraitAlt, { name: member.name })} className={className} />
  );
}

/** The card's scene: the story in the speaker's words, or the journalist's question. */
function cardScene(card: StoryCardModel): string {
  if (card.source === 'story')
    return format(
      s.scenes[card.kind]?.[card.variant] ?? storyScene(card.kind, card.params),
      card.params,
    );
  const variant = card.variant;
  const template =
    variant > 0
      ? (socialText.pressVariants[card.kind]?.[variant - 1] ?? socialText.press[card.kind])
      : socialText.press[card.kind];
  return format(template ?? '', card.params);
}
function choiceLabel(card: StoryCardModel, id: string): string {
  if (card.source === 'press') return s.answers[id.replace(':', '.')] ?? id;
  return format(s.choices[card.kind]?.[id] ?? storyChoice(card.kind, id, card.params), card.params);
}
/** A memory the speaker brings back, in one line. */
export function memoryLine(memory: Memory): string {
  if (memory.key.startsWith('press:')) {
    const [, topic, tone] = memory.key.split(':');
    const quote = s.answers[`${topic}.${tone}`];
    return quote ? format(s.memories.press!, { quote }) : '';
  }
  return format(s.memories[memory.key] ?? '', memory.params);
}

function Chips({ chips, params, followUp }: { chips: CardChip[]; params: Params; followUp?: number }) {
  return (
    <span className="flex flex-wrap gap-1.5 text-xs">
      {chips.map((chip) => {
        // More fatigue is bad news; less of it is good.
        const good = chip.key === 'fatigue' ? chip.delta < 0 : chip.delta > 0;
        return (
          <span
            key={chip.key}
            className={`rounded-full px-2 py-0.5 font-semibold ${
              good ? 'bg-accent-soft text-accent' : 'bg-danger-soft text-danger'
            }`}
          >
            <span aria-hidden="true">{good ? '▲' : '▼'} </span>
            <span className="sr-only">{good ? t.card.up : t.card.down} </span>
            {format(t.effects[chip.key] ?? chip.key, params)}
          </span>
        );
      })}
      {followUp && (
        <span className="rounded-full bg-surface px-2 py-0.5 font-semibold text-muted">
          {plural(followUp, t.card.followUp, { weeks: followUp })}
        </span>
      )}
    </span>
  );
}

/**
 * The story card between matches (X3): a member of the cast speaks — a portrait, a memory
 * when they have one, a short scene — and two choices show who they please and who they
 * upset. Once chosen, a story waiting on what happens next says when it will be settled.
 */
export function StoryCard({ world }: { world: World }) {
  const block = useEditBlock();
  const [search] = useSearchParams();
  const card = useMemo(() => currentStoryCard(world), [world]);
  if (!card) return null;
  const params: Params = { ...card.params };
  const memory = card.memory ? memoryLine(card.memory) : '';
  const media =
    card.source === 'press' ? world.media.find((item) => item.id === card.id) : undefined;
  const title =
    card.source === 'story'
      ? storyTitle(card.kind)
      : socialText.media.kinds[media?.kind === 'interview' ? 'interview' : 'press'];
  const act = (choiceId: string) => {
    const current = useAppStore.getState().world;
    if (!current || block) return;
    useAppStore.getState().setWorld(answerStoryCard(current, card, choiceId));
    if (card.source === 'press')
      track('press_answered', {
        kind: media?.kind ?? 'press',
        answer: choiceId.split(':')[1] ?? choiceId,
      });
  };
  return (
    <section
      id="story"
      aria-labelledby="story-heading"
      className={`${ui.panel} motion-enter flex flex-col gap-3 border-l-4 border-l-gold`}
      data-testid="story-card"
    >
      <div className="flex items-center gap-3.5">
        <CastPortrait
          world={world}
          member={card.speaker}
          className="h-16 w-16 shrink-0 rounded-full ring-2 ring-gold/50"
        />
        <div className="min-w-0">
          <p className={ui.eyebrow}>{s.card.eyebrow}</p>
          <h2 id="story-heading" className={ui.heading}>
            {title}
          </h2>
          <p className="text-sm text-muted">
            {format(s.caption, { role: s.roles[card.speaker.role], name: card.speaker.name })}
          </p>
        </div>
      </div>
      {memory && (
        <p className="border-l-2 border-line pl-3 text-sm text-muted italic">
          <span className="sr-only">{s.card.remembers}: </span>
          {memory}
        </p>
      )}
      <p className="max-w-prose font-semibold">{cardScene(card)}</p>
      {card.status === 'offered' ? (
        <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {card.choices.map((choice) => (
              <li key={choice.id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full flex-col items-start gap-1.5 rounded-control border border-line bg-surface-soft px-4 py-3 text-left hover:border-accent disabled:cursor-not-allowed"
                  disabled={Boolean(block)}
                  onClick={() => act(choice.id)}
                >
                  <strong>{choiceLabel(card, choice.id)}</strong>
                  <Chips chips={choice.chips} params={params} followUp={choice.followUp} />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
            {card.deadline && <span>{format(s.card.deadline, { week: card.deadline.week })}</span>}
            {card.source === 'press' && (
              <Link
                className="font-semibold text-accent underline-offset-2 hover:underline"
                to={withSave('/career/media', search.get('save'))}
              >
                {s.card.more}
              </Link>
            )}
          </div>
          {block && <p className="text-xs text-muted">{block}</p>}
        </>
      ) : (
        <p className="text-sm text-muted">
          {format(s.card.waiting, {
            choice: card.chosen ? choiceLabel(card, card.chosen) : '',
            week: card.resolveAt?.week ?? card.deadline?.week ?? '',
          })}
        </p>
      )}
    </section>
  );
}
