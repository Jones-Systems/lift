// Precision Grid building pieces: text, presses, buttons, sheets. Clear and light: no outlines, no ruled lines.
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { useStage } from '../session/stage';
import { outCurve } from './motion';
import { C, G, M, R, SIZE, TYPE, type TypeName, type TypeSpec } from './tokens';

/** Lets a sheet's title take focus on web without joining the tab order. */
const FOCUSABLE = { tabIndex: -1 } as object; // Takes focus for screen readers; not a control, so no ring.

/** All text. Follows the person's text size; large display styles stop growing at their cap so words stay whole. */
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

/** Any pressable thing. It draws in slightly, evenly, and lets go with a small swell. */
export function Tap({ children, style, hold, ...props }: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle>; hold?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useStage();
  const down = useSharedValue(0);
  const motion = useAnimatedStyle(() => (reduceMotion ? { opacity: 1 - down.value * 0.2 } : { transform: [{ scale: 1 - down.value * 0.05 }] }));
  return (
    <Pressable accessibilityRole="button" {...props} style={hold}
      onPressIn={(event) => { down.value = withTiming(1, { duration: M.press }); props.onPressIn?.(event); }}
      onPressOut={(event) => { down.value = reduceMotion ? withTiming(0, { duration: M.press }) : withSpring(0, M.pressSpring); props.onPressOut?.(event); }}>
      <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>
    </Pressable>
  );
}

/** The main action. Red is only ever used for "go" and for where you are. */
export function Button({ label, onPress, icon, tone = 'red', small, hint, disabled, style, testID }: {
  label: string; onPress: () => void; icon?: IconName; tone?: 'red' | 'ink' | 'quiet' | 'white'; small?: boolean; hint?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const fill = disabled ? C.haze : { red: C.red, ink: C.ink, quiet: C.mist, white: C.white }[tone];
  const color = disabled ? C.quiet : { red: C.white, ink: C.white, quiet: C.ink, white: C.redDeep }[tone];
  return (
    <Tap testID={testID} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={[u.button, small && u.buttonSmall, { backgroundColor: fill }, style]}>
      {icon ? <Icon name={icon} size={small ? SIZE.iconSmall : SIZE.icon} color={color} /> : null}
      <Txt as={small ? 'strong' : 'lead'} color={color} center style={u.shrink}>{label}</Txt>
    </Tap>
  );
}

/** A round button for one icon. Its label is always spoken. */
export function RoundButton({ icon, label, onPress, fill = C.mist, color = C.ink, size = SIZE.target, disabled, testID }: {
  icon: IconName; label: string; onPress: () => void; fill?: string; color?: string; size?: number; disabled?: boolean; testID?: string;
}) {
  return (
    <Tap testID={testID} accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={[u.round, { width: size, height: size, backgroundColor: fill }, disabled && u.off]}>
      <Icon name={icon} size={SIZE.icon} color={color} />
    </Tap>
  );
}

/** A text choice. The chosen one is ink, with a red dot leading it, so colour is never the only sign. */
export function Choice({ label, selected, onPress, role = 'radio', testID }: { label: string; selected: boolean; onPress: () => void; role?: 'radio' | 'tab' | 'button'; testID?: string }) {
  const { reduceMotion } = useStage();
  return (
    <Tap testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={u.choice}>
      <Reanimated.View style={[u.choiceDot, { transform: [{ scale: selected ? 1 : 0.5 }], backgroundColor: selected ? C.red : C.planned },
        !reduceMotion && { transitionProperty: ['transform', 'backgroundColor'], transitionDuration: M.swell }]} />
      <Txt as={selected ? 'smallStrong' : 'small'} color={selected ? C.ink : C.quiet}>{label}</Txt>
    </Tap>
  );
}

/** A sheet for a decision or a list. It glides up and stops exactly; Escape, the scrim and Close all dismiss it. */
export function Sheet({ title, onClose, children, closeLabel = 'Close', footer, testID }: {
  title: string; onClose: () => void; children: ReactNode; closeLabel?: string; footer?: ReactNode; testID?: string;
}) {
  const { height, top, bottom, reduceMotion } = useStage();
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
      <Reanimated.View style={[u.sheet, { maxHeight: height - top - G.m3, paddingBottom: Math.max(bottom, G.m4) }, {
        animationName: reduceMotion ? { from: { opacity: 0 }, to: { opacity: 1 } } : { from: { transform: [{ translateY: height * 0.5 }] }, to: { transform: [{ translateY: 0 }] } },
        animationDuration: reduceMotion ? M.calm : M.sheet, animationTimingFunction: outCurve,
      }]}>
        <View style={u.sheetHead}>
          <Txt ref={heading} as="heading" accessibilityRole="header" {...FOCUSABLE} style={u.sheetTitle}>{title}</Txt>
          <RoundButton icon="x" label={closeLabel} onPress={onClose} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={u.sheetScroll} contentContainerStyle={u.sheetBody}>{children}</ScrollView>
        {footer ? <View style={u.sheetFooter}>{footer}</View> : null}
      </Reanimated.View>
    </View>
  );
}

const u = StyleSheet.create({
  sheetTitle: { flex: 1, outlineWidth: 0, outlineStyle: 'solid' }, fill: { flex: 1 }, shrink: { flexShrink: 1 },
  button: { minHeight: SIZE.button, borderRadius: R.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: G.m6, paddingVertical: G.m2, gap: G.m3 },
  buttonSmall: { minHeight: SIZE.buttonSmall, paddingHorizontal: G.m5 },
  round: { borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: SIZE.offOpacity },
  choice: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: G.m2, paddingHorizontal: G.m1 },
  choiceDot: { width: G.m3, height: G.m3, borderRadius: R.full },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.white, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: G.m5 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: G.m3, paddingLeft: G.gutter, paddingRight: G.m4, paddingBottom: G.m3 },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: G.gutter, paddingBottom: G.m4 },
  sheetFooter: { paddingHorizontal: G.gutter, paddingTop: G.m2 },
});
