import { createContext, useContext, useEffect, useRef, type RefObject } from 'react';
import { Platform, type View } from 'react-native';

const onWeb = Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function';
const reachable = 'button,input,textarea,a[href],[tabindex]:not([tabindex="-1"])';

type Step = { count: number; back: () => void };
/** Steps inside the current screen that Back takes first: an open sheet, a page of setup, an unsaved edit. The last one goes first. */
const steps: Step[] = [];
let changed = () => {};

/** Whether the layer around this part of the page can be seen. Hidden layers take no Back presses. */
export const Shown = createContext(true);

/** Tells Back how many steps this part of the screen can go back by itself, and how to go back one. */
export function useBackStep(count: number, back: () => void) {
  const shown = useContext(Shown);
  const step = useRef<Step>({ count: 0, back }).current;
  step.count = shown ? count : 0;
  step.back = back;
  useEffect(() => {
    steps.push(step);
    return () => { steps.splice(steps.indexOf(step), 1); changed(); };
  }, [step]);
  useEffect(() => { changed(); }, [step.count]);
}

/**
 * In a browser, Back goes one step back inside the app before it leaves the page. The browser keeps one entry for each
 * step, added when a tap opens it. `depth` counts the screens behind this one.
 */
export function useBrowserBack(depth: number, back: () => void) {
  const latest = useRef({ depth, back });
  latest.current = { depth, back };
  useEffect(() => {
    if (!onWeb || !window.history) return;
    let kept = 0, waiting = false;
    const wanted = () => latest.current.depth + steps.reduce((sum, step) => sum + step.count, 0);
    changed = () => {
      if (waiting) return;
      waiting = true;
      // Closing one part and opening the next counts as one change.
      setTimeout(() => { waiting = false; while (kept < wanted()) { kept += 1; window.history.pushState({ pace: kept }, ''); } }, 0);
    };
    const popped = (event: PopStateEvent) => {
      const at = Number((event.state as { pace?: number } | null)?.pace ?? 0), forward = at > kept;
      kept = at;
      if (forward) return;
      // Entries left over from steps that were closed inside the app are passed over.
      if (wanted() <= at) { window.history.back(); return; }
      const step = steps.findLast(item => item.count > 0);
      if (step) step.back(); else latest.current.back();
      changed();
    };
    window.addEventListener('popstate', popped);
    changed();
    return () => { changed = () => {}; window.removeEventListener('popstate', popped); };
  }, []);
  useEffect(() => { changed(); }, [depth]);
}

/** After a key press opens a new screen, focus goes to its main button or its title instead of the top of the page. */
export function useKeyboardFocus(screen: string, main: readonly string[]) {
  const keys = useRef(false);
  useEffect(() => {
    if (!onWeb || typeof document === 'undefined') return;
    const key = () => { keys.current = true; }, pointer = () => { keys.current = false; };
    document.addEventListener('keydown', key, true);
    document.addEventListener('pointerdown', pointer, true);
    return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', pointer, true); };
  }, []);
  useEffect(() => {
    if (!onWeb || typeof document === 'undefined' || !keys.current) return;
    const settle = () => {
      const now = document.activeElement as HTMLElement | null;
      if (now && now !== document.body && now.offsetParent !== null) return;
      const seen = (list: Iterable<HTMLElement>) => [...list].find(item => item.offsetParent !== null);
      const next = seen(main.flatMap(id => [...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)])) ?? seen(document.querySelectorAll<HTMLElement>('h1,h2,[role="heading"]'));
      if (!next) return;
      if (next.tabIndex < 0) { next.tabIndex = -1; next.style.outline = 'none'; }
      next.focus({ preventScroll: true });
    };
    // Once as the screen arrives, and again in case the last one was still leaving.
    const timers = [60, 350].map(wait => setTimeout(settle, wait));
    return () => timers.forEach(clearTimeout);
    // Only a new screen moves focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
}

/** Keeps the keyboard inside an open sheet: focus moves in, Tab goes round, Escape closes, and focus returns afterwards. */
export function useSheetKeys(sheet: RefObject<View | null>, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useBackStep(1, close);
  useEffect(() => {
    if (!onWeb || typeof document === 'undefined') return;
    const box = sheet.current as unknown as HTMLElement | null;
    if (!box?.querySelectorAll) return;
    const from = document.activeElement as HTMLElement | null;
    const stops = () => [...box.querySelectorAll<HTMLElement>(reachable)].filter(item => item.offsetParent !== null && item.getAttribute('aria-disabled') !== 'true');
    // A field that asked for focus itself keeps it.
    if (!box.contains(from)) { box.tabIndex = -1; box.style.outline = 'none'; box.focus({ preventScroll: true }); }
    const press = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); latest.current(); return; }
      if (event.key !== 'Tab') return;
      const all = stops(), at = all.indexOf(document.activeElement as HTMLElement);
      if (!all.length) return;
      if (event.shiftKey ? at <= 0 : at === all.length - 1 || at < 0) { event.preventDefault(); all[event.shiftKey ? all.length - 1 : 0].focus(); }
    };
    document.addEventListener('keydown', press);
    return () => { document.removeEventListener('keydown', press); if (from?.isConnected && !box.contains(from)) from.focus({ preventScroll: true }); };
  }, [sheet]);
}
