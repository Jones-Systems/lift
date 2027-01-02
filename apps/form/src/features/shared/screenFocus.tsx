// Moves VoiceOver to a page's title once, when the page arrives. React Native leaves it on whatever replaced the
// control that was pressed, so without this a new page is silent.
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, Platform, type Text, type View } from 'react-native';
import { MotionProvider } from './motionProvider';

type Host = Text | View | null;
type TitleRef = (node: Host) => void;

const TitleContext = createContext<TitleRef | null>(null);
const HiddenContext = createContext(false);

// The page and its native sheets are siblings. Keep the targets local to that page,
// so a late dismissal cannot send focus into another route or a hidden workout.
type Targets = { page: Host; sheet: RefObject<Host> | null };
const SheetContext = createContext<RefObject<Targets> | null>(null);

export function SheetHost({ children }: { children: ReactNode }) {
  const targets = useRef<Targets>({ page: null, sheet: null });
  return <MotionProvider><SheetContext.Provider value={targets}>{children}</SheetContext.Provider></MotionProvider>;
}

export function useSheetFocus(visible: boolean) {
  const targets = useContext(SheetContext);
  const hidden = useScreenHidden();
  const title = useRef<Text>(null);
  useEffect(() => () => {
    if (targets?.current.sheet === title) targets.current.sheet = null;
  }, [targets]);
  const onShow = () => {
    if (!visible || hidden || !title.current || Platform.OS === 'web') return;
    if (targets) targets.current.sheet = title;
    AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  };
  const onDismiss = () => {
    if (!targets || targets.current.sheet !== title) return;
    targets.current.sheet = null;
    if (!hidden && targets.current.page) AccessibilityInfo.sendAccessibilityEvent(targets.current.page, 'focus');
  };
  return { title, onShow, onDismiss };
}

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

/** Each retained page owns its sheet targets. Sibling pages stay mounted without competing for focus. */
export function HiddenScreens({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  const outer = useScreenHidden();
  return <HiddenContext.Provider value={outer || hidden}><SheetHost>{children}</SheetHost></HiddenContext.Provider>;
}

/**
 * One focus move per page. A page is new when it mounts, when `page` changes, or when it stops being hidden.
 * A title that appears late, after loading, still gets its one move; later renders and title changes never do.
 */
export function ScreenTitleFocus({ page = '', enabled = true, children }: { page?: string; enabled?: boolean; children: ReactNode }) {
  const hidden = useScreenHidden();
  const targets = useContext(SheetContext);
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
      if (title.current && !latest.current.hidden && !targets?.current.sheet) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
    }, ARRIVAL_MS);
  }, [targets]);
  const register = useCallback((node: Host) => {
    if (targets && (node || targets.current.page === title.current)) targets.current.page = node;
    title.current = node;
    arrive();
  }, [arrive, targets]);

  useEffect(() => {
    if (hidden) arrived.current = null;
    arrive();
  }, [page, hidden, arrive]);
  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);
  return <TitleContext.Provider value={register}>{children}</TitleContext.Provider>;
}
