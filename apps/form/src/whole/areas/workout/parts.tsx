// Small parts the workout, its sheets and the finish share.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { lastTime, sayAmount, sayLoad, saySet } from '../../core/facts';
import { sayDay, shortDate } from '../../core/dates';
import { useForm } from '../../core/store';
import type { SetGoal } from '../../core/types';
import { Icon, Tap, Txt } from '../../kit';
import { LookProvider, makeStyles, size, space, useLook } from '../../look';
import { TextScaleOverride } from '../../../variants/a/theme';
import { sizes } from './tokens';

export const clock = (ms: number) => { const sec = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
export function useNow(on: boolean) { const [now, setNow] = useState(() => Date.now()); useEffect(() => { if (!on) return undefined; setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, [on]); return now; }
/** On the smallest phones the largest text would leave no room for the person or the cues. During a set it stops growing a little sooner. */
const SMALL_PHONE = 1.1;
export function Fitted({ children }: { children: ReactNode }) { const { short, roomy, palette, scale, calm } = useLook(); return <LookProvider palette={palette} scale={short ? Math.min(scale, SMALL_PHONE) : scale} calm={calm}>{children}</LookProvider>; }
/** The number and the words after it: "30" and "lb each". */
export const loadParts = (load: number, id: string, units: 'lb' | 'kg') => { const [number, ...unit] = sayLoad({ load }, id, units).split(' '); return [number, unit.join(' ')] as const; };

/** Sets side by side, each with its reps and weight. A set still to come shows an empty place. */
export function SetRow({ id, sets, now, onPress, onStage, tight, snug }: { /** Only as wide as its numbers. */ snug?: boolean; id: string; sets: readonly (SetGoal | null)[]; /** The one that matters right now. */ now?: number; onPress?: (index: number) => void; onStage?: boolean; /** One line for each set, when room is short. */ tight?: boolean }) {
  const { s } = useForm(), styles = useStyles(), { short } = useLook(), units = s.profile.units, scroll = useRef<ScrollView>(null), at = Math.max(0, (now ?? 0) - 2) * (sizes.chip.minWidth + space.s8);
  useEffect(() => { if (sets.length > 3) scroll.current?.scrollTo({ x: at, animated: false }); }, [at, sets.length]);
  return <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sets} style={styles.noGrow}>{sets.map((x, i) => {
    const said = x ? `Set ${i + 1}, ${saySet(x, id, units)}` : `Set ${i + 1}, still to do`;
    const inside = tight && x ? <Txt role="caption" digits numberOfLines={1}>{x.load ? `${x.reps ?? x.secs} × ${loadParts(x.load, id, units)[0]}` : sayAmount(x)}</Txt> : <>{short ? null : <View style={styles.setTop}><Txt role="caption" tone={onStage ? 'ink' : 'soft'}>{`Set ${i + 1}`}</Txt>{x && onPress ? <Icon name="pencil" box={size.iconSmall - space.s4} tone="soft" /> : null}</View>}
      {x ? <><Txt role={short ? 'caption' : 'bodyStrong'} digits numberOfLines={1}>{sayAmount(x)}</Txt>{x.load ? <Txt role={short ? 'caption' : 'bodyStrong'} digits numberOfLines={1}>{sayLoad(x, id, units)}</Txt> : short ? null : <Txt role="caption" tone="soft" style={styles.body}>Body weight</Txt>}</> : null}</>;
    const look = [styles.set, tight && styles.tight, snug && styles.snug, onStage && styles.onStage, !x && styles.empty, i === now && (onStage ? styles.nowStage : styles.now)];
    return x && onPress ? <Tap key={i} testID={`set-${i}`} label={`${said}. Correct it`} onPress={() => onPress(i)} style={look}>{inside}</Tap> : <View key={i} accessible accessibilityLabel={said} style={look}>{inside}</View>;
  })}</ScrollView>;
}
/** The same movement last time: the day, then every set. */
export function LastRow({ id, now, brief }: { id: string; now: number; /** Something else shares the screen, so it takes one line where room is short. */ brief?: boolean }) {
  const { s } = useForm(), styles = useStyles(), { short, roomy } = useLook(), last = lastTime(s, id), tight = short || roomy || !!brief, units = s.profile.units, loaded = !!last?.sets.some((x) => x.load);
  if (brief && last && (short || roomy)) return <View testID="last-time" style={styles.lastLine}><TextScaleOverride fontScale={1}><Txt role="caption" tone="soft" accessibilityLabel="Last time" style={sizes.lastTwo}>{'Last\ntime'}</Txt></TextScaleOverride><View style={styles.lastSets}><SetRow tight snug id={id} sets={last.sets} now={Math.min(now, last.sets.length - 1)} /></View></View>;
  return <View testID="last-time" style={styles.last}><Txt role="caption" tone="soft">{last ? `Last time, ${tight ? shortDate(last.date) : sayDay(last.date)}${tight && loaded ? `, ${last.sets.some((x) => x.secs !== undefined) ? 'sec' : 'reps'} × ${units}` : ''}` : 'Last time'}</Txt>
    {last ? <SetRow tight={tight} id={id} sets={last.sets} now={Math.min(now, last.sets.length - 1)} /> : <View style={[styles.set, tight ? styles.tight : styles.none]}><Txt role={tight ? 'caption' : 'meta'} tone="soft">{tight ? 'This is your first time' : 'This is your first time. What you log today shows here next time.'}</Txt></View>}</View>;
}

/** Minus, a large number, plus. Tapping the number opens the slide for any value. */
export function Dial({ label, value, unit, onDown, onUp, onOpen, downOff, off, testID }: { label: string; value: string; unit: string; onDown: () => void; onUp: () => void; onOpen?: () => void; downOff?: boolean; off?: boolean; testID: string }) {
  const styles = useStyles(), { scale, narrow } = useLook(), fontSize = (narrow ? sizes.digitsNarrow : sizes.digits)[Math.min(2, Math.max(0, value.length - 2))];
  const middle = <TextScaleOverride fontScale={Math.min(scale, narrow ? 1 : 1.2)}><Txt role="value" digits numberOfLines={1} testID={testID} style={{ fontSize, lineHeight: sizes.number.lineHeight }}>{value}</Txt><Txt role="caption" tone="soft" numberOfLines={1}>{narrow && unit === 'seconds' ? 'sec' : unit}</Txt></TextScaleOverride>;
  return <View accessibilityLabel={`${label}, ${value} ${unit}`} style={styles.dial}>
    <Tap testID={`${testID}-down`} label={`Less, ${label}`} onPress={onDown} disabled={off || downOff} down={styles.down} style={[styles.round, (off || downOff) && styles.faint]}><Icon name="minus" /></Tap>
    {onOpen && !off ? <Tap testID={`${testID}-open`} label={`${value} ${unit}. Set the ${label}`} onPress={onOpen} style={styles.middle}>{middle}</Tap> : <View style={styles.middle}>{middle}</View>}
    <Tap testID={`${testID}-up`} label={`More, ${label}`} onPress={onUp} disabled={off} down={styles.down} style={[styles.round, off && styles.faint]}><Icon name="plus" /></Tap>
  </View>;
}

const useStyles = makeStyles(({ c, short, narrow }) => { const round = narrow ? sizes.dialShort : sizes.dial; return {
  noGrow: { flexGrow: 0 }, sets: { flexGrow: 1, gap: space.s8 }, last: { gap: space.s4 }, lastLine: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.s8 }, lastSets: { flex: 1, minWidth: 0 },
  set: { flex: 1, ...(short ? sizes.chipShort : sizes.chip), paddingVertical: short ? space.s4 : space.s8, paddingHorizontal: space.s12, borderRadius: size.small, backgroundColor: c.quiet, justifyContent: 'center' }, setTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  snug: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto' as const, ...sizes.snug }, tight: { ...sizes.chipShort, paddingVertical: space.s4, paddingHorizontal: space.s8, alignItems: 'center' as const }, now: { backgroundColor: c.chosen }, onStage: { backgroundColor: c.panel }, empty: { ...sizes.faint, justifyContent: 'flex-start' as const }, nowStage: { opacity: 1, borderWidth: sizes.chipGap, borderColor: c.action, ...sizes.bare }, body: { paddingVertical: space.s4 },
  none: { minHeight: size.strip + space.s24 },
  dial: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, round: { width: round, height: round, borderRadius: round / 2, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, down: { backgroundColor: c.quietDown }, faint: sizes.faint, middle: { flex: 1, alignItems: 'center', minHeight: round, justifyContent: 'center' },
}; });
