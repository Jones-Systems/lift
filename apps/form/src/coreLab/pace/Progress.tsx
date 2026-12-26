import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { usePace } from './app';
import { ChartHill } from './ChartHill';
import { ChartLanes, Readout } from './ChartLanes';
import { ChartLap, timeInk } from './ChartLap';
import { Button, Head, p, Page, Txt } from './kit';
import { bars, longMinutes, plural, type Span } from './model';
import { Counter, Lane } from './motion';
import { ExerciseChips, SpanLane, TimeKey } from './progressControls';
import { bare, before, climb, columnsOf, comparison, exercisesOf, spelled, strongestSet, totals, weekSteps, type Column } from './progressData';
import { Favourites, StrongestSet, WeekWalk } from './progressMoments';
import { g } from './progress.tokens';

const stretch: Record<Span, string> = { week: 'this week', month: 'in 5 weeks', lifetime: 'so far' };
const timeTitle: Record<Span, string> = { week: 'Time moving this week', month: 'Time moving, last 5 weeks', lifetime: 'All your time moving' };

/** Total weight lifted first, then time, then a few lighter looks back. */
export function Progress() {
  const { width } = useWindowDimensions();
  const { history, now, profile: { unit }, plan, go, addSnack, removeSnack } = usePace();
  // Five weeks always have something to compare. A single week can be two bars or none on a Monday morning.
  const [span, setSpan] = useState<Span>('month');
  const [pickedId, setPicked] = useState<string>();
  const [choice, setChoice] = useState<{ span: Span; index: number }>();

  const exercises = useMemo(() => exercisesOf(history, plan), [history, plan]);
  const picked = exercises.find(one => one.id === pickedId);
  const columns = useMemo(() => columnsOf(history, span, now, exercises, picked), [exercises, history, now, picked, span]);
  const time = useMemo(() => bars(history, span, now).reduce((sum, bar) => ({ workouts: sum.workouts + bar.minutes, snacks: sum.snacks + bar.snackMinutes }), { workouts: 0, snacks: 0 }), [history, now, span]);
  const look = useMemo(() => ({ all: totals(history), months: climb(history, now), steps: weekSteps(history, now, 12), best: strongestSet(history) }), [history, now]);
  if (!history.length) return <Empty go={() => go('ready')} />;

  const reps = !!picked && !picked.weighted;
  const total = columns.reduce((sum, column) => sum + column.amount, 0);
  const present = Math.max(0, columns.findIndex(column => column.current));
  const chosen = choice?.span === span && choice.index < columns.length ? choice.index : present;
  const bar = columns[chosen];
  // Only exercises that can appear in the bars need a lane. A bodyweight one joins when it is chosen.
  const lanes = exercises.filter(one => one.weighted || one.id === pickedId);
  const shown = columns.map(column => ({ ...column, parts: column.parts.filter((_, i) => lanes.includes(exercises[i])) }));
  const detail = (column: Column) => {
    if (column.later) return 'Still ahead of you.';
    const facts = [
      column.amount ? spelled(column.amount, reps, unit) : '',
      column.workouts ? plural(column.workouts, 'workout') : '',
      !picked && column.minutes + column.snackMinutes ? longMinutes(column.minutes + column.snackMinutes) : '',
    ].filter(Boolean);
    if (!column.workouts && column.snacks) return `${plural(column.snacks, 'snack')}, ${column.amount ? spelled(column.amount, reps, unit) : longMinutes(column.snackMinutes)}`;
    if (facts.length) return facts.join(' · ');
    return column.current ? 'Nothing here yet, and no rush.' : span === 'week' ? 'A rest day. Those help too.' : 'A quiet stretch.';
  };
  const parts = !picked && bar ? lanes.map(one => [one, bar.parts[exercises.indexOf(one)]] as const).filter(([, part]) => part > 0) : [];
  const inside = bar && history.find(item => item.savedAt >= bar.from && item.savedAt < bar.to && (!picked || item.entries.some(entry => entry.moveId === picked.id)));
  const first = look.months[0]?.name.replace(/ \d+$/, '') ?? '';
  const top = [...exercises].sort((a, b) => b.sets - a.sets).slice(0, 3);

  return (
    <Page testID="pace-progress">
      <Head title="Progress"><Button compact kind="soft" icon="clock" label="History" onPress={() => go('history')} testID="open-history" /></Head>
      <SpanLane span={span} onChange={setSpan} />
      <View style={s.sum}>
        <View style={s.total}>
          <Counter value={bare(total, reps, unit)} size={width < g.narrow ? g.figureSmall : g.figure} label={`${spelled(total, reps, unit)}${picked ? ` of ${picked.name}` : ' lifted'} ${stretch[span]}`} testID="progress-total" />
          <Txt role="lead" style={s.unit}>{reps ? 'reps' : unit}{picked ? '' : ' lifted'} {stretch[span]}</Txt>
        </View>
        <Txt role="detail" color={p.theme.muted} live>
          {reps ? `${picked.name} uses your own bodyweight, so this counts reps. ` : ''}{comparison(span, columns, before(history, span, columns, picked), reps, unit)}
        </Txt>
      </View>
      <ExerciseChips exercises={exercises} picked={picked?.id} onPick={setPicked} />
      {/* A new span is a new set of lanes, so they start again from the line. A filter only moves them. */}
      <ChartLanes key={span} columns={shown} exercises={lanes} chosen={chosen} onChoose={index => setChoice({ span, index })}
        say={amount => bare(amount, reps, unit)} spoken={column => `${column.name}. ${detail(column)}`} />
      {bar && <Readout title={bar.current && span === 'week' ? `${bar.name}, today` : bar.name}
        detail={detail(bar)} parts={parts.map(([one, part]) => ({ name: one.name, amount: bare(part, false, unit), color: one.fill }))}
        onPress={inside ? () => go('history', inside.id) : undefined} hint="Opens this in your history" />}

      <View style={s.time}>
        <Txt role="title">{timeTitle[span]}</Txt>
        <ChartLap workouts={time.workouts} snacks={time.snacks} caption={stretch[span]} />
        <TimeKey workouts={longMinutes(time.workouts)} snacks={longMinutes(time.snacks)} colors={timeInk} onAdd={addSnack} onUndo={removeSnack} />
      </View>

      {look.all.kg > 0 && <View style={s.moment}><ChartHill months={look.months} kg={look.all.kg} unit={unit} since={first} /></View>}
      {look.steps.active > 0 && <View style={s.moment}><WeekWalk {...look.steps} /></View>}
      {look.best && <View style={s.moment}><StrongestSet best={look.best} lane={exercises.find(one => one.id === look.best?.entry.moveId)} unit={unit} /></View>}
      {top.length > 0 && <View style={s.moment}><Favourites top={top} /></View>}
    </Page>
  );
}

/** Before the first workout: colours lined up at the start line, with every lane still ahead. */
function Empty({ go }: { go(): void }) {
  const lanes = [[p.color.sun, p.color.sunBed], [p.color.coral, p.color.coralBed], [p.color.sky, p.color.skyBed], [p.color.mint, p.color.mintBed]];
  return (
    <Page testID="pace-progress">
      <Head title="Progress" />
      <View style={s.start}>
        <Svg width="100%" height={g.empty.high} viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
          <Circle cx={292} cy={92} r={46} fill={p.color.sun} />
          {lanes.map(([fill, bed], i) => <Lane key={fill} d={`M58 ${190 + i * 27}H262C330 ${190 + i * 27} ${356 - i * 6} ${150 + i * 24} ${430} ${96 + i * 27}`} length={420} width={22} color={fill} bed={bed} share={0.065} delay={300 + i * 130} duration={500} />)}
          <Path d="M92 178V282" stroke={p.theme.ink} strokeWidth={4} strokeLinecap="round" />
        </Svg>
        <View style={s.starter}><PaperFigure decorative movement="stand" size={g.empty.figure} /></View>
      </View>
      <Txt role="display">Your first workout will show up here</Txt>
      <Txt color={p.theme.muted}>The weight you lift and the minutes you move, week by week. No hurry, the track isn’t going anywhere.</Txt>
      <Button label="See today’s workout" trail="arrow-right" onPress={go} testID="progress-start" />
    </Page>
  );
}

const s = StyleSheet.create({
  sum: { gap: p.space.xxs, zIndex: 1 },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: p.space.s },
  unit: { paddingBottom: p.space.sm },
  time: { paddingTop: p.space.l, gap: p.space.m },
  moment: { paddingTop: p.space.xl },
  start: { height: g.empty.high, marginHorizontal: -p.space.l, overflow: 'hidden' },
  starter: { position: 'absolute', left: p.space.l, bottom: p.space.l },
});
