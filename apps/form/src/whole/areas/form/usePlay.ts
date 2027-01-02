// Plays one rep. It stops by itself at each moment that matters, long enough to read what is shown there, and then goes on.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Run } from './Film';
import { momentAt, type MomentId, type Rep } from './judge';
import { times } from './tokens';

export function usePlay(reps: readonly Rep[], first: { rep: number; at: MomentId }, auto: boolean) {
  const frameOf = useCallback((i: number, at: MomentId) => reps[i].moments.find((m) => m.id === at)!.frame, [reps]);
  const [i, setI] = useState(first.rep), rep = reps[i], [frame, setFrame] = useState(() => (auto ? reps[first.rep].from : frameOf(first.rep, first.at))), [run, setRun] = useState<Run | null>(null), [held, setHeld] = useState(false), ended = useRef<MomentId>(first.at), now = useRef({ rep, frame, run }); now.current = { rep, frame, run };
  const playing = !!run || held, moment = momentAt(rep, frame), still = !run && rep.moments.some((m) => m.frame === frame);
  const on = useCallback((from: number) => { const { rep: r } = now.current, stop = r.moments.find((m) => m.frame > from); setHeld(false); setRun({ from, to: stop?.frame ?? r.to }); }, []);
  const stop = useCallback(() => { setRun(null); setHeld(false); }, []);
  // Starts once by itself, unless less motion is asked for.
  const begun = useRef(!auto); useEffect(() => { if (begun.current) return; begun.current = true; on(now.current.rep.from); }, [on]);
  useEffect(() => { if (!held) return undefined; const timer = setTimeout(() => on(now.current.frame), times.hold[momentAt(now.current.rep, now.current.frame).id]); return () => clearTimeout(timer); }, [held, frame, on]);
  const end = useCallback(() => {
    const { rep: r, run: was } = now.current; if (!was) return; setRun(null);
    if (was.to >= r.to) { setHeld(false); setFrame(r.moments.find((m) => m.id === ended.current)!.frame); } else { setFrame(was.to); setHeld(true); }
  }, []);
  return {
    i, rep, frame, run, playing, moment, held: still ? moment : null, onFrame: setFrame, onEnd: end, stop,
    play: () => on(frame >= rep.moments[2].frame || still ? rep.from : frame),
    /** Straight to one moment of one rep. */ see: (n: number, at: MomentId) => { stop(); ended.current = at; setI(n); setFrame(frameOf(n, at)); },
    drag: (to: number) => { stop(); setFrame(Math.round(Math.min(rep.to, Math.max(rep.from, to)))); },
  };
}
