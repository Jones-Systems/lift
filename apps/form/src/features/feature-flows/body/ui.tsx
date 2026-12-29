// The few parts every screen of this design is made of: words, buttons, the deep ground with its window light, the cream
// sheet, and a line that says what changed with Undo beside it.
import { useEffect, useId, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { tone, type Kind } from './tone.tokens';

const C = tone.color, G = tone.space;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };

const FACE: Record<Kind, string> = {
  display: tone.font.heading, title: tone.font.heading, heading: tone.font.heading, body: tone.font.body, strong: tone.font.strong, small: tone.font.body, label: tone.font.strong,
  number: tone.font.number, huge: tone.font.number,
};
export type Ink = 'cream' | 'soft' | 'brass' | 'sage' | 'ink' | 'inkSoft' | 'pine' | 'brassInk' | 'danger' | 'dangerSoft';

/** How much a kind of text has grown: with the person's setting, up to its own cap. */
export function useGrown(kind: Kind, cap: number = tone.type[kind].cap) { return Math.min(useFlowEnv().fontScale, cap); }

/** Words. `cream` and `soft` are for the deep ground, `ink` and `inkSoft` for the sheet. */
export function W({ kind = 'body', ink = 'cream', cap, center, style, ...rest }: TextProps & { kind?: Kind; ink?: Ink; cap?: number; center?: boolean }) {
  const { emulated } = useFlowEnv();
  const spec = tone.type[kind], most = cap ?? spec.cap, k = useGrown(kind, most), grown = emulated ? k : 1;
  return (
    <Text {...(emulated ? { allowFontScaling: false } : { maxFontSizeMultiplier: most })} {...rest}
      style={[{ fontFamily: FACE[kind], fontSize: spec.size * grown, lineHeight: spec.line * grown, color: C[ink] }, spec.size >= tone.type.heading.size && s.tight, (kind === 'number' || kind === 'huge') && s.tabular, center && s.center, style]} />
  );
}

/** The deep ground. The light is a soft window light; `x`, `y` (shares of the screen) say where it falls. */
export function Ground({ x = 0.5, y = 0.34, size = 0.62, strength = 1 }: { x?: number; y?: number; size?: number; strength?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <View style={[StyleSheet.absoluteFill, s.ground]} pointerEvents="none" {...hidden}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={C.top} /><Stop offset="0.55" stopColor={C.mid} /><Stop offset="1" stopColor={C.low} /></LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}g)`} />
      </Svg>
      <View style={[s.light, { left: `${(x - size * 1.6) * 100}%`, width: `${size * 320}%`, top: `${y * 100}%` }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`${id}l`} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={C.light} stopOpacity={0.46 * strength} /><Stop offset="0.35" stopColor={C.light} stopOpacity={0.26 * strength} /><Stop offset="0.7" stopColor={C.lightEdge} stopOpacity={0.16 * strength} /><Stop offset="1" stopColor={C.lightEdge} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100" height="100" fill={`url(#${id}l)`} />
        </Svg>
      </View>
    </View>
  );
}

type ButtonKind = 'main' | 'quiet' | 'word' | 'danger';
/** `main` once per screen. `quiet` beside it. `word` for a small way out. `on` says what it lies on. */
export function Button({ label, onPress, kind = 'main', on = 'ground', icon, small, disabled, busy, testID, accessibilityLabel, accessibilityHint, style }: {
  label: string; onPress: () => void; kind?: ButtonKind; on?: 'ground' | 'sheet'; icon?: IconName; small?: boolean; disabled?: boolean; busy?: boolean; testID?: string; accessibilityLabel?: string; accessibilityHint?: string; style?: StyleProp<ViewStyle>;
}) {
  const sheet = on === 'sheet', main = kind === 'main';
  const face = kind === 'danger' ? s.danger : main ? (sheet ? s.mainOnSheet : s.main) : kind === 'quiet' ? (sheet ? s.quietOnSheet : s.quiet) : null;
  const ink: Ink = kind === 'danger' || (main && sheet) ? 'cream' : main ? 'ink' : sheet ? 'pine' : 'cream';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={accessibilityHint} accessibilityState={{ disabled: !!disabled, busy: !!busy }} disabled={disabled}
      onPress={() => { haptic(kind === 'danger' ? 'warning' : main ? 'light' : 'selection'); onPress(); }}
      style={({ pressed }) => [s.button, small && s.buttonSmall, face, kind === 'word' && s.word, pressed && s.pressed, disabled && s.off, style]}>
      {icon ? <Icon name={icon} size={G.s20} color={C[ink]} /> : null}
      <W kind={small ? 'label' : 'strong'} ink={ink} cap={1.6} style={s.shrink}>{label}</W>
    </Pressable>
  );
}

/** A round control with one glyph. Its name is required. */
export function RoundButton({ icon, glyph, label, hint, onPress, on = 'ground', active, testID }: { icon?: IconName; glyph?: ReactNode; label: string; hint?: string; onPress: () => void; on?: 'ground' | 'sheet'; active?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={active === undefined ? undefined : { selected: active }} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.round, on === 'sheet' ? s.quietOnSheet : s.quiet, active && s.main, pressed && s.pressed]}>
      {glyph ?? (icon ? <Icon name={icon} size={G.s24} color={on === 'sheet' || active ? C.ink : C.cream} /> : null)}
    </Pressable>
  );
}

/** A row of words to choose one from. The chosen one has a line under it, so it never depends on colour. */
export function Choices<V extends string>({ label, items, value, onChange, testID, spread, style }: {
  label: string; items: readonly { value: V; label: string; spoken?: string }[]; value: V; onChange: (value: V) => void; testID?: string; spread?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.choices, spread && s.spread, style]}>
      {items.map((item) => {
        const on = item.value === value;
        return (
          <Pressable key={item.value} testID={testID ? `${testID}-${item.value}` : undefined} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={item.spoken ?? item.label}
            onPress={() => { haptic('selection'); onChange(item.value); }} style={({ pressed }) => [s.choice, pressed && s.pressed]}>
            <W kind="strong" ink={on ? 'cream' : 'soft'} cap={1.35} style={on ? null : s.plain}>{item.label}</W>
            <View style={[s.under, on && s.underOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** The cream sheet: what is said to you, and what you decide. */
export function Sheet({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <View testID={testID} style={[s.sheet, style]}>{children}</View>;
}

/** A question or a short list that comes up over the screen. Tapping beside it closes it. */
export function Over({ children, onClose, closeLabel, title, testID }: { children: ReactNode; onClose: () => void; closeLabel: string; title: string; testID?: string }) {
  const { bottom } = useSafeAreaInsets(), calm = useReduceMotion(), up = useSharedValue(calm ? 1 : 0);
  // It rises the last stretch into place. It can be read and tapped from its first frame.
  useEffect(() => { if (!calm) up.value = withTiming(1, { duration: tone.motion.moveMs, easing: Easing.out(Easing.cubic) }); return () => cancelAnimation(up); }, [calm, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * tone.motion.rise }] }));
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal {...(Platform.OS === 'web' ? { role: 'dialog' as const, 'aria-modal': true, 'aria-label': title } : null)}>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={[StyleSheet.absoluteFill, s.scrim]} />
      <View pointerEvents="box-none" style={s.overHost}>
        <Reanimated.View style={rise}><Sheet testID={testID} style={[s.over, { paddingBottom: G.s20 + bottom }]}>{children}</Sheet></Reanimated.View>
      </View>
    </View>
  );
}

/** Says what just changed, where it changed, with Undo beside it. */
export function Changed({ text, onUndo, on = 'ground', testID, onGone }: { text: string; onUndo: () => void; on?: 'ground' | 'sheet'; testID?: string; /** Called when it has been there long enough. Leave out to let it stay. */ onGone?: () => void }) {
  useEffect(() => { if (!onGone) return undefined; const timer = setTimeout(onGone, tone.motion.undoMs); return () => clearTimeout(timer); }, [onGone]);
  return (
    <View style={s.changed} accessibilityLiveRegion="polite">
      <Icon name="check" size={G.s20} color={on === 'sheet' ? C.pine : C.sage} />
      <W kind="small" ink={on === 'sheet' ? 'ink' : 'cream'} style={s.grow}>{text}</W>
      <Button kind="quiet" small on={on} label="Undo" onPress={onUndo} testID={testID} />
    </View>
  );
}

const s = StyleSheet.create({
  ground: { overflow: 'hidden', backgroundColor: C.mid },
  light: { position: 'absolute', aspectRatio: 1, transform: [{ translateY: '-50%' }] },
  tight: { letterSpacing: tone.tight }, tabular: { fontVariant: ['tabular-nums'] }, center: { textAlign: 'center' }, shrink: { flexShrink: 1, textAlign: 'center' }, grow: { flex: 1, minWidth: 0 } as TextStyle, plain: { fontFamily: tone.font.body },
  button: { minHeight: tone.button, paddingHorizontal: G.s24, paddingVertical: G.s8, borderRadius: tone.radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: G.s8, borderWidth: tone.edge, borderColor: C.clear },
  buttonSmall: { minHeight: tone.target, paddingHorizontal: G.s16 },
  main: { backgroundColor: C.main, boxShadow: tone.shadow.button }, mainOnSheet: { backgroundColor: C.pine }, quiet: { backgroundColor: C.raised, borderColor: C.faint }, quietOnSheet: { borderColor: C.inkLine },
  danger: { backgroundColor: C.danger }, word: { paddingHorizontal: G.s12 },
  pressed: { opacity: tone.opacityPressed }, off: { opacity: tone.opacityOff },
  round: { width: tone.round, height: tone.round, borderRadius: tone.radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: tone.edge, borderColor: C.clear },
  choices: { flexDirection: 'row', columnGap: G.s20 }, spread: { justifyContent: 'space-between', columnGap: G.s4 },
  choice: { minHeight: tone.target, justifyContent: 'center' },
  under: { height: G.s2, borderRadius: G.s2, marginTop: G.s2, backgroundColor: C.clear }, underOn: { backgroundColor: C.brass },
  sheet: { backgroundColor: C.sheet, borderRadius: tone.radius.sheet, borderCurve: 'continuous', padding: G.s20 },
  scrim: { backgroundColor: C.scrim }, overHost: { flex: 1, justifyContent: 'flex-end' }, over: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingTop: G.s24, gap: G.s12, boxShadow: tone.shadow.sheet },
  changed: { flexDirection: 'row', alignItems: 'center', gap: G.s10, minHeight: tone.target },
});
