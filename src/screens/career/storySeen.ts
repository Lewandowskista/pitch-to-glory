import type { World } from '../../model/domain';
import { platform } from '../../platform';

/**
 * Chapter cards and milestone scenes already shown on this device (X3), so each appears once.
 * Keys are scoped to the career (its world seed and player); the newest 60 are kept. Storage
 * that is blocked or full only means a card may be shown again.
 */
const LIMIT = 60;
const careerKey = (world: World) => `${world.seed}:${world.career?.playerId ?? ''}`;

function read(): string[] {
  try {
    const value: unknown = JSON.parse(platform.readRecord('story-seen') ?? '[]');
    return Array.isArray(value) ? value.filter((key) => typeof key === 'string') : [];
  } catch {
    return [];
  }
}

export function storySeen(world: World, key: string): boolean {
  return read().includes(`${careerKey(world)}:${key}`);
}

export function markStorySeen(world: World, key: string): void {
  const full = `${careerKey(world)}:${key}`;
  const seen = read().filter((entry) => entry !== full);
  seen.push(full);
  platform.writeRecord('story-seen', JSON.stringify(seen.slice(-LIMIT)));
}
