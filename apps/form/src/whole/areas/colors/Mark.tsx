// The mark of a body part: its color, and always its own shape too. One mark is one set.
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { shapes } from '../../../movements/library.tokens';
import { sayAmount, sayLoad, saySet } from '../../core/facts';
import { useForm } from '../../core/store';
import type { SetGoal } from '../../core/types';
import { Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { TextScaleOverride } from '../../../variants/a/theme';
import { colorOf, keptOf, partName, partOf, parts, type Counts, type Part } from './keep';
import { colors, sizes, stroke, view } from './tokens';

/** Whether sets are colored, and the color of each part. Every screen asks here. */
export function usePartColors() {
  const { s } = useForm(), kept = s.areas.colors;
  return useMemo(() => { const k = keptOf({ areas: { colors: kept } }); return { on: k.on, of: (part: Part) => colors[colorOf(k, part)] }; }, [kept]);
}
/** `plan` is a set still to come: the edge, with nothing in it. */
export function Mark({ part, box = sizes.mark, plan, as }: { part: Part; box?: number; plan?: boolean; /** Another color, to choose from. */ as?: keyof typeof colors }) {
  const { of } = usePartColors(), { c, scale } = useLook(), tone = as ? colors[as] : of(part), wide = Math.round(box * Math.min(sizes.grow, scale));
  return <Svg testID={`mark-${part}${plan ? '-plan' : ''}`} width={wide} height={wide} viewBox={view} accessible={false}><Path d={shapes[part]} fill={plan ? c.panel : tone.strong} stroke={tone.edge} strokeWidth={plan ? stroke.plan : stroke.done} /></Svg>;
}
/** A row of marks. It wraps, so every set is there to count. */
export function Dots({ list, box, label }: { list: readonly { part: Part; plan?: boolean }[]; box?: number; label?: string }) {
  const styles = useStyles();
  return <View accessible={!!label} accessibilityLabel={label} aria-hidden={label ? undefined : true} style={styles.dots}>{list.map((x, i) => <Mark key={i} {...x} box={box} />)}</View>;
}
/** One workout in a line, movement by movement in the order it was done. */
export function WorkoutDots({ moves, label }: { moves: readonly { id: string; sets: readonly unknown[] }[]; label: string }) {
  const styles = useStyles();
  return <View testID="workout-dots" accessible accessibilityLabel={label} style={styles.groups}>{moves.map((m, i) => <View key={i} style={styles.dots}>{m.sets.map((_, n) => <Mark key={n} part={partOf(m.id)} box={sizes.markSmall} />)}</View>)}</View>;
}
/** What the marks stand for, with a count: "Legs 5". */
export function PartKey({ counts, all }: { counts: Counts; /** Parts with nothing too. */ all?: boolean }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View testID="part-key" style={styles.key}>{parts.filter((p) => all || counts[p]).map((p) => <View key={p} accessible accessibilityLabel={`${partName[p]}, ${counts[p]} ${counts[p] === 1 ? 'set' : 'sets'}`} style={[styles.one, roomy && styles.half]}><Mark part={p} box={sizes.markKey} plan={!counts[p]} /><Txt role="meta">{partName[p]}</Txt><Txt role="bodyStrong" digits>{`${counts[p]}`}</Txt></View>)}</View>;
}
export const PartTag = ({ id, words }: { id: string; words?: string }) => { const styles = useStyles(), p = partOf(id); return <View style={styles.tag}><View style={sizes.beside}><Mark part={p} box={sizes.markKey} /></View><Txt role="meta" tone="soft" style={styles.shrink}>{words ?? partName[p]}</Txt></View>; };
/** The sets of a movement: the reps sit in the part's own shape, and the weight is under it. */
export function ShapeSets({ id, sets }: { id: string; sets: readonly SetGoal[] }) {
  const { s } = useForm(), { of } = usePartColors(), styles = useStyles(), part = partOf(id), units = s.profile.units, tone = of(part);
  return <View style={styles.sets}>{sets.map((x, i) => { const [n, ...word] = sayAmount(x).split(' ');
    return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, id, units)}, ${partName[part]}`} style={styles.set}>
      <View style={styles.disc}><Svg width={sizes.disc} height={sizes.disc} viewBox={view} style={styles.under}><Path d={shapes[part]} fill={tone.soft} stroke={tone.edge} strokeWidth={4} /></Svg><View style={part === 'middle' || part === 'legs' ? styles.low : undefined}><TextScaleOverride fontScale={1}><Txt role="button" digits style={sizes.number}>{n}</Txt></TextScaleOverride></View></View>
      <Txt role="caption" tone="soft">{word.join(' ')}</Txt>{x.load ? <Txt role="meta" digits>{sayLoad(x, id, units)}</Txt> : null}</View>; })}</View>;
}
/** A soft round of the part's tint behind a small person. */
export function Round({ id, children }: { id: string; children: ReactNode }) { const { of } = usePartColors(), styles = useStyles(); return <View style={[styles.round, { backgroundColor: of(partOf(id)).soft }]}>{children}</View>; }

const useStyles = makeStyles(() => ({
  dots: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', ...sizes.dots }, groups: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', ...sizes.group },
  key: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', ...sizes.key }, one: { flexDirection: 'row', alignItems: 'center', gap: space.s8, ...sizes.third }, half: sizes.half, tag: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s4, flexShrink: 1 }, shrink: { flexShrink: 1 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24, rowGap: space.s12 }, set: { alignItems: 'center' }, disc: { width: sizes.disc, height: sizes.disc, alignItems: 'center', justifyContent: 'center' }, under: { position: 'absolute' }, low: sizes.low,
  round: { ...sizes.round, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
}));
