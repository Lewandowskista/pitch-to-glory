/**
 * Story memory (release 1.0, X3): every choice the player makes leaves a lasting trace — a
 * story's choice and how it ended, an answer to the press, the manager's challenge kept or
 * missed, a declaration of loyalty or a transfer request — and the cast bring them back
 * ("You promised the fans a derby win. You delivered."). Read from what the save already
 * keeps (stories, media answers, promises and facts), newest first. Pure.
 */
import type { GameDate, World } from '../../../model/domain';
import { CONFIG } from '../../config';
import { hashSeed } from '../../rng';
import type { CastRole } from './cast';

const C = CONFIG.career.story;

export interface Memory {
  /** `story:<kind>:<outcome>`, `press:<topic>:<tone>`, `promise:<achieved|missed>` or `fact:<kind>`. */
  key: string;
  date: Pick<GameDate, 'season' | 'week'>;
  /** Names and numbers the line may use, from the record it came from. */
  params: Record<string, string | number>;
  /** The record it came from (a story or media id), so a card never recalls itself. */
  ref: string;
}

/**
 * Who in the cast a memory matters to: they bring it up first. Every memory has a line any
 * of them can say; these only decide who says it unprompted.
 */
export const MEMORY_ROLES: Readonly<Record<string, readonly CastRole[]>> = {
  'story:senior-dispute:manager': ['manager', 'mentor'],
  'story:senior-dispute:reconciled': ['mentor'],
  'story:senior-dispute:frozen': ['manager', 'mentor'],
  'story:mentor-youth:grown': ['mentor', 'manager', 'family'],
  'story:mentor-youth:decline': ['manager'],
  'story:captaincy:named': ['manager', 'mentor', 'family'],
  'story:captaincy:passed': ['manager', 'mentor'],
  'story:captaincy:support': ['mentor'],
  'story:new-manager:impressed': ['manager'],
  'story:new-manager:bristled': ['manager'],
  'story:new-manager:welcomed': ['manager'],
  'story:rival-war:won': ['journalist', 'rival'],
  'story:rival-war:lost': ['journalist', 'rival'],
  'story:rival-war:joke': ['journalist'],
  'story:transfer-saga:commit': ['agent', 'journalist', 'manager'],
  'story:transfer-saga:flirt': ['agent', 'journalist', 'manager'],
  'story:comeback:roaring': ['family', 'manager'],
  'story:comeback:slow': ['family', 'mentor'],
  'story:homecoming:applaud': ['family'],
  'story:homecoming:nofriends': ['journalist'],
  'story:charity:visit': ['family', 'agent'],
  'story:charity:donate': ['family'],
  'story:night-out:photos': ['manager', 'journalist', 'family'],
  'story:night-out:bonded': ['mentor'],
  'story:derby-promise:delivered': ['journalist', 'family'],
  'story:derby-promise:broken': ['journalist', 'manager'],
  'story:derby-promise:drawn': ['journalist'],
  'story:contract-envy:heard': ['agent'],
  'story:contract-envy:ignored': ['agent'],
  'promise:achieved': ['manager'],
  'promise:missed': ['manager'],
  'fact:declared-loyalty': ['agent', 'journalist', 'manager'],
  'fact:public-criticism': ['manager', 'journalist'],
  'fact:transfer-request': ['manager', 'journalist', 'agent'],
};
/** Press answers are the journalist's to recall, and the rival's when about the rival. */
function pressRoles(topic: string): readonly CastRole[] {
  return topic === 'rival' ? ['journalist', 'rival'] : ['journalist'];
}
export const memoryRoles = (memory: Memory): readonly CastRole[] =>
  memory.key.startsWith('press:')
    ? pressRoles(memory.key.split(':')[1]!)
    : (MEMORY_ROLES[memory.key] ?? []);

const later = (a: Memory, b: Memory) =>
  b.date.season - a.date.season || b.date.week - a.date.week || (a.ref < b.ref ? -1 : 1);

/** Everything the career remembers, newest first. */
export function careerMemories(world: World): Memory[] {
  const career = world.career;
  if (!career) return [];
  const memories: Memory[] = [];
  for (const story of career.stories ?? []) {
    if (story.status !== 'resolved' || !story.outcome) continue;
    const key = `story:${story.kind}:${story.outcome}`;
    if (!MEMORY_ROLES[key]) continue;
    const date = story.resolveAt ?? story.started;
    memories.push({ key, date, params: { ...story.params }, ref: story.id });
  }
  const club = world.clubs[world.players[career.playerId]?.clubId ?? ''];
  for (const promise of career.social.promises ?? []) {
    if (promise.status !== 'achieved' && promise.status !== 'missed') continue;
    // A manager remembers their own challenge; a new one never heard of it.
    if (!club || promise.managerId !== club.managerId) continue;
    memories.push({
      key: `promise:${promise.status}`,
      date: promise.resolved ?? { season: promise.season, week: promise.deadline ?? 1 },
      params: { target: promise.target, kind: promise.kind },
      ref: promise.id,
    });
  }
  for (const item of world.media) {
    if (!item.choices.length || !item.answer || item.answer === 'silence') continue;
    const choice = item.choices.find((entry) => entry.id === item.answer);
    if (!choice) continue;
    memories.push({
      key: `press:${item.textKey}:${choice.tone}`,
      date: item.date,
      params: { ...item.params },
      ref: item.id,
    });
  }
  for (const fact of career.facts ?? []) {
    const key = `fact:${fact.kind}`;
    if (!MEMORY_ROLES[key]) continue;
    // Loyalty and requests concern the club they were said at.
    if (fact.clubId && club && fact.clubId !== club.id) continue;
    memories.push({
      key,
      date: { season: fact.season, week: fact.week },
      params: { club: world.clubs[fact.clubId ?? '']?.name ?? '' },
      ref: `fact:${fact.kind}:${fact.season}:${fact.week}`,
    });
  }
  return memories.sort(later);
}

/**
 * The memory a card brings back, if any: the speaker's own first (the newest that matters to
 * them), otherwise, on about half of all cards, the newest of all. Never one made this week,
 * the card's own, or one older than `memorySeasons` seasons.
 */
export function recallFor(world: World, role: CastRole, cardRef: string): Memory | null {
  const now = world.date;
  const usable = careerMemories(world).filter(
    (memory) =>
      memory.ref !== cardRef &&
      !(memory.date.season === now.season && memory.date.week >= now.week) &&
      now.season - memory.date.season <= C.memorySeasons,
  );
  const own = usable.find((memory) => memoryRoles(memory).includes(role));
  if (own) return own;
  const first = usable[0];
  if (!first) return null;
  return (hashSeed(`${cardRef}:recall`) % 1000) / 1000 < C.generalRecall ? first : null;
}
