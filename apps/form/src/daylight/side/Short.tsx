// A few minutes, where someone is. The part to work is on one side and the person doing it on the other. How long, what is at hand, go.
import { type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import type { Family, MovementItem } from '../../movements/contract';
import { movementById, movements } from '../../movements/data/movements';
import { NUMBER, places, sayShort, shortFor, whyNone, type Short as Session } from '../../whole/areas/snacks/sessions';
import type { Minutes, Where } from '../../whole/areas/snacks/keep';
import { gentle } from '../../whole/areas/snacks/week';
import { avoids, limits } from '../../whole/core/care';
import { nameOf, plannedFrom } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { lifeFor } from '../shared/training/life';
import { Aside } from './Aside';
import { Flow, PartNames, Steady, Top, Word, Words } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

type Part = Family | 'any'; type Kept = { part: Part; where: Where; minutes: Minutes; turn: number }; const begin: Kept = { part: 'any', where: 'standing', minutes: 3, turn: 0 };
const parts: readonly { id: Part; label: string }[] = [{ id: 'any', label: 'All over' }, { id: 'legs', label: 'Legs' }, { id: 'hips', label: 'Hips' }, { id: 'chest', label: 'Chest' }, { id: 'back', label: 'Back' }, { id: 'arms', label: 'Arms' }, { id: 'middle', label: 'Middle' }], lengths = [{ id: '2', label: '2' }, { id: '3', label: '3' }, { id: '5', label: '5' }] as const, WHERE: readonly Where[] = ['standing', 'wall', 'chair', 'floor'];
const onFloor = (m: MovementItem) => limits.floor.out(m);
/** What suits this part and this place, the ones someone knows first. Weights only when their workouts already use them. */
function suited(f: Facts, part: Family, where: Where): string[] {
  const before = new Set([...f.sessions, ...f.workouts].flatMap((x) => x.moves.map((m) => m.id))), weights = [...before].some((id) => movementById[id]?.gear.includes('dumbbells'));
  const here = (m: MovementItem) => (where === 'floor' ? onFloor(m) && m.gear.every((g) => g === 'dumbbells' && weights) : !onFloor(m) && (places[where].list.includes(m.id) || (where === 'standing' ? m.gear.every((g) => g === 'dumbbells' && weights) : m.gear.length > 0 && m.gear.every((g) => g === where))));
  return movements.filter((m) => m.family === part && here(m) && gentle(f, m.id) && (m.level < 3 || (before.has(m.id) && !f.profile.limits.length))).sort((a, b) => Number(before.has(b.id)) - Number(before.has(a.id)) || a.level - b.level).map((m) => m.id);
}
const has = (f: Facts, part: Part, where: Where) => (where !== 'floor' || !avoids(f, 'floor')) && (part === 'any' ? !!shortFor(f, { where, minutes: 3, turn: 0 }) : suited(f, part, where).length > 0);
function build(f: Facts, { part, where, minutes, turn }: Kept): Session | null {
  if (part === 'any') return shortFor(f, { where, minutes, turn }); const all = suited(f, part, where), many = Math.min(3, minutes, all.length); if (!many) return null;
  const from = (turn * many) % all.length, ids = [...all.slice(from), ...all.slice(0, from)].slice(0, many);
  return { id: null, name: `${NUMBER[minutes]} minutes, ${parts.find((x) => x.id === part)!.label.toLowerCase()}`, minutes, snack: true, moves: ids.map((id, i) => { const m = plannedFrom(id), sets = Math.floor(minutes / many) + (i < minutes % many ? 1 : 0); return { ...m, key: `short-${id}`, sets: Array.from({ length: sets }, () => ({ ...m.sets[0] })) }; }) };
}

/** What is chosen now, kept to what someone can do. Start in the bar begins it. */
export function useShort() {
  const { s, mine } = useForm(), [kept, keep] = mine('side-short', begin), open = parts.filter((p) => WHERE.some((w) => has(s, p.id, w))), part = open.some((p) => p.id === kept.part) ? kept.part : open[0]?.id ?? 'any', at = WHERE.filter((w) => has(s, part, w)), where = at.includes(kept.where) ? kept.where : at[0] ?? 'standing', plan = s.profile.onHold ? null : build(s, { ...kept, part, where });
  return { kept, keep, open, part, at, where, plan };
}
export function Short() {
  const { s, go } = useForm(), { kept, keep, open, part, at, where, plan } = useShort(), styles = useStyles(), { height } = useWindowDimensions(), { top, bottom } = useSpot(), { calm, roomy, short: low } = useLook(), { seam, gap, edge } = useSeam(), showing = useShowing(), { onHold } = s.profile;
  const rounds = useRounds(plan?.moves.length ?? 1, showing && !calm), m = plan?.moves[rounds.at] ?? plan?.moves[0], total = part === 'any' ? 9 : suited(s, part, where).length, set = (x: Partial<Kept>) => keep({ turn: 0, ...x }), high = height - top - k.row - bottom - k.shortRows * (roomy ? k.cue : 1);
  if (onHold || !plan || !m) return <View testID="snacks" style={styles.page}><Top /><View style={[styles.none, { paddingHorizontal: edge }]}><Txt role="pageTitle" accessibilityRole="header">Short sessions</Txt><Txt>{onHold ? 'Check with a doctor first, even for a few minutes.' : whyNone(s)}</Txt><Button kind="quiet" testID="to-body" label="Body and health" onPress={() => go('body')} /></View></View>;
  const across = low || roomy, move = <View testID="short-move" style={styles.detail}><Txt role={low || roomy ? 'bodyStrong' : 'sectionTitle'}>{nameOf(m.id)}</Txt><PartNames id={m.id} tone="ink" />{low || roomy ? null : <Txt role="bodyStrong" tone="action">{lifeFor(s, m.id).words}</Txt>}<Txt role="meta" tone="soft">{sayShort(m)}</Txt>{total > plan.moves.length ? <Word testID="another" icon="repeat" label="Others" spoken="Show me other movements" onPress={() => keep({ turn: kept.turn + 1 })} /> : null}</View>;
  const row = (title: string, children: ReactNode) => <View style={[styles.row, roomy && styles.rowTall]}><View style={roomy ? undefined : { width: seam + gap - edge }}><Steady to={k.chrome}><Txt role="bodyStrong">{title}</Txt></Steady></View>{children}</View>;
  return <View testID="snacks" style={styles.page}><Top /><Flow>{low ? null : <View style={{ paddingHorizontal: edge }}><Txt role="pageTitle" accessibilityRole="header">A few minutes</Txt></View>}
    {across ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.across} contentContainerStyle={{ paddingHorizontal: edge }}><Steady to={k.big}><Words testID="part" label="What to work" options={open} value={part} onChange={(id) => set({ part: id })} style={styles.one} /></Steady></ScrollView> : null}
    <Aside mirror tint={tone.today} id={m.id} h={Math.max(across ? k.acrossLeast : k.shortLeast, high)} detail={across ? undefined : move}>
      {across ? move : <View accessibilityRole="radiogroup" accessibilityLabel="What to work" style={styles.parts}>{open.map((p) => { const on = p.id === part; return <Tap key={p.id} role="radio" chosen={on} testID={`part-${p.id}`} label={p.label} onPress={() => set({ part: p.id })} style={[styles.part, on && styles.partOn]}><Steady to={k.big}><Txt role={on ? 'sectionTitle' : 'body'} tone={on ? 'ink' : 'soft'}>{p.label}</Txt></Steady></Tap>; })}</View>}</Aside>
    <View style={[styles.rows, { paddingHorizontal: edge }]}>{row('Minutes', <Words testID="minutes" label="How many minutes" options={lengths} value={`${kept.minutes}`} onChange={(n) => set({ minutes: Number(n) as Minutes })} />)}
      {row('What you have', <Words testID="where" label="What you have" options={at.map((w) => ({ id: w, label: places[w].label }))} value={where} onChange={(w) => set({ where: w })} style={styles.grow} />)}</View></Flow></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, none: { gap: space.s16 }, across: { flexGrow: 0, marginBottom: space.s8 }, one: { flexWrap: 'nowrap' }, detail: { gap: space.s2 }, parts: { paddingTop: space.s8 }, part: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: space.s12, marginLeft: -space.s12, ...sizes.setRow }, partOn: { backgroundColor: tone.days },
  rows: { paddingTop: space.s8 }, row: { flexDirection: 'row', alignItems: 'center', minHeight: size.target }, rowTall: { flexDirection: 'column', alignItems: 'flex-start' },
}));
