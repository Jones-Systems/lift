import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { webChoice } from '../../../features/shared/webChoice';
import type { Tab } from '../../Tabs';
import { useStudioFontScale } from '../../typeScale';
import { lift, Tap } from './motion';
import { face, leaf, shade } from './tokens';
import { d, On, Txt, useGround, useLarge } from './ui';

const nav: [Tab, IconName, string][] = [
  ['today', 'house', 'Today'], ['plan', 'calendar-days', 'Plan'], ['workout', 'dumbbell', 'Workout'],
  ['coach', 'message-circle', 'Coach'], ['progress', 'chart-no-axes-combined', 'Progress'],
];

// The marker keeps its place between pages, so it can travel from the tab you left to the one you chose.
let resting: Tab | undefined;

export function Tabs(props: { current: Tab; select(tab: Tab): void }) {
  return <On ground="leaf"><Bar {...props} /></On>;
}

function Bar({ current, select }: { current: Tab; select(tab: Tab): void }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const large = useLarge();
  const scale = useStudioFontScale();
  // Large words need two rows. A short phone keeps one row instead: larger signs, with the words at their usual size.
  const signs = useWindowDimensions().height < 720 && large;
  const rows = large && !signs;
  const [width, setWidth] = useState(0);
  const step = width / nav.length;
  const at = nav.findIndex(([key]) => key === current);
  const from = useRef(Math.max(0, nav.findIndex(([key]) => key === (resting ?? current))));
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    resting = current;
    if (!step) return;
    const place = (index: number) => step * (index + 0.5) - d.tabs.pill / 2;
    if (!placed.current) x.value = place(from.current);
    placed.current = true;
    x.value = reduced || from.current === at ? place(at) : withTiming(place(at), { duration: 280, easing: lift });
    from.current = at;
    return () => cancelAnimation(x);
  }, [at, current, reduced, step, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityRole="tablist" style={s.bar} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {!!step && !large && (
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[s.pill, { backgroundColor: ground.action }, pill]} />
      )}
      <View style={[s.row, rows && s.rows]}>
        {nav.map(([key, icon, label]) => {
          const active = key === current;
          return (
            <Tap key={key} accessibilityRole="tab" accessibilityLabel={label} testID={`tab-${key}`} accessibilityState={{ selected: active }}
              {...webChoice('tab', { selected: active })} onPress={() => { haptic('selection'); select(key); }}
              style={[s.tab, rows && s.tabLarge, large && active && { backgroundColor: ground.panelOn, borderRadius: d.round.md }]}>
              <View style={s.icon}><Icon name={icon} size={signs ? 30 : 22} color={active && !large ? ground.onAction : active ? ground.ink : ground.muted} /></View>
              <Txt role="small" center color={active ? ground.ink : ground.muted}
                style={[active && s.on, signs && { fontSize: d.type.small.fontSize / scale, lineHeight: d.type.small.lineHeight / scale }]}>{label}</Txt>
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
  bar: { backgroundColor: leaf.back, paddingBottom: d.gap.sm, shadowColor: shade.soft, shadowOpacity: d.tabs.lift, shadowRadius: d.gap.md, shadowOffset: { width: 0, height: -d.gap.hair } },
  pill: { position: 'absolute', left: 0, top: d.gap.sm, width: d.tabs.pill, height: d.tabs.pillTall, borderRadius: d.round.full },
  tab: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: d.touch, minHeight: d.tabs.height, alignItems: 'center', justifyContent: 'flex-start', paddingTop: d.gap.sm, gap: d.gap.xs },
  tabLarge: { flexBasis: 125 },
  icon: { height: d.tabs.pillTall, justifyContent: 'center' },
  on: { fontFamily: face.strong },
});
