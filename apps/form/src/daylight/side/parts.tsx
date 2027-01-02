// Small parts every page here is set with. They line up on the seam instead of sitting in boxes.
import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, View, type LayoutRectangle, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { muscles } from '../../movements/data/muscles';
import { movementById } from '../../movements/data/movements';
import { TextScaleOverride } from '../../variants/a/theme';
import { lifted, sayLoad } from '../../whole/core/facts';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { Icon, Tap, Txt, type IconName, type TxtProps } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useSeam } from './Stand';
import { working } from '../shared/tokens';
import { k, sizes, tone } from './tokens';

type As = { fontSize: number; lineHeight: number; letterSpacing?: number };
/** Words in a size of their own. They grow with the chosen text size up to `cap`. */
export function Big({ as, style, cap = k.big, ...rest }: Omit<TxtProps, 'role'> & { as: As; cap?: number }) {
  const { scale } = useLook(), by = Math.min(scale, cap), own: TextStyle = { fontSize: as.fontSize * by, lineHeight: as.lineHeight * by, letterSpacing: (as.letterSpacing ?? -0.4) * by };
  return <TextScaleOverride fontScale={1}><Txt role="stat" {...rest} style={[own, style]} /></TextScaleOverride>;
}
/** A running time. Every digit keeps its own place, and the colon sits close, so nothing jumps and nothing gapes. */
export function Ticks({ as, children, cap = k.chrome, testID }: { as: As; children: string; cap?: number; testID?: string }) {
  const { scale } = useLook(), wide = as.fontSize * Math.min(scale, cap) * k.digit, styles = useStyles();
  return <View testID={testID} accessible accessibilityLabel={children} style={styles.ticks}>{[...children].map((x, i) => <Big key={i} as={as} cap={cap} style={/\d/.test(x) ? [styles.tick, { width: wide }] : undefined}>{x}</Big>)}</View>;
}
/** Keeps what it holds from growing past a point. */
export function Steady({ to = k.chrome, children }: { to?: number; children: ReactNode }) { const { scale } = useLook(); return <TextScaleOverride fontScale={Math.min(scale, to)}>{children}</TextScaleOverride>; }
/** The largest size at which the longest word of a name still fits. */
export function fitted(name: string, room: number, most: number) { const long = Math.max(...name.split(/[\s]+/).map((w) => w.length)); return Math.min(most, room / (long * 0.57)); }

export const partsOf = (id: string): Muscle[] => { const m = movementById[id]; return m ? [...m.main, ...(m.main.length < 2 ? m.also : [])].slice(0, 2) : []; };
/** The muscles in words. Red does most of the work and blue helps, the same as on the person. */
export function PartNames({ id, show = 'short', onRow, tone: words = 'soft' }: { id: string; /** Two of them, every one, or only those that help. */ show?: 'short' | 'all' | 'help'; /** Where the first row, the one that starts with the main muscle, ends. */ onRow?: (end: { x: number; y: number }) => void; tone?: TxtProps['tone'] }) {
  const styles = useStyles(), m = movementById[id], spots = useRef<{ top?: number; each: Record<string, LayoutRectangle> }>({ each: {} }); if (!m) return null; const list = show === 'all' ? [...m.main, ...m.also] : show === 'help' ? m.also.slice(0, 2) : partsOf(id); if (!list.length) return null;
  const tell = () => { const { top, each } = spots.current, lead = each[list[0]]; if (!onRow || top === undefined || !list.every((x) => each[x])) return; const row = list.map((x) => each[x]).filter((r) => Math.abs(r.y - lead.y) < lead.height / 2); onRow({ x: Math.round(Math.max(...row.map((r) => r.x + r.width))), y: Math.round(top + lead.y + lead.height / 2) }); };
  return <View accessible accessibilityLabel={list.map((x) => `${muscles[x].short}${m.main.includes(x) ? '' : ', helps'}`).join('. ')} onLayout={onRow && ((e) => { spots.current.top = e.nativeEvent.layout.y; tell(); })} style={styles.names}>{list.map((x) => <View key={x} onLayout={onRow && ((e) => { spots.current.each[x] = e.nativeEvent.layout; tell(); })} style={styles.nameOf}><View style={[styles.nameDot, { backgroundColor: m.main.includes(x) ? working.main[1] : working.help[1] }]} /><Txt role="meta" tone={words}>{muscles[x].short}</Txt></View>)}</View>;
}
/** "Front thighs, glutes" */
export const sayParts = (id: string) => partsOf(id).map((m, i) => (i ? muscles[m].short.toLowerCase() : muscles[m].short)).join(', ');
export const plannedWeight = (moves: readonly { id: string; sets: readonly SetGoal[] }[]) => moves.reduce((n, m) => n + m.sets.reduce((a, s) => a + lifted(s, m.id), 0), 0);
export const sayPounds = (lb: number, units: 'lb' | 'kg') => `${Math.round(units === 'kg' ? lb / 2.205 : lb).toLocaleString('en-US')}`;
/** Sets and reps as people write them: three sets of eight to ten. */
export function shortSets(sets: readonly SetGoal[]) { const all = sets.map((s) => s.secs ?? s.reps ?? 0), low = Math.min(...all), high = Math.max(...all); return { sets: sets.length, each: low === high ? `${low}` : `${low} to ${high}`, unit: sets[0]?.secs !== undefined ? 'sec' : 'reps' }; }
export function loadOf(sets: readonly SetGoal[], id: string, units: 'lb' | 'kg', find?: boolean) {
  const loads = sets.map((s) => s.load ?? 0).filter(Boolean), low = Math.min(...loads), high = Math.max(...loads); if (!loads.length) return find ? 'Find your weight' : 'Body weight';
  const top = sayLoad({ load: high }, id, units); return low === high ? top : `${units === 'kg' ? Math.round(low / 2.205) : low} to ${top}`;
}
export const sayLast = (sets: readonly SetGoal[], id: string, units: 'lb' | 'kg', date?: string) => { const { each, unit } = shortSets(sets); return [date && shortDate(date), `${sets.length} x ${each}${unit === 'sec' ? ' sec' : ''}`, sets.some((s) => s.load) && loadOf(sets, id, units)].filter(Boolean).join(', '); };

/** The one row at the top of every page: what this page is, and Coach at its end, which the frame draws. */
export function Top({ title, children, end }: { title?: string; children?: ReactNode; /** A word or two beside Coach. */ end?: ReactNode }) {
  const styles = useStyles(), { top, place } = useSpot(), { edge } = useSeam(), { narrow } = useLook(), { nav } = useForm().s;
  return <View style={[styles.top, { paddingTop: top, height: top + k.row, paddingLeft: edge, paddingRight: (place !== 'cover' && nav.tab === 'more' ? 0 : narrow || place !== 'cover' ? size.target : k.peek) + edge }]}>{title ? <Steady to={k.big}><Txt role="pageTitle" accessibilityRole="header" numberOfLines={1} style={styles.grow}>{title}</Txt></Steady> : null}{children}<Steady>{end}</Steady></View>;
}
/** A quiet word that does something. */
export function Word({ label, icon, onPress, testID, tone = 'action', spoken, style, disabled, strong = true }: { label: string; icon?: IconName; onPress: () => void; testID?: string; tone?: 'action' | 'ink' | 'soft' | 'stop'; spoken?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; strong?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} label={spoken ?? label} onPress={onPress} disabled={disabled} style={[styles.word, style]}>{icon ? <Icon name={icon} tone={tone} box={size.iconSmall} /> : null}<Txt role={strong ? 'bodyStrong' : 'body'} tone={disabled ? 'soft' : tone} style={styles.shrink}>{label}</Txt></Tap>;
}
/** Words in a row where one is on, marked by a short line under it. */
export function Words<T extends string>({ options, value, onChange, label, testID, style }: { options: readonly { id: T; label: string }[]; value: T | null; onChange: (id: T) => void; label: string; testID?: string; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.words, style]}>{options.map((o) => { const on = o.id === value; return <Tap key={o.id} role="radio" chosen={on} label={o.label} testID={testID ? `${testID}-${o.id}` : undefined} onPress={() => onChange(o.id)} style={styles.choice}><Txt role="bodyStrong" tone={on ? 'ink' : 'soft'}>{o.label}</Txt><View style={[styles.under, on && styles.underOn]} /></Tap>; })}</View>;
}
/** Lines with a hair between them. */
export function Lines({ children, label, style }: { children: ReactNode; label?: string; style?: StyleProp<ViewStyle> }) { return <View accessibilityLabel={label} style={style}>{children}</View>; }
export function Line({ title, sub, onPress, testID, tone, icon, right, first, open }: { /** Opens in place. */ open?: boolean; title: string; sub?: string; onPress: () => void; testID?: string; tone?: 'ink' | 'stop' | 'action'; icon?: IconName; right?: ReactNode; first?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} label={[title, sub].filter(Boolean).join(', ')} onPress={onPress} open={open} down={styles.down} style={[styles.line, !first && styles.hair]}>{icon ? <Icon name={icon} tone={tone === 'stop' ? 'stop' : 'action'} /> : null}<View style={styles.grow}><Txt role="bodyStrong" tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{right ?? <Icon name={open === undefined ? 'chevron-right' : open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} />}</Tap>;
}
/** A heading that starts a part of a page. */
export function Part({ title, end, children, style, testID }: { title: string; end?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const styles = useStyles(); return <View testID={testID} style={[styles.part, style]}><View style={styles.partHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt>{end}</View>{children}</View>;
}
/** Sets as a log: which one, how many, how heavy. Columns line up, and today stands beside last time. */
export function Log({ id, sets, units, now, than, heads, tight }: { /** Without the word Set, where there is half the width. */ tight?: boolean; id: string; sets: readonly SetGoal[]; units: 'lb' | 'kg'; /** The set being done. */ now?: number; /** What today asks for, beside it. */ than?: readonly SetGoal[]; /** Said above the two columns. */ heads?: readonly [string, string] }) {
  const styles = useStyles(), { roomy } = useLook(), say = (s?: SetGoal) => (s ? [s.secs !== undefined ? `${s.secs} sec` : `${s.reps} reps`, sayLoad(s, id, units)] : ['', '']);
  return <View>{heads && !roomy ? <View style={styles.log}><View style={sizes.setName} /><Txt role="bodyStrong" style={styles.grow}>{heads[0]}</Txt><Txt role="bodyStrong" tone="action" style={styles.grow}>{heads[1]}</Txt></View> : null}{Array.from({ length: Math.max(sets.length, than?.length ?? 0) }, (_, i) => { const [a, b] = say(sets[i]), [x, y] = say(than?.[i]), on = now === i; return <View key={i} accessible accessibilityLabel={`Set ${i + 1}: ${[a, b].filter(Boolean).join(', ')}${than?.[i] ? `. Today ${[x, y].filter(Boolean).join(', ')}` : ''}`} style={[styles.log, i > 0 && styles.hair, roomy && styles.logTall]}>
    <Txt role="meta" tone={on ? 'ink' : 'soft'} style={roomy ? undefined : tight ? sizes.setShort : sizes.setName}>{tight ? `${i + 1}` : `Set ${i + 1}`}</Txt><Txt role="bodyStrong" tone={than ? 'soft' : 'ink'} style={styles.grow}>{[a, b].filter(Boolean).join(', ') || 'None'}</Txt>{than ? <Txt role="bodyStrong" tone={on ? 'action' : 'ink'} style={styles.grow}>{[x, y].filter(Boolean).join(', ')}</Txt> : null}</View>; })}</View>;
}
export const SideRow = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[useStyles().side, style]}>{children}</View>;
/** Minus, a large number you can type, plus. */
export function Dial({ value, unit, less, more, lessOff, onType, testID, label, style, small }: { value: string; unit: string; less: () => void; more: () => void; lessOff?: boolean; onType?: () => void; testID: string; label: string; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const styles = useStyles(), { narrow, roomy, short } = useLook(), number = <><Big as={narrow || small ? sizes.dialNarrow : sizes.dial} cap={short ? 1.1 : k.big} numberOfLines={1} testID={testID}>{value}</Big><Steady to={short ? 1 : k.chrome}><Txt role="caption" tone="soft" numberOfLines={1} style={styles.unit}>{unit}</Txt></Steady></>;
  return <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? more : less)()} style={[styles.dial, roomy && styles.dialTall, style]}>
    <Tap testID={`${testID}-down`} label={`Less, ${label}`} disabled={lessOff} onPress={less} down={styles.down} style={styles.step}><Icon name="minus" tone={lessOff ? 'soft' : 'ink'} /></Tap>
    {onType ? <Tap testID={`${testID}-type`} label={`${value} ${unit}. Type it`} onPress={onType} style={styles.number}>{number}</Tap> : <View style={styles.number}>{number}</View>}
    <Tap testID={`${testID}-up`} label={`More, ${label}`} onPress={more} down={styles.down} style={styles.step}><Icon name="plus" /></Tap></View>;
}
/** Everything a page scrolls, clear of the bar. */
export function Flow({ children, testID, inside, foot }: { children: ReactNode; /** Something is pinned above the menu. */ foot?: boolean; testID?: string; inside?: StyleProp<ViewStyle> }) { const { bottom } = useSpot(); return <ScrollView testID={testID} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[{ paddingBottom: bottom + (foot ? k.foot : 0) }, inside]}>{children}</ScrollView>; }
/** What to do on this page, always in reach above the menu. */
export function Foot({ children }: { children: ReactNode }) { const styles = useStyles(), { bottom, place } = useSpot(), { edge } = useSeam(), cover = place === 'cover'; return <View testID="foot" style={[styles.foot, { bottom: cover ? 0 : bottom - space.s24, paddingBottom: cover ? bottom : 0, paddingHorizontal: edge }]}>{children}</View>; }
export const between = (list: ReactNode[], by: ReactNode) => list.map((x, i) => <Fragment key={i}>{i ? by : null}{x}</Fragment>);
export function useLater(run: () => void, when: number | null) { useEffect(() => { if (when === null) return undefined; const timer = setTimeout(run, when); return () => clearTimeout(timer); }, [when]); } // eslint-disable-line react-hooks/exhaustive-deps

const useStyles = makeStyles(({ c, roomy }) => ({
  foot: { position: 'absolute', left: 0, right: 0, minHeight: k.foot, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.page }, names: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s12, alignSelf: 'flex-start' }, nameOf: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, nameDot: sizes.nameDot, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.page }, word: { ...sizes.tapWord, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 }, choice: { ...sizes.tapWord, justifyContent: 'center', gap: space.s4 }, under: { ...sizes.under, marginTop: -space.s2 }, underOn: { backgroundColor: c.action },
  line: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, down: { backgroundColor: tone.control }, part: { gap: space.s8 }, partHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.buttonSmall, flexWrap: roomy ? 'wrap' : 'nowrap' },
  log: { flexDirection: 'row', alignItems: 'center', ...sizes.logLine, gap: space.s4, paddingVertical: space.s4 }, logTall: { flexDirection: 'column', alignItems: 'flex-start' }, side: { flexDirection: 'row', alignItems: 'flex-start' },
  dial: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, dialTall: { minHeight: size.button }, step: { ...sizes.step, backgroundColor: tone.control, alignItems: 'center', justifyContent: 'center' }, number: { flex: 1, alignItems: 'center', justifyContent: 'center' }, unit: { marginTop: -space.s4 }, ticks: { flexDirection: 'row' }, tick: { textAlign: 'center' as const },
}));
