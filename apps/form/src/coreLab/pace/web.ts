import { useEffect, useRef, type RefObject } from 'react';
import { Platform, type View } from 'react-native';

const onWeb = Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function';
const reachable = 'button,input,textarea,a[href],[tabindex]:not([tabindex="-1"])';

/** In a browser, Back goes to the last screen inside the app before it leaves the page. `deep` says there is one. */
export function useBrowserBack(deep: boolean, back: () => void) {
  const latest = useRef({ deep, back });
  latest.current = { deep, back };
  const kept = useRef(false);
  useEffect(() => {
    if (!onWeb || !window.history) return;
    const popped = () => {
      if (!kept.current) return;
      kept.current = false;
      // Nothing left to go back to here, so the press leaves as the person meant.
      if (latest.current.deep) latest.current.back(); else window.history.back();
    };
    window.addEventListener('popstate', popped);
    return () => window.removeEventListener('popstate', popped);
  }, []);
  // Runs after every screen change, so a second press works as well.
  useEffect(() => {
    if (!onWeb || !window.history || !deep || kept.current) return;
    window.history.pushState({ pace: true }, '');
    kept.current = true;
  });
}

/** Keeps the keyboard inside an open sheet: focus moves in, Tab goes round, Escape closes, and focus returns afterwards. */
export function useSheetKeys(sheet: RefObject<View | null>, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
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
