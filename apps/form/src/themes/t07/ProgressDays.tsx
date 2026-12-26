// The last thirteen weeks as a calendar: a square for each day, filled with the colour of what was lifted most. The weeks
// fill in one after the other, up to today, when the calendar comes into view.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { dateOf, itemVolume, mondayOf, weekStreak, type HistoryEntry } from '../core/history';
import { useInView } from '../core/inview';
import { Roll, Txt, useCalm } from './kit';
import { onInk, useRoom } from './ProgressChart';
import { springAt } from './ProgressMath';
import { c, fade, radius, sp } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const WEEKS = 13;
const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const LETTERS = ['M', '', 'W', '', 'F', '', ''] as const;
const SIDE = sp[20];
const GAP = 4;
const WEEK_MS = 55;
const DAY_MS = 14;
const FILL_MS = 1500;
const LINE = 2.5;

type Cell = { week: number; day: number; hollow: boolean };
type Paint = { fill: string; cells: Cell[] };

/** Every square of one colour as one path, each at its own moment of filling in. */
function squares(cells: readonly Cell[], pitch: number, clock: number): string {
  'worklet';
  let d = '';
  for (const cell of cells) {
    const p = springAt(clock - cell.week * WEEK_MS - cell.day * DAY_MS);
    const full = (pitch - GAP) * (cell.hollow ? 0.56 : 1);
    const size = full * (0.3 + 0.7 * p);
    const r = size * 0.28;
    const run = (size - 2 * r).toFixed(2);
    const x = (cell.week + 0.5) * pitch - size / 2;
    const y = (cell.day + 0.5) * pitch - size / 2;
    const turn = (dx: number, dy: number) => `a${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${dx.toFixed(2)} ${dy.toFixed(2)}`;
    d += `M${(x + r).toFixed(2)} ${y.toFixed(2)}h${run}${turn(r, r)}v${run}${turn(-r, r)}h-${run}${turn(-r, -r)}v-${run}${turn(r, -r)}Z`;
  }
  return d;
}

export function Days({ history }: { history: readonly HistoryEntry[] }) {
  const { ref, onLayout, seen } = useInView();
  const calm = useCalm();
  const pitch = (useRoom() - SIDE) / WEEKS;
  const streak = weekStreak(history);
  const { paints, perWeek } = useMemo(() => read(history), [history]);
  const clock = useSharedValue(calm ? FILL_MS : 0);
  useEffect(() => { if (seen && !calm) clock.value = withTiming(FILL_MS, { duration: FILL_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); }, [seen, calm, clock]);
  const months = monthMarks();
  const today = [{ week: WEEKS - 1, day: 0 - mondayOf(0), hollow: false }];
  return (
    <View ref={ref} onLayout={onLayout} style={s.card}>
      {streak ? (
        <View style={s.headline} accessible accessibilityRole="header" accessibilityLabel={`${streak} ${streak === 1 ? 'week' : 'weeks'} in a row`}>
          <Roll text={String(streak)} color={c.white} start /><Txt role="heading" color={c.white} hidden>{streak === 1 ? 'week in' : 'weeks in a row'}</Txt>
        </View>
      ) : <Txt role="heading" color={c.white} header>Your last 13 weeks</Txt>}
      <Txt role="body" color={c.white}>One square a day, in the colour you lifted most. Open squares are exercise snacks.</Txt>
      <View style={s.calendar} accessible accessibilityLabel={`Workouts each week, oldest first: ${perWeek.join(', ')}`}>
        <View style={s.months}>
          {months.map((mark) => <View key={mark.week} style={[s.month, { left: SIDE + mark.week * pitch }]}><Txt role="tiny" color={c.white} hidden>{mark.name}</Txt></View>)}
        </View>
        <View style={s.grid}>
          <View style={s.letters}>{LETTERS.map((letter, i) => <View key={i} style={[s.letter, { height: pitch }]}><Txt role="tiny" color={c.white} hidden>{letter}</Txt></View>)}</View>
          <Svg width={pitch * WEEKS} height={pitch * DAYS.length} aria-hidden>
            <Path d={squares(EMPTY, pitch, FILL_MS)} fill={c.white} opacity={fade.faint} />
            {paints.map((paint) => <Fill key={paint.fill} cells={paint.cells} pitch={pitch} clock={clock} fill={paint.fill} />)}
            <Path d={squares(today, pitch, FILL_MS)} fill="none" stroke={c.white} strokeWidth={LINE} />
          </Svg>
        </View>
      </View>
    </View>
  );
}

function Fill({ cells, pitch, clock, fill }: { cells: readonly Cell[]; pitch: number; clock: SharedValue<number>; fill: string }) {
  const props = useAnimatedProps(() => ({ d: squares(cells, pitch, clock.value) }), [cells, pitch]);
  const hollow = fill === OPEN;
  return <APath animatedProps={props} d={squares(cells, pitch, clock.value)} fill={hollow ? 'none' : fill} stroke={hollow ? c.white : undefined} strokeWidth={hollow ? LINE : 0} />;
}

const OPEN = 'open';
const dayOf = (week: number, day: number) => mondayOf(0) - (WEEKS - 1 - week) * 7 + day;
const EMPTY: readonly Cell[] = Array.from({ length: WEEKS }, (_, week) => DAYS.filter((day) => dayOf(week, day) <= 0).map((day) => ({ week, day, hollow: false }))).flat();

function read(history: readonly HistoryEntry[]): { paints: Paint[]; perWeek: number[] } {
  const paints = new Map<string, Cell[]>();
  const perWeek = Array.from({ length: WEEKS }, () => 0);
  EMPTY.forEach((cell) => {
    const entries = history.filter((entry) => entry.day === dayOf(cell.week, cell.day));
    const workouts = entries.filter((entry) => entry.kind === 'workout');
    if (!entries.length) return;
    perWeek[cell.week] += workouts.length;
    const most = workouts.flatMap((entry) => entry.items).sort((a, b) => itemVolume(b) - itemVolume(a))[0];
    const fill = most ? onInk(most.exerciseId) : OPEN;
    paints.set(fill, [...(paints.get(fill) ?? []), { ...cell, hollow: !most }]);
  });
  return { paints: [...paints].map(([fill, cells]) => ({ fill, cells })), perWeek };
}

/** Where each month's name goes: over its first Monday, unless the next month starts right after. */
function monthMarks(): { week: number; name: string }[] {
  const names = Array.from({ length: WEEKS }, (_, week) => ({ week, name: dateOf(dayOf(week, 0)).monthShort }));
  const starts = names.filter((mark, i) => i === 0 || mark.name !== names[i - 1].name);
  return starts.filter((mark, i) => !starts[i + 1] || starts[i + 1].week - mark.week > 1);
}

const s = StyleSheet.create({
  card: { marginHorizontal: sp[12], marginTop: sp[16], padding: sp[20], gap: sp[8], borderRadius: radius.blob, backgroundColor: c.ink },
  headline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[8] },
  calendar: { paddingTop: sp[8], gap: sp[4] },
  months: { minHeight: sp[20] },
  month: { position: 'absolute', top: 0 },
  grid: { flexDirection: 'row' },
  letters: { width: SIDE },
  letter: { justifyContent: 'center' },
});
