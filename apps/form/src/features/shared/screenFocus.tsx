// Moves VoiceOver to a page's title once, when the page arrives. React Native leaves it on whatever replaced the
// control that was pressed, so without this a new page is silent.
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, type Text } from 'react-native';

type Host = Text | null;
type TitleRef = (node: Host) => void;

const TitleContext = createContext<TitleRef | null>(null);
const HiddenContext = createContext(false);

/** The new page's native views have to exist before VoiceOver can be sent to one of them. */
const ARRIVAL_MS = 100;

/** For the ref of a page's heading. Outside a Screen it does nothing. */
export function useScreenTitle(): TitleRef | undefined {
  return useContext(TitleContext) ?? undefined;
}

/** Includes enclosing routes and tabs, even when this screen itself is still mounted. */
export function useScreenHidden(): boolean {
  return useContext(HiddenContext);
}

/** Wraps a page kept mounted behind another one: it takes no focus until it is shown again. */
export function HiddenScreens({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  const outer = useScreenHidden();
  return <HiddenContext.Provider value={outer || hidden}>{children}</HiddenContext.Provider>;
}

/**
 * One focus move per page. A page is new when it mounts, when `page` changes, or when it stops being hidden.
 * A title that appears late, after loading, still gets its one move; later renders and title changes never do.
 */
export function ScreenTitleFocus({ page = '', enabled = true, children }: { page?: string; enabled?: boolean; children: ReactNode }) {
  const hidden = useScreenHidden();
  const latest = useRef({ page, enabled, hidden });
  latest.current = { page, enabled, hidden };
  const title = useRef<Host>(null);
  const arrived = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const arrive = useCallback(() => {
    const now = latest.current;
    if (now.hidden || arrived.current === now.page || !title.current) return;
    arrived.current = now.page;
    if (timer.current !== null) clearTimeout(timer.current);
    if (!now.enabled || Platform.OS === 'web') return;
    timer.current = setTimeout(() => {
      timer.current = null;
      if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
    }, ARRIVAL_MS);
  }, []);
  const register = useCallback((node: Host) => { title.current = node; arrive(); }, [arrive]);

  useEffect(() => {
    if (hidden) arrived.current = null;
    arrive();
  }, [page, hidden, arrive]);
  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);
  return <TitleContext.Provider value={register}>{children}</TitleContext.Provider>;
}
