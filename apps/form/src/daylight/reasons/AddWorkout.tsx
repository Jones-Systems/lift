// A workout on a free day, made from what it should be for. The movements stand right there and change as the choice does.
import { useState } from 'react';
import { View } from 'react-native';
import { canGo, place, sayShifts, shiftsFor } from '../../whole/areas/today/changes';
import { helpFor } from '../../whole/core/care';
import { addDays, longDay, TODAY } from '../../whole/core/dates';
import { carryLoad, countSets, plannedFrom, plural, sayMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove } from '../../whole/core/types';
import { Button, Txt } from '../../whole/kit';
import { space } from '../../whole/look';
import { Inside, Line, MoveLine, Pill, Pills } from './parts';
import { andList, inOrder, mainFor, options, reasonsOf, type Reason } from './why';

/** Two or three movements for each reason, never the same one twice, and nothing they can’t do. */
function made(f: Facts, reasons: readonly Reason[]): PlannedMove[] {
  const each = reasons.length > 2 ? 2 : reasons.length === 2 ? 2 : 4, taken: string[] = [];
  for (const r of reasons) for (const m of options(f, r, taken).filter((x) => mainFor(f, x.id)?.id === r.id).slice(0, each)) taken.push(m.id);
  return inOrder(f, taken.map((id) => carryLoad(f, plannedFrom(id))));
}
const word = (d: string) => (d === TODAY ? 'today' : longDay(d));
export function AddWorkout({ p }: { p: Params }) {
  const { s, back, change, go } = useForm(), free = Array.from({ length: 7 }, (_, i) => addDays(TODAY, i)).filter((d) => !s.workouts.some((w) => w.date === d)), [day, setDay] = useState(p.date && free.includes(p.date) ? p.date : free[0]), reasons = reasonsOf(s), [out, setOut] = useState<string[]>([]), chosen = reasons.filter((r) => !out.includes(r.id));
  if (s.profile.onHold) return <Inside><Txt>Your workouts are on hold until someone has looked at what you told us about.</Txt></Inside>;
  if (!day) return <Inside><Txt>Every day this week has a workout already.</Txt><Button kind="quiet" label="See your plan" onPress={() => go('plan')} /></Inside>;
  if (!reasons.length) return <Inside><Txt>Choose what you want to be able to do first. The workout comes from that.</Txt><Button label="Choose" onPress={() => go('reasons')} /></Inside>;
  const moves = made(s, chosen), minutes = Math.max(10, Math.round((countSets(moves) * 2.5) / 5) * 5), move = s.workouts.filter((w) => !w.done && w.date > TODAY && canGo(s, w.id, day)).sort((a, b) => a.date.localeCompare(b.date))[0], name = chosen.length === reasons.length ? 'All your reasons' : `For ${andList(chosen.map((r) => r.about))}`;
  const save = () => { back(); change(`${name} is in ${word(day)}.`, (f) => ({ ...f, workouts: [...f.workouts, { id: `own-${day}`, name, date: day, minutes, moves }] })); };
  return <Inside testID="add-workout" foot={<Button testID="add-it" label={moves.length ? `Put it on ${day === TODAY ? 'today' : longDay(day)}` : 'Choose what it is for'} disabled={!moves.length} onPress={save} />}>
    <Pills>{free.slice(0, 4).map((d) => <Pill key={d} role="radio" testID={`free-${d}`} label={d === TODAY ? 'Today' : longDay(d)} on={d === day} onPress={() => setDay(d)} />)}</Pills>
    <View style={{ gap: space.s8 }}><Txt role="bodyStrong">What should it be for?</Txt><Pills>{reasons.map((r) => { const on = chosen.includes(r); return <Pill key={r.id} testID={`make-${r.id}`} icon={on ? 'check' : undefined} label={r.own ? r.title : r.about[0].toUpperCase() + r.about.slice(1)} on={on} onPress={() => setOut(on ? [...out, r.id] : out.filter((x) => x !== r.id))} />; })}</Pills></View>
    {moves.length ? <View><Txt role="meta" tone="soft" digits>{`About ${minutes} min, ${plural(moves.length, 'movement')}`}</Txt>{moves.map((m, i) => <MoveLine key={m.key} id={m.id} sub={[sayMove(m, s.profile.units), helpFor(s, m.id)].filter(Boolean).join('. ')} last={i === moves.length - 1} />)}</View> : null}
    {move ? <Line testID={`bring-${move.id}`} title={`Or move ${move.name} here`} sub={`From ${longDay(move.date)}`} last onPress={() => { const shifts = shiftsFor(s, move.id, day); back(); change(sayShifts(shifts), (f) => place(f, shifts)); }} /> : null}
  </Inside>;
}
