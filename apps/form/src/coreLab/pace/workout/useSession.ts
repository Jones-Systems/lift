import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { foregroundRestTiming } from '../../../features/training/foregroundRest';
import { kgFromDisplay } from '../../../features/training/model';
import { LEGACY_REST_SECONDS, useRestTimer } from '../../../features/training/useRestTimer';
import type { Entry, Profile, Session } from '../../contract';
import { isSavable } from '../../demoStore';
import { usePressGuard } from '../../usePressGuard';
import { usePace, type Stage } from '../app';
import { draftFor, edit as planEdit, plural, setWords, swapDuring, weightWord, type PaceMove, type PacePlan } from '../model';

export type Unit = Profile['unit'];
type Value = Pick<Entry, 'reps' | 'kg'>;
/** One set: its exercise, its place in that exercise, and its place in the whole workout. */
export type Slot = { move: PaceMove; index: number; number: number; at: number };

/** An exercise left out for today. `at` is the exercise it stood before. `part` means some of its sets were done, so it is still in the plan. */
export type Skip = { id: string; name: string; at: number; part: boolean };
/** A change to the plan since the last logged set, with everything needed to put it back. */
type Replan = { words: string; plan: PacePlan; skipped: readonly Skip[]; count: number; value?: Entry; /** Rest that was left, in seconds. */ rest: number };
/** A changed number of a set that was already logged, and what it was before. */
type Recount = { words: string; at: number; field: keyof Value; was: number };
type Change = Replan | Recount;
const recount = (one: Change | undefined): one is Recount => !!one && 'field' in one;
/** The open workout also remembers what was skipped and changed, so leaving it and coming back keeps both. */
type Held = Session & { skipped?: readonly Skip[]; changes?: readonly Change[] };

/** Exercises that were stopped partway, for the list outside the workout. */
export const skippedIn = (session: Session) => ((session as Held).skipped ?? []).filter(skip => skip.part).map(skip => skip.id);

const say = (words: string) => AccessibilityInfo.announceForAccessibility(words);
const planOf = (session: Session) => session.plan as PacePlan;
const doneIn = (session: Session, id: string) => session.entries.filter(entry => entry.moveId === id);

/** Every set of the workout in order. Logged sets always fill this list from the front. */
export function slotsOf(plan: PacePlan): Slot[] {
  let at = 0;
  return plan.moves.flatMap((move, index) => move.targets.map((_, i) => ({ move, index, number: i + 1, at: at++ })));
}

/** The plan for the next set, except that a weight changed on the set before is kept. Nobody is sent back to a load they just put down. */
function startFrom(move: PaceMove, done: readonly Entry[]): Entry {
  const draft = draftFor(move, done);
  const before = done.at(-1);
  const asked = move.targets[done.length - 1];
  return before && asked && move.weighted && before.kg !== asked.kg ? { ...draft, kg: before.kg } : draft;
}

function nextSet(session: Session) {
  const slot = slotsOf(planOf(session))[session.entries.length];
  if (!slot) return null;
  const done = doneIn(session, slot.move.id);
  return { ...slot, done, draft: startFrom(slot.move, done) };
}

// The session can be reopened. Only the interval since this visit's last resume
// belongs on top of its accumulated time. Keep fractions until checkpointing.
function sessionClock(seconds: number, running: boolean) {
  let elapsed = seconds * 1000;
  let since = running ? Date.now() : null;
  const current = () => elapsed + (since === null ? 0 : Math.max(0, Date.now() - since));
  return {
    read: () => Math.floor(current() / 1000),
    resume() { since ??= Date.now(); },
    pause() { elapsed = current(); since = null; },
  };
}

const sound = ({ reps, kg }: Value) => Number.isInteger(reps) && reps >= 1 && reps <= 100 && Number.isFinite(kg) && kg >= 0 && kg <= 500;

// A direct link can open one part of the workout, once. Leaving and coming back always starts at the set.
let linkUsed = false;

/** Everything the open workout can do. It keeps the same guards as the signed-in workout: one burst of taps does one thing. */
export function useSession(session: Session) {
  const app = usePace();
  const { profile, history, change } = app;
  const { entries } = session;
  const plan = planOf(session);
  const { skipped = [], changes = [] } = session as Held;
  const next = nextSet(session);
  const [opening] = useState<Stage>(() => (!linkUsed && app.stage) || 'set');
  const [clock] = useState(() => sessionClock(session.seconds, !!next && (opening === 'set' || opening === 'rest')));
  const [screen, setScreen] = useState<'work' | 'paused' | 'review'>(opening === 'paused' || opening === 'review' ? opening : next ? 'work' : 'review');
  const [unit, setLocalUnit] = useState<Unit>(session.pending?.unit ?? profile.unit);
  const setUnit = (selected: Unit) => { setLocalUnit(selected); app.update({ ...profile, unit: selected }); };
  const [edit, setEdit] = useState<Entry | undefined>(() => {
    const pending = session.pending;
    return pending && pending.count === entries.length && pending.value.moveId === next?.move.id ? pending.value : undefined;
  });
  /** A logged set opened again. It stays logged, and the rest timer keeps going, while it is changed. */
  const [changing, setChanging] = useState<{ at: number; from: 'work' | 'review'; /** Changes made before it was opened. */ since: number } | null>(null);
  /** True from the moment the last planned set is logged, so the finish can celebrate it once. */
  const [flourish, setFlourish] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  /** How many changes were taken back. Another Undo can stand in the same place right after. */
  const [undone, setUndone] = useState(0);
  const last = entries.at(-1);
  const draft = edit?.moveId === next?.move.id ? edit ?? next?.draft : next?.draft;
  const rest = useRestTimer({ enabled: !!next, timing: foregroundRestTiming, restFor: () => LEGACY_REST_SECONDS });
  const resumeRest = useRef(false);
  const fromPause = useRef(false);
  const exited = useRef(false);
  /** Why this workout is being saved. It is remembered, so trying again after a failed save means the same thing. */
  const reason = useRef<'unwell' | undefined>(undefined);
  // Guard against a second press before the parent has rendered the new log.
  const count = useRef(entries.length);
  const { take: takePress, reset: resetPress } = usePressGuard();
  // One Undo can take the place of another, so a double tap must not take back two things.
  const { take: takeUndo } = usePressGuard();
  // A set's split runs from the previous one (or the start) to its own.
  const splitFrom = useRef(session.seconds);

  const stage: Stage = screen !== 'work' ? screen : changing ? 'set' : rest.status ? 'rest' : 'set';
  useLayoutEffect(() => {
    if (opening === 'rest' && next && entries.length) rest.start(next.move.id);
    return () => { linkUsed = true; };
    // A link opens its part once, before the first paint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    app.onStage(stage);
    // Only a new part is news to the journey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Rest that comes back with an undone change starts once there is a set to rest for.
  const restLeft = useRef(0);
  const { start: startRest, adjust: adjustRest } = rest;
  useLayoutEffect(() => {
    if (!restLeft.current || !next) return;
    if (startRest(next.move.id)) adjustRest(restLeft.current - LEGACY_REST_SECONDS);
    restLeft.current = 0;
  });

  const store = (updated: Entry[] = entries, made: readonly Change[] = changes) => {
    count.current = updated.length;
    const { pending: _pending, changes: _changes, ...held } = session as Held;
    // Logging a set settles whatever was changed before it. A set that is taken back takes its own changes with it.
    const open = updated.length > entries.length ? [] : made.filter(one => !recount(one) || one.at < updated.length);
    const pending = updated.length === entries.length && next && draft ? { count: updated.length, value: draft, unit } : undefined;
    const record: Held = { ...held, entries: updated, seconds: clock.read(), ...(open.length ? { changes: open } : {}), ...(pending ? { pending } : {}) };
    change(record);
  };
  const hold = () => {
    clock.pause();
    if (rest.status === 'running') resumeRest.current = rest.pause();
    store();
  };
  const resume = () => {
    if (next) clock.resume();
    if (resumeRest.current) rest.resume();
    resumeRest.current = false;
    setSaveFailed(false);
    setFlourish(false);
    reason.current = undefined;
    setScreen(next ? 'work' : 'review');
  };
  const leave = (go: () => void) => { hold(); setScreen('paused'); go(); };
  const review = () => {
    fromPause.current = screen === 'paused';
    setChanging(null);
    hold();
    setScreen('review');
  };

  const log = () => {
    if (!next || !draft || stage !== 'set' || changing || rest.store.snapshot() || exited.current) return;
    if (count.current !== entries.length || draft.moveId !== next.move.id || !sound(draft)) return;
    const at = clock.read();
    const updated = [...entries, { ...draft, kg: next.move.weighted ? draft.kg : 0, split: Math.max(0, at - splitFrom.current) }];
    if (!isSavable({ ...session, entries: updated }) || !takePress()) return;
    splitFrom.current = at;
    const complete = updated.length === plan.total;
    setEdit(undefined);
    store(updated);
    if (complete) {
      clock.pause();
      fromPause.current = false;
      setFlourish(true);
      setScreen('review');
    } else rest.start(next.move.id);
    haptic('success');
    say(`${next.move.name}. Set ${next.number} logged.${complete ? ' That was the last one.' : ' Time to rest.'}`);
  };
  /** Leaves the rest and opens the coming set. */
  const startNext = () => {
    if (screen === 'work' && !exited.current && rest.store.snapshot() && takePress()) rest.skip();
  };
  /** Steps back to a set that is already logged. */
  const open = (at: number) => {
    const entry = entries[at];
    // A second tap on “done” must not open the set it just logged.
    if (!entry || !takePress()) return;
    setChanging({ at, from: screen === 'review' ? 'review' : 'work', since: changes.length });
    setFlourish(false);
    setScreen('work');
  };
  const closeChange = () => {
    if (changing?.from === 'review') setScreen('review');
    setChanging(null);
  };
  /** The newest change, when it was made to the logged set that is open now. */
  const mine = changing && changes.length > changing.since ? changes.at(-1) : undefined;
  /** Every new number of a logged set is kept at once, so no way out of it can lose one. Presses on one number are one change. */
  const changeSet = (value: Partial<Value>) => {
    if (!changing) return;
    const { at } = changing;
    const old = entries[at];
    const updated = entries.map((entry, i) => i === at ? { ...entry, ...value } : entry);
    if (!sound(updated[at]) || !isSavable({ ...session, entries: updated })) return;
    const field = value.reps === undefined ? 'kg' : 'reps';
    const same = recount(mine) && mine.field === field;
    const was = same ? mine.was : old[field];
    const before = same ? changes.slice(0, -1) : changes;
    const back = Math.abs(updated[at][field] - was) < 0.01;
    store(updated, back ? before : [...before, { words: `Set ${slotsOf(plan)[at].number} changed`, at, field, was }]);
  };
  const keepChange = () => {
    // The way back sits where this button appears, so a double tap there must not close the set again.
    if (!changing || !takePress()) return;
    closeChange();
    haptic('success');
    say(mine ? 'Set changed.' : 'Set kept.');
  };
  /** Takes back the newest set. Its numbers stay in the editor. */
  const undo = () => {
    if (!last || count.current !== entries.length || exited.current || !takeUndo()) return;
    resetPress();
    rest.skip();
    resumeRest.current = false;
    setChanging(null);
    setEdit(last);
    setFlourish(false);
    setSaveFailed(false);
    splitFrom.current = Math.max(0, clock.read() - (last.split ?? 0));
    clock.resume();
    setScreen('work');
    store(entries.slice(0, -1));
    haptic('selection');
    say('That set is open again.');
  };

  const canSave = isSavable(session);
  /** Saves and moves on to the celebration. When nothing was written, every set stays and the same button tries again. */
  const finish = (why?: 'unwell') => {
    if (screen === 'work' || exited.current || !canSave || count.current !== entries.length || !takePress()) return;
    exited.current = true;
    if (why) reason.current = why;
    rest.skip();
    const { pending: _pending, changes: _changes, ...record } = session as Held;
    if (app.save({ ...record, seconds: clock.read() }, reason.current) === false) {
      exited.current = false;
      setSaveFailed(true);
      setScreen('review');
      haptic('error');
      say('That didn’t save just yet. All your sets are still here.');
    }
  };

  /** Puts an edited plan under the open workout. Logged sets never change, and the change can be undone until the next one. */
  const replan = (edited: Session, words: string, out: readonly Skip[] = skipped) => {
    const on = { ...planOf(edited), minutes: plan.minutes };
    const step: Replan = { words, plan, skipped, count: entries.length, value: draft, rest: Math.ceil((rest.store.snapshot()?.remainingMs ?? 0) / 1000) };
    setEdit(undefined);
    setChanging(null);
    count.current = entries.length;
    const { pending: _pending, ...record } = session;
    const held: Held = { ...record, plan: on, seconds: clock.read(), skipped: out, changes: [...changes, step] };
    change(held);
    haptic('success');
    say(`${words}.`);
    if (entries.length < on.total) { resume(); return; }
    rest.skip();
    resumeRest.current = false;
    setScreen('review');
  };
  /** Takes back the newest change: one number of a logged set, or the plan with its numbers and the rest that was left. */
  const undoChange = () => {
    const newest = changes.at(-1);
    if (!newest || exited.current || !takeUndo()) return;
    resetPress();
    setUndone(undone + 1);
    if (recount(newest)) {
      store(entries.map((entry, i) => i === newest.at ? { ...entry, [newest.field]: newest.was } : entry), changes.slice(0, -1));
      haptic('selection');
      say(`Back to ${newest.field === 'reps' ? plural(newest.was, 'rep') : weightWord(newest.was, unit)}.`);
      return;
    }
    // A set taken back since then is open with its own numbers.
    const value = newest.count === entries.length ? newest.value : edit;
    setEdit(value);
    setChanging(null);
    setFlourish(false);
    setSaveFailed(false);
    if (screen === 'review' && !next) restLeft.current = newest.rest;
    const { pending: _pending, ...record } = session;
    const held: Held = { ...record, plan: newest.plan, seconds: clock.read(), skipped: newest.skipped, changes: changes.slice(0, -1),
      ...(value ? { pending: { count: entries.length, value, unit } } : {}) };
    change(held);
    clock.resume();
    setScreen('work');
    haptic('selection');
    say('Your workout is back as it was.');
  };
  const swap = (id: string, name: string) => {
    if (!next) return;
    // With sets already done the old exercise stays, and what comes after it moves one place on.
    const moved = next.done.length ? skipped.map(skip => skip.at > next.index ? { ...skip, at: skip.at + 1 } : skip) : skipped;
    replan(swapDuring(session, next.move.id, id, unit), `Swapped to ${name.toLowerCase()}`, moved);
  };
  /** One dumbbell lighter, or two reps fewer, for every set still to come. */
  const lighter = () => {
    if (!next || !draft) return;
    const { move } = next;
    let on = plan;
    move.targets.forEach((target, i) => {
      const done = next.done[i];
      // What was lifted becomes the plan for that set, so a changed weight is not carried forward over the lighter one.
      on = planEdit.set(on, move.id, i, done ? { reps: done.reps, kg: done.kg }
        : move.weighted ? { kg: Math.max(0, Math.min(target.kg, draft.kg) - kgFromDisplay(unit === 'lb' ? 5 : 2, unit)) } : { reps: Math.max(1, target.reps - 2) });
    });
    replan({ ...session, plan: on }, move.weighted ? `${unit === 'lb' ? '5 lb' : '2 kg'} lighter` : 'Two reps fewer');
  };
  const fewer = () => next && next.move.targets.length - next.done.length > 1
    && replan({ ...session, plan: planEdit.removeSet(plan, next.move.id) }, 'One set fewer');
  const canSkip = !!next && (next.done.length > 0 || plan.moves.length > 1);
  const skip = () => {
    if (!next || !canSkip) return;
    let on = plan;
    if (!next.done.length) on = planEdit.remove(on, next.move.id);
    else for (let extra = next.move.targets.length - next.done.length; extra > 0; extra--) on = planEdit.removeSet(on, next.move.id);
    const { index, move: { id, name } } = next;
    const part = next.done.length > 0;
    // Taking an exercise out brings the later ones one place forward.
    const out = part ? [...skipped, { id, name, at: index, part }] : [
      ...skipped.filter(skip => skip.at <= index), { id, name, at: index, part },
      ...skipped.filter(skip => skip.at > index).map(skip => ({ ...skip, at: skip.at - 1 })),
    ];
    replan({ ...session, plan: on }, `${name} skipped`, out);
  };
  /** After every set is done, one more of the last exercise. */
  const final = plan.moves.at(-1);
  const canAdd = !next && !!final && final.targets.length < 6;
  const oneMore = () => {
    // The tap that logs the last set can land here a second time.
    if (!canAdd || !final || !takePress()) return;
    const on = { ...planEdit.addSet(plan, final.id), minutes: plan.minutes };
    count.current = entries.length;
    const { pending: _pending, ...record } = session;
    const held: Held = { ...record, plan: on, seconds: clock.read(), skipped: skipped.filter(skip => !(skip.part && skip.id === final.id)) };
    change(held);
    clock.resume();
    setFlourish(false);
    setSaveFailed(false);
    setScreen('work');
  };

  // The same set from the last workout that had this exercise.
  const shown: Slot | null = changing ? slotsOf(plan)[changing.at] : next;
  const prior = shown && history.find(item => item.id !== session.id && !item.snack && item.entries.some(entry => entry.moveId === shown.move.id));
  const before = prior ? prior.entries.filter(entry => entry.moveId === shown!.move.id) : [];
  const lastTime = shown ? before[shown.number - 1] ?? before.at(-1) : undefined;

  const newest = changes.at(-1);
  const reset = recount(newest) ? newest : undefined;
  return {
    plan, entries, skipped, changed: newest?.words, /** The logged set the newest change was made to. */ changedSet: reset?.at, undoChange, undone,
    /** What the number was before it was changed on the set that is open now. */
    was: recount(mine) ? mine.field === 'reps' ? plural(mine.was, 'rep') : weightWord(mine.was, unit) : undefined,
    next, last, draft, shown, value: changing ? entries[changing.at] : draft, unit, setUnit, rest, stage, screen, changing, flourish, saveFailed, canSave, elapsed: clock.read,
    running: screen === 'work' && !!next && changing?.from !== 'review',
    lastTime: lastTime && setWords(lastTime, unit),
    update: (value: Partial<Value>) => {
      // Changing a number is deliberate, so the next press counts at once.
      if (changing) { resetPress(); changeSet(value); }
      else if (draft) setEdit({ ...draft, ...value });
    },
    log, startNext, open, closeChange, keepChange, undo, finish: () => finish(), finishUnwell: () => finish('unwell'), review, resume, swap, lighter, fewer, skip, canSkip, canAdd, oneMore,
    pause: () => { hold(); setScreen('paused'); },
    cancelReview: () => { setSaveFailed(false); if (fromPause.current && next) setScreen('paused'); else if (next) resume(); else leave(app.back); },
    leave: () => leave(app.back), coach: () => leave(() => app.go('coach', 'workout')),
  };
}
export type Live = ReturnType<typeof useSession>;
