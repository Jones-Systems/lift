import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { ChartMinutes } from './ChartMinutes';
import { ChartWeight, Split } from './ChartWeight';
import { Button, Head, p, Page, Txt } from './kit';
import { dayName, dayStart, longMinutes, minutesOf, plural, shortDate, type PaceSession, type Span } from './model';
import { Counter, Tap } from './motion';
import { AddSnack, ExerciseChips, SpanPicker } from './progressControls';
import { bare, before, bestsOf, columnsOf, comparison, exercisesOf, liftedIn, needlesOf, spelled, stretchOf, weeksWith, type Column } from './progressData';
import { BestSets } from './progressMoments';
import { g, ink } from './progress.tokens';

/** Total weight lifted first, then time, then the best sets. */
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
  // A new week starts empty, so last week stands behind it to read against.
  const behind = useMemo(() => span === 'week' ? columnsOf(history, 'week', dayStart(now, -7), exercises, unit, reps, picked).map(column => column.amount) : undefined, [exercises, history, now, picked, reps, span, unit]);
  const needles = useMemo(() => time.map(column => needlesOf(history, column, span)), [history, span, time]);
  const look = useMemo(() => ({ bests: bestsOf(history, exercises, g.best.most), weeks: weeksWith(history, now, g.weeks) }), [exercises, history, now]);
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
  const detail = (column: Column) => {
    if (column.later) return 'Still ahead of you.';
    const facts = [
      column.amount ? spelled(column.amount, reps, unit) : '',
      column.workouts ? plural(column.workouts, 'workout') : column.snacks ? plural(column.snacks, 'short session') : '',
      !picked && column.minutes + column.snackMinutes ? longMinutes(column.minutes + column.snackMinutes) : '',
    ].filter(Boolean);
    if (facts.length) return facts.join(' · ');
    return column.current ? 'Nothing here yet, and no rush.' : span === 'week' ? 'A rest day.' : 'A quiet stretch.';
  };
  const parts = !picked && bar ? exercises.map((one, i) => ({ id: one.id, name: one.name, amount: bar.parts[i], color: one.fill })).filter(part => part.amount > 0) : [];
  const within = bar ? history.filter(item => item.savedAt >= bar.from && item.savedAt < bar.to && (!picked || item.entries.some(entry => entry.moveId === picked.id))) : [];

  return (
    <Page testID="pace-progress" style={s.page}>
      <Head title="Progress"><Button compact kind="soft" icon="clock" label="History" onPress={() => go('history')} testID="open-history" /></Head>
      <SpanPicker span={span} onChange={setSpan} />
      <View>
        <View style={s.total}>
          <Counter key={`${span}-${picked?.id ?? 'all'}-${unit}`} value={bare(total)} size={width < g.narrow ? g.figureSmall : g.figure} label={`${spelled(total, reps, unit)}${picked ? ` of ${picked.name}` : reps ? '' : ' lifted'} ${stretch}`} testID="progress-total" />
          <Txt role="strong" style={s.unit}>{reps ? total === 1 ? 'rep' : 'reps' : unit}{picked || reps ? '' : ' lifted'} {stretch}</Txt>
        </View>
        <Txt role="detail" color={p.theme.muted} live>
          {picked && reps ? 'Counted in reps, with no weight added. ' : ''}{comparison(span, columns, before(history, span, now, unit, reps, picked), now, reps, unit)}
        </Txt>
      </View>
      <ExerciseChips exercises={exercises} picked={picked?.id} onPick={setPicked} />
      {/* A new span is a new set of bars, so they grow again from the line. A filter only moves them. */}
      <ChartWeight key={span} columns={columns} behind={behind} behindName="Last week" color={picked?.fill ?? ink.weight} chosen={chosen} onChoose={choose} say={bare} spoken={column => `${column.name}. ${detail(column)}`} />
      {bar && (
        <View style={s.period} testID="read-bar">
          <View style={s.inside}>
            <Txt role="lead" live>{bar.current && span === 'week' ? `${bar.name}, today` : bar.name}</Txt>
            <Txt role="detail" color={p.theme.muted}>{detail(bar)}</Txt>
          </View>
          {parts.length > 1 && <View style={s.inside}><Split parts={parts} say={amount => spelled(amount, reps, unit)} /></View>}
          <Within items={within} unit={unit} open={id => go('history', id)} />
        </View>
      )}

      <View style={s.section}>
        <ChartMinutes key={span} columns={time} needles={needles} chosen={chosen} onChoose={choose} span={span} stretch={stretch} note={picked ? 'All exercises together.' : undefined}>
          <AddSnack onAdd={addSnack} onUndo={removeSnack} />
        </ChartMinutes>
      </View>

      {look.bests.length > 0 && (
        <View style={[s.section, s.close]}>
          <View>
            <Txt role="title">Your best sets</Txt>
            {look.weeks.of > 1 && <Txt role="detail" color={p.theme.muted}>{`You trained in ${look.weeks.done} of the last ${look.weeks.of} weeks. Each line follows the best set of every month.`}</Txt>}
          </View>
          <BestSets bests={look.bests} unit={unit} now={now} open={id => go('history', id)} />
        </View>
      )}
    </Page>
  );
}

/** The newest workouts of the chosen bar, each opening in History. Snacks show only when there was nothing else. */
function Within({ items, unit, open }: { items: readonly PaceSession[]; unit: 'lb' | 'kg'; open(id: string): void }) {
  const workouts = items.filter(item => !item.snack);
  const all = workouts.length ? workouts : items;
  const shown = all.slice(0, 3);
  if (!shown.length) return null;
  return (
    <View>
      {shown.map(item => {
        const lifted = liftedIn(item, unit);
        const day = `${dayName(item.savedAt)}, ${shortDate(item.savedAt)}`;
        const facts = [`${minutesOf(item.seconds)} min`, item.snack ? 'short session' : lifted ? spelled(lifted, false, unit) : 'bodyweight'].join(' · ');
        return (
          <Tap key={item.id} label={`${day}. ${item.plan.name}. ${facts}`} hint="Opens this in your history" onPress={() => open(item.id)} style={s.workout} give={0.985} testID={`within-${item.id}`}>
            <View style={s.words}>
              <Txt role="detail">{item.plan.name}</Txt>
              <Txt role="small" color={p.theme.muted}>{`${day} · ${facts}`}</Txt>
            </View>
            <Icon name="chevron-right" size={p.size.iconS} color={p.theme.muted} />
          </Tap>
        );
      })}
      {all.length > shown.length && <Button kind="plain" compact label={`See all ${all.length} in History`} onPress={() => open(all[0].id)} style={s.more} />}
    </View>
  );
}

/** Before the first workout. */
function Empty({ go }: { go(): void }) {
  return (
    <Page testID="pace-progress" style={s.start}>
      <Txt role="display">Your first workout will show up here</Txt>
      <Txt color={p.theme.muted}>The weight you lift and the minutes you move, week by week. It all starts with one set.</Txt>
      <Button label="See today’s workout" trail="arrow-right" onPress={go} testID="progress-start" />
    </Page>
  );
}

const s = StyleSheet.create({
  page: { gap: p.space.m },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
  unit: { paddingBottom: p.space.xs },
  period: { backgroundColor: p.theme.card, borderRadius: p.radius.xl, paddingTop: p.space.m, paddingBottom: p.space.s, gap: p.space.sm, marginTop: p.space.xs },
  inside: { paddingHorizontal: p.space.ml },
  workout: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.button, paddingVertical: p.space.xs, paddingHorizontal: p.space.ml },
  words: { flex: 1 },
  more: { alignSelf: 'flex-start' },
  section: { paddingTop: p.space.xl },
  close: { gap: p.space.m },
  start: { gap: p.space.ml, paddingTop: p.space.huge },
});
