import React, { createContext, useContext, useId, useState, type ReactNode } from 'react';
import {
  Platform, Pressable, ScrollView, Text, View, useWindowDimensions,
  type StyleProp, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Journey } from '../model';
import { Fade } from '../shared/Fade';
import { color, motion, paths, s, size, text } from './tokens';

export type SymbolName = keyof typeof paths;
export function Symbol({ name, tint = color.ink, width = size.icon }: { name: SymbolName; tint?: string; width?: number }) {
  return <Svg width={width} height={width} viewBox={size.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d={paths[name]} stroke={tint} strokeWidth={name === 'pause' ? size.heavyStroke : size.stroke}
      strokeLinecap="round" strokeLinejoin="round" fill={name === 'play' ? tint : 'none'} />
  </Svg>;
}

function useMetrics(j: Journey) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const [layout, setLayout] = useState<{ width: number; height: number }>();
  const web = Platform.OS === 'web';
  const width = layout?.width ?? (web ? Math.min(screen.width, size.phone) : screen.width);
  const height = layout?.height ?? (web ? Math.min(screen.height, size.height) : screen.height);
  const short = height < size.smallHeight;
  const wide = width >= size.wide;
  const large = j.large || screen.fontScale >= size.largeScale;
  const magnify = j.large && screen.fontScale < size.largeScale;
  const top = Math.max(insets.top, web && !short ? size.webTop : size.top);
  const bottom = Math.max(insets.bottom, web && !short ? size.webBottom : size.bottom);
  const contentWidth = width - insets.left - insets.right;
  return { top, bottom, width, height, contentWidth, short, wide, large, magnify, quiet: j.quiet, fontScale: screen.fontScale, setLayout,
    sides: { paddingLeft: insets.left, paddingRight: insets.right } };
}
const Metrics = createContext<ReturnType<typeof useMetrics> | null>(null);
export const useHarbor = () => useContext(Metrics)!;

export function Frame({ j, children }: { j: Journey; children: ReactNode }) {
  const metrics = useMetrics(j);
  return <Metrics.Provider value={metrics}>
    <View style={[s.page, metrics.sides]} onLayout={({ nativeEvent: { layout: { width, height } } }) => {
      if (width > 0 && height > 0 && (width !== metrics.width || height !== metrics.height)) metrics.setLayout({ width, height });
    }}>{children}</View>
  </Metrics.Provider>;
}

type Face = keyof typeof text;
function enlarged(face: Face): Face {
  switch (face) {
    case 'work': case 'title': case 'greeting': return 'axHeading';
    case 'number': return 'axNumber';
    case 'body': case 'small': return 'axBody';
    case 'tab': case 'day': case 'wordmark': case 'timer': return face;
    default: return 'axStrong';
  }
}

export function Copy({ face = 'body', style, ...props }: TextProps & { face?: Face }) {
  const { magnify } = useHarbor();
  const font = text[magnify ? enlarged(face) : face];
  return <Text dynamicTypeRamp={font.ramp} {...props} style={[font.style, s.shrink, style]} />;
}

export function Scroll({ children, safe = false, testID }: { children: ReactNode; safe?: boolean; testID?: string }) {
  const { top } = useHarbor();
  return <ScrollView testID={testID} style={s.fill} contentContainerStyle={[s.grow, s.clearance, safe && { paddingTop: top }]}
    keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="never"
    showsVerticalScrollIndicator={false}>{children}</ScrollView>;
}

/** Room for the status bar inside a scene that runs up to the top edge. */
export function Top() {
  return <View style={{ height: useHarbor().top }} />;
}

export function Footer({ children }: { children: ReactNode }) {
  const { bottom } = useHarbor();
  return <View style={[s.footer, { paddingBottom: bottom + size.bottomInset }]}>
    <Fade tint={color.paper} height={size.fade} />
    {children}
  </View>;
}

type Action = { label: string; onPress(): void; reason?: string; hint?: string; testID?: string };
type ButtonProps = Action & { icon?: SymbolName; kind?: 'primary' | 'secondary' | 'link'; style?: StyleProp<ViewStyle> };

function PrimaryFeedback({ pressed }: { pressed: boolean }) {
  const { quiet } = useHarbor();
  const feedback = useAnimatedStyle(() => ({
    opacity: pressed ? 1 : quiet ? 0 : withTiming(0, { duration: motion.press, easing: Easing.bezier(...motion.out) }),
  }), [pressed, quiet]);
  return <Animated.View pointerEvents="none" style={[s.down, feedback]} />;
}

export function Button({ label, icon, onPress, reason, kind = 'primary', style, testID, hint }: ButtonProps) {
  const id = useId();
  const primary = kind === 'primary', link = kind === 'link';
  const tint = reason ? color.muted : primary ? color.white : color.action;
  return <View style={style}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason || hint}
      {...(reason && Platform.OS === 'web' ? { 'aria-describedby': id } : {})}
      testID={testID} accessibilityState={{ disabled: !!reason }} disabled={!!reason} onPress={() => { if (!reason) onPress(); }}
      style={({ pressed }) => [link ? s.link : s.button, kind === 'secondary' && s.secondary,
        !!reason && s.unavailable, pressed && !reason && !primary && s.press]}>
      {({ pressed }) => <>
        {primary && !reason && <PrimaryFeedback pressed={pressed} />}
        {icon && <Symbol name={icon} tint={tint} width={link ? size.small : size.icon} />}
        <Copy face={link ? 'detail' : 'action'} style={[s.center, { color: tint }]}>{label}</Copy>
      </>}
    </Pressable>
    {reason ? <Copy nativeID={id} face="small" style={[s.center, s.muted, s.after]}>{reason}</Copy> : null}
  </View>;
}

export function Round({ icon, label, reason, onPress, floating, testID }: Action & { icon: SymbolName; floating?: boolean }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason}
    accessibilityState={{ disabled: !!reason }} disabled={!!reason} onPress={() => { if (!reason) onPress(); }}
    style={({ pressed }) => [s.circle, floating && s.floating, !!reason && s.unavailable, pressed && !reason && s.press]}>
    <Symbol name={icon} tint={reason ? color.muted : color.ink} />
  </Pressable>;
}

export function Row({ label, icon, value, onPress, hint, testID }: Action & { value?: string; icon?: SymbolName }) {
  return <Pressable accessibilityLabel={label} accessibilityValue={value ? { text: value } : undefined}
    accessibilityRole="button" accessibilityHint={hint} testID={testID} onPress={onPress}
    style={({ pressed }) => [s.listRow, pressed && s.press]}>
    {icon ? <Symbol name={icon} /> : null}
    <View style={s.listTitle}>
      <Copy face="label">{label}</Copy>
      {value ? <Copy face="detail" style={s.muted}>{value}</Copy> : null}
    </View>
    <Symbol name="next" width={size.small} tint={color.muted} />
  </Pressable>;
}

export function Brand({ children }: { children?: ReactNode }) {
  return <View style={s.brand}>
    <Copy face="wordmark" style={s.keep}>Form</Copy>
    {children ? <><View style={s.brandRule} />{children}</> : null}
  </View>;
}

export function waitReason({ data }: Journey): string | undefined {
  if (data.busy) return 'Waiting for the current change to finish.';
  if (data.locked) return 'Resolve the pending change before continuing.';
}
