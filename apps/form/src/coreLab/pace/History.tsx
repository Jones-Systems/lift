import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { timeInk } from './ChartMinutes';
import { h } from './history.tokens';
import { daysOf, weeksOf, type Show, type Week } from './historyData';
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
  // A removed snack stays in its place as one line with Undo, and leaves for good with the page.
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
            <Choice key={key} label={{ all: 'All', workouts: `Workouts, ${sum.workouts}`, snacks: `Short sessions, ${sum.snacks}` }[key]}
              text={{ all: 'All', workouts: `${sum.workouts} workouts`, snacks: `${sum.snacks} short` }[key].replace(/^1 (\w+)s$/, '1 $1')}
              selected={show === key} onPress={() => { setShow(key); setMore(0); }} testID={`show-${key}`} />
          ))}
        </View>
        {weeks.slice(0, count).map((week, w) => (
          <View key={`${show}-${week.from}`} style={s.week}>
            <WeekHead week={week} index={w} out={out} unit={unit} />
            <View style={s.items}>
              {daysOf(week.items).map(day => {
                // The date stands once beside the first entry of its day.
                const first = day.items[0].id;
                return day.items.map(item => (
                  <View key={item.id} ref={item.id === focus ? asked : undefined} collapsable={false} onLayout={item.id === focus ? arrive : undefined}>
                    {out.includes(item.id)
                      ? <View style={s.gone}>
                          <When at={item.savedAt} shown={item.id === first} />
                          <Changed testID={`removed-${item.id}`} text="Short session removed" undo={() => setOut(old => old.filter(id => id !== item.id))} />
                        </View>
                      : <Entry item={item} dated={item.id === first} open={open === item.id} welcome={item.id === focus} toggle={toggle} recap={recap} remove={remove} unit={unit} />}
                  </View>
                ));
              })}
            </View>
          </View>
        ))}
        {!weeks.length && <View style={s.none}>
          <Txt role="lead">{show === 'snacks' ? 'No short sessions yet' : 'No workouts yet'}</Txt>
          <Txt color={p.theme.muted}>{show === 'snacks' ? 'A short session is a few minutes of movement in your day. You can add one from Progress.' : 'Your first one will show up here.'}</Txt>
        </View>}
        {left > 0 ? <Button compact kind="soft" label="Show earlier" trail="chevron-down" onPress={() => setMore(more + 1)} testID="history-earlier" />
          : weeks.length > 0 && <Txt role="detail" color={p.theme.muted} center>That’s where you started.</Txt>}
      </>}
      {!saved.length && <View style={s.none}>
        <Txt role="display">Your first workout will show up here</Txt>
        <Txt color={p.theme.muted}>So will the short sessions in between.</Txt>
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

/** The day in the left column. It is empty for a second entry on the same day. */
function When({ at, shown }: { at: number; shown: boolean }) {
  const large = useLarge();
  return (
    <View style={[s.date, large && s.dateLarge]}>
      {shown && <Txt role="small" color={p.theme.muted} lines={1}>{dayName(at)} <Txt role="small" color={p.theme.ink} style={s.number}>{new Date(at).getDate()}</Txt></Txt>}
    </View>
  );
}

/** A workout is a tall row with its name in large letters. A snack is one quiet line with a dot. */
const Entry = memo(function Entry({ item, dated, open, welcome, toggle, recap, remove, unit }: {
  item: PaceSession; dated: boolean; open: boolean; welcome: boolean; toggle(id: string): void; recap(id: string): void; remove(id: string): void; unit: Unit;
}) {
  const large = useLarge();
  const lifted = liftedIn(item, unit);
  const minutes = `${minutesOf(item.seconds)} min`;
  const day = dayName(item.savedAt, 'long');
  const sets = item.snack ? '' : item.entries.length < item.plan.total ? `${item.entries.length} of ${plural(item.plan.total, 'set')}` : plural(item.entries.length, 'set');
  const facts = [minutes, item.snack ? '' : lifted ? spelled(lifted, false, unit) : 'bodyweight', item.snack ? '' : plural(item.entries.length, 'set')].filter(Boolean).join(' · ');
  const time = new Date(item.savedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const label = `${day}, ${shortDate(item.savedAt)}. ${item.plan.name}. ${facts}${item.snack ? ' short session' : ''}.`;
  const date = <When at={item.savedAt} shown={dated} />;
  if (item.snack) {
    const reps = item.entries.reduce((sum, entry) => sum + entry.reps, 0);
    return (
      <View>
        <Tap testID={`history-${item.id}`} label={label} state={{ expanded: open }} onPress={() => toggle(item.id)} style={[s.snack, large && s.stack]} give={0.985}>
          {date}
          <View style={s.across}>
            <View style={s.dot} />
            <View style={s.brief}><Txt role="small">{item.plan.name}</Txt><Txt role="small" color={p.theme.muted}>{minutes}</Txt></View>
            <Turn open={open} />
          </View>
        </Tap>
        <Unroll open={open}>
          <View style={[s.snackIn, large && s.flush]}>
            <Txt role="detail" color={p.theme.muted}>{`Saved at ${time}.${reps ? ` ${plural(reps, 'rep')} in all.` : ''}`}</Txt>
            <Button compact kind="plain" label={`Remove ${item.plan.name}`} text="Remove" onPress={() => remove(item.id)} style={s.start} testID={`remove-${item.id}`} />
          </View>
        </Unroll>
      </View>
    );
  }
  return (
    <View>
      <Arrival play={welcome} />
      <Tap testID={`history-${item.id}`} label={label} state={{ expanded: open }} onPress={() => toggle(item.id)} style={[s.row, large && s.stack]} give={0.985}>
        <View style={s.level}>{date}</View>
        <View style={s.across}>
          <View style={s.words}>
            <Txt role="lead">{item.plan.name}</Txt>
            <Txt role="detail" color={p.theme.muted}>{[minutes, sets, lifted ? spelled(lifted, false, unit) : 'bodyweight'].join(' · ')}</Txt>
          </View>
          <Turn open={open} />
        </View>
      </Tap>
      <Unroll open={open}>
        <View style={s.inside}>
          <SetsDone item={item} unit={unit} />
          <View style={s.after}>
            <Txt role="small" color={p.theme.muted}>Saved at {time}</Txt>
            <Button compact kind="soft" label="Open the recap" trail="arrow-right" onPress={() => recap(item.id)} style={s.recap} testID={`open-recap-${item.id}`} />
          </View>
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
  /** One soft surface holds the whole week. */
  items: { backgroundColor: p.theme.card, borderRadius: p.radius.xl, paddingVertical: p.space.s, paddingLeft: p.space.ml, paddingRight: p.space.m },
  arrival: { left: -p.space.s, right: -p.space.xs, borderRadius: p.radius.l, backgroundColor: p.color.chalk },
  date: { width: h.date },
  dateLarge: { width: 'auto' },
  number: { fontFamily: p.theme.bold },
  level: { paddingTop: p.space.xs },
  across: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  row: { flexDirection: 'row', gap: p.space.s, paddingVertical: p.space.m },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: 0, paddingVertical: p.space.s },
  inside: { paddingBottom: p.space.ml, gap: p.space.sm },
  after: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: p.space.s },
  recap: { backgroundColor: p.color.chalk },
  start: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  snack: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, minHeight: p.size.touch },
  brief: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
  dot: { width: h.dot, height: h.dot, borderRadius: h.dot / 2, backgroundColor: timeInk.snacks },
  snackIn: { paddingLeft: h.date + p.space.s + h.dot + p.space.s },
  flush: { paddingLeft: h.dot + p.space.s },
  gone: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: p.space.s },
  none: { gap: p.space.s, paddingVertical: p.space.xl },
});
