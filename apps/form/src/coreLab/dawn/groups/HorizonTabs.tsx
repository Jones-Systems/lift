import { useEffect, useId, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { settle } from './HorizonGive';
import { horizon } from './horizon.tokens';

export type TabItem<T extends string> = { id: T; label: string };

type Box = { x: number; y: number; width: number; height: number };

/**
 * A floating pill that rests on the horizon, with one soft marker that slides to the chosen page and stops there, so it
 * never leaves the pill. Each tab is as wide as its own word needs, and tabs that no longer fit take a second row.
 */
export function HorizonTabs<T extends string>({ theme, items, selected, select, panel }: {
  theme: Theme; items: readonly TabItem<T>[]; selected: T; select(id: T): void; panel: string;
}) {
  const reduced = useReduceMotion();
  const scale = useStudioFontScale();
  const [boxes, setBoxes] = useState<Partial<Record<T, Box>>>({});
  const box = boxes[selected];
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const placed = useRef(selected);
  useEffect(() => {
    if (!box) return;
    // Only a new choice slides. The first layout and any resize put the marker straight where it belongs.
    const slide = !reduced && placed.current !== selected;
    placed.current = selected;
    const to = (value: number) => slide ? withSpring(value, settle) : value;
    x.value = to(box.x);
    y.value = to(box.y);
    width.value = to(box.width);
    height.value = to(box.height);
  }, [box, selected, reduced, x, y, width, height]);
  const marker = useAnimatedStyle(() => ({ width: width.value, height: height.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <View style={[styles.pill, { backgroundColor: theme.card, shadowColor: crew.color.shadow }]}>
      <View accessibilityRole="tablist" accessibilityLabel="Group pages" style={styles.row}>
        <Animated.View style={[styles.marker, { backgroundColor: theme.soft }, marker]} />
        {items.map(item => {
          const active = item.id === selected;
          return (
            <PressFeedback key={item.id} accessibilityLabel={item.label} nativeID={`${panel}-${item.id}`}
              {...choiceProps('tab', active, () => select(item.id))} {...(Platform.OS === 'web' && { 'aria-controls': panel })}
              onLayout={event => { const { layout } = event.nativeEvent; setBoxes(old => ({ ...old, [item.id]: layout })); }}
              // Room for the whole word, so it moves to a second row before it would ever break in the middle.
              style={[styles.tab, { minWidth: item.label.length * horizon.tab.letter * scale + v3.space.s16 }]}>
              <Words theme={theme} role="strong" color={active ? theme.action : theme.muted} style={styles.label}>{item.label}</Words>
            </PressFeedback>
          );
        })}
      </View>
    </View>
  );
}

/** Content slips under the tabs softly instead of being cut along a line. */
export function Veil({ theme }: { theme: Theme }) {
  const fade = `veil${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <View style={styles.veil} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs><LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.paper} stopOpacity={1} /><Stop offset="1" stopColor={theme.paper} stopOpacity={0} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${fade})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    padding: horizon.tab.inset, borderRadius: crew.radius.card, alignSelf: 'center', width: '100%', maxWidth: horizon.tab.max,
    shadowOpacity: horizon.shadow.opacity, shadowRadius: horizon.shadow.radius, shadowOffset: { width: 0, height: horizon.shadow.y }, elevation: horizon.shadow.lift,
  },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, height: horizon.veil, zIndex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  marker: { position: 'absolute', left: 0, top: 0, borderRadius: crew.radius.card },
  tab: { minHeight: v3.size.touchMinimum, borderRadius: crew.radius.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: v3.space.s8, flexGrow: 1 },
  label: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, textAlign: 'center' },
});
