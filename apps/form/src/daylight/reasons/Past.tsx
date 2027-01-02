// Every past workout as a log, for everything or for one reason or movement. And the movements someone has done, in their own order.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, shortDate } from '../../whole/core/dates';
import { countSets, nameOf, plural, timesDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Field, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Inside, MoveLine, Pill, Pills, Sets } from './parts';
import { Band, Mark, Pile, turn } from './Pile';
import { at } from './tokens';
import { inMonth, keep, keptBy, mainFor, reasonsOf } from './why';

/** Movements with something logged: favorites in their own order, then the ones done most. */
function doneMoves(f: Facts) { const ids = [...new Set(f.sessions.flatMap((s) => s.moves.map((m) => m.id)))]; return { stars: f.favorites.filter((id) => ids.includes(id)), rest: ids.filter((id) => !f.favorites.includes(id)).sort((a, b) => timesDone(f, b).length - timesDone(f, a).length) }; }

export function History() {
  const { s, go, set } = useForm(), styles = useStyles(), [only, setOnly] = useState<string | null>(null), [open, setOpen] = useState<string[]>([]), [months, setMonths] = useState(1), move = keptBy(s).past ?? null, reasons = reasonsOf(s);
  const list = s.sessions.map((x) => ({ ...x, moves: x.moves.filter((m) => (move ? m.id === move : only ? mainFor(s, m.id)?.id === only : true)) })).filter((x) => x.moves.length), keys = [...new Set(list.map((x) => x.date.slice(0, 7)))], all = (on: boolean) => set((f) => keep(f, { past: on ? null : keptBy(f).past }));
  return <Pile testID="history" title="Past workouts" intro={s.sessions.length ? `${plural(list.length, 'workout')}${move ? ` with ${nameOf(move).toLowerCase()}` : ''}, every set as you did it.` : 'Your first workout starts this page.'}>
    {s.sessions.length ? <Band><Pills><Pill role="radio" testID="past-all" label="Everything" on={!only && !move} onPress={() => { setOnly(null); all(true); }} />{reasons.map((r) => <Pill key={r.id} role="radio" testID={`past-for-${r.id}`} label={`For ${r.about}`} on={only === r.id && !move} onPress={() => { setOnly(r.id); all(true); }} />)}<Pill testID="past-one" icon="chevron-down" label={move ? nameOf(move) : 'One movement'} on={!!move} onPress={() => go('choose-movement', { for: 'history' })} /></Pills></Band> : null}
    {keys.slice(0, months).map((key, i) => <Band key={key} tone={turn[i % 3]} title={`${inMonth(`${key}-01`)} ${key.slice(0, 4)}`}>{list.filter((x) => x.date.startsWith(key)).map((x, n, days) => { const wide = open.includes(x.id) || x.moves.length < 3, shown = wide ? x.moves : x.moves.slice(0, 2); return <View key={x.id} style={[styles.day, n < days.length - 1 && styles.under]}>
      <Tap testID={`past-${x.id}`} label={`${longDay(x.date)}, ${shortDate(x.date)}, ${x.name}. Open it`} onPress={() => go('session', { id: x.id })} style={styles.head}><Txt role="button">{`${longDay(x.date)}, ${shortDate(x.date)}`}</Txt><Txt role="meta">{`${x.name}, ${x.minutes} min, ${plural(countSets(x.moves), 'set')}`}</Txt></Tap>
      {shown.map((m, j) => <View key={`${m.id}-${j}`}><Txt>{nameOf(m.id)}</Txt><Sets small id={m.id} sets={m.sets} /></View>)}
      {wide ? null : <Pills><Pill ground testID={`more-${x.id}`} label={plural(x.moves.length - 2, 'more movement')} onPress={() => setOpen([...open, x.id])} /></Pills>}</View>; })}</Band>)}
    {keys.length > months ? <Band><Pills><Pill testID="older" label={`Show ${inMonth(`${keys[months]}-01`)}`} onPress={() => setMonths(months + 1)} /></Pills></Band> : null}
  </Pile>;
}
export function ChooseMovement() {
  const { s, set, back } = useForm(), [words, setWords] = useState(''), { stars, rest } = doneMoves(s), now = keptBy(s).past ?? null, list = [...stars, ...rest].filter((id) => nameOf(id).toLowerCase().includes(words.trim().toLowerCase())), pick = (past: string | null) => { set((f) => keep(f, { past })); back(); };
  return <Inside testID="choose-movement"><Field hideLabel label="Find a movement" placeholder="Find a movement" value={words} onChangeText={setWords} /><View>{words.trim() ? null : <Mark testID="only-all" title="Every movement" on={!now} onPress={() => pick(null)} last={!list.length} />}{list.map((id, i) => <Mark key={id} testID={`only-${id}`} title={nameOf(id)} sub={`${plural(timesDone(s, id).length, 'day')}${stars.includes(id) ? ', a favorite' : ''}`} on={now === id} last={i === list.length - 1} onPress={() => pick(id)} />)}</View>{list.length ? null : <Txt>None by that name.</Txt>}</Inside>;
}
/** Favorites first, in the order someone wants them. Each opens its own numbers. */
export function MovementsDone() {
  const { s, set, go } = useForm(), styles = useStyles(), { stars, rest } = doneMoves(s), star = (id: string) => set((f) => ({ ...f, favorites: f.favorites.includes(id) ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] }));
  const up = (id: string) => set((f) => { const shown = doneMoves(f).stars, i = shown.indexOf(id), next = [...shown]; if (i > 0) [next[i - 1], next[i]] = [next[i], next[i - 1]]; return { ...f, favorites: [...next, ...f.favorites.filter((x) => !next.includes(x))] }; });
  const row = (id: string, i: number, list: string[], on: boolean) => { const r = mainFor(s, id); return <MoveLine bare key={id} id={id} testID={`done-${id}`} sub={`${plural(timesDone(s, id).length, 'day')}${r ? `, for ${r.about}` : ''}`} plain last={i === list.length - 1} onPress={() => go('trend', { id })} right={<View style={styles.tools}>{on && i ? <IconButton bare icon="arrow-up" label={`Move ${nameOf(id)} up`} testID={`up-${id}`} onPress={() => up(id)} /> : null}<IconButton bare icon="star" on={on} tone={on ? 'action' : 'soft'} label={on ? `Take ${nameOf(id)} out of favorites` : `Keep ${nameOf(id)} as a favorite`} testID={`star-${id}`} onPress={() => star(id)} /></View>} />; };
  return <Pile testID="movements-done" title="Your movements" intro={stars.length || rest.length ? 'Favorites come first in your numbers.' : 'Nothing logged yet.'}>
    {stars.length ? <Band tone="sun" title="Favorites"><View>{stars.map((id, i) => row(id, i, stars, true))}</View></Band> : null}
    {rest.length ? <Band tone="aqua" title={stars.length ? 'The others, most often first' : 'Most often first'}><View>{rest.map((id, i) => row(id, i, rest, false))}</View></Band> : null}
    <Band><Pills><Pill testID="done-find" label="Find a new one" onPress={() => go('library')} /></Pills></Band></Pile>;
}
const useStyles = makeStyles(({ c }) => ({ tools: { flexDirection: 'row' }, day: { gap: space.s8, paddingBottom: space.s16 }, under: { borderBottomWidth: at.line, borderBottomColor: c.stageDeep }, head: { minHeight: size.target, justifyContent: 'center' } }));
