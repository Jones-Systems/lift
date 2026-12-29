// Small helpers both flows share: a guard against a double tap crossing into the next screen, and keyboard and focus
// behaviour the web preview needs. On iOS the system already does the last two, so those do nothing there.
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { calm } from './tokens';

/**
 * Wraps a screen's main actions so the second half of a double tap on the screen before can't press them.
 * `screen` names what is showing; for a moment after it changes, a wrapped action does nothing. The first screen is never held.
 */
export function useFreshPress(screen: string) {
  const seen = useRef({ screen, since: 0 });
  useEffect(() => {
    if (seen.current.screen !== screen) seen.current = { screen, since: Date.now() };
  }, [screen]);
  return useCallback(<A extends unknown[]>(action: (...args: A) => void) => (...args: A) => {
    if (Date.now() - seen.current.since >= calm.doubleTapMs) action(...args);
  }, []);
}

const element = (ref: RefObject<View | null>) => (Platform.OS === 'web' ? (ref.current as unknown as HTMLElement | null) : null);

let undoneAt = 0;
/** Called when Undo is pressed, so the control that comes back can be given the keyboard. */
export const noteUndone = () => { undoneAt = Date.now(); };

/**
 * Put on a control that appears where another one was just used. If the keyboard's place went with that one, it carries on from here.
 * `after: 'undo'` is for controls that come back when a change is undone; they take it only then.
 */
export function useTakesOver(after: 'change' | 'undo' | false): RefObject<View | null> {
  const ref = useRef<View>(null);
  useEffect(() => {
    if (!after || (after === 'undo' && Date.now() - undoneAt > calm.doubleTapMs)) return;
    const own = element(ref);
    if (own && (!document.activeElement || document.activeElement === document.body)) own.focus({ preventScroll: true });
  }, [after]);
  return ref;
}

/** Put on a radio group: Space picks, the arrow keys move and pick, and the group is one stop for Tab. */
export function useChoiceKeys(): RefObject<View | null> {
  const ref = useRef<View>(null);
  // Every render, because the picked choice may have changed.
  useEffect(() => {
    const radios = Array.from(element(ref)?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
    const stop = radios.find((radio) => radio.getAttribute('aria-checked') === 'true') ?? radios[0];
    radios.forEach((radio) => { radio.tabIndex = radio === stop ? 0 : -1; });
  });
  useEffect(() => {
    const group = element(ref);
    if (!group) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const radios = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]'));
      const from = radios.indexOf(event.target as HTMLElement);
      if (from < 0) return;
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key] ?? 0;
      if (!step && event.key !== ' ') return;
      event.preventDefault();
      const next = radios[(from + step + radios.length) % radios.length];
      next.focus({ preventScroll: false });
      if (!event.repeat || step) next.click();
    };
    group.addEventListener('keydown', onKey);
    return () => group.removeEventListener('keydown', onKey);
  }, []);
  return ref;
}

/** Put on a screen's heading wrapper: when `screen` changes, reading and the keyboard carry on from the new heading. */
export function useHeadingFocus(screen: string): RefObject<View | null> {
  const ref = useRef<View>(null);
  const last = useRef(screen);
  useEffect(() => {
    if (last.current === screen) return;
    last.current = screen;
    const heading = element(ref);
    if (!heading) return;
    heading.tabIndex = -1;
    heading.style.outline = 'none';
    heading.focus({ preventScroll: true });
  }, [screen]);
  return ref;
}
