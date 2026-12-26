import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app';
import { doneSets, nextOpen, slot, totalSets, type Live, type LoggedSet } from '../data/state';
import { keep, valueOf } from './workoutParts';

/** How long a logged set is shown before its page turns. Another tap turns it at once. */
const BEAT = 820;

/**
 * Everything the working set does, apart from how it looks, so both versions log in the same way.
 * A set is saved on the first frame. Only the page turn waits, long enough to see the leaf ink in.
 */
export function useWorkingSet(live: Live) {
  const { send, go, calm, current } = useApp();
  const [landed, land] = useState<{ move: number; set: number; value: LoggedSet; onward: () => void } | null>(null);
  const [, redraw] = useState(0);
  const at = landed ?? live.at;
  const key = slot(at.move, at.set), saved = live.logged[key], logged = !!saved;
  const planned = live.workout.moves[at.move], move = planned.move;
  const value = landed?.value ?? valueOf(live, at.move, at.set);
  const changed = logged && (saved.reps !== value.reps || saved.load !== value.load || saved.effort !== value.effort);
  const left = totalSets(live.workout) - doneSets(live);
  const next = nextOpen(live, live.at);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const here = useRef(current); here.current = current;
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (patch: Partial<LoggedSet>) => {
    if (landed) return;
    keep(live, at.move, at.set, { ...value, ...patch }); redraw(n => n + 1);
  };
  const pick = (m: number, s: number) => { clearTimeout(timer.current); land(null); send({ type: 'look-at', move: m, set: s }); };
  const log = () => {
    if (live.pausedAt) send({ type: 'resume' });
    const last = left === 1 && !logged;
    send({ type: 'log', set: value }); keep(live, at.move, at.set, null);
    const onward = () => {
      clearTimeout(timer.current); land(null);
      if (!here.current) return;
      if (!logged && !last) go('rest'); else if (logged && next) send({ type: 'look-at', ...next });
    };
    if (calm) { onward(); return; }
    land({ move: at.move, set: at.set, value, onward });
    timer.current = setTimeout(onward, BEAT);
  };
  const finish = () => { send({ type: 'finish' }); go('finish'); };
  const main = landed ? { label: 'Set ' + (at.set + 1) + ' logged', press: landed.onward }
    : !logged ? { label: 'Log set ' + (at.set + 1) + ' of ' + planned.sets.length, press: log }
      : changed ? { label: 'Save the change', press: log }
        : next ? { label: next.move === at.move ? 'Continue to set ' + (next.set + 1) : 'Continue', press: () => pick(next.move, next.set) }
          : { label: 'Finish the workout', press: finish };
  return { at, move, planned, value, landed: !!landed, change, main, pick, allDone: left === 0,
    undo: logged && !landed && live.last === key ? () => send({ type: 'undo' }) : null };
}
