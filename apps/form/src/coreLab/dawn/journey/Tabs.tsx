import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Icon, type IconName } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { webChoice } from '../../../features/shared/webChoice';
import type { Tab } from '../../Tabs';
import { hop, Tap } from './motion';
import { d, light, theme, Txt, useLarge } from './ui';

const nav: [Tab, IconName, string][] = [
  ['today', 'house', 'Today'], ['plan', 'calendar-days', 'Plan'], ['workout', 'dumbbell', 'Workout'],
  ['coach', 'message-circle', 'Coach'], ['progress', 'chart-no-axes-combined', 'Progress'],
];
const rays = [-72, -36, 0, 36, 72];

// The sun keeps its place between pages, so it can hop from the tab you left to the one you chose.
let resting: Tab | undefined;

/** One sun marks where you are. It hops along the horizon to the tab you pick. */
export function Tabs({ current, select }: { current: Tab; select(tab: Tab): void }) {
  const reduced = useReduceMotion();
  const large = useLarge();
  const [width, setWidth] = useState(0);
  const step = width / nav.length;
  const at = nav.findIndex(([key]) => key === current);
  const from = useRef(Math.max(0, nav.findIndex(([key]) => key === (resting ?? current))));
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    resting = current;
    if (!step) return;
    const place = (index: number) => step * (index + 0.5) - d.tabs.sun / 2;
    if (!placed.current) x.value = place(from.current);
    placed.current = true;
    if (reduced || from.current === at) x.value = place(at);
    else {
      x.value = withSpring(place(at), { stiffness: 210, damping: 21, mass: 0.8 });
      y.value = withSequence(withTiming(-16, { duration: 130, easing: Easing.out(Easing.quad) }), withSpring(0, hop));
    }
    from.current = at;
    return () => { cancelAnimation(x); cancelAnimation(y); };
  }, [at, current, reduced, step, x, y]);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <View accessibilityRole="tablist" style={s.bar} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {!!step && !large && (
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.sun, sun]}>
          <Svg width="100%" height="100%" viewBox="0 0 46 46">
            {rays.map(turn => (
              <G key={turn} transform={`translate(23 25) rotate(${turn})`}><Path d="M-2.4 -18L-1.4 -23H1.4L2.4 -18Z" fill={light.goldDeep} /></G>
            ))}
            <Circle cx={23} cy={25} r={16.5} fill={light.sun} />
            <Path d="M6.8 27Q24 32 39.3 24A16.5 16.5 0 0 1 6.8 27Z" fill={light.gold} />
          </Svg>
        </Animated.View>
      )}
      {nav.map(([key, icon, label]) => {
        const active = key === current;
        return (
          <Tap key={key} accessibilityRole="tab" accessibilityLabel={label} testID={`tab-${key}`} accessibilityState={{ selected: active }}
            {...webChoice('tab', { selected: active })} onPress={() => { haptic('selection'); select(key); }}
            style={[s.tab, large && s.tabLarge, large && active && s.tabOn]}>
            <View style={s.icon}><Icon name={icon} size={22} color={active ? theme.ink : theme.muted} /></View>
            <Txt role="small" center color={active ? theme.ink : theme.muted} style={[s.label, active && s.labelOn]}>{label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: theme.card, borderTopLeftRadius: d.round.lg, borderTopRightRadius: d.round.lg, shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.lg, shadowOffset: { width: 0, height: -d.gap.hair }, paddingBottom: d.gap.xs },
  sun: { position: 'absolute', left: 0, top: -d.gap.xs, width: d.tabs.sun, height: d.tabs.sun },
  tab: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: d.touch, minHeight: d.tabs.height - d.gap.xs, alignItems: 'center', justifyContent: 'flex-start', paddingTop: d.gap.sm },
  tabLarge: { flexBasis: 110 },
  tabOn: { backgroundColor: light.butter, borderRadius: d.round.lg },
  icon: { height: d.gap.xxl, justifyContent: 'center' },
  label: { marginTop: d.gap.xs },
  labelOn: { fontFamily: theme.bold },
});
