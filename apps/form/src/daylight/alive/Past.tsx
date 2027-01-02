// What was done, always as a log: one workout, every workout, and every time of one movement.
import { useMemo, useState } from 'react';
import { Animated, View } from 'react-native';
import { doneMovements, sayStory } from '../../whole/areas/learn/numbers';
import { fixDone } from '../../whole/areas/workout/results';
import { longDay, monthName, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, plural, saySet, timesDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, SetGoal } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart } from '../shared/tokens';
import { Band, Scroll, useGrow } from './alive';
import { Line } from './Lines';
import { SetDials } from './Panels';
import { PastLine } from './Progress';
import { comma, weightOf } from './say';
import { Steps, MiniSteps } from './Steps';
import { big, gutter, sizes } from './tokens';
import { Top } from './Top';
import { Count, Head, Pad, Title, Word } from './words';

export function SessionPage({ p }: { p: Params }) {
  const { s, go, change } = useForm(), { width, short } = useLook(), x = s.sessions.find((y) => y.id === p.id) ?? s.sessions[0], [fix, setFix] = useState<string | null>(null), styles = useStyles(), { units } = s.profile;
  if (!x) return <Scroll><Band id="none" first tone="sun"><Top /><Pad><Title>Nothing logged yet</Title></Pad></Band></Scroll>;
  const lbs = weightOf(x.moves, units), reps = x.moves.reduce((n, y) => n + y.sets.reduce((a, b) => a + (b.reps ?? 0), 0), 0), each = x.moves.map((y) => weightOf([y], units)), most = Math.max(...each, 1), number = comma(lbs || reps);
  return <Scroll testID="session"><Band id="top" tone="fresh" first><Top right={<Word testID="share" icon="share" label="Share" onPress={() => go('share', { id: x.id })} />} /><View style={styles.head}><Txt role="bodyStrong" tone="action">{x.date === TODAY ? 'Today' : `${longDay(x.date)}, ${shortDate(x.date)}`}</Txt><Title>{x.name}</Title><Count to={lbs || reps} as={Math.min(short ? big.large : big.hero, (width - gutter * 2) / (number.length * 0.5))} cap={1} /><Txt role="sectionTitle">{lbs ? `${units} lifted` : 'reps'}</Txt><Txt role="bodyStrong" digits>{[plural(x.minutes, 'minute'), plural(countSets(x.moves), 'set')].join(', ')}</Txt></View></Band>
    <Band id="log"><View style={styles.log}>{x.moves.map((y, i) => <View key={`${y.id}-${i}`} style={styles.move}>{each[i] ? <LiftBar share={each[i] / most} i={i} /> : null}<View style={styles.name}><View style={styles.grow}><Txt role="sectionTitle">{nameOf(y.id)}</Txt>{each[i] ? <Txt tone="soft" digits>{`${comma(each[i])} ${units}`}</Txt> : null}</View><Word testID={`log-trend-${i}`} label="Over time" spoken={`${nameOf(y.id)} over time`} onPress={() => go('trend', { id: y.id })} /></View>
      {y.sets.map((z, j) => { const key = `${i}-${j}`; return <View key={key} style={styles.inset}><Tap testID={`log-set-${key}`} label={`Set ${j + 1}, ${saySet(z, y.id, units)}. Change it`} open={fix === key} onPress={() => setFix(fix === key ? null : key)} style={styles.set}><Txt tone="soft" digits style={styles.setName}>{`Set ${j + 1}`}</Txt><Txt role="bodyStrong" digits style={styles.grow}>{saySet(z, y.id, units)}</Txt><Icon name={fix === key ? 'chevron-up' : 'pencil'} tone="action" box={16} /></Tap>
        {fix === key ? <SetDials id={y.id} set={z} onChange={(next: SetGoal) => change(`Set ${j + 1} is ${saySet(next, y.id, units)}.`, (f) => fixDone(f, x.id, i, j, next))} /> : null}</View>; })}</View>)}</View></Band></Scroll>;
}
/** How much of the work this movement was, from the edge of the page. */
function LiftBar({ share, i }: { share: number; i: number }) { const styles = useStyles(), at = useGrow({ after: i * 70 }); return <Animated.View style={[styles.lift, { width: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(4, share * 100)}%`] }) }]} />; }
export function History({ p }: { p: Params }) {
  const { s } = useForm(), styles = useStyles(), list = useMemo(() => s.sessions.filter((x) => (!p.from || x.date >= p.from) && (!p.to || x.date <= p.to) && (!p.move || x.moves.some((m) => m.id === p.move))), [s.sessions, p]), months = [...new Set(list.map((x) => x.date.slice(0, 7)))];
  return <Scroll testID="history"><Band id="top" tone="sun" first><Top /><View style={styles.head}><Title>{p.from && p.to ? `${shortDate(p.from)} to ${shortDate(p.to)}` : 'Past workouts'}</Title><Txt tone="soft">{list.length ? `${plural(list.length, 'workout')}${p.move ? ` with ${nameOf(p.move).toLowerCase()}` : ''}` : 'Each workout you finish is kept here, set by set.'}</Txt></View></Band>
    {months.map((m, i) => <Band key={m} id={m} first={i === 0}><Pad tight><Head>{`${monthName(`${m}-15`)} ${m.slice(0, 4)}`}</Head><View>{list.filter((x) => x.date.startsWith(m)).map((x) => <PastLine key={x.id} x={x} />)}</View></Pad></Band>)}</Scroll>;
}
/** One movement over time: its steps, then every time it was done. */
export function Trend({ p }: { p: Params }) {
  const { s, go, set, say } = useForm(), styles = useStyles(), id = p.id ?? 'goblet-squat', list = timesDone(s, id), star = s.favorites.includes(id);
  return <Scroll testID="trend"><Band id="top" tone="leaf" first><Top right={<Tap testID="favorite" label={star ? 'Take out of favorites' : 'Add to favorites'} chosen={star} onPress={() => { set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] })); say(star ? 'Out of your favorites.' : 'In your favorites.'); }} style={styles.star}><Icon name="star" tone={star ? 'action' : 'soft'} /><Txt role="bodyStrong" tone={star ? 'action' : 'soft'}>{star ? 'Favorite' : 'Add to favorites'}</Txt></Tap>} /><View style={styles.head}><Title>{nameOf(id)}</Title></View><Steps id={id} /></Band>
    <Band id="times"><Pad><Head right={<Word testID="how-to" label="How to do it" onPress={() => go('movement', { id })} />}>Every time</Head>{list.length ? <View>{list.slice(0, 12).map((x) => <Tap key={x.session} testID={`time-${x.session}`} label={`${shortDate(x.date)}. ${x.sets.map((y) => saySet(y, id, s.profile.units)).join('. ')}`} onPress={() => go('session', { id: x.session })} style={styles.time}><Txt role="bodyStrong" style={styles.when}>{shortDate(x.date)}</Txt><View style={styles.grow}>{x.sets.map((y, i) => <Txt key={i} digits tone="soft">{saySet(y, id, s.profile.units)}</Txt>)}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}</View> : <Txt tone="soft">Nothing logged yet.</Txt>}</Pad></Band></Scroll>;
}
export function MovementsDone() {
  const { s, go } = useForm(), styles = useStyles(), { stars, rest } = doneMovements(s), row = (id: string, i: number) => <Line key={id} testID={`trend-${id}`} title={nameOf(id)} sub={sayStory(s, id)} right={<View style={styles.end}><MiniSteps id={id} i={i % 6} /><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></View>} onPress={() => go('trend', { id })} />;
  return <Scroll testID="movements-done"><Band id="top" tone="sun" first><Top /><View style={styles.head}><Title>Your movements</Title><Txt tone="soft">{`${stars.length + rest.length} so far`}</Txt></View></Band>{stars.length ? <Band id="stars" first><Pad tight><Head>Favorites</Head><View>{stars.map(row)}</View></Pad></Band> : null}<Band id="rest" first><Pad tight><Head>{stars.length ? 'All the others' : 'Most done first'}</Head><View>{rest.map(row)}</View></Pad></Band></Scroll>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, log: { paddingVertical: space.s8 }, move: { paddingBottom: space.s20 }, inset: { paddingHorizontal: gutter }, lift: { ...sizes.liftBar, backgroundColor: chart.bar }, name: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingTop: space.s8 }, set: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.buttonSmall, borderTopWidth: sizes.hair, borderTopColor: c.line }, setName: { width: space.s48 },
  head: { paddingHorizontal: gutter, paddingTop: space.s8, paddingBottom: space.s16 }, star: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, time: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12, borderTopWidth: sizes.hair, borderTopColor: c.line }, when: { width: space.s64 }, end: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
}));
