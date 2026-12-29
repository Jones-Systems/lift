import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { kgFromDisplay } from '../../features/training/model';
import type { Journey, Rest, Training } from '../model';
import type { Draft, Entry, Move } from '../port';
import { count } from '../progress/records';
import { BlockReminder } from '../shared/BlockReminder';
import { SourceFields } from '../shared/SourceFields';
import { nextDraft } from '../training/progress';
import { shownLoad as exactLoad } from '../weight';
import { shownLoad } from './load';
import { OnLight } from './Ground';
import { clockText } from '../dates';
import { Constraints, Cue, Fields, FigureStage, HowTo, main, useGuard, usePending, useShort } from './Movement';
import { Arrive, Squeeze } from './motion';
import { PauseSheet, type Help } from './Pause';
import { useScreenName } from './report';
import { Glow, RestView, type Ease, type Up } from './Rest';
import { FinishAction, Tally } from './Sets';
import { useStage } from './stage';
import { targetsFor, useExtras } from './store';
import { s, spring } from './tokens';
import { fewerBy, handed, isClosed, isPassed, needOf, pass, restore, setLine, SetChips, setsOf, shorten, shortLine, totalOf, Track, WorkoutClock, type Note } from './Track';
import { Action, Brand, CircleButton, Page, pending, T, useLayout } from './ui';
import { beat, sizes, w } from './workout.tokens';

// Remembered while the app is open, so visiting another page never replays an opening or overrides a choice.
let opened = false;
const settled = new Set<string>();
/** Numbers chosen ahead of their set, for this workout only. The plan itself never changes from here.
 * Weights are kept in kilograms, so changing units in Settings never changes a choice. */
const asked = new Map<string, { kg?: number; reps?: number }>();

/** "Last time" as one friendly line that answers the numbers being chosen now. */
function lastTime(j: Journey, run: Training) {
  const { move, previous, draft } = run;
  const { data } = j;
  const { unit } = data.prefs;
  const prior = previous && data.history.find(session => session.sets.some(e => e.id === previous.id && e.key === previous.key))
    ?.routine.moves.find(m => m.key === previous.key && m.id === move.id);
  if (!previous || !prior || prior.kind !== move.kind || prior.loadLabel !== move.loadLabel) {
    return data.historyLoading ? 'Looking up last time…' : data.moreHistory || data.problem ? null : 'First time with this one. Start easy.';
  }
  const line = setLine(previous, move, unit);
  const up = move.kind === 'weighted' && (draft.kg ?? 0) > (previous.kg ?? 0) + 0.05;
  return up ? `A step up from ${line} last time` : `Last time you did ${line}`;
}

/** Numbers for each coming set: a choice made for it, then the planned target, then what was just done. */
function usePlanned(j: Journey, run: Training | null) {
  const extras = useExtras();
  const { unit } = j.data.prefs;
  const [, redraw] = useState(0);
  const slotOf = (move: Move, number: number) => [run?.session.id, move.key, number].join('/');
  const wish = (move: Move, draft: Draft, number: number) => {
    const slot = slotOf(move, draft.number);
    // After a set without weight, from a snack for example, the next one starts from the plan's own numbers again.
    const before = run?.session.sets.filter(set => set.key === move.key).at(-1);
    const has = !move.kind.startsWith('source-') && (!!extras.targets[move.key + '/' + move.id] || (move.kind === 'weighted' && !!move.kg && before?.kg === 0));
    const target = has && !settled.has(slot) ? targetsFor(move, extras)[number - 1] : undefined;
    const mine = asked.get(slot);
    return { slot, kg: move.kind !== 'weighted' ? null : mine?.kg ?? target?.kg ?? null,
      reps: mine?.reps ?? (target && target.reps > 0 ? target.reps : null) };
  };
  const dress = (move: Move, draft: Draft, number: number): Draft => {
    const { kg, reps } = wish(move, draft, number);
    return { ...draft, ...(kg !== null && { kg }), ...(reps !== null && { reps }) };
  };
  useEffect(() => {
    if (!run || !run.needsSet || run.rest || run.editing || pending(j.data)) return;
    const { slot, kg, reps } = wish(run.move, run.draft, run.number);
    if (kg === null && reps === null) return;
    const heavy = kg !== null && (run.draft.kg === null || Math.abs(run.draft.kg - kg) > 0.001);
    const more = reps !== null && run.reps !== reps;
    if (heavy) run.changeLoad(exactLoad(kg, unit));
    if (more) run.changeReps(reps);
    if (!heavy && !more) { settled.add(slot); if (asked.delete(slot)) redraw(n => n + 1); }
  });
  // Leaving for Today keeps the numbers picked for the set in progress, not only the sets already saved.
  const latest = useRef(run);
  if (run) latest.current = run;
  useEffect(() => () => {
    const last = latest.current;
    if (!last || !last.needsSet || last.rest || last.editing || last.move.kind.startsWith('source-')) return;
    const { session, move, draft } = last, usual = nextDraft(session, move).draft;
    if (draft.kg !== usual.kg || draft.reps !== usual.reps) {
      asked.set([session.id, move.key, draft.number].join('/'), { ...(draft.kg !== null && { kg: draft.kg }), ...(draft.reps !== null && { reps: draft.reps }) });
    }
  }, []);
  /** The set that follows. `pick` is an exercise chosen while resting. */
  const upNext = (pick: Move | null): Up | null => {
    if (!run) return null;
    if (!pick || pick.key === run.move.key) {
      return { move: run.move, number: run.number, numbers: run.editing || !run.needsSet ? run.draft : dress(run.move, run.draft, run.number) };
    }
    const { draft, number } = nextDraft(run.session, pick);
    return { move: pick, number, numbers: dress(pick, draft, number) };
  };
  /** A weight picked on screen. When it reads the same as one already in the plan or the last set, that exact weight is kept. */
  const exact = (load: number, move: Move, slot: string) => {
    const known = [asked.get(slot)?.kg, ...targetsFor(move, extras).map(target => target.kg), run && nextDraft(run.session, move).draft.kg];
    return known.find(kg => kg != null && Math.abs(shownLoad(kg, unit) - load) < 1e-6) ?? kgFromDisplay(load, unit);
  };
  /** `load` is what the screen showed; `kg` is a weight already known exactly. */
  const ask = (move: Move, number: number, { load, reps, kg }: Ease & { kg?: number }) => {
    const slot = slotOf(move, number), weight = load === undefined ? kg : exact(load, move, slot);
    asked.set(slot, { ...asked.get(slot), ...(weight !== undefined && { kg: weight }), ...(reps !== undefined && { reps }) });
    redraw(n => n + 1);
  };
  /** What a set further on is planned to be, by its place in the exercise. */
  const planned = (move: Move, place: number) => {
    const target = targetsFor(move, extras)[place] ?? { reps: move.reps ?? 0, kg: move.kg };
    const mine = asked.get(slotOf(move, place + 1));
    return { reps: mine?.reps ?? target.reps, kg: move.kind === 'weighted' ? mine?.kg ?? target.kg : target.kg };
  };
  return { upNext, ask, planned };
}

/** False at once when a part returns, true only when it has finished leaving. */
function useGone(on: boolean, after: number) {
  const quiet = useReduceMotion();
  const [gone, go] = useState(!on);
  useEffect(() => {
    if (on || quiet) { go(!on); return; }
    const wait = setTimeout(() => go(true), after);
    return () => clearTimeout(wait);
  }, [after, on, quiet]);
  return gone && !on;
}
/** Out of sight, out of the tab order and silent, but still built, so it can come back without a pause. */
const away = (gone: boolean): ViewStyle | null => gone ? Platform.OS === 'web' ? { visibility: 'hidden' } as object : w.veiled : null;
const hush = (on: boolean) => ({ pointerEvents: on ? 'auto' as const : 'none' as const, accessibilityElementsHidden: !on, 'aria-hidden': !on,
  importantForAccessibility: on ? 'auto' as const : 'no-hide-descendants' as const });

/** Two whole views trading places: the one leaving clears first and the other follows, so words never cross and the screen is never empty. */
function useSwap(at: SharedValue<number>, on: boolean) {
  const quiet = useReduceMotion();
  useEffect(() => {
    at.value = quiet ? Number(on) : on ? withDelay(beat.wait, withTiming(1, { duration: beat.come })) : withTiming(0, { duration: beat.fade });
  }, [at, on, quiet]);
}

/** Rest, and the end of the workout. Each answers taps the moment it opens, and keeps its last words while it fades. */
function Whole({ on, children }: { on: boolean; children: ReactNode }) {
  const gone = useGone(on, beat.fade);
  const at = useSharedValue(on ? 1 : 0);
  useSwap(at, on);
  const fade = useAnimatedStyle(() => ({ opacity: at.value }));
  const kept = useRef<ReactNode>(null);
  if (on) kept.current = children; else if (gone) kept.current = null;
  if (!kept.current) return null;
  return <Animated.View {...hush(on)} style={[w.rest, fade]}>{kept.current}</Animated.View>;
}

/** The deep part above the panel: the exercise, its cue and the figure. It steps back while resting. */
function Upper({ on, children }: { on: boolean; children: ReactNode }) {
  const gone = useGone(on, beat.fade);
  const at = useSharedValue(on ? 1 : 0);
  useSwap(at, on);
  const fade = useAnimatedStyle(() => ({ opacity: at.value }));
  return <Animated.View {...hush(on)} style={[w.upper, fade, away(gone)]}>
    <ScrollView testID={on ? 'tempo-workout' : undefined} style={s.scroll} contentContainerStyle={w.upperBody} showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled">{children}</ScrollView>
  </Animated.View>;
}

/**
 * The light panel that holds logging. It lowers when a set is logged, so the deep screen is whole while resting,
 * and rises again for the next one. Taps never wait for it.
 */
function Panel({ on, children }: { on: boolean; children: ReactNode }) {
  const quiet = useReduceMotion();
  const short = useShort();
  const { large } = useLayout();
  const { height } = useWindowDimensions();
  const gone = useGone(on, beat.lower);
  const tall = useSharedValue(height * sizes.panel), at = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    if (quiet) at.value = Number(on);
    else at.value = on ? withSpring(1, spring.settle) : withTiming(0, { duration: beat.lower, easing: Easing.inOut(Easing.cubic) });
  }, [at, on, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * (tall.value + 40) }] }));
  return <Animated.View {...hush(on)} onLayout={({ nativeEvent: { layout } }) => { tall.value = layout.height; }}
    style={[w.panel, short && w.panelShort, { maxHeight: height * (large ? sizes.panelLarge : sizes.panel) }, moving, away(gone)]}>
    <OnLight>{children}</OnLight>
  </Animated.View>;
}
/** What the panel holds: numbers that can scroll on a small screen, and a button that always stays. */
function Inside({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const insets = useSafeAreaInsets();
  const short = useShort();
  return <>
    <ScrollView style={w.panelScroll} contentContainerStyle={w.panelBody} showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled">{children}</ScrollView>
    <View style={[w.panelFoot, { paddingBottom: Math.max(short ? 10 : sizes.swipe, insets.bottom) }]}>{footer}</View>
  </>;
}

/** The main button, with a quieter choice beside it, so the panel keeps its height whatever it is for. */
function Choose({ side, children }: { side?: ReactNode; children: ReactNode }) {
  const { large } = useLayout();
  return <View style={large ? w.chooseTall : w.choose}>{!!side && !large && side}<View style={!large && s.fill}>{children}</View>{!!side && large && side}</View>;
}

const noteText = ({ head, text }: Note) => (head ? head + ' ' + text : text).replace(/\.?$/, '.');
/** One quiet line under the numbers: the last time, or a change that was just made. */
function Line({ note, last, clear }: { note?: Note; last: string | null; clear(): void }) {
  const short = useShort();
  if (note) return <Arrive key={(note.head ?? '') + note.text} from="below" style={w.last}>
    <T kind="detail" accessibilityLiveRegion="polite" style={s.fill}>{noteText(note)}</T>
    <Action kind="chip" label="Undo" hint="Takes this change back." onPress={() => { note.undo(); clear(); }} />
  </Arrive>;
  return last ? <View style={[w.last, w.lastWords, short && w.lastShort]}><T kind="detail" style={[s.muted, s.shrink]}>{last}</T></View> : null;
}

type Plan = { place: number; load: number | null; reps: number };
/** Everything one set needs: its place among the others, the numbers and the button. */
function LogPanel({ j, run, up, on, shown, swapped, planned, ask, note, setNote }: {
  j: Journey; run: Training; up: Up; on: boolean; /** The exercise the figure shows, which changes a moment later than the set. */ shown: Move;
  /** Another main button was pressed in this spot a moment ago. */ swapped: boolean;
  planned: ReturnType<typeof usePlanned>['planned']; ask: ReturnType<typeof usePlanned>['ask']; note?: Note; setNote(note?: Note): void;
}) {
  // With larger text on a small phone the person needs this line's room more.
  const { large } = useLayout(), roomy = !useShort() || !large;
  const { move, editing, draft, session } = run;
  const { unit } = j.data.prefs;
  const [plan, setPlan] = useState<Plan | null>(null);
  const slot = session.id + move.key + draft.number + (editing?.id ?? '');
  const at = useRef(slot);
  // Planning a later set ends as soon as the set in hand changes.
  const ahead = plan && at.current === slot ? plan : null;
  useEffect(() => { if (at.current !== slot) { at.current = slot; setPlan(null); } }, [slot]);
  const waiting = usePending(j.data), reason = on ? waiting : undefined, idle = !pending(j.data);
  const source = move.kind.startsWith('source-');
  const invalid = move.kind === 'weighted' && draft.kg == null ? 'Choose a weight before logging this set.' : 'Check the set details before saving.';
  const guard = useGuard(!!editing + '/' + (on && swapped), swapped);
  const place = setsOf(session, move).length;
  const same = shown.key === move.key;
  const now = ahead ? { place: ahead.place, numbers: { reps: ahead.reps, kg: ahead.load === null ? null : kgFromDisplay(ahead.load, unit) } }
    : editing ? { place: setsOf(session, move).findIndex(set => set.id === editing.id), numbers: draft, editing: true }
      : same && run.needsSet ? { place, numbers: up.numbers } : undefined;
  const save = () => {
    haptic('medium');
    if (editing) {
      const before = editing;
      if (before.reps !== draft.reps || before.kg !== draft.kg) setNote({ head: `Set ${(now?.place ?? 0) + 1} is now`, text: setLine(draft, move, unit), undo: () => j.data.save({ ...before }) });
    } else setNote(undefined);
    run.save();
  };
  const keep = () => {
    if (!ahead) return;
    const { place: later, load, reps } = ahead, was = planned(move, later);
    ask(move, later + 1, { reps, ...(load !== null && { load }) });
    setNote({ head: `Set ${later + 1} is now`, text: setLine({ reps, kg: load === null ? null : kgFromDisplay(load, unit) }, move, unit),
      undo: () => { ask(move, later + 1, { reps: was.reps, ...(was.kg !== null && { kg: was.kg }) }); } });
    setPlan(null);
  };
  return <Inside footer={ahead ? <Choose side={<Action label={`Back to set ${place + 1}`} kind="link" onPress={() => setPlan(null)} />}>
    <Action testID="primary" icon="check" label={`Save set ${ahead.place + 1}`} onPress={keep} />
  </Choose> : <Choose side={editing && <Action label="Cancel edit" kind="link" onPress={run.cancelEdit} />}>
    <Action testID="primary" icon="check" label={editing ? 'Save changes' : `Log set ${run.number}`} reason={reason ?? (on && idle && !run.canSave ? invalid : undefined)}
      onPress={guard(save)} />
  </Choose>}>
    <BlockReminder j={j} />
    <SetChips j={j} session={session} move={same ? move : shown} now={now} planned={later => planned(move, later)} onAll={() => j.go('sets')}
      onLogged={entry => { if (!reason) { setPlan(null); setNote(undefined); run.edit(entry); } }}
      onPlanned={editing ? undefined : later => {
        if (later === place) { setPlan(null); return; }
        const { kg, reps } = planned(move, later);
        setPlan({ place: later, reps, load: move.kind === 'weighted' ? shownLoad(kg ?? 0, unit) : null });
      }} />
    {source ? <View style={s.endSpace}><SourceFields j={j} /></View>
      : ahead ? <Fields key={'plan-' + ahead.place} move={move} unit={unit} weight={ahead.load} reps={ahead.reps}
        changeLoad={load => setPlan({ ...ahead, load })} changeReps={reps => setPlan({ ...ahead, reps })} />
        : <Fields key={'fields-' + move.key} move={move} unit={unit} reason={reason} weight={draft.kg == null ? null : shownLoad(draft.kg, unit)} reps={run.reps}
          changeLoad={run.changeLoad} changeReps={run.changeReps} />}
    {!editing && !ahead && <Line note={note} last={roomy ? lastTime(j, run) : null} clear={() => setNote(undefined)} />}
  </Inside>;
}

/** The coming set, open to a look and a change while rest keeps counting. */
function AheadPanel({ j, run, rest, up, planned, change, skip, close, note, clear }: {
  j: Journey; run: Training; rest: Rest; close(): void; up: Up; planned: ReturnType<typeof usePlanned>['planned']; change(next: Ease): void; skip(): void; note?: Note; clear(): void;
}) {
  const { move, number, numbers } = up;
  const { unit } = j.data.prefs;
  const reason = usePending(j.data);
  const load = numbers.kg === null ? null : shownLoad(numbers.kg, unit), reps = numbers.reps ?? 1;
  return <Inside footer={<Choose side={<Action kind="secondary" icon="back" label={'Rest ' + clockText(rest.seconds)} hint="Goes back to the rest screen." onPress={close} />}>
    <Action testID="primary" label={`Start set ${number}`} onPress={skip} reason={reason} />
  </Choose>}>
    <SetChips j={j} session={run.session} move={move} now={{ place: setsOf(run.session, move).length, numbers }} planned={place => planned(move, place)}
      onLogged={entry => { if (!reason) run.edit(entry); }} />
    {!move.kind.startsWith('source-') && <Fields move={move} unit={unit} weight={load} reps={reps} reason={reason}
      changeLoad={next => change({ load: next, reps })} changeReps={next => change({ reps: next, ...(move.kind === 'weighted' && load !== null && { load }) })} />}
    <Line note={note} last="Your rest keeps counting." clear={clear} />
  </Inside>;
}

/** A set already done, open to a correction. Saving here leaves the rest running. */
function BackPanel({ j, run, entry, move, close, look, setNote }: {
  j: Journey; run: Training; entry: Entry; move: Move; close(): void; look(entry: Entry): void; setNote(note?: Note): void;
}) {
  const { unit } = j.data.prefs;
  const reason = usePending(j.data);
  const start = entry.kg === null ? null : shownLoad(entry.kg, unit);
  const [load, setLoad] = useState(start), [reps, setReps] = useState(entry.reps ?? 0);
  const place = setsOf(run.session, move).findIndex(set => set.id === entry.id);
  const source = move.kind.startsWith('source-');
  const changed = !source && (load !== start || reps !== entry.reps);
  const numbers = { ...entry, reps: source ? entry.reps : reps, kg: move.kind === 'weighted' && load !== null && load !== start ? kgFromDisplay(load, unit) : entry.kg };
  const save = () => {
    j.data.save(numbers);
    const other = run.rest && run.rest.move.key !== move.key;
    setNote({ head: `${other ? move.name + ', set' : 'Set'} ${place + 1} is now`, text: setLine(numbers, move, unit), look: entry.id, undo: () => j.data.save({ ...entry }) });
    close();
  };
  const remove = () => { close(); if (run.rest?.entry.id === entry.id) run.rest.undo(); else run.remove(entry); };
  return <Inside footer={<Choose side={<Action label="Remove set" kind="link" onPress={remove} reason={reason} />}>
    {changed ? <Action label="Save changes" icon="check" testID="primary" onPress={save} reason={reason} />
      : source ? <Action label="Change this set" testID="primary" onPress={() => { close(); run.edit(entry); }} reason={reason} />
        : <Action label={run.rest ? 'Back to rest, ' + clockText(run.rest.seconds) : 'Next set'} testID="primary" onPress={close} />}
  </Choose>}>
    <SetChips j={j} session={run.session} move={move} now={{ place, numbers, editing: changed }} planned={() => ({ reps: move.reps ?? 0, kg: move.kg })} onLogged={look} />
    {!source && <Fields move={move} unit={unit} weight={load} reps={reps} changeLoad={setLoad} changeReps={setReps} reason={reason} />}
  </Inside>;
}

/** What was done in one exercise: "2 sets, 20 lb × 8", or each set when they differ. */
function doneText(run: Training, move: Move, unit: 'lb' | 'kg') {
  const lines = setsOf(run.session, move).map(entry => shortLine(entry, move, unit));
  if (!lines.length) return isPassed(run.session, move) ? 'Skipped' : 'Not started';
  return lines.every(line => line === lines[0]) ? count(lines.length, 'set') + ', ' + lines[0] : lines.join(' · ');
}

/** Nothing is left to log. The screen stays whole and deep and says what was done, exercise by exercise. */
function Done({ j, run, last, note, clear, undo }: {
  j: Journey; run: Training; last?: { entry: Entry; move: Move }; note?: Note; clear(): void; undo(): void;
}) {
  const insets = useSafeAreaInsets();
  const { session } = run;
  const { unit } = j.data.prefs;
  const { moves } = session.routine;
  const total = totalOf(session);
  const all = moves.every(move => setsOf(session, move).length >= needOf(session, move));
  const short = useShort();
  const guard = useGuard(session.id);
  const reason = usePending(j.data);
  return <>
    <View pointerEvents="none" aria-hidden style={[w.glow, w.glowDone]}><Glow /></View>
    <ScrollView testID="tempo-workout" style={s.scroll} contentContainerStyle={w.restBody} showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="never">
      <View style={[w.endHead, short && w.endHeadShort]}>
        <T kind={short ? 'title' : 'page'} testID="heading" accessibilityRole="header" {...main}>{all ? 'That was the last set' : 'That is enough for today'}</T>
        <T style={s.soft}>{all ? `All ${count(total, 'set')} are logged. Save the workout to see how it compares.`
          : 'Save what you did, or go back to one of these first.'}</T>
      </View>
      <Tally j={j} session={session} />
      <View style={[w.endList, short && w.endListShort]}>{moves.map((move, index) => {
        const open = setsOf(session, move).length < needOf(session, move);
        return <View key={move.key} style={[w.endRow, open && w.endRowOpen]}>
          <View style={w.endText}>
            <T kind={short ? 'label' : 'sub'}>{move.name}</T>
            <T kind={short ? 'small' : 'body'} style={s.soft}>{doneText(run, move, unit)}</T>
          </View>
          {open && <Squeeze accessibilityRole="button" accessibilityLabel={'Do ' + move.name} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason}
            onPress={() => { if (reason) return; restore(session, move); run.choose(index); }} style={[w.key, w.keyDeep]}><T kind="small">Do this</T></Squeeze>}
        </View>;
      })}</View>
      {note ? <View style={w.logged}>
        <T kind="label" accessibilityLiveRegion="polite" style={s.fill}>{noteText(note)}</T>
        <Action kind="chip" label="Undo" hint="Takes this change back." onPress={() => { note.undo(); clear(); }} reason={reason} />
      </View> : last && <View style={w.logged}>
        <View style={s.fill}>
          <T kind="small" style={s.soft}>{last.move.name}, just logged</T>
          <T kind="label" accessibilityLiveRegion="polite">{setLine(last.entry, last.move, unit)}</T>
        </View>
        <Action kind="chip" label="Undo" hint="Takes this set back out." onPress={undo} reason={reason} />
      </View>}
    </ScrollView>
    <View style={[w.doneFoot, { paddingBottom: Math.max(sizes.swipe, insets.bottom) }]}>
      {all ? <FinishAction j={j} guard={guard} /> : <Action label="Review & finish" testID="primary" onPress={guard(() => j.go('finish'))} reason={reason} />}
      <Action kind="link" label="Review or edit sets" onPress={() => j.go('sets')} />
    </View>
  </>;
}

export function Workout({ j }: { j: Journey }) {
  const { run } = j;
  const stage = useStage();
  const insets = useSafeAreaInsets();
  const short = useShort();
  const { upNext, ask, planned } = usePlanned(j, run);
  const [pausing, setPausing] = useState(false);
  const [note, setNote] = useState<Note>();
  const [look, setLook] = useState<{ at: 'rest' | 'ahead' } | { at: 'back'; id: string }>({ at: 'rest' });
  // A number open for typing or spinning during rest keeps its place until it is chosen.
  const [holding, hold] = useState(false);
  const now = useRef(run);
  now.current = run;
  const rest = run?.rest ?? null;
  const restId = rest?.entry.id ?? null;
  // The newest set, only when it was added while this screen was open.
  const seen = useRef<{ session?: string; ids: Set<string>; landed: string | null }>({ ids: new Set(), landed: null });
  if (run) {
    const ids = new Set(run.session.sets.map(set => set.id));
    if (seen.current.session !== run.session.id) seen.current = { session: run.session.id, ids, landed: null };
    else if (ids.size !== seen.current.ids.size) {
      const fresh = [...ids].find(id => !seen.current.ids.has(id));
      seen.current = { session: run.session.id, ids, landed: fresh ?? null };
    }
  }
  const held = useRef(false);
  // An exercise picked during rest waits for the rest to end.
  const [pick, setPick] = useState<string | null>(null);
  // `spent` is the last moment of a rest that ran out by itself, shown briefly before the next set.
  const [spent, setSpent] = useState<Rest | null>(null);
  const latest = useRef<Rest | null>(null), cut = useRef(false), swapped = useRef(false);
  useEffect(() => { if (restId) { setLook({ at: 'rest' }); setPick(null); setSpent(null); setNote(undefined); hold(false); cut.current = false; swapped.current = false; } }, [restId]);
  const goOn = useCallback(() => { swapped.current = true; setSpent(null); }, []);
  const skip = () => { cut.current = true; goOn(); rest?.skip(); };
  useEffect(() => {
    if (opened || !run) return;
    opened = true;
    if (stage.opening === 'pause') setPausing(true);
    if (stage.opening === 'rest' && run.canSave) run.save();
  }, [run, stage.opening]);
  // A skip made on the page with every set is said here, where its Undo works.
  useEffect(() => {
    const key = handed.skip;
    handed.skip = undefined;
    const move = run?.session.routine.moves.find(item => item.key === key);
    if (run && move) setNote({ text: `Skipped ${move.name}`, undo: () => { restore(run.session, move); now.current?.choose(run.session.routine.moves.indexOf(move)); } });
  }, []);
  const locked = pending(j.data);
  // Read before effects run, so the page never shows the set underneath for a frame.
  const ran = latest.current;
  const kept = !!ran && !!run?.session.sets.some(set => set.id === ran.entry.id);
  const over = rest ? null : spent ?? (ran && kept && !cut.current && ran.seconds <= 1 && look.at === 'rest' && run?.needsSet && !run.editing ? ran : null);
  // Fewer sets, or none, were asked for in this exercise, so the next one takes over: after the rest if there is one.
  const closing = !!run && run.needsSet && !run.editing && isClosed(run.session, run.move);
  const nextOpen = () => {
    if (!run) return undefined;
    const { moves } = run.session.routine;
    return [...moves.slice(run.index + 1), ...moves.slice(0, run.index)].find(move => !isClosed(run.session, move));
  };
  const heading = pick ?? (closing && (rest || over) ? nextOpen()?.key ?? null : null);
  useEffect(() => {
    latest.current = rest;
    if (!rest && over && !spent) setSpent(over);
    if (!run || locked) return;
    const { moves } = run.session.routine;
    if (closing) {
      const next = nextOpen();
      if (rest || over) { if (next) { if (pick === null) setPick(next.key); } else { cut.current = true; goOn(); run.skipMove(); } return; }
      if (pick === null) { run.skipMove(); return; }
    }
    if (rest || over || pick === null) return;
    const to = moves.findIndex(move => move.key === pick);
    setPick(null);
    if (to >= 0 && pick !== run.move.key) run.choose(to);
  });
  useEffect(() => {
    if (!spent || pausing || holding) return;
    const next = setTimeout(goOn, beat.ready);
    return () => clearTimeout(next);
  }, [goOn, holding, pausing, spent]);
  useScreenName(rest || over ? 'rest' : null, 1);
  const resting = rest ?? over;

  const up = run && upNext(run.session.routine.moves.find(move => move.key === heading) ?? null);
  const behind = look.at === 'back' ? run?.session.sets.find(set => set.id === look.id) : undefined;
  const behindMove = behind && run?.session.routine.moves.find(move => move.key === behind.key);
  // The picked exercise takes its place in the next moment, so nothing else is shown first.
  const turning = !!run && !resting && !locked && pick !== null && pick !== run.move.key;
  const mode = !run ? 'log' : run.editing ? 'log' : behind && behindMove ? 'back' : !run.needsSet && !turning ? 'done'
    : rest && look.at === 'ahead' ? 'ahead' : resting ? 'rest' : 'log';
  const whole = mode === 'rest' || mode === 'done';
  // While the panel lowers, the figure behind it stays the one that was just worked with.
  const aim = mode === 'back' ? behindMove : up?.move;
  const [late, follow] = useState(aim);
  useEffect(() => {
    if (!whole) { follow(aim); return; }
    const wait = setTimeout(() => follow(aim), beat.change);
    return () => clearTimeout(wait);
  }, [aim, whole]);
  if (!run || !up || !aim) return <Page id="tempo-opening">
    <View style={s.header}>
      <Brand />
      <Action kind="link" label="Return to Today" onPress={j.leave} reason={pending(j.data)} />
    </View>
    <T kind="title" accessibilityRole="header">{j.data.busy || j.data.active && !j.data.problem?.retry ? 'Opening workout…' : 'Check your exercise details'}</T>
  </Page>;
  const { session, needsSet, editing } = run;
  const { moves } = session.routine;
  const { unit } = j.data.prefs;
  const shown = whole ? moves.find(move => move.key === late?.key) ?? aim : aim;
  const cue = mode === 'log' && shown.key === run.move.key ? run.cue : j.data.primary[shown.id] ?? shown.cues[0] ?? shown.steps[0];
  const close = () => setLook({ at: 'rest' });
  const pause = () => {
    if (rest && !rest.paused && !locked) { held.current = true; rest.toggle(); }
    setPausing(true);
  };
  const carryOn = () => {
    if (held.current && rest?.paused) rest.toggle();
    held.current = false;
    setPausing(false);
  };
  const turnTo = (index: number) => {
    const move = moves[index], sets = setsOf(session, move);
    const last = sets.length >= needOf(session, move) ? sets[sets.length - 1] : undefined;
    setNote(undefined);
    if (!last) restore(session, move);
    if (rest) { if (last) setLook({ at: 'back', id: last.id }); else { setPick(move.key); setLook({ at: 'ahead' }); } return; }
    if (over) goOn();
    if (last) run.edit(last); else run.choose(index);
  };
  /** Goes back to an exercise that was left, or lines it up again when a rest is still running. */
  const back = (move: Move, was: string | null) => {
    if (now.current?.rest) { setPick(was); return; }
    const to = moves.indexOf(move);
    if (to >= 0) now.current?.choose(to);
  };
  /** What Pause can do about an exercise that is not working. Each is said where the numbers are, with Undo, and leaves a rest running. */
  const help = (choice: Help) => {
    const { move, numbers } = up, sets = setsOf(session, move).length, was = heading;
    if (choice.kind === 'ease') {
      const { load, reps } = choice;
      ask(move, numbers.number, { load, reps });
      setNote({ head: `Set ${up.number} is now`, text: load === undefined ? count(reps ?? 0, 'rep') : setLine({ reps: numbers.reps, kg: kgFromDisplay(load, unit) }, move, unit),
        undo: () => { ask(move, numbers.number, { ...(load !== undefined && numbers.kg !== null && { kg: numbers.kg }), ...(reps !== undefined && { reps: numbers.reps ?? 1 }) }); } });
    } else if (choice.kind === 'fewer') {
      const less = fewerBy(session, move);
      shorten(session, move, less + 1);
      setNote({ text: `${move.name} is now ${count(needOf(session, move), 'set')}`, undo: () => { shorten(session, move, less); if (now.current?.move.key !== move.key) back(move, was); } });
    } else if (choice.kind === 'other') {
      restore(session, choice.move);
      setNote({ text: `${move.name} comes later${sets ? ', its sets are saved' : ''}`, undo: () => back(move, was) });
      if (rest) setPick(choice.move.key); else run.choose(moves.indexOf(choice.move));
    } else skipped(move, was);
  };
  const skipped = (move: Move, was: string | null) => {
    pass(session, move);
    setNote({ text: `Skipped ${move.name}`, undo: () => { pass(session, move, false); back(move, was); } });
    if (rest) setPick(null); else run.skipMove();
  };
  const landed = session.sets.find(set => set.id === seen.current.landed);
  const landedMove = landed && moves.find(move => move.key === landed.key);
  const others = moves.filter(move => move.key !== up.move.key && !isClosed(session, move));
  return <View style={w.shell}>
    <View style={[w.top, { paddingTop: insets.top }]}>
      <View style={[w.bar, short && w.barShort]}>
        <CircleButton icon="down" label="Return to Today and keep workout" onPress={j.leave} reason={locked} />
        <View style={w.clock}>
          <WorkoutClock session={session} kind="value" />
          <T kind="caption" style={[s.soft, s.centered]} numberOfLines={1}>{session.routine.name}</T>
        </View>
        <CircleButton icon="pause" label="Pause workout" onPress={pause} />
      </View>
      <Track run={run} index={moves.findIndex(move => move.key === (mode === 'back' ? shown : up.move).key)} landed={seen.current.landed} onPick={turnTo} />
    </View>
    <View style={w.body}>
      <Upper on={!whole}>
        <Arrive key={shown.key}>
          <View style={[w.name, short && w.nameShort]}>
            <T testID="heading" accessibilityRole="header" {...main} kind={short ? 'sub' : 'title'} style={w.nameText}>{shown.name}</T>
            {!!shown.movement && <HowTo j={j} move={shown} />}
          </View>
          {mode === 'back' && behind ? <T style={s.soft}>Set {setsOf(session, shown).findIndex(set => set.id === behind.id) + 1} of {needOf(session, shown)}, done</T>
            : !!cue && <Cue j={j} move={shown} cue={cue} />}
        </Arrive>
        <FigureStage j={j} move={shown} still={whole} foot={<Constraints j={j} move={shown} />} />
      </Upper>
      <Whole on={mode === 'rest'}>{mode === 'rest' && resting && <RestView key={resting.entry.id} j={j} run={run} rest={rest ? { ...rest, undo: () => { setNote(undefined); rest.undo(); } } : resting} up={up} over={!rest} skip={skip} hold={hold} note={note} clear={() => setNote(undefined)}
        ease={change => { ask(up.move, up.numbers.number, change); }} back={(id = resting.entry.id) => setLook({ at: 'back', id })} ahead={() => setLook({ at: 'ahead' })} />}</Whole>
      <Whole on={mode === 'done'}>{mode === 'done' && <Done j={j} run={run} note={note} clear={() => setNote(undefined)} last={landed && landedMove ? { entry: landed, move: landedMove } : undefined} undo={() => {
        if (!landed || !landedMove) return;
        ask(landedMove, landed.number, { reps: landed.reps ?? undefined, ...(landed.kg !== null && landedMove.kind === 'weighted' && { kg: landed.kg }) });
        run.remove(landed);
      }} />}</Whole>
      <Panel on={!whole && !turning}>
        {mode === 'back' && behind && behindMove ? <BackPanel key={behind.id} j={j} run={run} entry={behind} move={behindMove} close={close} setNote={setNote}
          look={entry => setLook({ at: 'back', id: entry.id })} />
          : mode === 'ahead' && rest ? <AheadPanel j={j} run={run} rest={rest} close={close} up={up} planned={planned} skip={skip} note={note} clear={() => setNote(undefined)} change={change => { setNote(undefined); ask(up.move, up.numbers.number, change); }} />
            : <LogPanel j={j} run={run} up={up} on={!whole && !turning} shown={shown} swapped={swapped.current} planned={planned} ask={ask}
              note={note} setNote={setNote} />}
      </Panel>
    </View>
    <PauseSheet j={j} run={run} move={up.move} number={up.number} open={pausing} onClose={carryOn} help={help} others={needsSet && !editing ? others : []}
      reps={up.move.kind.startsWith('source-') ? null : up.numbers.reps}
      load={up.move.kind === 'weighted' && up.numbers.kg !== null ? shownLoad(up.numbers.kg, unit) : null} />
  </View>;
}
