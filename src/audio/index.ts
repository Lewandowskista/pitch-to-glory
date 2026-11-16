import type { AudioSettings } from '../model/domain';
import type { SoundName } from './synth';

/**
 * The game's audio facade. Browsers only allow audio after a user gesture (AGENTS.md §3), so
 * nothing loads until `unlock` runs on the first interaction; Howler and the synthesiser
 * then load as their own chunk, outside the initial bundle. Calls made earlier are dropped,
 * except the crowd level, which is applied once audio is ready.
 */
export type { SoundName };
type Player = typeof import('./player');
let player: Player | null = null;
let loading: Promise<Player> | null = null;
let settings: AudioSettings | null = null;
let crowdLevel: number | null = null;
let warm: SoundName[] = [];
let musicAsked = false;

/** After the next paint, then when the page is idle (at most 600 ms later). */
function whenQuiet(): Promise<void> {
  if (typeof requestAnimationFrame !== 'function') return Promise.resolve();
  return new Promise((resolve) =>
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (typeof requestIdleCallback === 'function')
          requestIdleCallback(() => resolve(), { timeout: 600 });
        else resolve();
      }, 0),
    ),
  );
}

export const audio = {
  configure(next: AudioSettings): void {
    settings = next;
    player?.configure(next);
  },
  /** Call from a user gesture. Safe to call repeatedly; never rejects (a failed load retries). */
  async unlock(): Promise<void> {
    if (player) {
      player.unlock();
      return;
    }
    if (typeof window === 'undefined') return;
    if (loading) {
      await loading.catch(() => undefined);
      return;
    }
    loading = import('./player')
      // Starting the audio engine is a long task on a slow phone (about 180 ms at 4x): it
      // waits until the tap that unlocked it has painted and the page is idle (X5a).
      .then((loaded) => whenQuiet().then(() => loaded))
      .then((loaded) => {
        player = loaded;
        void loaded.prepare(['tap', 'tick', 'toggle', 'confirm', ...warm]);
        if (musicAsked) loaded.allowMusic();
        if (settings) loaded.configure(settings);
        loaded.unlock();
        if (crowdLevel !== null) loaded.crowd(crowdLevel);
        return loaded;
      });
    await loading.catch(() => {
      loading = null;
    });
  },
  get ready(): boolean {
    return player !== null;
  },
  /** On a data saver, the music downloads only once the player asks (Settings). */
  allowMusic(): void {
    musicAsked = true;
    player?.allowMusic();
  },
  get musicAllowed(): boolean {
    return musicAsked;
  },
  /**
   * Render sounds ahead of need, such as the match sounds when the match screen opens. Never
   * rejects: a sound that fails to render is simply not played.
   */
  async prepare(names: SoundName[]): Promise<void> {
    if (player) await player.prepare(names);
    else warm = [...new Set([...warm, ...names])];
  },
  /**
   * Play a sound effect. Interface cues for the match and other screens: `tick` (a decision or
   * a tap, throttled), `success` and `failure` (an outcome's sting), `swell` (the crowd rising
   * before a chance, on the crowd volume), plus `levelUp`, `reward`, `net`, `roar`... Silent
   * until the first gesture, and while muted.
   */
  play(name: SoundName): void {
    player?.play(name);
  },
  async preview(name: SoundName): Promise<void> {
    await audio.unlock();
    await player?.preview(name);
  },
  crowd(level: number | null): void {
    crowdLevel = level;
    player?.crowd(level);
  },
};
