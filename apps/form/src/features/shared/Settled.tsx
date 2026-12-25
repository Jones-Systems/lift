// The second tap of a double-tap lands on whatever took the button's place, before anyone could have read it.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

const SETTLE_MS = 500;
/** Takes no touches for its first half second on screen, and again when `page` changes. VoiceOver and other assistive actions work at once. */
export function Settled({ page, style, children }: { page?: string | boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const shownAt = useRef(0);
  useLayoutEffect(() => { shownAt.current = performance.now(); }, [page]);
  return <View style={style} onStartShouldSetResponderCapture={() => performance.now() - shownAt.current < SETTLE_MS}>{children}</View>;
}
