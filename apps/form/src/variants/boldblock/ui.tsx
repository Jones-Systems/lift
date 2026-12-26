// Bold Block building pieces: text, presses, buttons, sheets and the short note. Movement lives in motion.tsx.
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { useStage } from '../session/stage';
import { Rise } from './motion';
import { C, M, R, S, SIZE, TYPE, type TypeName, type TypeSpec } from './tokens';

/** Lets a sheet's title take focus on web without joining the tab order. */
const FOCUSABLE = { tabIndex: -1 } as object; // Takes focus for screen readers; not a control, so no ring.

/** All text. Follows the person's text size; big display styles stop growing at their cap so words stay whole. */
export function Txt({ as = 'body', color = C.ink, center, tabular, style, ...props }: TextProps & {
  as?: TypeName; color?: string; center?: boolean; tabular?: boolean; style?: StyleProp<TextStyle>; ref?: Ref<Text>;
}) {
  const { fontScale } = useStage();
  const spec: TypeSpec = TYPE[as];
  const scale = spec.cap ? Math.min(fontScale, spec.cap) : fontScale;
  return (
    <Text allowFontScaling={false} {...props}
      style={[{
        color, fontFamily: spec.family, fontSize: spec.size * scale, lineHeight: spec.line * scale, letterSpacing: spec.tracking * scale,
        textAlign: center ? 'center' : undefined, fontVariant: tabular ? ['tabular-nums'] : undefined,
      }, style]} />
  );
}

/** Any pressable thing. It squashes under the finger like a soft block, on the same frame as the touch. */
export function Squash({ children, style, hold, ...props }: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle>; hold?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useStage();
  const down = useSharedValue(0);
  const motion = useAnimatedStyle(() => (reduceMotion
    ? { opacity: 1 - down.value * 0.15 }
    : { transform: [{ scaleX: 1 + (M.squash.sx - 1) * down.value }, { scaleY: 1 + (M.squash.sy - 1) * down.value }] }));
  return (
    <Pressable accessibilityRole="button" {...props} style={hold}
      onPressIn={(event) => { down.value = withTiming(1, { duration: M.press }); props.onPressIn?.(event); }}
      onPressOut={(event) => { down.value = reduceMotion ? withTiming(0, { duration: M.press }) : withSpring(0, M.hopSpring); props.onPressOut?.(event); }}>
      <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>
    </Pressable>
  );
}

type ButtonProps = {
  label: string; onPress: () => void; icon?: IconName; fill?: string; color?: string; small?: boolean; hint?: string; testID?: string;
  style?: StyleProp<ViewStyle>; disabled?: boolean;
};
/** The main action: a fat pill with its icon on a contrasting disc. */
export function BigButton({ label, onPress, icon, fill = C.ink, color = C.cream, small, hint, testID, style, disabled }: ButtonProps) {
  return (
    <Squash testID={testID} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={[u.button, small && u.buttonSmall, { backgroundColor: disabled ? C.duneDeep : fill }, style]}>
      <Txt as={small ? 'strong' : 'lead'} color={disabled ? C.quiet : color} style={u.buttonLabel}>{label}</Txt>
      {icon ? <View style={[u.buttonIcon, small && u.buttonIconSmall, { backgroundColor: disabled ? C.quiet : color }]}><Icon name={icon} size={small ? SIZE.iconSmall : SIZE.icon} color={disabled ? C.duneDeep : fill} /></View> : null}
    </Squash>
  );
}

/** A quiet round button for one icon. Its label is always spoken. */
export function RoundButton({ icon, label, onPress, fill = C.dune, color = C.ink, size = SIZE.target, disabled, testID }: {
  icon: IconName; label: string; onPress: () => void; fill?: string; color?: string; size?: number; disabled?: boolean; testID?: string;
}) {
  return (
    <Squash testID={testID} accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={[u.round, { width: size, height: size, backgroundColor: fill }, disabled && u.off]}>
      <Icon name={icon} size={SIZE.icon} color={color} />
    </Squash>
  );
}

/** A choice pill. The chosen one fills in. */
export function Chip({ label, selected, onPress, fill = C.dune, color = C.ink, on = C.ink, onColor = C.cream, role = 'button', testID }: {
  label: string; selected?: boolean; onPress: () => void; fill?: string; color?: string; on?: string; onColor?: string; role?: 'button' | 'tab' | 'radio'; testID?: string;
}) {
  return (
    <Squash testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ selected: !!selected }} onPress={onPress}
      style={[u.chip, { backgroundColor: selected ? on : fill }]}>
      <Txt as="smallStrong" color={selected ? onColor : color}>{label}</Txt>
    </Squash>
  );
}

/** A tall sheet for a decision or a list. It rises heavily and settles; Escape, the scrim and Close all dismiss it. */
export function Sheet({ title, onClose, children, fill = C.page, on = C.ink, closeLabel = 'Close', footer, testID }: {
  title: string; onClose: () => void; children: ReactNode; fill?: string; on?: string; closeLabel?: string; footer?: ReactNode; testID?: string;
}) {
  const { height, top, bottom } = useStage();
  const heading = useRef<Text | null>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const before = document.activeElement as HTMLElement | null;
    (heading.current as unknown as HTMLElement | null)?.focus?.();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); before?.focus?.(); };
  }, []);
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={onClose} testID={testID}>
      <Pressable style={u.scrim} onPress={onClose} accessible={false} tabIndex={-1} importantForAccessibility="no" />
      <Rise style={[u.sheet, { backgroundColor: fill, maxHeight: height - top - S.x12, paddingBottom: Math.max(bottom, S.x16) }]}>
        <View style={u.sheetHead}>
          <Txt ref={heading} as="heading" color={on} accessibilityRole="header" {...FOCUSABLE} style={u.sheetTitle}>{title}</Txt>
          <RoundButton icon="x" label={closeLabel} onPress={onClose} fill={on} color={fill} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={u.sheetScroll} contentContainerStyle={u.sheetBody}>{children}</ScrollView>
        {footer ? <View style={u.sheetFooter}>{footer}</View> : null}
      </Rise>
    </View>
  );
}

const u = StyleSheet.create({
  button: { minHeight: SIZE.button, borderRadius: R.full, flexDirection: 'row', alignItems: 'center', paddingLeft: S.x24, paddingRight: S.x10, paddingVertical: S.x8, gap: S.x12 },
  buttonSmall: { minHeight: SIZE.buttonSmall, paddingLeft: S.x20, paddingRight: S.x8 },
  buttonLabel: { flex: 1, paddingRight: S.x4 },
  buttonIcon: { width: SIZE.play, height: SIZE.play, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  buttonIconSmall: { width: S.x32 + S.x4, height: S.x32 + S.x4 },
  round: { borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: SIZE.offOpacity },
  chip: { minHeight: SIZE.target, borderRadius: R.full, paddingHorizontal: S.x16, paddingVertical: S.x8, alignItems: 'center', justifyContent: 'center' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: S.x20 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingHorizontal: S.gutter, paddingBottom: S.x12 },
  sheetTitle: { flex: 1, outlineWidth: 0, outlineStyle: 'solid' },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: S.gutter, paddingBottom: S.x16 },
  sheetFooter: { paddingHorizontal: S.gutter, paddingTop: S.x8 },
});
