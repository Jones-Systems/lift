import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText, shift } from '../dates';
import type { Journey } from '../model';
import { weightText, type Workout } from '../progress/records';
import { HistoryEntry, SnackEntry } from './HistoryEntry';
import { Arrive, useSeen } from './motion';
import { p } from './progress.tokens';
import { Switch } from './ProgressParts';
import { useStage } from './stage';
import { bestsBySession, minutesOf, snackOwn, useRows } from './stats';
import { useExtras, type Snack } from './store';
import { s, spring } from './tokens';
import { Action, CircleButton, Page, T } from './ui';

const filters = ['All', 'Workouts', 'Snacks'] as const;
type Filter = (typeof filters)[number];
type Item = { id: string; day: string; order: number; row?: Workout; snack?: Snack };
const pageful = 4;

/** The month at a glance: a tall mark for each workout day, a short one for a snack, a pebble for rest. */
function Beat({ month, items }: { month: string; items: Item[] }) {
  const quiet = useReduceMotion();
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { if (quiet) at.value = 1; else if (seen) at.value = withSpring(1, spring.stretch); }, [at, quiet, seen]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scaleY: at.value }] }));
  const days: string[] = [];
  for (let day = month + '-01'; day.startsWith(month); day = shift(day, 1)) days.push(day);
  const worked = new Set(items.filter(item => item.row).map(item => item.day)), snacked = new Set(items.filter(item => item.snack).map(item => item.day));
  return <Animated.View ref={ref as never} aria-hidden style={[p.beat, !quiet && rise]}>
    {days.map(day => <View key={day} style={p.beatDay}>
      <View style={worked.has(day) ? p.beatWorkout : snacked.has(day) ? p.beatSnack : p.beatRest} />
    </View>)}
  </Animated.View>;
}

export function History({ j }: { j: Journey }) {
  const stage = useStage();
  const { snacks, feel, credits, removeSnack, addSnack, credit } = useExtras();
  /** A snack just taken off, still standing in its place with Undo. */
  const [gone, setGone] = useState<{ snack: Snack; day?: string } | null>(null);
  const { rows, today } = useRows(j);
  const unit = j.data.prefs.unit;
  const [focus] = useState(stage.focus);
  const [filter, setFilter] = useState<Filter>('All');
  const [open, setOpen] = useState<string | undefined>(focus);
  const [shown, show] = useState(pageful);
  const bests = useMemo(() => bestsBySession(rows), [rows]);
  const names = new Set(rows.map(row => row.session.routine.name)), only = names.size === 1 ? [...names][0] + ' ' : '';
  const months = useMemo(() => {
    const items: Item[] = [
      ...(filter === 'Snacks' ? [] : rows.map(row => ({ id: row.session.id, day: row.day, order: Date.parse(row.session.completedAt ?? row.session.startedAt), row }))),
      ...(filter === 'Workouts' ? [] : [...snacks, ...(gone ? [gone.snack] : [])].map(snack => ({ id: snack.id, day: snack.day, order: Date.parse(snack.day + 'T12:00:00'), snack }))),
    ].sort((a, b) => b.day.localeCompare(a.day) || b.order - a.order);
    const groups = new Map<string, Item[]>();
    for (const item of items) groups.set(item.day.slice(0, 7), [...groups.get(item.day.slice(0, 7)) ?? [], item]);
    return [...groups];
  }, [filter, gone, rows, snacks]);

  // Bring the workout someone came for into view, wherever it sits.
  const { height } = useWindowDimensions();
  const scroll = useRef<ScrollView>(null);
  const places = useRef<{ month?: number; entry?: number; done?: boolean }>({});
  const reach = () => {
    const { month, entry, done } = places.current;
    if (done || month === undefined || entry === undefined) return;
    places.current.done = true;
    // Leave the top of the page alone when the workout is already in sight.
    if (month + entry > height / 2) scroll.current?.scrollTo({ y: month + entry - height / 5, animated: !j.quiet });
  };
  useEffect(() => {
    const at = focus ? months.findIndex(([, items]) => items.some(item => item.id === focus)) : -1;
    if (at >= shown) show(at + 1);
  }, [focus, months, shown]);

  return <Page id="tempo-history" scrollRef={scroll}>
    <View style={s.header}>
      <View style={p.back}>
        <CircleButton icon="back" label="Back" onPress={j.back} />
        <T kind="page" testID="heading" accessibilityRole="header" style={s.shrink}>History</T>
      </View>
    </View>
    {(rows.length > 0 || snacks.length > 0) && <View style={p.choose}><Switch<Filter> options={filters} value={filter} onChange={setFilter} /></View>}
    {months.slice(0, shown).map(([month, items]) => {
      const work = items.flatMap(item => item.row ?? []), little = items.flatMap(item => item.snack && item.snack !== gone?.snack ? item.snack : []);
      const lifted = work.reduce((sum, row) => sum + row.lifted, 0) + little.reduce((sum, row) => sum + snackOwn(row, credits[row.id], rows, unit), 0);
      const minutes = work.reduce((sum, row) => sum + (minutesOf(row) ?? 0), 0) + little.reduce((sum, row) => sum + row.minutes, 0);
      const sums: [string, string][] = [
        ...(work.length ? [[String(work.length), only + (work.length === 1 ? 'workout' : 'workouts')] as [string, string]] : []),
        ...(little.length ? [[String(little.length), little.length === 1 ? 'exercise snack' : 'exercise snacks'] as [string, string]] : []),
        [String(minutes), 'min'], ...(lifted ? [[weightText(lifted), unit] as [string, string]] : []),
      ];
      return <View key={month + filter} style={p.month}
        onLayout={event => { if (items.some(item => item.id === focus)) { places.current.month = event.nativeEvent.layout.y; reach(); } }}>
        <T kind="title" accessibilityRole="header">{dayText(month + '-01', { month: 'long', ...(month.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) })}</T>
        <View style={p.sums} accessible accessibilityLabel={sums.map(pair => pair.join(' ')).join(', ')}>
          {sums.map(([size, name]) => <View key={name} style={p.sum}><T kind="action">{size}</T><T kind="detail" style={s.muted}>{name}</T></View>)}
        </View>
        <Beat month={month} items={items} />
        {items.map((item, i) => <View key={item.id} onLayout={event => { if (item.id === focus) { places.current.entry = event.nativeEvent.layout.y; reach(); } }}>
          <Arrive index={i % 4} from="below">
            {item.row ? <HistoryEntry row={item.row} unit={unit} named={names.size > 1} bests={bests.get(item.id)} open={open === item.id} feel={feel[item.id]} welcome={item.id === focus}
              toggle={() => setOpen(open === item.id ? undefined : item.id)} /> : item.snack && (item.snack === gone?.snack
              ? <View style={p.goneRow}><T kind="detail" accessibilityLiveRegion="polite" style={[s.muted, s.shrink]}>{`${item.snack.name} removed`}</T>
                <Action kind="link" icon="replay" label="Undo" onPress={() => { const back = addSnack(gone.snack); if (gone.day) credit(back, gone.day); setGone(null); setOpen(back); }} /></View>
              : <SnackEntry snack={item.snack} unit={unit} open={open === item.id} toggle={() => setOpen(open === item.id ? undefined : item.id)}
                remove={() => { const { snack } = item; if (!snack) return; setGone({ snack, day: credits[snack.id]?.session ? undefined : credits[snack.id]?.day }); removeSnack(snack.id); }} />)}
          </Arrive>
        </View>)}
      </View>;
    })}
    {months.length > shown && <Action kind="secondary" style={s.top20} label="Show earlier months" onPress={() => show(shown + pageful)} />}
    {!months.length && <View style={p.none}>
      <T kind="title">{filter === 'Snacks' ? 'No exercise snacks yet.' : 'Your story starts here.'}</T>
      <T style={s.muted}>{filter === 'Snacks' ? 'An exercise snack is a few minutes of movement between other things.' : 'Finish a workout and it lands on this page, set by set.'}</T>
      {filter === 'Snacks' ? <Action kind="secondary" label="Add an exercise snack" onPress={stage.snack} /> : <Action kind="secondary" label="Go to Today" onPress={j.home} />}
    </View>}
  </Page>;
}
