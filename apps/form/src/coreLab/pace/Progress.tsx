import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { usePace } from './app';
import { ChartHill } from './ChartHill';
import { ChartLanes, Readout } from './ChartLanes';
import { ChartMinutes } from './ChartMinutes';
import { Button, Head, p, Page, Txt } from './kit';
import { longMinutes, plural, type Span } from './model';
import { Counter, Lane } from './motion';
import { AddSnack, ExerciseChips, SpanLane } from './progressControls';
import { bare, before, climb, columnsOf, comparison, exercisesOf, spelled, steadyWeeks, stretchOf, strongestSet, type Column } from './progressData';
import { MostDone, SteadyWeeks, StrongestSet } from './progressMoments';
import { g } from './progress.tokens';

/** Total weight lifted first, then time, then a few looks back. */
export function Progress() {
  const { width } = useWindowDimensions();
  const { history, now, profile: { unit }, plan, go, addSnack, removeSnack } = usePace();
  const [asked, setSpan] = useState<Span>();
  const [pickedId, setPicked] = useState<string>();
  const [choice, setChoice] = useState<{ span: Span; index: number }>();

  const exercises = useMemo(() => exercisesOf(history, plan), [history, plan]);
  const picked = exercises.find(one => one.id === pickedId);
  // A bodyweight exercise counts reps, and so does everything when no exercise has a weight.
  const reps = picked ? !picked.weighted : !exercises.some(one => one.weighted);
  // The month opens first. In its early days there is nothing to compare yet, so the whole story opens instead.
  const early = useMemo(() => columnsOf(history, 'month', now, [], unit, false).filter(column => column.workouts).length < 2, [history, now, unit]);
  const span = asked ?? (early ? 'lifetime' : 'month');
  const columns = useMemo(() => columnsOf(history, span, now, exercises, unit, reps, picked), [exercises, history, now, picked, reps, span, unit]);
  const time = useMemo(() => picked ? columnsOf(history, span, now, [], unit, false) : columns, [columns, history, now, picked, span, unit]);
  const look = useMemo(() => ({ months: climb(history, now, unit), steady: steadyWeeks(history, now, g.weeks.most), best: strongestSet(history) }), [history, now, unit]);
  if (!history.length) return <Empty go={() => go('ready')} />;

  const total = columns.reduce((sum, column) => sum + column.amount, 0);
  const stretch = stretchOf(history, span, now);
  // It opens on the latest bar with something in it, so there is always something to read.
  const latest = (has: (column: Column) => number) => columns.reduce((last, column, i) => has(column) ? i : last, -1);
  const lifted = latest(column => column.amount);
  const filled = lifted < 0 ? latest(column => column.workouts + column.snacks) : lifted;
  const present = filled < 0 ? Math.max(0, columns.findIndex(column => column.current)) : filled;
  const chosen = choice?.span === span && choice.index < columns.length ? choice.index : present;
  const choose = (index: number) => setChoice({ span, index });
  const bar = columns[chosen];
  // Only exercises that can appear in the bars need a lane. A bodyweight one joins when it is chosen.
  const lanes = exercises.filter(one => one.weighted || reps && (!picked || one.id === pickedId));
  const shown = columns.map(column => ({ ...column, parts: column.parts.filter((_, i) => lanes.includes(exercises[i])) }));
  const detail = (column: Column) => {
    if (column.later) return 'Still ahead of you.';
    const facts = [
      column.amount ? spelled(column.amount, reps, unit) : '',
      column.workouts ? plural(column.workouts, 'workout') : column.snacks ? plural(column.snacks, 'snack') : '',
      !picked && column.minutes + column.snackMinutes ? longMinutes(column.minutes + column.snackMinutes) : '',
    ].filter(Boolean);
    if (facts.length) return facts.join(' · ');
    return column.current ? 'Nothing here yet, and no rush.' : span === 'week' ? 'A rest day. Those help too.' : 'A quiet stretch.';
  };
  const parts = !picked && bar ? lanes.map(one => [one, bar.parts[exercises.indexOf(one)]] as const).filter(([, part]) => part > 0) : [];
  // The bar opens its latest workout, or a snack when that is all there was.
  const within = bar ? history.filter(item => item.savedAt >= bar.from && item.savedAt < bar.to && (!picked || item.entries.some(entry => entry.moveId === picked.id))) : [];
  const inside = within.find(item => !item.snack) ?? within[0];
  const top = [...exercises].sort((a, b) => b.sets - a.sets).slice(0, 3);
  const climbed = !!look.months[look.months.length - 1]?.total;

  return (
    <Page testID="pace-progress">
      <Head title="Progress"><Button compact kind="soft" icon="clock" label="History" onPress={() => go('history')} testID="open-history" /></Head>
      <SpanLane span={span} onChange={setSpan} />
      <View style={s.sum}>
        <View style={s.total}>
          <Counter value={bare(total)} size={width < g.narrow ? g.figureSmall : g.figure} label={`${spelled(total, reps, unit)}${picked ? ` of ${picked.name}` : reps ? '' : ' lifted'} ${stretch}`} testID="progress-total" />
          <Txt role="strong" style={s.unit}>{reps ? total === 1 ? 'rep' : 'reps' : unit}{picked || reps ? '' : ' lifted'} {stretch}</Txt>
        </View>
        <Txt role="detail" color={p.theme.muted} live>
          {picked && reps ? `${picked.name} uses your own bodyweight, so this counts reps. ` : ''}{comparison(span, columns, before(history, span, now, unit, reps, picked), now, reps, unit)}
        </Txt>
      </View>
      <ExerciseChips exercises={exercises} picked={picked?.id} onPick={setPicked} />
      {/* A new span is a new set of lanes, so they start again from the line. A filter only moves them. */}
      <ChartLanes key={span} columns={shown} exercises={lanes} chosen={chosen} onChoose={choose} say={bare} spoken={column => `${column.name}. ${detail(column)}`} />
      {bar && <Readout title={bar.current && span === 'week' ? `${bar.name}, today` : bar.name}
        detail={detail(bar)} parts={parts.map(([one, part]) => ({ name: one.name, amount: bare(part), color: one.fill }))}
        onPress={inside ? () => go('history', inside.id) : undefined} hint="Opens this in your history" />}

      <View style={s.time}>
        <ChartMinutes key={span} columns={time} chosen={chosen} onChoose={choose} each={({ week: 'day', month: 'week', lifetime: 'month' } as const)[span]} stretch={stretch} note={picked ? 'All exercises together.' : undefined}>
          <AddSnack onAdd={addSnack} onUndo={removeSnack} />
        </ChartMinutes>
      </View>

      {(climbed || look.steady.active > 0) && <View style={s.moment}>
        {climbed && <ChartHill months={look.months} unit={unit} since={stretchOf(history, 'lifetime', now)} />}
        {look.steady.active > 0 && <SteadyWeeks {...look.steady} now={now} />}
      </View>}
      {look.best && <View style={s.moment}><StrongestSet best={look.best} lane={exercises.find(one => one.id === look.best?.entry.moveId)} unit={unit} /></View>}
      {top.length > 0 && <View style={s.moment}><MostDone top={top} /></View>}
    </Page>
  );
}

/** Before the first workout: the start line, with the whole track still ahead. */
function Empty({ go }: { go(): void }) {
  return (
    <Page testID="pace-progress">
      <Head title="Progress" />
      <View style={s.start}>
        <Svg width="100%" height={g.empty.high} viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
          <Circle cx={292} cy={92} r={46} fill={p.color.sun} />
          {[0, 1, 2].map(i => <Lane key={i} d={`M58 ${196 + i * 36}H${262 + i * 14}C${330 + i * 14} ${196 + i * 36} ${356 + i * 14} ${152 + i * 36} ${430 + i * 14} ${96 + i * 36}`} length={420} width={30} color={p.color.sky} bed={p.color.skyBed} share={0.065} delay={300 + i * 130} duration={500} />)}
          <Path d="M92 180V286" stroke={p.theme.ink} strokeWidth={4} strokeLinecap="round" />
        </Svg>
        <View style={s.starter}><PaperFigure decorative movement="stand" size={g.empty.figure} /></View>
      </View>
      <Txt role="display">Your first workout will show up here</Txt>
      <Txt color={p.theme.muted}>The weight you lift and the minutes you move, week by week. It all starts with one set.</Txt>
      <Button label="See today’s workout" trail="arrow-right" onPress={go} testID="progress-start" />
    </Page>
  );
}

const s = StyleSheet.create({
  sum: { gap: p.space.xxs, zIndex: 1 },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: p.space.s },
  unit: { paddingBottom: p.space.sm },
  time: { paddingTop: p.space.s },
  moment: { paddingTop: p.space.xl },
  start: { height: g.empty.high, marginHorizontal: -p.space.l, overflow: 'hidden' },
  starter: { position: 'absolute', left: p.space.l, bottom: p.space.l },
});
