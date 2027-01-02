// The small pieces every screen of this design is made of: the numbered steps, the round pictures, the rows and the tab bar.
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, View, useWindowDimensions } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { countSets, nameOf, plural, saySet } from '../../whole/core/facts';
import type { DoneMove, PlannedMove, SetGoal } from '../../whole/core/types';
import { useForm } from '../../whole/core/store';
import { Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { k, sizes, tone } from './tokens';

/** How tall the stage is: a share of the screen, less of it when words are large. */
export function useStage(share: number) { const { height } = useWindowDimensions(), { roomy } = useLook(); return Math.round(Math.max(k.least, height * (roomy ? Math.min(share, k.roomy) : share))); }

/* ---------------- the steps across the top ---------------- */

export type StepOf = { id: string; sets: number; done: number };
/** One number for each movement, its sets as small dots on the way to the next, and a flag at the end. */
export function Steps({ moves, at, set, resting, onPress }: { moves: readonly StepOf[]; at: number; set: number; resting?: boolean; onPress?: () => void }) {
  const styles = useStyles(), { narrow } = useLook(), total = moves.reduce((n, m) => n + m.sets, 0), logged = moves.reduce((n, m) => n + m.done, 0), over = at >= moves.length, many = moves.length > 6 || (narrow && moves.length > 4);
  const said = over ? `All ${total} sets are done` : `Movement ${at + 1} of ${moves.length}, ${nameOf(moves[at].id)}, set ${Math.min(set + 1, moves[at].sets)} of ${moves[at].sets}. ${logged} of ${total} sets done`;
  return <Tap testID="steps" label={`${said}. See every movement`} onPress={onPress} style={styles.steps}>
    {moves.map((m, i) => { const all = m.done >= m.sets, now = i === at; return <View key={`${m.id}-${i}`} style={[styles.leg, { flexGrow: many && !now ? 1 : m.sets + 1 }]}>
      <View style={[styles.mark, now ? styles.markNow : all && styles.markDone]}>{all && !now ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : <Txt role="bodyStrong" digits maxFontSizeMultiplier={1} tone={now ? 'onAction' : 'ink'}>{i + 1}</Txt>}</View>
      <View style={styles.dots}>{many && !now ? <View style={styles.dash} /> : Array.from({ length: m.sets }, (_, n) => <View key={n} style={[styles.set, n < m.done ? styles.setDone : now && n === set && !resting ? styles.setNow : null]} />)}</View>
    </View>; })}
    <View style={[styles.mark, over && styles.markDone]}><Icon name="flag" tone={over ? 'onAction' : 'soft'} box={size.iconSmall - 2} /></View>
  </Tap>;
}

/* ---------------- pictures of movements ---------------- */

/** A small person on a round tone, a little taller than the spot they stand on. */
export function Round({ id, small, playing = false, on }: { id: string; small?: boolean; playing?: boolean; on?: boolean }) {
  const styles = useStyles(), spot = small ? k.spotSmall : k.spot, art = small ? k.roundSmall : k.round;
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.round, { width: art, height: art }]}>
    <View style={[styles.spot, { width: spot, height: spot, borderRadius: spot / 2, backgroundColor: tone[movementById[id]?.family ?? 'legs'] }, on && styles.spotOn]} /><Pic id={id} box={art} playing={playing} plain />
  </View>;
}
/** Today's movements side by side. A tap brings one onto the stage. */
export function Picks({ ids, at, onPick, label }: { ids: readonly string[]; at: number; onPick: (i: number) => void; label: string }) {
  const styles = useStyles(), { width } = useLook(), small = (width - size.gutter * 2) / ids.length < k.round + space.s4, tight = (width - size.gutter * 2) / ids.length < k.roundSmall;
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.picks, tight && styles.picksWrap]}>{ids.map((id, i) => <Tap key={`${id}-${i}`} role="radio" testID={`pick-${i}`} label={nameOf(id)} chosen={i === at} onPress={() => onPick(i)}><Round id={id} small={small} on={i === at} playing={i === at} /></Tap>)}</View>;
}
/** "Front thighs, glutes": the parts of the body a movement is for. */
export const partsOf = (id: string) => { const m = movementById[id]; if (!m) return ''; const list = m.main.slice(0, 2).map((x) => muscles[x].short); return list.map((x, i) => (i ? x.toLowerCase() : x)).join(', '); };
/** The movements of a workout with the parts they work. The lit one is on the stage, and the light slides to the next with the person. */
export function Lit({ rows, at, onPick, onSwap, testID }: { /** Puts another movement in place of the lit one. */ onSwap?: (i: number) => void; rows: readonly { key: string; id: string; right: string; /** All done. */ done?: boolean; /** Something to know first. */ care?: string | null; /** What it is for. */ note?: string }[]; at: number; onPick: (i: number) => void; testID?: string }) {
  const styles = useStyles(), { calm, roomy } = useLook(), [spots, setSpots] = useState<Record<number, { y: number; h: number }>>({}), [top] = useState(() => new Animated.Value(0)), [high] = useState(() => new Animated.Value(0)), now = spots[at], ready = useRef(false);
  useEffect(() => {
    if (!now) return undefined; if (!ready.current || calm) { ready.current = true; top.setValue(now.y); high.setValue(now.h); return undefined; }
    const go = { duration: k.moves, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }, run = Animated.parallel([Animated.timing(top, { toValue: now.y, ...go }), Animated.timing(high, { toValue: now.h, ...go })]); run.start(); return () => run.stop();
  }, [calm, high, now, top]);
  return <View testID={testID} accessibilityRole="radiogroup" style={styles.lits}>
    {now ? <Animated.View pointerEvents="none" style={[styles.lit, { top, height: high }]} /> : null}
    {rows.map((m, i) => { const on = i === at; return <View key={m.key} onLayout={(e) => { const { y, height: h } = e.nativeEvent.layout; setSpots((was) => (was[i]?.y === y && was[i]?.h === h ? was : { ...was, [i]: { y, h } })); }}>
      <Tap role="radio" testID={`show-${i}`} chosen={on} label={`${nameOf(m.id)}. ${partsOf(m.id)}. ${m.right}${m.care ? `. ${m.care}` : ''}${m.done ? '. Done' : ''}`} hint="Shows it above" onPress={() => onPick(i)} style={[styles.litRow, roomy && styles.litTall, on && !!onSwap && styles.litSwap]}>
        <View style={styles.litWords}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone={on ? 'action' : 'soft'}>{partsOf(m.id)}</Txt>{m.care ? <Txt role="meta" tone="care">{m.care}</Txt> : null}{m.note ? <Txt role="meta">{m.note}</Txt> : null}</View>
        <View style={styles.litEnd}><Txt role="meta" digits tone={on ? 'ink' : 'soft'} style={roomy ? undefined : styles.right}>{roomy ? m.right : m.right.replace(', ', '\n')}</Txt>{m.done ? <Icon name="circle-check" tone="action" box={size.iconSmall} /> : null}</View>
      </Tap>{on && onSwap ? <View style={styles.swap}><IconButton icon="repeat" testID="swap-it" label={`Another exercise in place of ${nameOf(m.id)}`} onPress={() => onSwap(i)} /></View> : null}</View>; })}
  </View>;
}
/** "3 × 10, 25 lb" from what is planned or done, in as few words as stay clear. */
export function brief(m: PlannedMove | DoneMove, units: 'lb' | 'kg'): string {
  const range = (list: number[]) => { const lo = Math.min(...list), hi = Math.max(...list); return lo === hi ? `${lo}` : `${lo}–${hi}`; }, secs = m.sets[0]?.secs !== undefined, loads = m.sets.map((x) => x.load ?? 0).filter(Boolean);
  const load = loads.length ? saySet({ reps: 1, load: loads[0] }, m.id, units).split(', ')[1] ?? '' : '', say = loads.length ? load.replace(/^[\d.]+/, range(loads.map((x) => (units === 'kg' ? Math.round(x / 2.205) : x)))) : '';
  return [`${m.sets.length} × ${range(m.sets.map((x) => x.secs ?? x.reps ?? 0))}${secs ? ' sec' : ''}`, say].filter(Boolean).join(', ');
}
/** A movement in a list: the picture, its name, and what there is to do. */
export function MoveRow({ m, right, sub, onPress, testID, care, done, playing }: { /** The small person moves. */ playing?: boolean; m: PlannedMove | DoneMove; right?: ReactNode; /** In place of the amounts. */ sub?: string; onPress?: () => void; testID?: string; /** Something to know before doing it. */ care?: string | null; done?: boolean }) {
  const { s } = useForm(), styles = useStyles(), { roomy, short } = useLook(), words = sub ?? brief(m, s.profile.units);
  const inside = <><Round id={m.id} small playing={playing} /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft" digits>{words}</Txt>{care ? <Txt role="meta" tone="care">{care}</Txt> : null}</View>{done ? <Icon name="circle-check" tone="action" /> : null}{right ?? (onPress && !roomy ? <Icon name="chevron-right" tone="soft" box={size.iconSmall} /> : null)}</>;
  return onPress ? <Tap testID={testID} label={`${nameOf(m.id)}, ${words}${care ? `. ${care}` : ''}`} onPress={onPress} style={[styles.row, short && styles.rowShort]}>{inside}</Tap> : <View testID={testID} style={[styles.row, short && styles.rowShort]}>{inside}</View>;
}
/** Every set of one movement in round numbers, as it was logged. */
export function SetDots({ id, sets, now, onPress }: { id: string; sets: readonly SetGoal[]; now?: number; onPress?: (i: number) => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook();
  return <View style={roomy ? styles.stack : styles.sets}>{sets.map((x, i) => { const inside = <><View style={[styles.chip, now === i && styles.chipNow]}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.1} tone={now === i ? 'onAction' : 'ink'}>{x.secs ?? x.reps ?? 0}</Txt></View><Txt role="caption" tone="soft" digits>{x.load ? saySet(x, id, s.profile.units).split(', ')[1] : x.secs !== undefined ? 'sec' : 'reps'}</Txt></>;
    return onPress ? <Tap key={i} testID={`set-${i}`} label={`Set ${i + 1}, ${saySet(x, id, s.profile.units)}. Correct it`} onPress={() => onPress(i)} style={[styles.setOne, roomy && styles.setWide]}>{inside}</Tap> : <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, id, s.profile.units)}`} style={[styles.setOne, roomy && styles.setWide]}>{inside}</View>; })}</View>;
}
/** Large numbers side by side: "13 sets   2,680 lb lifted   34 minutes". */
export function Numbers({ list }: { list: readonly { n: string; of: string }[] }) {
  const styles = useStyles(), { roomy, narrow } = useLook();
  return <View style={roomy ? styles.stack : styles.numbers}>{list.map((x) => <View key={x.of} accessible accessibilityLabel={`${x.n} ${x.of}`} style={roomy ? styles.numberWide : styles.number}><Txt role={narrow || list.some((y) => y.n.length > 5) ? 'exerciseTitle' : 'value'} digits numberOfLines={1}>{x.n}</Txt><Txt role="meta" tone="soft">{x.of}</Txt></View>)}</View>;
}
export const sizeWords = (w: { minutes: number; moves: readonly { sets: readonly unknown[] }[] }) => `${w.minutes} min, ${plural(countSets(w.moves), 'set')}`;
/** Quiet links in one line, under each other when words are large. */
export function Links({ children }: { children: ReactNode }) { const styles = useStyles(), { roomy } = useLook(); return <View style={roomy ? styles.linksTall : styles.links}>{children}</View>; }
export const Lines = ({ children }: { children: ReactNode[] }) => { const styles = useStyles(); return <View>{children.map((x, i) => <Fragment key={i}>{i ? <View style={styles.hair} /> : null}{x}</Fragment>)}</View>; };

const useStyles = makeStyles(({ c, roomy, short }) => ({
  grow: { flex: 1, minWidth: 0 }, stack: { gap: space.s8 }, hair: { ...sizes.line, backgroundColor: c.line },
  steps: { flexDirection: 'row', alignItems: 'center', minHeight: size.buttonSmall }, leg: { flexDirection: 'row', alignItems: 'center', flexBasis: 0 }, mark: { ...sizes.mark, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, markNow: { ...sizes.markNow, backgroundColor: c.ink }, markDone: { backgroundColor: c.action },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', paddingHorizontal: space.s2 }, set: { ...sizes.set, backgroundColor: c.panel }, setDone: { backgroundColor: c.action }, setNow: { ...sizes.setNow, backgroundColor: c.ink }, dash: { flex: 1, height: space.s2, backgroundColor: c.panel, marginHorizontal: space.s2 },
  round: { alignItems: 'center', justifyContent: 'flex-end' }, spot: { position: 'absolute', bottom: 0 }, spotOn: { ...sizes.ring, borderColor: c.action },
  picks: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -space.s4 }, picksWrap: { flexWrap: 'wrap', justifyContent: 'flex-start', gap: space.s4 },
  lits: { marginHorizontal: -space.s12 }, lit: { position: 'absolute', left: 0, right: 0, ...sizes.lit, backgroundColor: c.chosen }, litRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12, paddingVertical: space.s8, ...sizes.moveRow }, swap: { position: 'absolute', right: space.s8, top: 0, bottom: 0, justifyContent: 'center' }, litSwap: { paddingRight: size.target + space.s16 }, litTall: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s4 }, litWords: roomy ? {} : { flex: 1, minWidth: 0 }, litEnd: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, right: { textAlign: 'right' as const },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, ...sizes.row }, rowShort: sizes.rowSmall,
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s16 }, setOne: { alignItems: 'center', gap: space.s4 }, setWide: { flexDirection: 'row', gap: space.s12 }, chip: { ...sizes.chip, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center' }, chipNow: { backgroundColor: c.action },
  numbers: { flexDirection: 'row', justifyContent: 'space-between' }, number: { alignItems: 'center', flexGrow: 1 }, numberWide: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: short ? 0 : space.s8 }, linksTall: { alignItems: roomy ? 'flex-start' : 'center' },
}));
