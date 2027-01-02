// What lies on the screen now, asked from the browser: controls that stay put, and everything that can scroll away.
import type { Box } from '../shot';
import type { Things } from './model';

const root = () => document.querySelector<HTMLElement>('[data-testid="form-app"], [data-testid="first"]');
const PRESS = ['button', 'tab', 'link', 'switch', 'checkbox', 'radio', 'slider', 'adjustable'].map((x) => `[role="${x}"]`).join() + ',input,textarea,[data-testid="notice"]';
function scrollerOf(el: Element, top: Element): Element | null { for (let up = el.parentElement; up && up !== top; up = up.parentElement) if (up.scrollHeight > up.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(up).overflowY)) return up; return null; }
/** What shows of it, inside whatever it scrolls in. */
function shown(el: Element, within: Element): Box | null {
  const r = el.getBoundingClientRect(), o = within.getBoundingClientRect(), x = Math.max(r.left, o.left), y = Math.max(r.top, o.top), w = Math.min(r.right, o.right) - x, h = Math.min(r.bottom, o.bottom) - y;
  return w > 1 && h > 1 ? { x, y, w, h } : null;
}
/** Beside Coach the page under it still shows, and still works. Under a dimmed sheet it does not. */
function reachable(el: Element, app: Element): boolean {
  if (!el.closest('[aria-hidden="true"]')) return true; if (app.querySelector('[data-testid="scrim"]')) return false;
  const r = el.getBoundingClientRect(), on = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find((x) => app.contains(x)); return !!on && (el.contains(on) || on.contains(el));
}
/** `careful`: the words on this page matter more than where the button likes to be, such as when to call for help, or a set under way. */
export function thingsNow(careful = false): Things | null {
  const app = root(); if (!app) return null;
  const hard: Box[] = [], firm: Box[] = [], soft: Box[] = [], most = app.clientWidth * app.clientHeight * 0.45;
  app.querySelectorAll(PRESS).forEach((el) => {
    if (el.getAttribute('data-testid') === 'scrim' || !reachable(el, app)) return;
    const scroller = scrollerOf(el, app), box = shown(el, scroller ?? app); if (box && box.w * box.h < most) (scroller ? (careful ? firm : soft) : hard).push(box);
  });
  // Words that stay put, such as the title of a sheet or a clock, are better left in view too.
  app.querySelectorAll('[dir="auto"]').forEach((el) => { if (!el.textContent?.trim() || el.closest('[aria-hidden="true"]')) return; const scroller = scrollerOf(el, app); if (scroller && !careful) return; const box = shown(el, scroller ?? app); if (box) firm.push(box); });
  return { hard, firm, soft };
}
export const coachShows = (): boolean => Array.from(document.querySelectorAll('[data-testid="coach-button"]')).some((x) => !x.closest('[aria-hidden="true"]') && x.getBoundingClientRect().width > 0);
/** Takes the keyboard to a new title. A busy device can be late with this, so a field the person went into meanwhile keeps it. Returns how to call it off. */
export const focusSoon = (id: string): (() => void) => {
  const had = document.activeElement, timer = setTimeout(() => { const now = document.activeElement; if (now !== had && now?.matches('input, textarea')) return; document.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.focus({ preventScroll: true }); }, 30);
  return () => clearTimeout(timer);
};
export function keepFocus(): () => void {
  const had = document.activeElement as HTMLElement | null, id = had?.getAttribute('data-testid');
  return () => { const to = had?.isConnected ? had : id ? document.querySelector<HTMLElement>(`[data-testid="${id}"]`) : null; to?.focus({ preventScroll: true }); };
}
const moving = () => Array.from(root()?.querySelectorAll<HTMLElement>('[style*="opacity"]') ?? []).map((x) => `${x.style.opacity}${x.style.transform}`).join();
export async function still(quiet = 90, most = 600): Promise<void> {
  const from = Date.now(); let was = moving(), since = from;
  while (Date.now() - from < most) { await new Promise((done) => { setTimeout(done, 30); }); const now = moving(); if (now !== was) { was = now; since = Date.now(); } else if (Date.now() - since >= quiet) return; }
}
export const roomLeft = (height: number): number => { const v = window.visualViewport; return v ? Math.min(height, v.offsetTop + v.height) : height; };
export function onEscape(then: () => void): () => void { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); then(); } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }

/** Lets a mouse or a finger carry something about. A carry is never also a press. Returns how to stop listening. */
export function carry(target: unknown, move: (dx: number, dy: number) => void, drop: (dx: number, dy: number) => void) {
  const node = target as HTMLElement | null; if (!node?.addEventListener) return () => {};
  let from: { x: number; y: number; id: number } | null = null, carried = false;
  const down = (e: PointerEvent) => { if (e.button === 0 && !from) { from = { x: e.clientX, y: e.clientY, id: e.pointerId }; carried = false; } };
  const go = (e: PointerEvent) => { if (!from || e.pointerId !== from.id) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (!carried && Math.abs(dx) + Math.abs(dy) <= 8) return; carried = true; move(dx, dy); };
  const up = (e: PointerEvent) => { if (!from || e.pointerId !== from.id) return; const { x, y } = from; from = null; if (carried) { drop(e.clientX - x, e.clientY - y); setTimeout(() => { carried = false; }, 60); } };
  const press = (e: Event) => { if (carried) { e.stopPropagation(); e.preventDefault(); carried = false; } }, native = (e: Event) => e.preventDefault();
  node.style.touchAction = 'none'; node.addEventListener('pointerdown', down); node.addEventListener('click', press, true); node.addEventListener('dragstart', native);
  window.addEventListener('pointermove', go); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('click', press, true); node.removeEventListener('dragstart', native); window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
}
export const bring = (id: string): void => { document.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: 'start' }); };
