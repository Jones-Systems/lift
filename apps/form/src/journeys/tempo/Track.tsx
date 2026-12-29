import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { elapsed } from '../dates';
import type { Journey, Training } from '../model';
import type { Draft, Entry, Move, Session, Unit } from '../port';
import { count } from '../progress/records';
import { entryText } from '../shared/Workout';
import { Icon } from './Icon';
import { useShort } from './Movement';
import { Pop, Squeeze } from './motion';
import { loadText } from './store';
import { color, deep, s, spring } from './tokens';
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

// What someone chose to leave out of this workout: whole exercises, and sets off the end of one. The plan itself keeps both.
const passed = new Set<string>(), shorter = new Map<string, number>();
const placeOf = (session: Session, move: Move) => session.id + '/' + move.key;
export const isPassed = (session: Session, move: Move) => passed.has(placeOf(session, move));
export function pass(session: Session, move: Move, out = true) { if (out) passed.add(placeOf(session, move)); else passed.delete(placeOf(session, move)); }
export const fewerBy = (session: Session, move: Move) => shorter.get(placeOf(session, move)) ?? 0;
export function shorten(session: Session, move: Move, by: number) { if (by > 0) shorter.set(placeOf(session, move), by); else shorter.delete(placeOf(session, move)); }
/** Going back to an exercise brings all of it back. */
export function restore(session: Session, move: Move) { pass(session, move, false); shorten(session, move, 0); }
/** How many sets an exercise has today. Every count on screen comes from here, so asking for fewer changes all of them. */
export const needOf = (session: Session, move: Move) => Math.max(setsOf(session, move).length, move.sets - fewerBy(session, move));
export const totalOf = (session: Session) => session.routine.moves.reduce((n, move) => n + needOf(session, move), 0);
/** Nothing is left to do here today. */
export const isClosed = (session: Session, move: Move) => isPassed(session, move) || setsOf(session, move).length >= needOf(session, move);

/** A change that was just made, said where it happened, with the way to take it back. `look` is the set it was made to. */
export type Note = { head?: string; text: string; look?: string; undo(): void };
/** The exercise that was skipped on the page with every set. The workout says so when it comes back. */
export const handed: { skip?: string } = {};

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
    if (!quiet) at.value = withSequence(withTiming(1.03, { duration: 80 }), withSpring(1, spring.snap));
  }, [at, mark, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scaleX: at.value }, { scaleY: 2 - at.value }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}

/** One set on the way to the next exercise. It fills from its start when the set is logged. */
function Step({ done, now, tight, fresh }: { done: boolean; now: boolean; tight: boolean; fresh: boolean }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    if (fresh && done && !quiet) { at.value = 0; at.value = withTiming(1, { duration: beat.lower, easing: Easing.out(Easing.cubic) }); }
    else at.value = done ? 1 : 0;
  }, [at, done, fresh, quiet]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: at.value }] }));
  return <View style={[w.step, { width: tight ? sizes.stepTight : sizes.step, height: sizes.stepTall }, now && w.stepNow]}>
    <Animated.View style={[w.stepFill, fill]} />
  </View>;
}

/**
 * The whole workout in one line: a mark for each exercise, with its sets as small steps after it.
 * `landed` names the set that was just logged, so its step can fill.
 */
export function Track({ run, index, landed, onPick }: {
  run: Training; /** The exercise being looked at. */ index: number; landed: string | null; onPick(index: number): void;
}) {
  const { session, editing, needsSet } = run;
  const { moves } = session.routine;
  const { width } = useLayout();
  const short = useShort();
  const scroll = useRef<ScrollView>(null);
  const total = totalOf(session);
  const need = sizes.markNow + (moves.length - 1) * sizes.mark + total * (sizes.step + sizes.gap) + moves.length * sizes.gap;
  const tight = need > width - 44;
  const start = index * (sizes.markTight + sizes.gapTight) + moves.slice(0, index).reduce((n, move) => n + needOf(session, move), 0) * (sizes.stepTight + sizes.gapTight);
  useEffect(() => { if (tight) scroll.current?.scrollTo({ x: Math.max(0, start - width / 3), animated: true }); }, [start, tight, width]);
  const side = tight ? sizes.markTight : sizes.mark, sideNow = tight ? sizes.markNowTight : sizes.markNow;
  return <View style={w.track} accessibilityRole="tablist" accessibilityLabel="Exercises in this workout">
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.fit} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[w.trackRow, short && w.trackRowShort, tight && w.trackRowTight]}>
      {moves.map((move, i) => {
        const sets = setsOf(session, move), need = needOf(session, move), now = i === index && (needsSet || !!editing);
        const done = sets.length >= need;
        const grow = now ? sideNow : side;
        return <Squeeze key={move.key} accessibilityRole="tab" accessibilityState={{ selected: now }} aria-selected={now} hitSlop={sizes.reach}
          accessibilityLabel={`${move.name}, ${sets.length} of ${count(need, 'set')} done`}
          accessibilityHint={done ? 'Opens its last set.' : 'Moves to this exercise.'}
          onPress={() => onPick(i)} style={[w.tile, tight && w.tileTight]}>
          <Pop mark={done + '/' + now}>
            <View style={[w.mark, { width: grow, height: grow }, done ? w.markDone : now && w.markNow, done && now && w.markDoneNow]}>
              {done ? <Icon name="check" size={now ? 24 : 20} /> : <T kind="digit" maxFontSizeMultiplier={1.2} style={{ color: now ? color.ink : deep.ink }}>{i + 1}</T>}
            </View>
          </Pop>
          {Array.from({ length: need }, (_, n) => <Step key={n} tight={tight} done={n < sets.length}
            now={now && !editing && n === sets.length} fresh={!!landed && sets[n]?.id === landed} />)}
        </Squeeze>;
      })}
    </ScrollView>
  </View>;
}

type Shown = Pick<Draft, 'reps' | 'kg' | 'reported'>;
/** Sets sit side by side, each with its own weight and reps. Tap a logged one to correct it, or a coming one to plan it. */
export function SetChips({ j, session, move, now, planned, onLogged, onPlanned, onAll }: {
  j: Journey; session: Session; move: Move;
  /** The set being worked on, by place, and its numbers. */ now?: { place: number; numbers: Shown; editing?: boolean };
  planned(place: number): Shown;
  onLogged(entry: Entry): void; onPlanned?(place: number): void; onAll?(): void;
}) {
  const { unit } = j.data.prefs;
  const sets = setsOf(session, move);
  const source = move.kind.startsWith('source-');
  const short = useShort();
  const chip = [w.chip, short && w.chipShort];
  const scroll = useRef<ScrollView>(null);
  const places = needOf(session, move);
  const at = now?.place ?? 0;
  useEffect(() => { if (places > 3) scroll.current?.scrollTo({ x: Math.max(0, at - 1) * (w.chip.minWidth + w.chipRow.gap), animated: true }); }, [at, places]);
  return <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={w.chips} contentContainerStyle={w.chipRow} keyboardShouldPersistTaps="handled">
    {Array.from({ length: places }, (_, i) => {
      const entry = sets[i];
      const here = now?.place === i;
      const line = here ? shortLine(now.numbers, move, unit) : entry ? shortLine(entry, move, unit) : source ? 'Planned' : shortLine(planned(i), move, unit);
      const tint = here ? w.onNow : undefined;
      const body = <>
        <View style={w.chipHead}>
          {entry && <Icon name="check" size={14} tint={here ? color.surface : color.ink} />}
          <T kind="caption" style={here ? w.onNowSoft : entry ? undefined : s.muted}>{here && now.editing ? 'Set ' + (i + 1) + ', editing' : 'Set ' + (i + 1)}</T>
        </View>
        <T kind="label" numberOfLines={1} style={[s.tabular, tint, !here && !entry && s.muted]}>{line}</T>
      </>;
      const look = [chip, entry && w.chipDone, here && w.chipNow];
      if (here) return <Nudge key={'now' + i} mark={line} style={look}>
        <View accessible accessibilityLabel={`Set ${i + 1}, ${now.editing ? 'editing' : 'now'}, ${line}`}>{body}</View>
      </Nudge>;
      if (!entry && (!onPlanned || source)) return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, planned, ${line}`} style={look}>{body}</View>;
      return <Squeeze key={entry?.id ?? i} accessibilityRole="button" accessibilityHint="Change this set."
        accessibilityLabel={entry ? `Set ${i + 1}, logged ${setLine(entry, move, unit)}` : `Set ${i + 1}, planned, ${line}`}
        onPress={() => { if (entry) onLogged(entry); else onPlanned?.(i); }} style={look}>{body}</Squeeze>;
    })}
    {onAll && <Pressable accessibilityRole="button" accessibilityLabel="Sets" accessibilityHint="View and edit all sets." testID="set"
      onPress={onAll} style={({ pressed }) => [chip, w.chipAll, pressed && s.pressed]}>
      <Icon name="list" size={20} tint={color.action} /><T kind="caption" style={s.accent}>Sets</T>
    </Pressable>}
  </ScrollView>;
}
