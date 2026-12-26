// Leaving a workout that still has something to save. Its queue (`useWorkout`) stays mounted in the training home without a page,
// asks again by itself, and tells the other pages what waits. Only what this phone could not store holds the person back.
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { PlainAction, PrimaryAction, Sheet, Txt } from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import { plural, type CommandState } from './model';
import { UNREADABLE, type LeaveHold, type WorkoutNotice } from './useWorkout';

/** What a workout that is not on the screen still has to save, and what happened to it since the person last saw it. */
export type Waiting = { sets: number; finish: boolean; refused: string | null; text: string | null };
type Item = { entry: { kind: string }; state: CommandState; stored: boolean };
type Queue = {
  session: { status: string };
  entries: readonly Item[]; unreadable: number;
  commands: readonly { state: { status: string } }[]; complete: { state: { status: string } } | null; said: WorkoutNotice; kept: 'loading' | 'ready' | 'failed'; caution: string | null;
  holds(): LeaveHold | null; written(): Promise<void>; unfinished(): boolean; needed(): boolean; askAgain(): Promise<void>;
  storing: boolean; storagePending(): boolean; retryStorage(): void;
  beginLeave(): LeaveHold | null; storeAgain(): void; leaveBehind(): Promise<boolean>; endLeave(): void;
};

/** `Not added: 2 sets and 1 change` */
export const setsAndChanges = (sets: number, changes: number) =>
  [sets && plural(sets, 'set', 'sets'), changes && plural(changes, 'change', 'changes')].filter(Boolean).join(' and ');

/** What the server refused, and whether this phone holds it: only then may it say so. */
export function refusedLines(items: readonly Item[], from?: string): string[] {
  const line = (list: readonly Item[], say: (what: string) => string) => {
    const sets = list.filter(({ entry }) => entry.kind === 'add').length;
    return list.length ? [say(`${setsAndChanges(sets, list.length - sets)}${from ? ` from ${from}` : ''}`)] : [];
  };
  const refused = items.filter(({ state }) => state.status === 'conflict');
  return [...line(refused.filter(({ stored }) => stored), TC.refusedStored), ...line(refused.filter(({ stored }) => !stored), TC.refusedUnstored)];
}

const FIRST_MS = 5_000, LONGEST_MS = 60_000;
/** Ask on foreground and with backoff while signed in. Skip the immediate call if the queue already started work. */
export function useAskingAgain(ask: () => void, reason: string | null, isCurrent: () => boolean, immediate = true) {
  const latest = useRef({ ask, isCurrent }); latest.current = { ask, isCurrent };
  useEffect(() => {
    if (!reason) return;
    let timer: ReturnType<typeof setTimeout>, wait = FIRST_MS;
    const stop = () => { clearTimeout(timer); app.remove(); };
    const go = () => {
      if (!latest.current.isCurrent()) { stop(); return; }
      latest.current.ask(); schedule();
    };
    const schedule = () => { timer = setTimeout(() => { wait = Math.min(wait * 2, LONGEST_MS); go(); }, wait); };
    const start = () => { clearTimeout(timer); wait = FIRST_MS; go(); };
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') start(); });
    if (immediate) start(); else schedule();
    return stop;
  }, [reason, immediate]);
}

/** Looks after a workout while the person is not looking at it. `open`: they can still go back to it as they left it. */
export function useWaiting(workout: Queue, { open, shown, isCurrent, onWaiting, onDone }: {
  open: boolean; shown: boolean; isCurrent: () => boolean; onWaiting: (waiting: Waiting | null) => void;
  /** Nothing is left to send or to say here. KeptSets shows stored refusals for finished workouts. */
  onDone: () => void;
}) {
  const read = useRef<WorkoutNotice>(workout.said);
  if (shown) read.current = workout.said;
  const status = workout.complete?.state.status, finish = status === 'pending' || status === 'unknown';
  const sets = workout.commands.length, needed = workout.needed();
  // What was refused stays in sight with its reason, also once the person has seen it, until they decide.
  const kept = workout.entries.filter(({ state }) => state.status === 'conflict'), added = kept.filter(({ entry }) => entry.kind === 'add').length;
  const refused = setsAndChanges(added, kept.length - added) || null, said = workout.said !== read.current ? workout.said?.text : null;
  const why = kept.map(({ state }) => (state.status === 'conflict' ? trainingErrorCopy(state.error, true) : null));
  const text = [...new Set([said, ...why, ...refusedLines(kept), workout.unreadable && !said?.includes(UNREADABLE) ? UNREADABLE : null, workout.caution])].filter(Boolean).join(' ') || null;
  useAskingAgain(() => { void workout.askAgain(); }, !shown && workout.unfinished() ? workout.kept : null, isCurrent);
  useAskingAgain(workout.retryStorage, shown && workout.storagePending() ? 'storage' : null, isCurrent, false);
  useEffect(() => { onWaiting(shown || !(sets || finish || text) ? null : { sets, finish, refused, text }); }, [shown, sets, finish, refused, text]);
  useEffect(() => () => onWaiting(null), []);
  const release = !open && !needed && (!text || workout.session.status === 'completed');
  useEffect(() => { if (release) onDone(); }, [release]);
  /** What was said since, for when the workout closes before the person could read it. */
  return (said: WorkoutNotice) => (said && said !== read.current ? said.text : null);
}

/** Back, and the question it may have to ask first. */
export function useLeaving(workout: Queue, open: boolean, onLeave: (keep: boolean) => void) {
  const [asked, setAsked] = useState<LeaveHold | null>(null);
  const latest = useRef({ workout, open, onLeave }); latest.current = { workout, open, onLeave };
  const retried = useRef(false);
  const removing = useRef(false);
  const [removal, setRemoval] = useState<'pending' | 'failed' | null>(null);
  const close = () => {
    if (removing.current) return;
    latest.current.workout.endLeave();
    setRemoval(null); setAsked(null);
  };
  const go = () => { close(); latest.current.onLeave(latest.current.workout.needed()); };
  const back = async () => {
    if (asked || removing.current) return;
    retried.current = false;
    // A set or a finish from just now is still being stored, and nothing may claim that it is.
    const first = latest.current.workout.holds(), storing = first?.why === 'finish' && !first.stored;
    if (first?.why === 'unstored' || first?.why === 'storingRefusal' || storing) await latest.current.workout.written();
    if (!latest.current.open) return;
    const hold = latest.current.workout.beginLeave();
    // Without a hold, the phone could not store the finish. The page says that nothing changed, so the person stays to read it.
    if (hold) setAsked(hold); else if (!storing) go();
  };
  // The question follows what it is about: a set that is stored or saved meanwhile needs no answer any more.
  const hold = asked ? workout.holds() : null, now = JSON.stringify(hold);
  useEffect(() => {
    if (!asked || removing.current || removal) return;
    if (hold) setAsked(hold); else if (retried.current) go(); else close();
  }, [now]);
  const leave = async () => {
    if (removing.current) return;
    retried.current = false;
    if (asked?.why === 'unstored') {
      removing.current = true; setRemoval('pending');
      const removed = await workout.leaveBehind();
      removing.current = false;
      if (!removed) { setRemoval('failed'); return; }
    }
    if (latest.current.open) go();
  };
  return { onBack: () => { void back(); }, sheet: (
    <LeaveSheet hold={open ? asked : null} removal={removal} trying={retried.current && workout.storing}
      onStay={close} onRetry={() => { if (!removing.current) { retried.current = true; workout.storeAgain(); } }}
      onLeave={() => { void leave(); }} />
  ) };
}

function LeaveSheet({ hold, trying, removal, onStay, onRetry, onLeave }: {
  hold: LeaveHold | null; trying: boolean; removal: 'pending' | 'failed' | null; onStay: () => void; onRetry: () => void; onLeave: () => void;
}) {
  if (!hold) return <Sheet visible={false} title="" onClose={onStay}>{null}</Sheet>;
  const what = hold.why === 'unstored' && hold.sets === 1 ? 'this set' : 'these sets';
  const { title, text } = removal === 'failed' ? { title: 'Couldn’t leave yet', text: `This phone couldn’t remove ${what}. Stay to keep saving or try leaving again.` }
    : removal === 'pending' ? { title: 'Removing…', text: `Keep the app open until this phone finishes removing ${what}.` }
    : hold.why === 'storingRefusal' ? { title: 'Couldn’t leave yet', text: TC.storeRefusal }
    : hold.why === 'unstored' ? { title: TC.leaveUnstored(hold.sets), text: TC.leaveUnstoredWhy(hold.sets, hold.asked) }
    : hold.why === 'finish' ? { title: TC.leaveFinish, text: TC.leaveFinishWhy }
      : { title: hold.finished ? TC.leaveRefused : TC.leaveRefusedOpen,
        text: (hold.finished ? TC.leaveRefusedWhy : TC.leaveRefusedOpenWhy)(setsAndChanges(hold.sets, hold.changes), hold.sets + hold.changes === 1) };
  return (
    <Sheet visible title={title} onClose={onStay} testID="a-leave-sheet"
      actions={(
        <>
          {(hold.why === 'unstored' || hold.why === 'storingRefusal') && !removal
            ? <PrimaryAction label={TC.tryAgain} captureId="a-leave-retry" loading={trying} onPress={onRetry} />
            : <PrimaryAction label={TC.leaveStay} captureId="a-leave-stay" loading={removal === 'pending'} onPress={onStay} />}
          {hold.why === 'storingRefusal'
            ? <PlainAction label={TC.leaveStay} captureId="a-leave-stay" tone="ink" chevron={null} placement="centered" onPress={onStay} />
            : <PlainAction label={hold.why === 'unstored' ? TC.leaveWithout(hold.sets) : TC.leaveAnyway} captureId="a-leave-anyway" tone="ink" chevron={null}
              placement="centered" disabled={removal === 'pending'} onPress={onLeave} />}
        </>
      )}>
      <Txt role="body">{text}</Txt>
    </Sheet>
  );
}
