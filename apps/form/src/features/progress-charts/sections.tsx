// What sits under the total in every design: how the main lifts are moving, body weight over time, and the way to past
// workouts. Both charts cover a long stretch, because neither one says much from one day to the next.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { motionDuration } from '../shared/motion';
import { L, t } from '../shared/tokens';
import { selectionHaptic, Txt } from '../shared/ui';
import { chartLine, chartOpacity, chartSize } from './charttokens';
import {
  bodyWeightText, commas, inUnit, loadText, longDate, mainLifts, plural, sameFilter, shortDate, smoothed, strengthOf, weightStretch,
  type Exercise, type Strength, type Unit,
} from './model';
import { Arrive, AxisText, PointTag, Scrubber, TextLink, useChartTheme, useRoomy, useSeen, useWidth, type ProgressProps } from './parts';
import { smoothPath } from './paths';
import { Star } from './Star';

const LIFTS = 4;

export function Sections(props: ProgressProps & { onLift: (exercise: Exercise) => void }) {
  return (
    <View style={s.sections}>
      <Lifts {...props} />
      <BodyWeight {...props} />
      <TextLink testID="pc-past" label="All past workouts" onPress={() => props.onHistory(null)} />
    </View>
  );
}

const bestText = (exercise: Exercise, value: number, unit: Unit) => (exercise.bodyWeight ? plural(value, 'rep') : loadText({ exercise, set: { exercise: exercise.id, reps: 0, lb: value }, pounds: 0 }, unit));
function changeText({ now, then, when }: Strength, exercise: Exercise, unit: Unit): string {
  if (then === null) return 'Just started';
  const gap = exercise.bodyWeight ? now - then : Math.round(inUnit(now, unit)) - Math.round(inUnit(then, unit));
  if (!gap) return `Same as ${when}`;
  const size = commas(Math.abs(gap));
  return `${gap > 0 ? '+' : '−'}${size} ${exercise.bodyWeight ? (size === '1' ? 'rep' : 'reps') : unit} ${when === 'a year ago' ? 'in a year' : `since ${when.replace('in ', '')}`}`;
}

/** The best set in each quarter, as a small staircase that shows years of slow change at a glance. */
function Lifts({ log, unit, favorites, filter, onLift }: ProgressProps & { onLift: (exercise: Exercise) => void }) {
  const theme = useChartTheme();
  const roomy = useRoomy();
  const lifts = useMemo(() => mainLifts(log, favorites, LIFTS).flatMap((exercise) => { const strength = strengthOf(log, exercise); return strength ? [{ exercise, strength }] : []; }), [log, favorites]);
  return (
    <View testID="pc-lifts">
      <Txt role="sectionTitle" accessibilityRole="header">Your lifts</Txt>
      <Txt role="meta" tone="secondary">{lifts.some(({ strength }) => strength.steps.length > 1) ? 'Your best set over time' : 'Your best set so far'}</Txt>
      <View style={s.lifts}>
        {lifts.map(({ exercise, strength }) => {
          const on = sameFilter(filter, { kind: 'exercise', id: exercise.id });
          const best = bestText(exercise, strength.now, unit);
          const change = changeText(strength, exercise, unit);
          return (
            <Pressable key={exercise.id} testID={`pc-lift-${exercise.id}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${exercise.name}, best set ${best}, ${change}. Show it in the chart`}
              onPress={() => { selectionHaptic(); onLift(exercise); }} style={({ pressed }) => [s.lift, roomy && s.liftRoomy, pressed && s.pressed]}>
              <View style={s.words}>
                <View style={s.name}><Txt role="bodyStrong" style={s.shrink}>{exercise.name}</Txt>{favorites.includes(exercise.id) ? <Star on size={L.icon.status} /> : null}</View>
                <Txt role="meta" tone="secondary">{`${best} · ${change}`}</Txt>
              </View>
              {strength.steps.length > 1 ? <Staircase strength={strength} color={theme.area[exercise.area]} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Staircase({ strength, color }: { strength: Strength; color: string }) {
  const size = chartSize.lifts;
  const [ref, seen] = useSeen();
  const top = Math.max(...strength.steps.map(({ best }) => best));
  return (
    <View ref={ref} style={s.stairs}>
      {strength.steps.map(({ name, best }, index) => (
        <Arrive key={name} play={seen} delay={index * (motionDuration.stagger / 3)}>
          <View style={[s.stair, { height: best ? Math.max(size.minBar, (best / top) * size.height) : 0, backgroundColor: color, opacity: index === strength.steps.length - 1 ? 1 : chartOpacity.resting }]} />
        </Arrive>
      ))}
    </View>
  );
}

/** Body weight, drawn as the smoothed run with each check-in as a faint dot. No target, no good or bad colour. */
function BodyWeight({ log, unit, range, onWeighIn }: ProgressProps) {
  const theme = useChartTheme();
  const size = chartSize.bodyWeight;
  const [width, onLayout] = useWidth(L.viewport.width);
  const [ref, seen] = useSeen();
  const [at, setAt] = useState<number | null>(null);
  const { weighIns, title } = useMemo(() => weightStretch(log, range), [log, range]);
  const run = useMemo(() => smoothed(weighIns), [weighIns]);
  const last = log.weighIns[log.weighIns.length - 1];
  const add = <TextLink testID="pc-weigh-in" label={last ? 'Add today’s weight' : 'Add your weight'} icon="plus" onPress={onWeighIn} />;
  if (!last) return <View testID="pc-body-weight"><Txt role="sectionTitle" accessibilityRole="header">Body weight</Txt><Txt tone="secondary">Add it now and then to see it over time. Skip it if you’d rather not.</Txt>{add}</View>;
  const [lowest, highest] = [Math.min(...weighIns.map(({ lb }) => lb)), Math.max(...weighIns.map(({ lb }) => lb))];
  const spare = Math.max(0, size.leastSpan - (highest - lowest)) / 2;
  const [low, high] = [lowest - spare, highest + spare];
  const drawn = weighIns.length > 2;
  const first = weighIns[0]?.day ?? 0;
  const span = Math.max(1, last.day - first);
  const x = (day: number) => size.side + ((day - first) / span) * (width - size.side - size.scale);
  const y = (lb: number) => size.height - size.bottom - ((lb - low) / Math.max(high - low, 1)) * (size.height - size.top - size.bottom);
  const change = drawn ? Math.round((inUnit(run[run.length - 1].lb, unit) - inUnit(run[0].lb, unit)) * 10) / 10 : 0;
  const index = at === null ? null : Math.min(at, weighIns.length - 1);
  const picked = index === null ? null : weighIns[index];
  return (
    <View testID="pc-body-weight">
      <Txt role="sectionTitle" accessibilityRole="header">Body weight</Txt>
      <Txt><Txt role="bodyStrong" testID="pc-body-weight-now">{bodyWeightText(last.lb, unit)}</Txt>{` on ${shortDate(last.day)}`}</Txt>
      {drawn ? <Txt role="meta" tone="secondary">{change ? `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change).toFixed(1)} ${unit} ${title}` : `About the same ${title}`}</Txt> : null}
      {drawn ? (
        <View ref={ref} onLayout={onLayout} style={s.bleed}>
          <Scrubber testID="pc-weight-chart" xs={weighIns.map(({ day }) => x(day))} index={index ?? -1} onIndex={setAt} style={{ height: size.height }}
            label={`Body weight ${title}`} value={picked ? `${longDate(picked.day)}: ${bodyWeightText(picked.lb, unit)}` : bodyWeightText(last.lb, unit)}>
            <Svg width={width} height={size.height} style={StyleSheet.absoluteFill}>
              {weighIns.map(({ day, lb }) => <Circle key={day} cx={x(day)} cy={y(lb)} r={size.dot} fill={theme.mark} opacity={chartOpacity.tint} />)}
              {picked ? <Circle cx={x(picked.day)} cy={y(picked.lb)} r={size.picked} fill={theme.mark} stroke={theme.paper} strokeWidth={chartLine.trail} /> : null}
            </Svg>
            <Arrive kind="draw" play={seen} duration={motionDuration.value} style={s.plot}>
              <Svg width={width} height={size.height}><Path d={smoothPath(run.map(({ day, lb }) => ({ x: x(day), y: y(lb) })))} stroke={theme.mark} strokeWidth={size.line} strokeLinecap="round" fill="none" /></Svg>
            </Arrive>
            {[high, low].map((lb) => <View key={lb} style={[s.scale, { top: y(lb) - t.space.s8 }]}><AxisText>{inUnit(lb, unit).toFixed(0)}</AxisText></View>)}
          </Scrubber>
          {picked ? <PointTag x={x(picked.day)} top={Math.max(0, y(picked.lb) - chartSize.tag.height - 2 * chartSize.tag.gap)} width={width} label={`${shortDate(picked.day)} · ${bodyWeightText(picked.lb, unit)}`} /> : null}
          <View style={s.ends}><AxisText>{shortDate(first)}</AxisText><AxisText>{shortDate(last.day)}</AxisText></View>
        </View>
      ) : null}
      {add}
    </View>
  );
}

const s = StyleSheet.create({
  sections: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s32, gap: t.space.s32 },
  lifts: { paddingTop: t.space.s8 },
  lift: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: chartSize.sheet.row, paddingVertical: t.space.s8 },
  liftRoomy: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { flex: 1 },
  name: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: chartOpacity.pressed },
  stairs: { flexDirection: 'row', alignItems: 'flex-end', gap: chartSize.lifts.gap, height: chartSize.lifts.height },
  stair: { width: chartSize.lifts.bar, borderRadius: chartSize.lifts.bar },
  bleed: { marginHorizontal: -L.frame.gutter },
  plot: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '100%' },
  scale: { position: 'absolute', right: t.space.s8, width: chartSize.bodyWeight.scale - t.space.s16 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: chartSize.bodyWeight.side, paddingRight: chartSize.bodyWeight.scale - t.space.s16 },
});
