import { useEffect, useRef, type RefObject } from 'react';
import type { View } from 'react-native';

const reachable = 'button:not([disabled]),[href],input,[tabindex]:not([tabindex="-1"]):not([aria-disabled="true"])';
/** Keeps the keyboard inside a sheet while it is open, closes it with Escape, and gives focus back afterwards. */
export function useSheetFocus(sheet: RefObject<View | null>, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const node = sheet.current as unknown as HTMLElement | null;
    const before = document.activeElement as HTMLElement | null;
    if (!node) return;
    node.tabIndex = -1;
    // The sheet itself is not a control, so it shows no ring. Its buttons do.
    node.style.outline = 'none';
    node.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); latest.current(); return; }
      if (event.key !== 'Tab') return;
      const stops = [...node.querySelectorAll<HTMLElement>(reachable)];
      const first = stops[0], last = stops[stops.length - 1], on = document.activeElement;
      if (!first) return;
      if (event.shiftKey && (on === first || on === node)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && on === last) { event.preventDefault(); first.focus(); }
      else if (!node.contains(on)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('keydown', key, true); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, [sheet]);
}
