// Small shared parts: text at any size, buttons, steppers, sideways sets and quiet motion. Each version arranges these its
// own way and may restyle them.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { clock, entryText, moments, SNACKS, weightText, type Flow } from './model';

export const C = { paper: '#fcfbf7', ink: '#193d38', soft: '#48635e', green: '#0b6957', mist: '#e4ecee', mistDeep: '#d3dfe1', sage: '#dce8e0', sageDeep: '#c3d6cc', greenLip: '#08503f', onDark: '#fcfbf7', clear: 'transparent' } as const;
export const F = { display: 'Bricolage700', body: 'AtkinsonNext400', mid: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

export type Settings = { scale: number; calm: boolean; height: number; width: number };
export const SettingsContext = createContext<Settings>({ scale: 1, calm: false, height: 874, width: 402 });
export const useSettings = () => useContext(SettingsContext);

const KIND = {
  hero: [F.display, 44, 46], title: [F.display, 32, 36], head: [F.mid, 21, 27], body: [F.body, 18, 25], strong: [F.mid, 18, 25], small: [F.body, 16, 22], smallStrong: [F.mid, 16, 22],
} as const;
export function T({ kind = 'body', color = C.ink, size, line, style, children, header, lines, live, max = 3 }: { kind?: keyof typeof KIND; color?: string; size?: number; line?: number; style?: StyleProp<TextStyle>; children: ReactNode; header?: boolean; lines?: number; live?: boolean; /** The most this text grows. Big numbers need less. */ max?: number }) {
  const { scale } = useSettings(), [fontFamily, fs, lh] = KIND[kind], big = size ?? fs, grow = Math.min(max, big > 28 ? 1 + (scale - 1) * 0.35 : scale), lineHeight = line ?? (size ? Math.round(size * (size > 60 ? 1 : 1.2)) : lh);
  return <Text allowFontScaling={false} numberOfLines={lines} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} style={[{ fontFamily, fontSize: big * grow, lineHeight: lineHeight * grow, color, letterSpacing: fontFamily === F.display ? -0.4 : 0 }, style]}>{children}</Text>;
}

type Look = 'solid' | 'soft' | 'plain' | 'paper';
const LOOKS: Record<Look, [string, string]> = { solid: [C.green, C.onDark], soft: [C.mist, C.ink], plain: [C.clear, C.green], paper: [C.paper, C.ink] };
export function Btn({ label, onPress, look = 'solid', icon, tall = 54, style, bg, fg, hint, id, start, disabled }: { label: string; onPress: () => void; look?: Look; icon?: IconName; tall?: number; style?: StyleProp<ViewStyle>; bg?: string; fg?: string; hint?: string; id?: string; /** Text from the left. */ start?: boolean; disabled?: boolean }) {
  const [back, front] = LOOKS[look], color = fg ?? front;
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [k.btn, { minHeight: tall, backgroundColor: bg ?? back, paddingHorizontal: look === 'plain' && !bg ? 8 : 20, borderRadius: Math.min(tall / 2, 27) }, look === 'solid' && !bg && k.lip, start && { justifyContent: 'flex-start' }, pressed && k.pressed, disabled && { opacity: 0.45 }, style]}>
      {icon ? <Icon name={icon} size={20} color={color} /> : null}
      <T kind={tall >= 54 ? 'strong' : 'smallStrong'} color={color} style={{ textAlign: start ? 'left' : 'center', flexShrink: 1 }}>{label}</T>
    </Pressable>
  );
}
export function IconBtn({ icon, label, onPress, bg = C.clear, color = C.ink, size = 48, style, disabled }: { icon: IconName; label: string; onPress: () => void; bg?: string; color?: string; size?: number; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.35 : 1 }, pressed && k.pressed, style]}><Icon name={icon} size={size > 50 ? 26 : 22} color={color} /></Pressable>;
}
/** A tappable area with its own look. */
export function Tap({ label, onPress, style, children, chosen, hint, id, role = 'button' }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; chosen?: boolean; hint?: string; id?: string; role?: 'button' | 'radio' | 'switch' }) {
  return <Pressable testID={id} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={role === 'button' ? (chosen === undefined ? undefined : { selected: chosen }) : { checked: !!chosen }} onPress={onPress} style={({ pressed }) => [{ minHeight: 44 }, style, pressed && k.pressed]}>{children}</Pressable>;
}

/** Minus, value, plus. The value keeps its width, so nothing beside it moves. */
export function Stepper({ name, value, onStep, color = C.ink, bg = C.mist, big, min }: { name: string; value: string; onStep: (by: 1 | -1) => void; color?: string; bg?: string; /** The value as the one large number. */ big?: number; min?: boolean }) {
  const size = big ? 60 : 48;
  return (
    <View style={k.stepper}>
      <IconBtn icon="minus" label={`Less: ${name}`} onPress={() => onStep(-1)} bg={bg} color={color} size={size} disabled={min} />
      <View accessible accessibilityLabel={`${name}: ${value}`} accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center' }}>
        <T kind={big ? 'hero' : 'strong'} size={big ?? 21} line={big ? undefined : 26} color={color} max={1.3} lines={1}>{value}</T>
        <T kind="small" color={color} max={1.5} lines={1}>{name}</T>
      </View>
      <IconBtn icon="plus" label={`More: ${name}`} onPress={() => onStep(1)} bg={bg} color={color} size={size} />
    </View>
  );
}
/** Reps, or the time of a timed set, on one stepper that never moves. */
export function Amount({ f, ...look }: { f: Flow; color?: string; bg?: string; big?: number }) {
  const { s, act, left } = f;
  return s.mode === 'reps'
    ? <Stepper {...look} name="reps" value={`${s.reps}`} min={s.reps <= 1} onStep={(d) => act({ type: 'step', field: 'reps', by: d })} />
    : <Stepper {...look} name="seconds" value={`${left}`} min={f.running || s.seconds <= 10} onStep={(d) => act({ type: 'step', field: 'seconds', by: d * 10 })} />;
}
export function Weight({ f, ...look }: { f: Flow; color?: string; bg?: string }) {
  const { s, act } = f;
  return <Stepper {...look} name={s.weight ? 'held weight' : 'no weight held'} value={weightText(s.weight)} min={s.weight === 0} onStep={(d) => act({ type: 'step', field: 'weight', by: d * 5 })} />;
}
/** The one main button while working: logs a set, or runs a timed one. */
export function logButton(f: Flow): { label: string; go: () => void } {
  const { s, act } = f, n = s.done.length + 1;
  if (s.mode === 'reps') return { label: `Log set ${n}`, go: () => act({ type: 'log' }) };
  if (f.running) return { label: 'Pause', go: () => act({ type: 'time-pause', now: Date.now() }) };
  return { label: s.left ? 'Carry on' : s.sets === 1 ? `Start ${s.seconds >= 60 ? `${s.seconds / 60} minutes` : `${s.seconds} seconds`}` : `Start set ${n}`, go: () => act({ type: 'time-start', now: Date.now() }) };
}
export function ModeSwitch({ f, bg = C.mist, on = C.paper, color = C.ink }: { f: Flow; bg?: string; on?: string; color?: string }) {
  const { s, act } = f;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Count by" style={[k.modes, { backgroundColor: bg }]}>
      {(['reps', 'time'] as const).map((m) => <Tap key={m} role="radio" chosen={s.mode === m} label={m === 'reps' ? 'Reps' : 'Time'} onPress={() => { if (!f.running) act({ type: 'set', patch: { mode: m } }); }} style={[k.mode, s.mode === m && { backgroundColor: on }]}><T kind="smallStrong" color={color} max={1.4}>{m === 'reps' ? 'Reps' : 'Time'}</T></Tap>)}
    </View>
  );
}

/** Sets side by side: what was done, which is now, what is left. */
export function Sets({ f, color = C.ink, bg = C.mist, done = C.green, onDone = C.onDark, size = 48 }: { f: Flow; color?: string; bg?: string; done?: string; onDone?: string; size?: number }) {
  const { s } = f;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Array.from({ length: s.sets }, (_, i) => {
        const e = s.done[i], now = i === s.done.length, text = e ? entryText(e) : s.mode === 'reps' ? `${now ? s.reps : SNACKS[s.queue?.[i] ?? s.snack].reps}` : `${s.seconds}`;
        return (
          <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${e ? `${text} done, ${weightText(e.weight)}` : now ? 'now' : 'next'}`} style={{ minWidth: size * 1.5, minHeight: size, borderRadius: size / 2, paddingHorizontal: 14, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: e ? done : now ? bg : C.clear, borderWidth: e || now ? 0 : 1.5, borderColor: bg }}>
            {e ? <Icon name="check" size={18} color={onDone} /> : null}
            <T kind="strong" color={e ? onDone : color} max={1.5}>{text}</T>
          </View>
        );
      })}
    </View>
  );
}
/** What just changed, with Undo beside it. Keeps its height when empty, so nothing below moves. */
export function Undo({ f, color = C.soft, link = C.green, height = 44, style, only, brief }: { f: Flow; color?: string; link?: string; height?: number; style?: StyleProp<ViewStyle>; only?: (says: string) => boolean; /** Just "Saved", where there is little room. */ brief?: boolean }) {
  const u = f.s.undo && (!only || only(f.s.undo.says)) ? f.s.undo : null;
  return (
    <View style={[{ minHeight: height, flexDirection: 'row', alignItems: 'center', gap: 4 }, style]}>
      {u ? <><T kind="small" color={color} live style={{ flexShrink: 1 }}>{brief ? 'Saved' : u.says}</T><Btn label="Undo" look="plain" fg={link} tall={44} onPress={() => f.act({ type: 'undo' })} /></> : null}
    </View>
  );
}

/** Reminders in one place: how many a day, when next, and quiet for today. */
export function Asking({ f, color = C.ink, soft = C.soft, bg = C.mist }: { f: Flow; color?: string; soft?: string; bg?: string }) {
  const { s, act } = f, { reminders: r } = s, next = moments(s), quiet = !r.on || r.paused !== 'no';
  return (
    <View style={{ gap: 10 }}>
      <Stepper name={r.most === 1 ? 'reminder a day' : 'reminders a day, at most'} value={quiet ? 'None today' : `${r.most}`} min={quiet} color={color} bg={bg}
        onStep={(d) => act({ type: 'remind', patch: quiet ? { on: true, paused: 'no', most: 1 } : r.most + d < 1 ? { paused: 'today' } : { most: Math.min(5, r.most + d) } })} />
      <T kind="small" color={soft} style={{ textAlign: 'center' }} live>{quiet ? 'Form stays quiet. Snacks are still here when you want one.' : next.length ? `Only when your calendar is free: ${next.map(clock).join(' and ')} today.` : 'Nothing more today.'}</T>
    </View>
  );
}
/** Fills the phone when things fit and scrolls when large text needs more room. */
export function Page({ bg = C.paper, children, pad = 20, top = true, style }: { bg?: string; children: ReactNode; pad?: number; top?: boolean; style?: StyleProp<ViewStyle> }) {
  const { height } = useSettings(), space = useTop();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
      <View style={[{ flexGrow: 1, minHeight: height, paddingHorizontal: pad, paddingTop: top ? space.top : 0, paddingBottom: space.bottom }, style]}>{children}</View>
    </ScrollView>
  );
}
/** Room for the phone's own bars. */
export function useTop() { const { height } = useSettings(), i = useSafeAreaInsets(); return { top: Math.max(i.top, height > 780 ? 50 : 22), bottom: Math.max(i.bottom, height > 780 ? 26 : 14) }; }

/** Comes in once when `on` changes: a short rise, then still. */
export function Enter({ on, children, style, from = 14, ms = 260 }: { on?: unknown; children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; ms?: number }) {
  const { calm } = useSettings(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return; } v.setValue(0); Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [on, calm, ms, v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}
/** A number that glides to its new value and stops. */
export function useGlide(to: number, ms = 420): Animated.Value {
  const { calm } = useSettings(), v = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) v.setValue(to); else Animated.timing(v, { toValue: to, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(); }, [to, calm, ms, v]);
  return v;
}
/** Showing the movement: `show` when someone asks, `auto` when a set starts, which reduced motion turns off. */
export function useCue(): { cue: number; show: () => void; auto: () => void } { const { calm } = useSettings(), [cue, setCue] = useState(0), show = () => setCue((c) => c + 1); return { cue, show, auto: () => { if (!calm) show(); } }; }
export function Row({ children, gap = 12, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) { return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>; }
export function usePhone(): { width: number; height: number } { const d = useWindowDimensions(); return { width: d.height < 500 ? d.width : Math.min(d.width, 440), height: d.height }; }
export { Icon };

const k = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 8 },
  /** The app's own main button: a darker lower edge. */ lip: { borderBottomWidth: 4, borderBottomColor: C.greenLip },
  pressed: { opacity: 0.72 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modes: { flexDirection: 'row', borderRadius: 24, padding: 3 },
  mode: { minHeight: 44, minWidth: 66, paddingHorizontal: 14, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
