// Small helpers both flows share: a guard against a double tap crossing into the next screen, and keyboard and focus
// behaviour the web preview needs. On iOS the system already does the last two, so those do nothing there.
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { Platform, type GestureResponderEvent, type View } from 'react-native';
import { calm } from './tokens';

type Spot = Readonly<{ x: number; y: number }> | null;
let pressed: Spot = null;
/** Every control says where it was pressed, so the second half of a double tap can be told from a new tap somewhere else. */
export const notePress = (event?: GestureResponderEvent) => {
  const at = event?.nativeEvent;
  pressed = at && typeof at.pageX === 'number' ? { x: at.pageX, y: at.pageY } : null;
};
/** Two presses without a place, from a key, count as the same place. */
const near = (one: Spot, other: Spot) => (one && other ? Math.hypot(one.x - other.x, one.y - other.y) <= calm.doubleTapReach : one === other);

/**
 * Wraps a screen's actions so the second half of a double tap on the screen before can't press what now stands in the same place.
 * `screen` names what is showing. A tap anywhere else works at once, and the first screen is never held.
 */
export function useFreshPress(screen: string) {
  const seen = useRef<{ screen: string; since: number; at: Spot }>({ screen, since: 0, at: null });
  useEffect(() => {
    if (seen.current.screen !== screen) seen.current = { screen, since: Date.now(), at: pressed };
  }, [screen]);
  return useCallback(<A extends unknown[]>(action: (...args: A) => void) => (...args: A) => {
    if (Date.now() - seen.current.since >= calm.doubleTapMs || !near(pressed, seen.current.at)) action(...args);
  }, []);
}

const element = (ref: RefObject<View | null>) => (Platform.OS === 'web' ? (ref.current as unknown as HTMLElement | null) : null);

let undoneAt = 0;
let undoneSpot: Spot = null;
/** Called when Undo is pressed, so the control that comes back can be given the keyboard. */
export const noteUndone = () => { undoneAt = Date.now(); undoneSpot = pressed; };
/** The press now under way is the second half of a double tap on Undo. */
export const echoesUndo = () => Date.now() - undoneAt < calm.doubleTapMs && near(pressed, undoneSpot);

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
