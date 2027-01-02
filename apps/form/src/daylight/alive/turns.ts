// Who leads in the workout: the person, large, or the cues. Each new movement starts large, plays twice and then makes room for the
// cues, and the same person stays on the page the whole time.
import { useCallback, useEffect, useRef, useState } from 'react';
import { clipFor } from '../../movements/figure/clips';
import { markSeen } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { useLook } from '../../whole/look';

const PLAYS = 2, STILL = 5000, SETTLE = 350, SPARE = 400;
export function useTurns(id: string, key: string, held: boolean) {
  const { s, set } = useForm(), { calm } = useLook(), seen = !!s.live?.seen.includes(key), [now, setNow] = useState({ key, large: !seen, chosen: false }), last = useRef(0);
  const turn = now.key === key ? now : { key, large: !seen, chosen: false };
  const show = useCallback((large: boolean, byHand = true) => { if (byHand && Date.now() - last.current < SETTLE) return; last.current = Date.now(); setNow((was) => ({ key, large, chosen: byHand || (was.key === key && was.chosen) })); if (!large) set((f) => markSeen(f, key)); }, [key, set]);
  const { large, chosen } = turn;
  useEffect(() => { if (!large || chosen || held) return undefined; const timer = setTimeout(() => show(false, false), calm ? STILL : clipFor(id).durationMs * PLAYS + SPARE); return () => clearTimeout(timer); }, [calm, chosen, held, id, large, show]);
  return { person: large, showPerson: () => show(true), showCues: () => show(false) };
}
