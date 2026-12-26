// Text, buttons, help dots and the bottom sheet for Ready in a minute, plus the look (standard or easier to see).
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
  type PressableProps, type StyleProp, type TextProps, type ViewStyle,
} from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { entries, entry, rise, type Entry, sinkMs, unfoldMs } from './flowtokens';
import { clearColor, color, font, layout, motion, radius, space, stroke, target, type, type TypeRole } from './tokens';

/* ---------------- look ---------------- */

export type Look = Readonly<{
  easy: boolean;
  setEasy: (easy: boolean) => void;
  /** No travel: the system asked for less motion, or the easier look is on. */
  still: boolean;
  /** True when words are big enough that rows must stack. */
  large: boolean;
  /** How much bigger words are than the drawing: 1 is the standard size. */
  size: number;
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
    easy, setEasy, still: reduce || easy, forced, large, size,
    ink: easy ? clearColor.ink : color.ink, inkSoft: easy ? clearColor.inkSoft : color.inkSoft,
    cream: easy ? clearColor.cream : color.cream, creamDeep: easy ? clearColor.creamDeep : color.creamDeep,
    edge: easy ? clearColor.creamEdge : color.creamEdge,
  }), [easy, reduce, forced, large, size]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}
export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('useLook needs LookProvider');
  return look;
}

/* ---------------- text ---------------- */

const DISPLAY: readonly TypeRole[] = ['wordmark', 'hero', 'title', 'question', 'sentence', 'sentenceSmall'];

export function T({ role = 'body', soft, tint, center, most, style, ...props }: Omit<TextProps, 'role'> & {
  role?: TypeRole; soft?: boolean; tint?: string; center?: boolean;
  /** The largest this may grow, for the few words in a bar that has to stay one row. */
  most?: number;
}) {
  const look = useLook();
  const display = DISPLAY.includes(role);
  const cap = most ?? (display ? 1.4 : 2);
  const scale = Math.min(cap, (look.forced ?? 1) * (look.easy ? EASY_SCALE : 1));
  const base = type[role];
  return (
    <Text {...props} allowFontScaling={look.forced === null} maxFontSizeMultiplier={most ?? (display ? 1.4 : undefined)}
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
      disabled={disabled} onPress={onPress} style={[s.main, { backgroundColor: look.easy ? look.ink : color.action }, disabled && { backgroundColor: look.creamDeep }]}>
      <T role="button" tint={disabled ? look.ink : color.onInk} style={s.shrink}>{label}</T>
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
      style={[s.quiet, filled && { backgroundColor: look.creamDeep }, look.easy && { borderWidth: stroke.thin, borderColor: look.edge }, style, look.easy && s.quietEasy]}>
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

/** 0 to 1 once this item's turn has come. Later items travel faster, so a long row rests as soon as a short one. */
export function useArrival(order: number, replay: unknown, lateMs = 0, ms: number = rise.ms) {
  const { still } = useLook();
  const at = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) { at.value = 1; return undefined; }
    const wait = lateMs + Math.min(order * rise.apartMs, rise.lastMs);
    at.value = 0;
    at.value = withDelay(wait, withTiming(1, { duration: Math.min(ms, rise.settledMs - wait), easing: Easing.linear, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    return () => cancelAnimation(at);
  }, [replay, still, order, lateMs, ms, at]);
  return at;
}

/**
 * One bubble coming up: from its own depth, at its own moment, a hair past its place once, then at rest. What is inside
 * can be read and tapped from the first frame; only its place and size move.
 */
export function Bubble({ children, order = 0, depth, swell = rise.swell, style, replay }: {
  children: ReactNode; order?: number; depth: number; swell?: number; style?: StyleProp<ViewStyle>; replay?: unknown;
}) {
  const at = useArrival(order, replay);
  const drift = useAnimatedStyle(() => {
    // After a slow frame a timing can report a moment before its own start, so it is held at 0.
    const t = Math.max(0, at.value);
    if (t >= 1) return { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
    return {
      opacity: rise.faint + (1 - rise.faint) * Math.min(1, t * 4),
      transform: [{ translateY: depth * soft(t) }, { scale: 1 - swell * soft(t) }],
    };
  });
  return <Reanimated.View style={[style, drift]}>{children}</Reanimated.View>;
}

/** From 1 to 0 with a single, small dip below it on the way. */
function soft(t: number) {
  'worklet';
  return Math.exp(-2.3 * t) * Math.cos(4.7 * t) * (1 - t * t * t);
}

/** A whole block coming up: the same rise, heavier. `order` starts it later and lower than the block above. */
export function Rise({ children, order = 0, style, from = space.s24, replay }: {
  children: ReactNode; order?: number; style?: StyleProp<ViewStyle>; from?: number; replay?: unknown;
}) {
  return <Bubble order={order} depth={from + Math.min(order, 5) * space.s6} swell={rise.block} style={style} replay={replay}>{children}</Bubble>;
}

/** A picture with its own way of turning up, and one soft swell when `picked` turns true. */
export function Lively({ way, order = 0, picked, children, style }: { way: keyof typeof entries; order?: number; picked?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const { pivot, y, turn, wide, tall, pick }: Entry = entries[way];
  const at = useArrival(order, null, entry.lateMs, entry.ms);
  const go = useSharedValue(1);
  const was = useRef(!!picked);
  useEffect(() => {
    if (was.current === !!picked) return;
    was.current = !!picked;
    if (!picked || still) { go.value = 1; return; }
    go.value = 0;
    go.value = withTiming(1, { duration: entry.pickMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
  }, [picked, still, go]);
  const move = useAnimatedStyle(() => {
    const t = Math.max(0, at.value), p = Math.max(0, go.value);
    const come = t >= 1 ? 0 : soft(t);
    // Up once and back, quicker up than down.
    const grown = p >= 1 ? 0 : pick * Math.sin(Math.PI * Math.sqrt(p));
    return { transform: [{ translateY: y * come }, { rotate: `${turn * come}deg` }, { scaleX: 1 + wide * come + Math.min(grown, rise.landed) }, { scaleY: 1 + tall * come + grown }] };
  });
  return <Reanimated.View style={[style, { transformOrigin: pivot }, move]}>{children}</Reanimated.View>;
}

/** A small swell whenever `when` changes: "yes, that landed". */
export function Pop({ when, children, style, amount = rise.landed }: { when: unknown; children: ReactNode; style?: StyleProp<ViewStyle>; amount?: number }) {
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
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1 + v.value * amount }] }));
  return <Reanimated.View style={[style, swell]}>{children}</Reanimated.View>;
}

/** Big words reach down over the hills, so they get some morning mist behind them. */
export function Mist({ children }: { children: ReactNode }) {
  const look = useLook();
  return <View style={look.large && !look.easy ? s.mist : undefined}>{children}</View>;
}

/** A picture growing from the size it had in the list to the size it has when open. */
export function Unfold({ from, to, children, style }: { from: number; to: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const at = useSharedValue(still ? 1 : 0);
  useEffect(() => { at.value = still ? 1 : withTiming(1, { duration: unfoldMs, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }); }, [still, at]);
  const frame = useAnimatedStyle(() => ({ height: from + (to - from) * Math.max(0, at.value) }));
  const inside = useAnimatedStyle(() => ({ transform: [{ scale: from / to + (1 - from / to) * Math.max(0, at.value) }] }));
  return <Reanimated.View style={[style, frame]}><Reanimated.View style={[s.fromTop, inside]}>{children}</Reanimated.View></Reanimated.View>;
}

/** Holds a tray at the bottom of the screen. When `gone`, it sinks out of the way of whatever is already back beneath it. */
export function Sink({ gone, onGone, children }: { gone: boolean; onGone: () => void; children: ReactNode }) {
  const { still } = useLook();
  const at = useSharedValue(0);
  const tall = useRef(0);
  const end = useRef(onGone);
  useEffect(() => { end.current = onGone; });
  useEffect(() => {
    if (!gone) { at.value = 0; return undefined; }
    if (still) { end.current(); return undefined; }
    at.value = withTiming(tall.current, { duration: sinkMs, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never });
    const timer = setTimeout(() => end.current(), sinkMs);
    return () => { clearTimeout(timer); cancelAnimation(at); };
  }, [gone, still, at]);
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: at.value }] }));
  return <Reanimated.View pointerEvents={gone ? 'none' : 'auto'} onLayout={(e) => { tall.current = e.nativeEvent.layout.height; }} style={[gone && s.sinking, sink]}>{children}</Reanimated.View>;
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
        {/* Very big words: the buttons scroll with the rest, so they never crowd out what they are about. */}
        <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>{children}{footer && look.large ? footer : null}</ScrollView>
        {footer && !look.large ? <View style={s.sheetFoot}>{footer}</View> : null}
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
  mainIcon: { width: layout.face + space.s2, height: layout.face + space.s2, borderRadius: radius.pill, backgroundColor: color.sky[0][0], alignItems: 'center', justifyContent: 'center' },
  quiet: { maxWidth: '100%', minHeight: target.min, borderRadius: radius.pill, paddingHorizontal: space.s20, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  // The outline needs air around the words, whatever the caller trimmed for the bare version.
  quietEasy: { paddingHorizontal: space.s16 },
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
  mist: { backgroundColor: color.mist, borderRadius: radius.tile, marginHorizontal: -space.s8, paddingHorizontal: space.s8, paddingBottom: space.s4 },
  fromTop: { transformOrigin: 'top' },
  sinking: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetFoot: { paddingHorizontal: space.s20, paddingTop: space.s8, gap: space.s6 },
});
