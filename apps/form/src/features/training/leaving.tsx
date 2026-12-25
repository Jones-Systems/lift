// Leaving a workout that still has something to save. Its queue (`useWorkout`) stays mounted in the training home without a page,
// asks again by itself, and tells the other pages what waits. Only what this phone could not store holds the person back.
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { PlainAction, PrimaryAction, Sheet, Txt } from '../shared/ui';
import { TC } from './copy';
import { plural } from './model';
import type { LeaveHold, WorkoutNotice } from './useWorkout';

/** What a workout that is not on the screen still has to save, and what happened to it since the person last saw it. */
export type Waiting = { sets: number; finish: boolean; text: string | null };
type Queue = {
  commands: readonly { state: { status: string } }[]; complete: { state: { status: string } } | null; said: WorkoutNotice; kept: 'loading' | 'ready' | 'failed'; caution: string | null;
  holds(): LeaveHold | null; written(): Promise<void>; unfinished(): boolean; askAgain(): Promise<void>; storeAgain(): void; leaveBehind(): void;
};

/** `Not added: 2 sets and 1 change` */
export const setsAndChanges = (sets: number, changes: number) =>
  [sets && plural(sets, 'set', 'sets'), changes && plural(changes, 'change', 'changes')].filter(Boolean).join(' and ');

const FIRST_MS = 5_000, LONGEST_MS = 60_000;
/** Calls `ask` now, when the app comes back to the front, and in between less and less often, while there is a reason to. */
export function useAskingAgain(ask: () => void, reason: string | null) {
  const latest = useRef(ask); latest.current = ask;
  useEffect(() => {
    if (!reason) return;
    let timer: ReturnType<typeof setTimeout>, wait: number;
    const next = () => { timer = setTimeout(() => { latest.current(); wait = Math.min(wait * 2, LONGEST_MS); next(); }, wait); };
    const start = () => { clearTimeout(timer); wait = FIRST_MS; latest.current(); next(); };
    start();
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') start(); });
    return () => { clearTimeout(timer); app.remove(); };
  }, [reason]);
}

/** Looks after a workout while the person is not looking at it. `open`: they can still go back to it as they left it. */
export function useWaiting(workout: Queue, { open, shown, onWaiting, onDone }: {
  open: boolean; shown: boolean; onWaiting: (waiting: Waiting | null) => void;
  /** Nothing is left to send or to say, so a workout that is not open needs no queue any more. */
  onDone: () => void;
}) {
  const read = useRef<WorkoutNotice>(workout.said);
  if (shown) read.current = workout.said;
  const status = workout.complete?.state.status, finish = status === 'pending' || status === 'unknown';
  const sets = workout.commands.length, unfinished = workout.unfinished();
  const text = [workout.said !== read.current ? workout.said?.text : null, workout.caution].filter(Boolean).join(' ') || null;
  useAskingAgain(() => { void workout.askAgain(); }, !shown && unfinished ? workout.kept : null);
  useEffect(() => { onWaiting(shown || !(sets || finish || text) ? null : { sets, finish, text }); }, [shown, sets, finish, text]);
  useEffect(() => () => onWaiting(null), []);
  useEffect(() => { if (!open && !unfinished && !text) onDone(); }, [open, unfinished, text]);
  /** What was said since, for when the workout closes before the person could read it. */
  return (said: WorkoutNotice) => (said && said !== read.current ? said.text : null);
}

/** Back, and the question it may have to ask first. */
export function useLeaving(workout: Queue, open: boolean, onLeave: (keep: boolean) => void) {
  const [asked, setAsked] = useState<LeaveHold | null>(null);
  const latest = useRef({ workout, open, onLeave }); latest.current = { workout, open, onLeave };
  const retried = useRef(false);
  const go = () => { setAsked(null); latest.current.onLeave(latest.current.workout.unfinished()); };
  const back = async () => {
    retried.current = false;
    // A set that was logged just now is still being stored.
    if (latest.current.workout.holds()?.why === 'unstored') await latest.current.workout.written();
    if (!latest.current.open) return;
    const hold = latest.current.workout.holds();
    if (hold) setAsked(hold); else go();
  };
  // The question follows what it is about: a set that is stored or saved meanwhile needs no answer any more.
  const hold = asked ? workout.holds() : null, now = JSON.stringify(hold);
  useEffect(() => {
    if (!asked) return;
    if (hold) setAsked(hold); else if (retried.current) go(); else setAsked(null);
  }, [now]);
  return { onBack: () => { void back(); }, sheet: (
    <LeaveSheet hold={open ? asked : null} trying={asked?.why === 'unstored' && workout.commands.some(({ state }) => state.status === 'pending')}
      onStay={() => setAsked(null)} onRetry={() => { retried.current = true; workout.storeAgain(); }}
      onLeave={() => { if (asked?.why === 'unstored') workout.leaveBehind(); go(); }} />
  ) };
}

function LeaveSheet({ hold, trying, onStay, onRetry, onLeave }: {
  hold: LeaveHold | null; trying: boolean; onStay: () => void; onRetry: () => void; onLeave: () => void;
}) {
  if (!hold) return <Sheet visible={false} title="" onClose={onStay}>{null}</Sheet>;
  const { title, text } = hold.why === 'unstored' ? { title: TC.leaveUnstored(hold.sets), text: TC.leaveUnstoredWhy(hold.sets, hold.asked) }
    : hold.why === 'finish' ? { title: TC.leaveFinish, text: TC.leaveFinishWhy }
      : { title: TC.leaveRefused, text: TC.leaveRefusedWhy(setsAndChanges(hold.sets, hold.changes), hold.sets + hold.changes === 1) };
  return (
    <Sheet visible title={title} onClose={onStay} testID="a-leave-sheet"
      actions={(
        <>
          {hold.why === 'unstored'
            ? <PrimaryAction label={TC.tryAgain} captureId="a-leave-retry" loading={trying} onPress={onRetry} />
            : <PrimaryAction label={TC.leaveStay} captureId="a-leave-stay" onPress={onStay} />}
          <PlainAction label={hold.why === 'unstored' ? TC.leaveWithout(hold.sets) : TC.leaveAnyway} captureId="a-leave-anyway" tone="ink" chevron={null}
            placement="centered" onPress={onLeave} />
        </>
      )}>
      <Txt role="body">{text}</Txt>
    </Sheet>
  );
}
