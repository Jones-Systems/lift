// The end of a workout. The light goes to full sun, the marks fill one set at a time while the pounds add up, and the person goes
// back through everything you did.
import { useEffect, useMemo, useState } from 'react';
import { clipFor } from '../../movements/figure/clips';
import { longDay, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, heaviest, lifted, nameOf, nextWorkout, plural, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { Button, Buttons, Txt } from '../../whole/kit';
import { useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { Board, Part } from './Board';
import { Lineup, SetTable, Words } from './parts';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const, STEP = 210;
export function Finish(_: { p: Params }) {
  const { s, set, home, go } = useForm(), { calm, short, roomy } = useLook(), tight = short && roomy, showing = useShowing(), done = s.sessions[0], moves = useMemo(() => done?.moves ?? [], [done]), sets = countSets(moves), [filled, setFilled] = useState(1), [at, setAt] = useState(0), [mine, setMine] = useState(false), m = moves[at], shown = calm ? sets : Math.min(filled, sets);
  useEffect(() => { if (calm || filled >= sets) return undefined; const timer = setTimeout(() => setFilled((n) => n + 1), STEP); return () => clearTimeout(timer); }, [calm, filled, sets]);
  // Each movement once, then round again, until someone picks one.
  useEffect(() => { if (calm || mine || !showing || !m || moves.length < 2) return undefined; const timer = setTimeout(() => setAt((n) => (n + 1) % moves.length), clipFor(m.id).durationMs + 300); return () => clearTimeout(timer); }, [calm, m, mine, moves.length, showing]);
  if (!done || !m) return <Board testID="finish" title="No workout to show" foot={<Button testID="to-now" label="Go to Now" onPress={() => home('today')} />} scene={{ id: 'calf-raise', pose: 'stands', title: 'Your first one will show here' }} />;
  const flat = moves.flatMap((x) => x.sets.map((y) => lifted(y, x.id))), total = flat.reduce((a, b) => a + b, 0), soFar = flat.slice(0, shown).reduce((a, b) => a + b, 0), best = heaviest(moves), planned = s.workouts.filter((w) => weekOf(TODAY).includes(w.date)), did = planned.filter((w) => w.done).length, next = nextWorkout(s), choose = (i: number) => { setMine(true); setAt(i); };
  const share = <Button fill={!tight} kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: done.id })} />;
  return <Board testID="finish" title={`You did it${s.profile.name ? `, ${s.profile.name}` : ''}`} line={`${plural(sets, 'set')} in ${plural(done.minutes, 'minute')}`}
    scene={{ id: m.id, number: true, title: soFar ? `${soFar.toLocaleString('en-US')} lb` : plural(shown, 'set'), line: soFar ? 'lifted today' : 'done today', warm: shown / Math.max(1, sets) }} acts={{ walk: moves.length > 1 ? (by) => choose((at + by + moves.length) % moves.length) : undefined }}
    marks={{ counts: moves.map((x) => x.sets.length), filled: shown }}
    shelf={<Lineup label="What you did" ids={moves.map((x) => x.id)} at={at} onPick={choose} />}
    foot={tight ? <Button testID="finish-done" label="Done" onPress={() => home('today')} /> : <Buttons><Button fill testID="finish-done" label="Done" onPress={() => home('today')} />{share}</Buttons>}>
    <Part title="How did it feel?"><Words label="How did it feel?" testID="feel" options={feels} value={(done.feel ?? '') as 'easy'} onChange={(feel: NonNullable<Session['feel']>) => set((f) => ({ ...f, sessions: f.sessions.map((x) => (x.id === done.id ? { ...x, feel } : x)) }))} />
      {done.feel ? <Txt tone="soft">{done.feel === 'right' ? 'Good. Next time stays about the same.' : done.feel === 'easy' ? 'Coach can suggest a little more next time.' : 'Coach can suggest a little less next time.'}</Txt> : null}</Part>
    <Part title={nameOf(m.id)}><SetTable id={m.id} sets={m.sets} title="Today" />{best ? <Txt tone="soft">{`Heaviest today: ${nameOf(best.id)}, ${saySet(best.set, best.id, s.profile.units)}.`}</Txt> : null}</Part>
    <Part title={planned.length && did >= planned.length ? 'Your whole week is done' : `${did} of ${plural(planned.length, 'workout')} this week`}>{next ? <Txt>{`Next is ${next.name}, on ${longDay(next.date)}.`}</Txt> : null}<Button kind="quiet" testID="finish-view" label="See the whole workout" onPress={() => { home('progress'); go('session', { id: done.id }); }} />{tight ? share : null}</Part>
  </Board>;
}
