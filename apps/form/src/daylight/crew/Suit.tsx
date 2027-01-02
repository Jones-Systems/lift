// What in the plan does not suit someone now, what would take its place, and why. Nobody starts a workout holding something they said they cannot do.
import { View } from 'react-native';
import { answerFor } from '../../whole/core/care';
import { nameOf, plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Workout } from '../../whole/core/types';
import { Icon, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { keepAnyway, swapsFor, unfit, workAround } from '../../whole/areas/today/changes';
import { Link, Links } from './parts';
import { Aside } from './pieces';
import { box, fade } from './tokens';

const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
/** Only what someone cannot do is swapped by itself. What they would rather skip waits for their word. */
function ready(f: Facts, w: Workout): Workout {
  const rather = unfit(f, w).filter((m) => answerFor(f, m.id).is === 'rather').map((m) => m.id); return workAround(keepAnyway(f, rather), w.id).workouts.find((x) => x.id === w.id) ?? w;
}
/** Start, with anything they cannot do already swapped. */
export function useStart() {
  const { s, set } = useForm(), { start } = useWorkout();
  return (w: Workout) => { const fit = ready(s, w); if (fit.moves !== w.moves && unfit(s, w).length) set((f) => ({ ...f, workouts: f.workouts.map((x) => (x.id === w.id ? fit : x)) })); start(fit); };
}
/** One workout, or every one still to come. */
export function Suit({ of }: { of: readonly Workout[] }) {
  const { s, go, change } = useForm(), styles = useStyles(), { roomy } = useLook(), all = of.filter((w) => !w.done).flatMap((w) => swapsFor(s, w).map((x) => ({ ...x, w }))), list = all.filter((x, i) => all.findIndex((y) => y.m.id === x.m.id) === i); if (!list.length) return null;
  const many = list.length > 1, rather = list.filter((x) => answerFor(s, x.m.id).is === 'rather'), one = of.length === 1, stuck = one && of[0].moves.length === 1 && !list[0].to;
  return <Aside testID="suit" title={`${plural(list.length, 'movement')} ${many ? "don't" : "doesn't"} suit you now`}>
    <View style={styles.list}>{list.slice(0, 4).map(({ m, why, to }) => <View key={m.key} testID={`suit-${m.id}`} accessible accessibilityLabel={`${nameOf(m.id)}. ${why}. ${to ? `${nameOf(to)} takes its place` : 'It is left out'}`} style={styles.row}>
      {roomy ? null : <><View style={styles.was}><Pic id={m.id} box={box.pic} plain playing={false} /></View>{to ? <><Icon name="arrow-right" tone="care" /><Pic id={to} box={box.pic} plain playing={false} /></> : null}</>}
      <View style={styles.words}><Txt role="bodyStrong">{to ? nameOf(to) : `Without ${low(nameOf(m.id))}`}</Txt><Txt role="meta">{`${to ? `Instead of ${low(nameOf(m.id))}. ` : ''}${why.replace(/’/g, "'")}.`}</Txt></View></View>)}{list.length > 4 ? <Txt role="meta">{`And ${list.length - 4} more, on the days ahead.`}</Txt> : null}</View>
    <Links>{stuck ? <Link testID="suit-pick" label="Choose another" onPress={() => go('add-move', { id: of[0].id, key: list[0].m.key })} /> : <Link testID="suit-swap" label={many ? 'Swap them' : list[0].to ? 'Swap it' : 'Leave it out'} onPress={() => change(one ? `${of[0].name} suits you now.` : 'Your plan suits you now.', (f) => of.filter((w) => !w.done).reduce((x, w) => workAround(x, w.id), f))} />}
      {rather.length ? <Link testID="suit-keep" tone="soft" label={many && rather.length === 1 ? `Keep ${low(nameOf(rather[0].m.id))}` : rather.length < list.length ? `Keep ${rather.length} of them` : many ? 'Keep them' : 'Keep it'} onPress={() => change(`${rather.length > 1 ? 'They stay' : `${nameOf(rather[0].m.id)} stays`} in your plan.`, (f) => keepAnyway(f, rather.map((x) => x.m.id)))} /> : null}</Links>
  </Aside>;
}
const useStyles = makeStyles(() => ({ list: { gap: space.s12 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, was: { opacity: fade.out }, words: { flex: 1, minWidth: 0 } }));
