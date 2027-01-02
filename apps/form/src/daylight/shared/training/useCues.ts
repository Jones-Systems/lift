// The cues of a movement, one at a time, for a rest: each stays long enough to read twice, then the next one comes.
import { useEffect, useState } from 'react';
import { cuesFor } from '../../../whole/core/facts';
import { useForm } from '../../../whole/core/store';
import { useShowing } from '../../../whole/place';
import { a } from './tokens';

export function useCues(id: string) {
  const { s } = useForm(), showing = useShowing(), list = cuesFor(s, id).filter((c) => !c.hidden).map((c) => c.text), [at, setAt] = useState(0), many = list.length, [by, setBy] = useState(0);
  useEffect(() => setAt(0), [id]);
  useEffect(() => { if (!showing || many < 2) return undefined; const timer = setInterval(() => setAt((n) => (n + 1) % many), a.turn); return () => clearInterval(timer); }, [by, many, showing, id]);
  return { list, at: many ? at % many : 0, text: many ? list[at % many] : undefined, /** By hand, and the next one waits its full turn. */ pick: (i: number) => { setAt(i); setBy((n) => n + 1); } };
}
