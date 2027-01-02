// The Workout tab when nothing is open: what could be done right now, each on its own color. Nothing starts until Start.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { keepOf } from '../../whole/areas/snacks/keep';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { countSets, nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, Workout } from '../../whole/core/types';
import { Arrive, Button, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { swapsFor } from '../../whole/areas/today/changes';
import { warmUpFor } from '../../whole/areas/workout/moves';
import { rich } from '../shared/tokens';
import { dayTitle } from './Days';
import { For } from './For';
import { k, sizes } from './tokens';
import { Top } from './Top';

type Choice = { id: 'today' | 'short' | 'next'; name: string; line: string; moves: readonly PlannedMove[]; w?: Workout; begin: () => void };
const under: Record<Choice['id'], string> = { today: rich.wash.aquaDeep, short: rich.wash.glow, next: rich.wash.leafDeep };
export function Ready(_: { p: Params }) {
  const { s, go, coach } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy, narrow } = useLook(), w = todays(s), next = nextWorkout(s), hold = s.profile.onHold;
  const list = useMemo(() => { const out: Choice[] = [], short = shortFor(s, { ...keepOf(s), minutes: 5 }); if (w && !w.done) out.push({ id: 'today', name: w.name, line: `${w.minutes} min · ${plural(countSets(w.moves), 'set')}`, moves: w.moves, w, begin: () => start(w) }); if (short) out.push({ id: 'short', name: short.name, line: `About ${plural(short.minutes, 'minute')}`, moves: short.moves, begin: () => start(short) }); if (next) out.push({ id: 'next', name: next.name, line: `${dayTitle(next.date)} · ${next.minutes} min`, moves: next.moves, w: next, begin: () => start(next) }); return out; }, [next, s, start, w]);
  const [on, setOn] = useState<string>(list[0]?.id ?? ''), one = list.find((x) => x.id === on) ?? list[0], warm = one && one.id !== 'short' ? warmUpFor(s, [...one.moves]) : [];
  return <Top testID="ready" noBack tone="plain" title={hold ? 'On hold for now' : 'Ready when you are'}>
    {hold ? <View style={styles.list}><Note kind="care" icon="shield-check" title="Check with a doctor first">One of your answers means it’s safest to ask before you start.</Note><Button kind="quiet" testID="to-hold" label="What to do" onPress={() => go('safety')} /></View> : <View style={styles.list}>
      <View accessibilityRole="radiogroup" accessibilityLabel="What to do now" style={styles.list}>{list.map((x) => { const here = x.id === one?.id; return <View key={x.id} style={[styles.panel, { backgroundColor: under[x.id] }]}>
        <Tap role="radio" testID={`do-${x.id}`} chosen={here} label={`${x.name}. ${x.line}`} onPress={() => setOn(x.id)} style={styles.head}><View style={styles.grow}><Txt role={here ? 'pageTitle' : 'sectionTitle'}>{x.name}</Txt><Txt role="meta" digits>{x.line}</Txt></View>{here ? null : <View style={styles.open}><Icon name="chevron-down" tone="action" box={size.iconSmall} /></View>}</Tap>
        {here ? <Arrive fast rise={8}><View style={styles.inside}>{x.w ? <For w={x.w} /> : null}
          <View style={roomy ? styles.names : styles.pics}>{x.moves.map((m) => <Tap key={m.key} testID={`look-${m.id}`} label={`${nameOf(m.id)}. See how`} onPress={() => go('movement', { id: m.id })} style={roomy ? styles.named : styles.pic}>{roomy ? null : <View style={styles.spot}><Pic id={m.id} box={k.spotSmall} plain playing={false} /></View>}{narrow && !roomy ? null : <Txt role={roomy ? 'body' : 'caption'} maxFontSizeMultiplier={roomy ? undefined : 1.2} style={roomy ? undefined : styles.center}>{nameOf(m.id)}</Txt>}</Tap>)}</View>{narrow && !roomy ? <Txt role="meta">{`${x.moves.map((m, i) => (i ? nameOf(m.id).toLowerCase() : nameOf(m.id))).join(', ')}.`}</Txt> : null}
          {x.w && swapsFor(s, x.w).length ? <Tap testID="suits" label={`${plural(swapsFor(s, x.w).length, 'movement')} may not suit you now. Look at it`} onPress={() => go('day', { id: x.w!.id })} style={styles.suits}><Icon name="shield-check" tone="care" /><Txt tone="care" role="bodyStrong" style={styles.grow}>{`${plural(swapsFor(s, x.w).length, 'movement')} may not suit you now`}</Txt><Icon name="chevron-right" tone="care" box={size.iconSmall} /></Tap> : null}
          <Button testID="start" icon="play" label="Start" spoken={`Start ${x.name}`} onPress={x.begin} />{warm.length ? <Txt role="meta" style={styles.center}>{`Begins with ${plural(warm.length, 'easy movement')}. You can skip it.`}</Txt> : null}</View></Arrive> : null}
      </View>; })}</View>
      {one ? null : <Button testID="to-plan" label="Plan your week" onPress={() => go('plan')} />}</View>}
    <View>{([['library', 'dumbbell', 'Every movement', () => go('library')], ['snacks', 'timer', 'Pick a muscle and a few minutes', () => go('snacks')], ['ask', 'message-circle', 'Ask Coach for one', () => coach(true)]] as const).map(([id, icon, title, to]) => <Tap key={id} testID={`go-${id}`} label={title} onPress={to} style={styles.row}><View style={styles.mark}><Icon name={icon} tone="action" /></View><Txt role="bodyStrong" style={styles.grow}>{title}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap>)}</View>
  </Top>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, list: { gap: space.s12 }, panel: { ...sizes.panel, padding: space.s20, gap: space.s16 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, open: { ...sizes.cellMark, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, inside: { gap: space.s16 }, suits: { ...sizes.note, backgroundColor: c.careSoft, flexDirection: 'row', alignItems: 'center', gap: space.s8, padding: space.s12, minHeight: size.target },
  pics: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -space.s4 }, pic: { flex: 1, alignItems: 'center', gap: space.s4 }, spot: { width: k.round - space.s20, height: k.round - space.s20, borderRadius: k.round, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, names: { gap: space.s4 }, named: { minHeight: size.target, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s16, ...sizes.rowSmall }, mark: { ...sizes.glass, backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center' },
}));
