// Parts used by more than one screen: the line-up of small people, sets as a log, and the two ways to change a number.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { nameOf, sayAmount, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { k, sizes } from './tokens';
import { Whole } from './whole';

/** The same person, small, once for each movement. It lists what there is, marks the one on the stage, and picks another. */
export function Lineup({ ids, at, onPick, done, testID = 'lineup', label }: { ids: readonly string[]; at: number; onPick: (i: number) => void; /** Carries a tick. */ done?: (i: number) => boolean; testID?: string; label: string }) {
  const styles = useStyles(), { roomy, narrow, calm } = useLook(), scroll = useRef<ScrollView>(null), [wide, setWide] = useState(0), box = narrow || roomy ? k.figureSmall : k.figure, room = wide - size.gutter * 2, each = ids.length <= 5 && room > 0 ? Math.max(room / ids.length, box) : k.lineup;
  useEffect(() => { if (wide && ids.length > 5) scroll.current?.scrollTo({ x: Math.max(0, size.gutter + each * (at + 0.5) - wide / 2), animated: !calm }); }, [at, calm, each, ids.length, wide]);
  return <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} testID={testID} accessibilityRole="tablist" accessibilityLabel={label} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={styles.lineup} contentContainerStyle={styles.lineupRow}>
    {ids.map((id, i) => { const on = i === at; return <Tap key={`${id}-${i}`} role="tab" testID={`${testID}-${i}`} chosen={on} label={`${nameOf(id)}, ${i + 1} of ${ids.length}${done?.(i) ? ', done' : ''}`} onPress={() => onPick(i)} style={[styles.one, { width: each }]}>
      <View><View style={on ? null : styles.faded}><Pic id={id} box={box} plain playing={false} /></View>{done?.(i) ? <View style={styles.tick}><Icon name="circle-check" tone="action" box={size.iconSmall} /></View> : null}</View>
      <View style={[styles.mark, on && styles.markOn]} />
      {narrow || roomy ? null : <Txt role="caption" tone={on ? 'ink' : 'soft'} numberOfLines={2} maxFontSizeMultiplier={k.lineupWords} style={styles.center}>{nameOf(id)}</Txt>}
    </Tap>; })}
  </ScrollView>;
}

/** Two days beside each other, set by set, so a change can be seen. With large text they go under each other. */
export function SetTable({ id, sets, title, then, now }: { id: string; sets: readonly SetGoal[]; title: string; then?: { title: string; sets: readonly SetGoal[] } | null; /** The set that comes next. */ now?: number }) {
  const styles = useStyles(), { s } = useForm(), { roomy, narrow } = useLook(), both = narrow && !!then, say = (x?: SetGoal) => (x ? saySet(x, id, s.profile.units) : '');
  if (roomy) return <View style={styles.stack}>{[{ title, sets }, ...(then ? [then] : [])].map((part) => <View key={part.title} style={styles.pile}><Whole lead><Txt role="meta" tone="soft">{part.title}</Txt></Whole>{part.sets.map((x, i) => <Whole key={i}><Txt role="bodyStrong" digits>{`Set ${i + 1}: ${say(x)}`}</Txt></Whole>)}</View>)}</View>;
  return <View style={styles.pile}>
    <Whole lead style={styles.cols}><View style={styles.setName} /><Txt role="meta" tone="soft" style={styles.col}>{title}</Txt>{then ? <Txt role="meta" tone="soft" style={styles.col}>{then.title}</Txt> : null}</Whole>
    {Array.from({ length: Math.max(sets.length, then?.sets.length ?? 0) }, (_, i) => <Whole key={i} accessible accessibilityLabel={[`Set ${i + 1}`, sets[i] ? `${title}: ${say(sets[i])}` : '', then?.sets[i] ? `${then.title}: ${say(then.sets[i])}` : ''].filter(Boolean).join('. ')} style={[styles.cols, styles.line]}>
      <Txt role="meta" tone={i === now ? 'action' : 'soft'} digits style={styles.setName}>{`Set ${i + 1}`}</Txt><Txt role={both ? 'meta' : 'bodyStrong'} digits style={styles.col}>{say(sets[i])}</Txt>{then ? <Txt role={both ? 'meta' : 'body'} tone="soft" digits style={styles.col}>{say(then.sets[i])}</Txt> : null}</Whole>)}
  </View>;
}

/** A number with less and more. Side by side it stands as a column; with large text it is a row with its name first. */
export function Dial({ value, unit, label, less, more, lessOff, testID, tight, onType }: { value: string; unit: string; label: string; less: () => void; more: () => void; lessOff?: boolean; testID: string; /** Two stay beside each other even with the largest text, on a small phone. */ tight?: boolean; /** Tapping the number itself opens a page to type it. */ onType?: () => void }) {
  const styles = useStyles(), { narrow, roomy } = useLook(), act = (e: { nativeEvent: { actionName: string } }) => (e.nativeEvent.actionName === 'increment' ? more : less)();
  const down = <Tap testID={`${testID}-down`} label={`Less, ${label}`} disabled={lessOff} onPress={less} down={styles.stepDown} style={[styles.step, narrow && styles.stepNarrow, lessOff && styles.off]}><Icon name="minus" /></Tap>, up = <Tap testID={`${testID}-up`} label={`More, ${label}`} onPress={more} down={styles.stepDown} style={[styles.step, narrow && styles.stepNarrow]}><Icon name="plus" /></Tap>;
  const shared = { accessibilityRole: 'adjustable' as const, accessibilityLabel: label, accessibilityValue: { text: `${value} ${unit}` }, accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }], onAccessibilityAction: act };
  const press = (inside: ReactNode, style?: object) => (onType ? <Tap testID={`${testID}-type`} label={`${value} ${unit}. Type it`} onPress={onType} style={style}>{inside}</Tap> : <View style={style}>{inside}</View>);
  if (roomy && !tight) return <View {...shared} style={styles.dialRow}><Txt style={styles.grow} numberOfLines={1}>{unit}</Txt>{down}{press(<Txt role="sectionTitle" digits testID={testID} style={styles.dialNumber}>{value}</Txt>)}{up}</View>;
  return <View {...shared} style={styles.dial}>{down}{press(<><Txt role={narrow ? 'sectionTitle' : 'value'} digits testID={testID} numberOfLines={1} maxFontSizeMultiplier={tight ? 1.3 : undefined}>{value}</Txt><Txt role="caption" tone="soft" numberOfLines={1} maxFontSizeMultiplier={tight ? 1.3 : undefined}>{unit}</Txt></>, styles.dialMid)}{up}</View>;
}
/** The reps or seconds, and the weight, of one set. */
export function SetDials({ id, set, onChange, testID = '' }: { id: string; set: SetGoal; onChange: (next: SetGoal) => void; testID?: string }) {
  const styles = useStyles(), { s } = useForm(), { roomy } = useLook(), timed = set.secs !== undefined, [amount, ...unit] = sayLoad(set, id, s.profile.units).split(' ');
  return <View style={[styles.dials, roomy && styles.stack]}>
    {timed ? <Dial testID={`${testID}secs`} label="seconds" unit="seconds" value={`${set.secs}`} lessOff={set.secs! <= 5} less={() => onChange({ ...set, secs: Math.max(5, set.secs! - 5) })} more={() => onChange({ ...set, secs: set.secs! + 5 })} />
      : <Dial testID={`${testID}reps`} label="reps" unit="reps" value={`${set.reps ?? 0}`} lessOff={(set.reps ?? 0) <= 1} less={() => onChange({ ...set, reps: Math.max(1, (set.reps ?? 1) - 1) })} more={() => onChange({ ...set, reps: (set.reps ?? 0) + 1 })} />}
    {set.load ? <Dial testID={`${testID}load`} label="weight" unit={unit.join(' ')} value={amount} lessOff={set.load <= 5} less={() => onChange({ ...set, load: Math.max(5, set.load! - 5) })} more={() => onChange({ ...set, load: set.load! + 5 })} /> : null}
  </View>;
}
/** A few choices as plain words in a row, the chosen one underlined. */
export function Words<T extends string>({ options, value, onChange, label, testID }: { options: readonly { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string; testID: string }) {
  const styles = useStyles(), { calm } = useLook(), row = useRef<ScrollView>(null), spots = useRef<Record<string, { x: number; w: number }>>({}), wide = useRef(0), put = useRef(false);
  // The word you are on is always whole and in view, with a little of the next one beside it.
  const show = () => { const at = spots.current[value]; if (!at || !wide.current) return; row.current?.scrollTo({ x: Math.max(0, at.x + at.w / 2 - wide.current / 2), animated: put.current && !calm }); put.current = true; }; useEffect(show, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={label} onLayout={(e) => { wide.current = e.nativeEvent.layout.width; show(); }} style={styles.words}>{options.map((o) => <View key={o.id} onLayout={(e) => { const { x, width: w } = e.nativeEvent.layout; spots.current[o.id] = { x, w }; if (o.id === value) show(); }}><Tap role="radio" testID={`${testID}-${o.id}`} label={o.label} chosen={o.id === value} onPress={() => onChange(o.id)} style={styles.word}><Txt role="bodyStrong" tone={o.id === value ? 'ink' : 'soft'}>{o.label}</Txt><View style={[styles.under, o.id === value && styles.markOn]} /></Tap></View>)}</ScrollView>;
}
/** One line to press, with no box around it. */
export function Line({ title, sub, left, right, onPress, testID, tone }: { title: string; sub?: string; left?: ReactNode; right?: ReactNode; onPress?: () => void; testID?: string; tone?: 'stop' }) {
  const styles = useStyles(), inside = <>{left}<View style={styles.grow}><Txt role="bodyStrong" tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{right ?? (onPress ? <Icon name="chevron-right" tone="soft" box={size.iconSmall} /> : null)}</>;
  return onPress ? <Tap testID={testID} label={[title, sub].filter(Boolean).join(', ')} onPress={onPress} style={styles.row}>{inside}</Tap> : <View testID={testID} style={styles.row}>{inside}</View>;
}
export function Lines({ children }: { children: ReactNode[] | ReactNode }) { const styles = useStyles(); return <View style={styles.lines}>{(Array.isArray(children) ? children.flat() : [children]).filter(Boolean).map((child, i) => <Whole key={i} style={i ? styles.lineTop : null}>{child}</Whole>)}</View>; }
export const sayOne = (set: SetGoal) => sayAmount(set);

const useStyles = makeStyles(({ c, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, off: sizes.off, faded: sizes.faded,
  lineup: { flexGrow: 0 }, lineupRow: { paddingHorizontal: size.gutter }, one: { alignItems: 'center', gap: space.s4, minHeight: size.target }, mark: { ...sizes.mark }, markOn: { backgroundColor: c.action }, tick: { position: 'absolute', top: 0, right: space.s8 },
  stack: { flexDirection: 'column', gap: space.s16 }, pile: { gap: space.s4 }, cols: { flexDirection: 'row', gap: space.s8, alignItems: 'baseline' as const }, line: { ...sizes.line }, setName: sizes.setName, col: { flex: 1 },
  step: { ...sizes.step, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, stepNarrow: sizes.stepNarrow, stepDown: { backgroundColor: c.quietDown }, dialRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8, ...sizes.dialRow }, dialNumber: { ...sizes.number, textAlign: 'center' as const },
  dial: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, dialMid: { alignItems: 'center', flexShrink: 1 }, dials: { flexDirection: 'row', gap: narrow ? space.s12 : space.s24 },
  words: { flexGrow: 0 }, word: { minHeight: size.target, justifyContent: 'center', alignItems: 'center', marginRight: narrow ? space.s16 : space.s20 }, under: { height: sizes.mark.height, borderRadius: sizes.mark.borderRadius, alignSelf: 'stretch' },
  row: { minHeight: size.button, paddingVertical: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, lines: {}, lineTop: { borderTopWidth: size.line, borderTopColor: c.line },
}));
