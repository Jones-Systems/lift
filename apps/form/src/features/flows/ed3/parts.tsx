// The few pieces every part of this flow is made of: text that grows with the reader's text size, and two kinds of button.
import { Pressable, StyleSheet, Text, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { useTextScale } from '../../../variants/a/theme';
import { c, growth, s, type, type TypeName } from './tokens';

/** How much a kind of text grows at the reader's text size. */
export function useGrow(name: TypeName): number { return Math.min(useTextScale().fontScale, growth[name]); }

export function T({ as = 'body', color = c.ink, style, ...rest }: TextProps & { as?: TypeName; color?: string }) {
  const k = useGrow(as), base = type[as];
  return <Text allowFontScaling={false} {...rest} style={[base, { fontSize: base.fontSize * k, lineHeight: base.lineHeight * k, color }, style]} />;
}

type ButtonProps = { label: string; onPress: () => void; testID: string; disabled?: boolean; tone?: 'main' | 'quiet' | 'deep' | 'light'; style?: StyleProp<ViewStyle>; hint?: string };
const TONES = { main: [c.green, c.greenDown, c.onGreen], quiet: [c.clear, c.washDown, c.ink], deep: [c.deepButton, c.green, c.onDeep], light: [c.onDeep, c.washDown, c.deep] } as const;
export function Button({ label, onPress, testID, disabled, tone = 'main', style, hint }: ButtonProps) {
  const [fill, down, ink] = TONES[tone];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [p.button, tone === 'quiet' && p.outline, { backgroundColor: pressed ? down : fill }, disabled && p.faint, style]}>
      <T as="button" color={ink} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}

export function Chip({ label, onPress, testID, removable, onDark, disabled, hint }: { label: string; onPress: () => void; testID: string; /** Shows a cross: tapping takes it back. */ removable?: boolean; onDark?: boolean; disabled?: boolean; hint?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={removable ? `Take back: ${label}` : label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [p.chip, removable && p.wish, { backgroundColor: pressed ? c.washDown : removable ? c.card : onDark ? c.deepButton : c.field }]}>
      <T as="chip" numberOfLines={1}>{label}</T>
      {removable ? <Icon name="x" size={s.iconSmall} color={c.soft} /> : null}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, testID, fill, color, disabled }: { icon: IconName; label: string; onPress: () => void; testID: string; fill: string; color: string; disabled?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [p.round, { backgroundColor: pressed ? c.greenDown : fill }, disabled && p.faint]}>
      <Icon name={icon} size={s.s24} color={color} />
    </Pressable>
  );
}

/** Undo and Redo stand in the same place on every row, so a change of mind is always one tap back. */
export function RowAction({ kind, name, onPress, testID }: { kind: 'undo' | 'redo'; name: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={kind === 'undo' ? `Undo: ${name}` : `Change again: ${name}`} onPress={onPress} style={({ pressed }) => [p.rowAction, pressed && p.rowActionDown]}>
      <Icon name={kind === 'undo' ? 'undo-2' : 'redo-2'} size={s.iconSmall} color={c.green} />
      <T as="chip" color={c.green}>{kind === 'undo' ? 'Undo' : 'Redo'}</T>
    </Pressable>
  );
}

const p = StyleSheet.create({
  button: { minHeight: s.button, borderRadius: s.pill, paddingHorizontal: s.s20, paddingVertical: s.s8, alignItems: 'center', justifyContent: 'center' },
  outline: { borderWidth: s.line, borderColor: c.fieldLine },
  faint: { opacity: s.faint },
  chip: { minHeight: s.target, borderRadius: s.chip, paddingHorizontal: s.s16, flexDirection: 'row', alignItems: 'center', gap: s.s6 },
  wish: { paddingLeft: s.s12, paddingRight: s.s8 },
  round: { width: s.target, height: s.target, borderRadius: s.chip, alignItems: 'center', justifyContent: 'center' },
  rowAction: { minHeight: s.target, minWidth: s.undoWidth, paddingHorizontal: s.s8, borderRadius: s.chip, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: s.s4 },
  rowActionDown: { backgroundColor: c.wash },
});
