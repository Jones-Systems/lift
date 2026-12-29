// The few parts this flow is built from.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import type { Change } from './model';
import { c, cap, font, k, ms, type } from './tokens';

export const Scale = createContext({ text: 1, calm: false, tight: false });
type Kind = keyof typeof type;
export function T({ kind = 'body', weight, color = c.ink, max, center, style, ...rest }: { kind?: Kind; weight?: keyof typeof font; color?: string; /** Stops growing here. */ max?: number; center?: boolean } & TextProps) {
  const { text } = useContext(Scale), [size, line] = type[kind], by = Math.min(text, max ?? text);
  const title = kind === 'title' || kind === 'titleSmall' || kind === 'big' || kind === 'bigSmall', strong = kind === 'strong' || kind === 'cue' || kind === 'value' || kind === 'clock';
  return <Text {...rest} maxFontSizeMultiplier={max} style={[{ fontFamily: font[weight ?? (title ? 'title' : strong ? 'strong' : 'regular')], fontSize: size * by, lineHeight: line * by, color, textAlign: center ? 'center' : 'left' }, (kind === 'value' || kind === 'clock') && { fontVariant: ['tabular-nums'] }, style]} />;
}

type Press = { label: string; onPress: () => void; testID?: string; disabled?: boolean; a11y?: string; style?: StyleProp<ViewStyle> };
/** The one main button. `strong` records a set; `soft` moves on without recording anything. */
export function Main({ label, onPress, testID, tone = 'strong', a11y }: Press & { tone?: 'strong' | 'soft' }) {
  const { tight } = useContext(Scale), strong = tone === 'strong';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? label} onPress={onPress}
      style={({ pressed }) => ({ minHeight: tight ? k.buttonTight : k.button, borderRadius: k.pill, paddingHorizontal: k.s16, alignItems: 'center', justifyContent: 'center', backgroundColor: strong ? (pressed ? c.greenDown : c.green) : pressed ? c.quietDown : c.quiet })}>
      <T kind="strong" weight="bold" max={cap.controls} center color={strong ? c.onDeep : c.ink}>{label}</T>
    </Pressable>
  );
}
/** A small pill, on the light or the deep tone. */
export function Pill({ label, onPress, testID, deep, icon, a11y, filled = true, style }: Press & { deep?: boolean; icon?: IconName; filled?: boolean }) {
  const ink = deep ? c.onDeep : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? label} onPress={onPress}
      style={({ pressed }) => [{ minHeight: k.target, minWidth: k.target, borderRadius: k.round, paddingHorizontal: k.s14, flexDirection: 'row', gap: k.s6, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? (deep ? c.veilDown : c.quietDown) : !filled ? c.clear : deep ? c.veil : c.veilLight }, style]}>
      {icon ? <Icon name={icon} size={k.s20} color={ink} /> : null}
      <T weight="strong" color={ink} max={cap.controls} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}
/** Words that can be tapped, underlined so they read as such. */
export function Link({ label, onPress, testID, a11y, color = c.green }: Press & { color?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? label} onPress={onPress} hitSlop={k.s4} style={({ pressed }) => ({ minHeight: k.target, minWidth: k.target, alignItems: 'center', justifyContent: 'center', opacity: pressed ? k.press : 1 })}>
      <T weight="strong" color={color} max={cap.controls} style={{ textDecorationLine: 'underline' }}>{label}</T>
    </Pressable>
  );
}

function Round({ icon, onPress, a11y, testID, disabled }: { icon: IconName; onPress: () => void; a11y: string; testID: string; disabled?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: k.target, height: k.target, borderRadius: k.round, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.quietDown : c.quiet, opacity: disabled ? k.faded : 1 })}>
      <Icon name={icon} size={k.s24} color={c.ink} />
    </Pressable>
  );
}
/** One value with its minus and plus. A changed value says what it was, and Undo sits right there. */
export function Stepper({ id, label, value, was, onStep, onUndo, atLeast }: { id: 'kg' | 'reps'; label: string; value: string; was: string | null; onStep: (dir: 1 | -1) => void; onUndo: () => void; atLeast: boolean }) {
  const { text } = useContext(Scale), name = label.toLowerCase();
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Pressable testID={`re1-was-${id}`} disabled={!was} accessibilityRole={was ? 'button' : 'text'} accessibilityLabel={was ? `${label} was ${was}. Undo` : label} hitSlop={k.s10} onPress={onUndo} style={{ height: type.small[1] * Math.min(text, cap.controls) + k.s6, alignItems: 'center' }}>
        {was ? <T kind="small" max={cap.controls} numberOfLines={1} color={c.green}>Was {was} · <T kind="small" weight="strong" max={cap.controls} color={c.green} style={{ textDecorationLine: 'underline' }}>Undo</T></T>
          : <T kind="small" max={cap.controls} numberOfLines={1} color={c.soft}>{label}</T>}
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Round testID={`re1-less-${id}`} icon="minus" a11y={`Less ${name}`} disabled={atLeast} onPress={() => onStep(-1)} />
        <View testID={`re1-value-${id}`} accessible accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <T kind="value" max={cap.figure}>{value}</T>
        </View>
        <Round testID={`re1-more-${id}`} icon="plus" a11y={`More ${name}`} onPress={() => onStep(1)} />
      </View>
    </View>
  );
}

const TALL: Record<string, number> = { 20: 1, 15: 0.88, 10: 0.76, 5: 0.6, 2.5: 0.46, 1.25: 0.38 };
type PlateState = 'on' | 'add' | 'off';
function Plate({ kg, state, high, from, wide }: { kg: number; state: PlateState; high: number; from: number; wide: number }) {
  const { calm } = useContext(Scale), x = useRef(new Animated.Value(from)).current;
  // A plate that was just put on slides to its place, so the picture shows what "Done" did.
  useEffect(() => { if (calm || !from) x.setValue(0); else Animated.timing(x, { toValue: 0, duration: ms.swap, useNativeDriver: false }).start(); }, [calm, from, x]);
  const word = kg === 1.25 || wide < k.plateWide ? k.s12 : k.s16;
  return (
    <Animated.View style={{ width: wide, height: high * TALL[kg], borderRadius: k.s8, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }], backgroundColor: state === 'on' ? c.ink : state === 'add' ? c.green : c.clear, borderWidth: state === 'off' ? k.hair : 0, borderStyle: 'dashed', borderColor: c.soft }}>
      <Text allowFontScaling={false} style={{ fontFamily: font.strong, fontSize: word, color: state === 'off' ? c.soft : c.onDeep }}>{state === 'add' ? '+' : state === 'off' ? '−' : ''}{kg}</Text>
    </Animated.View>
  );
}
/** One end of the bar with its plates in order: what stays, what comes off, what goes on. */
export function BarEnd({ on, change, high }: { on: readonly number[]; change: Change | null; high: number }) {
  const stay = change ? on.slice(0, on.length - change.off.length) : on, off = change ? [...change.off].reverse() : [], add = change?.add ?? [], { calm } = useContext(Scale);
  const wide = stay.length + off.length + add.length > k.plateMany ? k.plateNarrow : k.plateWide;
  const known = useRef(stay.length); const slid = !change && !calm ? known.current : Infinity;
  useEffect(() => { known.current = stay.length; }, [stay.length]);
  const say = [stay.length ? `${stay.join(', ')} kg stays on` : '', off.length ? `${off.join(', ')} kg comes off` : '', add.length ? `${add.join(', ')} kg goes on` : ''].filter(Boolean).join('. ') || 'Empty bar';
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`One side of the bar. ${say}.`} style={{ flexDirection: 'row', alignItems: 'center', height: high, gap: k.s2, flexShrink: 1 }}>
      <View style={{ width: k.shaft, height: k.s8, backgroundColor: c.steel, marginLeft: -k.gutter }} />
      <View style={{ width: k.s8, height: k.s24, borderRadius: k.s2, backgroundColor: c.steel, marginLeft: -k.s2 }} />
      {stay.map((kg, i) => <Plate key={`on${i}:${kg}`} kg={kg} state="on" high={high} wide={wide} from={i >= slid ? k.s24 : 0} />)}
      {off.map((kg, i) => <Plate key={`off${i}:${kg}`} kg={kg} state="off" high={high} wide={wide} from={0} />)}
      {add.map((kg, i) => <Plate key={`add${i}:${kg}`} kg={kg} state="add" high={high} wide={wide} from={0} />)}
      <View style={{ width: k.s24, height: k.s14, borderTopRightRadius: k.s4, borderBottomRightRadius: k.s4, backgroundColor: c.steel, marginLeft: -k.s2 }} />
    </View>
  );
}

/** New words fade in where the old ones were. */
export function Swap({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useContext(Scale), seen = useRef(id), o = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    if (seen.current === id) return; seen.current = id; if (calm) { o.setValue(1); return; }
    o.setValue(0); Animated.timing(o, { toValue: 1, duration: ms.swap, useNativeDriver: false }).start();
  }, [calm, id, o]);
  return <Animated.View style={[style, { opacity: o }]}>{children}</Animated.View>;
}
