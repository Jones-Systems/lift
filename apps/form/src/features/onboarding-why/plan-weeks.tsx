// The next two weeks, sideways. Training days are lit; the rest are only dates. Tap one to see what it is.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { DAYS, type DayKey } from './model';
import { dateName, sessionNote, twoWeeks, weeksAfter } from './plan-logic';
import { P } from './plan-tokens';
import { size as Z, space as S } from './tokens';
import { T, useUi } from './ui';
import type { WorkoutSummary } from './Workout';
import { minutesText } from './workout-logic';

export function TwoWeeks({ days, count, minutes, from, done }: { days: readonly DayKey[]; count: number; minutes: number; from: Date; /** The finished workout: its day is behind you and the next one is lit. */ done: WorkoutSummary | null }) {
  const { c, scale } = useUi(), cells = useMemo(() => (done ? weeksAfter(days, done.date) : twoWeeks(days, from)), [days, from, done]), [picked, setPicked] = useState(done ? 1 : 0), k = Math.min(scale, 1.35);
  const chosen = cells.find((x) => x.session === picked) ?? cells[0];
  return (
    <View style={s.wrap}>
      <T role="heading" style={s.pad}>The next two weeks</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip} accessibilityLabel="The next two weeks">
        {cells.map((x) => {
          const on = x.session !== null, sel = on && x.session === picked, day = DAYS.find((d) => d.id === x.key)!;
          const mark = <View style={[s.mark, { width: P.dayMark * k, height: P.dayMark * k, borderRadius: P.dayMark * k / 2 }, on && { backgroundColor: sel ? c.light : c.fieldRaised }]}>{x.done ? <Icon name="check" size="notice" color={sel ? c.onLight : c.light} /> : <T role={on ? 'strong' : 'body'} color={sel ? c.onLight : on ? c.onField : c.onFieldSoft}>{x.date.getDate()}</T>}</View>;
          const label = <T role="small" color={on ? c.onField : c.onFieldSoft}>{day.mid}</T>;
          return on
            ? <Pressable key={x.date.getTime()} testID={`why-session-${x.session}`} accessibilityRole="button" accessibilityState={{ selected: sel }} accessibilityLabel={x.done ? `Done on ${dateName(x.date)}` : `Workout on ${dateName(x.date)}`} onPress={() => setPicked(x.session!)} style={[s.day, { width: P.day * k }]}>{label}{mark}</Pressable>
            : <View key={x.date.getTime()} style={[s.day, { width: P.day * k }]} aria-hidden>{label}{mark}</View>;
        })}
      </ScrollView>
      <View style={[s.pad, s.words]} accessibilityLiveRegion="polite">
        <T role="strong">{chosen.done ? `${dateName(chosen.date)}, done` : `${dateName(chosen.date)}, about ${minutes} minutes`}</T>
        <T role="small" tone="soft">{chosen.done && done ? `${done.sets} ${done.sets === 1 ? 'set' : 'sets'} in ${minutesText(done.seconds)}.` : `${sessionNote(picked, days.length)} ${count === 1 ? 'One exercise.' : `${count} exercises.`}`}</T>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { gap: S.m }, pad: { paddingHorizontal: Z.gutter }, strip: { paddingHorizontal: Z.gutter - S.xs }, day: { alignItems: 'center', gap: S.xs }, mark: { alignItems: 'center', justifyContent: 'center' }, words: { gap: S.hair },
});
