// One presented sheet at a time, with focus handling and Escape. The theme passes the frame that draws and moves it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { stageFill } from './stage.tokens';

export type SheetContent = { title: string; body: ReactNode };
export type SheetFrameProps = {
  title: string;
  /** False while the sheet is leaving; call `onGone` when its exit has finished. */
  open: boolean;
  onClose: () => void;
  onGone: () => void;
  children: ReactNode;
};
type SheetApi = { openSheet: (content: SheetContent) => void; closeSheet: () => void };
const SheetContext = createContext<SheetApi>({ openSheet: () => undefined, closeSheet: () => undefined });
export const useSheet = () => useContext(SheetContext);

export function SheetHost({ Frame, children }: { Frame: ComponentType<SheetFrameProps>; children: ReactNode }) {
  const [sheet, setSheet] = useState<SheetContent | null>(null);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openSheet = useCallback((content: SheetContent) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') opener.current = document.activeElement as HTMLElement | null;
    setSheet(content);
    setOpen(true);
  }, []);
  const closeSheet = useCallback(() => setOpen(false), []);
  const onGone = useCallback(() => {
    setSheet(null);
    opener.current?.focus?.({ preventScroll: true });
    opener.current = null;
  }, []);
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeSheet(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeSheet]);
  const api = useMemo(() => ({ openSheet, closeSheet }), [openSheet, closeSheet]);
  return (
    <SheetContext.Provider value={api}>
      <View style={stageFill} accessibilityElementsHidden={open} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'} aria-hidden={open || undefined}>
        {children}
      </View>
      {sheet ? <Frame title={sheet.title} open={open} onClose={closeSheet} onGone={onGone}>{sheet.body}</Frame> : null}
    </SheetContext.Provider>
  );
}
