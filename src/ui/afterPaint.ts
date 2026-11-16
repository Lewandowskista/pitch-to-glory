/**
 * Run `callback` once the browser has painted the current frame, so a tap's own feedback (its
 * press state, a busy label) shows before heavy work starts: input-to-paint stays within
 * 100 ms however long the work takes. Where frames are not available, after the current task.
 */
export function afterNextPaint(callback: () => void): void {
  if (typeof requestAnimationFrame !== 'function') {
    setTimeout(callback, 0);
    return;
  }
  requestAnimationFrame(() => setTimeout(callback, 0));
}
