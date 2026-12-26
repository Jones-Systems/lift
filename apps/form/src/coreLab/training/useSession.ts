import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { usePressGuard } from '../usePressGuard';
import { haptic } from '../../features/shared/motion';
import { foregroundRestTiming } from '../../features/training/foregroundRest';
import { loadLabel } from '../../features/training/model';
import { LEGACY_REST_SECONDS, useRestTimer } from '../../features/training/useRestTimer';
import type { Entry, Profile, Session, WorkoutProps } from '../contract';
import { isSavable } from '../demoStore';

export type Unit = Profile['unit'];
type Screen = 'workout' | 'paused' | 'review';

export function performanceLabel(value: Pick<Entry, 'reps' | 'kg'>, unit: Unit, weighted: boolean) {
  const reps = `${value.reps} ${value.reps === 1 ? 'rep' : 'reps'}`;
  if (value.kg) return `${reps} at ${loadLabel(value.kg, unit)}`;
  return `${reps}, ${weighted ? 'No added weight' : 'body weight'}`;
}

function nextSet({ plan, entries }: Session) {
  const index = plan.moves.findIndex(move => entries.filter(e => e.moveId === move.id).length < move.sets);
  if (index < 0 || entries.length >= plan.total) return null;
  const move = plan.moves[index];
  const done = entries.filter(e => e.moveId === move.id);
  const previous = done.at(-1);
  const draft: Entry = previous ?? { moveId: move.id, reps: move.reps, kg: move.weighted ? move.kg : 0 };
  return { move, index, number: done.length + 1, previous, draft };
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

export function useSession({ session, history, profile, setUnit: saveUnit, change, back, openCoach, save, reduced, startResting }: WorkoutProps) {
  const { entries } = session;
  const next = nextSet(session);
  const [clock] = useState(() => sessionClock(session.seconds, !!next));
  const [screen, setScreen] = useState<Screen>('workout');
  const [unit, setLocalUnit] = useState(session.pending?.unit ?? profile.unit);
  const setUnit = (selected: Unit) => {
    setLocalUnit(selected);
    saveUnit(selected);
  };
  const [edit, setEdit] = useState<Entry | undefined>(() => {
    const pending = session.pending;
    return pending && pending.count === entries.length && pending.value.moveId === next?.move.id
      ? pending.value : undefined;
  });
  const last = entries.at(-1);
  // Only the accepted press can animate a receipt. Returning from review,
  // pause or a saved session must show the same receipt at rest.
  const [confirmed, setConfirmed] = useState<Entry>();
  const draft = edit ?? next?.draft;
  const priorSession = next && !next.previous ? history.find(item =>
    item.id !== session.id && item.entries.some(entry => entry.moveId === next.move.id)) : undefined;
  const lastTime = priorSession?.entries.filter(entry => entry.moveId === next?.move.id).at(-1);
  const rest = useRestTimer({ enabled: !!next, timing: foregroundRestTiming, restFor: () => LEGACY_REST_SECONDS });
  useEffect(() => {
    if (startResting && next && entries.length) rest.start(next.move.id);
    // Only the opening of this visit may start a rest by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const resumeRest = useRef(false);
  const fromPause = useRef(false);
  const exited = useRef(false);
  // Guard against a second press before the parent has rendered the new log.
  const count = useRef(entries.length);
  // Confirm and Skip share the same tap target across renders. One burst
  // must never skip the rest or credit a second (possibly different) move.
  const { take: takePress, reset: resetPress } = usePressGuard();
  // A set's split runs from the previous confirmation (or the start) to its own.
  const splitFrom = useRef(session.seconds);
  const [saveFailed, setSaveFailed] = useState(false);
  const skipRest = () => {
    if (screen === 'workout' && !exited.current && rest.store.snapshot() && takePress()) rest.skip();
  };

  const checkpoint = (updated = entries) => {
    count.current = updated.length;
    const { pending: _pending, ...record } = session;
    const pending = updated === entries && next && draft ? { count: updated.length, value: draft, unit } : undefined;
    change({ ...record, entries: updated, seconds: clock.read(), ...(pending ? { pending } : {}) });
  };
  const hold = () => {
    setConfirmed(undefined);
    clock.pause();
    if (rest.status === 'running') resumeRest.current = rest.pause();
    checkpoint();
  };
  const resume = () => {
    if (next) clock.resume();
    if (resumeRest.current) rest.resume();
    resumeRest.current = false;
    setSaveFailed(false);
    setScreen('workout');
  };
  const leave = (go: () => void) => {
    hold();
    setScreen('paused');
    go();
  };
  const review = () => {
    fromPause.current = screen === 'paused';
    hold();
    setScreen('review');
  };
  const confirm = () => {
    if (!next || !draft || screen !== 'workout' || rest.store.snapshot() || exited.current) return;
    if (count.current !== entries.length) return;
    if (draft.moveId !== next.move.id || !Number.isInteger(draft.reps) || draft.reps < 1 || draft.reps > 100
      || !Number.isFinite(draft.kg) || draft.kg < 0 || draft.kg > 500) return;
    const at = clock.read();
    const updated = [...entries, { ...draft, kg: next.move.weighted ? draft.kg : 0, split: Math.max(0, at - splitFrom.current) }];
    if (!isSavable({ ...session, entries: updated }) || !takePress()) return;
    splitFrom.current = at;
    const complete = updated.length === session.plan.total;
    if (complete) clock.pause();
    else rest.start(next.move.id);
    setEdit(undefined);
    checkpoint(updated);
    if (!reduced) setConfirmed(updated.at(-1));
    haptic('success');
    AccessibilityInfo.announceForAccessibility(`${next.move.name}. Set ${next.number} confirmed.${complete ? ' All sets confirmed.' : ''}`);
  };
  const undo = () => {
    if (!last || count.current !== entries.length || exited.current) return;
    resetPress();
    rest.skip();
    resumeRest.current = false;
    setConfirmed(undefined);
    setEdit(last);
    setSaveFailed(false);
    splitFrom.current = Math.max(0, clock.read() - (last.split ?? 0));
    clock.resume();
    setScreen('workout');
    checkpoint(entries.slice(0, -1));
    haptic('selection');
    AccessibilityInfo.announceForAccessibility('Last set undone.');
  };
  const canSave = isSavable(session);
  const finish = () => {
    // Grove saves straight from its celebration, once every set is logged.
    const complete = screen === 'workout' && !next;
    if ((screen !== 'review' && !complete) || exited.current || !canSave || count.current !== entries.length) return;
    // Save takes the place of Confirm there, so the tap that logged the last set must not save as well.
    if (complete && !takePress()) return;
    exited.current = true;
    rest.skip();
    const { pending: _pending, ...record } = session;
    if (save({ ...record, seconds: clock.read() }) === false) {
      // Nothing was written. Keep every confirmed set on screen and offer the same action again.
      exited.current = false;
      setSaveFailed(true);
      haptic('error');
      AccessibilityInfo.announceForAccessibility('Workout not saved yet. Your sets are still here.');
    }
  };

  return {
    animateConfirmation: !!last && last === confirmed && !reduced,
    screen, next, last, lastTime, draft, unit, setUnit, setEdit, rest, skipRest, elapsed: clock.read, confirm, undo, finish, canSave,
    saveFailed, split: () => Math.max(0, clock.read() - splitFrom.current),
    pause: () => { hold(); setScreen('paused'); }, resume, review,
    cancelReview: () => { setSaveFailed(false); if (fromPause.current) setScreen('paused'); else resume(); },
    leave: () => leave(back), coach: () => leave(openCoach),
  };
}
