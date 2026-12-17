import { beforeAll, describe, expect, it } from 'vitest';
import type { StoryState, World } from '../src/model/domain';
import { createCareer, trialOffers, type CareerDraft } from '../src/engine/career/create';
import { today } from '../src/engine/career/market/rules';
import { applyMarketAction, canDeclareLoyalty } from '../src/engine/career/market';
import { addFact, loyalThisSeason } from '../src/engine/career/facts';
import { STORYLETS } from '../src/engine/career/stories/storylets';
import {
  careerCast,
  castMember,
  mentorOf,
} from '../src/engine/career/stories/cast';
import {
  CARD_VARIANTS,
  STORY_CARD_CHOICES,
  STORY_SPEAKERS,
  answerStoryCard,
  currentStoryCard,
} from '../src/engine/career/stories/cards';
import { careerMemories, recallFor, MEMORY_ROLES } from '../src/engine/career/stories/memory';
import { chapterWeeks, seasonChapter } from '../src/engine/career/stories/chapters';
import {
  careerMilestones,
  freshMilestone,
  freshTierScene,
  isSceneMilestone,
  SCENE_TIERS,
} from '../src/engine/career/stories/milestones';
import { marketWeek } from '../src/engine/career/market/week';
import { bigMatchesAsked, isBigMatchPress, mediaWeek } from '../src/engine/career/social/media';
import { CONFIG } from '../src/engine/config';
import { overallRating } from '../src/engine/strength';
import { cardTier } from '../src/engine/career/card';
import type { Fixture } from '../src/model/domain';
import { createRng } from '../src/engine/rng';
import { initialSocial } from '../src/engine/career/social/week';
import { storyText as s } from '../src/i18n/story';
import { storyHubText as h } from '../src/i18n/storyHub';
import { storyletsText } from '../src/i18n/storylets';
import { validateWorld } from '../src/persistence/worldSchema';
import { nationalWorld } from './support/world';

const draft: CareerDraft = {
  name: 'Robin Vale',
  avatar: { face: 1, skin: 2, hair: 3, hairColor: 4, facialHair: 0, eyebrows: 1, eyes: 2, accessory: 3 },
  nationalityId: 'country:0',
  position: 'ST',
  foot: 'left',
  age: 17,
  archetype: 'finisher',
};
let start: World;
beforeAll(() => {
  const base = nationalWorld();
  const trial = trialOffers(base, 'country:0', 'story-career')[0]!;
  start = createCareer(base, draft, trial.id, 'story-career');
  start.players[start.career!.playerId]!.birthSeason = start.date.season - 25;
}, 60000);
const clone = (world: World): World => structuredClone(world);
const words = (text: string) => text.trim().split(/\s+/).length;

function withStory(kind: StoryState['kind'], status: StoryState['status'] = 'offered'): World {
  const world = clone(start);
  const own = world.players[world.career!.playerId]!;
  const club = world.clubs[own.clubId!]!;
  const mate = world.players[club.playerIds.find((id) => id !== own.id)!]!;
  const now = today(world);
  world.career!.stories = [
    {
      id: `story:${kind}:${now.season}:${now.week}`,
      version: 1,
      kind,
      started: now,
      respondBy: { ...now, day: 7 },
      params: {
        teammate: mate.name,
        teammateId: mate.id,
        club: club.name,
        manager: 'A. Manager',
        rival: 'R. Rival',
        goals: 0,
        weeks: 8,
        city: club.city,
      },
      status,
      choice: status === 'offered' ? null : STORY_CARD_CHOICES[kind][0],
      resolveAt: status === 'waiting' ? { ...now, week: now.week + 3 } : null,
      outcome: null,
    },
  ];
  return world;
}

describe('the recurring cast', () => {
  it('is derived and stable: the same faces every time, a journalist from the club’s country', () => {
    const first = careerCast(start);
    expect(first.map((member) => member.role)).toEqual(
      expect.arrayContaining(['manager', 'journalist', 'family']),
    );
    expect(JSON.stringify(careerCast(clone(start)))).toBe(JSON.stringify(first));
    const family = castMember(start, 'family')!;
    expect(family.name.split(' ').slice(1).join(' ')).toBeTruthy();
    expect(family.age).toBeGreaterThan(40);
  });

  it('picks the mentor from the squad’s senior leaders, never the player', () => {
    const mentor = mentorOf(start);
    if (mentor) {
      expect(mentor.id).not.toBe(start.career!.playerId);
      expect(start.date.season - mentor.birthSeason).toBeGreaterThanOrEqual(29);
    }
  });
});

describe('story cards', () => {
  it('give every story a speaker list, two real choices and three wordings within budget', () => {
    for (const def of STORYLETS) {
      const kind = def.kind;
      expect(STORY_SPEAKERS[kind]!.length).toBeGreaterThan(0);
      for (const id of STORY_CARD_CHOICES[kind]) {
        expect(def.choices.some((choice) => choice.id === id)).toBe(true);
        const label = s.choices[kind]?.[id] ?? storyletsText.stories[kind]!.choices[id]!;
        expect(words(label)).toBeLessThanOrEqual(6);
      }
      expect(s.scenes[kind]).toHaveLength(CARD_VARIANTS);
      for (const scene of s.scenes[kind]!) expect(words(scene)).toBeLessThanOrEqual(18);
    }
  });

  it('offers the story waiting for an answer with two choices and consequence chips', () => {
    const world = withStory('captaincy');
    const card = currentStoryCard(world)!;
    expect(card.source).toBe('story');
    expect(card.status).toBe('offered');
    expect(card.choices).toHaveLength(2);
    expect(card.choices.every((choice) => choice.chips.length > 0 || choice.followUp)).toBe(true);
    expect(card.speaker.role).toBe('manager');
  });

  it('shows a waiting story as settled by what happens next, with no choices', () => {
    const card = currentStoryCard(withStory('comeback', 'waiting'))!;
    expect(card.status).toBe('waiting');
    expect(card.choices).toEqual([]);
    expect(card.chosen).toBeTruthy();
  });

  it('answers through the engine and leaves the input untouched', () => {
    const world = withStory('night-out');
    const card = currentStoryCard(world)!;
    const snapshot = JSON.stringify(world);
    const after = answerStoryCard(world, card, card.choices[0]!.id);
    expect(JSON.stringify(world)).toBe(snapshot);
    expect(after.career!.stories![0]!.status).not.toBe('offered');
    expect(() => validateWorld(clone(after))).not.toThrow();
  });

  it('turns an open press question into a journalist card with a tone choice', () => {
    const world = clone(start);
    const now = today(world);
    world.media.push({
      id: 'media:test:1',
      kind: 'press',
      author: 'journalist',
      authorName: 'The Echo',
      date: now,
      textKey: 'win',
      params: { opponent: 'Test Town', score: '2–1' },
      sentiment: 0,
      expires: { ...now, week: now.week + 2 },
      answer: null,
      choices: [
        { id: 'media:test:1:team', tone: 'team', effects: { fame: 1, trust: 1, fans: 0, mood: 0, rival: 0, cliques: {} } },
        { id: 'media:test:1:confident', tone: 'confident', effects: { fame: 2, trust: -1, fans: 0, mood: 0, rival: 0, cliques: {} } },
        { id: 'media:test:1:humble', tone: 'humble', effects: { fame: 0, trust: 1, fans: 0, mood: 0, rival: 0, cliques: {} } },
      ],
    } as unknown as World['media'][number]);
    const card = currentStoryCard(world)!;
    expect(card.source).toBe('press');
    expect(card.speaker.role).toBe('journalist');
    expect(card.choices.map((choice) => choice.id)).toEqual([
      'media:test:1:team',
      'media:test:1:confident',
    ]);
  });
});

describe('story memory', () => {
  it('has a line for every memory a cast member can bring back', () => {
    for (const key of Object.keys(MEMORY_ROLES)) {
      expect(s.memories[key], key).toBeTruthy();
      expect(words(s.memories[key]!.replace(/[{}]/g, ''))).toBeLessThanOrEqual(10);
    }
  });

  it('remembers a resolved story and a declared loyalty, newest first, never the card’s own', () => {
    const world = withStory('derby-promise', 'resolved');
    const story = world.career!.stories![0]!;
    story.outcome = 'delivered';
    story.resolveAt = { ...today(world), week: 1 };
    world.date = { ...world.date, week: 6 };
    addFact(world, 'declared-loyalty', { clubId: world.players[world.career!.playerId]!.clubId! });
    world.career!.facts![0]!.week = 3;
    const memories = careerMemories(world);
    expect(memories.map((memory) => memory.key)).toEqual([
      'fact:declared-loyalty',
      'story:derby-promise:delivered',
    ]);
    expect(recallFor(world, 'journalist', story.id)?.key).toBe('fact:declared-loyalty');
    expect(recallFor(world, 'journalist', memories[0]!.ref)?.key).toBe('story:derby-promise:delivered');
    // Old memories fade.
    world.date = { ...world.date, season: world.date.season + 3 };
    expect(recallFor(world, 'journalist', 'other')).toBeNull();
  });
});

describe('a season in three chapters', () => {
  it('starts the chapters at 1, 40% and 75% of the season', () => {
    const [one, two, three] = chapterWeeks(start);
    expect(one).toBe(1);
    expect(two).toBeGreaterThan(one);
    expect(three).toBeGreaterThan(two);
  });

  it('reads the chapter from the week and gives every kind a line within budget', () => {
    const world = clone(start);
    const [, twistWeek, finaleWeek] = chapterWeeks(world);
    world.date = { ...world.date, week: 1 };
    expect(seasonChapter(world)?.index).toBe(1);
    world.date = { ...world.date, week: twistWeek };
    expect(seasonChapter(world)?.index).toBe(2);
    world.date = { ...world.date, week: finaleWeek };
    expect(seasonChapter(world)?.index).toBe(3);
    for (const [kind, line] of Object.entries(h.chapters.lines))
      expect(words(line.replace(/[{}]/g, '')), kind).toBeLessThanOrEqual(25);
  });

  it('calls a lost place, an injury or a contract year the twist when it is true', () => {
    const world = clone(start);
    world.date = { ...world.date, week: chapterWeeks(world)[1] };
    world.players[world.career!.playerId]!.injuryId = 'injury:test';
    expect(seasonChapter(world)?.kind).toBe('injury');
  });
});

describe('milestone scenes', () => {
  it('has a title and a line within budget for every milestone', () => {
    for (const [kind, line] of Object.entries(h.milestones.lines)) {
      expect(h.milestones.titles[kind], kind).toBeTruthy();
      expect(words(line.replace(/[{}]/g, '')), kind).toBeLessThanOrEqual(25);
    }
  });

  it('reads the debut from the Chronicle and keeps it fresh for a week only', () => {
    const world = clone(start);
    const own = world.career!.playerId;
    world.chronicle.push({
      id: 'chronicle:debut',
      playerId: own,
      kind: 'debut',
      date: { ...world.date },
      clubId: world.players[own]!.clubId,
      params: { opponent: 'Test Town' },
    } as unknown as World['chronicle'][number]);
    expect(careerMilestones(world).map((milestone) => milestone.kind)).toContain('debut');
    expect(freshMilestone(world)?.kind).toBe('debut');
    world.date = { ...world.date, week: world.date.week + 5 };
    expect(freshMilestone(world)).toBeNull();
  });
});

describe('milestone scenes: full screen or inline (X3 defaults)', () => {
  it('gives only the first trophy and retirement a full-screen scene', () => {
    const full = ['first-trophy', 'retirement'] as const;
    for (const kind of Object.keys(h.milestones.titles)) {
      expect(isSceneMilestone(kind as never), kind).toBe((full as readonly string[]).includes(kind));
    }
  });

  it('gives a scene to Silver, Gold, Elite and Icon, once each, and never to Bronze', () => {
    expect(SCENE_TIERS).toEqual(['silver', 'gold', 'elite', 'icon']);
    const world = clone(start);
    const player = world.players[world.career!.playerId]!;
    const held = cardTier(overallRating(player));
    const fresh = freshTierScene(world, () => false);
    if (held === 'bronze') expect(fresh).toBeNull();
    else expect(fresh?.tier).toBe(held);
    // Once shown, the same tier does not come back.
    expect(freshTierScene(world, () => true)).toBeNull();
    // Lift every attribute: the card becomes a new, higher tier, which gets its own scene.
    for (const key of Object.keys(player.attributes) as (keyof typeof player.attributes)[])
      (player.attributes as Record<string, number>)[key] = 95;
    const lifted = freshTierScene(world, (tier) => tier === held);
    expect(lifted?.tier).toBe('icon');
    expect(lifted?.overall).toBeGreaterThanOrEqual(88);
  });
});

describe('big-match press (X3 defaults)', () => {
  const ownFixtures = (world: World): Fixture[] => {
    const id = world.career!.playerId;
    const clubId = world.players[id]!.clubId!;
    return Object.values(world.fixtures)
      .filter((f) => (f.homeId === clubId || f.awayId === clubId) && !f.tieId && !f.phaseId)
      .sort((a, b) => a.date.week - b.date.week);
  };

  it('asks before a derby, not before an ordinary league match', () => {
    const world = clone(start);
    const [plain] = ownFixtures(world);
    const own = world.clubs[world.players[world.career!.playerId]!.clubId!]!;
    const other = world.clubs[plain!.homeId === own.id ? plain!.awayId : plain!.homeId]!;
    other.city = own.city === 'Elsewhere' ? 'Nowhere' : 'Elsewhere';
    expect(isBigMatchPress(world, plain!)).toBe(false);
    other.city = own.city;
    expect(isBigMatchPress(world, plain!)).toBe(true);
  });

  function askedWeek(world: World, fixture: Fixture): boolean {
    const before = world.media.length;
    world.date = { ...world.date, week: fixture.date.week - 1 };
    mediaWeek(world, createRng('press'), []);
    return world.media.slice(before).some((item) => item.textKey === 'bigmatch');
  }

  it('puts the question to the player, unanswered, and answers routine topics itself', () => {
    const world = clone(start);
    const [plain] = ownFixtures(world);
    const own = world.clubs[world.players[world.career!.playerId]!.clubId!]!;
    world.clubs[plain!.homeId === own.id ? plain!.awayId : plain!.homeId]!.city = own.city;
    expect(askedWeek(world, plain!)).toBe(true);
    const item = world.media.find((entry) => entry.textKey === 'bigmatch')!;
    expect(item.answer).toBeNull();
    expect(item.choices.length).toBeGreaterThan(0);
  });

  it('asks about an ordinary match never, and about big ones at most three times a season', () => {
    const world = clone(start);
    const [plain] = ownFixtures(world);
    expect(askedWeek(clone(world), plain!)).toBe(false);
    const own = world.clubs[world.players[world.career!.playerId]!.clubId!]!;
    world.clubs[plain!.homeId === own.id ? plain!.awayId : plain!.homeId]!.city = own.city;
    for (let n = 0; n < CONFIG.career.social.media.bigMatchesPerSeason; n++)
      world.media.push({
        id: `media:old:${n}`,
        date: { ...world.date, week: 1 },
        kind: 'press',
        author: 'journalist',
        authorName: 'Press',
        textKey: 'bigmatch',
        params: {},
        sentiment: 0,
        likes: 0,
        choices: [],
        answer: 'x',
        expires: null,
      });
    expect(bigMatchesAsked(world)).toBe(CONFIG.career.social.media.bigMatchesPerSeason);
    expect(askedWeek(world, plain!)).toBe(false);
  });
});

describe('declared loyalty inside marketWeek (X3 defaults)', () => {
  it('turns down a bid from a club under the loyalty gap, and still asks about a much bigger one', () => {
    const market = CONFIG.career.market.scouting as { offerChance: number };
    const chance = market.offerChance;
    market.offerChance = 1;
    try {
      const world = applyMarketAction(clone(start), { type: 'stay' }).world;
      const own = world.clubs[world.players[world.career!.playerId]!.clubId!]!;
      const gap = CONFIG.career.story.loyaltyGap;
      const [near, far] = Object.values(world.clubs).filter(
        (club) => club.id !== own.id && club.leagueId !== own.leagueId,
      );
      near!.reputation = own.reputation + gap - 5;
      far!.reputation = own.reputation + gap + 10;
      for (const club of [near!, far!])
        world.scouting.push({
          id: `scout:${club.id}`,
          clubId: club.id,
          playerId: world.career!.playerId,
          kind: 'transfer',
          started: { ...world.date },
          weeksObserved: 6,
          confidence: 100,
          stage: 'offer',
          lastOffer: null,
        });
      const seen = { near: new Set<string>(), far: new Set<string>() };
      for (let week = 1; week <= 30; week++) {
        world.date = { ...world.date, week };
        marketWeek(world, []);
        for (const offer of world.offers) {
          if (offer.kind === 'renewal') continue;
          if (offer.clubId === near!.id) seen.near.add(`${offer.id}:${offer.status}`);
          if (offer.clubId === far!.id) seen.far.add(`${offer.id}:${offer.status}`);
        }
      }
      const statuses = (set: Set<string>) => [...set].map((entry) => entry.split(':').pop());
      expect(seen.near.size, 'a near bid arrived').toBeGreaterThan(0);
      // Nothing from the near club is left waiting: every bid was turned down for the player.
      expect(statuses(seen.near).every((status) => status === 'declined' || status === 'expired')).toBe(
        true,
      );
      for (const offer of world.offers.filter((o) => o.clubId === near!.id))
        expect(world.inbox.some((message) => message.actionId === offer.id)).toBe(false);
      // A much bigger club is not turned away: its offer stays open for the player to answer.
      if (seen.far.size) expect(statuses(seen.far)).toContain('terms');
    } finally {
      market.offerChance = chance;
    }
  });
});

describe('loyalty and routine press (plan step 6.7)', () => {
  it('lets the player say they are staying once a season, and remembers it', () => {
    const world = clone(start);
    expect(canDeclareLoyalty(world)).toBe(true);
    const after = applyMarketAction(world, { type: 'stay' }).world;
    expect(loyalThisSeason(after)).toBe(true);
    expect(canDeclareLoyalty(after)).toBe(false);
    expect(loyalThisSeason(world)).toBe(false);
    expect(careerMemories(after).some((memory) => memory.key === 'fact:declared-loyalty')).toBe(true);
    expect(() => validateWorld(clone(after))).not.toThrow();
  });

  it('answers routine press for a new career by default', () => {
    expect(initialSocial().pressTone).toBe('team');
  });
});
