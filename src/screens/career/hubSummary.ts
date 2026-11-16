import { platform, type DeviceRecord } from '../../platform';

/**
 * The hub's cached summary, per save slot (X5a): what the hub's first card showed last time —
 * the next match and the action that starts it — kept on the device so a cold start shows it
 * at once, while the world worker still loads the save; the live hub replaces it when the world
 * arrives. "Cached summary first, then live" is the mechanism the rebuilt hub (X4) keeps.
 *
 * Kept honest by construction: the hub writes it from the world it shows, and the shell
 * forgets it whenever the world changes away from the hub (a match played, a week simulated
 * elsewhere), so a stored summary always matches the last world the hub showed. Its one live
 * action is a link to Matchday, which restores the save itself; anything that needs the world
 * waits for it.
 */
export interface HubSummary {
  v: 1;
  /** The page's description line ("Season 2026 · Week 2 of 46"). */
  description?: string;
  eyebrow: string;
  /** "Gateshead Town v Matlock Albion", or the card's own heading. */
  title: string;
  /** Date and venue. */
  detail?: string;
  player: { name: string; club?: string; level: number; overall: number };
  /** The first card's action: a link to Matchday works before the world arrives. */
  action: { label: string; match: boolean };
}

const SLOTS = new Set(['1', '2', '3']);
const key = (slot: string): DeviceRecord => `hub-summary-${slot}` as DeviceRecord;
const text = (value: unknown, max = 200): value is string =>
  typeof value === 'string' && value.length <= max;

function valid(value: unknown): value is HubSummary {
  if (!value || typeof value !== 'object') return false;
  const summary = value as Partial<HubSummary>;
  const player = summary.player;
  const action = summary.action;
  return (
    summary.v === 1 &&
    text(summary.eyebrow) &&
    text(summary.title) &&
    (summary.detail === undefined || text(summary.detail)) &&
    (summary.description === undefined || text(summary.description)) &&
    !!player &&
    text(player.name) &&
    (player.club === undefined || text(player.club)) &&
    Number.isFinite(player.level) &&
    Number.isFinite(player.overall) &&
    !!action &&
    text(action.label, 80) &&
    typeof action.match === 'boolean'
  );
}

/** The slot's summary, or null (none yet, another version, or unreadable). Never throws. */
export function readHubSummary(slot: string | null): HubSummary | null {
  if (!slot || !SLOTS.has(slot)) return null;
  try {
    const parsed: unknown = JSON.parse(platform.readRecord(key(slot)) ?? 'null');
    return valid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Remember what the hub shows for a slot; unchanged summaries are not written again. */
export function writeHubSummary(slot: string | null, summary: HubSummary): void {
  if (!slot || !SLOTS.has(slot)) return;
  const value = JSON.stringify(summary);
  if (platform.readRecord(key(slot)) !== value) platform.writeRecord(key(slot), value);
}

/** Forget a slot's summary (the world changed away from the hub, or the slot was replaced). */
export function forgetHubSummary(slot: string | number | null | undefined): void {
  if (slot === null || slot === undefined || !SLOTS.has(String(slot))) return;
  if (platform.readRecord(key(String(slot))) !== null)
    platform.writeRecord(key(String(slot)), null);
}
