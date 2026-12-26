// Text, buttons, help dots and the bottom sheet for Ready in a minute, plus the look (standard or easier to see).
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
  type PressableProps, type StyleProp, type TextProps, type ViewStyle,
} from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { clearColor, color, font, layout, motion, radius, space, stroke, target, type, type TypeRole } from './tokens';

/* ---------------- look ---------------- */

export type Look = Readonly<{
  easy: boolean;
  setEasy: (easy: boolean) => void;
  /** No travel: the system asked for less motion, or the easier look is on. */
  still: boolean;
  /** True when words are big enough that rows must stack. */
  large: boolean;
  forced: number | null;
  ink: string;
  inkSoft: string;
  cream: string;
  creamDeep: string;
  edge: string;
}>;
const LookContext = createContext<Look | null>(null);
const EASY_SCALE = 1.2;

export function LookProvider({ initialEasy = false, children }: { initialEasy?: boolean; children: ReactNode }) {
  const [easy, setEasy] = useState(initialEasy);
  const reduce = useReduceMotion();
  const forced = usePreviewTextScale();
  const { fontScale, width } = useWindowDimensions();
  const size = (forced ?? fontScale) * (easy ? EASY_SCALE : 1);
  // Rows stack for big words, and for slightly bigger ones on a narrow phone.
  const large = size >= 1.35 || width / size < layout.stackBelow;
  const look = useMemo<Look>(() => ({
    easy, setEasy, still: reduce || easy, forced, large,
    ink: easy ? clearColor.ink : color.ink, inkSoft: easy ? clearColor.inkSoft : color.inkSoft,
    cream: easy ? clearColor.cream : color.cream, creamDeep: easy ? clearColor.creamDeep : color.creamDeep,
    edge: easy ? clearColor.creamEdge : color.creamEdge,
  }), [easy, reduce, forced, large]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}
export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook needs LookProvider');
  return look;
}

/* ---------------- text ---------------- */

const DISPLAY: readonly TypeRole[] = ['wordmark', 'hero', 'title', 'question', 'sentence', 'sentenceSmall'];

export function T({ role = 'body', soft, tint, center, style, ...props }: Omit<TextProps, 'role'> & { role?: TypeRole; soft?: boolean; tint?: string; center?: boolean }) {
  const look = useLook();
  const display = DISPLAY.includes(role);
  const cap = display ? 1.4 : 2;
  const scale = Math.min(cap, (look.forced ?? 1) * (look.easy ? EASY_SCALE : 1));
  const base = type[role];
  return (
    <Text {...props} allowFontScaling={look.forced === null} maxFontSizeMultiplier={display ? 1.4 : undefined}
      style={[{ ...base, fontSize: base.fontSize * scale, lineHeight: base.lineHeight * scale, color: tint ?? (soft ? look.inkSoft : look.ink) },
        center && s.center, style]} />
  );
}

/* ---------------- pressing ---------------- */

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);
const bubble = { ...motion.bubble, reduceMotion: ReduceMotion.Never } as const;

/** Everything tappable gives under the thumb and springs back; the action itself runs at once. */
export function Tap({ style, children, ...props }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const { still } = useLook();
  const press = useSharedValue(1);
  const give = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  return (
    <AnimatedPressable {...props} style={[style, give]}
      onPressIn={() => { press.value = still ? 1 : withTiming(0.955, { duration: 70, reduceMotion: ReduceMotion.Never }); }}
      onPressOut={() => { press.value = still ? 1 : withSpring(1, bubble); }}>
      {children}
    </AnimatedPressable>
  );
}

export function MainButton({ label, onPress, testID, icon = 'arrow-right', disabled, hint }: {
  label: string; onPress: () => void; testID?: string; icon?: IconName; disabled?: boolean; hint?: string;
}) {
  const look = useLook();
  return (
    <Tap testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress} style={[s.main, { backgroundColor: look.easy ? look.ink : color.action }, disabled && s.mainOff]}>
      <T role="button" tint={color.onInk} style={s.shrink}>{label}</T>
      <View style={s.mainIcon}><Icon name={icon} size="notice" color={color.ink} /></View>
    </Tap>
  );
}

export function QuietButton({ label, onPress, testID, icon, filled, style }: {
  label: string; onPress: () => void; testID?: string; icon?: IconName; filled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const look = useLook();
  return (
    <Tap testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[s.quiet, filled && { backgroundColor: look.creamDeep }, look.easy && { borderWidth: stroke.thin, borderColor: look.edge }, style]}>
      {icon ? <Icon name={icon} size="notice" color={look.ink} /> : null}
      <T role="option" style={[s.shrink, !filled && s.underline]}>{label}</T>
    </Tap>
  );
}

export function RoundButton({ icon, label, onPress, testID, soft }: { icon: IconName; label: string; onPress: () => void; testID?: string; soft?: boolean }) {
  const look = useLook();
  return (
    <Tap testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[s.round, { backgroundColor: soft ? look.creamDeep : look.cream }, look.easy && { borderWidth: stroke.thin, borderColor: look.edge }]}>
      <Icon name={icon} size="nav" color={look.ink} />
    </Tap>
  );
}

/* ---------------- arriving ---------------- */

/** Rises like a bubble and settles. Content is readable from the first frame; only its place moves. */
export function Rise({ children, order = 0, style, from = space.s24, replay }: {
  children: ReactNode; order?: number; style?: StyleProp<ViewStyle>; from?: number; replay?: unknown;
}) {
  const { still } = useLook();
  const y = useSharedValue(still ? 0 : 1);
  useEffect(() => {
    if (still) { y.value = 0; return; }
    y.value = 1;
    // Later items start lower and are a little looser, so a group arrives as a scatter and not as a block.
    y.value = withSpring(0, { ...bubble, stiffness: motion.bubble.stiffness - Math.min(order, 6) * 24 });
  }, [replay, still, order, y]);
  const drift = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * (from + order * space.s8) }, { scale: 1 - Math.abs(y.value) * 0.05 }] }));
  return <Reanimated.View style={[style, drift]}>{children}</Reanimated.View>;
}

/** A small squash whenever `when` changes: "yes, that landed". */
export function Pop({ when, children, style, amount = 0.12 }: { when: unknown; children: ReactNode; style?: StyleProp<ViewStyle>; amount?: number }) {
  const { still } = useLook();
  const v = useSharedValue(0);
  const [first] = useState(() => when);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!seen && Object.is(first, when)) return;
    setSeen(true);
    if (still) return;
    v.value = 1;
    v.value = withSpring(0, bubble);
  }, [when, first, seen, still, v]);
  const squash = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + v.value * amount }, { scaleY: 1 - v.value * amount * 0.6 }] }));
  return <Reanimated.View style={[style, squash]}>{children}</Reanimated.View>;
}

/* ---------------- help and sheets ---------------- */

export type Explain = Readonly<{ title: string; body: readonly string[]; source?: string }>;

/** The small filled question mark. Its picture is 26 pt; its target is 48. */
export function HelpDot({ topic, onOpen, tint }: { topic: Explain; onOpen: (topic: Explain) => void; tint?: string }) {
  const look = useLook();
  return (
    <Tap accessibilityRole="button" accessibilityLabel={topic.title} accessibilityHint="Opens a short explanation" onPress={() => onOpen(topic)} style={s.help}
      testID="minute-help">
      <View style={[s.helpDot, { backgroundColor: tint ?? (look.easy ? look.ink : color.action) }]}>
        <Text allowFontScaling={false} style={s.helpMark}>?</Text>
      </View>
    </Tap>
  );
}

export function Sheet({ title, onClose, children, footer, testID }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testID?: string }) {
  const look = useLook();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(look.still ? 0 : 1);
  useEffect(() => { y.value = look.still ? 0 : withSpring(0, { ...motion.settle, reduceMotion: ReduceMotion.Never }); }, [look.still, y]);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (e: { key: string }) => { if (e.key === 'Escape') onClose(); };
    globalThis.addEventListener?.('keydown', onKey as never);
    return () => globalThis.removeEventListener?.('keydown', onKey as never);
  }, [onClose]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * Math.min(height, 420) }] }));
  const scrim = useAnimatedStyle(() => ({ opacity: 1 - y.value }));
  return (
    <View style={s.layer} testID={testID} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.shade }, scrim]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.scrim} />
      <Reanimated.View style={[s.sheet, { backgroundColor: look.cream, paddingBottom: insets.bottom + space.s16 }, rise]}>
        <View style={s.sheetHead}>
          <T role="title" accessibilityRole="header" style={s.flex}>{title}</T>
          <RoundButton icon="x" label="Close" onPress={onClose} soft testID="minute-sheet-close" />
        </View>
        <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>{children}</ScrollView>
        {footer ? <View style={s.sheetFoot}>{footer}</View> : null}
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  underline: { textDecorationLine: 'underline' },
  main: {
    minHeight: layout.button, borderRadius: radius.pill, paddingLeft: space.s28, paddingRight: space.s10, paddingVertical: space.s8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12,
  },
  mainOff: { opacity: motion.settle.mass / 2 },
  mainIcon: { width: layout.face + space.s2, height: layout.face + space.s2, borderRadius: radius.pill, backgroundColor: color.sky[0][0], alignItems: 'center', justifyContent: 'center' },
  quiet: { minHeight: target.min, borderRadius: radius.pill, paddingHorizontal: space.s20, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  round: { width: target.min, height: target.min, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  help: { width: target.min, height: target.min, alignItems: 'center', justifyContent: 'center' },
  helpDot: { width: layout.helpDot, height: layout.helpDot, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  helpMark: { fontFamily: font.display, fontSize: type.body.fontSize, lineHeight: type.small.lineHeight, color: color.white },
  layer: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: { flex: 1 },
  sheet: { maxHeight: layout.sheetMax, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: space.s20 },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, paddingHorizontal: space.s24 },
  sheetScroll: { flexShrink: 1 },
  sheetBody: { paddingHorizontal: space.s24, paddingTop: space.s12, paddingBottom: space.s16, gap: space.s14 },
  sheetFoot: { paddingHorizontal: space.s20, paddingTop: space.s8, gap: space.s6 },
});
