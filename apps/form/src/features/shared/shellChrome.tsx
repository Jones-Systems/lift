// Chrome state the shell shares with the screens it hosts. The shell owns the values; screens read them.
//  - `useHomeCovered()`: a pushed route covers Home, so the retained workout is hidden behind it and must stay quiet.
//  - `useDockReporter()`: the visible screen's bottom dock height, so a bottom toast clears it instead of covering Confirm.
//  - `focusAccessibility(ref)`: moves VoiceOver focus to a node after a commit (sheet step swaps, sheet dismissal).
//  - `useFocusReturn()`: a row that opens a shell sheet marks itself; the shell restores focus to it once the sheet is gone.
import { createContext, useContext, useRef, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, View } from 'react-native';

const HomeCoveredContext = createContext(false);
export const HomeCoveredProvider = HomeCoveredContext.Provider;
/** True while a pushed shell route (Settings, Plans, Cues…) covers Home. Defaults to false outside the shell. */
export const useHomeCovered = (): boolean => useContext(HomeCoveredContext);

/** `null` reports that no dock is visible. */
export type DockReporter = (height: number | null) => void;
const noDock: DockReporter = () => undefined;
const DockContext = createContext<DockReporter>(noDock);
export const DockReporterProvider = DockContext.Provider;
export const useDockReporter = (): DockReporter => useContext(DockContext);

/**
 * The bottom offset for toasts: the tab bar plus any visible dock while Home shows. Without Home (a full-screen flow such
 * as onboarding or sign-in, or a pushed route), the flow's own anchored footer: a toast then sits above Continue and
 * never covers it.
 */
export function toastBottomOffset(input: { tabHeight: number; homeVisible: boolean; dock: number | null; flowDock?: number | null }): number {
  return input.homeVisible ? input.tabHeight + Math.max(0, input.dock ?? 0) : Math.max(0, input.flowDock ?? 0);
}

type WebFocusable = { focus?: (options?: { preventScroll?: boolean }) => void; querySelector?: (selector: string) => WebFocusable | null };
const WEB_FOCUSABLE = 'button, [role="button"], a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])';

/**
 * Focuses `target` for VoiceOver/TalkBack. False when the node is not mounted (nothing to focus). On web the platform's
 * accessibility focus is a no-op, so keyboard focus moves instead: to the first control inside the target (the row that
 * opened a sheet), or to the target itself.
 */
export function focusAccessibility(target: RefObject<unknown> | null | undefined): boolean {
  if (Platform.OS === 'web') {
    const element = target?.current as WebFocusable | null | undefined;
    if (!element) return false;
    const control = element.querySelector?.(WEB_FOCUSABLE) ?? element;
    if (typeof control.focus !== 'function') return false;
    try { control.focus({ preventScroll: true }); return true; } catch { return false; }
  }
  const node = target?.current ? findNodeHandle(target.current as never) : null;
  if (node === null || node === undefined) return false;
  AccessibilityInfo.setAccessibilityFocus(node);
  return true;
}

/** Remembers the control that opened a sheet so the shell can return VoiceOver focus to it after the sheet dismisses. */
export type FocusReturn = { mark(target: RefObject<unknown> | null): void; restore(): boolean };
export function createFocusReturn(): FocusReturn {
  let marked: RefObject<unknown> | null = null;
  return {
    mark(target) { marked = target; },
    restore() {
      const target = marked;
      marked = null;
      return target ? focusAccessibility(target) : false;
    },
  };
}
const noFocusReturn: FocusReturn = { mark: () => undefined, restore: () => false };
const FocusReturnContext = createContext<FocusReturn>(noFocusReturn);
export const FocusReturnProvider = FocusReturnContext.Provider;
export const useFocusReturn = (): FocusReturn => useContext(FocusReturnContext);

/**
 * Wraps a row that opens a shell sheet. `mark()` (call it from the row's press) records the row so focus returns to it
 * when the sheet is gone. The wrapper is never collapsed, so it always has a native node to focus.
 */
export function ReturnAnchor({ children }: { children: (mark: () => void) => ReactNode }) {
  const ref = useRef<View>(null);
  const focusReturn = useFocusReturn();
  return <View ref={ref} collapsable={false}>{children(() => focusReturn.mark(ref))}</View>;
}
