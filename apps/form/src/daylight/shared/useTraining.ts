// Everything a workout screen needs to know and do, without saying how it looks. Every version's workout is built on this.
import { useCallback, useEffect, useRef, useState } from 'react';
import { clipFor } from '../../movements/figure/clips';
import { allDone, endRest, logSet, markSeen, moreRest, pause, resume, setDraft } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { goTo, logAnyOrder } from './order';

export const clock = (ms: number) => { const sec = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
function useNow(on: boolean) { const [now, setNow] = useState(() => Date.now()); useEffect(() => { if (!on) return undefined; setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, [on]); return now; }

export function useTraining({ anyOrder }: { /** Lets someone pass over a movement and come back. */ anyOrder?: boolean } = {}) {
  const { s, set } = useForm(), { start, finish } = useWorkout(), showing = useShowing(), { live } = s, held = !!s.nav.sheet || s.nav.coach, paused = !!live && live.pausedAt !== null;
  const now = useNow(!!live && showing && !paused), moment = live?.pausedAt ?? now, done = !!live && allDone(live), m = live && !done ? live.moves[live.at] : undefined;
  const left = Math.max(0, (live?.restEnds ?? moment) - moment), over = live?.phase === 'rest' && live.restEnds !== null && !paused && left <= 0;
  // A rest that has run out moves on by itself. Nothing is logged for anyone.
  useEffect(() => { if (over && !held) set(endRest); }, [over, held, set]);
  const draft: SetGoal = live?.draft ?? { reps: 0, load: null }, goal = draft.secs ?? 0, key = `${m?.key}-${live?.set}`;
  const [hold, setHold] = useState<number | null>(null), holding = useNow(hold !== null), heldFor = hold === null ? 0 : Math.floor((holding - hold) / 1000);
  const change = useCallback((d: Partial<SetGoal>) => set((f) => setDraft(f, d)), [set]);
  useEffect(() => { setHold(null); }, [key]);
  useEffect(() => { if (hold !== null && heldFor >= goal) setHold(null); }, [hold, heldFor, goal]);
  const [ending, setEnding] = useState(false);
  useEffect(() => { if (ending && done) { setEnding(false); finish(); } }, [ending, done, finish]);
  const setsLeft = live ? live.moves.reduce((n, x) => n + Math.max(0, x.sets.length - (live.done[x.key]?.length ?? 0)), 0) : 0;
  return {
    live, start, finish, held, paused, done, move: m, resting: live?.phase === 'rest', setsLeft, now: moment,
    /** "12:04" since the start, without pauses. */ elapsed: live ? clock(moment - live.startedAt) : '0:00',
    rest: { left, words: clock(left + 999), /** From 1 down to 0. */ share: live ? Math.min(1, left / (live.restFor * 1000)) : 0, more: (seconds = 30) => set((f) => moreRest(f, seconds)), skip: () => set(endRest) },
    draft, change, timed: draft.secs !== undefined, loaded: draft.load !== null || !!m?.find,
    lessReps: () => change({ reps: Math.max(1, (draft.reps ?? 1) - 1) }), moreReps: () => change({ reps: (draft.reps ?? 0) + 1 }),
    lessLoad: () => change({ load: Math.max(5, (draft.load ?? 5) - 5) }), moreLoad: () => change({ load: (draft.load ?? 0) + 5 }),
    lessTime: () => change({ secs: Math.max(5, goal - 5) }), moreTime: () => change({ secs: goal + 5 }),
    /** The timer for a held position. */ hold: { on: hold !== null, left: Math.max(0, goal - heldFor), start: () => setHold(Date.now()), stop: () => { change({ secs: Math.max(1, Math.min(heldFor, goal)) }); setHold(null); } },
    /** Saves the set in the draft. After the very last one it goes to the finish, unless `stay`. */
    log: (stay?: boolean) => { if (setsLeft === 1 && !stay) setEnding(true); set((f) => (anyOrder ? logAnyOrder : logSet)(f, Date.now())); },
    goTo: (i: number) => set((f) => goTo(f, i)),
    pause: () => set((f) => pause(f, Date.now())), resume: () => set((f) => resume(f, Date.now())),
  };
}
export type Training = ReturnType<typeof useTraining>;

/** How many full movements play before the cues take over, and how long a still picture leads when nothing moves. */
const PLAYS = 2, STILL = 5000, SETTLE = 350;
/** A new movement plays in full twice, then the cues lead and the person goes small. Tapping either one brings it forward. Later sets open on the cues. */
export function useTurns(id: string, moveKey: string, held: boolean) {
  const { s, set } = useForm(), { calm } = useLook(), seen = !!s.live?.seen.includes(moveKey), [big, setBig] = useState(!seen), [chosen, setChosen] = useState(false), last = useRef(0);
  const show = useCallback((person: boolean, byHand = true) => {
    if (byHand && Date.now() - last.current < SETTLE) return; last.current = Date.now();
    if (byHand) setChosen(true); setBig(person); if (!person) set((f) => markSeen(f, moveKey));
  }, [moveKey, set]);
  useEffect(() => {
    if (!big || chosen || held) return undefined;
    const timer = setTimeout(() => show(false, false), calm ? STILL : clipFor(id).durationMs * PLAYS + 400); return () => clearTimeout(timer);
  }, [big, calm, chosen, held, id, show]);
  return { /** The person leads; otherwise the cues do. */ person: big, showPerson: () => show(true), showCues: () => show(false) };
}
