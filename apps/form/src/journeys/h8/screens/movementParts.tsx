import { View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../app';
import { dayMonth, dayNumber, history, loadText, monthName, monthShort, moves, type MoveId } from '../data/sample';
import { useGrow, useSeen } from '../parts/motion';
import { gradient } from '../parts/paint';
import { T } from '../parts/ui';
import { movement as s } from './movement.tokens';

type Point = { id: string; label: string; value: number };
/** What this movement has looked like: the heaviest set of each month, or repetitions at each visit. */
export function lately(move: MoveId, months: number) {
  const visits = history.filter(e => e.sets?.[move]?.length);
  if (!visits.length) return null;
  const sets = visits.flatMap(e => e.sets![move]!.map(x => ({ ...x, date: e.date })));
  if (moves[move].bodyweight) {
    const points = visits.slice(0, 6).reverse().map(e => ({ id: e.id, label: monthShort(e.date) + ' ' + dayNumber(e.date), value: e.sets![move]!.reduce((n, x) => n + x.reps, 0) }));
    const best = Math.max(...points.map(p => p.value)), last = visits[0];
    return { points, unit: 'reps', visits, sets, title: 'Repetitions, last ' + points.length + ' times',
      summary: points[points.length - 1].value + ' repetitions on ' + dayMonth(last.date) + '. The most in these ' + points.length + ' is ' + best + '.' };
  }
  const byMonth = new Map<string, Point>();
  for (const x of sets) {
    const key = x.date.slice(0, 7), before = byMonth.get(key);
    if (!before || before.value < x.load) byMonth.set(key, { id: key, label: monthShort(x.date), value: x.load });
  }
  const points = [...byMonth.values()].slice(0, months).reverse(), first = points[0], now = points[points.length - 1];
  const more = now.value - first.value;
  return { points, unit: 'lb', visits, sets, title: 'Heaviest set, month by month',
    summary: loadText(move, now.value) + ' so far in ' + monthName(now.id + '-01') + (more > 0 ? '. In ' + monthName(first.id + '-01') + ' it was ' + loadText(move, first.value) + '.' : ', the same as in ' + monthName(first.key + '-01') + '.') };
}

/** Columns that rise into place with their values above them. */
export function Columns({ points, unit, summary, pair }: { points: Point[]; unit: string; summary: string; pair?: boolean }) {
  const [ref, seen] = useSeen();
  const top = Math.max(...points.map(p => p.value));
  return <View ref={ref} accessible role="img" aria-label={summary} style={s.bars}>
    {points.map((p, i) => <Column key={p.id} {...p} of={p.value / top} text={String(pair ? p.value / 2 : p.value)} last={i === points.length - 1} dense={points.length > 8} skip={points.length > 8 && i % 2 === 1} seen={seen} delay={i * 70} unit={unit} />)}
  </View>;
}
function Column({ label, of, text, last, dense, skip, seen, delay }: Point & { of: number; text: string; last: boolean; dense: boolean; skip: boolean; seen: boolean; delay: number; unit: string }) {
  const { c, composed } = useTheme();
  const v = useGrow(seen, delay), full = s.tall * of;
  const bar = useAnimatedStyle(() => ({ height: Math.max(4, full * v.value) }));
  const tone = last ? c.chart : c.chart2, open = dense ? 6 : 14;
  return <View style={s.barSlot}>
    {!skip && <T role={dense ? 'note' : 'subheading'} color={last ? c.ink : c.soft} numberOfLines={1}>{text}</T>}
    <Reanimated.View style={[s.bar, { backgroundColor: tone, borderTopLeftRadius: composed ? 3 : open, borderTopRightRadius: open }, composed && gradient(`linear-gradient(90deg, #00000026 0%, #00000000 28%)`), bar]} />
    <T role="note" color={last ? c.ink : c.soft} numberOfLines={1}>{skip ? ' ' : dense ? label.slice(0, 1) : label}</T>
  </View>;
}
