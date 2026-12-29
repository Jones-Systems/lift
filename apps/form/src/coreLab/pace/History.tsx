import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { timeInk } from './ChartMinutes';
import { h } from './history.tokens';
import { weeksOf, type Show, type Week } from './historyData';
import { SetsDone } from './historySets';
import { Button, Choice, Head, p, Txt, useLarge } from './kit';
import { dayName, dayStart, longMinutes, minutesOf, plural, shortDate, type PaceSession } from './model';
import { PaceScroll, run, Tap, useSeen, useStill } from './motion';
import { Changed } from './planMove';
import { Unroll } from './planUnroll';
import { liftedIn, minutesIn, spelled, totals } from './progressData';
import { FigureCredit } from './TurnFigure';

type Unit = 'lb' | 'kg';

/** Every saved workout and snack, gathered by week. Each one opens in place to show what was done. */
export function History() {
  const { history: saved, now, profile: { unit }, focus, go, openRecap, removeSnack } = usePace();
  const [show, setShow] = useState<Show>('all');
  const [open, setOpen] = useState<string | undefined>(focus);
  const [more, setMore] = useState(0);
  // A snack taken out stays in its place as one line with Undo, and leaves for good with the page.
  const [out, setOut] = useState<readonly string[]>([]);
  const leaving = useRef(out);
  leaving.current = out;
  const forget = useRef(removeSnack);
  forget.current = removeSnack;
  useEffect(() => () => leaving.current.forEach(id => forget.current(id)), []);
  const history = useMemo(() => saved.filter(item => !out.includes(item.id)), [out, saved]);
  const scroll = useRef<ScrollView>(null);
  const asked = useRef<View>(null);
  const placed = useRef(false);
  const weeks = useMemo(() => weeksOf(saved, show, now, unit, out), [now, out, saved, show, unit]);
  const sum = useMemo(() => totals(history, unit), [history, unit]);
  const target = focus ? weeks.findIndex(week => week.items.some(item => item.id === focus)) : -1;
  // An entry that was asked for is always on the page, however old it is.
  const count = Math.max(h.weeksAtFirst, target + 1) + more * h.weeksMore;
  const toggle = useCallback((id: string) => setOpen(old => old === id ? undefined : id), []);
  const recap = useCallback((id: string) => openRecap(id), [openRecap]);
  const remove = useCallback((id: string) => { setOut(old => [...old, id]); setOpen(undefined); }, []);
  /** Brings the entry someone came to see near the top, once, after it has a place on the page. */
  const arrive = () => {
    if (placed.current) return;
    placed.current = true;
    requestAnimationFrame(() => asked.current?.measureInWindow((_x, y) => { if (y > 300) scroll.current?.scrollTo({ y: y - 150, animated: false }); }));
  };
  const left = weeks.length - count;
  return (
    <PaceScroll scrollRef={scroll} testID="pace-history" style={s.page} contentContainerStyle={s.content}>
      <Head title="History" back={() => go('progress')} backLabel="Back to Progress" />
      {saved.length > 0 && <>
        <View style={s.filters} accessibilityRole="radiogroup" accessibilityLabel="Show">
          {(['all', 'workouts', 'snacks'] as const).map(key => (
            <Choice key={key} label={{ all: 'All', workouts: `Workouts, ${sum.workouts}`, snacks: `Snacks, ${sum.snacks}` }[key]}
              text={{ all: 'All', workouts: `${sum.workouts} workouts`, snacks: `${sum.snacks} snacks` }[key].replace(/^1 (\w+)s$/, '1 $1')}
              selected={show === key} onPress={() => { setShow(key); setMore(0); }} testID={`show-${key}`} />
          ))}
        </View>
        {weeks.slice(0, count).map((week, w) => (
          <View key={`${show}-${week.from}`} style={s.week}>
            <WeekHead week={week} index={w} out={out} unit={unit} />
            <View style={s.items}>
              {week.items.map(item => (
                <View key={item.id} ref={item.id === focus ? asked : undefined} collapsable={false} onLayout={item.id === focus ? arrive : undefined}>
                  {out.includes(item.id)
                    ? <Changed testID={`removed-${item.id}`} text={`${item.plan.name} taken out`} undo={() => setOut(old => old.filter(id => id !== item.id))} />
                    : <Entry item={item} open={open === item.id} welcome={item.id === focus} toggle={toggle} recap={recap} remove={remove} unit={unit} />}
                </View>
              ))}
            </View>
          </View>
        ))}
        {!weeks.length && <View style={s.none}>
          <Txt role="lead">{show === 'snacks' ? 'No snacks yet' : 'No workouts yet'}</Txt>
          <Txt color={p.theme.muted}>{show === 'snacks' ? 'A snack is a few minutes of movement in your day. You can add one from Progress.' : 'Your first one will show up here.'}</Txt>
        </View>}
        {left > 0 ? <Button compact kind="soft" label="Show earlier" trail="chevron-down" onPress={() => setMore(more + 1)} testID="history-earlier" />
          : weeks.length > 0 && <Txt role="detail" color={p.theme.muted} center>That’s where you started.</Txt>}
      </>}
      {!saved.length && <View style={s.none}>
        <Txt role="display">Your first workout will show up here</Txt>
        <Txt color={p.theme.muted}>So will the snacks in between.</Txt>
      </View>}
    </PaceScroll>
  );
}

/** The name of a week, its totals, and its seven days as fine lines: how long each day's movement was. */
function WeekHead({ week, index, out, unit }: { week: Week; index: number; out: readonly string[]; unit: Unit }) {
  const large = useLarge();
  const { ref, seen } = useSeen();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const from = dayStart(week.from, i);
    const inside = week.items.filter(item => !out.includes(item.id) && item.savedAt >= from && item.savedAt < dayStart(from, 1));
    return { work: minutesIn(inside.filter(item => !item.snack)), snack: minutesIn(inside.filter(item => item.snack)) };
  }), [out, week]);
  return (
    <View ref={ref} collapsable={false} style={s.weekHead}>
      <View style={s.words}>
        <Txt role="title">{week.title}</Txt>
        <Txt role="detail" color={p.theme.muted}>{[week.workouts ? plural(week.workouts, 'workout') : '', week.minutes ? longMinutes(week.minutes) : 'Nothing saved', week.lifted ? spelled(week.lifted, false, unit) : ''].filter(Boolean).join(' · ')}</Txt>
      </View>
      {!large && <View style={s.rhythm} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {days.map((day, i) => <DayLine key={i} {...day} delay={index < 3 ? index * 80 + i * 35 : i * 35} play={seen} />)}
      </View>}
    </View>
  );
}

function DayLine({ work, snack, delay, play }: { work: number; snack: number; delay: number; play: boolean }) {
  const still = useStill();
  const r = h.rhythm;
  const size = (minutes: number) => minutes ? Math.max(r.least, Math.min(1, minutes / r.most) * (r.high - r.least)) : 0;
  const grown = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (still) grown.value = 1; else if (play) grown.value = withDelay(delay, withTiming(1, run(420))); }, [delay, grown, play, still]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: grown.value }] }));
  if (!work && !snack) return <View style={s.quiet} />;
  return (
    <Animated.View style={[s.day, grow]}>
      {snack > 0 && <View style={[s.line, { height: size(snack), backgroundColor: timeInk.snacks }]} />}
      {work > 0 && <View style={[s.line, { height: size(work), backgroundColor: timeInk.workouts }]} />}
    </Animated.View>
  );
}

/** A workout has a full row on its own surface. A snack is one short line between them. */
const Entry = memo(function Entry({ item, open, welcome, toggle, recap, remove, unit }: {
  item: PaceSession; open: boolean; welcome: boolean; toggle(id: string): void; recap(id: string): void; remove(id: string): void; unit: Unit;
}) {
  const lifted = liftedIn(item, unit);
  const minutes = `${minutesOf(item.seconds)} min`;
  const day = dayName(item.savedAt, 'long');
  const sets = item.snack ? '' : item.entries.length < item.plan.total ? `${item.entries.length} of ${plural(item.plan.total, 'set')}` : plural(item.entries.length, 'set');
  const facts = [minutes, item.snack ? '' : lifted ? spelled(lifted, false, unit) : 'bodyweight', item.snack ? '' : plural(item.entries.length, 'set')].filter(Boolean).join(' · ');
  const time = new Date(item.savedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const label = `${day}, ${shortDate(item.savedAt)}. ${item.plan.name}. ${facts}${item.snack ? ' snack' : ''}.`;
  if (item.snack) {
    return (
      <View>
        <Tap testID={`history-${item.id}`} label={label} state={{ expanded: open }} onPress={() => toggle(item.id)} style={s.snack} give={0.985}>
          <View style={s.snackLine} />
          <View style={s.brief}><Txt role="detail">{item.plan.name}</Txt><Txt role="small" color={p.theme.muted}>{`${dayName(item.savedAt)}, ${minutes}`}</Txt></View>
          <Turn open={open} />
        </Tap>
        <Unroll open={open}>
          <View style={s.snackIn}>
            <Txt role="detail" color={p.theme.muted}>{`${day}, ${shortDate(item.savedAt)} at ${time}. ${item.entries.length ? plural(item.entries.reduce((sum, entry) => sum + entry.reps, 0), 'rep') + ' in a short exercise snack.' : 'A short exercise snack.'}`}</Txt>
            <Button compact kind="plain" label="Take this out" onPress={() => remove(item.id)} style={s.start} testID={`remove-${item.id}`} />
          </View>
        </Unroll>
      </View>
    );
  }
  return (
    <View style={s.workout}>
      <Arrival play={welcome} />
      <Tap testID={`history-${item.id}`} label={label} state={{ expanded: open }} onPress={() => toggle(item.id)} style={s.row} give={0.985}>
        <View style={s.words}>
          <Txt role="lead">{item.plan.name}</Txt>
          <Txt role="detail">{`${day}, ${shortDate(item.savedAt)}`}</Txt>
          <Txt role="detail" color={p.theme.muted}>{[minutes, sets, lifted ? spelled(lifted, false, unit) : 'bodyweight'].join(' · ')}</Txt>
        </View>
        <Turn open={open} />
      </Tap>
      <Unroll open={open}>
        <View style={s.inside}>
          <SetsDone item={item} unit={unit} />
          <Txt role="small" color={p.theme.muted}>Saved at {time}</Txt>
          <Button compact kind="soft" label="Open the recap" trail="arrow-right" onPress={() => recap(item.id)} style={s.recap} testID={`open-recap-${item.id}`} />
          <FigureCredit />
        </View>
      </Unroll>
    </View>
  );
});

/** The entry someone came to see is a little lighter at first, then settles. */
function Arrival({ play }: { play: boolean }) {
  const still = useStill();
  const shown = useSharedValue(play && !still ? 1 : 0);
  useEffect(() => { shown.value = withDelay(700, withTiming(0, run(1200))); }, [shown]);
  const glow = useAnimatedStyle(() => ({ opacity: shown.value }));
  return play ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.arrival, glow]} /> : null;
}

function Turn({ open }: { open: boolean }) {
  const still = useStill();
  const turned = useSharedValue(open ? 1 : 0);
  useEffect(() => { turned.value = still ? Number(open) : withTiming(Number(open), run(240)); }, [open, still, turned]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value * 180}deg` }] }));
  return <Animated.View style={spin}><Icon name="chevron-down" size={p.size.iconS} color={p.theme.muted} /></Animated.View>;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.xxl, gap: p.space.l },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.xs, marginRight: -p.space.s },
  week: { gap: p.space.sm, paddingTop: p.space.xs },
  weekHead: { flexDirection: 'row', alignItems: 'flex-end', gap: p.space.m },
  words: { flex: 1 },
  rhythm: { flexDirection: 'row', alignItems: 'flex-end', gap: h.rhythm.gap, height: h.rhythm.high + p.space.xs, paddingBottom: p.space.xs },
  day: { gap: p.space.xxs, transformOrigin: 'bottom' },
  line: { width: h.rhythm.line, borderRadius: h.rhythm.line / 2 },
  quiet: { width: h.rhythm.line, height: p.size.ring, borderRadius: p.size.ring, backgroundColor: p.theme.line },
  items: { gap: p.space.xs },
  workout: { backgroundColor: p.theme.card, borderRadius: p.radius.l, paddingHorizontal: p.space.ml },
  arrival: { borderRadius: p.radius.l, backgroundColor: p.color.chalk },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingVertical: p.space.m },
  inside: { paddingBottom: p.space.ml, gap: p.space.sm },
  recap: { alignSelf: 'flex-start', backgroundColor: p.color.chalk },
  start: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  snack: { flexDirection: 'row', alignItems: 'center', gap: p.space.sm, minHeight: p.size.touch, paddingLeft: p.space.s, paddingRight: p.space.ml },
  brief: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
  snackLine: { width: h.snackLine, height: h.snackHigh, borderRadius: h.snackLine, backgroundColor: timeInk.snacks },
  snackIn: { paddingLeft: p.space.s + p.space.sm + h.snackLine, paddingRight: p.space.ml, paddingBottom: p.space.xs },
  none: { gap: p.space.s, paddingVertical: p.space.xl },
});
