import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useAppActive } from '../../features/onboarding/v3/useAppActive';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { p, Txt, useLarge } from './kit';
import { DAY, plural, shortDate, weightWord } from './model';
import { Counter, run, useSeen, useStill } from './motion';
import { monthName, type Exercise, type steadyWeeks, type strongestSet } from './progressData';
import { g } from './progress.tokens';

/** The weeks of one month, one dot each. Weeks with a workout fill in as the calendar is reached, month after month. */
function MonthOfWeeks({ label, weeks, index, seen }: { label?: string; weeks: readonly { from: number; done: boolean }[]; index: number; seen: boolean }) {
  const still = useStill();
  const ink = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (still) ink.value = 1; else if (seen) ink.value = withDelay(index * 70, withTiming(1, run(420))); }, [index, ink, seen, still]);
  const fill = useAnimatedStyle(() => ({ opacity: ink.value }));
  return (
    <View style={s.month}>
      {weeks.map(week => (
        <View key={week.from} style={s.weekDot}>{week.done && <Animated.View style={[s.weekDone, fill]} />}</View>
      ))}
      {label && <Txt role="small" color={p.color.mintDeep} center>{label}</Txt>}
    </View>
  );
}

/** How steadily the weeks have had a workout in them, with a small calendar that shows every one. It stands on the ground of the hill above it. */
export function SteadyWeeks({ row, since, open, months, active, of, now }: ReturnType<typeof steadyWeeks> & { now: number }) {
  const { ref, seen } = useSeen();
  const large = useLarge();
  const long = now - since > 28 * DAY;
  // Larger month names need more room than their column has, so then only the first and last are named.
  const ends = large || months.length > 9;
  return (
    <View ref={ref} collapsable={false} style={s.ground}>
      <Txt role="title">{row > 1 ? long ? `At least one workout a week since ${monthName(since, now)}` : `A workout in each of the last ${row} weeks` : `A workout in ${active} of the last ${plural(of, 'week')}`}</Txt>
      {open && row > 1 && <Txt role="detail" color={p.color.mintDeep}>This week still has room for one.</Txt>}
      <View style={s.months} accessible accessibilityRole="image" accessibilityLabel={`Weeks with a workout. ${months.map(month => `${month.name}, ${month.weeks.filter(week => week.done).length} of ${plural(month.weeks.length, 'week')}`).join('. ')}`}>
        {months.map((month, i) => <MonthOfWeeks key={month.name} label={ends ? undefined : month.label} weeks={month.weeks} index={i} seen={seen} />)}
      </View>
      {ends && <View style={s.ends}>
        <Txt role="small" color={p.color.mintDeep}>{months[0].label}</Txt>
        {months.length > 1 && <Txt role="small" color={p.color.mintDeep}>{months[months.length - 1].label}</Txt>}
      </View>}
    </View>
  );
}

/** The heaviest set so far, with the athlete showing it, on a circle that leaves the page. */
export function StrongestSet({ best, lane, unit }: { best: NonNullable<ReturnType<typeof strongestSet>>; lane?: Exercise; unit: 'lb' | 'kg' }) {
  const { ref, seen } = useSeen();
  const awake = useAppActive();
  const large = useLarge();
  const { entry, item, move } = best;
  const name = lane?.name ?? move?.name ?? 'Exercise';
  const words = (
    <View style={large ? undefined : s.bestWords}>
      <Txt role="lead">Strongest set</Txt>
      <Counter value={weightWord(entry.kg, unit)} size={entry.kg > 0 ? g.best.value : p.type.title[0]} color={lane?.deep ?? p.theme.ink} />
      <Txt role="body">{plural(entry.reps, 'rep')} of {name.toLowerCase()}</Txt>
      <Txt role="small" color={p.theme.muted}>on {shortDate(item.savedAt)}</Txt>
    </View>
  );
  return (
    <View ref={ref} collapsable={false}>
      <View style={s.best} accessible accessibilityLabel={`Strongest set so far. ${plural(entry.reps, 'rep')} of ${name}, ${weightWord(entry.kg, unit)}, ${shortDate(item.savedAt)}.`}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height={g.best.high}>
          <Circle cx={76} cy={g.best.high / 2} r={g.best.circle / 2 - 6} fill={lane?.bed ?? p.color.coralBed} />
        </Svg>
        <View style={s.bestFigure}>
          <PlannedGrip move={move && { ...move, kg: entry.kg }}>
            <PaperFigure decorative movement={lane?.movement ?? move?.movement ?? 'stand'} size={g.best.figure} state={seen ? 'demo' : 'still'} paused={!awake} />
          </PlannedGrip>
        </View>
        {!large && words}
      </View>
      {large && words}
    </View>
  );
}

/** A short bar that grows from its left end, as long as its share of the largest. */
function Share({ share, color, index }: { share: number; color: string; index: number }) {
  const still = useStill();
  const { ref, seen } = useSeen();
  const grown = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (still) grown.value = 1; else if (seen) grown.value = withDelay(index * 90, withTiming(1, run(600))); }, [grown, index, seen, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleX: grown.value }] }));
  return <View ref={ref} collapsable={false} style={s.share}><Animated.View style={[s.shareBar, { width: `${Math.round(share * 100)}%`, backgroundColor: color }, motion]} /></View>;
}

/** Two or three plain totals side by side. With larger text each one takes a line of its own. */
export function Figures({ items }: { items: readonly { value: string; word: string; bar?: { share: number; color: string } }[] }) {
  const large = useLarge();
  return (
    <View style={large ? s.figureList : s.figures}>
      {items.map(({ value, word, bar }, i) => (
        <View key={word} style={large ? s.figureLine : s.figure} accessible accessibilityLabel={`${value} ${word}`}>
          {bar && <Share {...bar} index={i} />}
          <Counter value={value} size={g.figures.value} />
          <Txt role="detail" color={p.theme.muted}>{word}</Txt>
        </View>
      ))}
    </View>
  );
}

/** The three exercises done most, by number of sets. */
export function MostDone({ top }: { top: readonly Exercise[] }) {
  return (
    <View style={s.most}>
      <Txt role="title">What you do most</Txt>
      <Figures items={top.map(one => ({ value: String(one.sets), word: `${one.sets === 1 ? 'set' : 'sets'} of ${one.name.toLowerCase()}`, bar: { share: one.sets / top[0].sets, color: one.fill } }))} />
    </View>
  );
}

const s = StyleSheet.create({
  ground: { marginHorizontal: -p.space.l, paddingHorizontal: p.space.l, paddingTop: p.space.l, paddingBottom: p.space.xxl, gap: p.space.s, backgroundColor: p.color.mintBed, borderBottomRightRadius: g.weeks.bend },
  months: { flexDirection: 'row', paddingTop: p.space.s },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  month: { flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: 'center', justifyContent: 'flex-end', gap: p.space.xs + p.space.xxs },
  weekDot: { width: g.weeks.dot, height: g.weeks.dot, borderRadius: g.weeks.dot / 2, borderWidth: g.weeks.ring, borderColor: p.color.mint },
  weekDone: { position: 'absolute', left: -g.weeks.ring, top: -g.weeks.ring, width: g.weeks.dot, height: g.weeks.dot, borderRadius: g.weeks.dot / 2, backgroundColor: p.color.mintDeep },
  best: { height: g.best.high, marginHorizontal: -p.space.l },
  bestFigure: { position: 'absolute', left: -p.space.s, bottom: p.space.s },
  bestWords: { position: 'absolute', left: g.best.circle - p.space.m, right: p.space.l, top: 0, bottom: 0, justifyContent: 'center' },
  most: { gap: p.space.m },
  figures: { flexDirection: 'row', gap: p.space.ml },
  figure: { flex: 1 },
  figureList: { gap: p.space.m },
  figureLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
  share: { width: '100%', paddingBottom: p.space.xs },
  shareBar: { height: g.figures.bar, borderRadius: p.radius.pill, transformOrigin: 'left' },
});
