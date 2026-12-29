// Keyboard and focus for the web: Space and arrow keys inside groups of choices, focus kept inside an open sheet, and
// focus moved to the new title when the screen changes. On a phone none of this runs.
import { useEffect, type RefObject } from 'react';
import { Platform } from 'react-native';

const onWeb = () => Platform.OS === 'web' && typeof document !== 'undefined' && !!document.addEventListener;
const TAPPABLE = 'button, a[href], [role="button"], [role="radio"], [role="checkbox"], [role="tab"], [role="link"]';
const MOVES: Record<string, 1 | -1> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/** Space chooses, and arrow keys move between the choices of one group. */
export function useChoiceKeys(root: string) {
  useEffect(() => {
    if (!onWeb()) return undefined;
    const press = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement | null;
      if (!at?.closest || !at.closest(root)) return;
      const role = at.getAttribute('role');
      if ((e.key === ' ' && (role === 'radio' || role === 'checkbox' || role === 'tab' || role === 'link')) || (e.key === 'Enter' && at.dataset.term === 'yes')) { e.preventDefault(); at.click(); return; }
      const by = MOVES[e.key];
      if (!by || (role !== 'radio' && role !== 'tab')) return;
      const group = at.closest('[role="radiogroup"], [role="tablist"]');
      if (!group) return;
      const all = [...group.querySelectorAll<HTMLElement>(`[role="${role}"]`)];
      const next = all[(all.indexOf(at) + by + all.length) % all.length];
      e.preventDefault(); next?.focus(); next?.click();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, [root]);
}

/** Moves focus into a sheet, keeps Tab inside it, and gives focus back when it closes. */
export function useDialogFocus(box: RefObject<unknown>) {
  useEffect(() => {
    if (!onWeb()) return undefined;
    const before = document.activeElement as HTMLElement | null;
    const node = box.current as HTMLElement | null;
    const all = () => [...(node?.querySelectorAll<HTMLElement>(TAPPABLE) ?? [])].filter((x) => x.tabIndex >= 0);
    all()[0]?.focus({ preventScroll: true });
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const list = all();
      if (!list.length) return;
      const here = list.indexOf(document.activeElement as HTMLElement);
      if (here === -1 || (e.shiftKey && here === 0) || (!e.shiftKey && here === list.length - 1)) { e.preventDefault(); list[e.shiftKey ? list.length - 1 : 0].focus(); }
    };
    document.addEventListener('keydown', tab, true);
    return () => { document.removeEventListener('keydown', tab, true); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, [box]);
}

/** When the thing that had focus has gone, focus moves to what replaced it instead of being lost. */
export function rescueFocus(id: string) {
  if (!onWeb()) return;
  setTimeout(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    const next = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (id === 'q-title') focusTitle(); else next?.focus({ preventScroll: true });
  }, 60);
}

/** After a change of screen, the next thing read or tabbed from is its title. */
export function focusTitle() {
  if (!onWeb()) return;
  const title = document.querySelector<HTMLElement>('[data-testid="q-title"], [data-testid="q-rest"]');
  if (!title) return;
  title.setAttribute('tabindex', '-1');
  title.style.outline = 'none';
  title.focus({ preventScroll: true });
}
