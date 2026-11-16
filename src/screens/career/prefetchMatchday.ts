import { platform } from '../../platform';
import { afterLoadAndIdle } from '../../ui/serviceWorker';

let started = false;
/**
 * While the hub is idle, fetch and prepare Matchday's code and then the pitch renderer (Pixi),
 * so Play matchday opens without a download (X5a; redesign §5). Once per page, after load and
 * when the browser is idle; never on a data saver. Watch highlights plays the same clips, so the
 * pitch is fetched in either match mode.
 * Returns a cancel for an unmounted hub (a started fetch simply completes).
 */
export function prefetchMatchday(): () => void {
  if (started || platform.prefersReducedData()) return () => {};
  let cancelNext = () => {};
  const cancel = afterLoadAndIdle(() => {
    started = true;
    void import('../Match')
      .then(() => import('../MatchBody'))
      .then(() => {
        cancelNext = afterLoadAndIdle(() => void import('../match/reel/clipScene').catch(() => {}));
      })
      // A failed prefetch costs nothing: the page loads its code again when opened.
      .catch(() => {});
  }, 4000);
  return () => {
    cancel();
    cancelNext();
  };
}
