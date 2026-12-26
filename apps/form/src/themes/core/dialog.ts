// On the web a sheet has to behave like a dialog by hand: it takes the keyboard's focus, keeps Tab inside, and gives the
// focus back to whatever opened it. On a device the system does this for a modal view.
import { useEffect, type RefObject } from 'react';
import { Platform, type View } from 'react-native';

const REACHABLE = 'button, a[href], input, textarea, [tabindex]:not([tabindex="-1"])';

export function useDialogFocus(sheet: RefObject<View | null>, open = true): void {
  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const before = document.activeElement;
    const node = () => sheet.current as unknown as HTMLElement | null;
    const frame = requestAnimationFrame(() => node()?.focus({ preventScroll: true }));
    const keep = (event: KeyboardEvent) => {
      const box = node();
      if (event.key !== 'Tab' || !box) return;
      const stops = [...box.querySelectorAll<HTMLElement>(REACHABLE)].filter((stop) => stop.getAttribute('aria-disabled') !== 'true');
      if (!stops.length) { event.preventDefault(); return; }
      const [first, last] = [stops[0], stops[stops.length - 1]];
      const at = document.activeElement;
      if (!box.contains(at) || at === (event.shiftKey ? first : last) || (event.shiftKey && at === box)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
    };
    document.addEventListener('keydown', keep);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', keep);
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [open, sheet]);
}
