// A few minutes, where someone is. The part to work is on one side and the person doing it on the other. How long, what is at hand, go.
import { type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { sayShort, whyNone } from '../../whole/areas/snacks/sessions';
import type { Minutes } from '../../whole/areas/snacks/keep';
import { nameOf } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { lifeFor } from '../shared/training/life';
import { around, aroundFor, bodyParts, choices, few, type Pick } from '../shared/training/short';
import { Aside } from './Aside';
import { Flow, Foot, PartNames, Steady, Top, Word, Words } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

type Kept = Pick; const begin: Kept = { part: 'all', around: 'standing', minutes: 3, turn: 0 }, lengths = [{ id: '2', label: '2' }, { id: '3', label: '3' }, { id: '5', label: '5' }] as const;

/** What is chosen now, kept to what someone can do. */
function useShort() {
  const { s, mine } = useForm(), [kept, keep] = mine('side-short', begin), open = bodyParts.filter((p) => aroundFor(s, p.id).length), part = open.some((p) => p.id === kept.part) ? kept.part : open[0]?.id ?? 'all', at = aroundFor(s, part), where = at.includes(kept.around) ? kept.around : at[0] ?? 'standing', now = { ...kept, part, around: where }, plan = s.profile.onHold ? null : few(s, now);
  return { kept, keep, open, part, at, where, plan, total: choices(s, now) };
}
export function Short() {
  const { s, go } = useForm(), { start, live } = useWorkout(), { kept, keep, open, part, at, where, plan, total } = useShort(), styles = useStyles(), { height } = useWindowDimensions(), { top, bottom } = useSpot(), { calm, roomy, short: low } = useLook(), { seam, gap, edge } = useSeam(), showing = useShowing(), { onHold } = s.profile;
  const rounds = useRounds(plan?.moves.length ?? 1, showing && !calm), m = plan?.moves[rounds.at] ?? plan?.moves[0], set = (x: Partial<Kept>) => keep({ turn: 0, ...x }), high = height - top - k.row - bottom - (k.foot - space.s24) - k.shortRows * (roomy ? k.cue : 1);
  if (onHold || !plan || !m) return <View testID="snacks" style={styles.page}><Top /><View style={[styles.none, { paddingHorizontal: edge }]}><Txt role="pageTitle" accessibilityRole="header">Short sessions</Txt><Txt>{onHold ? 'Check with a doctor first, even for a few minutes.' : whyNone(s)}</Txt><Button kind="quiet" testID="to-body" label="Body and health" onPress={() => go('body')} /></View></View>;
  const across = low || roomy, move = <View testID="short-move" style={styles.detail}><Txt role={low || roomy ? 'bodyStrong' : 'sectionTitle'}>{nameOf(m.id)}</Txt><PartNames id={m.id} tone="ink" />{low || roomy ? null : <Txt role="bodyStrong" tone="action">{lifeFor(s, m.id).words}</Txt>}<Txt role="meta" tone="soft">{sayShort(m)}</Txt>{total > plan.moves.length ? <Word testID="another" icon="repeat" label="Others" spoken="Show me other movements" onPress={() => keep({ turn: kept.turn + 1 })} /> : null}</View>;
  const row = (title: string, children: ReactNode) => <View style={[styles.row, roomy && styles.rowTall]}><View style={roomy ? undefined : { width: seam + gap - edge }}><Steady to={k.chrome}><Txt role="bodyStrong">{title}</Txt></Steady></View>{children}</View>;
  return <View testID="snacks" style={styles.page}><Top /><Flow foot>{low ? null : <View style={{ paddingHorizontal: edge }}><Txt role="pageTitle" accessibilityRole="header">A few minutes</Txt></View>}
    {across ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.across} contentContainerStyle={{ paddingHorizontal: edge }}><Steady to={k.big}><Words testID="part" label="What to work" options={open} value={part} onChange={(id) => set({ part: id })} style={styles.one} /></Steady></ScrollView> : null}
    <Aside mirror tint={tone.today} id={m.id} h={Math.max(across ? k.acrossLeast : k.shortLeast, high)} detail={across ? undefined : move}>
      {across ? move : <View accessibilityRole="radiogroup" accessibilityLabel="What to work" style={styles.parts}>{open.map((p) => { const on = p.id === part; return <Tap key={p.id} role="radio" chosen={on} testID={`part-${p.id}`} label={p.label} onPress={() => set({ part: p.id })} style={[styles.part, on && styles.partOn]}><Steady to={k.big}><Txt role={on ? 'sectionTitle' : 'body'} tone={on ? 'ink' : 'soft'}>{p.label}</Txt></Steady></Tap>; })}</View>}</Aside>
    <View style={[styles.rows, { paddingHorizontal: edge }]}>{row('Minutes', <Words testID="minutes" label="How many minutes" options={lengths} value={`${kept.minutes}`} onChange={(n) => set({ minutes: Number(n) as Minutes })} />)}
      <Words testID="where" label="What you have" options={at.map((w) => ({ id: w, label: around[w].label }))} value={where} onChange={(w) => set({ around: w })} /></View></Flow>
    <Foot><Button testID="start-few" icon="play" label={live ? 'Keep going' : `Start ${kept.minutes} minutes`} onPress={() => (live ? start() : start(plan))} style={styles.grow} /></Foot></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, none: { gap: space.s16 }, across: { flexGrow: 0, marginBottom: space.s8 }, one: { flexWrap: 'nowrap' }, detail: { gap: space.s2 }, parts: { paddingTop: space.s8 }, part: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: space.s12, marginLeft: -space.s12, ...sizes.setRow }, partOn: { backgroundColor: tone.days },
  rows: { paddingTop: space.s8 }, row: { flexDirection: 'row', alignItems: 'center', minHeight: size.target }, rowTall: { flexDirection: 'column', alignItems: 'flex-start' },
}));
