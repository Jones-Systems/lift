// The second tap of a double-tap lands on whatever took the button's place, before anyone could have read it.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

const SETTLE_MS = 500;
/** Takes no touches or clicks for its first half second on screen, and again when `page` changes. VoiceOver and other assistive actions work at once. */
export function Settled({ page, style, children }: { page?: unknown; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const box = useRef<View>(null);
  const shownAt = useRef(0);
  const settling = () => performance.now() - shownAt.current < SETTLE_MS;
  useLayoutEffect(() => { shownAt.current = performance.now(); }, [page]);
  // In a browser a button answers the click, whoever took the touch. A click that counts no presses is a keyboard's or a screen reader's.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = box.current as unknown as HTMLElement;
    const hold = (click: MouseEvent) => { if (click.detail > 0 && settling()) { click.stopPropagation(); click.preventDefault(); } };
    element.addEventListener('click', hold, true);
    return () => element.removeEventListener('click', hold, true);
  }, []);
  return <View ref={box} style={style} onStartShouldSetResponderCapture={settling}>{children}</View>;
}
