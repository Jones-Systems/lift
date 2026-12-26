// Progress: the weight lifted is a mountain range under a wide sky. Below it, time on your feet as one trail, and the way
// to the full history.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, DAYS, exerciseOf, grouped, isSaved, plural, pointsFor, RANGES, setKg, TODAY, totalsOf, workoutOn, type AreaFilter, type Metric, type Range, type State } from '../t3t4-core/model';
import { spanFocus } from './HistoryDay';
import { Choice, Press, SignButton, Txt } from './kit';
import { keepProgressView, progressView, type ProgressView } from './ProgressMemory';
import { ProgressRidge, type RidgePoint } from './ProgressRidge';
import { ProgressTime } from './ProgressTime';
import { Page } from './stage';
import { c, size, sp } from './tokens';

const SPAN: Record<Range, string> = { week: 'this week', month: 'in five weeks', life: 'in fifteen months' };
const DAY_MS = 86_400_000;
/** The days a point covers, so its story can open the right part of the history. */
function spanOf(range: Range, i: number, n: number): [number, number] {
  if (range === 'week') return [DAYS[i].ms, DAYS[i].ms + DAY_MS];
  if (range === 'month') { const from = DAYS[0].ms - (n - 1 - i) * 7 * DAY_MS; return [from, from + 7 * DAY_MS]; }
  const now = new Date(TODAY);
  const month = (back: number) => Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1);
  return [month(n - 1 - i), month(n - 2 - i)];
}
/** What this week's plan still holds on day `i`, in the chosen measure. */
function plannedOn(state: State, i: number, metric: Metric, area: AreaFilter): number {
  const day = DAYS[i];
  const workout = day.past || (day.ms === TODAY && isSaved(state)) ? undefined : workoutOn(state, day.id);
  if (!workout) return 0;
  if (metric === 'minutes') return workout.minutes;
  return workout.items.reduce((sum, row) => { const exercise = exerciseOf(row.exerciseId); return area === 'all' || exercise.area === area ? sum + row.sets.reduce((n, set) => n + setKg(exercise, set), 0) : sum; }, 0);
}

export function Progress() {
  const { state, act, go } = useDemo();
  const { width, compact, fontScale } = useRoom();
  const [{ range, metric, area, picked }, setView] = useState(() => progressView(act));
  const show = (view: Partial<ProgressView>) => setView(keepProgressView(act, view));
  const weight = metric === 'kg';
  const points = useMemo(() => pointsFor(state.history, range, weight ? area : 'all'), [state.history, range, area, weight]);
  const totals = totalsOf(points);
  const ridge = points.map((p, i): RidgePoint => ({ key: p.long, label: p.label, long: p.long, value: weight ? p.kg : p.minutes, front: weight ? 0 : p.snackMinutes, planned: range === 'week' ? plannedOn(state, i, metric, area) : 0, future: p.future, current: p.current }));
  const best = Math.max(...ridge.map((p) => p.value));
  // Opens on the newest mark that has something to say.
  const latest = ridge.reduce((at, p, i) => (p.value > 0 ? i : at), 0);
  const chosen = Math.min(picked ?? latest, points.length - 1);
  const point = points[chosen];
  const [from, to] = spanOf(range, chosen, points.length);
  const entries = state.history.filter((entry) => entry.ms >= from && entry.ms < to);
  const planned = ridge[chosen].planned;
  const unit = weight ? 'kg' : 'minutes';
  // Core work is bodyweight here, so it has no kilograms to filter by.
  const lifted = AREAS.filter((one) => state.history.some((entry) => entry.byArea[one] > 0));
  const did = [point.workouts ? plural(point.workouts, 'workout') : '', point.snacks ? plural(point.snacks, 'exercise snack') : ''].filter(Boolean).join(' and ');
  const story = did ? `${did}, ${plural(point.minutes, 'minute')}${point.kg ? `, ${grouped(point.kg)} kg${area !== 'all' && weight ? ` for ${AREA_LABEL[area].toLowerCase()}` : ''}` : ''}.`
    : planned ? `${workoutOn(state, DAYS[chosen].id)?.title} is planned${point.current ? ' for today' : ''}: ${grouped(planned)} ${unit}.` : point.future ? 'A rest day, still ahead.' : range === 'week' ? 'A rest day.' : 'A lighter stretch. That is normal.';
  const height = compact ? 182 : range === 'week' ? 226 : 252;
  const skyHeight = height + (fontScale > 1.4 ? 420 : 210);
  return (
    <Page id="progress" color={c.day} flush skyTop={c.lakePale} sky={(
      <Svg width={width} height={skyHeight}>
        <Defs><LinearGradient id="t4air" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.lakePale} /><Stop offset="1" stopColor={c.glow} /></LinearGradient></Defs>
        <Rect width={width} height={skyHeight} fill="url(#t4air)" />
        <Path d={`M${width * 0.58} 118 q10 -20 30 -14 q14 -20 36 -6 q26 -4 28 20 Z M${width * 0.86} 74 q6 -12 18 -8 q10 -12 24 -2 q14 0 16 10 Z`} fill={c.day} opacity={0.8} />
      </Svg>
    )}>
      <View style={s.top}>
        <View accessibilityRole="tablist" style={s.choices}>{RANGES.map((one) => <Choice key={one.id} label={one.label} selected={one.id === range} onPress={() => show({ range: one.id, picked: null })} />)}</View>
        <SignButton small tone="clear" label="History" onPress={() => go('history')} style={fontScale > 1.4 && s.log} />
      </View>
      <View accessible accessibilityRole="header" accessibilityLabel={`${grouped(weight ? totals.kg : totals.minutes)} ${unit} ${SPAN[range]}`} style={[s.total, compact && s.inline]}>
        <Txt role="figure">{grouped(weight ? totals.kg : totals.minutes)}<Txt role="title">{weight ? ' kg' : ' min'}</Txt></Txt>
        <Txt>{weight ? `${area === 'all' ? 'lifted' : `for ${AREA_LABEL[area].toLowerCase()}`} ${SPAN[range]}` : `on the move ${SPAN[range]}`}</Txt>
      </View>
      <View accessibilityRole="tablist" style={[s.choices, s.metric]}><Choice label="Weight" selected={weight} onPress={() => show({ metric: 'kg' })} /><Choice label="Minutes" selected={!weight} onPress={() => show({ metric: 'minutes' })} /></View>
      {weight ? (
        <View accessibilityRole="tablist" style={s.areas}>
          {(['all', ...lifted] as AreaFilter[]).map((id) => <Area key={id} label={id === 'all' ? 'All' : AREA_LABEL[id]} selected={id === area} onPress={() => show({ area: id })} />)}
        </View>
      ) : (
        <View style={s.legend}><View style={s.key}><View style={[s.dot, s.dotWork]} /><Txt>Workouts</Txt></View><View style={s.key}><View style={[s.dot, s.dotSnack]} /><Txt>Exercise snacks</Txt></View></View>
      )}
      <View>
        <View style={[s.earth, { top: height }]} />
        <ProgressRidge key={range} points={ridge} height={height} chosen={chosen} onChoose={(i) => show({ picked: i })} format={grouped}
          speak={(p) => (p.value ? `${grouped(p.value)} ${unit}` : p.planned ? `${grouped(p.planned)} ${unit} planned` : p.future ? 'still ahead' : `no ${unit}`)}
          colors={{ back: c.fern, shade: c.forest, front: c.ochre }} />
      </View>
      <View style={s.ground}>
        <View accessibilityLiveRegion="polite" style={s.story}>
          <Txt role="heading" color={c.onForest}>{point.long}</Txt>
          <Txt color={c.onForest}>{story}</Txt>
          {ridge[chosen].value === best && ridge.filter((p) => p.value > 0).length > 1 ? <Txt role="strong" color={c.sun}>{`Your highest ${SPAN[range]}`}</Txt> : null}
          {entries.length ? <SignButton small label={entries.length === 1 ? 'Open this entry' : 'See these entries'} onPress={() => go('history', entries.length === 1 ? entries[0].id : spanFocus(from, to, point.long))} style={s.open} />
            : point.current && planned ? <SignButton small label="See today’s workout" hint="Shows what is in it. Nothing starts yet." onPress={() => go('workout')} style={s.open} /> : null}
        </View>
      </View>
      <ProgressTime range={range} points={points} span={SPAN[range]} />
    </Page>
  );
}

/** One filter: a painted ring on the ground, filled in when it is the one shown. */
function Area({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Press role="tab" label={label === 'All' ? 'All weight' : `${label} only`} selected={selected} onPress={onPress}><View style={s.area}><View style={[s.ring, selected && s.ringOn]} /><Txt role={selected ? 'strong' : 'body'}>{label}</Txt></View></Press>;
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', paddingLeft: sp[8], paddingRight: size.gutter, paddingTop: sp[4] }, choices: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1 },
  total: { paddingHorizontal: size.gutter, paddingTop: sp[6] }, inline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[10] }, log: { marginLeft: sp[12] }, metric: { paddingLeft: sp[8], zIndex: 1 },
  earth: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.forest },
  ground: { backgroundColor: c.forest, paddingBottom: sp[40], gap: sp[10] }, story: { paddingHorizontal: size.gutter, paddingTop: sp[6], gap: sp[2] }, open: { alignSelf: 'flex-start', paddingTop: sp[8] },
  areas: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: sp[8], zIndex: 1 }, area: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingHorizontal: sp[10] },
  ring: { width: sp[16], height: sp[16], borderRadius: size.round, borderWidth: sp[2], borderColor: c.forest }, ringOn: { backgroundColor: c.clay },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[20], paddingHorizontal: size.gutter, minHeight: size.touch, zIndex: 1, alignItems: 'center' }, key: { flexDirection: 'row', alignItems: 'center', gap: sp[8] },
  dot: { width: sp[16], height: sp[16], borderRadius: size.round }, dotWork: { backgroundColor: c.fern }, dotSnack: { backgroundColor: c.ochre },
});
