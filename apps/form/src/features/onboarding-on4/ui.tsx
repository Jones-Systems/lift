// ON4 building blocks: text that scales, the round plum button, soft pills, the filled question mark and its sheet.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { action, easy, edge, ink, inkSoft, round, shadow, size, sp, state, type, white, type Role } from './tokens';

export type Ui = Readonly<{ easier: boolean; reduce: boolean; large: boolean; scale: number; ink: string; action: string; soft: string; width: number; height: number; short: boolean; /** Space the device keeps for itself above and below. */ safe: number }>;
const UiContext = createContext<Ui | null>(null);

export function UiProvider({ easier, width, height, children }: { easier: boolean; width: number; height: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const preview = usePreviewTextScale();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const safe = insets.top + insets.bottom;
  const value = useMemo<Ui>(() => {
    const scale = (preview ?? Math.max(1, fontScale || 1)) * (easier ? easy.scale : 1);
    return { easier, reduce, scale, large: scale >= 1.35, ink: easier ? easy.ink : ink, action: easier ? easy.action : action, soft: easier ? easy.inkSoft : inkSoft, width, height, short: height < 700, safe };
  }, [easier, reduce, preview, fontScale, width, height, safe]);
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}
export function useUi(): Ui {
  const ui = useContext(UiContext);
  if (!ui) throw new Error('ON4 pieces need UiProvider');
  return ui;
}

export type TxtProps = Omit<TextProps, 'role'> & { role?: Role; tone?: 'ink' | 'soft' | 'white' | 'good' | 'care'; align?: TextStyle['textAlign'] };
/** All text. Scales with the person's setting; big display roles stop growing before words break. */
export function Txt({ role = 'body', tone = 'ink', align, style, ...rest }: TxtProps) {
  const ui = useUi();
  const [fs, lh, family, spacing, cap] = type[role];
  const k = Math.min(cap, ui.scale) * (role === 'hero' && ui.width < 350 ? 0.8 : role === 'title' && ui.width < 350 ? 0.88 : 1);
  const color = { ink: ui.ink, soft: ui.soft, white, good: state.good, care: state.care }[tone];
  return <Text allowFontScaling={false} {...rest} style={[{ fontFamily: family, fontSize: fs * k, lineHeight: lh * k, letterSpacing: spacing, color, textAlign: align }, style]} />;
}

type Press = { onPress: () => void; testID?: string; label: string; hint?: string; style?: StyleProp<ViewStyle>; children: ReactNode; role?: 'button' | 'radio' | 'checkbox' | 'switch'; on?: boolean; disabled?: boolean };
/** Every tap squashes a little and springs back. The action itself never waits for it. */
export function Tap({ onPress, testID, label, hint, style, children, role = 'button', on, disabled }: Press) {
  const { reduce } = useUi();
  const press = useSharedValue(0);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - press.value * 0.03 }, { scaleY: 1 - press.value * 0.06 }] }));
  const checkable = role === 'radio' || role === 'checkbox' || role === 'switch';
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled}
      accessibilityState={checkable ? { checked: !!on, disabled } : { disabled }} onPress={onPress}
      onPressIn={() => { if (!reduce) press.value = withTiming(1, { duration: 70, reduceMotion: ReduceMotion.Never }); }}
      onPressOut={() => { if (!reduce) press.value = withSpring(0, { stiffness: 420, damping: 13, mass: 1, reduceMotion: ReduceMotion.Never }); }}>
      <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>
    </Pressable>
  );
}

export function Button({ label, onPress, icon, kind = 'solid', testID, disabled, style }: { label: string; onPress: () => void; icon?: IconName; kind?: 'solid' | 'soft' | 'quiet'; testID?: string; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const ui = useUi();
  const solid = kind === 'solid';
  return (
    <Tap label={label} onPress={onPress} testID={testID} disabled={disabled}
      style={[s.button, kind === 'quiet' && s.quiet, { backgroundColor: solid ? ui.action : kind === 'soft' ? white : state.clear, borderColor: kind === 'soft' ? ui.ink : state.clear, borderWidth: kind === 'soft' ? (ui.easier ? easy.edge : edge.thin) : 0 }, solid && s.low, style]}>
      <Txt role={kind === 'quiet' ? 'strong' : 'button'} tone={solid ? 'white' : 'ink'} align="center" style={[s.shrink, kind === 'quiet' && s.underline]}>{label}</Txt>
      {icon ? <Icon name={icon} size={22} color={solid ? white : ui.ink} /> : null}
    </Tap>
  );
}

export function Pill({ label, on, onPress, testID, role = 'checkbox', color, icon, style }: { label: string; on: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox'; color?: string; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const ui = useUi();
  return (
    <Tap role={role} on={on} label={label} onPress={onPress} testID={testID}
      style={[s.pill, { backgroundColor: on ? ui.action : color ?? white, borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : on ? edge.thin : 0 }, style]}>
      {on ? <Icon name="check" size={18} color={white} /> : icon ? <Icon name={icon} size={18} color={ui.ink} /> : null}
      <Txt role="strong" tone={on ? 'white' : 'ink'} align="center" style={s.shrink}>{label}</Txt>
    </Tap>
  );
}

/* ---------------- small filled question mark, and the sheet it opens ---------------- */

export type Help = { title: string; body: ReactNode; testID?: string };
const SheetContext = createContext<(help: Help | null) => void>(() => undefined);
export const useSheet = () => useContext(SheetContext);

export function SheetHost({ children }: { children: ReactNode }) {
  const [help, setHelp] = useState<Help | null>(null);
  return (
    <SheetContext.Provider value={setHelp}>
      {children}
      {help ? <Sheet help={help} onClose={() => setHelp(null)} /> : null}
    </SheetContext.Provider>
  );
}

export function Why({ label, title, children, testID }: { label: string; title: string; children: ReactNode; testID?: string }) {
  const open = useSheet();
  const ui = useUi();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => open({ title, body: children })} style={s.dot}>
      <View style={[s.dotFace, { backgroundColor: ui.ink }]}><Txt role="strong" tone="white">?</Txt></View>
    </Pressable>
  );
}

function Sheet({ help, onClose }: { help: Help; onClose: () => void }) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const rise = useSharedValue(ui.reduce ? 1 : 0);
  useEffect(() => { if (!ui.reduce) rise.value = withSpring(1, { stiffness: 260, damping: 24, mass: 1, reduceMotion: ReduceMotion.Never }); }, [rise, ui.reduce]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * 260 }] }));
  return (
    <View style={s.sheetWrap} accessibilityViewIsModal testID={help.testID ?? 'on4-sheet'}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.scrim} />
      <Reanimated.View style={[s.sheet, { paddingBottom: insets.bottom + sp.s20, maxHeight: ui.height * 0.86 }, motion]}>
        <View style={s.sheetHead}>
          <Txt role="heading" accessibilityRole="header" style={s.fill}>{help.title}</Txt>
          <Pressable testID="on4-sheet-close" accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.dot}><Icon name="x" color={ui.ink} /></Pressable>
        </View>
        <ScrollView contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>{help.body}</ScrollView>
      </Reanimated.View>
    </View>
  );
}

/** Things spring up from the stripe one after another. Content is laid out and tappable from the first frame. */
export function Pop({ index = 0, children, style, from = 18 }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle>; from?: number }) {
  const { reduce } = useUi();
  const v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) v.value = withDelay(index * 45, withSpring(1, { stiffness: 300, damping: 17, mass: 1, reduceMotion: ReduceMotion.Never }, undefined)); }, [index, reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * from }, { scale: 0.94 + v.value * 0.06 }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}
export const softEase = Easing.bezier(0.45, 0, 0.25, 1);

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  button: { minHeight: size.button, borderRadius: round.pill, paddingHorizontal: sp.s24, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s10 },
  quiet: { minHeight: size.small, paddingVertical: sp.s8 },
  underline: { textDecorationLine: 'underline' },
  low: { boxShadow: shadow.low },
  pill: { minHeight: size.small, borderRadius: round.pill, paddingHorizontal: sp.s16, paddingVertical: sp.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s6 },
  dot: { width: size.dot, height: size.dot, alignItems: 'center', justifyContent: 'center' },
  dotFace: { width: size.dotFace, height: size.dotFace, borderRadius: size.dotFace / 2, alignItems: 'center', justifyContent: 'center' },
  sheetWrap: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: state.scrim },
  sheet: { backgroundColor: white, borderTopLeftRadius: round.l, borderTopRightRadius: round.l, paddingTop: sp.s16, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: sp.s24, paddingRight: sp.s12 },
  sheetBody: { paddingHorizontal: sp.s24, paddingTop: sp.s8, gap: sp.s12 },
});
