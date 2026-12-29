import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type ScrollView } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { sameDay } from '../../../demoStore';
import { partial } from '../../../progress/model';
import { countOf, type Snack } from '../model';
import { DawnScroll } from '../motion';
import { Fold, useFold } from '../plan/fold';
import { p } from '../plan/tokens';
import { Calendar } from '../progress/Calendar';
import { bothOf, mondayOf, rangeText, savedWorkouts, type Saved } from '../progress/data';
import { SnackEntry, WorkoutEntry } from '../progress/Entries';
import { Waiting } from '../progress/Waiting';
import { useDawn } from '../state';
import { Button, Card, d, Head, Leaf, Segments, Txt, useGutter, useLarge } from '../ui';

type Kind = 'all' | 'workouts' | 'snacks';
const kinds: readonly { value: Kind; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'workouts', label: 'Workouts' }, { value: 'snacks', label: 'Snacks' }];
type Item = { key: string; at: number; workout?: Saved; snack?: Snack };
type Week = { start: number; title: string; range: string; workouts: number; snacks: number; items: Item[] };
/** Weeks shown at once. Older ones open on request, so a long history stays quick. */
const PAGE = 8;

function weeksOf(workouts: readonly Saved[], snacks: readonly Snack[], now: number): Week[] {
  const items: Item[] = [...workouts.map(workout => ({ key: workout.id, at: workout.savedAt, workout })), ...snacks.map(snack => ({ key: snack.id, at: snack.at, snack }))]
    .sort((a, b) => b.at - a.at);
  const weeks = new Map<number, Week>();
  const current = mondayOf(now).getTime(), last = mondayOf(now, 1).getTime();
  for (const item of items) {
    const monday = mondayOf(item.at), start = monday.getTime();
    let week = weeks.get(start);
    if (!week) {
      const range = rangeText(monday, new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6), new Date(now));
      week = { start, title: start === current ? 'This week' : start === last ? 'Last week' : range, range: start >= last ? range : '', workouts: 0, snacks: 0, items: [] };
      weeks.set(start, week);
    }
    if (item.workout) week.workouts++; else week.snacks++;
    week.items.push(item);
  }
  return [...weeks.values()];
}

export function History() {
  const { history, snacks, profile: { unit }, now, go, focus, reduced, resumable, stopping } = useDawn();
  const gutter = useGutter();
  const large = useLarge();
  const wide = useWindowDimensions().width >= p.roomy;
  const [kind, setKind] = useState<Kind>('all');
  const [open, setOpen] = useState<readonly string[]>(focus ? [focus] : []);
  const [calendar, showCalendar] = useState(false);
  const month = useFold(calendar);
  const today = new Date(now).toDateString();
  const workouts = useMemo(() => savedWorkouts(history), [history]);
  const weeks = useMemo(() => weeksOf(kind === 'snacks' ? [] : workouts, kind === 'workouts' ? [] : snacks, now), [kind, workouts, snacks, today]);
  const [shown, setShown] = useState(() => Math.max(PAGE, weeks.findIndex(week => week.items.some(item => item.key === focus)) + 1));
  /** The entry the page goes to and tints. `at` tells one jump from the next. */
  const [target, setTarget] = useState<{ key: string; at: number; wait: number }>();
  const unfinished = workouts.find(item => partial(item) && resumable(item) && sameDay(item.savedAt, now));

  const scroll = useRef<ScrollView>(null);
  const frame = useRef<View>(null);
  const marks = useRef(new Map<string, View>());
  const offset = useRef(0);
  const mark = (key: string) => (view: View | null) => { if (view) marks.current.set(key, view); else marks.current.delete(key); };
  useEffect(() => {
    if (!target) return;
    const timer = setTimeout(() => frame.current?.measureInWindow((_x, top) => marks.current.get(target.key)?.measureInWindow((_left, y) => {
      scroll.current?.scrollTo({ y: Math.max(0, offset.current + y - top - d.touch * 1.5), animated: !reduced });
    })), target.wait);
    return () => clearTimeout(timer);
  }, [target]);
  const goTo = (day: Date) => {
    const own = (item: { at: number }) => sameDay(item.at, day.getTime());
    let list = weeks;
    // A filter that hides this day steps aside.
    if (!list.some(week => week.items.some(own))) { setKind('all'); list = weeksOf(workouts, snacks, now); }
    const at = list.findIndex(week => week.items.some(own)), found = list[at]?.items.filter(own);
    const item = found?.find(each => each.workout) ?? found?.[0];
    if (!item) return;
    setShown(count => Math.max(count, at + 1));
    showCalendar(false);
    if (item.workout) setOpen(old => old.includes(item.key) ? old : [...old, item.key]);
    setTarget(old => ({ key: item.key, at: (old?.at ?? 0) + 1, wait: reduced ? 0 : 440 }));
  };
  const toggle = (key: string) => { haptic('selection'); setOpen(old => old.includes(key) ? old.filter(id => id !== key) : [...old, key]); };

  if (!workouts.length && !snacks.length) {
    return (
      <View style={s.fill}>
        <Head title="Workout history" back={go.back} />
        <Waiting start={go.ready} title="No history yet" words="Every workout and exercise snack you save is kept here." />
      </View>
    );
  }
  // Large words need the whole line for the title, so the calendar opens from the line below it.
  const toggleCalendar = <Button kind="plain" icon={large || !wide ? undefined : calendar ? 'x' : 'calendar-days'} label={calendar ? 'Close calendar' : 'Open calendar'} text={calendar ? 'Close' : 'Calendar'} onPress={() => showCalendar(!calendar)} style={large ? s.under : s.edge} />;
  return (
    <View style={s.fill}>
      <Head title="Workout history" back={go.back}>{!large && toggleCalendar}</Head>
      <View ref={frame} collapsable={false} style={s.fill}>
        <DawnScroll ref={scroll} onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }} contentContainerStyle={s.page}>
          <View style={[s.top, { paddingHorizontal: gutter }]}>
            {large && toggleCalendar}
            <Fold fold={month}><View style={s.month}><Calendar workouts={workouts} snacks={snacks} now={now} go={goTo} /></View></Fold>
            <Segments label="Show" options={kinds} value={kind} onChange={next => setKind(next)} />
          </View>
          <Leaf rise style={{ paddingHorizontal: gutter }}>
            {unfinished && kind !== 'snacks' && !stopping && (
              <Card on style={s.unfinished}>
                <Txt role="strong">Today’s workout isn’t finished</Txt>
                <Txt>{`${unfinished.entries.length} of ${countOf(unfinished.plan.total, 'set')} done. You can finish the rest today.`}</Txt>
                <Button label="Continue this workout" onPress={() => go.start(unfinished)} style={s.go} />
              </Card>
            )}
            {!weeks.length && (
              <View style={s.none}>
                <Txt role="title">{kind === 'snacks' ? 'No snacks yet' : 'No workouts yet'}</Txt>
                <Txt tone="muted">{kind === 'snacks' ? 'A snack takes a minute or two.' : 'Your first one will appear here.'}</Txt>
              </View>
            )}
            {weeks.slice(0, shown).map((week, i) => (
              <View key={week.start} style={i > 0 && s.week}>
                <Txt role="title" header>{week.title}</Txt>
                {!!week.range && <Txt role="small" tone="muted">{week.range}</Txt>}
                <Txt role="small">{bothOf(week.workouts, week.snacks)}</Txt>
                <View style={s.items}>
                  {week.items.map(({ key, workout, snack }) => (
                    <View key={key} ref={mark(key)} collapsable={false}
                      onLayout={key === focus && !target ? () => setTarget({ key, at: 1, wait: 0 }) : undefined}>
                      {workout && <WorkoutEntry workout={workout} unit={unit} open={open.includes(key)} lit={target?.key === key ? target.at : undefined} toggle={() => toggle(key)}
                        recap={() => go.finish(key)} resume={resumable(workout) ? () => go.start(workout) : undefined} />}
                      {snack && <SnackEntry snack={snack} lit={target?.key === key ? target.at : undefined} />}
                    </View>
                  ))}
                </View>
              </View>
            ))}
            {weeks.length > shown && <Button kind="soft" label="Show earlier weeks" onPress={() => setShown(shown + PAGE)} style={s.more} />}
          </Leaf>
        </DawnScroll>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  page: { flexGrow: 1 },
  /** Its words end where the page's own edge is. */
  edge: { paddingRight: 0 },
  under: { alignSelf: 'flex-start', paddingLeft: 0 },
  top: { paddingTop: d.gap.xs, paddingBottom: d.gap.lg },
  month: { paddingBottom: d.gap.lg },
  unfinished: { gap: d.gap.xs, marginBottom: d.gap.xl },
  go: { marginTop: d.gap.sm },
  week: { marginTop: d.gap.xxl },
  items: { paddingTop: d.gap.xs },
  none: { paddingVertical: d.gap.xxl, gap: d.gap.sm },
  more: { marginTop: d.gap.xl },
});
