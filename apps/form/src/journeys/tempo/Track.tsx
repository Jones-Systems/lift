import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { elapsed } from '../dates';
import type { Journey, Training } from '../model';
import type { Draft, Entry, Move, Session, Unit } from '../port';
import { count } from '../progress/records';
import { entryText } from '../shared/Workout';
import { Icon } from './Icon';
import { useShort } from './Movement';
import { Burst, Pop, Squeeze } from './motion';
import { loadText, targetsFor, useExtras } from './store';
import { color, s, spring } from './tokens';
import { T, useLayout } from './ui';
import { beat, sizes, w } from './workout.tokens';

/** "20 lb × 8 reps", or "8 reps · bodyweight" when nothing is held. */
export function setLine(entry: Pick<Entry, 'reps' | 'kg' | 'reported'>, move: Move, unit: Unit) {
  if (move.kind.startsWith('source-')) return entryText(entry, unit);
  const reps = entry.reps === null ? 'Reps not set' : count(entry.reps, 'rep');
  if (move.kind === 'unloaded') return reps + ' · bodyweight';
  return entry.kg === null ? 'Weight not set · ' + reps : loadText(entry.kg, unit) + ' × ' + reps;
}
/** The same set in the width of a chip. */
export function shortLine(entry: Pick<Entry, 'reps' | 'kg' | 'reported'>, move: Move, unit: Unit) {
  if (move.kind.startsWith('source-') || entry.reps === null) return entry.reps === null ? 'Practice' : count(entry.reps, 'rep');
  return move.kind === 'weighted' && entry.kg !== null ? loadText(entry.kg, unit).replace(' ', '\u00a0') + '\u00a0×\u00a0' + entry.reps : count(entry.reps, 'rep');
}
export const setsOf = (session: Session, move: Move) => session.sets.filter(set => set.key === move.key).sort((a, b) => a.number - b.number);

/** Two-digit minutes keep the workout clock apart from the rest clock, by eye and by ear. */
export function timerText(seconds: number) {
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return (hours ? hours + ':' : '') + two(Math.floor(seconds / 60) % 60) + ':' + two(seconds % 60);
}
export function WorkoutClock({ session, kind = 'sub' }: { session: Session; kind?: 'sub' | 'value' }) {
  const [seconds, set] = useState(() => elapsed(session));
  useEffect(() => {
    set(elapsed(session));
    const tick = setInterval(() => set(elapsed(session)), beat.second);
    return () => clearInterval(tick);
  }, [session.startedAt]);
  return <T kind={kind} accessibilityRole="timer" style={s.tabular} numberOfLines={1}
    accessibilityLabel={'Workout time, ' + (seconds < 60 ? count(seconds, 'second') : count(Math.floor(seconds / 60), 'minute'))}>
    {timerText(seconds).split(':').map((part, i) => <React.Fragment key={i}>{i > 0 && <T kind={kind} style={s.colon}>:</T>}{part}</React.Fragment>)}
  </T>;
}

/** A small tug when its numbers change. */
function Nudge({ mark, children, style }: { mark: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(1);
  const last = useRef('');
  useEffect(() => {
    if (last.current === mark) return;
    last.current = mark;
    if (!quiet) at.value = withSequence(withTiming(1.05, { duration: 80 }), withSpring(1, spring.snap));
  }, [at, mark, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scaleX: at.value }, { scaleY: 2 - at.value }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}

/** One set on the track. A set that has just landed is pulled tall and thin, then snaps back. */
function Step({ done, now, tight, fresh, onPlace }: { done: boolean; now: boolean; tight: boolean; fresh: boolean; onPlace(x: number): void }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(1);
  useEffect(() => {
    if (fresh && !quiet) at.value = withSequence(withTiming(2.1, { duration: 90 }), withSpring(1, spring.snap));
  }, [at, fresh, quiet]);
  const snap = useAnimatedStyle(() => ({ transform: [{ scaleY: at.value }, { scaleX: 1 / Math.sqrt(Math.max(0.4, at.value)) }] }));
  return <Animated.View style={!quiet && snap} onLayout={({ nativeEvent: { layout } }) => onPlace(layout.x + layout.width / 2)}>
    <View style={[w.step, { width: tight ? sizes.stepTight : sizes.step, height: tight ? sizes.tileTight * 0.6 : sizes.tile * 0.6 },
      now && w.stepNow, done && w.stepDone]} />
  </Animated.View>;
}

/**
 * The whole workout in one line: a slanted mark for each exercise with its sets as small steps after it.
 * `landed` names the set that was just logged, so its step can react.
 */
export function Track({ run, index, landed, onPick }: {
  run: Training; /** The exercise being looked at. */ index: number; landed: string | null; onPick(index: number): void;
}) {
  const { session, editing, needsSet } = run;
  const { moves } = session.routine;
  const { width, scale } = useLayout();
  const short = useShort();
  const scroll = useRef<ScrollView>(null);
  const along = useRef(0);
  const spots = useRef<Record<string, number>>({});
  const place = (key: string) => (x: number) => { spots.current[key] = x; };
  const total = moves.reduce((n, move) => n + move.sets, 0);
  const need = sizes.tileNow + (moves.length - 1) * sizes.tile + total * (sizes.step + sizes.gap) + moves.length * sizes.gap;
  const tight = need > width - 48;
  const start = index * (sizes.tileTight + sizes.gapTight) + moves.slice(0, index).reduce((n, move) => n + move.sets, 0) * (sizes.stepTight + sizes.gapTight);
  useEffect(() => { if (tight) scroll.current?.scrollTo({ x: Math.max(0, start - width / 3), animated: true }); }, [start, tight, width]);
  const side = tight ? sizes.tileTight : sizes.tile, sideNow = tight ? sizes.tileNowTight : sizes.tileNow;
  const at = session.sets.find(set => set.id === landed);
  const from = at ? moves.findIndex(move => move.key === at.key) : -1;
  const group = spots.current[from], inside = at && from >= 0 ? spots.current[from + '/' + setsOf(session, moves[from]).indexOf(at)] : undefined;
  const spot = group === undefined || inside === undefined ? undefined : group + inside;
  return <View style={w.track} accessibilityRole="tablist" accessibilityLabel="Exercises in this workout">
    <ScrollView ref={scroll} scrollEventThrottle={32} onScroll={({ nativeEvent }) => { along.current = nativeEvent.contentOffset.x; }} horizontal showsHorizontalScrollIndicator={false} style={s.fit} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[w.trackRow, short && w.trackRowShort, tight && w.trackRowTight]}>
      {moves.map((move, i) => {
        const sets = setsOf(session, move), now = i === index && (needsSet || !!editing);
        const done = sets.length >= move.sets;
        const grow = now ? sideNow : side;
        const height = (now ? sizes.tall + 4 : sizes.tall - 4) * (tight ? 0.84 : 1);
        return <View key={move.key} onLayout={({ nativeEvent: { layout } }) => place(String(i))(layout.x)}>
          <Squeeze accessibilityRole="tab" accessibilityState={{ selected: now }} aria-selected={now} hitSlop={sizes.reach}
            accessibilityLabel={`${move.name}, ${sets.length} of ${count(move.sets, 'set')} done`}
            accessibilityHint={done ? 'Opens its last set.' : 'Moves to this exercise.'}
            onPress={() => onPick(i)} style={[w.tile, tight && w.tileTight]}>
            <Pop mark={done + '/' + now}>
              <View style={[w.slab, { width: grow, height }, done ? w.slabDone : now && w.slabNow, done && now && w.slabDoneNow]}>
                <View style={w.upright}>
                  {done ? <Icon name="check" size={now ? 24 : 20} /> : <T kind={now ? 'sub' : 'label'} maxFontSizeMultiplier={1.2}
                    style={now ? s.white : s.accent}>{i + 1}</T>}
                </View>
              </View>
            </Pop>
            {Array.from({ length: move.sets }, (_, n) => <Step key={n} tight={tight} done={n < sets.length}
              now={now && !editing && n === sets.length} fresh={!!landed && sets[n]?.id === landed} onPlace={place(i + '/' + n)} />)}
          </Squeeze>
        </View>;
      })}
    </ScrollView>
    {spot !== undefined && <Burst mark={landed} count={7} reach={scale > 1 ? 84 : 72} style={[w.landing, { left: spot - along.current }]} />}
  </View>;
}

/** Sets sit side by side: done, the one being worked on, and what is still planned. */
export function SetChips({ j, run, numbers }: { j: Journey; run: Training; numbers: Pick<Draft, 'reps' | 'kg' | 'reported'> }) {
  const { move, session, editing, needsSet } = run;
  const { unit } = j.data.prefs;
  const targets = targetsFor(move, useExtras());
  const sets = setsOf(session, move);
  const source = move.kind.startsWith('source-');
  const short = useShort();
  const chip = [w.chip, short && w.chipShort];
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={w.chips} contentContainerStyle={[w.chipRow, short && w.chipRowShort]} keyboardShouldPersistTaps="handled">
    {Array.from({ length: Math.max(move.sets, sets.length) }, (_, i) => {
      const entry = sets[i];
      const now = editing ? entry?.id === editing.id : needsSet && i === sets.length;
      const line = now ? shortLine(numbers, move, unit) : entry ? shortLine(entry, move, unit)
        : source ? 'Planned' : shortLine({ reps: targets[i].reps, kg: targets[i].kg }, move, unit);
      const head = <View style={w.chipHead}>
        {entry && <Icon name="check" size={14} />}
        <T kind="small" style={now ? s.accent : entry ? undefined : s.muted}>{now && editing ? 'Editing' : 'Set ' + (i + 1)}</T>
      </View>;
      const body = <T kind="label" numberOfLines={1} style={[s.tabular, !now && !entry && s.muted]}>{line}</T>;
      if (!entry || now) return <Nudge key={i + (now ? 'now' : '')} mark={line} style={[chip, now && w.chipNow]}>
        <View accessible accessibilityLabel={`Set ${i + 1}, ${now ? 'now' : 'planned'}, ${line}`}>{head}{body}</View>
      </Nudge>;
      return <Squeeze key={entry.id} accessibilityRole="button" accessibilityHint="Change this set."
        accessibilityLabel={`Set ${i + 1}, logged ${setLine(entry, move, unit)}`} onPress={() => run.edit(entry)} style={[chip, w.chipDone]}>
        {head}{body}
      </Squeeze>;
    })}
    <Pressable accessibilityRole="button" accessibilityLabel="Sets" accessibilityHint="View and edit all sets." testID="set"
      onPress={() => j.go('sets')} style={({ pressed }) => [chip, w.chipAll, pressed && s.pressed]}>
      <Icon name="sliders" size={18} tint={color.action} /><T kind="small" style={s.accent}>Sets</T>
    </Pressable>
  </ScrollView>;
}
