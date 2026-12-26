import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Platform, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { s } from '../../groups/ui';

const Reach = createContext<(target: View) => void>(() => {});

/** A page under the horizon that can bring something it just opened into sight. */
export function HorizonScroll({ children, style, testID, scroll }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; testID: string; scroll: RefObject<ScrollView | null>;
}) {
  const reduced = useReduceMotion();
  const content = useRef<View>(null);
  const room = useRef({ height: 0, at: 0 });
  const reach = useCallback((target: View) => {
    if (Platform.OS === 'web') {
      if (typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) target.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    if (!content.current) return;
    target.measureLayout(content.current, (_x, y, _w, height) => {
      const { height: view, at } = room.current;
      const past = y + height + 12 - view;
      if (past > at) scroll.current?.scrollTo({ y: Math.max(0, Math.min(y, past)), animated: !reduced });
      else if (y < at) scroll.current?.scrollTo({ y, animated: !reduced });
    });
  }, [reduced, scroll]);
  return (
    <ScrollView ref={scroll} style={s.fill} testID={testID} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      scrollEventThrottle={32} onScroll={event => { room.current.at = event.nativeEvent.contentOffset.y; }}
      onLayout={event => { room.current.height = event.nativeEvent.layout.height; }}>
      <View ref={content} collapsable={false} style={style}><Reach.Provider value={reach}>{children}</Reach.Provider></View>
    </ScrollView>
  );
}

/** Scrolls itself into sight once, when it opens. */
export function Opened({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reach = useContext(Reach);
  const ref = useRef<View>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => { if (ref.current) reach(ref.current); });
    return () => cancelAnimationFrame(frame);
  }, [reach]);
  return <View ref={ref} collapsable={false} style={style}>{children}</View>;
}
