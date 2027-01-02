// What you did, to look back through: each workout is its own line, full to the end, under the day it happened. One movement can be followed all the way back.
import { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { feelName, useLearn } from '../../whole/areas/learn/data';
import { doneMovements, sayRange, sayStory } from '../../whole/areas/learn/numbers';
import { longDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, plural, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, Session, SetGoal } from '../../whole/core/types';
import { Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { DateMark } from './Faces';
import { Lane } from './Lane';
import { Heart } from './Library';
import { Below, Did, Line, Link, Links, Paper, Part, SetDials, Sets } from './parts';
import { logDay, useCrew } from './people';
import { Pick, Picks, Top } from './pieces';
import { grew } from './then';
import { box, face, round } from './tokens';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], month = (x: Session) => `${MONTHS[Number(x.date.slice(5, 7)) - 1]} ${x.date.slice(0, 4)}`;
export const facts = (x: Session, units: 'lb' | 'kg' = 'lb') => { const total = totalLifted(x.moves), said = units === 'kg' ? Math.round(total / 2.205) : total; return [`${x.minutes} min`, plural(countSets(x.moves), 'set'), total ? `${said.toLocaleString('en-US')} ${units}` : ''].filter(Boolean).join(', '); };
export function History({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [kept, keep] = useLearn(), [n, setN] = useState(8), [near, setNear] = useState(!!p.from), from = near ? p.from : undefined, to = near ? p.to ?? p.from : undefined, only = near ? p.move : kept.past;
  const list = s.sessions.filter((x) => (!from || (x.date >= from && x.date <= to!)) && (!only || x.moves.some((m) => m.id === only))), shown = list.slice(0, n), most = Math.max(1, ...shown.map((x) => countSets(x.moves)));
  return <Paper testID="history" back><Top title="Past workouts" />
    {s.sessions.length ? <View style={styles.choose}><Txt tone="soft" style={styles.grow}>{`${plural(list.length, 'workout')}${only ? ` with ${nameOf(only).toLowerCase()}` : ''}${from ? `, ${sayRange(from, to!)}` : ''}`}</Txt>{only || from ? <Link testID="history-all" label="Show all" onPress={() => { setNear(false); keep({ past: undefined }); }} /> : <Link icon="search" testID="history-filter" label="Find a movement" onPress={() => go('choose-movement', { for: 'history' })} />}</View> : null}
    {shown.length ? <View>{shown.map((x, i) => <View key={x.id}>{!i || month(x) !== month(shown[i - 1]) ? <Txt role="sectionTitle" accessibilityRole="header" style={[styles.month, !i && styles.first]}>{month(x)}</Txt> : null}
      <Tap testID={`past-${x.id}`} label={`${x.name}, ${logDay(x.date)}, ${facts(x, s.profile.units)}. Open it`} onPress={() => go('session', { id: x.id })} style={styles.day}>{roomy ? null : <DateMark date={x.date} of={face.pal} />}<View style={styles.grow}><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" tone="soft">{`${logDay(x.date)}. ${facts(x, s.profile.units)}`}</Txt>
        {only ? x.moves.filter((m) => m.id === only).map((m, j) => <Sets key={j} plain id={m.id} sets={m.sets} />) : <View style={[styles.line, { width: `${Math.round((countSets(x.moves) / most) * 100)}%` }]}><Lane mine groups={x.moves.map((m) => m.sets.length)} done={countSets(x.moves)} label={`${countSets(x.moves)} sets`} /></View>}</View></Tap></View>)}{list.length > n ? <Links><Link testID="history-more" label="Earlier workouts" onPress={() => setN(n + 12)} /></Links> : null}</View>
      : <><Txt>{s.sessions.length ? 'Nothing logged then.' : 'After your first workout, it waits here with every set.'}</Txt>{s.sessions.length ? null : <Links><Link label="Open today" onPress={() => go('today')} /></Links>}</>}
  </Paper>;
}
/** Which movement to follow. */
export function ChooseMovement({ p }: { p: Params }) {
  const { s, back, go } = useForm(), [kept, keep] = useLearn(), [words, setWords] = useState(''), { stars, rest } = doneMovements(s), key = p.for === 'history' ? ('past' as const) : ('only' as const), list = [...stars, ...rest].filter((id) => nameOf(id).toLowerCase().includes(words.trim().toLowerCase())), pick = (id?: string) => { back(); keep({ [key]: id }); };
  return <Below testID="choose-movement">{stars.length + rest.length > 8 ? <Field hideLabel label="Find a movement" placeholder="Find a movement" value={words} onChangeText={setWords} /> : null}
    <Picks label="Movement">{words.trim() ? null : <Pick testID="only-all" title="All of them" on={!kept[key]} onPress={() => pick()} />}{list.map((id) => <Pick key={id} testID={`only-${id}`} left={<Pic id={id} box={box.pic} plain playing={false} />} title={nameOf(id)} sub={stars.includes(id) ? 'A favorite' : undefined} on={kept[key] === id} onPress={() => pick(id)} />)}</Picks>{list.length ? null : <Txt tone="soft">None by that name.</Txt>}
    <Links><Link testID="to-favorites" label="Choose favorites" onPress={() => go('movements-done')} /></Links></Below>;
}
/** Favorites in your own order, then what you do most. */
export function MovementsDone() {
  const { s, set, go } = useForm(), { stars, rest } = doneMovements(s);
  const shift = (id: string, to: number) => set((f) => { const shown = doneMovements(f).stars, next = shown.filter((x) => x !== id); next.splice(Math.max(0, Math.min(next.length, to)), 0, id); return { ...f, favorites: [...next, ...f.favorites.filter((x) => !next.includes(x))] }; });
  return <Paper testID="movements-done" back under={rest.length ? <Part title="What you do most"><View>{rest.map((id, i) => <Line key={id} last={i === rest.length - 1} testID={`done-${id}`} left={<Pic id={id} box={box.pic} plain playing={false} />} title={nameOf(id)} sub={sayStory(s, id)} onPress={() => go('trend', { id })} right={<Heart id={id} />} />)}</View></Part> : undefined}>
    <Top title="Your favorites" sub={stars.length > 1 ? 'Hold the dots and drag to put them in your order.' : stars.length ? undefined : 'Tap a heart to keep a movement at the top.'} />
    {stars.length ? <View>{stars.map((id, i) => <View key={id} style={{ flexDirection: 'row', alignItems: 'center' }}>{stars.length > 1 ? <Grip id={id} at={i} onTo={(to) => shift(id, to)} /> : null}<View style={{ flex: 1 }}><Line last={i === stars.length - 1} testID={`done-${id}`} left={<Pic id={id} box={box.pic} plain />} title={nameOf(id)} sub={sayStory(s, id)} onPress={() => go('trend', { id })} right={<Heart id={id} />} /></View></View>)}</View> : null}
    <Links><Link icon="dumbbell" testID="to-library" label="All movements" onPress={() => go('library')} /></Links></Paper>;
}
function Grip({ id, at, onTo }: { id: string; at: number; onTo: (to: number) => void }) {
  const styles = useStyles(), now = useRef({ at, onTo }), from = useRef(0), [held, setHeld] = useState(false); now.current = { at, onTo };
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = now.current.at; setHeld(true); }, onPanResponderRelease: () => setHeld(false), onPanResponderTerminate: () => setHeld(false), onPanResponderMove: (_, g) => { const to = Math.max(0, from.current + Math.round(g.dy / (box.pic + space.s24))); if (to !== now.current.at) now.current.onTo(to); } })).current;
  return <View testID={`grip-${id}`} accessible accessibilityRole="adjustable" accessibilityLabel={`Place of ${nameOf(id)}, ${at + 1}`} accessibilityActions={[{ name: 'increment', label: 'Later' }, { name: 'decrement', label: 'Earlier' }]} onAccessibilityAction={(e) => onTo(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))} {...pan.panHandlers} style={[styles.grip, held && styles.held]}><Icon name="grip-vertical" tone={held ? 'action' : 'soft'} /></View>;
}

/* ---------------- one workout ---------------- */

const fix = (f: Facts, id: string, at: number, n: number, set: SetGoal): Facts => ({ ...f, sessions: f.sessions.map((x) => (x.id === id ? { ...x, moves: x.moves.map((m, i) => (i === at ? { ...m, sets: m.sets.map((y, k) => (k === n ? set : y)) } : m)) } : x)) });
const drop = (f: Facts, id: string): Facts => ({ ...f, sessions: f.sessions.filter((x) => x.id !== id), workouts: f.workouts.map((w) => (w.done === id ? { ...w, done: undefined } : w)) });
/** One workout to read back, each movement with its sets. A set can be put right, and the whole of it taken out. */
export function Entry({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), { kept, keep, alone } = useCrew(), styles = useStyles(), [notes] = useLearn(), [fixing, setFixing] = useState(false), [open, setOpen] = useState<string | null>(null), units = s.profile.units, x = s.sessions.find((y) => y.id === p.id); if (!x) return <Paper testID="session" back><Top title="This workout isn't here any more" /><Links><Link label="Past workouts" onPress={() => go('history')} /></Links></Paper>;
  const given = kept.given.find((g) => g.session === x.id), up = x.date < TODAY && grew(s, x), sets = countSets(x.moves);
  return <Paper testID="session" back trailing={<Link icon={fixing ? 'check' : 'pencil'} testID="session-fix" label={fixing ? 'Done' : 'Correct it'} onPress={() => { setFixing(!fixing); setOpen(null); }} />}>
    <Top title={x.name} kicker={`${longDay(x.date)}, ${shortDate(x.date)}`} sub={facts(x, units)} /><Lane mine groups={x.moves.map((m) => m.sets.length)} done={sets} label={`${sets} sets, all done`} />
    {alone || fixing ? null : given ? <Links><Link icon="eye-off" tone="soft" label="Shared. Stop sharing it" onPress={() => keep({ given: kept.given.filter((g) => g !== given) }, 'Only you can see it again.')} /></Links> : <Links><Link icon="share" testID="share-this" label="Share this workout" onPress={() => go('share', { id: x.id })} /></Links>}
    {fixing ? <Txt tone="soft">Tap a set to change it.</Txt> : null}
    <View style={styles.all}>{x.moves.map((m, i) => { const note = notes.felt.find((y) => y.of === m.id && y.date === x.date), at = m.sets.findIndex((_, k) => open === `${i}-${k}`); return <View key={`${m.id}-${i}`} style={styles.move}>{fixing ? <><Txt role="bodyStrong">{nameOf(m.id)}</Txt><View style={styles.fixes}>{m.sets.map((y, k) => <Tap key={k} testID={`fix-${m.id}-${k + 1}`} chosen={k === at} label={`Correct set ${k + 1}, ${saySet(y, m.id, units)}`} onPress={() => setOpen(k === at ? null : `${i}-${k}`)} style={[styles.set, k === at && styles.on]}><Txt role="caption" tone="soft">{`Set ${k + 1}`}</Txt><Txt role="meta" digits>{saySet(y, m.id, units)}</Txt></Tap>)}</View>
      {at > -1 ? <SetDials low name="fix-" id={m.id} set={m.sets[at]} onChange={(d) => { const next = { ...m.sets[at], ...d }; change(`${nameOf(m.id)}, set ${at + 1}: ${saySet(next, m.id, units)}.`, (f) => fix(f, x.id, i, at, next)); }} /> : null}</> : <><Did testID={`did-${m.id}`} m={m} onPress={() => go('trend', { id: m.id })} />{note ? <Txt tone="soft" style={styles.note}>{[note.feel && feelName(note.feel), note.words].filter(Boolean).join('. ')}</Txt> : null}</>}</View>; })}</View>
    {up && !fixing ? <Txt tone="soft">{`Your plan now has ${nameOf(up.id).toLowerCase()} at ${up.now} lb. It was ${up.was} here.`}</Txt> : null}
    {fixing ? <Links><Link icon="trash-2" tone="stop" testID="session-delete" label="Delete this workout" onPress={() => { back(); change(`${x.name} on ${shortDate(x.date)} is deleted.`, (f) => drop(f, x.id)); }} /></Links> : <Links><Link testID="to-history" label="All past workouts" onPress={() => go('history')} /></Links>}
  </Paper>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, choose: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s8 }, month: { paddingTop: space.s32, paddingBottom: space.s8 }, first: { paddingTop: 0 }, day: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingVertical: space.s12 }, line: { paddingTop: space.s8 },
  grip: { width: space.s32, minHeight: size.button, alignItems: 'center', justifyContent: 'center', borderRadius: round.small, touchAction: 'none', cursor: 'grab' } as object, held: { backgroundColor: c.chosen }, all: { gap: space.s20 }, move: { gap: space.s8 }, note: { paddingLeft: roomy ? 0 : box.pic + space.s12 }, fixes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s4, marginLeft: -space.s12 }, set: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: space.s12, borderRadius: round.small }, on: { backgroundColor: c.chosen },
}));
