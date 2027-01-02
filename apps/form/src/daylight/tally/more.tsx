// More parts every page shares: a row that opens where it stands, a mark to turn something on, and words someone types or says.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, TextInput, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { Button, Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import type { SetGoal } from '../../whole/core/types';
import { dateNumber, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { Bar, Two } from './Bar';
import { MOST } from './edits';
import { Big, Link, Sets, Steady, Unfold, useLand } from './parts';
import { gutter, sizes } from './tokens';

/** One line of a page. Tapping it opens what it holds right there; without `children` it leads somewhere. */
export function Opens({ title, sub, left, end, beside, bare, open = false, onPress, children, testID, land = false, big, label, icon }: {
  title: string; sub?: string; left?: ReactNode; /** At the right, before the arrow. */ end?: ReactNode; /** Its own button, next to the row. */ beside?: ReactNode; /** Without the arrow. */ bare?: boolean; open?: boolean; onPress: () => void; children?: ReactNode; testID?: string; /** An address named it. */ land?: boolean; big?: boolean; label?: string; /** In place of the arrow. */ icon?: IconName;
}) {
  const row = useLand(land), styles = useStyles();
  return <View ref={row} collapsable={false}><View style={styles.wrap}><Tap testID={testID} open={children === undefined ? undefined : open} label={label ?? [title, sub].filter(Boolean).join('. ')} onPress={onPress} style={[styles.row, styles.grow]}>{left}<View style={styles.grow}>{big ? <Big as={sizes.name}>{title}</Big> : <Txt role="bodyStrong">{title}</Txt>}{sub ? <Txt role="meta" tone="soft" digits>{sub}</Txt> : null}</View>{end}
    {bare ? null : <Icon name={icon ?? (children === undefined ? 'chevron-right' : open ? 'chevron-up' : 'chevron-down')} tone="soft" box={size.iconSmall} />}</Tap>{beside}</View>
    {children === undefined ? null : <Unfold open={open}><View style={styles.inside}>{children}</View></Unfold>}</View>;
}
/** On or off, as a round mark that fills. */
export function OnOff({ title, sub, on, onChange, testID, disabled }: { title: string; sub?: string; on: boolean; onChange: (on: boolean) => void; testID?: string; disabled?: boolean }) {
  const styles = useStyles();
  return <Tap role="switch" chosen={on} disabled={disabled} testID={testID} label={[title, sub].filter(Boolean).join('. ')} onPress={() => onChange(!on)} style={styles.row}><View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View><Round on={on} /></Tap>;
}
export const Round = ({ on, small }: { on: boolean; small?: boolean }) => { const styles = useStyles(); return <View aria-hidden style={[styles.round, small && styles.roundSmall, on ? styles.roundOn : styles.roundOff]}>{on ? <Icon name="check" tone="onAction" box={small ? 14 : size.iconSmall} /> : null}</View>; };
/** One person or group, as a round mark with its first letter. */
export function Name({ name, on, small }: { name: string; /** Training right now. */ on?: boolean; small?: boolean }) { const styles = useStyles(); return <View aria-hidden style={[styles.name, small && styles.nameSmall, on && styles.nameOn]}><Steady to={1.1}><Txt role={small ? 'meta' : 'bodyStrong'}>{name[0]}</Txt></Steady></View>; }
/** A week as marks: done in green, planned in pale. */
export function WeekMarks({ done, of, label }: { done: number; of: number; label: string }) { const styles = useStyles(); return <View accessible accessibilityLabel={label} style={styles.weekMarks}>{Array.from({ length: of }, (_, i) => <Round key={i} small on={i < done} />)}</View>; }

/** Choices as round marks with a number inside: how many there are of each. Tapping the one that is on lets it go. */
export function Counts<T extends string>({ options, value, onChange, label, testID, compact }: { /** Side by side, close together. */ compact?: boolean; options: readonly { id: T; label: string; n: number }[]; value: T | null; onChange: (id: T | null) => void; label: string; testID: string }) {
  const styles = useStyles();
  return <View accessibilityLabel={label} style={styles.counts}>{options.map((o) => { const on = o.id === value, off = !o.n && !on; return <Tap key={o.id} testID={`${testID}-${o.id}`} chosen={on} disabled={off} label={`${o.label}, ${o.n}`} onPress={() => onChange(on ? null : o.id)} style={[styles.count, compact && styles.countTight, off && styles.faint]}>
    <View style={[styles.countMark, on && styles.roundOn]}><Steady to={1.3}><Txt role="button" digits tone={on ? 'onAction' : 'ink'}>{`${o.n}`}</Txt></Steady></View><Steady to={1.35}><Txt role={on ? 'bodyStrong' : 'meta'} style={styles.center}>{o.label}</Txt></Steady></Tap>; })}</View>;
}

/** A few sets as marks to tap and change, for what was done away from a plan. */
export function SetMaker({ id, sets, onChange }: { id: string; sets: SetGoal[]; onChange: (sets: SetGoal[]) => void }) {
  const styles = useStyles(), [at, setAt] = useState(0), i = Math.min(at, sets.length - 1);
  return <View style={styles.maker}><Sets id={id} sets={sets} testID="made" kinds={(n) => (n === i ? 'picked' : 'plan')} onPick={setAt} more={sets.length < MOST ? () => { onChange([...sets, { ...sets[sets.length - 1] }]); setAt(sets.length); } : undefined} />
    <Two id={id} draft={sets[i]} onDraft={(next) => onChange(sets.map((x, n) => (n === i ? next : x)))} />{sets.length > 1 ? <Link testID="made-out" label={`Take out set ${i + 1}`} onPress={() => onChange(sets.filter((_, n) => n !== i))} /> : null}</View>;
}

/** Plain lines with a small mark at the start of each. */
export const Points = ({ of, icon = 'check' }: { of: readonly string[]; icon?: IconName }) => { const styles = useStyles(); return <View style={styles.points}>{of.map((x) => <View key={x} style={styles.point}><Icon name={icon} tone="action" box={size.iconSmall} /><Txt style={styles.grow}>{x}</Txt></View>)}</View>; };
/** What happens on which day: the day itself in a round mark, today in green. */
export const Dates = ({ of }: { of: readonly { date: string; what: string }[] }) => { const styles = useStyles(); return <View style={styles.steps}>{of.map((x) => { const now = x.date === TODAY; return <View key={x.date + x.what} accessible accessibilityLabel={`${now ? 'Today' : shortDate(x.date)}. ${x.what}`} style={styles.step}><View style={[styles.countMark, now && styles.roundOn]}><Steady to={1.2}><Txt role="button" digits tone={now ? 'onAction' : 'ink'}>{`${dateNumber(x.date)}`}</Txt></Steady></View><View style={styles.grow}><Txt role="bodyStrong">{now ? 'Today' : `${longDay(x.date)}, ${shortDate(x.date)}`}</Txt><Txt tone="soft">{x.what}</Txt></View></View>; })}</View>; };
export type Asked = { id: string; q: string; a: string; action?: string; onAction?: () => void };
/** Real questions. One opens at a time, right under its own words. */
export function Questions({ of }: { of: readonly Asked[] }) {
  const styles = useStyles(), [open, setOpen] = useState<string | null>(null);
  return <View>{of.map((x) => <Opens key={x.id} testID={`ask-${x.id}`} title={x.q} open={open === x.id} onPress={() => setOpen(open === x.id ? null : x.id)}><><Txt>{x.a}</Txt>{x.action ? <Button small kind="quiet" testID={`ask-${x.id}-go`} label={x.action} onPress={() => x.onAction?.()} style={styles.start} /> : null}</></Opens>)}</View>;
}
/** Stands where the phone or another company shows its own question. Form never draws a copy of those. */
export const PhoneAsks = ({ who, asks, yes, no, onYes, onNo }: { who: string; asks: string; yes: string; no: string; onYes: () => void; onNo: () => void }) => { const styles = useStyles(); return <View testID="phone-asks" style={styles.phoneAsks}><Txt role="meta" tone="soft">{`Sample. ${who} shows its own question here.`}</Txt><Big as={sizes.name}>{asks}</Big><Button small kind="quiet" testID="phone-yes" label={yes} onPress={onYes} style={styles.white} /><Button small kind="quiet" testID="phone-no" label={no} onPress={onNo} style={styles.white} /></View>; };

/* ---------------- answering ---------------- */

/** Answers under each other, each with a round mark that fills. Choosing one never moves the page on. */
export function Picks({ options, value, onChange, label, testID, many }: { options: readonly { id: string; title: string; sub?: string; left?: ReactNode; /** More to say once it is on. */ under?: ReactNode }[]; value: string | readonly string[] | null; onChange: (id: string) => void; label: string; testID: string; many?: boolean }) {
  const styles = useStyles();
  return <View accessibilityRole={many ? undefined : 'radiogroup'} accessibilityLabel={label}>{options.map((o) => { const on = Array.isArray(value) ? value.includes(o.id) : value === o.id; return <View key={o.id}><Tap role={many ? 'checkbox' : 'radio'} chosen={on} testID={`${testID}-${o.id}`} label={[o.title, o.sub].filter(Boolean).join('. ')} onPress={() => onChange(o.id)} style={styles.pick}>{o.left}<View style={styles.grow}><Txt role={on ? 'bodyStrong' : 'body'}>{o.title}</Txt>{o.sub ? <Txt role="meta" tone="soft">{o.sub}</Txt> : null}</View><Round on={on} /></Tap>{o.under}</View>; })}</View>;
}
/** The one way on, at the bottom of a page that asks something. */
export function Next({ label, onPress, disabled, onBack, kind, testID, more, beside }: { /** Another way, next to the way on. */ beside?: ReactNode; label: string; onPress: () => void; disabled?: boolean; onBack?: () => void; kind?: 'main' | 'stop'; testID: string; more?: ReactNode }) {
  const styles = useStyles(); return <View style={styles.next}><Bar testID={`${testID}-bar`}>{more}<View style={styles.nextRow}>{onBack ? <IconButton icon="chevron-left" testID={`${testID}-back`} label="One step back" onPress={onBack} /> : null}{beside}<Button fill kind={kind} testID={testID} label={label} disabled={disabled} onPress={onPress} /></View></Bar></View>;
}
/** What to do, in order. */
export const Numbered = ({ of, calm }: { of: readonly string[]; /** Questions to ask, not an alarm. */ calm?: boolean }) => { const styles = useStyles(); return <View style={styles.steps}>{of.map((x, i) => <View key={x} style={styles.step}><View style={[styles.stepMark, !calm && styles.stepStop]}><Steady to={1.1}><Txt role="bodyStrong" digits tone={calm ? 'ink' : 'stop'}>{`${i + 1}`}</Txt></Steady></View><Txt style={styles.grow}>{x}</Txt></View>)}</View>; };

/* ---------------- typing and talking ---------------- */

/** Words to type, or to say. Nothing is recorded: talking shows sample words, and says so. */
export function Type({ value, onChange, onSend, label, sample, testID, send = 'Send', focus, multiline, hear = false, silent }: { /** Already listening when it opens. */ hear?: boolean; /** Shows what happens when no voice comes through. */ silent?: boolean; value: string; onChange: (words: string) => void; onSend?: () => void; label: string; /** What this preview pretends to hear. */ sample?: string; testID: string; send?: string; focus?: boolean; multiline?: boolean }) {
  const styles = useStyles(), { c } = useLook(), type = useInputType('body'), [hearing, setHearing] = useState(hear), ready = !!value.trim();
  return <View style={styles.typing}>{hearing && sample ? <Hearing silent={silent} sample={sample} onWords={onChange} /> : null}
    <View style={styles.type}><TextInput testID={testID} accessibilityLabel={label} placeholder={hearing ? 'Your words show here' : label} placeholderTextColor={c.soft} value={value} autoFocus={focus} multiline={multiline} onFocus={() => setHearing(false)} onChangeText={onChange} onSubmitEditing={onSend ? () => { if (ready) { setHearing(false); onSend(); } } : undefined} {...type.scaling} style={[type.style, styles.input]} />
      {ready && onSend ? <IconButton icon="send" label={send} testID={`${testID}-send`} tone="action" onPress={() => { setHearing(false); onSend(); }} /> : sample ? <IconButton icon={hearing ? 'x' : 'mic'} tone="action" label={hearing ? 'Stop listening' : 'Say it'} testID={`${testID}-mic`} onPress={() => { if (!hearing) onChange(''); setHearing(!hearing); }} /> : null}</View></View>;
}
/** A line that moves with a voice, and words that say it is heard. */
export function Hearing({ sample, onWords, silent }: { sample: string; onWords: (words: string) => void; silent?: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [heard, setHeard] = useState(0), [lost, setLost] = useState(false), [bars] = useState(() => Array.from({ length: 16 }, () => new Animated.Value(0.2)));
  useEffect(() => { if (silent) { const wait = setTimeout(() => setLost(true), 2400); return () => clearTimeout(wait); } const all = sample.split(' '); let n = 0; const timer = setInterval(() => { n += 1; if (n > all.length) { clearInterval(timer); return; } setHeard(n); onWords(all.slice(0, n).join(' ')); }, 420); return () => clearInterval(timer); }, [sample]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (calm || silent) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm, silent]);
  return <View style={styles.hearing}><View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, sizes.wave.height] }) }]} />)}</View><Txt role="meta" accessibilityLiveRegion="polite">{lost ? 'We are not hearing anything. Hold the phone a little closer, or type it instead.' : heard ? 'We can hear you. Sample words, nothing is recorded.' : 'Listening. Say it in your own words.'}</Txt></View>;
}
/** A long line of ticks to slide under a fixed pointer, for a number with a wide range. The buttons move it one step. */
export function Tape({ value, min, max, step = 1, every, say, name, onChange, label, testID }: { value: number; min: number; max: number; step?: number; /** Ticks with a number on them, in steps. */ every: number; say: (value: number) => string; /** What stands under a long tick. */ name: (value: number) => string; onChange: (value: number) => void; label: string; testID: string }) {
  const styles = useStyles(), [wide, setWide] = useState(0), now = useRef({ value, min, max, step, onChange, from: value }), put = (to: number) => { const k = now.current, next = Math.min(k.max, Math.max(k.min, Math.round(to / k.step) * k.step)); if (next !== k.value) k.onChange(next); }; Object.assign(now.current, { value, min, max, step, onChange });
  const pan = useMemo(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { now.current.from = now.current.value; }, onPanResponderMove: (_, g) => put(now.current.from - (g.dx / sizes.tape.gap) * now.current.step) }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const half = Math.ceil(wide / 2 / sizes.tape.gap), ticks = wide ? Array.from({ length: half * 2 + 1 }, (_, i) => value + (i - half) * step).filter((v) => v >= min && v <= max) : [], at = (v: number) => wide / 2 + ((v - value) / step) * sizes.tape.gap;
  return <View style={styles.tapeRow}><IconButton icon="minus" label={`Less, ${label}`} testID={`${testID}-down`} disabled={value <= min} onPress={() => put(value - step)} />
    <View {...pan.panHandlers} testID={testID} onLayout={(e) => setWide(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => put(value + (e.nativeEvent.actionName === 'increment' ? step : -step))} style={styles.tape}>
      {ticks.map((v) => { const long = Math.round(v / step) % every === 0; return <View key={v} pointerEvents="none" style={[styles.tapeTick, long && styles.tapeLong, { left: at(v) }]} />; })}
      {ticks.filter((v) => Math.round(v / step) % every === 0).map((v) => <View key={v} pointerEvents="none" style={[styles.tapeName, { left: at(v) - sizes.tape.name / 2 }]}><Steady to={1}><Txt role="caption" tone="soft" digits selectable={false}>{name(v)}</Txt></Steady></View>)}
      <View pointerEvents="none" style={[styles.tapeNow, { left: wide / 2 - 1.5 }]} /></View>
    <IconButton icon="plus" label={`More, ${label}`} testID={`${testID}-up`} disabled={value >= max} onPress={() => put(value + step)} /></View>;
}
/** The name of a page under the top line, with a plain line beneath it. */
export const Title = ({ children, sub, small }: { children: string; sub?: string; /** Where room is short. */ small?: boolean }) => { const styles = useStyles(), { scale } = useLook(), { width } = useWindowDimensions(), long = Math.max(...children.split(' ').map((x) => x.length)), cap = (small ? 0.76 : 1) * Math.max(0.7, Math.min(1.35, (width - gutter * 2) / (long * sizes.titleOn.fontSize * 0.58))); return <View style={styles.title}><Big as={cap < Math.min(1, scale) || small ? { fontSize: sizes.titleOn.fontSize * cap, lineHeight: sizes.titleOn.lineHeight * cap } : sizes.titleOn} cap={small ? 1 : Math.max(1, cap)} accessibilityRole="header">{children}</Big>{sub ? <Txt tone="soft">{sub}</Txt> : null}</View>; };
/** What to know before going on, said plainly in the page's own voice. */
export const Aside = ({ children, tone = 'care', icon = 'shield-check' }: { children: ReactNode; tone?: 'care' | 'plain'; icon?: IconName }) => { const styles = useStyles(); return <View style={styles.aside}><Icon name={icon} tone={tone === 'care' ? 'care' : 'action'} /><Txt tone={tone === 'care' ? 'care' : 'ink'} style={styles.grow}>{children}</Txt></View>; };
/** Side by side at most sizes, under each other with very large text. */
export const Beside = ({ children }: { children: ReactNode }) => <View style={useStyles().besides}>{children}</View>;
export const Main = ({ children, gap = 'mid' }: { children: ReactNode; gap?: 'mid' | 'wide' }) => { const styles = useStyles(); return <View style={[styles.main, gap === 'wide' && styles.wide]}>{children}</View>; };

const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, wrap: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.day1.minHeight, paddingVertical: space.s8 }, inside: { paddingTop: space.s4, paddingBottom: space.s20, gap: space.s16 },
  round: { ...sizes.round, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }, roundSmall: sizes.tickMark, roundOn: { backgroundColor: c.action }, roundOff: { backgroundColor: c.quietDown }, name: { ...sizes.heart, alignItems: 'center', justifyContent: 'center', backgroundColor: wash.leaf, flexShrink: 0 }, nameSmall: sizes.tickMark, nameOn: { backgroundColor: wash.glow }, weekMarks: { flexDirection: 'row', gap: sizes.markGap },
  counts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s12 }, count: { width: roomy || narrow ? '33.33%' : '16.66%', alignItems: 'center', gap: space.s4, minHeight: size.target }, countTight: { width: sizes.countWide }, countMark: { ...sizes.countMark, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quietDown }, center: { textAlign: 'center' as const }, faint: sizes.faint,
  pick: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s8 }, next: { position: 'absolute', left: 0, right: 0, bottom: 0 }, nextRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, steps: { gap: space.s12 }, step: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, stepMark: { ...sizes.tickMark, backgroundColor: wash.leaf, alignItems: 'center', justifyContent: 'center' }, stepStop: { backgroundColor: c.stopSoft },
  points: { gap: space.s8 }, point: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, start: { alignSelf: 'flex-start' }, phoneAsks: { marginHorizontal: -gutter, paddingHorizontal: gutter, paddingVertical: space.s20, gap: space.s12, backgroundColor: c.stage }, white: { backgroundColor: c.panel },
  maker: { gap: space.s12 }, typing: { gap: space.s8 }, type: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: wash.leafPale, ...sizes.field, paddingHorizontal: space.s20, paddingVertical: space.s12, outlineWidth: 0 }, hearing: { gap: space.s4 }, wave: { ...sizes.wave, flexDirection: 'row', alignItems: 'center' }, waveBar: { ...sizes.waveBar, backgroundColor: c.action },
  tapeRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, tape: { flex: 1, height: sizes.tape.height, overflow: 'hidden', userSelect: 'none', touchAction: 'pan-y', cursor: 'grab' } as unknown as ViewStyle, tapeTick: { position: 'absolute', top: 0, width: sizes.tick.width, height: sizes.tape.short, backgroundColor: c.line }, tapeLong: { height: sizes.tape.long, backgroundColor: c.soft }, tapeName: { position: 'absolute', bottom: 0, width: sizes.tape.name, alignItems: 'center' }, tapeNow: { position: 'absolute', top: 0, ...sizes.tapeNow, backgroundColor: c.action },
  title: { gap: space.s4 }, aside: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, besides: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 }, main: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s16 }, wide: { gap: space.s32 },
}));
