// A few easy movements before the first set, all on one page. Each is a round mark with how many; a tap fills it. Nothing here is logged or timed.
import { useState } from 'react';
import { View } from 'react-native';
import { warmMinutes, warmUpFor } from '../../whole/areas/workout/moves';
import { helpFor } from '../../whole/core/care';
import { cuesFor, nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { CueLine } from './Cues';
import { useGlance } from './glance';
import { Main, Next, Opens, Title } from './more';
import { Flat, Mark } from './parts';
import { gutter, sizes } from './tokens';

export function WarmUp() {
  const { s, home } = useForm(), { start } = useWorkout(), { floor } = useGlance(), styles = useStyles(), { narrow } = useLook(), today = todays(s), w = today && !today.done ? today : undefined, moves = s.live?.moves ?? w?.moves ?? nextWorkout(s)?.moves ?? [], [list] = useState(() => warmUpFor(s, moves)), [row, setRow] = useState<string | null>(list[0]?.id ?? null), [did, setDid] = useState<readonly string[]>([]), hold = s.profile.onHold;
  const tick = (id: string) => { const on = did.includes(id), next = on ? did.filter((x) => x !== id) : [...did, id]; setDid(next); if (!on) setRow(list.find((x) => !next.includes(x.id))?.id ?? null); }, done = did.length >= list.length && !!list.length;
  const go = s.live || hold || !w ? <Next testID="warm-next" label={s.live ? 'Go to your first set' : 'Back to Today'} onPress={() => home('today')} /> : <Next testID="warm-next" label={done || !list.length ? `Start ${w.name.toLowerCase()}` : 'Skip to the workout'} onPress={() => start(w)} />;
  return <Flat testID="warm-up" floor={floor} foot={go}><Main><Title sub={hold ? 'Your workouts are on hold. Look around for now.' : list.length ? `${plural(list.length, 'easy movement')}, about ${plural(warmMinutes(list), 'minute')}. Nothing here is logged.` : 'None of the usual warm-up movements suit you today. Walk around for a few minutes.'}>Warm up</Title>
    <View>{list.map((m) => { const on = did.includes(m.id), help = helpFor(s, m.id), steps = m.id === 'standing-march', open = row === m.id; return <Opens key={m.id} testID={`warm-${m.id}`} big title={nameOf(m.id)} sub={m.why} left={open ? undefined : <Pic id={m.id} box={narrow ? sizes.picSmall : sizes.pic} plain />} beside={<Mark testID={`warm-did-${m.id}`} n={m.reps} kind={on ? 'done' : 'plan'} label={`${m.reps} ${steps ? 'steps' : 'times'}${on ? ', done' : ''}. Tap when you’ve done them`} onPress={() => tick(m.id)} />} bare open={open} onPress={() => setRow(open ? null : m.id)}><><View style={styles.show}>{open ? <Person id={m.id} /> : null}</View><Txt role="bodyStrong">{`${m.reps} ${steps ? 'steps' : 'times'}, nice and slow`}</Txt>{help ? <Txt tone="care">{help}</Txt> : null}{cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 2).map((x) => <CueLine key={x.text} plain text={x.text} />)}</></Opens>; })}</View></Main></Flat>;
}
const useStyles = makeStyles(({ c, short }) => ({ show: { ...(short ? sizes.personShort : sizes.person), marginHorizontal: -gutter, backgroundColor: c.stage, marginBottom: space.s4 } }));
