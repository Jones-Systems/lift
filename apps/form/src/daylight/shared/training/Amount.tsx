// Weight, reps or seconds in one small row. Minus and plus take one step. Press and hold anywhere on it, and a wheel opens over the
// page: slide up or down for bigger changes. Tap the number to type it. Nothing else on the page moves.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, TextInput, View } from 'react-native';
import { inKilos, perSide, sayLoad as loadWords } from '../../../whole/core/facts';
import { useForm } from '../../../whole/core/store';
import type { SetGoal } from '../../../whole/core/types';
import { Icon, Tap, Txt } from '../../../whole/kit';
import { makeStyles, space, useLook } from '../../../whole/look';
import { movementById } from '../../../movements/data/movements';
import { useInputType } from '../../../variants/a/theme';
import { lift } from '../tokens';
import { a, exact } from './tokens';

export type What = 'load' | 'reps' | 'secs';
const KG = 2.205;
/** One step, and the smallest and largest. Five pounds and one rep are settled. Two and a half kilograms is our own choice for now. */
const rules = (what: What, kg: boolean) => (what === 'reps' ? { step: 1, min: 1, max: 60 } : what === 'secs' ? { step: 5, min: 5, max: 600 } : kg ? { step: 2.5, min: 2.5, max: 150 } : { step: 5, min: 5, max: 300 });
const NAME: Record<What, string> = { load: 'weight', reps: 'reps', secs: 'seconds' };
/** Opens the keyboard without the browser sliding the page sideways to find the number. */
const focusQuietly = (node: TextInput | null) => { if (!node) return; if (Platform.OS === 'web') { const el = node as unknown as HTMLInputElement; if (document.activeElement !== el) { el.focus({ preventScroll: true }); el.select?.(); } } else if (!node.isFocused()) node.focus(); };
const tidy = (n: number) => Math.round(n * 10) / 10;

/** One number of a set. `value` and `onChange` speak pounds, whatever someone reads. */
export function Amount({ what, value, onChange, unit, shows, testID = what, off, own }: { /** Another kind of number, with its own step, ends and name: inches, or single seconds. */ own?: { step: number; min: number; max: number; name: string }; what: What; /** Null while no weight has been picked. */ value: number | null; onChange: (next: number) => void; unit?: string; /** Shorter words for the eye, where the full ones don't fit. */ shows?: string; testID?: string; off?: boolean }) {
  const { s } = useForm(), { c } = useLook(), styles = useStyles(), type = useInputType('sectionTitle'), kg = what === 'load' && s.profile.units === 'kg', { step, min, max } = own ?? rules(what, kg), now = value === null || (value === 0 && !own) ? null : kg ? inKilos(value) : value, name = own?.name ?? NAME[what], said = unit ?? (what === 'load' ? s.profile.units : what === 'secs' ? 'seconds' : 'reps');
  const put = (n: number) => { const next = tidy(Math.max(min, Math.min(max, n))); if (next !== now) onChange(kg ? next * KG : next); };
  // From 27, minus goes to 25 and plus to 30, so the numbers stay the ones on the weights.
  const up = () => put((Math.floor((now ?? 0) / step + 1e-6) + 1) * step), down = () => put((Math.ceil((now ?? min) / step - 1e-6) - 1) * step);
  const [wheel, setWheel] = useState(false), [typing, setTyping] = useState<string | null>(null), open = useRef(false), box = useRef<View>(null), [pos] = useState(() => new Animated.Value(0)), at = useRef(0), from = useRef(0), moved = useRef(false), [mid, setMid] = useState(0), last = Math.round(max / step), first = Math.round(min / step);
  const latest = useRef({ put, step }); latest.current = { put, step };
  const show = (on: boolean) => { open.current = on; setWheel(on); }, start = () => { if (off) return; setTyping(null); at.current = (now ?? min) / step; pos.setValue(at.current); setMid(Math.round(at.current)); moved.current = false; from.current = at.current; show(true); };
  const slide = useRef((rows: number) => { const next = Math.max(first, Math.min(last, from.current + rows)); at.current = next; pos.setValue(next); const row = Math.round(next); setMid(row); if (Math.abs(rows) > 0.3) moved.current = true; });
  const land = useRef(() => { const row = Math.round(at.current); from.current = row; at.current = row; Animated.timing(pos, { toValue: row, duration: a.settle, useNativeDriver: false }).start(); if (moved.current) latest.current.put(row * latest.current.step); });
  // The finger that held the number keeps going and turns the wheel. Let go after a turn and it closes; let go without one and it stays.
  const drag = useMemo(() => { const over = () => { const turned = moved.current; land.current(); if (turned) setTimeout(() => show(false), a.settle); }; return PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => open.current, onStartShouldSetPanResponder: () => open.current, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from.current = at.current; }, onPanResponderMove: (_, g) => slide.current(-g.dy / a.line), onPanResponderRelease: over, onPanResponderTerminate: over,
  }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A mouse or trackpad turns it too, and the page behind keeps still.
  const face = useRef<View>(null); useEffect(() => {
    const node = Platform.OS === 'web' && wheel ? (face.current as unknown as HTMLElement | null) : null; if (!node?.addEventListener) return undefined; let sum = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const roll = (e: WheelEvent) => { e.preventDefault(); sum += e.deltaY / a.line / 1.6; slide.current(sum); clearTimeout(timer); timer = setTimeout(() => { sum = 0; land.current(); }, a.settle); };
    node.addEventListener('wheel', roll, { passive: false }); return () => { node.removeEventListener('wheel', roll); clearTimeout(timer); };
  }, [wheel]);
  const typed = (words: string) => { setTyping(null); const n = Number(words.replace(',', '.').replace(/[^0-9.]/g, '')); if (words.trim() && n >= (own ? own.min : 0.1)) put(what === 'load' ? n : Math.round(n)); };
  const act = (e: { nativeEvent: { actionName: string } }) => (e.nativeEvent.actionName === 'increment' ? up : down)(), low = now === null || now <= min, number = wheel ? tidy(mid * step) : now;
  return <View ref={box} accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ text: `${now ?? 'None'} ${said}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={act} style={[styles.pill, wheel && exact.over]} {...drag.panHandlers}>
    {wheel ? <Pressable testID={`${testID}-away`} accessibilityLabel="Close the wheel" onPress={() => show(false)} style={styles.away} /> : null}
    <Tap testID={`${testID}-down`} label={`Less, ${name}`} disabled={off || low} onPress={down} onLongPress={start} down={styles.down} style={[styles.step, (off || low) && exact.off]}><Icon name="minus" /></Tap>
    {typing !== null ? <View style={styles.mid}><TextInput testID={`${testID}-input`} accessibilityLabel={`Type the ${name}`} ref={focusQuietly} selectTextOnFocus keyboardType={kg ? 'decimal-pad' : 'number-pad'} inputMode={kg ? 'decimal' : 'numeric'} returnKeyType="done" value={typing} onChangeText={setTyping} onSubmitEditing={() => typed(typing)} onBlur={() => typed(typing)} maxLength={5} {...type.scaling} style={[type.style, styles.input, { color: c.ink }]} /><Txt role="caption" tone="soft" numberOfLines={1} maxFontSizeMultiplier={1.15} style={exact.unit}>{shows ?? said}</Txt></View>
      : <Pressable testID={`${testID}-type`} accessibilityRole="button" accessibilityLabel={`${now ?? 'No'} ${said}. Type it, or press and hold to turn`} disabled={off} delayLongPress={a.hold} onLongPress={start} onPress={() => { if (!open.current) { if (now === null) start(); else setTyping(`${now}`); } }} style={styles.mid}><Txt role="sectionTitle" digits testID={testID} numberOfLines={1} maxFontSizeMultiplier={1.25}>{number ?? 'Pick'}</Txt><Txt role="caption" tone="soft" numberOfLines={1} maxFontSizeMultiplier={1.15} style={exact.unit}>{number === null ? 'weight' : shows ?? said}</Txt></Pressable>}
    <Tap testID={`${testID}-up`} label={`More, ${name}`} disabled={off} onPress={up} onLongPress={start} down={styles.down} style={[styles.step, off && exact.off]}><Icon name="plus" /></Tap>
    {wheel ? <View ref={face} testID={`${testID}-wheel`} style={[styles.wheel, lift.high]}><View pointerEvents="none" style={styles.band} />
      <Animated.View style={[styles.rows, { transform: [{ translateY: Animated.multiply(pos, -a.line) }] }]}>{Array.from({ length: a.spare * 2 + 1 }, (_, i) => mid - a.spare + i).filter((i) => i >= first && i <= last).map((i) => { const on = i === mid; return <Pressable key={i} testID={`${testID}-${tidy(i * step)}`} accessibilityLabel={`${tidy(i * step)} ${said}`} onPress={() => { put(i * step); show(false); }} style={[styles.row, { top: i * a.line }, !on && exact.faint]}><Txt role={on ? 'sectionTitle' : 'bodyStrong'} digits maxFontSizeMultiplier={1.15}>{tidy(i * step)}</Txt></Pressable>; })}</Animated.View></View> : null}
  </View>;
}
/** The two numbers of a set beside each other: how many or how long, and how heavy. */
export function Amounts({ id, set, onChange, off, testID = '', loaded = set.load !== null }: { id: string; set: SetGoal; onChange: (next: Partial<SetGoal>) => void; /** While a timer runs. */ off?: boolean; testID?: string; /** Takes a weight, even before one is picked. */ loaded?: boolean }) {
  const styles = useStyles(), { narrow } = useLook(), { s } = useForm(), timed = set.secs !== undefined, each = !!movementById[id]?.gear.includes('dumbbells') && / each$/.test(loadWords(set, id, s.profile.units));
  return <View style={styles.both}>{timed ? <Amount testID={`${testID}secs`} what="secs" value={set.secs ?? 5} off={off} onChange={(secs) => onChange({ secs })} /> : <Amount testID={`${testID}reps`} what="reps" unit={perSide(id) ? 'reps a side' : undefined} shows={perSide(id) && narrow ? 'each side' : undefined} value={set.reps ?? 1} onChange={(reps) => onChange({ reps })} />}
    {loaded ? <Amount testID={`${testID}load`} what="load" unit={each ? `${s.profile.units} each` : undefined} value={set.load} off={off} onChange={(load) => onChange({ load })} /> : null}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  both: { flexDirection: 'row', gap: space.s8, zIndex: 2 }, pill: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.quiet, ...exact.pill, userSelect: 'none' } as object, step: { ...exact.step, alignItems: 'center', justifyContent: 'center', borderRadius: exact.pill.borderRadius }, down: { backgroundColor: c.quietDown }, mid: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  input: exact.type as object, away: { position: 'absolute', ...exact.far },
  wheel: { position: 'absolute', left: 0, right: 0, ...exact.under, ...exact.wheel, backgroundColor: c.panel, overflow: 'hidden' }, band: { position: 'absolute', left: space.s8, right: space.s8, ...exact.mid, backgroundColor: c.chosen }, rows: { position: 'absolute', left: 0, right: 0, top: exact.mid.top }, row: { position: 'absolute', left: 0, right: 0, ...exact.line, alignItems: 'center', justifyContent: 'center' },
}));
