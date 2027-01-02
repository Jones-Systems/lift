// Before a workout: the whole of it on one page, in order, with every set and weight, what to have ready and what to be gentle with.
// Then Begin. Like the program you are handed before something starts.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { edit, swapsFor, workAround } from '../../whole/areas/today/changes';
import { helpFor, soreNames } from '../../whole/core/care';
import { longDay, TODAY } from '../../whole/core/dates';
import { countSets, lastTime, nameOf, nextWorkout, plural, sayAmount, sayLoad, todays, totalLifted } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, SetGoal } from '../../whole/core/types';
import { IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { lifeOf, sayLives } from '../shared/training/life';
import { Act, Enter, Leaf, Link, Links, Rule, Serif, sides } from './parts';
import { k, line } from './tokens';
import { Length, useSwap } from './Tune';

const things: Record<string, string> = { bench: 'a bench', chair: 'a sturdy chair', wall: 'a clear wall', step: 'a low step' };
const list = (x: readonly string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x.at(-1)}`), cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** "A bench. Dumbbells of 25 and 30 lb, two of the 25" */
export function toHave(moves: readonly PlannedMove[], units: 'lb' | 'kg') {
  const gear = [...new Set(moves.flatMap((m) => movementById[m.id]?.gear ?? []))], loadsOf = (list: readonly PlannedMove[]) => [...new Set(list.flatMap((m) => m.sets.map((x) => x.load ?? 0)))].filter(Boolean).sort((a, b) => a - b), say = (n: number) => sayLoad({ load: n }, '', units).split(' ')[0];
  const loads = loadsOf(moves), pairs = loadsOf(moves.filter((m) => /each/i.test(movementById[m.id]?.loadLabel ?? ''))), other = gear.filter((g) => g !== 'dumbbells').map((g) => things[g]).filter(Boolean);
  const bells = loads.length > 1 ? `dumbbells of ${list(loads.map(say))} ${units}${pairs.length === loads.length ? ', two of each' : pairs.length ? `, two of the ${list(pairs.map(say))}` : ''}` : loads.length ? `${pairs.length ? 'two' : 'a'} ${say(loads[0])} ${units} ${pairs.length ? 'dumbbells' : 'dumbbell'}` : gear.includes('dumbbells') ? 'a dumbbell you can hold with ease' : '';
  return [cap(list(other)), cap(bells)].filter(Boolean).join('. ') || 'Nothing but some space';
}
/** Sets that are alike are said once: "1 set  10 reps  25 lb", "2 sets  8 reps  30 lb". */
function alike(sets: readonly SetGoal[]) { const out: { from: number; to: number; set: SetGoal }[] = []; sets.forEach((x, i) => { const last = out.at(-1); if (last && last.set.reps === x.reps && last.set.secs === x.secs && last.set.load === x.load) last.to = i; else out.push({ from: i, to: i, set: x }); }); return out; }
export function Ready({ p }: { p: Params }) {
  const { s, go, back, home, change } = useForm(), { start } = useWorkout(), swap = useSwap(), styles = useStyles(), { roomy, narrow, short } = useLook(), w = s.workouts.find((x) => x.id === p.id) ?? [todays(s), nextWorkout(s)].find((x) => x && !x.done), [open, setOpen] = useState<string | null>(null), units = s.profile.units;
  if (!w || w.done || s.profile.onHold) return <Leaf testID="ready" title={s.profile.onHold ? 'See a doctor first' : w?.done ? 'Done already' : 'Nothing is planned'} footer={<Act testID="ready-next" label={s.profile.onHold ? 'What to do' : 'Open the plan'} onPress={() => (s.profile.onHold ? go('safety') : home('plan'))} />}><Txt>{s.profile.onHold ? 'One of your health answers means it is safest to ask before you start. Your plan waits for you.' : w?.done ? 'This one is finished. Your next workout is in Plan.' : 'Choose your days in Plan, or ask Coach for a workout.'}</Txt></Leaf>;
  const life = lifeOf(s, w), sore = soreNames(s), help = w.moves.map((m) => helpFor(s, m.id)).filter(Boolean) as string[], swaps = swapsFor(s, w), care = [...sore.map((x) => cap(x)), ...help].slice(0, 3), lb = totalLifted(w.moves);
  // On a small phone, or with large letters, the movements come first.
  const first = short || roomy, about = <View style={styles.top}><View style={styles.facts}>{life ? <Txt role="bodyStrong" tone="action" testID="life">{short ? life.title : `${life.title}. ${sayLives(life)}.`}</Txt> : null}<Fact name="Have ready">{toHave(w.moves, units)}</Fact>{care.length ? <Fact name="Be gentle with" care>{[sore.length ? cap(list(sore)) : '', ...help].filter(Boolean).join('. ')}</Fact> : null}{lb && !short ? <Fact name="All together">{`${lb.toLocaleString('en-US')} lb`}</Fact> : null}</View>
    {swaps.length ? <View style={styles.note}><Txt tone="care">{`${list(swaps.map((x) => nameOf(x.m.id)))} may not suit you now.`}</Txt><Link testID="ready-change" tone="care" label={swaps.some((x) => x.to) ? `Use ${list([...new Set(swaps.flatMap((x) => (x.to ? [nameOf(x.to).toLowerCase()] : [])))])}` : 'Leave it out'} onPress={() => change(`${w.name} suits you again.`, (f) => edit(f, w.id, (x) => workAround(x, w.id)))} /></View> : null}</View>;
  return <Leaf testID="ready" title={w.name} kicker={roomy ? undefined : [w.date === TODAY ? '' : longDay(w.date), `${w.minutes} minutes`, plural(w.moves.length, 'movement'), plural(countSets(w.moves), 'set')].filter(Boolean).join(', ')} footer={<Act testID="begin" label={w.date === TODAY ? 'Begin' : 'Begin now'} onPress={() => { back(); start(w); }} />}>
    <Length w={w} now />{first ? null : about}
    <View style={styles.list}><Rule ink />{w.moves.map((m, i) => { const last = lastTime(s, m.id), on = open === m.key; return <View key={m.key}>{i ? <Rule /> : null}<Enter key={m.id} from={k.slide}><Tap testID={`ready-${m.id}`} label={`${i + 1}. ${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`} open={on} hint="Shows your last time" onPress={() => setOpen(on ? null : m.key)} style={styles.item}>{roomy && narrow ? null : <Pic id={m.id} box={k.picMid} playing={on} plain />}
      <View style={styles.grow}><Serif as="day" style={styles.name}>{nameOf(m.id)}</Serif>
        {alike(m.sets).map((x) => <View key={x.from} style={styles.set}><Txt role="meta" tone="soft" digits style={roomy ? undefined : styles.setName}>{plural(x.to - x.from + 1, 'set')}</Txt><Txt digits style={roomy ? undefined : styles.amount}>{sides(m.id) ? sayAmount(x.set).replace(/ reps?$/, '') + (narrow ? ' a side' : ' each side') : sayAmount(x.set)}</Txt><Txt digits>{sayLoad(x.set, m.id, units)}</Txt></View>)}
        {m.find ? <Txt role="meta" tone="soft">We find the weight together</Txt> : null}</View></Tap><View style={styles.swap}><IconButton bare icon="repeat" label={`Swap ${nameOf(m.id)} for another`} testID={`swap-${m.id}`} onPress={() => swap(w, m)} /></View></Enter>
      {on ? <View style={styles.open}><Txt role="meta" tone="soft">{last ? `Last time: ${last.sets.map((x) => [x.secs ?? x.reps, x.load ? sayLoad(x, m.id, units) : ''].filter(Boolean).join(' at ')).join(', ')}` : 'This is your first time'}</Txt><Link testID={`ready-how-${m.id}`} label="How to do it" onPress={() => go('movement', { id: m.id })} /></View> : null}</View>; })}<Rule ink /></View>{first ? about : null}
    <Links><Link testID="ready-edit" label="Change something first" onPress={() => go('day', { id: w.id })} /></Links></Leaf>;
}
function Fact({ name, children, care }: { name: string; children: string; care?: boolean }) { const styles = useStyles(), { roomy } = useLook(); return <View style={[styles.fact, roomy && styles.factTall]}><Txt role="meta" tone={care ? 'care' : 'soft'} style={roomy ? undefined : styles.factName}>{name}</Txt><Txt style={styles.grow}>{children}</Txt></View>; }
const useStyles = makeStyles(({ c, short }) => ({
  grow: { flexGrow: 1, flexShrink: 1, minWidth: 0 }, top: { gap: space.s12 }, list: { marginTop: short ? -space.s16 : -space.s12 }, facts: { gap: space.s8 }, fact: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s12 }, factTall: { flexDirection: 'column', gap: 0 }, factName: { width: k.factName, flexShrink: 0 },
  note: { borderLeftWidth: line.heavy, borderLeftColor: c.care, paddingLeft: space.s12 }, item: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, name: { paddingBottom: space.s4, paddingRight: k.small + space.s12 }, swap: { position: 'absolute', right: 0, top: 0 }, set: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, columnGap: space.s8 }, setName: { width: k.setName }, amount: { flex: 1, minWidth: 0 }, open: { paddingBottom: space.s8 },
}));
