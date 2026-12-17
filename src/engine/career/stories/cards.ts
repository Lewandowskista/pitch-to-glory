/**
 * Story cards (release 1.0, X3): the one decision between matches. A story or a press
 * question becomes a card spoken by a member of the cast — a portrait, a short scene, at most
 * one memory recalled and two choices with who they please and upset. The engine's stories
 * and press keep every option (a story's third choice remains its default when it lapses; a
 * question's third tone is still on the Media page); the card offers the two that pull apart.
 * Pure: the screen renders the model and answers through `answerStoryCard`.
 */
import type { GameDate, MediaChoice, MediaEffects, StoryKind, World } from '../../../model/domain';
import { hashSeed } from '../../rng';
import { applySocialAction } from '../social/actions';
import { answerStory, STORYLET_BY_KIND, type StoryEffects } from './storylets';
import { castMember, type CastMember, type CastRole } from './cast';
import { recallFor, type Memory } from './memory';

/** Each story's speaker, with whoever stands in when that person is missing. */
export const STORY_SPEAKERS: Readonly<Record<StoryKind, readonly CastRole[]>> = {
  'senior-dispute': ['mentor', 'manager'],
  'mentor-youth': ['manager'],
  captaincy: ['manager'],
  'new-manager': ['manager'],
  'rival-war': ['journalist'],
  'transfer-saga': ['agent', 'journalist'],
  comeback: ['family', 'manager'],
  homecoming: ['family', 'journalist'],
  charity: ['family', 'agent'],
  'night-out': ['mentor', 'manager'],
  'derby-promise': ['journalist'],
  'contract-envy': ['agent', 'mentor', 'family'],
};
/** The two choices each story's card offers. */
export const STORY_CARD_CHOICES: Readonly<Record<StoryKind, readonly [string, string]>> = {
  'senior-dispute': ['back', 'manager'],
  'mentor-youth': ['mentor', 'decline'],
  captaincy: ['stand', 'support'],
  'new-manager': ['extra', 'talk'],
  'rival-war': ['respond', 'ignore'],
  'transfer-saga': ['commit', 'flirt'],
  comeback: ['ease', 'prove'],
  homecoming: ['applaud', 'nofriends'],
  charity: ['visit', 'donate'],
  'night-out': ['go', 'stay'],
  'derby-promise': ['promise', 'respect'],
  'contract-envy': ['talks', 'let'],
};
/** The two tones each press question's card offers. */
export const PRESS_CARD_TONES: Readonly<Record<string, readonly [string, string]>> = {
  win: ['team', 'confident'],
  loss: ['humble', 'provocative'],
  goal: ['team', 'confident'],
  dropped: ['humble', 'confident'],
  rumour: ['team', 'confident'],
  request: ['humble', 'confident'],
  newclub: ['team', 'confident'],
  rival: ['humble', 'provocative'],
  bigmatch: ['confident', 'team'],
};
/** Each card scene is written in this many wordings. */
export const CARD_VARIANTS = 3;

/** A consequence chip: who or what a choice moves, and which way. */
export interface CardChip {
  key: string;
  delta: number;
}
export interface CardChoice {
  id: string;
  chips: CardChip[];
  /** Weeks until the story is settled by what happens next; absent when settled at once. */
  followUp?: number;
}
export interface StoryCardModel {
  source: 'story' | 'press';
  /** The story or media id the card answers. */
  id: string;
  /** The story kind or press topic. */
  kind: string;
  speaker: CastMember;
  params: Record<string, string | number>;
  variant: number;
  /** Offered: two choices to make. Waiting: chosen, settled by what happens next. */
  status: 'offered' | 'waiting';
  choices: CardChoice[];
  /** Waiting: what was chosen. */
  chosen: string | null;
  deadline: GameDate | null;
  /** Waiting: when the story is settled. */
  resolveAt: GameDate | null;
  memory: Memory | null;
}

function storyChips(effects: StoryEffects): CardChip[] {
  const chips: CardChip[] = [];
  for (const [key, value] of Object.entries(effects) as [keyof StoryEffects, unknown][]) {
    if (key === 'cliques')
      for (const [clique, delta] of Object.entries(value as Record<string, number>))
        chips.push({ key: clique, delta });
    else if (typeof value === 'number') chips.push({ key, delta: value });
  }
  return chips.filter((chip) => chip.delta !== 0);
}
function pressChips(effects: MediaEffects): CardChip[] {
  const chips: CardChip[] = [];
  for (const key of ['trust', 'fans', 'fame', 'mood', 'rival'] as const)
    if (effects[key]) chips.push({ key, delta: effects[key] });
  for (const [clique, delta] of Object.entries(effects.cliques))
    if (delta) chips.push({ key: clique, delta });
  return chips;
}

/** The first of the story's speakers the career has, never the teammate the story is about. */
function speakerFor(
  world: World,
  roles: readonly CastRole[],
  params: Record<string, string | number>,
): CastMember | null {
  for (const role of roles) {
    const member = castMember(world, role);
    if (member && (!member.refId || member.refId !== params.teammateId)) return member;
  }
  return castMember(world, 'journalist');
}

/**
 * The card between matches, if any: a story awaiting its answer first, then a press question,
 * then a story waiting to be settled.
 */
export function currentStoryCard(world: World): StoryCardModel | null {
  const career = world.career;
  if (!career) return null;
  const stories = career.stories ?? [];
  const offered = stories.find((story) => story.status === 'offered');
  const press = world.media.find((item) => item.choices.length > 0 && item.answer === null);
  const waiting = stories.find((story) => story.status === 'waiting');
  const story = offered ?? (press ? undefined : waiting);
  if (story) {
    const speaker = speakerFor(world, STORY_SPEAKERS[story.kind], story.params);
    if (!speaker) return null;
    const def = STORYLET_BY_KIND[story.kind];
    const choices = STORY_CARD_CHOICES[story.kind].map((id): CardChoice => {
      const choice = def.choices.find((entry) => entry.id === id)!;
      return {
        id,
        chips: storyChips(choice.effects),
        ...(choice.followUp ? { followUp: choice.followUp } : {}),
      };
    });
    return {
      source: 'story',
      id: story.id,
      kind: story.kind,
      speaker,
      params: story.params,
      variant: hashSeed(story.id) % CARD_VARIANTS,
      status: story.status === 'offered' ? 'offered' : 'waiting',
      choices: story.status === 'offered' ? choices : [],
      chosen: story.choice,
      deadline: story.respondBy,
      resolveAt: story.resolveAt,
      memory: recallFor(world, speaker.role, story.id),
    };
  }
  if (!press) return null;
  const speaker = castMember(world, 'journalist');
  if (!speaker) return null;
  const tones = PRESS_CARD_TONES[press.textKey] ?? press.choices.slice(0, 2).map((c) => c.tone);
  const choices = tones
    .map((tone) => press.choices.find((choice) => choice.tone === tone))
    .filter((choice): choice is MediaChoice => Boolean(choice));
  return {
    source: 'press',
    id: press.id,
    kind: press.textKey,
    speaker,
    params: { ...press.params, outlet: press.authorName },
    variant: Number(press.params.variant ?? 0) % CARD_VARIANTS,
    status: 'offered',
    choices: choices.map((choice) => ({ id: choice.id, chips: pressChips(choice.effects) })),
    chosen: null,
    deadline: press.expires,
    resolveAt: null,
    memory: recallFor(world, 'journalist', press.id),
  };
}

/** Answer a card. Returns a new world; the input is untouched. */
export function answerStoryCard(
  world: World,
  card: Pick<StoryCardModel, 'source' | 'id'>,
  choiceId: string,
): World {
  return card.source === 'story'
    ? answerStory(world, card.id, choiceId)
    : applySocialAction(world, { type: 'answer', mediaId: card.id, choiceId });
}
