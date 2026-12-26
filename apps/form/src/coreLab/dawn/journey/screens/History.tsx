import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { fullDate, minutesOf, minutesText, mondayOf, rangeText, savedWorkouts, shortDay, tally, type Saved } from '../progress/data';
import { MoverFigure } from '../progress/Figures';
import { Waiting } from '../progress/Waiting';
import { WorkoutCard } from '../progress/WorkoutCard';
import type { Snack } from '../model';
import { DawnScroll, lift, Tap } from '../motion';
import { useDawn } from '../state';
import { Button, d, Head, IconButton, light, Segments, Sheet, theme, Txt, useGutter, useLarge } from '../ui';

type Kind = 'all' | 'workouts' | 'snacks';
const kinds = [{ value: 'all', label: 'All' }, { value: 'workouts', label: 'Workouts' }, { value: 'snacks', label: 'Snacks' }] as const;
type Run = { key: string; workout: Saved } | { key: string; snacks: Snack[] };
type Week = { start: number; title: string; range: string; workouts: number; snacks: number; runs: Run[] };
/** Weeks shown at once. Older ones open on request, so a long history stays quick. */
const PAGE = 8;
/** What stands below a card that opens or closes slides to its new place instead of jumping. */
const slide = LinearTransition.duration(380).easing(lift);
const nbsp = '\u00a0';

function weeksOf(workouts: readonly Saved[], snacks: readonly Snack[], now: number): Week[] {
  const items = [...workouts.map(workout => ({ at: workout.savedAt, workout, snack: undefined })), ...snacks.map(snack => ({ at: snack.at, workout: undefined, snack }))]
    .sort((a, b) => b.at - a.at);
  const weeks = new Map<number, Week>();
  const current = mondayOf(now).getTime(), last = mondayOf(now, 1).getTime();
  for (const { at, workout, snack } of items) {
    const monday = mondayOf(at), start = monday.getTime();
    let week = weeks.get(start);
    if (!week) {
      const range = rangeText(monday, new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6), new Date(now));
      week = { start, title: start === current ? 'This week' : start === last ? 'Last week' : range, range: start >= last ? range : '', workouts: 0, snacks: 0, runs: [] };
      weeks.set(start, week);
    }
    const run = week.runs.at(-1);
    if (workout) { week.workouts++; week.runs.push({ key: workout.id, workout }); }
    else {
      week.snacks++;
      // Snacks between two workouts sit side by side, so small things take little room.
      if (run && 'snacks' in run) run.snacks.push(snack);
      else week.runs.push({ key: snack.id, snacks: [snack] });
    }
  }
  return [...weeks.values()];
}

function Bite({ snack }: { snack: Snack }) {
  const large = useLarge();
  const minutes = minutesText(minutesOf(snack.seconds));
  return (
    <View accessible accessibilityLabel={`${fullDate(snack.at)}, snack, ${snack.name}, ${minutes}`} style={[s.bite, large && s.biteLarge]}>
      <MoverFigure mover={{ ...snack, kg: 0 }} size={d.history.bite} />
      <View style={s.biteWords}>
        <Txt role="small" tone="muted"><Txt role="small" style={s.strong}>{shortDay(snack.at)}</Txt>{` ${minutes.replace(' ', nbsp)}`}</Txt>
        <Txt role="small">{snack.name}</Txt>
      </View>
    </View>
  );
}

export function History() {
  const { history, snacks, profile: { unit }, now, go, focus, reduced, resumable } = useDawn();
  const gutter = useGutter();
  const [kind, setKind] = useState<Kind>('all');
  const [open, setOpen] = useState<readonly string[]>(focus ? [focus] : []);
  const [turned, setTurned] = useState<string>();
  const [jumping, setJumping] = useState(false);
  const today = new Date(now).toDateString();
  const workouts = useMemo(() => savedWorkouts(history), [history]);
  const weeks = useMemo(() => weeksOf(kind === 'snacks' ? [] : workouts, kind === 'workouts' ? [] : snacks, now), [kind, workouts, snacks, today]);
  const holds = (week: Week) => week.runs.some(run => run.key === focus);
  const [shown, setShown] = useState(() => Math.max(PAGE, weeks.findIndex(holds) + 1));
  const [target, setTarget] = useState<{ key: string; room: number }>();

  const scroll = useRef<ScrollView>(null);
  const frame = useRef<View>(null);
  const marks = useRef(new Map<string, View>());
  const offset = useRef(0);
  const mark = (key: string) => (view: View | null) => { if (view) marks.current.set(key, view); else marks.current.delete(key); };
  const reach = (key: string, room: number) => frame.current?.measureInWindow((_x, top) => marks.current.get(key)?.measureInWindow((_left, y) => {
    scroll.current?.scrollTo({ y: Math.max(0, offset.current + y - top - room), animated: !reduced });
  }));
  useEffect(() => {
    if (!target) return;
    const wait = requestAnimationFrame(() => reach(target.key, target.room));
    return () => cancelAnimationFrame(wait);
  }, [target]);

  const months = useMemo(() => {
    const found = new Map<string, { title: string; week: number; workouts: number; snacks: number }>();
    const add = (at: number, kind: 'workouts' | 'snacks') => {
      const title = new Date(at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const month = found.get(title) ?? { title, week: 0, workouts: 0, snacks: 0 };
      month.week = Math.max(month.week, mondayOf(at).getTime());
      month[kind]++;
      found.set(title, month);
    };
    workouts.forEach(item => add(item.savedAt, 'workouts'));
    snacks.forEach(item => add(item.at, 'snacks'));
    return [...found.values()].sort((a, b) => b.week - a.week);
  }, [workouts, snacks]);
  const jump = (week: number) => {
    setJumping(false);
    // With a filter on, that exact week may be empty, so go to the next older one that holds something.
    const at = weeks.findIndex(item => item.start <= week);
    if (at < 0) return;
    setShown(count => Math.max(count, at + 1));
    setTarget({ key: `${weeks[at].start}`, room: 0 });
  };

  const toggle = (key: string) => {
    setTurned(key);
    setOpen(old => old.includes(key) ? old.filter(id => id !== key) : [...old, key]);
  };
  // The web stretches a sliding block that also changes size, so there the turned card itself stays out of it.
  const follow = (key: string) => reduced || (Platform.OS === 'web' && (!turned || turned === key)) ? undefined : slide;

  const empty = !workouts.length && !snacks.length;
  let order = 0;
  return (
    <View style={s.fill}>
      <Head title="Workout history" back={go.back}>
        {months.length > 1 && <IconButton icon="calendar-days" label="Jump to a month" onPress={() => setJumping(true)} />}
      </Head>
      {empty ? (
        <DawnScroll contentContainerStyle={s.page}><Waiting start={go.ready} title="Your history starts here" words="Every workout and snack you save finds its place on this page." /></DawnScroll>
      ) : (
        <View ref={frame} collapsable={false} style={s.fill}>
          <DawnScroll ref={scroll} onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }} contentContainerStyle={[s.page, { paddingHorizontal: gutter }]}>
            <Segments label="Show" options={kinds} value={kind} onChange={next => { setTurned(undefined); setKind(next); }} />
            {!weeks.length && (
              <View style={s.none}>
                <Txt role="title" center>{kind === 'snacks' ? 'No snacks yet' : 'No workouts yet'}</Txt>
                <Txt center tone="muted">{kind === 'snacks' ? 'One easy minute is enough to add the first.' : 'Your first one will appear here.'}</Txt>
              </View>
            )}
            {weeks.slice(0, shown).flatMap(week => [
              <Animated.View key={week.start} ref={mark(`${week.start}`)} collapsable={false} layout={follow(`${week.start}`)} style={s.weekHead}>
                <Txt role="title" header>{week.title}</Txt>
                <Txt role="small" tone="muted">{week.range || tally(week.workouts, week.snacks)}</Txt>
              </Animated.View>,
              ...week.runs.map(run => 'snacks' in run
                ? <Animated.View key={run.key} layout={follow(run.key)} style={s.bites}>{run.snacks.map(snack => <Bite key={snack.id} snack={snack} />)}</Animated.View>
                : (
                  <Animated.View key={run.key} ref={mark(run.key)} collapsable={false} layout={follow(run.key)} style={s.run}
                    onLayout={run.key === focus && !target ? () => { setTarget({ key: run.key, room: d.touch }); } : undefined}>
                    <WorkoutCard workout={run.workout} unit={unit} index={order++} open={open.includes(run.key)} lit={run.key === focus} toggle={() => toggle(run.key)}
                      recap={() => go.finish(run.key)} resume={resumable(run.workout) ? () => go.start(run.workout) : undefined} />
                  </Animated.View>
                )),
            ])}
            {weeks.length > shown && <Button kind="soft" label="Show earlier weeks" onPress={() => setShown(shown + PAGE)} style={s.more} />}
          </DawnScroll>
        </View>
      )}
      {jumping && (
        <Sheet title="Jump to a month" close={() => setJumping(false)}>
          {months.map((month, i) => (
            <Tap key={month.title} accessibilityLabel={`${month.title}, ${tally(month.workouts, month.snacks)}`} onPress={() => jump(month.week)}
              style={[s.month, i % 2 ? d.cut.b : d.cut.a]}>
              <Txt role="strong">{month.title}</Txt>
              <Txt role="small" tone="muted">{tally(month.workouts, month.snacks)}</Txt>
            </Tap>
          ))}
        </Sheet>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  page: { flexGrow: 1, paddingTop: d.gap.sm, paddingBottom: d.gap.xxl },
  weekHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.md, marginTop: d.gap.xl, backgroundColor: theme.paper },
  run: { marginTop: d.gap.md },
  bites: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.xs, rowGap: d.gap.xs, marginTop: d.gap.md, backgroundColor: theme.paper },
  bite: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, flexGrow: 1, flexShrink: 1, flexBasis: d.history.biteLeast, minHeight: d.touch },
  biteLarge: { flexBasis: '100%' },
  biteWords: { flexGrow: 1, flexShrink: 1 },
  strong: { fontFamily: theme.bold },
  none: { paddingVertical: d.gap.xxl, gap: d.gap.sm },
  more: { marginTop: d.gap.xl },
  month: { minHeight: d.touch, backgroundColor: light.butter, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md },
});
