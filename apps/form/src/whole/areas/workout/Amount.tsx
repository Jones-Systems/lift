// Any weight, reps or seconds: slide left and right, step, or pick what was used before.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import { lastTime, nameOf, perSide, setDraft } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Chip, Chips, Empty, SheetBody, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { takesWeight } from './moves';
import { Dial, loadParts } from './parts';
import { grown, sizes } from './tokens';

export type What = 'load' | 'reps' | 'secs';
const room = { load: { min: 0, max: 200, mark: 10 }, reps: { min: 1, max: 50, mark: 5 }, secs: { min: 5, max: 180, mark: 10 } } as const;

export function Amount({ what }: { what: What }) {
  const { s, set, back } = useForm(), styles = useStyles(), { scale } = useLook(), live = s.live, m = live?.moves[live.at]; if (!live || !m) return <SheetBody><Empty title="No workout is open" /></SheetBody>;
  const units = s.profile.units, value = (what === 'load' ? live.draft.load : live.draft[what]) ?? 0, { min, max } = room[what], kilos = what === 'load' && units === 'kg', mark = kilos ? 11 : room[what].mark, put = (n: number) => { const next = Math.min(max, Math.max(min, n)); set((f) => setDraft(f, what === 'load' ? { load: next || null } : { [what]: next })); };
  const [number, unit] = what === 'load' ? (value ? loadParts(value, m.id, units) : ['None', takesWeight(m.id) ? 'no weight' : 'body weight']) : [`${value}`, what === 'reps' ? `reps${perSide(m.id) ? ' each side' : ''}` : 'seconds'];
  const last = lastTime(s, m.id), say = (n: number) => (what === 'load' ? loadParts(n, m.id, units).join(' ') : `${n}`), used = [...new Set((last?.sets ?? []).map((x) => (what === 'load' ? x.load : x[what])).filter((x): x is number => !!x))], plan = what === 'load' ? m.sets[live.set]?.load : m.sets[live.set]?.[what];
  return <SheetBody testID="amount-sheet" footer={<Button label="Done" testID="amount-done" onPress={back} />}>
    <Txt tone="soft">{`${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}`}</Txt>
    <View style={styles.middle}><Txt role="stat" digits testID="amount" style={grown(sizes.big, Math.min(scale, 1.2))}>{number}</Txt><Txt role="bodyStrong" tone="soft">{unit}</Txt></View>
    <Ruler label={what === 'load' ? 'weight' : what} value={value} min={min} max={max} mark={mark} name={(n) => `${kilos ? Math.round(n / 2.205) : n}`} say={`${number} ${unit}`} onChange={put} />
    <View style={styles.steps}><Dial testID="by-one" label="by one" value="1" unit="at a time" downOff={value <= min} onDown={() => put(value - 1)} onUp={() => put(value + 1)} /></View>
    {used.length || plan ? <Chips label="Quick picks">{plan ? <Chip testID="pick-plan" label={`Plan: ${say(plan)}`} on={value === plan} onPress={() => put(plan)} /> : null}{used.filter((x) => x !== plan).slice(0, 3).map((x) => <Chip key={x} testID={`pick-${x}`} label={`Last time: ${say(x)}`} on={value === x} onPress={() => put(x)} />)}</Chips> : what === 'load' && m.find ? <Txt tone="soft">Not sure? Pick something you could lift easily. You can go up after the first set.</Txt> : null}
  </SheetBody>;
}

/** A scale that slides under a fixed needle. */
function Ruler({ label, value, min, max, mark, name, say, onChange }: { label: string; value: number; min: number; max: number; /** A tall mark with its number, every so many. */ mark: number; name: (value: number) => string; say: string; onChange: (value: number) => void }) {
  const styles = useStyles(), { calm } = useLook(), step = sizes.ruler.step, [wide, setWide] = useState(0), [x] = useState(() => new Animated.Value(-(value - min) * step)), from = useRef(0), dragging = useRef(false), now = useRef({ value, onChange }); now.current = { value, onChange };
  useEffect(() => { if (dragging.current) return undefined; const to = -(value - min) * step, run = Animated.timing(x, { toValue: to, duration: calm ? 1 : 180, useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, min, step, value, x]);
  const drag = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { dragging.current = true; from.current = now.current.value; },
    onPanResponderMove: (_, g) => { const at = Math.min(max, Math.max(min, from.current - g.dx / step)); x.setValue(-(at - min) * step); const next = Math.round(at); if (next !== now.current.value) now.current.onChange(next); },
    onPanResponderRelease: () => { dragging.current = false; Animated.timing(x, { toValue: -(now.current.value - min) * step, duration: 120, useNativeDriver: false }).start(); }, onPanResponderTerminate: () => { dragging.current = false; },
  }), [max, min, step, x]);
  const marks = useMemo(() => Array.from({ length: max - min + 1 }, (_, i) => min + i), [max, min]);
  return <View testID="ruler" accessible accessibilityRole="adjustable" accessibilityLabel={`Slide to set the ${label}`} accessibilityValue={{ text: say }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))} onLayout={(e) => setWide(e.nativeEvent.layout.width)} {...drag.panHandlers} style={styles.ruler}>
    <Animated.View pointerEvents="none" aria-hidden style={[styles.marks, { left: wide / 2 - step / 2, transform: [{ translateX: x }] }]}>{marks.map((n) => <View key={n} style={styles.mark}><View style={[styles.tick, n % mark === 0 && styles.tickTall]} />{n % mark === 0 ? <View style={styles.markWords}><Txt role="caption" tone="soft" digits numberOfLines={1} maxFontSizeMultiplier={1}>{name(n)}</Txt></View> : null}</View>)}</Animated.View>
    <View pointerEvents="none" style={[styles.needle, { left: wide / 2 - sizes.ruler.needleWide / 2 }]} />
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  middle: { alignItems: 'center' }, steps: { paddingHorizontal: space.s24, flexDirection: 'row' }, ruler: { height: sizes.ruler.height, overflow: 'hidden', borderRadius: size.card, backgroundColor: c.stage },
  marks: { position: 'absolute', top: space.s8, bottom: 0, flexDirection: 'row' }, mark: { width: sizes.ruler.step, alignItems: 'center' }, tick: { width: sizes.tick.width, borderRadius: sizes.tick.borderRadius, height: sizes.tick.short, backgroundColor: c.soft, ...sizes.faint }, tickTall: { height: sizes.tick.tall, opacity: 1 }, markWords: { position: 'absolute', top: sizes.tick.tall + space.s4, width: size.target, left: (sizes.ruler.step - size.target) / 2, alignItems: 'center' },
  needle: { position: 'absolute', top: space.s4, width: sizes.ruler.needleWide, height: sizes.ruler.needle - space.s8, borderRadius: sizes.ruler.needleWide / 2, backgroundColor: c.action },
}));
