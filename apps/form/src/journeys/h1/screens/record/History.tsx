// History: what was done, newest first, a week at a time. Workouts are full cards, exercise snacks are small ones, and each
// opens where it stands to show every set.
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Icon } from '../../../shared/Icon';
import { commas, dayNumber, dayShort, load, MOVES, WORKOUTS, type Session } from '../../data';
import { Arrive } from '../../motion';
import { useForm } from '../../store';
import { cast, useLight } from '../../theme';
import { round, size, space } from '../../tokens';
import { Button, Press, Screen, T, useSay } from '../../ui';
import { Chip, Segments, useKept } from './bits';
import { buckets, isSnack, minutesOf, partLb, partsOf, plural } from './parts';

type Only = 'all' | 'workouts' | 'snacks';
const FIRST = 5, MORE = 8;
export function History() {
  const { sessions, s, act } = useForm(), say = useSay(), [only, setOnly] = useKept<Only>('only', () => 'all'), [weeks, setWeeks] = useKept('weeks', () => FIRST), fresh = s.done[s.done.length - 1]?.id;
  const [open, setOpen] = useKept<string | null>(`entry after ${s.done.length}`, () => fresh ?? null);
  const groups = useMemo(() => buckets(sessions, 'week').map(b => ({ ...b, sessions: b.sessions.filter(x => only === 'all' || isSnack(x) === (only === 'snacks')).reverse() })).filter(b => b.sessions.length).reverse(), [sessions, only]), rest = groups.length - weeks;
  return <Screen title="History" back={() => act(s.from.length ? { do: 'back' } : { do: 'go', screen: 'progress', replace: true })}>
    <Segments label="Show" value={only} onChange={o => { setOnly(o); setWeeks(FIRST); }} options={[{ id: 'all', name: 'All' }, { id: 'workouts', name: 'Workouts' }, { id: 'snacks', name: 'Snacks' }]} />
    {groups.slice(0, weeks).map(b => { const lb = b.sessions.reduce((n, x) => n + x.lb, 0), snacks = b.sessions.filter(isSnack).length, full = b.sessions.length - snacks;
      return <View key={`${only}-${b.from}`} style={{ gap: space.cosy, paddingTop: space.tight }}>
        <View style={{ paddingHorizontal: space.tight }}><T kind="head" accessibilityRole="header">{b.name}</T><T kind="note" soft>{[full ? plural(full, 'workout') : '', snacks ? plural(snacks, 'snack') : '', `${minutesOf(b.sessions)}\u00a0min`, lb ? `${commas(lb)}\u00a0lb` : ''].filter(Boolean).join(' · ')}</T></View>
        {b.sessions.map((x, i) => <Arrive key={x.id} order={i}><Entry x={x} open={open === x.id} fresh={x.id === fresh} onPress={() => setOpen(open === x.id ? null : x.id)} /></Arrive>)}
      </View>; })}
    {rest > 0 ? <Button tone="soft" icon="more" label={`Show earlier (${plural(rest, 'week')})`} testID="earlier" onPress={() => setWeeks(weeks + MORE)} /> : <T soft center>{say('And this is where you started.', 'Start of the record')}</T>}
  </Screen>;
}

function Entry({ x, open, fresh, onPress }: { x: Session; open: boolean; fresh: boolean; onPress: () => void }) {
  const l = useLight(), say = useSay(), small = isSnack(x), name = WORKOUTS[x.workout].name, amount = x.lb ? `${commas(x.lb)} lb` : 'Bodyweight', day = `${dayShort(x.at)} ${dayNumber(x.at)}`;
  const chevron = <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="more" color={l.soft} size={size.icon} /></View>;
  return <View testID={`entry-${x.id}`} style={[{ alignSelf: small && !open ? 'flex-start' : 'stretch', borderRadius: l.round.plate, backgroundColor: small ? l.actionSoft : l.plate }, !small && cast(l.shadow)]}>
    <Press label={`${name}, ${day}, ${x.minutes} minutes, ${amount}${fresh ? ', just finished' : ''}`} expanded={open} hint={open ? 'Closes the sets' : 'Shows every set'} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: small ? space.page : space.medium, paddingVertical: small ? space.small : space.medium }}>
      {small ? <T kind="label">{day}</T> : <View style={{ minWidth: size.tile, paddingVertical: space.snug, borderRadius: l.round.inner, alignItems: 'center', backgroundColor: fresh ? l.action : l.tint }}><T kind="small" color={fresh ? l.onAction : l.soft}>{dayShort(x.at)}</T><T kind="head" color={fresh ? l.onAction : l.ink}>{dayNumber(x.at)}</T></View>}
      <View style={[{ flexShrink: 1 }, (!small || open) && { flexGrow: 1 }]}>{fresh && <T kind="note" color={l.action} style={{ fontFamily: l.font.bold }}>Just finished</T>}{small ? <T>Snack, {x.minutes} min</T> : say(<><T kind="head">{WORKOUTS[x.workout].warm}</T><T soft>{name}, {x.minutes} min{x.of ? `, ${x.sets} of ${x.of} sets` : ''}</T><T kind="note" soft>{amount}</T></>, <><T kind="head">{amount}</T><T soft>{name}</T><T kind="note" soft>{x.minutes} min · {x.of ? `${x.sets} of ${x.of} sets` : plural(x.sets, 'set')}</T></>)}</View>{chevron}
    </Press>
    {open && <Sets x={x} />}
  </View>;
}
function Sets({ x }: { x: Session }) {
  const l = useLight(), { act, advanced } = useForm(), small = isSnack(x);
  return <View style={{ gap: space.large, paddingHorizontal: space.page, paddingBottom: space.roomy, paddingTop: space.tight }}>
    {partsOf(x).map((p, i) => <Arrive key={i} order={i}><View style={{ gap: space.snug }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.small }}><T kind="label" style={{ flex: 1 }}>{MOVES[p.move].name}</T>{advanced && partLb(p) > 0 && <T kind="note" soft>{commas(partLb(p))} lb</T>}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.snug }}>{p.sets.map((q, n) => <View key={n} accessible accessibilityLabel={`Set ${n + 1}, ${q.reps} reps, ${load(q)}`} style={{ paddingHorizontal: space.medium, paddingVertical: space.snug, borderRadius: round.medium, backgroundColor: small ? l.plate : l.tint }}><T kind="label">{q.reps}{q.lb === null ? ' reps' : <T kind="note" soft> × {q.lb} lb</T>}</T></View>)}</View>
    </View></Arrive>)}
    {(advanced || small) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.small }}>{advanced && <T soft style={{ flexGrow: 1 }}>{plural(x.sets, 'set')}, {plural(x.reps, 'rep')}</T>}
      {small && <Chip plain on={false} role="button" icon="motion" name="See the movement" onPress={() => act({ do: 'go', screen: 'movement', move: partsOf(x)[0].move })} />}</View>}
  </View>;
}
