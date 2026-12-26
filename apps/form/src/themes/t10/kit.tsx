// T10 Luminous Pulse building blocks. Its one way of moving is "light travels": a pulse runs along a thread and whatever it
// passes lights up; a press sends out one ring of light; the sky leans toward where you are. No bounces, no boxes.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View, type AccessibilityRole, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, {
  Easing, runOnJS, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { solveRig } from '../../features/shared/figure/rig';
import { useTextScale } from '../../variants/a/theme';
import type { Curve } from '../t09t10core/curve';
import { EXERCISES } from '../t09t10core/data';
import type { SheetFrameProps } from '../t09t10core/sheet';
import { clipFrame, useArrived, useClipAngles, useStage } from '../t09t10core/stage';
import { useDemo } from '../t09t10core/store';
import { areaLight, cap10, g, glow, k, size10, time10, type10, type Role10 } from './kit.tokens';

export { Icon, type IconName };
export const ease = Easing.bezier(0.22, 0.8, 0.24, 1);
const APath = Reanimated.createAnimatedComponent(Path);
const ACircle = Reanimated.createAnimatedComponent(Circle);
export const useSvgId = () => useId().replace(/\W/g, '');

/* ---------------- text ---------------- */

export function useScale10() {
  const { fontScale } = useTextScale();
  return { scale: fontScale, large: fontScale >= 1.4, of: (role: Role10) => Math.min(fontScale, cap10[role] ?? Infinity) };
}
export function Txt({ role = 'body', color = g.ink, align, heading, lines, style, children, live, label }: {
  role?: Role10; color?: string; align?: TextStyle['textAlign']; heading?: boolean; lines?: number; style?: StyleProp<TextStyle>; children: ReactNode; live?: boolean; label?: string;
}) {
  const { of } = useScale10();
  const base = type10[role];
  const scale = of(role);
  return (
    <Text allowFontScaling={false} numberOfLines={lines} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label}
      style={[base, { fontSize: base.fontSize * scale, lineHeight: base.lineHeight * scale, color, textAlign: align }, style]}>{children}</Text>
  );
}

/* ---------------- pressing: one ring of light ---------------- */

export function Press({ onPress, label, hint, role = 'button', selected, expanded, checked, disabled, style, children, testID, ring = g.mint, radius = 999 }: {
  onPress?: () => void; label?: string; hint?: string; role?: AccessibilityRole; selected?: boolean; expanded?: boolean; checked?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string; ring?: string; radius?: number;
}) {
  const wave = useSharedValue(1);
  const [focused, setFocused] = useState(false);
  const { reduce } = useStage();
  const halo = useAnimatedStyle(() => ({ opacity: (1 - wave.value) * 0.9, transform: [{ scale: 1 + wave.value * 0.16 }] }));
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, expanded, disabled, checked }}
      aria-selected={selected} aria-expanded={expanded} aria-checked={checked} disabled={disabled} onPress={onPress}
      onFocus={(event) => setFocused(!!(event.nativeEvent as unknown as { target?: { matches?: (query: string) => boolean } }).target?.matches?.(':focus-visible'))} onBlur={() => setFocused(false)}
      onPressIn={() => { if (reduce) return; wave.value = 0; wave.value = withTiming(1, { duration: time10.press, easing: ease }); }}
      style={[style, focused && k.focus]}>
      <Reanimated.View pointerEvents="none" style={[k.ring, { borderRadius: radius, borderColor: ring }, halo]} />
      {children}
    </Pressable>
  );
}
const TONES = {
  mint: { fill: g.mint, ink: g.dark, shadow: glow.mint }, violet: { fill: g.violet, ink: '#1B1240', shadow: glow.violet }, ember: { fill: g.ember, ink: '#331507', shadow: glow.ember },
  veil: { fill: g.veilStrong, ink: g.ink, shadow: glow.none }, clear: { fill: g.clear, ink: g.mint, shadow: glow.none },
} as const;
export type Tone10 = keyof typeof TONES;
export function Btn({ label, onPress, tone = 'mint', icon, iconEnd, small, disabled, hint, style, testID, a11y }: {
  label: string; onPress: () => void; tone?: Tone10; icon?: IconName; iconEnd?: IconName; small?: boolean; disabled?: boolean; hint?: string; style?: StyleProp<ViewStyle>; testID?: string; a11y?: string;
}) {
  const look = TONES[tone];
  return (
    <Press onPress={onPress} label={a11y ?? label} hint={hint} disabled={disabled} testID={testID} ring={tone === 'veil' || tone === 'clear' ? g.mint : look.fill}
      style={[k.btn, small && k.btnSmall, { backgroundColor: look.fill, boxShadow: look.shadow, opacity: disabled ? 0.4 : 1 }, style]}>
      {icon ? <View style={k.keep}><Icon name={icon} size={size10.icon} color={look.ink} /></View> : null}
      <Txt role={small ? 'strong' : 'button'} color={look.ink} align="center" style={{ flexShrink: 1 }}>{label}</Txt>
      {iconEnd ? <View style={k.keep}><Icon name={iconEnd} size={size10.icon} color={look.ink} /></View> : null}
    </Press>
  );
}
export function RoundBtn({ icon, label, onPress, tint = g.veilStrong, ink = g.ink, disabled, testID, size = size10.target }: {
  icon: IconName; label: string; onPress: () => void; tint?: string; ink?: string; disabled?: boolean; testID?: string; size?: number;
}) {
  return (
    <Press onPress={onPress} label={label} disabled={disabled} testID={testID} style={[k.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint, opacity: disabled ? 0.35 : 1 }]}>
      <Icon name={icon} size={size10.icon} color={ink} />
    </Press>
  );
}

/* ---------------- motion: light travels ---------------- */

/** A beam that crosses once when the block is first seen. The block itself is already there and readable. */
export function Beam({ children, delay = 0, color = g.white, strength = 0.28, radius = 28, on = true, style }: { children: ReactNode; /** False keeps the light still, for something already read. */ on?: boolean; delay?: number; color?: string; strength?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const [ref, arrived] = useArrived(0.3);
  const { reduce } = useStage();
  const id = useSvgId();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => { if (on && arrived && !reduce && width) x.value = withDelay(delay, withTiming(1, { duration: time10.sweep, easing: Easing.inOut(Easing.quad) })); }, [on, arrived, reduce, width, delay, x]);
  const move = useAnimatedStyle(() => ({ opacity: x.value > 0 && x.value < 1 ? 1 : 0, transform: [{ translateX: -width * 0.7 + x.value * width * 1.8 }] }));
  return (
    <View ref={ref} style={[k.clip, { borderRadius: radius }, style]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {children}
      {reduce ? null : (
        <Reanimated.View pointerEvents="none" style={[k.cover, { width: width * 0.6 }, move]}>
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
            <Defs><LinearGradient id={id} x1="0" x2="1" y1="0" y2="0"><Stop offset="0" stopColor={color} stopOpacity={0} /><Stop offset="0.6" stopColor={color} stopOpacity={strength} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient>
              <LinearGradient id={`${id}v`} x1="0" x2="0" y1="0" y2="1"><Stop offset="0" stopColor={g.white} stopOpacity={0} /><Stop offset="0.5" stopColor={g.white} stopOpacity={1} /><Stop offset="1" stopColor={g.white} stopOpacity={0} /></LinearGradient>
              <Mask id={`${id}m`}><Rect width={10} height={10} fill={`url(#${id}v)`} /></Mask></Defs>
            <Rect width={10} height={10} fill={`url(#${id})`} mask={`url(#${id}m)`} />
          </Svg>
        </Reanimated.View>
      )}
    </View>
  );
}
/** 0 → 1, smoothly, once `on` is true. Light a mark, draw a thread or grow a glow with it. */
export function useLight(on: boolean, duration: number = time10.travel, delay = 0): SharedValue<number> {
  const { reduce } = useStage();
  const value = useSharedValue(reduce && on ? 1 : 0);
  useEffect(() => { value.value = reduce ? (on ? 1 : 0) : withDelay(on ? delay : 0, withTiming(on ? 1 : 0, { duration, easing: ease })); }, [on, duration, delay, reduce, value]);
  return value;
}
/** A slow in-and-out, for the one thing on screen that should feel alive. Still under Reduce Motion. */
export function useBreath(on = true, ms = 4000): SharedValue<number> {
  const { reduce } = useStage();
  const value = useSharedValue(0);
  useEffect(() => {
    value.value = on && !reduce ? withRepeat(withSequence(withTiming(1, { duration: ms / 2, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: ms / 2, easing: Easing.inOut(Easing.sin) })), -1) : withTiming(0, { duration: 300 });
  }, [on, ms, reduce, value]);
  return value;
}
/** A soft ball of light (a plain radial gradient, so it costs nothing to move). */
export function Halo({ size, color, opacity = 0.6, style }: { size: number; color: string; opacity?: number; style?: StyleProp<ViewStyle> }) {
  const id = useSvgId();
  return (
    <View pointerEvents="none" style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs><RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={color} stopOpacity={opacity} /><Stop offset="0.45" stopColor={color} stopOpacity={opacity * 0.36} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient></Defs>
        <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
/**
 * A thread of light drawn inside an <Svg>: a faint track, a lit part up to `lit` (0–1) and a bright pulse at its head
 * that travels whenever `lit` changes. `curve` comes from `smooth()`.
 */
export function Thread({ curve, lit, color = g.mint, width = 4, track = g.faint, pulse = true }: { curve: Curve; lit: SharedValue<number>; color?: string; width?: number; track?: string; pulse?: boolean }) {
  const { samples, length } = curve;
  const flat = samples.flatMap(([x, y]) => [x, y]);
  const line = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - Math.min(1, Math.max(0, lit.value))) }));
  const head = useAnimatedProps(() => {
    const last = flat.length / 2 - 1;
    const target = Math.min(1, Math.max(0, lit.value)) * length;
    let walked = 0;
    let i = 0;
    let x = flat[0];
    let y = flat[1];
    while (i < last) {
      const dx = flat[i * 2 + 2] - flat[i * 2];
      const dy = flat[i * 2 + 3] - flat[i * 2 + 1];
      const step = Math.sqrt(dx * dx + dy * dy);
      if (walked + step >= target) { const u = step ? (target - walked) / step : 0; x = flat[i * 2] + dx * u; y = flat[i * 2 + 1] + dy * u; break; }
      walked += step;
      i += 1;
      x = flat[i * 2]; y = flat[i * 2 + 1];
    }
    return { cx: x, cy: y, opacity: lit.value > 0.002 ? 1 : 0 };
  });
  return (
    <G>
      <Path d={curve.d} stroke={track} strokeOpacity={0.55} strokeWidth={width} strokeLinecap="round" fill="none" />
      <APath d={curve.d} stroke={color} strokeOpacity={0.22} strokeWidth={width * 3.4} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length + 40}`} animatedProps={line} />
      <APath d={curve.d} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length + 40}`} animatedProps={line} />
      {pulse ? <><ACircle r={width * 2.8} fill={color} fillOpacity={0.3} animatedProps={head} /><ACircle r={width * 1.25} fill={g.white} animatedProps={head} /></> : null}
    </G>
  );
}

/* ---------------- the sky ---------------- */

export type Mood = 'evening' | 'lift' | 'rest' | 'bright';
const MOODS: Record<Mood, readonly [string, string]> = { evening: [g.violetDeep, g.mintDeep], lift: [g.mintDeep, g.violetDeep], rest: ['#C96F4C', '#A24E86'], bright: ['#E0A64A', g.mintDeep] };
/** Two great soft lights behind everything. They drift to a new place when `lean` or the mood changes, then rest. */
export function Sky({ lean, mood }: { lean: number; mood: Mood }) {
  const { width, height, reduce } = useStage();
  const at = useSharedValue(lean);
  useEffect(() => { at.value = reduce ? lean : withSpring(lean, { damping: 22, stiffness: 34, mass: 1.2 }); }, [lean, reduce, at]);
  const one = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value - 0.5) * width * 0.9 }, { translateY: Math.sin(at.value * 3) * 30 }] }));
  const two = useAnimatedStyle(() => ({ transform: [{ translateX: (0.5 - at.value) * width * 0.7 }] }));
  const big = Math.max(width, 360) * 1.7;
  return (
    <View pointerEvents="none" style={[k.cover, k.clip]}>
      {(Object.keys(MOODS) as Mood[]).map((id) => (
        <SkyLayer key={id} on={id === mood}>
          <Reanimated.View style={[k.absolute, { left: width / 2 - big / 2, top: -big * 0.52 }, one]}><Halo size={big} color={MOODS[id][0]} opacity={0.62} /></Reanimated.View>
          <Reanimated.View style={[k.absolute, { left: width / 2 - big / 2, top: height - big * 0.5 }, two]}><Halo size={big} color={MOODS[id][1]} opacity={0.34} /></Reanimated.View>
        </SkyLayer>
      ))}
    </View>
  );
}
function SkyLayer({ on, children }: { on: boolean; children: ReactNode }) {
  const shown = useSharedValue(on ? 1 : 0);
  useEffect(() => { shown.value = withTiming(on ? 1 : 0, { duration: 1100 }); }, [on, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Reanimated.View style={[k.cover, style]}>{children}</Reanimated.View>;
}

/* ---------------- the figure of light ---------------- */

/** How far each joint sits from the middle of the body, in rig units: this is what makes the figure solid and turnable. */
const DEPTH = { hip: 8, knee: 10, ankle: 10, shoulder: 17, elbow: 20, hand: 17 } as const;
/**
 * A person made of light. The authored side-on motion is given real width at the hips and shoulders and turned in
 * space, so you can drag it round and see the movement from the front or behind. Arrow keys and assistive tech turn it too.
 */
export function Figure({ exerciseId, size, playing = true, turnable = true, start = -0.55, color }: { exerciseId: string; size: number; playing?: boolean; turnable?: boolean; start?: number; color?: string }) {
  const exercise = EXERCISES[exerciseId];
  const { clip } = exercise;
  const { reduce } = useStage();
  const angles = useClipAngles(clip, playing);
  const yaw = useSharedValue(reduce ? start : start - 0.9);
  const from = useSharedValue(start);
  const flow = useSharedValue(0);
  const light = color ?? areaLight[exercise.area];
  // Legs always differ from the top, whatever light the movement gives off.
  const legs = light === g.violet ? '#7FD8E8' : g.violet;
  const id = useSvgId();
  useEffect(() => { if (!reduce) yaw.value = withTiming(start, { duration: 1300, easing: ease }); }, [exerciseId, reduce, start, yaw]);
  useEffect(() => { flow.value = 0; if (playing && !reduce) flow.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.linear }), -1); }, [playing, reduce, flow]);
  const together = exercise.id === 'goblet-squat';
  const loaded = exercise.load;

  const body = useDerivedValue(() => {
    const solved = solveRig(angles.value, clip.anchor, clip.at);
    const cos = Math.cos(yaw.value);
    const sin = Math.sin(yaw.value);
    const put = (x: number, y: number, z: number): [number, number, number] => {
      const depth = z * cos - (x - 120) * sin;
      return [120 + (x - 120) * cos + z * sin, y + depth * 0.14, depth];
    };
    const joint = (part: number, z: number) => put(solved[part * 3], solved[part * 3 + 1], z);
    const reach = (part: number, ox: number, oy: number, z: number) => {
      const turn = (solved[part * 3 + 2] * Math.PI) / 180;
      return put(solved[part * 3] + ox * Math.cos(turn) - oy * Math.sin(turn), solved[part * 3 + 1] + ox * Math.sin(turn) + oy * Math.cos(turn), z);
    };
    const s = (p: [number, number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    const side = (sign: 1 | -1) => {
      const near = sign === 1;
      const handZ = (together ? 4 : DEPTH.hand) * sign;
      const shoulder = joint(near ? 3 : 6, DEPTH.shoulder * sign);
      const elbow = joint(near ? 4 : 7, DEPTH.elbow * sign);
      const hand = reach(near ? 5 : 8, 0, 6, handZ);
      const hip = joint(near ? 9 : 12, DEPTH.hip * sign);
      const knee = joint(near ? 10 : 13, DEPTH.knee * sign);
      const ankle = joint(near ? 11 : 14, DEPTH.ankle * sign);
      const toe = reach(near ? 11 : 14, 20, 3, (DEPTH.ankle + 3) * sign);
      return { arm: `M${s(shoulder)} L${s(elbow)} L${s(hand)}`, leg: `M${s(hip)} L${s(knee)} L${s(ankle)} L${s(toe)}`, shoulder, hip, hand, depth: shoulder[2] + hip[2] };
    };
    const a = side(1);
    const b = side(-1);
    const back = a.depth < b.depth ? a : b;
    const front = back === a ? b : a;
    const neck = joint(2, 0);
    const crown = reach(2, 0, -26, 0);
    const waist = joint(0, 0);
    // A dumbbell lies across the body, so it is seen end-on from the side and full length from the front. At the chest it hangs upright.
    const dx = together ? 0 : 15 * sin;
    const dy = together ? 12 : 15 * cos * 0.12;
    const hands = loaded === 'none' ? [] : loaded === 'each' ? [a.hand, b.hand] : [a.hand];
    // Each end is a steel plate: a full round seen end-on, a slim edge seen from the side.
    const rx = together ? 8 : 2.6 + 5.4 * Math.abs(cos);
    const ry = together ? 3.2 : 8;
    const plate = (h: [number, number, number], end: 1 | -1) => `M${(h[0] + dx * end - rx).toFixed(1)} ${(h[1] + dy * end).toFixed(1)} a${rx.toFixed(1)} ${ry} 0 1 0 ${(rx * 2).toFixed(1)} 0 a${rx.toFixed(1)} ${ry} 0 1 0 ${(-rx * 2).toFixed(1)} 0 Z`;
    const at = (h: [number, number, number], end: 1 | -1) => `${(h[0] + dx * end).toFixed(1)} ${(h[1] + dy * end).toFixed(1)}`;
    return {
      backArm: back.arm, backLeg: back.leg, frontArm: front.arm, frontLeg: front.leg,
      torso: `M${s(a.shoulder)} L${s(b.shoulder)} L${s(b.hip)} L${s(a.hip)} Z`,
      neck: `M${s(waist)} L${s(neck)} L${s(crown)}`,
      head: [(neck[0] + crown[0]) / 2 + (crown[0] - neck[0]) * 0.08, (neck[1] + crown[1]) / 2 + (crown[1] - neck[1]) * 0.08],
      handles: hands.map((h) => `M${at(h, -1)} L${at(h, 1)}`).join(' ') || 'M-20 -20',
      plates: hands.map((h) => `${plate(h, -1)} ${plate(h, 1)}`).join(' ') || 'M-20 -20',
      grips: hands.map((h) => `M${s(h)} l0.1 0`).join(' ') || 'M-20 -20',
    };
  });
  const all = useAnimatedProps(() => ({ d: `${body.value.backArm} ${body.value.backLeg} ${body.value.torso} ${body.value.frontArm} ${body.value.frontLeg}` }));
  const pulse = useAnimatedProps(() => ({ d: `${body.value.frontLeg} ${body.value.neck} ${body.value.frontArm}`, strokeDashoffset: 330 - flow.value * 440 }));
  const backArm = useAnimatedProps(() => ({ d: body.value.backArm }));
  const backLeg = useAnimatedProps(() => ({ d: body.value.backLeg }));
  const torso = useAnimatedProps(() => ({ d: body.value.torso }));
  const frontArm = useAnimatedProps(() => ({ d: body.value.frontArm }));
  const frontLeg = useAnimatedProps(() => ({ d: body.value.frontLeg }));
  const handles = useAnimatedProps(() => ({ d: body.value.handles }));
  const plates = useAnimatedProps(() => ({ d: body.value.plates }));
  const grips = useAnimatedProps(() => ({ d: body.value.grips }));
  const head = useAnimatedProps(() => ({ cx: body.value.head[0], cy: body.value.head[1] }));

  const turn = Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-14, 14])
    .onBegin(() => { from.value = yaw.value; })
    .onUpdate((event) => { yaw.value = from.value + event.translationX / (size * 0.36); })
    .onEnd((event) => { yaw.value = withTiming(yaw.value + Math.max(-1.2, Math.min(1.2, event.velocityX / 900)), { duration: 700, easing: Easing.out(Easing.cubic) }); });
  const nudge = (by: number) => { yaw.value = withTiming(yaw.value + by, { duration: reduce ? 0 : 420, easing: ease }); };
  const frame = clipFrame(clip);
  // Width turned toward you needs a little more room than the side view does.
  const wide = Math.min(240, frame.size + 14);
  const box = `${Math.max(0, Math.min(240 - wide, frame.x + (frame.size - wide) / 2))} ${244 - wide} ${wide} ${wide}`;
  const line = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const art = (
    <View accessible accessibilityRole={turnable ? 'adjustable' : 'image'} focusable={turnable}
      accessibilityLabel={`${exercise.name}, shown by a moving figure. ${exercise.steps.join(' ')}${turnable ? ' Swipe up or down, or use the arrow keys, to turn it.' : ''}`}
      accessibilityActions={turnable ? [{ name: 'increment', label: 'Turn right' }, { name: 'decrement', label: 'Turn left' }] : undefined}
      onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 0.5 : -0.5)}
      {...(Platform.OS === 'web' && turnable ? { tabIndex: 0, onKeyDown: (event: { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }) => {
        const key = event.key ?? event.nativeEvent?.key;
        if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
        event.preventDefault?.();
        nudge(key === 'ArrowRight' ? 0.4 : -0.4);
      } } : {})}
      style={{ width: size, height: size }}>
      <Halo size={size * 1.24} color={light} opacity={0.42} style={[k.absolute, { left: size * -0.12, top: size * -0.08 }]} />
      <Svg width={size} height={size} viewBox={box} style={k.unclipped}>
        <Defs>
          <RadialGradient id={`${id}f`} cx="120" cy="226" r="100" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 176) scale(1 0.22)"><Stop offset="0" stopColor={light} stopOpacity={0.55} /><Stop offset="1" stopColor={light} stopOpacity={0} /></RadialGradient>
        </Defs>
        <Ellipse cx={120} cy={226} rx={100} ry={22} fill={`url(#${id}f)`} />
        <Ellipse cx={120} cy={226} rx={72} ry={14} fill="none" stroke={light} strokeOpacity={0.35} strokeWidth={1.4} />
        {clip.prop ? <Rect x={clip.prop.x} y={26} width={5} height={200} rx={2.5} fill={light} opacity={0.5} /> : null}
        <APath animatedProps={all} {...line} stroke={light} strokeOpacity={0.13} strokeWidth={21} />
        <APath animatedProps={backArm} {...line} stroke="#6C78B8" strokeWidth={9} />
        <APath animatedProps={backLeg} {...line} stroke="#5D62AE" strokeWidth={13} />
        <APath animatedProps={torso} stroke={light} fill={light} strokeWidth={13} strokeLinejoin="round" />
        <ACircle animatedProps={head} r={13} fill="#FFF3E6" />
        <APath animatedProps={frontLeg} {...line} stroke={legs} strokeWidth={13.5} />
        <APath animatedProps={frontArm} {...line} stroke="#FFE3CF" strokeWidth={9.5} />
        {loaded === 'none' ? null : <><APath animatedProps={handles} {...line} stroke="#8F9AC4" strokeWidth={5} /><APath animatedProps={grips} {...line} stroke="#FFE3CF" strokeWidth={10} /><APath animatedProps={plates} fill="#B4C1EA" stroke={g.night} strokeWidth={2.4} strokeLinejoin="round" /></>}
        {reduce || !playing ? null : <APath animatedProps={pulse} {...line} stroke={g.white} strokeOpacity={0.95} strokeWidth={3} strokeDasharray="46 700" />}
      </Svg>
    </View>
  );
  return turnable ? <GestureDetector gesture={turn} touchAction="pan-y">{art}</GestureDetector> : art;
}

/* ---------------- sheet, notice ---------------- */

export function Sheet10({ title, open, onClose, onGone, children }: SheetFrameProps) {
  const { height, width, bottom, reduce } = useStage();
  const near = useSharedValue(0);
  useEffect(() => {
    if (open) near.value = withTiming(1, { duration: reduce ? 120 : 380, easing: ease });
    else near.value = withTiming(0, { duration: reduce ? 90 : 200, easing: Easing.in(Easing.quad) }, (done) => { if (done) runOnJS(onGone)(); });
  }, [open, reduce, near, onGone]);
  const veil = useAnimatedStyle(() => ({ opacity: near.value }));
  const rise = useAnimatedStyle(() => (reduce ? { opacity: near.value } : { transform: [{ translateY: (1 - near.value) * height * 0.6 }] }));
  const dawn = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - near.value) * 160 }, { scale: 0.7 + near.value * 0.3 }] }));
  return (
    <View style={k.cover} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
      <Reanimated.View style={[k.scrim, veil]}><Pressable accessibilityLabel="Close" style={k.fill} onPress={onClose} /></Reanimated.View>
      <Reanimated.View style={[k.sheet, { maxHeight: height * 0.9 }, rise]}>
        <Reanimated.View pointerEvents="none" style={[k.dawn, { left: width / 2 - 260 }, dawn]}><Halo size={520} color={g.violetDeep} opacity={0.8} /></Reanimated.View>
        <View style={k.sheetHead}>
          <View style={k.fill}><Txt role="title" heading>{title}</Txt></View>
          <RoundBtn icon="x" label="Close" onPress={onClose} testID="t10-sheet-close" />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[k.gutter, { paddingBottom: bottom + 24 }]}>{children}</ScrollView>
      </Reanimated.View>
    </View>
  );
}
export function Notice10() {
  const { state, act } = useDemo();
  const { top } = useStage();
  const { large } = useScale10();
  // Always at the top, so Start, the text box and the tabs stay free.
  const { notice } = state;
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => act({ type: 'dismiss-notice' }), 9000);
    return () => clearTimeout(timer);
  }, [notice, act]);
  if (!notice) return null;
  return (
    <View key={notice.id} style={[k.absolute, { left: 0, right: 0, top: top + 4 }]}>
      <Beam radius={32} color={g.mint} strength={0.4}>
        <View style={[k.notice, large && k.noticeTall]} accessibilityLiveRegion="polite">
          <View style={large ? null : k.fill}><Txt role="strong">{notice.text}</Txt></View>
          <View style={[k.row, k.noticeEnd]}>
            {notice.undo ? <Btn small tone="veil" label="Undo" onPress={() => act({ type: 'undo' })} testID="t10-undo" /> : notice.resume ? <Btn small tone="mint" label="Keep going" onPress={() => act({ type: 'tab', to: 'workout' })} /> : null}
            <RoundBtn icon="x" label="Close" onPress={() => act({ type: 'dismiss-notice' })} />
          </View>
        </View>
      </Beam>
    </View>
  );
}
