import { useEffect, type RefObject } from 'react';
import { AccessibilityInfo, findNodeHandle, type View } from 'react-native';

/** Moves the screen reader to a sheet when it opens. */
export function useSheetFocus(sheet: RefObject<View | null>, _close: () => void) {
  useEffect(() => {
    const wait = setTimeout(() => { const node = findNodeHandle(sheet.current); if (node) AccessibilityInfo.setAccessibilityFocus(node); }, 250);
    return () => clearTimeout(wait);
  }, [sheet]);
}
