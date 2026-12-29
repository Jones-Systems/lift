import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { sameDay } from '../../../demoStore';
import { weekday, type Snack } from '../model';
import { Tap } from '../motion';
import { d, IconButton, Txt, useGround, useGutter, useLarge } from '../ui';
import { fullDate, tally, type Saved } from './data';
import { g } from './tokens';

const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** One month at a time. A filled day holds a workout, a dot marks a snack, and tapping either goes to it in the list. */
export function Calendar({ workouts, snacks, now, go }: { workouts: readonly Saved[]; snacks: readonly Snack[]; now: number; go(day: Date): void }) {
  const ground = useGround();
  const gutter = useGutter();
  const large = useLarge();
  const { width } = useWindowDimensions();
  const [back, setBack] = useState(0);
  const today = new Date(now);
  const first = new Date(today.getFullYear(), today.getMonth() - back, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const oldest = Math.min(...workouts.map(item => item.savedAt), ...snacks.map(item => item.at));
  const cell = Math.max(large ? (width - gutter * 2) / 7 : 0, g.cell), size = Math.min(cell, (width - gutter * 2) / 7) - d.gap.xs;
  return (
    <View>
      <View style={s.head}>
        <Txt role="strong" style={s.fill}>{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Txt>
        <IconButton label="Earlier month" icon="chevron-left" onPress={() => setBack(back + 1)} disabled={oldest >= first.getTime()} />
        <IconButton label="Later month" icon="chevron-right" onPress={() => setBack(back - 1)} disabled={!back} />
      </View>
      <View style={s.grid} aria-hidden>{letters.map((letter, i) => <View key={i} style={s.cell}><Txt role="small" tone="muted">{letter}</Txt></View>)}</View>
      <View style={s.grid}>
        {Array.from({ length: weekday(first) }, (_, i) => <View key={`gap-${i}`} style={s.cell} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(first.getFullYear(), first.getMonth(), i + 1), time = date.getTime(), isToday = sameDay(time, now);
          const own = workouts.filter(item => sameDay(item.savedAt, time)).length, bites = snacks.filter(item => sameDay(item.at, time)).length;
          const mark = (
            <View style={[s.day, { width: size, height: size }, isToday && { backgroundColor: ground.panelOn }, own > 0 && { backgroundColor: ground.mark }]}>
              <Txt role={own ? 'strong' : 'small'} center lines={1} style={d.type.small} color={own ? ground.onMark : bites || isToday ? ground.ink : ground.muted}>{i + 1}</Txt>
              {bites > 0 && <View style={[s.dot, { backgroundColor: own ? ground.onMark : g.snack.deep }]} />}
            </View>
          );
          return own + bites > 0 ? (
            <Tap key={i} accessibilityLabel={`${fullDate(time)}, ${tally(own, bites)}`} accessibilityHint="Goes to this day in the list"
              onPress={() => { haptic('selection'); go(date); }} style={[s.cell, { height: cell }]}>{mark}</Tap>
          ) : <View key={i} aria-hidden style={[s.cell, { height: cell }]}>{mark}</View>;
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center' },
  day: { alignItems: 'center', justifyContent: 'center', borderRadius: d.round.sm },
  dot: { position: 'absolute', bottom: d.gap.xs, width: g.mark.snack, height: g.mark.snack, borderRadius: g.mark.snack / 2 },
});
