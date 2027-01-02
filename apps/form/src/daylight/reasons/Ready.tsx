// What is about to begin, all of it, before anything does. Start always comes through here.
import { useState } from 'react';
import { View } from 'react-native';
import { quickMove } from '../../whole/areas/snacks/week';
import { warmMinutes, warmUpFor } from '../../whole/areas/workout/moves';
import { countSets, nameOf, plural, sayMove } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { whyNot } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import type { Facts, Params, PlannedMove } from '../../whole/core/types';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { muscles, type Muscle } from '../../movements';
import { Inside, Pill, Pills } from './parts';
import { Band } from './Pile';
import { at, gutter } from './tokens';
import { chaptersOf, checkFor, due, keep, reasonById, shortFor, toBegin, type Chapter, type Reason } from './why';

type Going = { id: string | null; name: string; minutes: number; moves: PlannedMove[]; snack?: boolean; only: string | null };
function going(f: Facts, p: Params): Going | null {
  if (p.reason) { const r = reasonById(f, p.reason), x = r && shortFor(f, r); return x ? { ...x, only: r.id } : null; }
  if (p.move) return { id: null, name: `Two sets for your ${(muscles[p.part as Muscle]?.short ?? 'body').toLowerCase()}`, minutes: 4, moves: [{ ...quickMove(f, p.move), key: `go-0-${p.move}` }], snack: true, only: null };
  const w = f.workouts.find((x) => x.id === p.id); return w ? { ...w, moves: toBegin(f, w), only: null } : null;
}
export function Ready({ p }: { p: Params }) {
  const { s, set, go, back } = useForm(), { start } = useWorkout(), styles = useStyles(), w = going(s, p), [easy, setEasy] = useState(false);
  if (!w || s.profile.onHold) return <Inside><Txt>{s.profile.onHold ? 'Your workouts are on hold until someone has looked at what you told us about.' : 'There is nothing here to start.'}</Txt></Inside>;
  const chapters = w.only ? [{ key: w.only, reason: reasonById(s, w.only) ?? null, moves: w.moves }] : chaptersOf(s, w.moves), ask = w.id && !p.move ? due(s) : null, warm = w.snack || p.move ? [] : warmUpFor(s, w.moves), begin = () => { set((f) => keep(f, { only: w.only, ...(ask && { later: TODAY }) })); start({ id: w.id, name: w.name, moves: w.moves, snack: w.snack }); if (easy) go('warm-up'); }, other = s.workouts.find((x) => x.id === w.id)?.date;
  return <Inside testID="ready" flush foot={<Button testID="begin" label="Begin" onPress={begin} />}>
    <View style={styles.lead}><Txt role="button">{w.name}</Txt><Txt tone="soft" digits>{`${w.minutes} min, ${plural(w.moves.length, 'movement')}, ${plural(countSets(w.moves), 'set')}${other && other !== TODAY ? '. Planned for another day' : ''}`}</Txt>
      {w.id ? <Pills style={styles.change}><Pill testID="ready-change" icon="pencil" label="Change something" onPress={() => { back(); go('day', { id: w.id! }); }} />{warm.length ? <Pill testID="begin-warm" icon={easy ? 'check' : 'plus'} label={`Easy start, ${warmMinutes(warm)} min`} spoken={`Begin with an easy ${warmMinutes(warm)} minutes`} on={easy} onPress={() => setEasy(!easy)} /> : null}</Pills> : null}</View>
    {chapters.map((c) => <Coming key={c.key} c={c} />)}
    {ask ? <Band testID="check-offer" title={`First, a check-in for ${ask.about}?`} sub={`${checkFor(s, ask).name}. About a minute. Or just begin.`}><Pills><Pill testID="check-do" label="Do the check-in" spoken={`Do a check-in for ${ask.about} first`} onPress={() => go('check-in', { reason: ask.id, then: w.id! })} /></Pills></Band> : null}
  </Inside>;
}
/** One reason as a band: who it is for, then its movements. */
function Coming({ c }: { c: Chapter }) {
  const { s } = useForm();
  return <Band tone={c.reason ? c.reason.tone : 'sand'} title={heading(c.reason)} move={c.moves[0].id} beside>{c.moves.map((m) => { const not = whyNot(s, m.id); return <View key={m.key}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt digits>{not ? `${not}. You can swap it.` : sayMove(m, s.profile.units)}</Txt></View>; })}</Band>;
}
export const heading = (r: Reason | null) => (r ? `For ${r.about}` : 'For all the rest of you');
const useStyles = makeStyles(() => ({ lead: { paddingHorizontal: gutter, paddingBottom: at.over + space.s16 }, change: { paddingTop: space.s12 } }));
