/**
 * Shots that do not go in (engine match-22, release 1.0 step 5.3). A miss outside the player's
 * own choices is settled by `missedShot` (commentary.ts, step 5.5): its line names how, the pitch
 * draws it, and here it becomes the shot's result and, off the woodwork, a statistic. The
 * player's own missed shot keeps the ending its commentary line names unless it hits the
 * woodwork, drawn here on its own stream.
 */
import type { MatchEvent, ShotResult } from '../../model/domain';
import { createRng } from '../rng';
import { rules22, type MatchSession } from './types';
import { MATCH_CONFIG as C } from './tuning';
import type { MissedShot } from './commentary';
import type { ShotVisual } from './motion';
import { line } from './events';

/** The background's shot → goal conversion: match-22 shoots more for the same goals. */
export const backgroundConversion = (session: MatchSession): number =>
  rules22(session.setup) ? C.shots22.conversion : C.shotConversion;

const RESULTS: Record<MissedShot, ShotResult> = {
  held: 'saved',
  parried: 'saved',
  wide: 'off-target',
  over: 'off-target',
  blocked: 'blocked',
  woodwork: 'woodwork',
};

/** Record how a missed shot ended (match-22), counting the woodwork. */
export function settleMiss(session: MatchSession, shot: MatchEvent, missed: MissedShot): void {
  shot.shotResult = RESULTS[missed];
  if (missed !== 'woodwork') return;
  const stats = session.state.stats;
  const [home, away] = stats.woodwork ?? [0, 0];
  stats.woodwork = shot.teamId === session.setup.home.id ? [home + 1, away] : [home, away + 1];
}

/**
 * The player's own missed shot (match-22): off the woodwork with `shots22.woodwork`, on the
 * shot's own stream; its line then says so and the pitch draws it.
 */
export function ownMiss(session: MatchSession, shot: MatchEvent): void {
  if (!rules22(session.setup)) return;
  if (createRng(`${session.setup.seed}:woodwork:${shot.id}`).next() >= C.shots22.woodwork) return;
  const side = shot.teamId === session.setup.home.id ? 0 : 1;
  shot.commentaryKey = line(session, 'match.commentary.attempt-woodwork', side);
  settleMiss(session, shot, 'woodwork');
}

/**
 * Failed shots look like their commentary line (variant index → visual; null = seeded). Variants
 * from the fourth on exist only in match-22 (release 1.0, step 5.5).
 */
export const FAILED_SHOTS: Record<string, readonly (ShotVisual | null)[]> = {
  shot: ['catch', 'block', 'wide', 'parry', 'catch', 'wide', 'block', 'over'],
  placed: ['wide', 'parry', 'wide', 'catch', 'wide', 'parry', 'over', 'catch'],
  long: ['over', 'catch', 'block'],
  header: ['over', 'catch', 'wide'],
  attempt: [null, 'catch', null],
  penalty: ['parry', 'wide', 'over'],
  'free-kick': ['over', 'catch', 'wide'],
};
/** A missed shot's line in match-22 names how it was missed (`missedShot`): drawn so. */
export const MISSED_SHOTS: Record<string, ShotVisual> = {
  'attempt-held': 'catch',
  'attempt-held-late': 'catch',
  'attempt-parried': 'parry',
  'attempt-wide': 'wide',
  'attempt-wide-late': 'wide',
  'attempt-over': 'over',
  'attempt-blocked': 'block',
  // Off the post or bar (release 1.0, step 5.3), the player's own shots included.
  'attempt-woodwork': 'woodwork',
};

/**
 * How a shot that did not go in ended, as the clip draws it (the line's variant, else the
 * result recorded on the event); null where the engine leaves it to the clip's own draw.
 */
export function shotEnding(shot: MatchEvent): ShotVisual | null {
  const parts = shot.commentaryKey.split('.');
  const listed =
    FAILED_SHOTS[parts[2] ?? '']?.[Number(parts[parts.length - 1])] ?? MISSED_SHOTS[parts[2] ?? ''];
  if (listed) return listed;
  switch (shot.shotResult) {
    case 'saved':
      return 'catch';
    case 'blocked':
      return 'block';
    case 'woodwork':
      return 'woodwork';
    case 'off-target':
      return 'wide';
    default:
      return null;
  }
}
