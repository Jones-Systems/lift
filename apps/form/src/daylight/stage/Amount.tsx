// One number, large on the stage and typed, said or stepped on the panel. The same page for a weight, reps or seconds, and the
// few easy movements before a first set.
import { useState } from 'react';
import { View } from 'react-native';
import { helpFor } from '../../whole/core/care';
import { cuesFor, lastTime, nameOf, sayAmount, sayLoad, setDraft } from '../../whole/core/facts';
import { longDay, shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { warmUpFor } from '../../whole/areas/workout/moves';
import { Button, Txt } from '../../whole/kit';
import { Say } from './bits';
import { Board, Part } from './Board';
import { Dial, Lineup, SetTable } from './parts';

const NONE = { id: 'calf-raise', pose: 'stands' as const, title: 'Ready when you are' };
function Amount({ what }: { what: 'load' | 'reps' | 'secs' }) {
  const { s, set, back } = useForm(), live = s.live, m = live?.moves[live.at], [typed, setTyped] = useState('');
  if (!live || !m) return <Board testID="amount" start="half" title="No workout is open" scene={NONE} foot={<Button label="Go back" onPress={back} />} />;
  const { units } = s.profile, d = live.draft, kg = what === 'load' && units === 'kg', step = what === 'reps' ? 1 : 5, now = (what === 'load' ? d.load : d[what]) ?? 0, shown = kg ? Math.round(now / 2.205) : now, put = (n: number) => set((f) => setDraft(f, { [what]: Math.max(what === 'reps' ? 1 : 5, Math.min(what === 'load' ? 500 : 600, n)) }));
  const last = lastTime(s, m.id), say = what === 'load' ? sayLoad(d, m.id, units) || 'Pick a weight' : sayAmount(d), unit = what === 'load' ? units : what === 'reps' ? 'reps' : 'seconds';
  return <Board testID="amount" start="half" levels={['half', 'full']} title={what === 'load' ? 'How heavy?' : what === 'reps' ? 'How many reps?' : 'How long?'} line={nameOf(m.id)} scene={{ id: m.id, number: true, title: say, line: `Set ${live.set + 1} of ${m.sets.length}` }} foot={<Button testID="amount-done" label={now ? 'Use it' : 'Go back'} onPress={back} />}>
    <Dial testID="amount-by" label={unit} unit={unit} value={now ? `${shown}` : 'Pick'} lessOff={now <= step} less={() => { setTyped(''); put(now - step); }} more={() => { setTyped(''); put(now + step); }} />
    <Say testID="amount-type" label="Or type it" numeric value={typed} sample={what === 'load' ? '30' : what === 'reps' ? '12' : '45'} onChange={(words) => { const n = Number(words.replace(/[^0-9.]/g, '')); setTyped(words); if (n) put(kg ? Math.round(n * 2.205) : n); }} />
    {last ? <Part title={`Last time, ${longDay(last.date)}, ${shortDate(last.date)}`}><SetTable id={m.id} sets={last.sets} title="You did" now={live.set} /></Part> : <Txt tone="soft">{what === 'load' ? 'Your first time. Pick one you could lift two or three more times at the end of the set.' : 'Your first time doing this one.'}</Txt>}
  </Board>;
}
export const Weight = () => <Amount what="load" />; export const Reps = () => <Amount what="reps" />; export const Seconds = () => <Amount what="secs" />;

/** A few easy movements first. Nothing here is logged or timed. */
export function WarmUp() {
  const { s, back } = useForm(), [list] = useState(() => warmUpFor(s, s.live?.moves ?? [])), [at, setAt] = useState(0), now = list[at], after = list[at + 1], first = s.live?.moves[s.live.at];
  if (!now || !first) return <Board testID="warm-up" title="Walk around for a few minutes" line="None of the usual warm-up movements suit you today." scene={{ ...NONE, title: 'Warm up' }} foot={<Button label="Back to your workout" onPress={back} />} />;
  return <Board testID="warm-up" levels={['low', 'half']} title={`${now.reps} ${now.id === 'standing-march' ? 'steps' : 'times'}, nice and slow`} line={helpFor(s, now.id) ?? now.why} scene={{ id: now.id, title: nameOf(now.id), line: `Warm up, ${at + 1} of ${list.length}` }} acts={{ walk: (by) => setAt((n) => Math.max(0, Math.min(list.length - 1, n + by))) }}
    shelf={list.length > 1 ? <Lineup testID="warm" label="Warm up" ids={list.map((x) => x.id)} at={at} onPick={setAt} done={(i) => i < at} /> : undefined}
    foot={<><Button testID="warm-next" label={after ? 'Next' : `Start ${nameOf(first.id).toLowerCase()}`} onPress={() => (after ? setAt(at + 1) : back())} />{after ? <Button kind="plain" testID="warm-skip" label="Skip the warm-up" onPress={back} /> : null}</>}>
    <View>{cuesFor(s, now.id).filter((x) => !x.hidden).slice(0, 2).map((x) => <Txt key={x.text} role="button">{x.text}</Txt>)}</View>
  </Board>;
}
