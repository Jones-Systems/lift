// Workout: what could be done right now, as wide sections with the minutes in huge numbers. The one picked turns green and opens.
// Nothing starts until Start.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { keepOf } from '../../whole/areas/snacks/keep';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { swapsFor } from '../../whole/areas/today/changes';
import { warmUpFor } from '../../whole/areas/workout/moves';
import { longDay } from '../../whole/core/dates';
import { nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, Workout } from '../../whole/core/types';
import { Arrive, Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Band, Rise, Scroll, type Tone } from './alive';
import { forWhat, low } from './say';
import { big, gutter, sizes } from './tokens';
import { Act, Count, Pad, Title, Word } from './words';

type One = { id: 'today' | 'short' | 'next'; name: string; when: string; minutes: number; moves: readonly PlannedMove[]; life: string; w?: Workout; begin: () => void };
const GROUND: Record<One['id'], Tone> = { today: 'dawn', short: 'glow', next: 'aqua' };
export function Ready(_: { p: Params }) {
  const { s, go, coach } = useForm(), { start } = useWorkout(), { top } = useSpot(), styles = useStyles(), w = todays(s), next = nextWorkout(s), hold = s.profile.onHold;
  const list = useMemo(() => {
    const out: One[] = [], short = shortFor(s, { ...keepOf(s), minutes: 5 });
    if (w && !w.done) out.push({ id: 'today', name: w.name, when: 'Today', minutes: w.minutes, moves: w.moves, life: forWhat(s, w), w, begin: () => start(w) });
    if (short) out.push({ id: 'short', name: short.name.replace(/^\w+ minutes /, 'Quick one '), when: 'When time is short', minutes: short.minutes, moves: short.moves, life: '', begin: () => start(short) });
    if (next) out.push({ id: 'next', name: next.name, when: `Planned for ${longDay(next.date)}`, minutes: next.minutes, moves: next.moves, life: forWhat(s, next), w: next, begin: () => start(next) });
    return out;
  }, [next, s, start, w]);
  const [on, setOn] = useState<string>(list[0]?.id ?? ''), at = list.some((x) => x.id === on) ? on : list[0]?.id;
  useEffect(() => { setOn((was) => (list.some((x) => x.id === was) ? was : list[0]?.id ?? '')); }, [list]);
  const more: readonly (readonly [string, IconName, string, () => void])[] = [['library', 'dumbbell', 'Every movement', () => go('library')], ['snacks', 'timer', 'Pick a muscle and a few minutes', () => go('snacks')], ['ask', 'message-circle', 'Ask Coach for one', () => coach(true)]];
  return <Scroll testID="ready">
    <Band id="name" first><View style={[styles.name, { paddingTop: top }]}><Title>{hold ? 'On hold for now' : 'Pick a workout'}</Title></View></Band>
    {hold ? <Band id="hold" tone="sun" first><Pad tight><Txt>One of your health answers means it’s safest to ask a doctor before you start. Your plan waits here.</Txt><Act small kind="quiet" testID="to-hold" label="What to do" onPress={() => go('safety')} /></Pad></Band>
      : <View accessibilityRole="radiogroup" accessibilityLabel="What to do now">{list.map((x, i) => <Band key={x.id} id={x.id} first tone={x.id === at ? 'green' : GROUND[x.id]}>{x.id === at ? <Open x={x} /> : <Shut x={x} i={i} onPress={() => setOn(x.id)} />}</Band>)}</View>}
    {hold || w || next ? null : <Band id="none" first tone="leaf"><Pad tight><Txt role="sectionTitle">Nothing planned yet</Txt><Act small testID="to-plan" label="Plan your week" onPress={() => go('plan')} /></Pad></Band>}
    <Band id="more" first>{more.map(([id, icon, title, to]) => <Tap key={id} testID={`go-${id}`} label={title} onPress={to} style={styles.row}><Icon name={icon} tone="action" /><Txt role="bodyStrong" style={styles.grow}>{title}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap>)}</Band>
  </Scroll>;
}
function Shut({ x, i, onPress }: { x: One; i: number; onPress: () => void }) {
  const styles = useStyles();
  return <Tap role="radio" chosen={false} testID={`do-${x.id}`} label={`${x.name}. ${x.minutes} minutes. ${x.when}`} onPress={onPress} style={styles.shut}><View style={styles.number}><Count to={x.minutes} as={big.work} after={i * 90} cap={1.1} /></View><View style={styles.grow}><Txt role="sectionTitle">{x.name}</Txt><Txt role="meta" tone="soft">{x.when}</Txt></View></Tap>;
}
function Open({ x }: { x: One }) {
  const { s, go } = useForm(), styles = useStyles(), { short, roomy, narrow } = useLook(), warm = x.w ? warmUpFor(s, [...x.moves]) : [], odd = x.w ? swapsFor(s, x.w).length : 0;
  return <Arrive fast rise={10}><View style={styles.open}>
    <View accessible accessibilityRole="radio" accessibilityState={{ checked: true }} testID={`do-${x.id}`} accessibilityLabel={`${x.name}. ${x.minutes} minutes. ${x.when}`} style={styles.head}><Count to={x.minutes} as={short ? big.large : big.hero} cap={1} tone="onAction" again={x.id} />
      <View style={styles.grow}><Txt role="bodyStrong" tone="onAction">{`minutes, ${low(x.when)}`}</Txt><Txt role="pageTitle" tone="onAction">{x.name}</Txt>{x.life ? <Txt role="meta" tone="onAction">{x.life}</Txt> : null}</View></View>
    {roomy ? <View>{x.moves.map((m) => <Word key={m.key} testID={`look-${m.id}`} tone="onAction" icon="chevron-right" label={nameOf(m.id)} spoken={`${nameOf(m.id)}. See how`} onPress={() => go('movement', { id: m.id })} />)}</View>
      : <View style={styles.pics}>{x.moves.map((m, i) => <Rise key={m.key} after={i * 70} from={30} again={x.id} style={styles.pic}><Tap testID={`look-${m.id}`} label={`${nameOf(m.id)}. See how`} onPress={() => go('movement', { id: m.id })} style={styles.picTap}><Pic id={m.id} box={narrow ? sizes.lookPicNarrow : sizes.lookPic} plain playing={false} /><Txt role="caption" tone="onAction" maxFontSizeMultiplier={narrow ? 1 : 1.2} style={[styles.center, narrow && sizes.barWords]}>{nameOf(m.id)}</Txt></Tap></Rise>)}</View>}
    {odd ? <Word testID="suits" tone="onAction" icon="shield-check" label={`${plural(odd, 'movement')} may not suit you now`} onPress={() => go('day', { id: x.w!.id })} /> : null}
    <Act on="green" testID="start" icon="play" label="Start" spoken={`Start ${x.name}, ${x.minutes} minutes`} onPress={x.begin} />
    {warm.length ? <Txt role="meta" tone="onAction" style={styles.center}>{`${plural(warm.length, 'easy movement')} first to warm up. You can skip them.`}</Txt> : null}
  </View></Arrive>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' }, name: { paddingHorizontal: gutter, paddingBottom: space.s12 },
  shut: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s16, paddingHorizontal: gutter, paddingVertical: space.s12 }, number: { minWidth: sizes.lead.width },
  open: { paddingHorizontal: gutter, paddingTop: short ? space.s8 : space.s12, paddingBottom: space.s16, gap: short ? space.s8 : space.s12 }, head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s16 },
  pics: { flexDirection: 'row', marginHorizontal: -space.s8 }, pic: { flex: 1 }, picTap: { alignItems: 'center', gap: space.s4 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: sizes.row.minHeight, paddingHorizontal: gutter, borderBottomWidth: sizes.hair, borderBottomColor: c.line },
}));
