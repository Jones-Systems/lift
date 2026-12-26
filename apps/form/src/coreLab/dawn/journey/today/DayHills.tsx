import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { hop, Tap } from '../motion';
import { d, light, theme, Txt, useLarge } from '../ui';

export const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const g = d.schedule;

/** Seven suns over one hill. Choosing a day brings its sun up; choosing it again lets it set. */
export function DayHills({ days, toggle }: { days: readonly number[]; toggle(day: number): void }) {
  const large = useLarge();
  const [width, setWidth] = useState(0);
  if (large) {
    return (
      <View style={s.list}>
        {dayNames.map((name, i) => <DayPress key={name} day={i} on={days.includes(i)} toggle={toggle} style={s.listItem}><Txt role="strong">{name}</Txt></DayPress>)}
      </View>
    );
  }
  const step = width / 7;
  const path = g.lift + g.sun / 2;
  return (
    <View style={s.sky} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="dawn-week-sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.paper} />
            <Stop offset="0.45" stopColor={light.butter} />
            <Stop offset="1" stopColor={light.peach} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dawn-week-sky)" />
      </Svg>
      {!!width && (
        <Svg width={width} height={g.sky} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={`M${step / 2} ${path + g.dip}Q${width / 2} ${path - g.dip} ${width - step / 2} ${path + g.dip}`} fill="none"
            stroke={light.gold} strokeWidth={2.5} strokeDasharray="1 8" strokeLinecap="round" />
        </Svg>
      )}
      {!!width && dayNames.map((name, i) => <WeekSun key={name} index={i} on={days.includes(i)} x={step * (i + 0.5)} />)}
      <View pointerEvents="none" style={s.hill}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Path d="M0 28Q24 5 50 10T100 24V100H0Z" fill={light.water} />
          <Path d="M0 38Q26 14 50 17T100 36V100H0Z" fill={light.leaf} />
        </Svg>
      </View>
      <View style={s.columns}>
        {dayNames.map((name, i) => (
          <DayPress key={name} day={i} on={days.includes(i)} toggle={toggle} style={s.column}>
            <Txt role={days.includes(i) ? 'strong' : 'body'} tone={days.includes(i) ? 'ink' : 'muted'} center>{name.slice(0, 3)}</Txt>
          </DayPress>
        ))}
      </View>
    </View>
  );
}

function DayPress({ day, on, toggle, style, children }: {
  day: number; on: boolean; toggle(day: number): void; style: object; children: ReactNode;
}) {
  return (
    <Tap accessibilityRole="checkbox" accessibilityLabel={dayNames[day]} accessibilityState={{ checked: on }} {...webChoice('checkbox', { checked: on })}
      depth={0.94} onPress={() => { haptic('selection'); toggle(day); }} style={[style, style === s.listItem && on && s.listOn]}>
      {children}
    </Tap>
  );
}

function WeekSun({ index, on, x }: { index: number; on: boolean; x: number }) {
  const reduced = useReduceMotion();
  // Up, the suns follow the day's arc. Down, a rim still shows over the hill, so there is always something to tap.
  const arc = g.dip * ((index - 3) / 3) ** 2;
  const low = g.sky - g.words - g.peek + arc * 0.55;
  const high = g.lift + arc;
  const up = useSharedValue(reduced && on ? 1 : 0);
  const risen = useRef(false);
  useEffect(() => {
    // The week comes up day by day when the page opens. After that a tap moves its sun at once.
    const wait = risen.current ? 0 : index * 45;
    risen.current = true;
    up.value = reduced ? Number(on) : withDelay(wait, withSpring(Number(on), on ? { ...hop, stiffness: 120 } : { stiffness: 120, damping: 20 }));
    return () => cancelAnimation(up);
  }, [on, index, reduced, up]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: low + (high - low) * up.value }, { rotate: `${(up.value - 1) * 70}deg` }, { scale: 0.86 + 0.14 * up.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[s.sun, { left: x - g.sun / 2 }, motion]}>
      <Svg width="100%" height="100%" viewBox="0 0 46 46">
        {on && Array.from({ length: 10 }, (_, i) => (
          <G key={i} transform={`translate(23 23) rotate(${i * 36})`}><Path d="M-2.6 -17L-1.1 -22.4H1.1L2.6 -17Z" fill={light.goldDeep} /></G>
        ))}
        <Path d="M23 6C32.8 5.8 40 13.6 40 23C40 33 32.6 40 23 40C13.2 40 6 32.6 6 23C6 13.4 13.6 6.2 23 6Z" fill={on ? light.sun : light.rim}
          stroke={on ? undefined : light.unlitEdge} strokeWidth={2} strokeDasharray="4 4" />
        {on && <Path d="M6.2 25Q22 31 39.8 21C41 32.6 32.6 40 23 40C13.4 40 6.6 33 6.2 25Z" fill={light.sunDeep} />}
        {on && <Path d="M16 23.5L21 28.4L30 18.4" fill="none" stroke={theme.ink} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />}
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  sky: { height: g.sky, overflow: 'hidden' },
  sun: { position: 'absolute', top: 0, width: g.sun, height: g.sun },
  hill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: g.words + g.step },
  columns: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 0, justifyContent: 'flex-end', paddingBottom: d.gap.lg },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm, paddingHorizontal: d.gap.lg },
  listItem: { minHeight: d.touch + d.gap.sm, justifyContent: 'center', paddingHorizontal: d.gap.lg, borderRadius: d.round.full, backgroundColor: theme.soft },
  listOn: { backgroundColor: light.sun },
});
