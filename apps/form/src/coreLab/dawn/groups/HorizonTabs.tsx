import { useEffect, useId, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { Type } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { horizon } from './horizon.tokens';
import { lift } from './motion';

export type TabItem<T extends string> = { id: T; label: string };

/** A floating pill that rests on the horizon. One soft marker slides to the chosen page. */
export function HorizonTabs<T extends string>({ theme, items, selected, select, panel }: {
  theme: Theme; items: readonly TabItem<T>[]; selected: T; select(id: T): void; panel: string;
}) {
  const reduced = useReduceMotion();
  const { width: screen } = useWindowDimensions();
  // Labels that no longer fit side by side wrap at their own width, and the choice is painted on the tab itself.
  const wrapped = useStudioFontScale() * 320 > screen * 1.25;
  const [width, setWidth] = useState(0);
  const at = items.findIndex(item => item.id === selected);
  const step = width / items.length;
  const place = useSharedValue(at);
  useEffect(() => {
    place.value = reduced ? at : withSpring(at, lift);
    return () => cancelAnimation(place);
  }, [at, reduced, place]);
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: place.value * step }] }));
  const painted = wrapped || !width;
  return (
    <View style={[styles.pill, { backgroundColor: theme.card, shadowColor: crew.color.shadow }]}>
      <View accessibilityRole="tablist" accessibilityLabel="Group pages" style={[styles.row, wrapped && styles.wrapped]}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {!painted && <Animated.View style={[styles.marker, { width: step, backgroundColor: theme.soft }, sliding]} />}
        {items.map(item => {
          const active = item.id === selected;
          return (
            <PressFeedback key={item.id} accessibilityLabel={item.label} nativeID={`${panel}-${item.id}`}
              {...choiceProps('tab', active, () => select(item.id))} {...(Platform.OS === 'web' && { 'aria-controls': panel })}
              style={[styles.tab, !wrapped && styles.even, painted && active && { backgroundColor: theme.soft }]}>
              <Type theme={theme} role="strong" color={active ? theme.action : theme.muted} style={styles.label}>{item.label}</Type>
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
  row: { flexDirection: 'row' },
  wrapped: { flexWrap: 'wrap', justifyContent: 'center' },
  marker: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: crew.radius.card },
  tab: { minHeight: v3.size.touchMinimum, borderRadius: crew.radius.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: v3.space.s12 },
  even: { flex: 1, paddingHorizontal: v3.space.s4 },
  label: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, textAlign: 'center' },
});
