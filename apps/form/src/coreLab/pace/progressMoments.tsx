import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G } from 'react-native-svg';
import { useAppActive } from '../../features/onboarding/v3/useAppActive';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { p, Txt, useLarge } from './kit';
import { plural, shortDate, weightWord } from './model';
import { Counter, run, Stride, useSeen, useStill } from './motion';
import type { Exercise, strongestSet, weekSteps } from './progressData';
import { g } from './progress.tokens';

const Print = Animated.createAnimatedComponent(G);

/** One shoe print. It is drawn in outline ink first, and inks in as the walk reaches it. */
function Step({ x, y, tilt, done, walk, at }: { x: number; y: number; tilt: number; done: boolean; walk: { value: number }; at: number }) {
  const inked = useAnimatedProps(() => ({ opacity: Math.min(1, Math.max(0, walk.value - at)) }));
  const shoe = (fill: string) => <><Ellipse cx={3.5} cy={0} rx={7.5} ry={4.6} fill={fill} /><Ellipse cx={-8} cy={0.6} rx={3.9} ry={3.6} fill={fill} /></>;
  return (
    <G transform={`translate(${x} ${y}) rotate(${tilt})`}>
      {shoe(done ? p.color.coralBed : p.theme.line)}
      {done && <Print animatedProps={inked}>{shoe(p.color.coral)}</Print>}
    </G>
  );
}

/** Weeks as footfalls across the page, left foot then right foot. */
export function WeekWalk({ row, weeks, active }: ReturnType<typeof weekSteps>) {
  const still = useStill();
  const { ref, seen } = useSeen();
  const walk = useSharedValue(still ? weeks.length : 0);
  useEffect(() => { if (still) walk.value = weeks.length; else if (seen) walk.value = withDelay(120, withTiming(weeks.length, run(weeks.length * 95, Easing.linear))); }, [seen, still, walk, weeks.length]);
  const each = 324 / Math.max(6, weeks.length);
  const open = weeks.length > 0 && !weeks[weeks.length - 1].done;
  return (
    <View ref={ref} collapsable={false} style={s.walk}>
      <Txt role="title">{row > 1 ? `${row} weeks in a row` : 'Your weeks'}</Txt>
      <Txt role="detail" color={p.theme.muted}>
        {row > 1 ? `At least one workout in every one of them.${open ? ' This week is still open.' : ''}`
          : `A workout in ${active} of the last ${plural(weeks.length, 'week')}. Every one of them counts.`}
      </Txt>
      <View accessible accessibilityRole="image" accessibilityLabel={weeks.map(week => `Week of ${shortDate(week.from)}, ${week.done ? 'worked out' : 'no workout'}`).join('. ')}>
        <Svg width="100%" height={g.steps.high} viewBox={`0 0 350 ${g.steps.high}`}>
          {weeks.map((week, i) => {
            const bend = Math.sin(i / Math.max(1, weeks.length - 1) * Math.PI * 1.6) * 12;
            return <Step key={week.from} x={16 + each * (i + 0.5)} y={g.steps.high / 2 - bend + (i % 2 ? 9 : -9)} tilt={-Math.cos(i / Math.max(1, weeks.length - 1) * Math.PI * 1.6) * 14} done={week.done} walk={walk} at={i} />;
          })}
        </Svg>
      </View>
      {weeks.length > 1 && <View style={s.ends}>
        <Txt role="small" color={p.theme.muted}>{shortDate(weeks[0].from)}</Txt>
        <Txt role="small" color={p.theme.muted}>This week</Txt>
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
      <Txt role="small" color={p.theme.muted}>so far, on {shortDate(item.savedAt)}</Txt>
    </View>
  );
  return (
    <View ref={ref} collapsable={false}>
      <View style={s.best} accessible accessibilityLabel={`Strongest set so far. ${plural(entry.reps, 'rep')} of ${name}, ${weightWord(entry.kg, unit)}, ${shortDate(item.savedAt)}.`}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height={g.best.high}>
          <Circle cx={76} cy={g.best.high / 2} r={g.best.circle / 2 - 6} fill={lane?.bed ?? p.color.coralBed} />
          <Circle cx={170} cy={34} r={18} fill={p.color.sun} />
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

/** The three exercises done most, as overlapping circles. The area of each follows its number of sets. */
export function Favourites({ top }: { top: readonly Exercise[] }) {
  const large = useLarge();
  const most = top[0]?.sets ?? 1;
  const size = (sets: number) => Math.max(g.dots.least, g.dots.big * Math.sqrt(sets / most));
  const spots = [{ left: 0, top: 0 }, { right: 0, top: 0 }, { left: g.dots.third, bottom: 0 }] as const;
  return (
    <View style={s.fav}>
      <Txt role="title">{top[0].name} is your most-done exercise</Txt>
      {large ? top.map(one => (
        <View key={one.id} style={s.line}><View style={[s.bead, { backgroundColor: one.fill }]} /><Txt>{one.name}, {plural(one.sets, 'set')}</Txt></View>
      )) : (
        <View style={s.dots}>
          {top.map((one, i) => {
            const wide = size(one.sets);
            return (
              <View key={one.id} style={[s.dot, spots[i]]}>
                <Stride from={i === 0 ? 'left' : 'right'} index={i} far={40}>
                  <View accessible accessibilityLabel={`${one.name}, ${plural(one.sets, 'set')}`} style={[s.round, { width: wide, height: wide, borderRadius: wide / 2, backgroundColor: one.fill }]}>
                    <Txt role={i ? 'lead' : 'hero'} center>{one.sets}</Txt>
                    <Txt role="small" center>{i ? one.name : `sets of ${one.name.toLowerCase()}`}</Txt>
                  </View>
                </Stride>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  walk: { gap: p.space.xs },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  best: { height: g.best.high, marginHorizontal: -p.space.l },
  bestFigure: { position: 'absolute', left: -p.space.s, bottom: p.space.s },
  bestWords: { position: 'absolute', left: g.best.circle - p.space.m, right: p.space.l, top: 0, bottom: 0, justifyContent: 'center' },
  fav: { gap: p.space.m },
  line: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  bead: { width: p.size.bead, height: p.size.bead, borderRadius: p.size.bead / 2 },
  dots: { height: g.dots.high },
  dot: { position: 'absolute' },
  round: { alignItems: 'center', justifyContent: 'center', padding: p.space.m },
});
