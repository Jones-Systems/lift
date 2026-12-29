// The parts every version shares: lettering, buttons, the rep and weight controls, and the ground that changes color.
// Where they stand is each version's own business.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { useFlow } from './flow';
import { clock, infoOf, moveOf, setsOf, shown } from './model';
import { css, fade } from './motion';
import { face, type Tone } from './tokens';

/** Size, line height, and how far each may grow with larger text. */
const TYPE = {
  title: [34, 38, 1.35, face.display], head: [27, 32, 1.35, face.bold], lead: [21, 28, 1.45, face.strong], body: [18, 25, 1.6, face.text], strong: [18, 25, 1.5, face.strong], small: [16, 22, 1.6, face.text], label: [16, 22, 1.5, face.strong], button: [19, 24, 1.4, face.strong],
} as const;
export type Role = keyof typeof TYPE;
export function useType(role: Role, size?: number): TextStyle { const { room } = useFlow(), [fs, lh, most, family] = TYPE[role], k = Math.min(room.text, most), at = size ?? fs; return { fontFamily: family, fontSize: at * k, lineHeight: (size ? size * lh / fs : lh) * k }; }
export function T({ role = 'body', size, color, center, style, children, ...rest }: Omit<TextProps, 'role'> & { role?: Role; size?: number; color?: string; center?: boolean }) {
  const { tone, room } = useFlow(), type = useType(role, size);
  return <Text allowFontScaling={false} {...rest} style={[type, { color: color ?? tone.fg }, center && s.center, fade(room.calm, 'color'), style]}>{children}</Text>;
}
/** A number or word set as large as the layout asks. It never grows with text size: it is already the largest thing on screen. */
export function Big({ size, color, family = face.display, tight = 0.86, style, children, ...rest }: TextProps & { size: number; color?: string; family?: string; tight?: number }) {
  const { tone, room } = useFlow();
  return <Text allowFontScaling={false} {...rest} style={[{ fontFamily: family, fontSize: size, lineHeight: size * tight, letterSpacing: -size * 0.03, color: color ?? tone.fg, fontVariant: ['tabular-nums'] }, fade(room.calm, 'color'), style]}>{children}</Text>;
}

/** Everything tappable. At least 48 points each way unless the shape says otherwise. */
export function Tap({ label, onPress, children, style, disabled, testID, role = 'button', selected, hint, clear }: { label: string; onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; disabled?: boolean; testID?: string; role?: 'button' | 'link' | 'switch'; selected?: boolean; hint?: string; /** Not tappable now, but still to be read: it keeps its full color. */ clear?: boolean }) {
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled, ...(selected === undefined ? null : { selected }) }} disabled={disabled} onPress={onPress} testID={testID}
      style={({ pressed }) => [s.tap, style, pressed && s.pressed, disabled && !clear && s.off]}>{children}</Pressable>
  );
}
/** The one thing to do now. */
export function Main({ label, onPress, tone, icon, style, testID = 'lg3-main', small }: { label: string; onPress: () => void; tone?: Tone; icon?: IconName; style?: StyleProp<ViewStyle>; testID?: string; small?: boolean }) {
  const flow = useFlow(), t = tone ?? flow.tone;
  return <Tap label={label} onPress={onPress} testID={testID} style={[s.main, small && s.mainSmall, { backgroundColor: t.act }, fade(flow.room.calm, 'background-color'), style]}>{icon ? <Icon name={icon} color={t.onAct} /> : null}<T role="button" color={t.onAct} center style={s.shrink}>{label}</T></Tap>;
}
/** Everything else you may do: words on a quiet surface, or words alone. */
export function Soft({ label, onPress, tone, icon, plain, style, testID, spoken, selected }: { label: string; onPress: () => void; tone?: Tone; icon?: IconName; plain?: boolean; style?: StyleProp<ViewStyle>; testID?: string; spoken?: string; selected?: boolean }) {
  const flow = useFlow(), t = tone ?? flow.tone;
  return <Tap label={spoken ?? label} onPress={onPress} testID={testID} selected={selected} style={[s.soft, plain ? s.plain : { backgroundColor: selected ? t.act : t.lift }, style]}>{icon ? <Icon name={icon} size={20} color={selected ? t.onAct : t.fg} /> : null}<T role="label" color={selected ? t.onAct : t.fg} style={s.shrink}>{label}</T></Tap>;
}
export function Round({ icon, label, onPress, tone, size = 52, style, testID, disabled, bare }: { icon: IconName; label: string; onPress: () => void; tone?: Tone; size?: number; style?: StyleProp<ViewStyle>; testID?: string; disabled?: boolean; bare?: boolean }) {
  const flow = useFlow(), t = tone ?? flow.tone;
  return <Tap label={label} onPress={onPress} disabled={disabled} testID={testID} style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bare ? undefined : t.lift }, style]}><Icon name={icon} color={t.fg} /></Tap>;
}

/** Bright-room colors, on or off. It is always one tap away, because light changes while you train. */
export const Daylight = ({ tone, bare = true }: { tone?: Tone; bare?: boolean }) => { const { light, setLight } = useFlow(); return <Round bare={bare} tone={tone} size={48} icon="contrast" label={light ? 'Use the usual colors' : 'Use paler colors for a bright room'} onPress={() => setLight(!light)} testID="lg3-daylight" />; };
export const PauseButton = ({ tone, bare = true }: { tone?: Tone; bare?: boolean }) => { const { s: state, act } = useFlow(); return state.phase === 'today' || state.phase === 'done' ? null : <Round bare={bare} tone={tone} size={48} icon={state.paused ? 'play' : 'pause'} label={state.paused ? 'Go on' : `Pause. ${clock(state.seconds)} so far`} onPress={() => act({ type: 'pause', on: !state.paused })} testID="lg3-pause" />; };

/** Fewer, the number, more. In a rest it corrects the set you just saved, from the same place. */
export function Stepper({ what, tone, down, size = 40, buttons = 56, style }: { what: 'reps' | 'kg'; tone?: Tone; /** Stacked: more above, fewer below. */ down?: boolean; size?: number; buttons?: number; style?: StyleProp<ViewStyle> }) {
  const flow = useFlow(), { s: state, act, room } = flow, move = moveOf(state), now = shown(state), entry = state.phase === 'rest' ? infoOf(state.log[state.log.length - 1]?.move ?? move.id) : move, fixed = what === 'kg' && !entry.step, value = now[what];
  const unit = what === 'reps' ? (entry.side ? 'a side' : 'reps') : 'kg each', step = (by: 1 | -1) => act({ type: 'step', what, by }), name = what === 'reps' ? 'reps' : 'weight';
  const less = <Round key="less" icon="minus" label={`Less ${name}`} size={buttons} tone={tone} disabled={fixed} onPress={() => step(-1)} testID={`lg3-${what}-less`} style={fixed && s.gone} />, more = <Round key="more" icon="plus" label={`More ${name}`} size={buttons} tone={tone} disabled={fixed} onPress={() => step(1)} testID={`lg3-${what}-more`} style={fixed && s.gone} />;
  const middle = (
    <View key="value" accessible accessibilityLabel={fixed ? 'Bodyweight' : `${value} ${unit}`} accessibilityLiveRegion="polite" style={[s.value, down && s.valueDown]} testID={`lg3-${what}`}>
      {fixed ? <T role="label" color={tone?.fg} center>{'Body-\nweight'}</T> : <><Big size={size} tight={1} family={face.bold} color={tone?.fg}>{value}</Big><T role="small" color={tone?.soft ?? flow.tone.soft} center numberOfLines={1} style={[s.unit, room.text > 1.3 && s.tightUnit]}>{unit}</T></>}
    </View>
  );
  return <View style={[down ? s.stepDown : s.step, style]}>{down ? [more, middle, less] : [less, middle, more]}</View>;
}

/** What just changed, where it happened, with the way back beside it. It leaves by itself after a while. */
export function Undo({ tone, style }: { tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const { s: state, act, tone: own } = useFlow(), t = tone ?? own;
  if (!state.note) return null;
  return <Rise style={[s.undo, style]} id={state.note}><T role="label" color={t.fg} accessibilityLiveRegion="polite" style={s.shrink}>{state.note}</T>{state.before ? <Tap label="Undo" onPress={() => act({ type: 'undo' })} testID="lg3-undo" style={[s.undoTap, { backgroundColor: t.lift }]}><T role="label" color={t.fg}>Undo</T></Tap> : null}</Rise>;
}

/** Comes up a little as it arrives, once. */
export function Rise({ children, style, id, wait = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; id?: string | number; wait?: number }) {
  const { room } = useFlow();
  return <View key={id} style={[style, !room.calm && s.rise, !room.calm && wait > 0 && css({ animationDelay: `${wait}ms` })]}>{children}</View>;
}
/** A surface whose color follows the state. */
export function Ground({ color, style, children, what = 'background-color', ms }: { color: string; style?: StyleProp<ViewStyle>; children?: ReactNode; what?: string; ms?: number }) {
  const { room } = useFlow(); return <View style={[{ backgroundColor: color }, fade(room.calm, what, ms), style]}>{children}</View>;
}
/** The sets of one movement, side by side. */
export function SetMarks({ tone, m, label }: { tone?: Tone; m?: number; label?: boolean }) {
  const { s: state, tone: own } = useFlow(), t = tone ?? own, at = m ?? state.m, n = setsOf(state, at), move = moveOf(state, at);
  return <View style={s.marks} accessible accessibilityLabel={`Set ${state.set + 1} of ${n}`}>{Array.from({ length: n }, (_, i) => { const done = state.log.some((e) => e.move === move.id && e.set === i), here = at === state.m && i === state.set && !done; return <View key={i} style={[s.mark, { borderColor: t.fg, backgroundColor: done ? t.fg : undefined }, here && s.markHere]} />; })}{label ? <T role="label" color={t.soft}>{`Set ${state.set + 1} of ${n}`}</T> : null}</View>;
}
/** A number that runs down for as long as it is on screen, to size something by the rest that is left. */
export const restShare = (left: number, full: number) => Math.max(0, Math.min(1, left / Math.max(1, full)));

/** True for a moment after `key` changes, so a change can be pointed out and then let go. */
export function useMoment(key: unknown, ms = 2200): boolean {
  const [on, setOn] = useState(false), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return undefined; } setOn(true); const id = setTimeout(() => setOn(false), ms); return () => clearTimeout(id); }, [key, ms]);
  return on;
}

const s = StyleSheet.create({
  center: { textAlign: 'center' }, shrink: { flexShrink: 1 }, tap: { alignItems: 'center', justifyContent: 'center', minHeight: 48, minWidth: 48 }, pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] }, off: { opacity: 0.4 }, gone: { opacity: 0 },
  main: { flexDirection: 'row', gap: 10, minHeight: 64, borderRadius: 32, paddingHorizontal: 26, paddingVertical: 12 }, mainSmall: { minHeight: 54, borderRadius: 27, paddingHorizontal: 20 },
  soft: { flexDirection: 'row', gap: 8, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 9 }, plain: { paddingHorizontal: 6 },
  step: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1 }, stepDown: { alignItems: 'center', gap: 2 }, value: { alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: 56 }, valueDown: { flex: 0, minHeight: 74 }, unit: { maxWidth: 120 }, tightUnit: { fontSize: 18, lineHeight: 22 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 10 }, undoTap: { borderRadius: 24, paddingHorizontal: 18, minHeight: 48 },
  rise: css({ animationKeyframes: { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'translateY(0px)' } }, animationDuration: '420ms', animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)', animationFillMode: 'both' }),
  marks: { flexDirection: 'row', alignItems: 'center', gap: 8 }, mark: { width: 22, height: 8, borderRadius: 4, borderWidth: 1.5 }, markHere: { width: 40 },
});
