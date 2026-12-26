// The week as seven dots on one line. Their size says how much each day held, and the red dot glides to the day you
// are looking at. Today and Plan share it, so the red dot means the same thing in both.
import { StyleSheet, View } from 'react-native';
import { TODAY_ID, WEEK, type Day } from '../session/catalog';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { Glide } from './motion';
import { C, G, M, SIZE } from './tokens';
import { WEEK_LINE as W } from './today.tokens';
import { Tap, Txt } from './ui';

const size = (day: Day, done: boolean) => (day.kind === 'done' || (day.kind === 'today' && done) ? W.workout
  : { snack: W.snack, planned: W.planned, today: W.today, rest: W.rest, done: W.workout }[day.kind]);
const spoken = (day: Day, done: boolean) => `${day.id === TODAY_ID ? 'Today, ' : ''}${day.long}. ${day.id === TODAY_ID && done ? 'Done for today.' : day.note}`;

export function WeekLine({ selected, onSelect, doneToday, enter }: { selected: string; onSelect: (id: string) => void; doneToday: boolean; enter?: boolean }) {
  const { width, fontScale } = useStage();
  const pitch = Math.min(W.pitch, (width - W.edge * 2) / (WEEK.length - 1));
  const start = (width - pitch * (WEEK.length - 1)) / 2 - pitch / 2;
  const at = Math.max(0, WEEK.findIndex((day) => day.id === selected));
  const letter = 20 * fontScale;
  const middle = letter + W.gap + W.band / 2;
  return (
    <View style={[s.row, { paddingLeft: start }]}>
      {WEEK.map((day, index) => {
        const done = day.kind === 'done' || day.kind === 'snack' || (day.kind === 'today' && doneToday);
        const open = !done && day.kind !== 'rest';
        const chosen = index === at;
        return (
          <Tap key={day.id} testID={`t06-day-${day.id}`} accessibilityLabel={spoken(day, doneToday)} accessibilityState={{ selected: chosen }} onPress={() => onSelect(day.id)} style={[s.day, { width: pitch }]}>
            <Txt as={chosen ? 'smallStrong' : 'small'} color={chosen ? C.ink : C.quiet}>{day.letter}</Txt>
            <View style={s.band}><Dot size={size(day, doneToday)} color={open ? C.white : done ? C.ink : W.off} ring={open ? W.open : undefined} enter={enter} delay={index * M.waveStep * 2} /></View>
            <Txt as={chosen ? 'smallStrong' : 'small'} color={chosen ? C.ink : C.quiet}>{day.date}</Txt>
          </Tap>
        );
      })}
      <Glide x={start + at * pitch + (pitch - W.here) / 2} y={middle - W.here / 2} style={s.here}><Dot size={W.here} color={C.red} enter={enter} delay={M.swell} /></Glide>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row' },
  day: { minHeight: SIZE.target, alignItems: 'center', gap: W.gap, paddingBottom: G.m1 },
  band: { height: W.band, alignItems: 'center', justifyContent: 'center' },
  here: { position: 'absolute', left: 0, top: 0 },
});
