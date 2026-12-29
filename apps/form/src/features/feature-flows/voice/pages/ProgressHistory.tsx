// History, in place of the charts: everything done, newest first, week by week. Workouts carry their weight, drawn as a
// slim bar, and open to show every set; walks and short exercise snacks are quieter lines between them. The words at
// the top narrow it down.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutRectangle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { haptic, timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useEffectiveScale, useFlowEnv } from '../../kit';
import type { PageProps } from '../contract';
import { loadWords, MOVES } from '../model';
import { Arrive, Turn } from '../turn';
import { Glyph, heading, hidden, keysFor, Pill, Round, Say, stateOf, useCapped, useGround } from '../ui';
import { grounds, lettering, progress as p, voice } from './progress.tokens';
import {
  dayBrief, dayWords, entriesOf, grouped, hideHistory, hoursWords, liftedIn, NB, plural, WEEKS, weekEntries, weekWords, type Entry, type EntryKind, type LoggedMove,
} from './progressModel';

/** A size of this page's own that still follows the reader's text size, as far as headlines do. */
export function useSized(spec: { size: number; line: number }) {
  const { emulated } = useFlowEnv();
  const by = useEffectiveScale('sectionTitle');
  return { fontSize: spec.size * (emulated ? by : 1), lineHeight: spec.line * (emulated ? by : 1) };
}

/* ---------------- words as a control ---------------- */

/**
 * A few words in a row, one of them chosen: brighter than the rest, with a short line under it that slides to the next
 * choice. Used for the range on the charts and for what History lists.
 */
export function Choice<Id extends string>({ items, value, onChange, label, testID, big }: {
  items: readonly { id: Id; label: string; name?: string }[]; value: Id; onChange: (id: Id) => void; label: string; testID: string; big?: boolean;
}) {
  const { compact, large } = useFlowEnv();
  const ground = useGround();
  const reduce = useReduceMotion();
  const size = useCapped(big && !large ? 'sectionTitle' : 'bodyStrong', p.words.textMax);
  const [spots, setSpots] = useState<Partial<Record<Id, LayoutRectangle>>>({});
  const spot = spots[value];
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const wide = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!spot) return;
    // It is simply there at first; only a new choice makes it travel.
    const to = (at: number) => (placed.current && !reduce ? withSpring(at, voice.motion.soft) : withTiming(at, timingConfig(0, true)));
    x.value = to(spot.x + p.words.reach);
    y.value = to(spot.y + spot.height - p.words.lineDrop);
    wide.value = to(spot.width - 2 * p.words.reach);
    placed.current = true;
  }, [spot, reduce, x, y, wide]);
  const line = useAnimatedStyle(() => ({ width: wide.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.words, { columnGap: compact || large ? p.words.gapCompact : p.words.gap }]}>
      {items.map((item) => {
        const on = item.id === value;
        const press = () => { haptic('selection'); onChange(item.id); };
        return (
          <Pressable key={item.id} testID={`${testID}-${item.id}`} accessibilityRole="radio" accessibilityLabel={item.name ?? item.label} {...stateOf({ checked: on })} {...keysFor(press)}
            onLayout={(event) => { const { layout } = event.nativeEvent; setSpots((now) => ({ ...now, [item.id]: layout })); }}
            onPress={press} style={s.word}>
            <Say role={big && !large ? 'sectionTitle' : 'bodyStrong'} tone={on ? 'ink' : 'soft'} fixed style={size}>{item.label}</Say>
          </Pressable>
        );
      })}
      <Animated.View {...hidden} style={[s.wordLine, { backgroundColor: ground.ink }, line]} />
    </View>
  );
}

/* ---------------- history ---------------- */

type Shown = 'all' | EntryKind;
const SHOWN: readonly { id: Shown; label: string; name: string }[] = [
  { id: 'all', label: 'All', name: 'Everything' }, { id: 'strength', label: 'Workouts', name: 'Workouts only' },
  { id: 'walk', label: 'Walks', name: 'Walks only' }, { id: 'snack', label: 'Snacks', name: 'Exercise snacks only' },
];

export function ProgressHistory({ app }: PageProps) {
  const entries = entriesOf(app);
  const [shown, setShown] = useState<Shown>('all');
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(entries[0]?.fresh ? entries[0].id : null);
  const top = useRef<View>(null);
  // Opens at its top. On web the frame's scroller keeps the charts' position otherwise.
  useLayoutEffect(() => {
    let node = top.current as unknown as { parentElement?: unknown; scrollTop?: number } | null;
    while (node) { if (node.scrollTop) node.scrollTop = 0; node = (node.parentElement ?? null) as typeof node; }
  }, []);
  const kept = shown === 'all' ? entries : entries.filter((entry) => entry.kind === shown);
  // Walks and snacks are few and short, so those lists are never cut.
  const cut = !all && (shown === 'all' || shown === 'strength');
  const weeks = Array.from({ length: WEEKS }, (_unused, index) => WEEKS - 1 - index).slice(0, cut ? p.history.first : WEEKS)
    .map((week) => ({ week, entries: weekEntries(kept, week) })).filter((week) => week.entries.length);
  const most = Math.max(1, ...entries.map(liftedIn));
  return (
    <View ref={top} style={s.page} testID="progress-history">
      <View style={s.head}>
        <View style={s.titleRow}>
          <Round icon="arrow-left" label="Back to charts" testID="progress-history-back" onPress={hideHistory} />
          <Say role="pageTitle" {...heading(1)}>History</Say>
        </View>
        <Choice items={SHOWN} value={shown} onChange={setShown} label="What to list" testID="progress-history-show" />
      </View>
      {weeks.map((week, index) => <Week key={`${shown}${week.week}`} {...week} shown={shown} most={most} open={open} onOpen={setOpen} first={index} />)}
      {cut ? <Pill label="Show earlier weeks" icon="chevron-down" onPress={() => setAll(true)} testID="progress-history-more" style={s.more} /> : null}
      {all || !cut ? <Say role="meta" tone="soft">That is everything from the last six weeks.</Say> : null}
    </View>
  );
}

const NOUN: Record<Shown, string> = { all: 'workout', strength: 'workout', walk: 'walk', snack: 'snack' };

function Week({ week, entries, shown, most, open, onOpen, first }: {
  week: number; entries: readonly Entry[]; shown: Shown; most: number; open: string | null; onOpen: (id: string | null) => void; first: number;
}) {
  const kg = entries.reduce((total, entry) => total + liftedIn(entry), 0);
  const minutes = hoursWords(entries.reduce((total, entry) => total + entry.minutes, 0));
  const count = shown === 'all' ? entries.filter((entry) => entry.kind === 'strength').length : entries.length;
  return (
    <View style={s.week}>
      <Arrive index={first} style={s.weekHead}>
        <Say role="sectionTitle" {...heading()}>{weekWords(week)}</Say>
        <Say role="meta" tone="soft">{`${plural(count, NOUN[shown])}, ${kg ? `${grouped(kg)}${NB}kg in ` : ''}${minutes}`}</Say>
      </Arrive>
      {entries.map((entry, index) => (
        <Arrive key={entry.id} index={first + index + 1}>
          <Row entry={entry} order={first + index + 1} most={most} open={open === entry.id} onPress={() => onOpen(open === entry.id ? null : entry.id)} />
        </Arrive>
      ))}
    </View>
  );
}

/** One thing done. A workout is set large with its weight; a walk or a snack is a single quiet line. */
function Row({ entry, order, most, open, onPress }: { entry: Entry; order: number; most: number; open: boolean; onPress: () => void }) {
  const { stacked } = useFlowEnv();
  const ground = useGround();
  const titled = useSized(p.history.title);
  const kg = liftedIn(entry);
  const reps = plural(entry.moves.flatMap((item) => item.sets).reduce((total, set) => total + set.reps, 0), 'rep');
  const total = kg > 0 ? `${grouped(kg)}${NB}kg` : reps;
  const when = `${dayWords(entry.at)}, ${entry.minutes}${NB}min`;
  const brief = `${dayBrief(entry.at)}, ${entry.minutes}${NB}min`;
  const turn = <Turn face={open ? 'open' : 'closed'}><Glyph name={open ? 'chevron-up' : 'chevron-down'} size="notice" tone="soft" /></Turn>;
  const sets = open ? <View style={s.moves}>{entry.moves.map((item, index) => <Arrive key={index} index={index}><Sets item={item} /></Arrive>)}</View> : null;
  const raised = open || entry.fresh ? { backgroundColor: entry.fresh ? ground.raisedStrong : ground.raised } : null;
  const press = {
    testID: `progress-entry-${entry.id}`, accessibilityRole: 'button' as const, ...stateOf({ expanded: open }), accessibilityHint: open ? 'Hides the sets' : 'Shows every set',
    accessibilityLabel: `${entry.title}. ${when}. ${total}.${entry.part ? ' Part done.' : entry.fresh ? ' Just finished.' : ''}`, onPress: () => { haptic('selection'); onPress(); },
  };
  if (entry.kind !== 'strength') {
    const line = (
      <View style={s.line}>
        <View style={s.lineTitle}><Say role="body" style={s.shrink}>{entry.title}</Say>{entry.moves.length ? turn : null}</View>
        <Say role="body" tone="soft">{brief}</Say>
      </View>
    );
    if (!entry.moves.length) return <View accessible accessibilityLabel={`${entry.title}. ${dayWords(entry.at)}, ${entry.minutes} minutes`}>{line}</View>;
    return (
      <View style={[s.place, open && s.placeOpen, raised]}>
        <Pressable {...press} style={({ pressed }) => pressed && s.pressed}>{line}</Pressable>
        {sets}
      </View>
    );
  }
  return (
    <View style={[s.place, s.workout, entry.fresh && s.workoutFresh, raised]}>
      <Pressable {...press} style={({ pressed }) => pressed && s.pressed}>
        <View style={s.row}>
          <View style={s.fill}>
            {entry.fresh ? <Say role="bodyStrong" tone="accent">{entry.part ? 'Part done' : 'Just finished'}</Say> : null}
            <Say role="bodyStrong" style={[s.display, titled]}>{entry.title}</Say>
            <Say role="body" tone="soft">{brief}</Say>
            {stacked ? <Total words={total} /> : null}
          </View>
          {stacked ? null : <Total words={total} />}
          {turn}
        </View>
        <Weight share={kg / most} now={!!entry.fresh} order={order} />
      </Pressable>
      {sets}
    </View>
  );
}

/** The weight of one workout as a length, against the heaviest one listed. It grows into place as the list arrives. */
function Weight({ share, now, order }: { share: number; now: boolean; order: number }) {
  const reduce = useReduceMotion();
  const long = useSharedValue(reduce ? 1 : p.motion.from);
  useEffect(() => {
    long.value = reduce ? 1 : withDelay(Math.min(order, voice.motion.staggerMost) * p.motion.stagger, withSpring(1, p.motion.rise));
  }, [reduce, order, long]);
  const grown = useAnimatedStyle(() => ({ width: `${Math.min(1, long.value) * 100}%` }));
  return (
    <View {...hidden} style={[s.weight, { width: `${Math.max(p.history.barLeast, share * p.history.barMost) * 100}%` }]}>
      <Animated.View style={[s.weightBar, { backgroundColor: now ? p.color.now : p.color.long }, grown]} />
    </View>
  );
}

function Total({ words }: { words: string }) {
  const sized = useSized(p.history.value);
  return <Say role="bodyStrong" style={[s.display, sized]}>{words}</Say>;
}

/** A movement and its sets, side by side. */
function Sets({ item }: { item: LoggedMove }) {
  const scale = Math.min(p.history.setScaleMax, useEffectiveScale('body'));
  const even = item.sets.every((set) => set.kg === item.sets[0].kg);
  return (
    <View style={s.move}>
      <View style={s.moveHead}>
        <Say role="bodyStrong" style={s.shrink}>{MOVES[item.move].name}</Say>
        <Say role="body" tone="soft">{!even ? 'Reps' : item.sets[0].kg === null ? 'Reps, bodyweight' : `Reps at ${loadWords(item.sets[0].kg)}`}</Say>
      </View>
      <View style={s.sets}>
        {item.sets.map((set, index) => (
          <View key={index} accessible accessibilityLabel={`Set ${index + 1}, ${set.reps} reps, ${loadWords(set.kg)}`} style={[s.set, { minHeight: p.history.set * scale, minWidth: p.history.set * scale }]}>
            <Say role="bodyStrong">{even ? set.reps : `${set.reps} at ${set.kg === null ? 'bodyweight' : `${set.kg}${NB}kg`}`}</Say>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  word: { minHeight: p.words.height, justifyContent: 'center', paddingHorizontal: p.words.reach, marginHorizontal: -p.words.reach },
  wordLine: { position: 'absolute', top: 0, left: 0, height: p.words.line, borderRadius: p.words.line },

  page: { gap: p.history.group },
  head: { gap: p.small, alignItems: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: p.gap },
  week: { gap: p.tight },
  weekHead: { marginBottom: p.tight },
  shrink: { flexShrink: 1, minWidth: 0 },
  fill: { flex: 1, minWidth: 0 },
  display: lettering.display,
  pressed: { opacity: p.opacity.quiet },
  place: { marginHorizontal: -p.history.out, paddingHorizontal: p.history.out, borderRadius: p.history.radius, borderCurve: 'continuous' },
  placeOpen: { paddingBottom: p.wide },
  workout: { paddingTop: p.history.paddingTop, paddingBottom: p.history.paddingBottom },
  workoutFresh: { paddingTop: p.wide },
  row: { minHeight: p.history.rowMin, flexDirection: 'row', alignItems: 'center', gap: p.gap },
  weight: { marginTop: p.history.barTop },
  weightBar: { height: p.history.bar, borderRadius: p.history.bar },
  line: { minHeight: p.history.rowMin, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: p.gap },
  lineTitle: { flexDirection: 'row', alignItems: 'center', gap: p.small, flexShrink: 1, minWidth: 0 },
  moves: { gap: p.history.moves, marginTop: p.wide },
  move: { gap: p.small },
  moveHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: p.gap },
  sets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.small },
  set: { borderRadius: p.history.setRadius, borderCurve: 'continuous', paddingHorizontal: p.history.setX, alignItems: 'center', justifyContent: 'center', backgroundColor: grounds.deep.raisedStrong },
  more: { alignSelf: 'flex-start' },
});
