/**
 * The recurring cast (release 1.0, X3): the five people who speak to the player through the
 * career — the manager, a mentor (the senior leader in the squad), the agent, a named
 * journalist and a family member — plus the rival. Derived from the world, never stored: the
 * manager, agent and rival are the world's own; the mentor is read from the squad; the
 * journalist and the family member are generated from the seed, so they keep their names and
 * faces for as long as the situation lasts (the journalist covers the club's country, so a
 * move abroad brings a new one). A child of an earlier player has that parent as family.
 */
import type { Avatar, Id, Player, World } from '../../../model/domain';
import { CONFIG } from '../../config';
import { createRng } from '../../rng';
import { generateAvatar } from '../../assets/avatar';
import { personName } from '../../world/catalog';
import { nationalPersonName } from '../../world/names';

const C = CONFIG.career.story;

export type CastRole = 'manager' | 'mentor' | 'agent' | 'journalist' | 'family' | 'rival';
export interface CastMember {
  role: CastRole;
  name: string;
  avatar: Avatar;
  age: number;
  /** The club whose kit the portrait wears, if any. */
  clubId: Id | null;
  /** The world record behind the person (manager, player, agent or legacy), if any. */
  refId: Id | null;
  /** Family only: the parent the player followed into football. */
  legacy?: boolean;
}

/** A person's name from their country's pool, or the generic pool for a fictional world. */
function nameFor(world: World, countryId: string | undefined, seed: string): string {
  const rng = createRng(seed);
  const index = Number(countryId?.split(':')[1]);
  const national = countryId ? world.countries[countryId]?.counterpart : undefined;
  return national && Number.isInteger(index)
    ? nationalPersonName(rng, index)
    : personName(rng);
}
/** Everything after the first name: compound surnames stay whole. */
const surnameOf = (name: string) => name.split(/\s+/).slice(1).join(' ') || name;

/** The squad's most senior leader, who looks out for the player. */
export function mentorOf(world: World): Player | null {
  const own = world.players[world.career?.playerId ?? ''];
  const club = own?.clubId ? world.clubs[own.clubId] : undefined;
  if (!own || !club) return null;
  return (
    club.playerIds
      .map((id) => world.players[id])
      .filter(
        (mate): mate is Player =>
          Boolean(mate) &&
          mate!.id !== own.id &&
          !mate!.retired &&
          world.date.season - mate!.birthSeason >= C.mentorAge,
      )
      .sort(
        (a, b) =>
          b.attributes.leadership - a.attributes.leadership ||
          a.birthSeason - b.birthSeason ||
          (a.id < b.id ? -1 : 1),
      )[0] ?? null
  );
}

/** One member of the cast, or null when the career has no such person now. */
export function castMember(world: World, role: CastRole): CastMember | null {
  const career = world.career;
  const own = career ? world.players[career.playerId] : undefined;
  if (!career || !own) return null;
  const club = own.clubId ? world.clubs[own.clubId] : undefined;
  const age = (birthSeason: number) => world.date.season - birthSeason;
  switch (role) {
    case 'manager': {
      const manager = club ? world.managers[club.managerId] : undefined;
      return manager
        ? {
            role,
            name: manager.name,
            avatar: manager.avatar,
            age: manager.age,
            clubId: club!.id,
            refId: manager.id,
          }
        : null;
    }
    case 'mentor': {
      const mate = mentorOf(world);
      return mate
        ? {
            role,
            name: mate.name,
            avatar: mate.avatar,
            age: age(mate.birthSeason),
            clubId: mate.clubId,
            refId: mate.id,
          }
        : null;
    }
    case 'agent': {
      const agent = career.market.agentId ? world.agents[career.market.agentId] : undefined;
      return agent
        ? { role, name: agent.name, avatar: agent.avatar, age: 45, clubId: null, refId: agent.id }
        : null;
    }
    case 'journalist': {
      const countryId = club?.countryId ?? own.nationalityId;
      const seed = `${world.seed}:cast:journalist:${career.playerId}:${countryId}`;
      return {
        role,
        name: nameFor(world, countryId, seed),
        avatar: generateAvatar(createRng(`${seed}:face`)),
        age: C.journalistAge,
        clubId: null,
        refId: null,
      };
    }
    case 'family': {
      const parent = world.legacies.find((entry) => entry.id === career.honours.parentLegacyId);
      if (parent)
        return {
          role,
          name: parent.name,
          avatar: parent.avatar,
          age: parent.age + Math.max(0, world.date.season - parent.retiredAt.season),
          clubId: null,
          refId: parent.id,
          legacy: true,
        };
      const seed = `${world.seed}:cast:family:${career.playerId}`;
      const first = nameFor(world, own.nationalityId, seed).split(/\s+/)[0]!;
      return {
        role,
        name: `${first} ${surnameOf(own.name)}`,
        avatar: { ...generateAvatar(createRng(`${seed}:face`)), skin: own.avatar.skin },
        age: age(own.birthSeason) + C.familyAgeGap,
        clubId: null,
        refId: null,
      };
    }
    case 'rival': {
      const rivalry = world.rivalries.find((entry) => entry.careerPlayerId === career.playerId);
      const rival = rivalry ? world.players[rivalry.rivalPlayerId] : undefined;
      return rival && !rival.retired
        ? {
            role,
            name: rival.name,
            avatar: rival.avatar,
            age: age(rival.birthSeason),
            clubId: rival.clubId,
            refId: rival.id,
          }
        : null;
    }
  }
}

export const CAST_ROLES: readonly CastRole[] = [
  'manager',
  'mentor',
  'agent',
  'journalist',
  'family',
  'rival',
];
/** The cast as it stands: everyone the career has now, in a stable order. */
export function careerCast(world: World): CastMember[] {
  return CAST_ROLES.map((role) => castMember(world, role)).filter(
    (member): member is CastMember => member !== null,
  );
}
