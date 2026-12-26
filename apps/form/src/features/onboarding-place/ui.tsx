// The flow's own words, buttons, pebbles, question marks and rising floor. Everything takes its colour from the
// hour of the day; nothing here knows about steps.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Reanimated, { ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { haptic } from '../shared/motion';
import { pebbles, s } from './layout.tokens';
import { groundOf, type Palette } from './paletteTokens';
import type { Place } from './model';
import { motion as M, textScale as T, type as TYPE, type TypeRole } from './tokens';

export type Mood = { p: Palette; place: Place | null; calm: boolean; big: boolean; short: boolean };
export const MoodContext = createContext<Mood | null>(null);
export function useMood(): Mood {
  const mood = useContext(MoodContext);
  if (!mood) throw new Error('useMood needs a MoodContext');
  return mood;
}

export type Ink = 'sky' | 'skySoft' | 'ground' | 'groundSoft' | 'lit' | 'action';
export function inkOf(p: Palette, ink: Ink): string {
  return { sky: p.ink, skySoft: p.inkSoft, ground: p.onGround, groundSoft: p.onGroundSoft, lit: p.onLit, action: p.onAction }[ink];
}

/** True when words are large enough that rows should stack. */
export function useBigText(): boolean {
  const forced = usePreviewTextScale();
  const { fontScale } = useWindowDimensions();
  return (forced ?? fontScale) >= T.bigFrom;
}

export function Words({ role = 'lead', ink = 'ground', color, style, ...rest }: Omit<TextProps, 'role'> & { role?: TypeRole; ink?: Ink; color?: string }) {
  const { p, short } = useMood();
  const forced = usePreviewTextScale();
  const spec = TYPE[role];
  const shown = role === 'hero' || role === 'title' || role === 'number';
  const cap = shown ? T.displayCap : T.bodyCap;
  const scale = Math.min(forced ?? 1, cap) * (p.look === 'clear' ? (shown ? T.clearDisplay : T.clearBody) : 1) * (short && shown ? T.shortDisplay : 1);
  return (
    <Text allowFontScaling={forced === null} maxFontSizeMultiplier={cap} {...rest}
      style={[spec, { fontSize: spec.fontSize * scale, lineHeight: spec.lineHeight * scale, color: color ?? inkOf(p, ink) }, style]} />
  );
}

export function PrimaryButton({ label, icon = 'arrow-right', disabled, onPress, testID }: {
  label: string; icon?: IconName | null; disabled?: boolean; onPress: () => void; testID?: string;
}) {
  const { p } = useMood();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, disabled ? [s.waiting, { borderColor: p.onGroundSoft }] : { backgroundColor: p.action }, pressed && s.pressed]}>
      <Words role="button" ink={disabled ? 'groundSoft' : 'action'} style={s.textCenter}>{label}</Words>
      {icon && !disabled ? <Icon name={icon} size="inline" color={p.onAction} /> : null}
    </Pressable>
  );
}

export function QuietButton({ label, icon, onPress, testID, ink = 'ground' }: { label: string; icon?: IconName; onPress: () => void; testID?: string; ink?: Ink }) {
  const { p } = useMood();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.quiet, pressed && s.pressed]}>
      {icon ? <Icon name={icon} size="inline" color={inkOf(p, ink)} /> : null}
      <Words role="strong" ink={ink} style={s.textCenter}>{label}</Words>
    </Pressable>
  );
}

/** A small filled question mark; `label` adds words beside it. */
export function InfoButton({ about, label, onPress, ink = 'sky', testID }: { about: string; label?: string; onPress: () => void; ink?: Ink; testID?: string }) {
  const { p } = useMood();
  const tint = inkOf(p, ink);
  const on = ink === 'sky' ? (p.lamp > 0.5 ? p.skyTop : p.wallLight) : groundOf(p, null);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={about} onPress={onPress} style={({ pressed }) => [s.infoTap, pressed && s.pressed]}>
      <View style={[s.info, { backgroundColor: tint }]}><Words role="smallStrong" color={on}>?</Words></View>
      {label ? <Words role="smallStrong" ink={ink}>{label}</Words> : null}
    </Pressable>
  );
}

/** A choice. It lights up when chosen, with a soft nudge like a stone settling. */
export function Pebble({ on, onPress, label, shape = 0, multi, style, children, testID, role }: {
  on: boolean; onPress: () => void; label: string; shape?: number; multi?: boolean; style?: StyleProp<ViewStyle>;
  children: (ink: Ink) => ReactNode; testID?: string; role?: 'radio' | 'checkbox';
}) {
  const { p, calm } = useMood();
  const settle = useSharedValue(1);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: settle.value }] }));
  const press = () => {
    haptic('selection');
    if (!calm) {
      settle.value = withSequence(
        withTiming(M.pressTo, { duration: M.press, reduceMotion: ReduceMotion.Never }),
        withSpring(1, { ...M.settle, reduceMotion: ReduceMotion.Never }),
      );
    }
    onPress();
  };
  return (
    <Reanimated.View style={[style && flexOf(style), moved]}>
      <Pressable testID={testID} accessibilityRole={role ?? (multi ? 'checkbox' : 'radio')} accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={press}
        style={[style, pebbles[shape % pebbles.length], { backgroundColor: on ? p.lit : p.pebble, borderColor: on ? p.lit : p.look === 'clear' ? p.pebbleEdge : p.pebble }]}>
        {children(on ? 'lit' : 'ground')}
      </Pressable>
    </Reanimated.View>
  );
}
function flexOf(style: StyleProp<ViewStyle>): ViewStyle | null {
  const flat = Array.isArray(style) ? Object.assign({}, ...style.filter(Boolean)) : style;
  return (flat as ViewStyle | undefined)?.flex ? s.fill : null;
}

export function Tick({ on, ghost }: { on: boolean; ghost?: boolean }) {
  const { p } = useMood();
  if (!on) return ghost ? <View style={s.tick} /> : null;
  // In the clear look the chosen stone is dark, so its tick is light.
  const solid = p.look === 'clear';
  return <View style={[s.tick, { backgroundColor: solid ? p.onLit : p.action }]}><Icon name="check" size="status" color={solid ? p.lit : p.onAction} /></View>;
}

/** Detail on demand: the floor itself rises, in the floor's own colour. */
export function RisingFloor({ title, onClose, children, footer, testID }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testID?: string }) {
  const { p, place, calm } = useMood();
  const { height } = useWindowDimensions();
  const [full, setFull] = useState(false);
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = calm ? withTiming(1, { duration: M.calm, reduceMotion: ReduceMotion.Never }) : withSpring(1, { ...M.rise, reduceMotion: ReduceMotion.Never });
    setFull(true);
  }, [calm, up]);
  const close = () => {
    up.value = withTiming(0, { duration: calm ? M.calm : M.sink, reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(onClose)(); });
  };
  const floor = useAnimatedStyle(() => (calm ? { opacity: up.value } : { transform: [{ translateY: (1 - up.value) * height }] }));
  const veil = useAnimatedStyle(() => ({ opacity: up.value }));
  return (
    <View style={s.sheetLayer} testID={testID} accessibilityViewIsModal pointerEvents={full ? 'auto' : 'none'}>
      <Reanimated.View style={[s.cover, veil]}><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={close} style={[s.scrim, { backgroundColor: p.shadow }]} /></Reanimated.View>
      <Reanimated.View style={[s.sheet, s.column, { backgroundColor: groundOf(p, place) }, floor]}>
        <View style={s.sheetHead}>
          <Words role="title" accessibilityRole="header" style={s.fill}>{title}</Words>
          <Pressable testID={testID ? `${testID}-close` : undefined} accessibilityRole="button" accessibilityLabel="Close" onPress={close}
            style={[s.round, { backgroundColor: p.pebble }]}><Icon name="x" size="inline" color={p.onGround} /></Pressable>
        </View>
        <ScrollView contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>{children}</ScrollView>
        {footer ? <View style={s.sheetFoot}><Fade color={groundOf(p, place)} />{footer}</View> : null}
      </Reanimated.View>
    </View>
  );
}

export function Bullets({ items, ink = 'ground' }: { items: readonly string[]; ink?: Ink }) {
  const { p } = useMood();
  return (
    <View style={s.stack}>
      {items.map((item) => (
        <View key={item} style={s.bullet}><View style={[s.bulletDot, { backgroundColor: p.coral }]} /><Words ink={ink} style={s.fill}>{item}</Words></View>
      ))}
    </View>
  );
}

/** Softens the edge where words scroll out of view above the way on. */
export function Fade({ color, below }: { color: string; below?: boolean }) {
  const id = `fade${below ? 'b' : 'a'}${color.slice(1)}`;
  return (
    <View style={[s.fade, below && s.fadeBelow]} pointerEvents="none">
      <Svg width="100%" height="100%"><Defs><LinearGradient id={id} x1={0} y1={below ? 1 : 0} x2={0} y2={below ? 0 : 1}><Stop offset={0} stopColor={color} stopOpacity={0} /><Stop offset={1} stopColor={color} stopOpacity={1} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    </View>
  );
}
