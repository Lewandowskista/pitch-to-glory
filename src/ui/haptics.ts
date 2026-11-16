import { platform, type HapticKind, type PlatformAdapter } from '../platform';

/**
 * Haptics for the game (docs/UI-KIT.md, "Feel"): through the platform adapter, behind their
 * own device setting (on by default where the device can vibrate; the switch is hidden where
 * it cannot). Not tied to reduced motion. Screens call `haptic('success')`; match moments use
 * the same kinds (`goal`, `level-up`, `failure`...).
 */
export type { HapticKind };
type Feel = Pick<PlatformAdapter, 'haptic' | 'supportsHaptics' | 'readPreferences'>;

let enabled: boolean | null = null;
const listeners = new Set<() => void>();

/** Whether the device setting allows haptics (default on). */
export function hapticsEnabled(adapter: Feel = platform): boolean {
  if (enabled === null) {
    const stored = adapter.readPreferences('device') as { haptics?: unknown } | null;
    enabled = stored?.haptics !== false;
  }
  return enabled;
}

/** Turn haptics on or off for this device; remembered beside the other device preferences. */
export function setHapticsEnabled(next: boolean): void {
  enabled = next;
  const stored = platform.readPreferences('device');
  const base = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
  platform.writePreferences({ ...base, haptics: next }, 'device');
  for (const listener of listeners) listener();
}

/** For `useSyncExternalStore` in Settings. */
export function subscribeHaptics(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Play a haptic cue when the device can and the player allows it; otherwise nothing. */
export function haptic(kind: HapticKind, adapter: Feel = platform): void {
  if (!adapter.supportsHaptics() || !hapticsEnabled(adapter)) return;
  void adapter.haptic(kind).catch(() => {});
}

/** Tests only: forget the cached setting. */
export function resetHapticsForTest(): void {
  enabled = null;
}
