// Text and controls for the two calm flows. Every control reads the tone it stands on, so the same button works on the deep page, on
// linen and on a lit sheet. Targets are 48 points or more and grow with the text.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TypeRole } from '../../../variants/a/theme';
import { Icon, semanticIcon, type IconName } from '../../shared/icons';
import { BusyIndicator } from '../../shared/inline';
import { haptic } from '../../shared/motion';
import { GradientFill, T, useFlowEnv, useGlyph, type TProps } from '../kit';
import { TextCap } from '../kit';
import { flow } from '../tokens';
import { notePress, noteUndone, useTakesOver } from './access';
import { Arrive, useTone } from './Room';
import { calm } from './tokens';

export type Shade = 'text' | 'soft' | 'action';

/** Words on the tone around them. Titles use the quieter face. */
export function W({ shade = 'text', role = 'body', style, ...rest }: Omit<TProps, 'tone'> & { shade?: Shade }) {
  const tone = useTone();
  return <T role={role} style={[titleFace(role), { color: tone[shade] }, style]} {...rest} />;
}
export function titleFace(role: TypeRole): TextStyle | null {
  if (role === 'exerciseTitle' || role === 'pageTitle' || role === 'display') return calm.title.large;
  return role === 'sectionTitle' ? calm.title.small : null;
}

/** The page's one main action. While it can't be used it says why in the hint and stays readable. */
export function MainButton({ label, onPress, icon, disabled, loading, reason, testID, accessibilityLabel, style }: {
  label: string; onPress?: () => void; icon?: IconName; disabled?: boolean; loading?: boolean; reason?: string; testID?: string; accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
}) {
  const tone = useTone();
  const glyph = useGlyph('standard');
  const off = !!disabled || !!loading;
  const ink = disabled ? tone.offText : tone.onMain;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={disabled ? reason : undefined}
      accessibilityState={{ disabled: off, busy: !!loading }} aria-disabled={off} aria-busy={!!loading} disabled={!!disabled} onPress={(event) => { if (off) return; notePress(event); haptic('light'); onPress?.(); }}
      style={({ pressed }) => [s.button, { backgroundColor: disabled ? tone.off : pressed ? tone.mainPressed : tone.main }, pressed && s.pressed, style]}>
      {loading ? <BusyIndicator color={ink} decorative /> : icon ? <Icon name={icon} size={glyph} color={ink} /> : null}
      <T role="button" style={[s.centred, { color: ink }]}>{label}</T>
    </Pressable>
  );
}

/** A second choice beside or under the main one: a soft surface, no outline. */
export function QuietAction({ label, onPress, icon, disabled, loading, testID, accessibilityLabel, style, returns, takesOver }: {
  /** It stands where the control that was just used stood. */
  takesOver?: boolean;
  /** It comes back when a change is undone, so it takes the keyboard's place again. */
  returns?: boolean;
  label: string; onPress?: () => void; icon?: IconName; disabled?: boolean; loading?: boolean; testID?: string; accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
}) {
  const tone = useTone();
  const glyph = useGlyph('inline');
  const off = !!disabled || !!loading;
  const ink = disabled ? tone.offText : tone.text;
  const own = useTakesOver(takesOver ? 'change' : returns ? 'undo' : false);
  return (
    <Pressable ref={own} testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: off, busy: !!loading }} aria-disabled={off} aria-busy={!!loading} disabled={!!disabled}
      onPress={(event) => { if (off) return; notePress(event); haptic('selection'); onPress?.(); }}
      style={({ pressed }) => [s.button, s.quiet, { borderColor: disabled ? tone.off : tone.quietEdge, backgroundColor: disabled ? tone.off : pressed ? tone.liftPressed : tone.lift }, pressed && s.pressed, style]}>
      {loading ? <BusyIndicator color={ink} decorative /> : icon ? <Icon name={icon} size={glyph} color={ink} /> : null}
      <T role="bodyStrong" style={[s.centred, { color: ink }]}>{label}</T>
    </Pressable>
  );
}

/** Words that act. */
export function TextAction({ label, onPress, icon, trailing, disabled, testID, accessibilityLabel, expanded, style, shade = 'action', takesOver }: {
  /** It stands where the control that was just used stood. */
  takesOver?: boolean;
  label: string; onPress?: () => void; icon?: IconName; trailing?: IconName; disabled?: boolean; testID?: string; accessibilityLabel?: string; expanded?: boolean; style?: StyleProp<ViewStyle>; shade?: Shade;
}) {
  const tone = useTone();
  const glyph = useGlyph('inline');
  const ink = disabled ? tone.offText : tone[shade];
  const own = useTakesOver(takesOver ? 'change' : false);
  return (
    <Pressable ref={own} testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: !!disabled, expanded }} aria-expanded={expanded}
      disabled={disabled} onPress={(event) => { notePress(event); haptic('selection'); onPress?.(); }} style={({ pressed }) => [s.text, pressed && s.dim, style]}>
      {icon ? <Icon name={icon} size={glyph} color={ink} /> : null}
      <T role="bodyStrong" style={[s.shrink, { color: ink }]}>{label}</T>
      {trailing ? <Icon name={trailing} size={glyph} color={ink} /> : null}
    </Pressable>
  );
}

/** A round control. The label is its only name. */
export function RoundButton({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const tone = useTone();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={(event) => { notePress(event); haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.round, { borderColor: tone.edge, backgroundColor: pressed ? tone.liftPressed : tone.lift }]}>
      <Icon name={icon} color={tone.text} />
    </Pressable>
  );
}

/** One of a few answers. Picked, it takes the main button's light and a tick; tap again to take it back. */
export function Choice({ label, picked, onPress, testID, hint, style }: { label: string; picked: boolean; onPress: () => void; testID?: string; hint?: string; style?: StyleProp<ViewStyle> }) {
  const tone = useTone();
  const glyph = useGlyph('inline');
  // The tick's room is there from the start, so picking one answer never moves the others.
  const side = calm.choice.paddingX + (picked ? 0 : (glyph + calm.space.small) / 2);
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: picked }} aria-checked={picked} accessibilityHint={hint}
      onPress={(event) => { notePress(event); haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.choice, { paddingHorizontal: side, borderColor: picked ? tone.main : tone.edge, backgroundColor: picked ? tone.main : pressed ? tone.liftPressed : tone.lift }, pressed && s.pressed, style]}>
      {picked ? <Icon name="check" size={glyph} color={tone.onMain} /> : null}
      <T role="bodyStrong" style={[s.shrink, { color: picked ? tone.onMain : tone.text }]}>{label}</T>
    </Pressable>
  );
}

/** What just changed, with the way back beside it. Shown where the change happened. */
export function Undo({ text, onUndo, testID }: { text: string; onUndo: () => void; testID?: string }) {
  return (
    <Arrive style={s.undo} testID={testID}>
      <W role="meta" shade="soft" aria-live="polite" style={s.grow}>{text}</W>
      <TextAction label="Undo" accessibilityLabel={`Undo. ${text}`} icon={semanticIcon.undo} testID={testID ? `${testID}-undo` : undefined} takesOver onPress={() => { noteUndone(); onUndo(); }} />
    </Arrive>
  );
}

/** The bottom of a page: its actions stay in reach while the page scrolls away underneath. */
export function Dock({ children, tone, testID }: { children: ReactNode; tone?: string; testID?: string }) {
  const { gutter } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const c = useTone();
  const ground = tone ?? c.foot;
  return (
    <View testID={testID} style={[s.dock, { paddingHorizontal: gutter, paddingBottom: calm.dock.paddingBottom + insets.bottom, backgroundColor: ground }]}>
      <View style={s.dockFade} pointerEvents="none" aria-hidden><GradientFill stops={[[0, ground, 0], [1, ground, 1]]} /></View>
      <TextCap.Provider value={flow.dock.textMaxScale}>{children}</TextCap.Provider>
    </View>
  );
}

const s = StyleSheet.create({
  button: {
    minHeight: calm.button.minHeight, paddingHorizontal: calm.button.paddingX, paddingVertical: calm.button.paddingY, borderRadius: calm.radius.pill,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: calm.button.gap,
  },
  quiet: { borderWidth: calm.border.control },
  pressed: { transform: [{ scale: calm.button.press }] },
  dim: { opacity: calm.opacity.pressed },
  centred: { textAlign: 'center', flexShrink: 1 },
  shrink: { flexShrink: 1 },
  grow: { flex: 1, minWidth: 0 },
  text: { minHeight: calm.target, flexDirection: 'row', alignItems: 'center', gap: calm.space.small },
  round: { width: calm.target, height: calm.target, borderRadius: calm.radius.pill, borderWidth: calm.border.control, alignItems: 'center', justifyContent: 'center' },
  choice: {
    minHeight: calm.choice.minHeight, borderWidth: calm.border.control, paddingVertical: calm.choice.paddingY, borderRadius: calm.radius.pill, maxWidth: '100%',
    flexDirection: 'row', alignItems: 'center', gap: calm.space.small,
  },
  undo: { minHeight: calm.undo.minHeight, flexDirection: 'row', alignItems: 'center', gap: calm.undo.gap },
  dock: { paddingTop: calm.dock.paddingTop, gap: calm.dock.gap },
  dockFade: { position: 'absolute', left: 0, right: 0, top: -calm.dock.fade, height: calm.dock.fade },
});
