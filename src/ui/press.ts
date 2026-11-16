/**
 * Press feedback for every tappable element (docs/UI-KIT.md, "Motion"). `:active` alone is
 * unreliable on touch screens (iOS Safari applies it late or not at all), so a pointerdown
 * marks the element `data-press="down"` and base.css scales it within one frame; release
 * springs back (`data-press="up"`, cleared after the spring). Space and Enter press it from the
 * keyboard too. Targets wider than 240px get `data-press-wide` and sink less. Opt out with
 * `data-press="none"` on the element or an ancestor; disabled controls never press.
 */
const PRESSABLE =
  'button,a[href],summary,[role=button],[role=tab],[role=radio],[role=switch],[role=option],label:has([type=radio],[type=checkbox])';
const PLAIN = 'button,a[href],summary,[role=button],[role=tab],[role=radio]';

function pressable(target: EventTarget | null): HTMLElement | null {
  // Typing and sliding are not presses.
  if (
    !(target instanceof Element) ||
    target.matches('textarea,select,input:not([type=radio],[type=checkbox])')
  )
    return null;
  let element: Element | null;
  try {
    element = target.closest(PRESSABLE);
  } catch {
    // No :has() in this browser: the plain controls still press.
    element = target.closest(PLAIN);
  }
  return element instanceof HTMLElement &&
    !element.closest('[data-press=none]') &&
    !element.matches(':disabled,[aria-disabled=true]') &&
    !(element.tagName === 'LABEL' && element.querySelector('input:disabled'))
    ? element
    : null;
}

/** Install the listeners on the document; returns the uninstaller. */
export function installPressFeedback(): () => void {
  let pressed: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const release = () => {
    const element = pressed;
    pressed = null;
    if (!element) return;
    element.dataset.press = 'up';
    clearTimeout(timer);
    // After the release spring the element goes back to its own transitions.
    timer = setTimeout(() => {
      if (element.dataset.press !== 'up') return;
      delete element.dataset.press;
      delete element.dataset.pressWide;
    }, 200);
  };
  const press = (element: HTMLElement | null) => {
    if (!element) return;
    if (pressed !== element) release();
    pressed = element;
    clearTimeout(timer);
    // Measured before marking, so the read never forces a second style pass.
    element.toggleAttribute('data-press-wide', element.offsetWidth > 240);
    element.dataset.press = 'down';
  };
  const down = (event: PointerEvent) => {
    if (event.button <= 0) press(pressable(event.target));
  };
  const key = (event: KeyboardEvent) => {
    const element = pressable(event.target);
    if (event.repeat || element !== document.activeElement) return;
    // Space presses buttons and choices; Enter presses buttons and links.
    if (
      event.key === ' '
        ? !element?.matches('a')
        : event.key === 'Enter' && !element?.matches('label,[role=radio],[role=switch]')
    )
      press(element);
  };
  const keyUp = (event: KeyboardEvent) => {
    if (event.key === ' ' || event.key === 'Enter') release();
  };
  const options = { capture: true, passive: true } as const;
  const listeners: [string, EventListener][] = [
    ['pointerdown', down as EventListener],
    ['pointerup', release],
    ['pointercancel', release],
    ['dragstart', release],
    ['keydown', key as EventListener],
    ['keyup', keyUp as EventListener],
  ];
  for (const [type, listener] of listeners) document.addEventListener(type, listener, options);
  window.addEventListener('blur', release);
  return () => {
    release();
    clearTimeout(timer);
    for (const [type, listener] of listeners) document.removeEventListener(type, listener, options);
    window.removeEventListener('blur', release);
  };
}
