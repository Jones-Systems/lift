import React, { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import {
  Platform, Pressable, ScrollView, Text, View, useWindowDimensions,
  type StyleProp, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Journey } from '../model';
import { Fade } from '../shared/Fade';
import { ToneContext, toneOf, useTone } from './tone';
import { tones } from './tone.tokens';
import { dissolve, motion, paths, s, size, text } from './tokens';

const WAITING = 'Waiting for the current change to finish.';
export type SymbolName = keyof typeof paths;
export function Symbol({ name, tint, width = size.icon }: { name: SymbolName; tint?: string; width?: number }) {
  const tone = useTone();
  const ink = tint ?? tone.ink;
  return <Svg width={width} height={width} viewBox={size.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d={paths[name]} stroke={ink} strokeWidth={name === 'pause' ? size.heavyStroke : size.stroke}
      strokeLinecap="round" strokeLinejoin="round" fill={name === 'play' ? ink : 'none'} />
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
  return <Metrics.Provider value={metrics}><ToneContext.Provider value={tones[toneOf(j)]}>
    <View style={[s.page, metrics.sides]} onLayout={({ nativeEvent: { layout: { width, height } } }) => {
      if (width > 0 && height > 0 && (width !== metrics.width || height !== metrics.height)) metrics.setLayout({ width, height });
    }}>{children}</View>
  </ToneContext.Provider></Metrics.Provider>;
}

type Face = keyof typeof text;
function enlarged(face: Face): Face {
  switch (face) {
    case 'work': case 'title': case 'greeting': return 'axHeading';
    case 'number': case 'move': case 'moveShort': case 'cue': case 'cueShort': return 'axNumber';
    case 'body': case 'small': return 'axBody';
    case 'tab': case 'day': case 'wordmark': case 'timer': case 'clock': case 'axLabel': return face;
    default: return 'axStrong';
  }
}

type CopyProps = TextProps & { face?: Face; /** Supporting words. */ quiet?: boolean; /** Words that can be tapped, or that report a change. */ accent?: boolean };
export function Copy({ face = 'body', quiet, accent, style, ...props }: CopyProps) {
  const { magnify } = useHarbor();
  const tone = useTone();
  const font = text[magnify ? enlarged(face) : face];
  return <Text dynamicTypeRamp={font.ramp} {...props} style={[font.style, s.shrink, { color: accent ? tone.action : quiet ? tone.muted : tone.ink }, style]} />;
}

const web = Platform.OS === 'web';
/** Content dissolves before it meets a pinned bar. The page color changes, so on the web the content itself fades. */
export function Scroll({ children, safe = false, tight, testID }: { children: ReactNode; safe?: boolean; /** Made to fit, so no spare room at the end. */ tight?: boolean; testID?: string }) {
  const { top } = useHarbor();
  const [room, setRoom] = useState(0);
  const [length, setLength] = useState(0);
  return <ScrollView testID={testID} style={[s.fill, web && length > room + 1 && dissolve]}
    onLayout={({ nativeEvent: { layout } }) => setRoom(layout.height)} onContentSizeChange={(_, height) => setLength(height)}
    contentContainerStyle={[s.grow, !tight && s.clearance, safe && { paddingTop: top }]}
    keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="never"
    showsVerticalScrollIndicator={false}>{children}</ScrollView>;
}

/** Room for the status bar inside a scene that runs up to the top edge. */
export function Top() {
  return <View style={{ height: useHarbor().top }} />;
}

export function Edge() {
  const { field } = useTone();
  return web ? null : <Fade tint={field[1]} height={size.fade} />;
}

export function Footer({ children }: { children: ReactNode }) {
  const { bottom } = useHarbor();
  return <View style={[s.footer, { paddingBottom: bottom + size.bottomInset }]}>
    <Edge />
    {children}
  </View>;
}

type Action = { label: string; onPress(): void; reason?: string; hint?: string; testID?: string };
type ButtonProps = Action & { icon?: SymbolName; kind?: 'primary' | 'secondary' | 'link'; style?: StyleProp<ViewStyle> };

function PrimaryFeedback({ pressed }: { pressed: boolean }) {
  const { quiet } = useHarbor();
  const tone = useTone();
  const feedback = useAnimatedStyle(() => ({
    opacity: pressed ? 1 : quiet ? 0 : withTiming(0, { duration: motion.press, easing: Easing.bezier(...motion.out) }),
  }), [pressed, quiet]);
  return <Animated.View pointerEvents="none" style={[s.down, { backgroundColor: tone.pressed }, feedback]} />;
}

/** Saving usually takes a blink. Words about waiting only appear when it does not, so the page stays still. */
export function useSettled(reason?: string) {
  const [late, set] = useState(false);
  const brief = reason === WAITING;
  useEffect(() => {
    if (!brief) return set(false);
    const timer = setTimeout(() => set(true), motion.patience);
    return () => clearTimeout(timer);
  }, [brief]);
  return brief && !late ? undefined : reason;
}

export function Button({ label, icon, onPress, reason: blocked, kind = 'primary', style, testID, hint }: ButtonProps) {
  const id = useId();
  const tone = useTone();
  const reason = useSettled(blocked);
  const primary = kind === 'primary', link = kind === 'link';
  const tint = reason ? tone.muted : primary ? tone.onAction : tone.action;
  return <View style={style}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={blocked || hint}
      {...(reason && Platform.OS === 'web' ? { 'aria-describedby': id } : {})}
      testID={testID} accessibilityState={{ disabled: !!blocked }} disabled={!!blocked} onPress={() => { if (!blocked) onPress(); }}
      style={({ pressed }) => [link ? s.link : s.button, !link && { backgroundColor: primary && !reason ? tone.action : tone.surface }, pressed && !reason && !primary && s.press]}>
      {({ pressed }) => <>
        {primary && !reason && <PrimaryFeedback pressed={pressed} />}
        {icon && <Symbol name={icon} tint={tint} width={link ? size.small : size.icon} />}
        <Copy face={link ? 'detail' : 'action'} style={[s.center, { color: tint }]}>{label}</Copy>
      </>}
    </Pressable>
    {reason ? <Copy nativeID={id} face="small" quiet style={[s.center, s.after]}>{reason}</Copy> : null}
  </View>;
}

export function Round({ icon, label, reason, value, onPress, testID }: Action & { icon: SymbolName; value?: string }) {
  const tone = useTone();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason}
    accessibilityValue={value ? { text: value } : undefined}
    accessibilityState={{ disabled: !!reason }} disabled={!!reason} onPress={() => { if (!reason) onPress(); }}
    style={({ pressed }) => [s.circle, { backgroundColor: tone.surface }, pressed && !reason && s.press]}>
    <Symbol name={icon} tint={reason ? tone.muted : tone.ink} />
  </Pressable>;
}

export function Row({ label, icon, value, onPress, hint, testID }: Action & { value?: string; icon?: SymbolName }) {
  const tone = useTone();
  return <Pressable accessibilityLabel={label} accessibilityValue={value ? { text: value } : undefined}
    accessibilityRole="button" accessibilityHint={hint} testID={testID} onPress={onPress}
    style={({ pressed }) => [s.listRow, { borderTopColor: tone.line }, pressed && s.press]}>
    {icon ? <Symbol name={icon} /> : null}
    <View style={s.listTitle}>
      <Copy face="label">{label}</Copy>
      {value ? <Copy face="detail" quiet>{value}</Copy> : null}
    </View>
    <Symbol name="next" width={size.small} tint={tone.muted} />
  </Pressable>;
}

export function Brand({ children }: { children?: ReactNode }) {
  const tone = useTone();
  return <View style={s.brand}>
    <Copy face="wordmark" style={s.keep}>Form</Copy>
    {children ? <><View style={[s.brandRule, { backgroundColor: tone.border }]} />{children}</> : null}
  </View>;
}

export function waitReason({ data }: Journey): string | undefined {
  if (data.busy) return WAITING;
  if (data.locked) return 'Resolve the pending change before continuing.';
}
