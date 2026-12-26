import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { useStudioFontScale } from '../../../typeScale';
import type { DayMark } from '../model';
import { Rise, Tap } from '../motion';
import { d, light, theme, Txt, useLarge } from '../ui';
import { ArcLine, ArcSun, dipAt } from './DayArc';

const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** A sun cut from paper by hand, so never quite round. */
const disc = 'M21 4.5C31 4 37.6 11.6 37.5 21C37.4 31 30 37.6 21 37.5C11 37.4 4.4 30 4.5 21C4.6 11.4 12 4.9 21 4.5Z';

/** What a day holds, in words. `sun` is true where today's workout waits, which may be another day. */
export function dayWords({ done, planned, snack, today }: DayMark, sun = false) {
  const parts = [
    done ? 'workout done' : sun && !today ? 'today’s workout, moved here'
      : planned ? today ? 'workout today' : 'workout planned' : sun && 'an extra workout, if you’d like',
    snack && 'exercise snack',
  ];
  return parts.filter(Boolean).join(', ') || (today ? 'nothing planned' : 'rest day');
}
export const longDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/**
 * This week as the sun's own path: up through the middle of the week and down again. Every day opens.
 * `sun` counts days from Monday to wherever today's workout waits. Past Sunday it has left this week.
 */
export function WeekSuns({ week, sun, open }: { week: readonly DayMark[]; sun?: number; open(day: DayMark): void }) {
  const [width, setWidth] = useState(0);
  const scale = Math.min(useStudioFontScale(), 1.7);
  const large = useLarge();
  const scroll = useRef<ScrollView>(null);
  if (large) {
    // Bigger words need wider days, so the week goes sideways and opens on today.
    const wide = v3.size.pt62 * scale;
    return (
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.wide}
        onLayout={event => scroll.current?.scrollTo({ x: wide * (week.findIndex(day => day.today) + 0.5) - event.nativeEvent.layout.width / 2, animated: false })}>
        {week.map((day, i) => <Day key={day.date.getTime()} day={{ ...day, snack: false }} sun={i === sun} letter={letters[i]} open={open} size={d.today.day * scale} style={{ width: wide }} />)}
      </ScrollView>
    );
  }
  const arc = { width, crest: d.today.dayLetter + d.today.day / 2, dip: d.today.arc };
  return (
    <View accessibilityLabel="This week" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={s.week}>
      {!!width && <ArcLine {...arc} open={d.today.day / 2 - d.gap.xs} />}
      {!!width && sun !== undefined && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Rise index={Math.max(0, week.findIndex(day => day.today))} distance={18} tilt={0} style={StyleSheet.absoluteFill}>
            {/* Past Sunday it goes all the way down, so no half sun is left at the edge. */}
            <ArcSun {...arc} at={sun < week.length ? sun : week.length + 1} size={d.today.day}><LitDisc /></ArcSun>
          </Rise>
        </View>
      )}
      {week.map((day, i) => (
        <Rise key={day.date.getTime()} index={i} distance={18} tilt={i % 2 ? 4 : -4} style={[s.day, { marginTop: dipAt(i, d.today.arc) }]}>
          <Day day={day} sun={i === sun} loose letter={letters[i]} open={open} size={d.today.day} />
        </Rise>
      ))}
      {week.some(day => day.snack) && (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.key}>
          <Rise distance={18} tilt={0}><View style={s.keyed}><View style={s.dot} /><Txt role="small" tone="muted">snack</Txt></View></Rise>
        </View>
      )}
    </View>
  );
}

function Day({ day, sun, loose, letter, size, open, style }: {
  day: DayMark; sun: boolean; loose?: boolean; letter: string; size: number; open(day: DayMark): void; style?: ViewStyle;
}) {
  return (
    <Tap accessibilityLabel={`${day.today ? 'Today, ' : ''}${longDate(day.date)}: ${dayWords(day, sun)}`} onPress={() => open(day)} depth={0.9} style={[s.press, style]}>
      <Txt role="small" tone={day.today ? 'ink' : 'muted'} center lines={1} style={day.today && s.todayWord}>{day.today ? 'Today' : letter}</Txt>
      <DaySun day={day} sun={sun} loose={loose} size={size} />
    </Tap>
  );
}

/** Where today's workout waits. */
const LitDisc = () => (
  <Svg width="100%" height="100%" viewBox="0 0 42 42">
    <Path d={disc} fill={light.butter} stroke={light.goldDeep} strokeWidth={2.6} />
  </Svg>
);

/** A done day is a gold disc with a tick, a planned day a ring to come. With `loose`, the week draws the lit sun so it can travel. */
export function DaySun({ day, sun = false, loose, size = d.today.day }: { day: DayMark; sun?: boolean; loose?: boolean; size?: number }) {
  const { done, planned, today, snack } = day;
  const marked = done || sun || planned;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={StyleSheet.absoluteFill}>
        {done ? (
          <Svg width="100%" height="100%" viewBox="0 0 42 42">
            <Path d={disc} fill={light.sun} />
            <Path d="M4.6 23Q20 28 37.4 19C38 30 30 37.6 21 37.5C11.4 37.4 5 31 4.6 23Z" fill={light.sunDeep} />
          </Svg>
        ) : sun ? !loose && <LitDisc /> : planned && (
          <Svg width="100%" height="100%" viewBox="0 0 42 42"><Path d={disc} fill="none" stroke={light.unlitEdge} strokeWidth={2} strokeDasharray="4 4" /></Svg>
        )}
      </View>
      <Txt role={done || sun || today ? 'strong' : 'body'} tone={marked || today ? 'ink' : 'muted'} center>{day.date.getDate()}</Txt>
      {done && <View style={[s.badge, { right: -d.gap.hair, bottom: -d.gap.hair }]}><Icon name="check" size={12} color={theme.onAction} /></View>}
      {snack && <View style={[s.dot, s.snack, { left: marked ? 0 : (size - d.today.snack) / 2 }]} />}
    </View>
  );
}

/** What the marks on a calendar mean. */
export function DayKey({ snack }: { snack: boolean }) {
  return (
    <View style={s.keys}>
      <View style={s.keyed}><View style={s.sample}><Icon name="check" size={12} color={theme.onAction} /></View><Txt role="small" tone="muted">Done</Txt></View>
      <View style={s.keyed}><View style={s.ring} /><Txt role="small" tone="muted">Planned</Txt></View>
      {snack && <View style={s.keyed}><View style={s.dot} /><Txt role="small" tone="muted">Exercise snack</Txt></View>}
    </View>
  );
}

const mark = { width: d.today.badge, height: d.today.badge, borderRadius: d.round.full } as const;
const s = StyleSheet.create({
  week: { flexDirection: 'row' },
  day: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  press: { alignItems: 'center' },
  wide: { flexGrow: 0 },
  todayWord: { fontFamily: theme.bold, minWidth: d.touch },
  badge: { position: 'absolute', ...mark, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.action, borderWidth: v3.stroke.outline, borderColor: theme.paper },
  dot: { width: d.today.snack, height: d.today.snack, borderRadius: d.round.full, backgroundColor: light.matDeep, borderWidth: v3.stroke.outline, borderColor: theme.paper },
  snack: { position: 'absolute', bottom: -d.gap.hair },
  // The key sits in the empty corner beside the window, so it takes no height of its own.
  key: { position: 'absolute', left: 0, top: d.today.dayLetter + d.today.day + d.today.arc + d.gap.sm },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.lg, rowGap: d.gap.xs, marginBottom: d.gap.xs },
  keyed: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  sample: { ...mark, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.action },
  ring: { ...mark, borderWidth: v3.stroke.outline, borderStyle: 'dashed', borderColor: light.unlitEdge },
});
