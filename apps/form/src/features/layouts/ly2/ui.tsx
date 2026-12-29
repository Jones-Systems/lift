// The few pieces every version uses: words that follow the reader's text size, things to press, a gentle arrival, and the page on seeing someone.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { SEE, type Action, type State } from './model';
import type { Skin } from './skin';

export type Room = Readonly<{ skin: Skin; state: State; act: (a: Action) => void; calm: boolean; /** How much larger than usual the reader wants text. */ scale: number; tall: number; wide: number; /** A short phone. */ small: boolean; top: number; bottom: number }>;
export const RoomContext = createContext<Room | null>(null);
export function useRoom(): Room { const r = useContext(RoomContext); if (!r) throw new Error('This belongs inside a version'); return r; }
/** Another dress for part of a screen, such as a full-screen color. */
export function Dress({ skin, children }: { skin: Skin; children: ReactNode }) { return <RoomContext.Provider value={{ ...useRoom(), skin }}>{children}</RoomContext.Provider>; }

type Kind = 'huge' | 'title' | 'head' | 'lead' | 'read' | 'body' | 'label' | 'small' | 'italic';
/** Size, line height and the most it grows. Reading text always grows all the way. */
const KINDS: Record<Kind, readonly [size: number, line: number, most: number, face: 'title' | 'italic' | 'read' | 'text' | 'strong']> = {
  huge: [44, 48, 1.35, 'title'], title: [31, 37, 1.5, 'title'], head: [24, 30, 1.7, 'title'], lead: [21, 30, 2.4, 'read'], read: [19, 29, 2.4, 'read'], italic: [20, 27, 1.9, 'italic'],
  body: [18, 26, 2.4, 'text'], label: [18, 23, 2.4, 'strong'], small: [16, 22, 2.4, 'text'],
};
export type TProps = TextProps & { k?: Kind; color?: string; /** Overrides the size; the line height follows. */ size?: number; most?: number; center?: boolean; style?: StyleProp<TextStyle> };
export function T({ k = 'body', color, size, most, center, style, ...rest }: TProps) {
  const { skin, scale } = useRoom(), [s, l, m, face] = KINDS[k], by = Math.min(scale, most ?? m), px = (size ?? s) * by;
  return <Text allowFontScaling={false} {...rest} style={[{ fontFamily: skin[face], fontSize: px, lineHeight: Math.round(px * l / s), color: color ?? skin.ink, letterSpacing: k === 'huge' ? -0.6 : k === 'title' ? -0.3 : 0, textAlign: center ? 'center' : undefined }, style]} />;
}
export const H = (p: TProps) => <T k="title" accessibilityRole="header" {...p} />;

export function Press({ onPress, label, children, style, on, testID, role = 'button', hint, disabled }: { onPress: () => void; label?: string; children: ReactNode; style?: StyleProp<ViewStyle>; on?: boolean; testID?: string; role?: 'button' | 'radio' | 'checkbox' | 'tab' | 'link'; hint?: string; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected: role === 'tab' ? on : undefined, checked: role === 'radio' || role === 'checkbox' ? !!on : undefined, disabled }} disabled={disabled} testID={testID} onPress={onPress}
      style={({ pressed }) => [p.press, style, pressed && p.down]}>{children}</Pressable>
  );
}
/** The one main thing to do on a screen: the app's own button, which sinks into its lower edge. */
export function Main({ label, onPress, testID, style, disabled }: { label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const { skin } = useRoom();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} testID={testID ?? 'ly2-main'} disabled={disabled} onPress={onPress} style={[{ opacity: disabled ? 0.45 : 1 }, style]}>
      {({ pressed }) => <View style={[p.lip, { backgroundColor: skin.lip }]}><View style={[p.face, { backgroundColor: skin.deep }, pressed && p.sunk]}><T k="label" size={19} most={1.6} center color={skin.onDeep}>{label}</T></View></View>}
    </Pressable>
  );
}
/** Something smaller to do, as words. */
export function Quiet({ label, onPress, testID, style, a11y, color, center }: { label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; a11y?: string; color?: string; center?: boolean }) {
  const { skin } = useRoom();
  return <Press onPress={onPress} testID={testID} label={a11y ?? label} style={[p.quiet, center && p.mid, style]}><T k="label" size={17} most={1.7} color={color ?? skin.link} center={center}>{label}</T></Press>;
}
/** What just changed, with the way back beside it. Shows only where the change happened. */
export function Undo({ where, style }: { where: string | readonly string[]; style?: StyleProp<ViewStyle> }) {
  const { state, act, skin } = useRoom(), u = state.undo;
  if (!u || !(typeof where === 'string' ? where === u.where || where === '*' : where.includes(u.where))) return null;
  return (
    <View style={[p.undo, style]} accessibilityLiveRegion="polite">
      <T k="small" color={skin.soft} style={p.shrink}>{u.said}.</T>
      <Quiet label="Undo" onPress={() => act({ type: 'undo' })} testID="ly2-undo" />
    </View>
  );
}

/** Comes in once with a short, small rise when `id` changes, then holds still. */
export function Arrive({ id, children, style, from = 10, delay = 0 }: { id: string | number; children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; delay?: number }) {
  const { calm } = useRoom(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { v.setValue(1); return undefined; }
    v.setValue(0);
    const run = Animated.timing(v, { toValue: 1, duration: 520, delay, easing: Easing.bezier(0.2, 0.7, 0.2, 1), useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [id, calm, v, delay]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}
/** A color that changes slowly from one room to the next. */
export function Wash({ color, children, style }: { color: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useRoom(), v = useRef(new Animated.Value(1)).current, was = useRef(color), now = useRef(color);
  if (now.current !== color) { was.current = now.current; now.current = color; v.setValue(calm ? 1 : 0); }
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: calm ? 0 : 700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(); }, [color, calm, v]);
  return <Animated.View style={[style, { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [was.current, color] }) }]}>{children}</Animated.View>;
}

/** The quiet way to the page below, there on every screen. */
export function SeeLink({ style, center, label = SEE.title }: { style?: StyleProp<ViewStyle>; center?: boolean; label?: string }) { const { act } = useRoom(); return <Quiet label={label} onPress={() => act({ type: 'see', open: true })} testID="ly2-see" style={style} center={center} />; }
/** When this is not the right tool. It covers the screen, and closing it leaves everything as it was. */
export function SeeSomeone() {
  const { skin, state, act, top, bottom } = useRoom();
  if (!state.seen) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: skin.page, zIndex: 20 }]} accessibilityViewIsModal testID="ly2-see-page">
      <ScrollView style={{ marginTop: top + 8 }} contentContainerStyle={{ padding: 26, paddingTop: 28, gap: 18, paddingBottom: 24 }}>
        <Arrive id="see" style={p.gap}>
          <H>{SEE.title}</H>
          <T k="lead">{SEE.lead}</T>
          <View style={p.points}>{SEE.points.map((x) => <T key={x} k="body" style={p.point}>{x[0].toUpperCase() + x.slice(1)}.</T>)}</View>
          <T k="label" style={{ lineHeight: undefined }}>{SEE.now}</T>
        </Arrive>
      </ScrollView>
      <View style={{ paddingHorizontal: 26, paddingBottom: bottom + 18, paddingTop: 8 }}><Main label="Back to where I was" onPress={() => act({ type: 'see', open: false })} testID="ly2-see-close" /></View>
    </View>
  );
}

export const p = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row' }, mid: { alignItems: 'center', alignSelf: 'center' }, shrink: { flexShrink: 1 }, gap: { gap: 18 },
  press: { minHeight: 44, justifyContent: 'center' }, down: { opacity: 0.62 },
  lip: { borderRadius: 30, paddingBottom: 5 }, face: { minHeight: 56, borderRadius: 30, paddingHorizontal: 20, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' }, sunk: { transform: [{ translateY: 5 }] },
  quiet: { minHeight: 48, minWidth: 48, maxWidth: '100%', paddingVertical: 8 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' }, points: { gap: 12 }, point: { paddingLeft: 18 },
});
