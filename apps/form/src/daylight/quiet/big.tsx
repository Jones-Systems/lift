// Large pieces the pages share: a scale to pull under one fixed needle, letters to type in at the size of a title, a line with a place on
// it, and words that stand as large as what they count.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { TextScaleOverride, useInputType } from '../../variants/a/theme';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Serif, Steady } from './parts';
import { clear, k, line, rail, type, type TypeId } from './tokens';

/** A long scale under one needle that stays. Pull it along, or step it at its ends. */
export function Ruler({ value, min, max, step, label, say, onChange, testID, tall = 10 }: { value: number; min: number; max: number; step: number; label: string; say: (n: number) => string; onChange: (n: number) => void; testID?: string; /** Every so many marks, a taller one. */ tall?: number }) {
  const styles = useStyles(), { c } = useLook(), [w, setW] = useState(0), from = useRef(value), now = useRef({ value, onChange }); now.current = { value, onChange };
  const fit = (n: number) => Math.min(max, Math.max(min, Math.round(n / step) * step)), to = (n: number) => { const next = fit(n); if (next !== now.current.value) now.current.onChange(next); }, move = useRef(to); move.current = to;
  const pan = useMemo(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = now.current.value; }, onPanResponderMove: (_, g) => move.current(from.current - Math.round(g.dx / k.notch) * step) }), [step]);
  const half = w / 2, many = Math.ceil(half / k.notch); let low = '', high = '';
  for (let i = -many; i <= many; i += 1) { const n = value + i * step, x = half + i * k.notch; if (n < min || n > max || x < 0 || x > w) continue; if (Math.round(n / step) % tall === 0) high += `M${x} ${k.scale.high}V${k.scale.foot}`; else low += `M${x} ${k.scale.low}V${k.scale.foot}`; }
  const end = (way: 1 | -1) => <Tap testID={testID ? `${testID}-${way > 0 ? 'up' : 'down'}` : undefined} label={`${way > 0 ? 'More' : 'Less'}, ${label}`} disabled={way > 0 ? value >= max : value <= min} onPress={() => to(value + way * step)} style={styles.end}><Icon name={way > 0 ? 'plus' : 'minus'} tone="action" /></Tap>;
  return <View style={styles.ruler}>{end(-1)}<View testID={testID} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => to(value + (e.nativeEvent.actionName === 'increment' ? step : -step))} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} {...pan.panHandlers} style={styles.scale}>
    {w ? <View pointerEvents="none"><Svg width={w} height={k.scale.box}><Path d={low} stroke={rail} strokeWidth={line.mid} /><Path d={high} stroke={c.ink} strokeWidth={line.mid} /></Svg></View> : null}<View pointerEvents="none" style={styles.fixed}><View style={styles.fixedHead} /></View></View>{end(1)}</View>;
}
/** Typing at the size of a title, on a heavier line. */
export function BigField({ label, as = 'title', style, ...rest }: TextInputProps & { label: string; as?: TypeId }) {
  const styles = useStyles(), { c, scale } = useLook(), face = useInputType('sectionTitle'), by = Math.min(scale, 1.2), t = type[as];
  return <TextInput accessibilityLabel={label} placeholderTextColor={c.soft} allowFontScaling={false} {...rest} style={[face.style, { fontSize: t.fontSize * by, lineHeight: t.lineHeight * by, letterSpacing: t.letterSpacing, minHeight: t.lineHeight * by + space.s16 }, styles.type, style]} />;
}
/** Three places on a line, and a heavier piece from where it was to where it is. */
export function Places({ options, at, was, onPick, testID }: { options: readonly { id: string; label: string }[]; at: string; was?: string; onPick?: (id: string) => void; testID?: string }) {
  const styles = useStyles(), spot = (id?: string) => Math.max(0, options.findIndex((x) => x.id === id)) / Math.max(1, options.length - 1), to = spot(at), from = was === undefined ? to : Math.min(spot(was), to), pct = (n: number) => `${n * 100}%` as const;
  return <View><View style={styles.placeLine}><View style={styles.placeThin} /><View style={[styles.placeHeavy, { left: pct(from), width: pct(to - from) }]} />{options.map((x) => { const on = x.id === at; return <View key={x.id} style={[styles.placeDot, { left: pct(spot(x.id)) }, on && styles.placeOn]} />; })}</View>
    <View style={styles.placeWords}>{options.map((x, i) => { const on = x.id === at, words = <Steady to={1.3}><Txt role={on ? 'bodyStrong' : 'meta'} tone={on ? 'action' : 'soft'} style={i === 0 ? undefined : i === options.length - 1 ? styles.right : styles.middle}>{x.label}</Txt></Steady>; return onPick ? <Tap key={x.id} role="radio" chosen={on} label={x.label} testID={testID ? `${testID}-${x.id}` : undefined} onPress={() => onPick(x.id)} style={[styles.placeTap, i > 0 && i < options.length - 1 && styles.placeMid]}>{words}</Tap> : <View key={x.id} style={[styles.placeWord, i > 0 && i < options.length - 1 && styles.placeMid]}>{words}</View>; })}</View></View>;
}
/** A number set large, with what it counts small beside it or under it. */
export function Figure2({ n, of, as = 'count', under, cap = 1.15, testID, style }: { n: string; of: string; as?: TypeId; under?: boolean; cap?: number; testID?: string; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View testID={testID} accessible accessibilityLabel={`${n} ${of}`} style={[under ? undefined : styles.figure, style]}><TextScaleOverride fontScale={Math.min(useLook().scale, cap)}><Serif as={as} cap={cap} digits>{n}</Serif></TextScaleOverride><Txt tone="soft" style={styles.shrink}>{of}</Txt></View>;
}
/** On or off, as two words on a line. */
export function OnOff({ on, onChange, label, testID }: { on: boolean; onChange: (on: boolean) => void; label: string; testID?: string }) {
  const styles = useStyles();
  return <Tap role="switch" chosen={on} label={label} testID={testID} onPress={() => onChange(!on)} style={styles.switch}><Steady to={1.3}><Txt role="bodyStrong" tone={on ? 'action' : 'soft'} style={styles.right}>{on ? 'On' : 'Off'}</Txt></Steady><View style={styles.switchLine}><View style={styles.placeThin} /><View style={[styles.switchPiece, on && styles.switchOn]} /></View></Tap>;
}
/** Something to tell, beside a heavier line. */
export function Aside({ children, tone = 'action', testID }: { children: ReactNode; tone?: 'action' | 'care' | 'stop'; testID?: string }) { const styles = useStyles(); return <View testID={testID} style={[styles.aside, styles[tone]]}>{children}</View>; }

const useStyles = makeStyles(({ c }) => ({
  ruler: { flexDirection: 'row', alignItems: 'center' }, end: { width: k.tap, height: k.scale.box, alignItems: 'center', justifyContent: 'center' }, scale: { flex: 1, height: k.scale.box, overflow: 'hidden' }, fixed: { position: 'absolute', top: k.scale.top, bottom: k.scale.box - k.scale.foot, left: k.half, marginLeft: -line.heavy / 2, width: line.heavy, backgroundColor: c.action }, fixedHead: { position: 'absolute', top: -k.headOn / 2, left: (line.heavy - k.headOn) / 2, width: k.headOn, height: k.headOn, borderRadius: k.headOn, backgroundColor: c.action },
  type: { color: c.ink, backgroundColor: clear, borderBottomWidth: line.mid, borderBottomColor: c.ink, paddingHorizontal: 0, paddingVertical: space.s4, borderRadius: 0 },
  placeLine: { height: k.headOn, marginHorizontal: k.headOn / 2, justifyContent: 'center' }, placeThin: { position: 'absolute', left: 0, right: 0, height: line.thin, backgroundColor: rail }, placeHeavy: { position: 'absolute', height: line.heavy, backgroundColor: c.action }, placeDot: { position: 'absolute', width: k.head1, height: k.head1, borderRadius: k.head1, marginLeft: -k.head1 / 2, borderWidth: line.mid, borderColor: rail, backgroundColor: c.panel }, placeOn: { width: k.headOn, height: k.headOn, marginLeft: -k.headOn / 2, borderColor: c.action, backgroundColor: c.action }, placeWords: { flexDirection: 'row', justifyContent: 'space-between' }, placeWord: { flex: 1, paddingTop: space.s4 }, placeMid: { flex: 1.5 }, placeTap: { flex: 1, minHeight: k.small, paddingTop: space.s4 }, middle: { textAlign: 'center' as const }, right: { textAlign: 'right' as const },
  figure: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s8, flexWrap: 'wrap' }, shrink: { flexShrink: 1 }, switch: { width: k.goal, minHeight: k.tap, justifyContent: 'center', gap: space.s4 }, switchLine: { height: line.heavy, justifyContent: 'center' }, switchPiece: { position: 'absolute', left: 0, width: k.half, height: line.heavy, backgroundColor: c.soft }, switchOn: { left: k.half, backgroundColor: c.action },
  aside: { borderLeftWidth: line.heavy, paddingLeft: space.s12 }, action: { borderLeftColor: c.action }, care: { borderLeftColor: c.care }, stop: { borderLeftColor: c.stop },
}));
