import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { webChoice } from '../../../features/shared/webChoice';
import type { Tab } from '../../Tabs';
import { useStudioFontScale } from '../../typeScale';
import { Tap } from './motion';
import { d, light, theme, Txt, useLarge } from './ui';

const nav: [Tab, IconName, string][] = [
  ['today', 'house', 'Today'], ['plan', 'calendar-days', 'Plan'], ['workout', 'dumbbell', 'Workout'],
  ['coach', 'message-circle', 'Coach'], ['progress', 'chart-no-axes-combined', 'Progress'],
];

// The sun keeps its place between pages, so it can travel from the tab you left to the one you chose.
let resting: Tab | undefined;

/** One low sun marks where you are. It slides along the horizon to the tab you pick. */
export function Tabs({ current, select }: { current: Tab; select(tab: Tab): void }) {
  const reduced = useReduceMotion();
  const large = useLarge();
  const scale = useStudioFontScale();
  // Large words need two rows. A short phone keeps one row instead: larger signs, with the words at their usual size.
  const signs = useWindowDimensions().height < 720 && large;
  const [width, setWidth] = useState(0);
  const step = width / nav.length;
  const at = nav.findIndex(([key]) => key === current);
  const from = useRef(Math.max(0, nav.findIndex(([key]) => key === (resting ?? current))));
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    resting = current;
    if (!step) return;
    const place = (index: number) => step * (index + 0.5) - d.tabs.sun / 2;
    if (!placed.current) x.value = place(from.current);
    placed.current = true;
    x.value = reduced || from.current === at ? place(at) : withSpring(place(at), { stiffness: 190, damping: 26, mass: 0.8 });
    from.current = at;
    return () => cancelAnimation(x);
  }, [at, current, reduced, step, x]);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityRole="tablist" style={s.bar} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {!!step && !large && (
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.sun, sun]}>
          <Svg width="100%" height="100%" viewBox="0 0 58 58">
            <Path d="M1 34A28 28 0 0 1 57 34Q44 31 29 33T1 34Z" fill={light.sun} />
          </Svg>
        </Animated.View>
      )}
      <View style={[s.row, large && !signs && s.rows]}>
      {nav.map(([key, icon, label]) => {
        const active = key === current;
        return (
          <Tap key={key} accessibilityRole="tab" accessibilityLabel={label} testID={`tab-${key}`} accessibilityState={{ selected: active }}
            {...webChoice('tab', { selected: active })} onPress={() => { haptic('selection'); select(key); }}
            style={[s.tab, large && !signs && s.tabLarge, large && active && s.tabOn]}>
            <View style={s.icon}><Icon name={icon} size={signs ? 30 : 22} color={active ? theme.ink : theme.muted} /></View>
            <Txt role="small" center color={active ? theme.ink : theme.muted} style={[s.label, active && s.labelOn, signs && { fontSize: d.type.small.fontSize / scale, lineHeight: d.type.small.lineHeight / scale }]}>{label}</Txt>
          </Tap>
        );
      })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', width: '100%' },
  rows: { flexWrap: 'wrap' },
  bar: { backgroundColor: theme.card, borderTopLeftRadius: d.round.lg, borderTopRightRadius: d.round.lg, shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.lg, shadowOffset: { width: 0, height: -d.gap.hair }, paddingBottom: d.gap.xs },
  sun: { position: 'absolute', left: 0, top: d.gap.hair, width: d.tabs.sun, height: d.tabs.sun },
  tab: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: d.touch, minHeight: d.tabs.height - d.gap.xs, alignItems: 'center', justifyContent: 'flex-start', paddingTop: d.gap.sm },
  tabLarge: { flexBasis: 125 },
  tabOn: { backgroundColor: light.butter, borderRadius: d.round.lg },
  icon: { height: d.gap.xxl, justifyContent: 'center' },
  label: { marginTop: d.gap.xs },
  labelOn: { fontFamily: theme.bold },
});
