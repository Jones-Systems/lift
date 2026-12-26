import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { useStudioFontScale } from '../../../typeScale';
import type { DayMark } from '../model';
import { Rise, Tap } from '../motion';
import { d, light, theme, Txt, useLarge } from '../ui';

const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const sum = (values: readonly (string | false)[]) => values.filter(Boolean).join(', ');

/** What a day holds, in words. */
export function dayWords({ done, planned, snack, today }: DayMark) {
  return sum([done && 'workout done', !done && planned && (today ? 'workout today' : 'workout planned'), snack && 'movement snack'])
    || 'rest day';
}
export const longDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** This week as the sun's own path: up through the middle of the week and down again. Every day opens. */
export function WeekSuns({ week, open }: { week: readonly DayMark[]; open(day: DayMark): void }) {
  const [width, setWidth] = useState(0);
  const scale = Math.min(useStudioFontScale(), 1.7);
  const large = useLarge();
  const scroll = useRef<ScrollView>(null);
  const middle = d.today.dayLetter + d.today.day / 2;
  const step = width / week.length;
  if (large) {
    // Bigger words need wider days, so the week goes sideways and opens on today.
    const wide = v3.size.pt62 * scale;
    return (
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.wide}
        onLayout={event => scroll.current?.scrollTo({ x: wide * (week.findIndex(day => day.today) + 0.5) - event.nativeEvent.layout.width / 2, animated: false })}>
        {week.map((day, i) => <Day key={day.date.getTime()} day={day} letter={letters[i]} open={open} size={d.today.day * scale} style={{ width: wide }} />)}
      </ScrollView>
    );
  }
  return (
    <View accessibilityLabel="This week" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={s.week}>
      {!!width && (
        <Svg pointerEvents="none" width={width} height={middle + d.today.arc + d.gap.sm} style={s.path}>
          <Path d={`M${step / 2} ${middle + d.today.arc}Q${width / 2} ${middle - d.today.arc} ${width - step / 2} ${middle + d.today.arc}`}
            fill="none" stroke={light.shade} strokeWidth={2.5} strokeDasharray="1 7" strokeLinecap="round" />
        </Svg>
      )}
      {week.map((day, i) => (
        <Rise key={day.date.getTime()} index={i} distance={18} tilt={i % 2 ? 4 : -4}
          style={[s.day, { marginTop: d.today.arc * ((i - 3) / 3) ** 2 }]}>
          <Day day={day} letter={letters[i]} open={open} size={d.today.day} />
        </Rise>
      ))}
    </View>
  );
}

function Day({ day, letter, size, open, style }: { day: DayMark; letter: string; size: number; open(day: DayMark): void; style?: ViewStyle }) {
  return (
    <Tap accessibilityLabel={`${day.today ? 'Today, ' : ''}${longDate(day.date)}: ${dayWords(day)}`} onPress={() => open(day)} depth={0.9} style={[s.press, style]}>
      <Txt role="small" tone={day.today ? 'ink' : 'muted'} center lines={1} style={day.today && s.todayWord}>{day.today ? 'Today' : letter}</Txt>
      <DaySun day={day} size={size} />
    </Tap>
  );
}

/** Done days are a full sun with a tick, planned days a ring to come, and today is lit. */
export function DaySun({ day, size = d.today.day }: { day: DayMark; size?: number }) {
  const { done, planned, today, snack } = day;
  const bright = done || today;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width="100%" height="100%" viewBox="0 0 42 42" style={StyleSheet.absoluteFill}>
        <Path d="M21 7A14 14 0 1 1 20.9 7Z" fill={theme.paper} />
        {done && Array.from({ length: 10 }, (_, i) => (
          <Path key={i} transform={`translate(21 21) rotate(${i * 36 + 8})`} d="M-2.6 -16L-1.2 -20.4Q0 -21 1.2 -20.4L2.6 -16Z" fill={light.goldDeep} />
        ))}
        {bright && <Path d="M21 4.5C31 4 37.6 11.6 37.5 21C37.4 31 30 37.6 21 37.5C11 37.4 4.4 30 4.5 21C4.6 11.4 12 4.9 21 4.5Z" fill={done ? light.sun : light.butter} />}
        {done && <Path d="M4.6 23Q20 28 37.4 19C38 30 30 37.6 21 37.5C11.4 37.4 5 31 4.6 23Z" fill={light.sunDeep} />}
        {!done && planned && <Path d="M21 4.5C31 4 37.6 11.6 37.5 21C37.4 31 30 37.6 21 37.5C11 37.4 4.4 30 4.5 21C4.6 11.4 12 4.9 21 4.5Z"
          fill={today ? 'none' : theme.paper} stroke={today ? light.goldDeep : light.unlitEdge} strokeWidth={today ? 2.6 : 2} strokeDasharray={today ? undefined : '4 4'} />}
      </Svg>
      <Txt role={bright ? 'strong' : 'body'} tone={bright || planned ? 'ink' : 'muted'} center>{day.date.getDate()}</Txt>
      {done && <View style={[s.badge, { right: -d.gap.hair, bottom: -d.gap.hair }]}><Icon name="check" size={12} color={theme.onAction} /></View>}
      {snack && <View style={[s.snack, { left: done || planned || today ? 0 : (size - d.today.snack) / 2 }]} />}
    </View>
  );
}

const s = StyleSheet.create({
  week: { flexDirection: 'row' },
  path: { position: 'absolute', left: 0, top: 0 },
  day: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  press: { alignItems: 'center' },
  wide: { flexGrow: 0 },
  todayWord: { fontFamily: theme.bold, minWidth: d.touch },
  badge: { position: 'absolute', width: d.today.badge, height: d.today.badge, borderRadius: d.round.full, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.action, borderWidth: v3.stroke.outline, borderColor: theme.paper },
  snack: { position: 'absolute', bottom: -d.gap.hair, width: d.today.snack, height: d.today.snack, borderRadius: d.round.full, backgroundColor: light.coral, borderWidth: v3.stroke.outline, borderColor: theme.paper },
});
