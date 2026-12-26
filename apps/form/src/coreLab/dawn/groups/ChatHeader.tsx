import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { HeaderMode } from './shared';

/** How far a hand has to scroll before the landscape gives way, and how close to an end counts as being back there. */
const away = 48, home = 40;
/** Scrolling has to be still for this long before the landscape returns. */
const still = 200;

/**
 * Says how much of the room's header should show. The landscape gives way at once when someone writes or reads back.
 * It returns only when the chat has come to rest at its newest message, or at its very start, where the space it
 * covers would otherwise be empty. The gap between leaving and returning keeps it from flickering.
 */
export function useChatHeader({ writing, cover, header }: { writing: boolean; cover: number; header?(mode: HeaderMode): void }) {
  const mode = useRef<HeaderMode | undefined>(undefined);
  const at = useRef({ offset: 0, range: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ writing, cover, header });

  const show = useCallback((next: HeaderMode) => {
    if (mode.current === next) return;
    mode.current = next;
    latest.current.header?.(next);
  }, []);
  /** At rest the header may come back. It never leaves on its own, except to stay slim after writing further up. */
  const rest = useCallback(() => {
    if (latest.current.writing) return;
    const { offset, range } = at.current;
    const settled = range < latest.current.cover + away * 2 || range - offset <= home || offset <= home;
    if (settled) show('full'); else if (mode.current === 'writing') show('slim');
  }, [show]);

  useLayoutEffect(() => { latest.current = { writing, cover, header }; });
  useLayoutEffect(() => {
    if (writing) show('writing'); else if (mode.current) rest(); else show('full');
  }, [writing, show, rest]);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Every scroll reports here. Only a hand can send the landscape away: the chat's own scrolling never does. */
  const moved = useCallback((offset: number, range: number, hand: boolean) => {
    at.current = { offset, range };
    if (latest.current.writing) return;
    const between = range >= latest.current.cover + away * 2 && range - offset > away && offset > away;
    if (hand && between) show('slim');
    clearTimeout(timer.current);
    timer.current = setTimeout(rest, still);
  }, [show, rest]);
  /** How much of the chat's top the header lies over right now. */
  const lid = useCallback(() => mode.current === 'full' ? latest.current.cover : 0, []);
  return { moved, lid };
}
