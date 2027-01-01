// One number on a line you slide from left to right. The same control asks for height, weight and the time of a reminder.
// Drag it, tap minus or plus, use the arrow keys, or tap the number and type.
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type GestureResponderEvent } from 'react-native';
import Svg, { Line, Text as SvgText } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { T, focusRing, useTalk, useTypeScale } from './parts';
import { talkFont, talkLayout as L, talkSpace as sp, talkStroke as stroke, talkType } from './tokens';

const GAP = L.rulerGap;
export type RulerProps = Readonly<{
  /** Null until it has been set: the line waits at `start` and shows no number, so nobody's answer is guessed for them. */
  value: number | null; start: number; min: number; max: number; /** How often a mark is tall and labelled, in steps. */ major: number;
  mark: (v: number) => string; show: (v: number) => string; /** The same value as typed, and back. */ type: (v: number) => string; read: (text: string) => number | null;
  onChange: (v: number) => void; label: string; testID: string; units?: Readonly<{ now: string; options: readonly (readonly [string, string, string])[]; onPick: (id: string) => void }>; off?: boolean;
}>;

export function Ruler({ value, start, min, max, major, mark, show, type, read, onChange, label, testID, units, off }: RulerProps) {
  const { c, forced } = useTalk();
  const scale = useTypeScale('small'), big = useTypeScale('title');
  const [width, setWidth] = useState(340);
  const [drag, setDrag] = useState<number | null>(null);
  const [typing, setTyping] = useState<string | null>(null);
  const from = useRef({ x: 0, at: 0, moved: false });
  const at = drag ?? value ?? start;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const put = (v: number) => onChange(clamp(Math.round(v)));
  const nudge = (by: number) => put((value ?? start) + by);
  const begin = (e: GestureResponderEvent) => { from.current = { x: e.nativeEvent.pageX, at, moved: false }; };
  const move = (e: GestureResponderEvent) => {
    const next = clamp(from.current.at - (e.nativeEvent.pageX - from.current.x) / GAP);
    if (Math.abs(e.nativeEvent.pageX - from.current.x) > 2) from.current.moved = true;
    if (!from.current.moved) return;
    setDrag(next);
    if (Math.round(next) !== value) onChange(Math.round(next));
  };
  const end = (e: GestureResponderEvent) => {
    // A tap on the line goes to the mark under the finger.
    if (!from.current.moved) { const x = (e.nativeEvent as { locationX?: number }).locationX; if (x !== undefined) put(at + (x - width / 2) / GAP); }
    setDrag(null);
  };
  const line = useRef<View>(null);
  const nudgeRef = useRef(nudge); nudgeRef.current = nudge;
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const el = line.current as unknown as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (by) { e.preventDefault(); nudgeRef.current(by); }
    };
    el?.addEventListener('keydown', onKey);
    return () => el?.removeEventListener('keydown', onKey);
  }, []);
  const room = Math.ceil(width / GAP / 2) + major * 2, every = scale > 1.5 ? major * 2 : major;
  const marks: number[] = [];
  for (let v = Math.max(min, Math.floor(at) - room); v <= Math.min(max, Math.ceil(at) + room); v += 1) marks.push(v);
  const commit = () => { if (typing !== null) { const v = read(typing); if (v !== null) put(v); } setTyping(null); };
  const ink = off ? c.soft : c.ink, tall = L.ruler + talkType.small.lineHeight * (scale - 1);
  const size = { fontFamily: talkType.number.fontFamily, fontSize: talkType.number.fontSize * Math.min(big, 1.35), lineHeight: talkType.number.lineHeight * Math.min(big, 1.35) };
  return (
    <View style={s.all} testID={testID}>
      <View style={s.top}>
        <Step icon="minus" label={`Less. ${label}`} onPress={() => nudge(-1)} testID={`${testID}-less`} />
        <TextInput testID={`${testID}-number`} value={typing ?? (value === null ? '' : show(value))} onFocus={() => setTyping(value === null ? '' : type(value))} onChangeText={setTyping} onBlur={commit} onSubmitEditing={commit}
          placeholder="Slide or type" placeholderTextColor={c.soft} accessibilityLabel={`${label}. Type it here`} allowFontScaling={!forced} maxFontSizeMultiplier={1.35} selectTextOnFocus returnKeyType="done"
          style={[s.number, size, value === null && typing === null && { fontSize: talkType.title.fontSize * Math.min(big, 1.35) }, { color: ink, borderBottomColor: typing !== null ? c.action : c.chipLine }]} />
        <Step icon="plus" label={`More. ${label}`} onPress={() => nudge(1)} testID={`${testID}-more`} />
      </View>
      {units ? (
        <View style={[s.units, { borderColor: c.chipLine }]} accessibilityRole="radiogroup" accessibilityLabel="Units">
          {units.options.map(([id, text, spoken]) => (
            <Pressable key={id} testID={`${testID}-${id}`} accessibilityRole="radio" accessibilityState={{ checked: units.now === id }} aria-checked={units.now === id} accessibilityLabel={spoken} onPress={() => units.onPick(id)} hitSlop={sp.sm}
              style={(state) => [s.unit, units.now === id && { backgroundColor: c.ink }, (state as { focused?: boolean }).focused && focusRing(c)]}><T role="smallStrong" color={units.now === id ? c.paper : c.ink}>{text}</T></Pressable>
          ))}
        </View>
      ) : null}
      <View ref={line} testID={`${testID}-line`} accessible role="slider" tabIndex={0} accessibilityLabel={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value ?? start} aria-valuetext={value === null ? 'Not set' : show(value)}
        accessibilityValue={{ min, max, now: value ?? start, text: value === null ? 'Not set' : show(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width || 340)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => !from.current.moved}
        onResponderGrant={begin} onResponderMove={move} onResponderRelease={end} onResponderTerminate={() => setDrag(null)}
        style={[s.line, { height: tall, backgroundColor: c.tableDeep }, WEB_DRAG]}>
        <View pointerEvents="none">
          <Svg width={width} height={tall}>
            {marks.map((v) => {
              const x = width / 2 + (v - at) * GAP, main = v % major === 0;
              return <Line key={v} x1={x} x2={x} y1={0} y2={main ? L.tickTall : L.tickShort} stroke={main ? c.soft : c.chipLine} strokeWidth={main ? stroke.bold : stroke.hair} opacity={off ? 0.5 : 1} />;
            })}
            {marks.filter((v) => v % every === 0).map((v) => <SvgText key={`t${v}`} x={width / 2 + (v - at) * GAP} y={tall - L.rulerLabel} fontFamily={talkFont.strong} fontSize={talkType.small.fontSize * scale} fill={c.soft} textAnchor="middle">{mark(v)}</SvgText>)}
            <Line x1={width / 2} x2={width / 2} y1={0} y2={L.needle} stroke={off ? c.soft : c.action} strokeWidth={L.needleWide} strokeLinecap="round" />
          </Svg>
        </View>
      </View>
    </View>
  );
}
const WEB_DRAG = (Platform.OS === 'web' ? { touchAction: 'pan-y', cursor: 'grab', userSelect: 'none' } : {}) as object;

function Step({ icon, label, onPress, testID }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; testID: string }) {
  const { c } = useTalk();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={(state) => [s.step, { borderColor: c.chipLine, backgroundColor: state.pressed ? c.chipPressed : c.paper }, (state as { focused?: boolean }).focused && focusRing(c)]}>
      <Icon name={icon} size={sp.xxl - 4} color={c.ink} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  all: { gap: sp.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: sp.md },
  number: { flex: 1, minWidth: 0, minHeight: L.buttonHeight, textAlign: 'center', borderBottomWidth: stroke.strong, outlineStyle: 'none', padding: 0 } as object,
  step: { width: L.target + sp.sm, height: L.target + sp.sm, borderRadius: L.radius.button, borderWidth: stroke.strong, alignItems: 'center', justifyContent: 'center' },
  units: { flexDirection: 'row', alignSelf: 'center', borderWidth: stroke.hair, borderRadius: L.radius.chip, overflow: 'hidden', padding: sp.hair },
  unit: { minWidth: L.target + sp.sm, minHeight: L.target - sp.lg, borderRadius: L.radius.chip, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.md },
  line: { borderRadius: L.radius.tile, overflow: 'hidden' },
});
