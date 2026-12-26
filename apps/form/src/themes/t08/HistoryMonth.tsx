// A month as one painted line: every day is a mark along it, a workout is a puddle of paint as large as the weight it held.
// Pressing a day opens what was written on it.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { dateOf, entryVolume, itemVolume, longDate, type HistoryEntry } from '../core/history';
import { useInView } from '../core/inview';
import { EXERCISES, type Area, type ExerciseId } from '../core/library';
import { AREA_PAINT, blot, c, DECIDED, InkDraw, jitter, noise, paint, PencilCircle, smooth, sp, Tap, time, Txt, useBox, useMotion, type PaintName, type Point } from './kit';
import { minutesText, weightText } from './HistoryWords';

const TALL = 62;
const EDGE = 16;
const [LEAST, MOST] = [15, 30];

/** Paint for a whole workout: the part of the body it worked most, or plum when it went all the way round. */
export function dayPaint(entry: HistoryEntry): PaintName {
  const areas = new Map<Area, number>();
  for (const item of entry.items) areas.set(EXERCISES[item.exerciseId].area, (areas.get(EXERCISES[item.exerciseId].area) ?? 0) + itemVolume(item) + 1);
  if (areas.size > 2) return 'plum';
  return AREA_PAINT[[...areas].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'legs'];
}
const heldIn = (entry: HistoryEntry, only: ExerciseId | null) => (only ? entry.items.filter((item) => item.exerciseId === only).reduce((sum, item) => sum + itemVolume(item), 0) : entryVolume(entry));

export function PaintedMonth({ entries, only, open, onOpen }: { /** One month, newest first. */ entries: readonly HistoryEntry[]; only: ExerciseId | null; open: string | null; onOpen: (id: string) => void }) {
  const [box, measure] = useBox();
  const { ref, onLayout, seen } = useInView();
  const first = dateOf(entries[0].day);
  const dayOne = entries[0].day - first.date + 1;
  const count = new Date(Date.UTC(first.year, first.monthIndex + 1, 0)).getUTCDate();
  const gap = (box.w - EDGE * 2) / (count - 1);
  const seed = first.monthIndex + 3;
  const at = (date: number): Point => [EDGE + gap * (date - 1), TALL / 2 + Math.sin(date * 0.34 + seed) * 6 + Math.sin(date * 0.13 + seed * 2) * 5];
  const workouts = entries.filter((entry) => entry.kind === 'workout').reverse();
  const most = Math.max(1, ...workouts.map((entry) => heldIn(entry, only)));
  const walked = Math.min(count, 1 - dayOne);
  const dates = Array.from({ length: count }, (_, i) => i + 1);
  const worked = new Set(workouts.map((entry) => dateOf(entry.day).date));
  const snacked = new Set(entries.filter((entry) => entry.kind === 'snack').map((entry) => dateOf(entry.day).date));
  return (
    <View ref={ref} onLayout={(event) => { measure(event); onLayout(); }} role="group" aria-label={`${first.month}, day by day`} style={styles.month}>
      {box.w ? (
        <>
          <View pointerEvents="none" style={styles.art}>
            <Svg width={box.w} height={TALL}>
              {walked > 1 ? <InkDraw d={smooth(dates.filter((date) => date <= walked).map(at))} color={c.pencil} width={1.4} opacity={0.75} on={seen} duration={900} /> : null}
              {dates.map((date) => {
                const [x, y] = at(date);
                if (worked.has(date)) return null;
                if (snacked.has(date)) return <Path key={date} d={blot(10, 10, date, 0.1, 9)} transform={`translate(${x - 5} ${y - 5})`} fill={paint.honey.mid} stroke={paint.honey.deep} strokeWidth={0.9} strokeOpacity={0.6} />;
                return <Circle key={date} cx={x} cy={y} r={date > walked ? 1.1 : 1.5} fill={date > walked ? c.pencilPale : c.pencil} />;
              })}
            </Svg>
          </View>
          {workouts.map((entry, i) => {
            const { date } = dateOf(entry.day);
            const middle = (other: HistoryEntry | undefined, end: number) => (other ? (at(dateOf(other.day).date)[0] + at(date)[0]) / 2 : end);
            const from = Math.max(at(date)[0] - sp[36], middle(workouts[i - 1], 0));
            const to = Math.min(at(date)[0] + sp[36], middle(workouts[i + 1], box.w));
            const wide = LEAST + Math.sqrt(heldIn(entry, only) / most) * (MOST - LEAST);
            const here = open === entry.id;
            return (
              <Tap key={entry.id} accessibilityLabel={`${longDate(entry.day)}: ${entry.title}, ${minutesText(entry.minutes)}, ${weightText(entry)}`} accessibilityHint={here ? 'Closes this day' : 'Opens this day under the month'} accessibilityState={{ expanded: here }}
                onPress={() => onOpen(entry.id)} style={[styles.day, { left: from, width: to - from }]}>
                <Dab x={at(date)[0] - from} y={at(date)[1]} wide={wide} tone={dayPaint(entry)} seed={date} index={i} on={here} seen={seen} />
                <View style={[styles.date, { left: at(date)[0] - from - sp[16] }]}><Txt role="axis" color={here ? c.ink : c.pencil} align="center">{date}</Txt></View>
              </Tap>
            );
          })}
        </>
      ) : null}
    </View>
  );
}

function Dab({ x, y, wide, tone, seed, index, on, seen }: { x: number; y: number; wide: number; tone: PaintName; seed: number; index: number; on: boolean; seen: boolean }) {
  const { reduceMotion } = useMotion();
  const spread = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) spread.value = 1;
    else if (seen) spread.value = withDelay(120 + index * 70, withTiming(1, { duration: time.draw, easing: DECIDED }));
  }, [seen, reduceMotion, spread, index]);
  const bloom = useAnimatedStyle(() => ({ transform: [{ scale: 0.35 + spread.value * 0.65 }] }));
  const tall = wide * (0.86 + noise(seed, 5) * 0.16);
  const { rim, pool } = useMemo(() => ({ rim: blot(wide, tall, seed, 0.09, 14), pool: blot(wide * 0.62, tall * 0.56, seed + 4, 0.16, 11) }), [wide, tall, seed]);
  return (
    <Reanimated.View pointerEvents="none" style={[styles.dab, { left: x - wide / 2, top: y - tall / 2 }, bloom]}>
      <PencilCircle on={on} seed={seed} spread={5} width={2}>
        <Svg width={wide} height={tall}>
          <Path d={rim} fill={paint[tone].mid} fillOpacity={0.88} />
          <Path d={pool} fill={paint[tone].deep} fillOpacity={0.16} transform={`translate(${wide * (0.2 + jitter(seed, 8) * 0.08)} ${tall * 0.26})`} />
          <Path d={rim} fill="none" stroke={paint[tone].deep} strokeWidth={0.9} strokeOpacity={0.4} />
        </Svg>
      </PencilCircle>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  month: { minHeight: sp[80] },
  art: { position: 'absolute', left: 0, top: 0 },
  day: { position: 'absolute', top: 0, bottom: 0 },
  dab: { position: 'absolute' },
  date: { position: 'absolute', bottom: 0, width: sp[32] },
});
