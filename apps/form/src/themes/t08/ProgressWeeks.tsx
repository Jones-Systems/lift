// Weeks in a row, kept the way a naturalist would: one stem, one leaf for every week, larger for a fuller one.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { dateOf, weekStreak, type HistoryEntry } from '../core/history';
import { useInView } from '../core/inview';
import { c, DECIDED, InkDraw, jitter, noise, paint, smooth, sp, time, Txt, useBox, useMotion, type Point } from './kit';
import { recentWeeks } from './ProgressMath';
import { countWord } from './words';

const WEEKS = 16;
const TALL = 148;
/** Leaf length by how many workouts the week held. */
const LONG = [0, 32, 43, 55] as const;

export function WeeksInARow({ entries }: { entries: readonly HistoryEntry[] }) {
  const [box, measure] = useBox();
  const { ref, onLayout, seen } = useInView();
  const streak = weekStreak(entries);
  const weeks = useMemo(() => recentWeeks(entries, WEEKS), [entries]);
  const step = (box.w - sp[20]) / WEEKS;
  const stem = weeks.map((_, i): Point => [6 + step * (i + 0.4), 88 - i * 1.7 - Math.sin(i * 0.42 + 0.3) * 7 + jitter(4, i) * 1.2]);
  const tip: Point = [box.w - 4, 50];
  const since = dateOf(-2 - (streak - 1) * 7);
  const off = weeks.some((week) => !week.workouts);
  const months = weeks.map((week, i) => { const { monthShort } = dateOf(week.monday); return i === 0 || dateOf(weeks[i - 1].monday).monthShort !== monthShort ? monthShort : null; });
  return (
    <View style={styles.block}>
      <Txt role="heading" heading>{streak > 1 ? `${countWord(streak, true)} weeks in a row` : 'Week by week'}</Txt>
      <View ref={ref} onLayout={(event) => { measure(event); onLayout(); }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={{ height: TALL }}>
          {box.w ? (
            <>
              <Svg width={box.w} height={TALL} style={StyleSheet.absoluteFill}>
                <InkDraw d={smooth([[0, 96], ...stem, tip])} color={paint.sage.deep} width={2.2} on={seen} duration={1100} />
                <InkDraw d={smooth([[0, 97.6], ...stem.slice(0, 9).map(([x, y]): Point => [x, y + 1.7])])} color={c.pencil} width={0.9} opacity={0.7} on={seen} delay={200} duration={700} />
                {weeks.map((week, i) => (week.workouts ? null : <Path key={week.monday} d={`M${stem[i][0] - 2} ${stem[i][1] - 4}L${stem[i][0] + 2} ${stem[i][1] + 4}`} stroke={c.pencil} strokeWidth={1.6} strokeLinecap="round" />))}
              </Svg>
              {weeks.map((week, i) => (week.workouts ? <Leaf key={week.monday} at={stem[i]} up={i % 2 === 1} long={LONG[Math.min(3, week.workouts)]} index={i} now={i === weeks.length - 1} seen={seen} /> : null))}
            </>
          ) : null}
        </View>
        <View style={styles.months}>{months.map((month, i) => <View key={i} style={styles.month}>{month ? <Txt role="axis" color={c.pencil} style={styles.monthName}>{month}</Txt> : null}</View>)}</View>
      </View>
      <Txt color={c.inkSoft}>{streak > 1 ? `At least one workout every week since ${since.month} ${since.date}. ` : ''}Each leaf is a week, and a larger leaf is a fuller one.{off ? ' A bare stem is a week off.' : ''}</Txt>
    </View>
  );
}

function Leaf({ at, up, long, index, now, seen }: { at: Point; up: boolean; long: number; index: number; now: boolean; seen: boolean }) {
  const { reduceMotion } = useMotion();
  const grown = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) grown.value = 1;
    else if (seen) grown.value = withDelay(160 + index * 60, withTiming(1, { duration: time.draw, easing: DECIDED }));
  }, [seen, reduceMotion, grown, index]);
  const turn = (up ? 34 : 138) + jitter(6, index) * 9;
  const open = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn + (up ? 1 : -1) * (1 - grown.value) * 34}deg` }, { scale: 0.3 + grown.value * 0.7 }] }));
  const art = useMemo(() => {
    const l = long;
    const half = l * 0.21;
    const bend = jitter(12, index) * l * 0.06;
    const at2 = (x: number, y: number) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
    const side = (k: number) => `C${at2(k * half * 0.9, -l * 0.16)} ${at2(k * half * 1.24 + bend, -l * 0.52)} ${at2(bend, -l)}`;
    const back = (k: number) => `C${at2(k * half * 1.24 + bend, -l * 0.52)} ${at2(k * half * 0.9, -l * 0.16)} 0 0Z`;
    const rib = `M0 0C${at2(bend * 0.2, -l * 0.3)} ${at2(bend * 0.8, -l * 0.6)} ${at2(bend, -l * 0.96)}`;
    const veins = [0.26, 0.42, 0.58, 0.73].map((t) => {
      const x = bend * t;
      const reach = half * (1 - Math.abs(t - 0.42) * 1.5) * 0.6;
      return `M${at2(x, -l * t)}L${at2(x + reach, -l * (t + 0.13))}M${at2(x, -l * t)}L${at2(x - reach, -l * (t + 0.13))}`;
    }).join('');
    return { whole: `M0 0${side(-1)}${back(1)}`, shade: `M0 0${side(1)}C${at2(bend * 0.8, -l * 0.6)} ${at2(bend * 0.2, -l * 0.3)} 0 0Z`, rib, veins };
  }, [long, index]);
  const box = 120;
  return (
    <Reanimated.View style={[styles.leaf, { left: at[0] - box / 2, top: at[1] - box / 2, width: box, height: box }, open]}>
      <Svg width={box} height={box} viewBox={`${-box / 2} ${-box / 2} ${box} ${box}`}>
        {/* This week is still growing, so its leaf is only outlined and lightly washed. */}
        <Path d={art.whole} fill={now ? paint.sage.wash : paint.sage.mid} fillOpacity={now ? 1 : 0.62 + noise(7, index) * 0.3} transform="translate(0.9 0.7)" />
        {now ? null : <Path d={art.shade} fill={paint.sage.deep} fillOpacity={0.2} transform="translate(0.9 0.7)" />}
        <Path d={art.whole} fill="none" stroke={paint.sage.deep} strokeWidth={1.25} strokeLinejoin="round" />
        <Path d={art.rib} fill="none" stroke={paint.sage.deep} strokeWidth={1} />
        <Path d={art.veins} fill="none" stroke={paint.sage.deep} strokeWidth={0.6} strokeOpacity={0.75} strokeLinecap="round" />
      </Svg>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  block: { gap: sp[8] },
  leaf: { position: 'absolute' },
  months: { flexDirection: 'row', marginRight: sp[20] },
  month: { flex: 1, minHeight: sp[18] },
  monthName: { width: sp[60] },
});
