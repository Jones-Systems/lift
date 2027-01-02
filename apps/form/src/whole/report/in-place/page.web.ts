import { useEffect, useRef, useState, type RefObject } from 'react';

const named = (testID: string) => document.querySelector<HTMLElement>(`[data-testid="${testID}"]`);
export function useLight(uri: string): string {
  const [light, setLight] = useState({ of: '', url: '' });
  useEffect(() => {
    if (!uri) return undefined; let url = '', gone = false;
    void fetch(uri).then((r) => r.blob()).then((blob) => { if (gone) return; url = URL.createObjectURL(blob); setLight({ of: uri, url }); }, () => undefined);
    return () => { gone = true; if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); };
  }, [uri]);
  return light.of === uri ? light.url : '';
}
export function useStill(ref: RefObject<unknown>, still: boolean): void {
  useEffect(() => {
    const el = ref.current as HTMLElement | null; if (!el || !still) return undefined;
    const had = document.activeElement as HTMLElement | null, inside = !!had && el.contains(had); el.inert = true; el.setAttribute('aria-hidden', 'true');
    return () => { el.inert = false; el.removeAttribute('aria-hidden'); if (inside && had.isConnected) had.focus({ preventScroll: true }); };
  }, [ref, still]);
}
/** It may not be drawn yet, so this waits for it a little while. The last one asked for wins. A field the person went into meanwhile keeps the keyboard. */
let wanted = 0;
export function focusOn(testID: string): void {
  const mine = (wanted += 1); const had = document.activeElement; let left = 40;
  const look = () => { if (mine !== wanted) return; const now = document.activeElement; if (now !== had && now?.matches('input, textarea')) return; const el = named(testID); if (el) el.focus({ preventScroll: true }); else if ((left -= 1) > 0) requestAnimationFrame(look); };
  requestAnimationFrame(() => requestAnimationFrame(look));
}
export function pointOn(ref: RefObject<unknown>, event: { clientX?: number; clientY?: number; detail?: number }): { x: number; y: number } | null {
  const el = ref.current as HTMLElement | null; if (!el || !event.detail || event.clientX === undefined || event.clientY === undefined) return null;
  const at = el.getBoundingClientRect(); return { x: event.clientX - at.left, y: event.clientY - at.top };
}
export function useEscape(onEscape: () => void): void {
  const now = useRef(onEscape); now.current = onEscape;
  useEffect(() => { const heard = (e: KeyboardEvent) => { if (e.key === 'Escape') now.current();
      // The space bar ticks a box, as it does everywhere else in a browser.
      const on = document.activeElement as HTMLElement | null; if (e.key === ' ' && on?.closest('[data-testid^="report-"]') && /^(checkbox|radio|switch)$/.test(on.getAttribute('role') ?? '')) { e.preventDefault(); on.click(); } }; window.addEventListener('keydown', heard); return () => window.removeEventListener('keydown', heard); }, []);
}
export function useKeyboard(): number {
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const view = window.visualViewport; if (!view) return undefined;
    const look = () => { const gap = Math.round(window.innerHeight - view.height - view.offsetTop); setCovered(view.scale > 1.01 || gap < 80 ? 0 : gap); };
    view.addEventListener('resize', look); view.addEventListener('scroll', look); return () => { view.removeEventListener('resize', look); view.removeEventListener('scroll', look); };
  }, []);
  return covered;
}
export function deviceName(): string {
  const ua = navigator.userAgent, where = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android phone' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows computer' : 'Computer';
  return `${where}, in a web browser`;
}
