// A past workout as in “The person leads”, with what it gave each part of the body, and each part's name on its movements.
import { useState, type ComponentType } from 'react';
import { View } from 'react-native';
import { longDay, shortDate } from '../whole/core/dates';
import { countSets, nameOf, plural, saySet, totalLifted } from '../whole/core/facts';
import { useForm } from '../whole/core/store';
import type { Params, Session, SetGoal } from '../whole/core/types';
import { Button, Tap, Txt } from '../whole/kit';
import { makeStyles, size, space, useLook } from '../whole/look';
import { SetDials } from '../daylight/stage/parts';
import { Leads, Part } from '../daylight/open/Leads';
import { Numbers, partsOf, Round, SetDots, useStage } from '../daylight/open/parts';
import { k, SAFE, sizes } from '../daylight/open/tokens';
import { partOf } from './parts';
import { Tag } from './pieces';

export function SessionPage({ p, Gave }: { p: Params; /** What this workout gave each part. */ Gave: ComponentType<{ x: Session }> }) {
  const { s, go, change, back } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), h = useStage(k.progress), x = s.sessions.find((y) => y.id === p.id), [at, setAt] = useState(Math.max(0, x?.moves.findIndex((m) => m.id === p.open) ?? 0)), [fix, setFix] = useState<number | null>(null), [sure, setSure] = useState(false), units = s.profile.units;
  if (!x) return <Leads testID="session" mat={{ id: 'calf-raise', h, top: SAFE.top }}><Txt role="pageTitle">Not here any more</Txt><Button label="Go back" kind="quiet" onPress={back} /></Leads>;
  const under = roomy || narrow, lb = totalLifted(x.moves), put = (i: number, n: number, next: SetGoal) => change(`${nameOf(x.moves[i].id)}, set ${n + 1}: ${saySet(next, x.moves[i].id, units)}.`, (f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === x.id ? { ...y, moves: y.moves.map((z, j) => (j === i ? { ...z, sets: z.sets.map((q, r) => (r === n ? next : q)) } : z)) } : y)) }));
  const drop = () => { change(`${x.name}, ${shortDate(x.date)}, is deleted.`, (f) => ({ ...f, sessions: f.sessions.filter((y) => y.id !== x.id), workouts: f.workouts.map((w) => (w.done === x.id ? { ...w, done: undefined } : w)) })); back(); };
  return <Leads testID="session" mat={{ id: x.moves[at]?.id ?? 'calf-raise', h, top: SAFE.top - space.s8, warm: true }}>
    <View style={styles.first}><Txt role="meta" tone="soft">{`${longDay(x.date)}, ${shortDate(x.date)}`}</Txt><Txt role="pageTitle" accessibilityRole="header">{x.name}</Txt><View style={styles.numbers}><Numbers list={[...(lb ? [{ n: Math.round(units === 'kg' ? lb / 2.205 : lb).toLocaleString('en-US'), of: `${units} lifted` }] : []), { n: `${countSets(x.moves)}`, of: 'sets' }, { n: `${x.minutes}`, of: 'minutes' }]} /></View>{x.feel ? <Txt tone="soft">{`It felt ${x.feel === 'right' ? 'just right' : x.feel}.`}</Txt> : null}</View>
    <Gave x={x} />
    <View>{x.moves.map((m, i) => { const on = i === at; return <View key={`${m.id}-${i}`} style={[styles.move, on && styles.moveOn]}><Tap testID={`did-${i}`} chosen={on} label={`${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`} onPress={() => { setAt(i); setFix(null); }} style={styles.row}><Round id={m.id} small /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{partsOf(m.id)}</Txt>{under ? <View style={styles.tag}><Tag id={partOf(m.id)} /></View> : null}</View>{under ? null : <Tag id={partOf(m.id)} />}</Tap>
      <View style={styles.sets}><SetDots id={m.id} sets={m.sets} now={on ? fix ?? undefined : undefined} onPress={(n) => { setAt(i); setFix(on && fix === n ? null : n); }} />{on && fix !== null && m.sets[fix] ? <SetDials testID="done-" id={m.id} set={m.sets[fix]} onChange={(next) => put(i, fix, next)} /> : null}{on ? <Button small kind="plain" icon="trending-up" testID="over-time" label="Over time" onPress={() => go('trend', { id: m.id })} style={styles.flush} /> : null}</View></View>; })}</View>
    <Part>{s.live ? null : <Button kind="quiet" icon="share" testID="share" label="Share this workout" onPress={() => go('share', { id: x.id })} />}{sure ? <View style={styles.sure}><Txt role="bodyStrong">Delete this workout and its sets?</Txt><View style={styles.acts}><Button small kind="stop" testID="delete-yes" label="Delete" onPress={drop} /><Button small kind="quiet" label="Keep it" onPress={() => setSure(false)} /></View></View> : <Button kind="plain" testID="delete" label="Delete this workout" onPress={() => setSure(true)} />}</Part>
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, tag: { flexDirection: 'row', paddingTop: space.s4 }, first: { gap: space.s4 }, numbers: { paddingTop: space.s12 }, move: { marginHorizontal: -space.s12, paddingHorizontal: space.s12, paddingBottom: space.s12, ...sizes.lit }, moveOn: { backgroundColor: c.quiet }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, ...sizes.row }, sets: { gap: space.s12, paddingTop: space.s8 }, flush: { alignSelf: 'flex-start', marginLeft: -space.s8 }, sure: { gap: space.s8 }, acts: { flexDirection: 'row', gap: space.s8 }, line: { height: size.line },
}));
