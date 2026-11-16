import { nextCareerFixture, pendingCareerFixture } from '../../engine/career/fixtures';
import type { Fixture, World } from '../../model/domain';

/**
 * The career's pending and next fixtures, worked out once per world object. Both scan every
 * fixture in the world (and the pending one checks the squad for each candidate), and the hub
 * asks several times a render, on every render while a week simulates. Safe in the UI only:
 * a world the UI holds is never changed in place (every action copies what it changes, and
 * the worker's results arrive as new objects), so a world object always has the same answer.
 * Engine code, which may advance a world in place, calls the engine functions directly.
 */
const pending = new WeakMap<World, Fixture | null>();
const next = new WeakMap<World, Fixture | null>();

export function pendingFixtureOf(world: World): Fixture | null {
  if (!pending.has(world)) pending.set(world, pendingCareerFixture(world));
  return pending.get(world)!;
}
export function nextFixtureOf(world: World): Fixture | null {
  if (!next.has(world)) next.set(world, nextCareerFixture(world));
  return next.get(world)!;
}
