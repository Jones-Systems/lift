// What is about to begin, all of it, before anything does. Start always comes through here.
import { View } from 'react-native';
import { quickMove } from '../../whole/areas/snacks/week';
import { countSets, nameOf, plural, sayMove } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { whyNot } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import type { Facts, Params, PlannedMove } from '../../whole/core/types';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { muscles, type Muscle } from '../../movements';
import { Inside, Line, Pill, Pills, useTone } from './parts';
import { at } from './tokens';
import { chaptersOf, checkFor, due, keep, reasonById, shortFor, toBegin, type Chapter, type Reason } from './why';

type Going = { id: string | null; name: string; minutes: number; moves: PlannedMove[]; snack?: boolean; only: string | null };
function going(f: Facts, p: Params): Going | null {
  if (p.reason) { const r = reasonById(f, p.reason), x = r && shortFor(f, r); return x ? { ...x, only: r.id } : null; }
  if (p.move) return { id: null, name: `Two sets for your ${(muscles[p.part as Muscle]?.short ?? 'body').toLowerCase()}`, minutes: 4, moves: [{ ...quickMove(f, p.move), key: `go-0-${p.move}` }], snack: true, only: null };
  const w = f.workouts.find((x) => x.id === p.id); return w ? { ...w, moves: toBegin(f, w), only: null } : null;
}
export function Ready({ p }: { p: Params }) {
  const { s, set, go, back, change } = useForm(), { start } = useWorkout(), styles = useStyles(), w = going(s, p);
  if (!w || s.profile.onHold) return <Inside><Txt>{s.profile.onHold ? 'Your workouts are on hold until someone has looked at what you told us about.' : 'There is nothing here to start.'}</Txt></Inside>;
  const chapters = w.only ? [{ key: w.only, reason: reasonById(s, w.only) ?? null, moves: w.moves }] : chaptersOf(s, w.moves), ask = w.id && !p.move ? due(s) : null, begin = () => { set((f) => keep(f, { heard: [], only: w.only })); start({ id: w.id, name: w.name, moves: w.moves, snack: w.snack }); }, other = s.workouts.find((x) => x.id === w.id)?.date;
  return <Inside testID="ready" foot={<Button testID="begin" label="Begin" onPress={begin} />}>
    <View><Txt role="button">{w.name}</Txt><Txt tone="soft" digits>{`${w.minutes} min, ${plural(w.moves.length, 'movement')}, ${plural(countSets(w.moves), 'set')}${other && other !== TODAY ? '. Planned for another day' : ''}`}</Txt></View>
    <View style={styles.list}>{chapters.map((c) => <Slab key={c.key} c={c} />)}</View>
    {ask ? <View testID="check-offer"><Line title={`First, a quick check-in for ${ask.about}?`} sub={`${checkFor(s, ask).name}. It has been a few weeks.`} last /><Pills><Pill testID="check-do" label="Do it first" onPress={() => go('check-in', { reason: ask.id, then: w.id! })} /><Pill testID="check-skip" label="Not today" onPress={() => change('No check-in today.', (f) => keep(f, { later: TODAY }))} /></Pills></View> : null}
    {w.id ? <Pills><Pill testID="ready-change" icon="pencil" label="Change something" onPress={() => { back(); go('day', { id: w.id! }); }} /></Pills> : null}
  </Inside>;
}
/** One chapter: its reason, then its movements. */
export function Slab({ c, done }: { c: Chapter; done?: boolean }) {
  const { s } = useForm(), styles = useStyles(), tone = useTone(c.reason);
  return <View style={[styles.slab, { backgroundColor: c.reason ? tone : undefined }, !c.reason && styles.plain]}><Txt role="bodyStrong">{heading(c.reason)}</Txt>{c.moves.map((m) => { const not = done ? null : whyNot(s, m.id); return <View key={m.key}><Txt>{nameOf(m.id)}</Txt><Txt role="meta" tone="soft" digits>{not ? `${not}. You can swap it.` : sayMove(m, s.profile.units)}</Txt></View>; })}</View>;
}
export const heading = (r: Reason | null) => (r ? `For ${r.about}` : 'For all the rest of you');
const useStyles = makeStyles(({ c }) => ({ list: { gap: space.s8 }, slab: { ...at.slab, paddingVertical: space.s12, gap: space.s8 }, plain: { backgroundColor: c.quiet } }));
