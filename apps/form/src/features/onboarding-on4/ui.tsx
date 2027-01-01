// ON4 building blocks, in the app's own look: scaled text, the green pill button, choice rows, panels and the one sheet.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTextScale } from '../../variants/a/theme';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import type { Fact } from './facts';
import type { Still } from './plan';
import { STILLS } from './stills';
import { color, pace, round, see, shadow, size, sp, type, type Role } from './tokens';

export type Ui = Readonly<{ reduce: boolean; /** Big words: things that sit side by side go under each other. */ large: boolean; scale: number; width: number; height: number; short: boolean; top: number; bottom: number }>;
const UiContext = createContext<Ui | null>(null);
export function UiProvider({ width, height, top, bottom, children }: { width: number; height: number; top: number; bottom: number; children: ReactNode }) {
  const reduce = useReduceMotion(), { fontScale } = useTextScale();
  const value = useMemo<Ui>(() => { const scale = Math.max(1, fontScale || 1); return { reduce, scale, large: scale >= 1.35, width, height, short: height < 700, top, bottom }; }, [reduce, fontScale, width, height, top, bottom]);
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}
export function useUi(): Ui { const ui = useContext(UiContext); if (!ui) throw new Error('ON4 pieces need UiProvider'); return ui; }

export type Tone = 'ink' | 'soft' | 'white' | 'accent' | 'warn';
const TONES: Record<Tone, string> = { ink: color.ink, soft: color.soft, white: color.onAccent, accent: color.accent, warn: color.warn };
/** Fields show focus with their own border, so the browser’s second outline is not needed. */
export const noOutline = { outlineWidth: 0, outlineStyle: 'none' } as unknown as TextStyle;
export function useType(role: Role): TextStyle {
  const ui = useUi(), [fs, lh, family, spacing, most] = type[role], k = Math.min(most, ui.scale) * (role === 'hero' && ui.width < 350 ? 0.86 : 1);
  return { fontFamily: family, fontSize: Math.round(fs * k), lineHeight: Math.round(lh * k), letterSpacing: spacing };
}
/** All text. It follows the reader's size; the big roles stop growing before words would break. */
export function Txt({ role = 'body', tone = 'ink', align, style, ...rest }: Omit<TextProps, 'role'> & { role?: Role; tone?: Tone; align?: TextStyle['textAlign'] }) {
  const look = useType(role);
  return <Text allowFontScaling={false} {...rest} style={[look, { color: TONES[tone], textAlign: align }, style]} />;
}

type Press = { onPress: () => void; testID?: string; label: string; hint?: string; style?: StyleProp<ViewStyle>; children: ReactNode; role?: 'button' | 'radio' | 'checkbox' | 'switch' | 'link'; on?: boolean; disabled?: boolean };
export function Tap({ onPress, testID, label, hint, style, children, role = 'button', on, disabled }: Press) {
  const checks = role === 'radio' || role === 'checkbox' || role === 'switch';
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} accessibilityState={checks ? { checked: !!on, disabled: !!disabled } : { disabled: !!disabled }} onPress={onPress}
      style={({ pressed }) => [style, pressed && s.pressed]}>{children}</Pressable>
  );
}
export function Button({ label, spoken, onPress, icon, kind = 'solid', testID, faint, small, hint, style }: { label: string; spoken?: string; onPress: () => void; icon?: IconName; kind?: 'solid' | 'soft' | 'quiet'; testID?: string; /** Looks unready, but still answers a tap by saying what is missing. */ faint?: boolean; /** For three in a row. */ small?: boolean; hint?: string; style?: StyleProp<ViewStyle> }) {
  const solid = kind === 'solid';
  return (
    <Tap label={spoken ?? label} hint={hint} onPress={onPress} testID={testID} style={[s.button, kind === 'quiet' && s.quiet, { backgroundColor: solid ? (faint ? color.press : color.accent) : kind === 'soft' ? color.tint : color.clear }, style]}>
      {icon ? <Icon name={icon} size={size.small + sp.s2} color={solid && !faint ? color.onAccent : color.accent} /> : null}
      <Txt role={small ? 'smallStrong' : kind === 'quiet' ? 'strong' : 'button'} tone={solid && !faint ? 'white' : solid ? 'soft' : 'accent'} align="center" style={s.shrink}>{label}</Txt>
    </Tap>
  );
}
/** A question in words that opens its answer. Never a lone question mark. */
export function Ask({ label, onPress, testID, style }: { label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle> }) {
  return <Tap label={label} onPress={onPress} testID={testID} style={[s.ask, style]}><Txt role="strong" tone="accent" style={s.underline}>{label}</Txt></Tap>;
}

export function Mark({ on, round: circle }: { on: boolean; round?: boolean }) {
  return <View style={[s.mark, circle && s.circle, on && s.marked]}>{on ? <Icon name="check" size={size.small} color={color.onAccent} /> : null}</View>;
}
/** One choice in a list: a check box where several fit, a round mark where one does. */
export function Option({ title, detail, on, onPress, one, testID, children }: { title: string; detail?: string; on: boolean; onPress: () => void; /** Only one of these can be true. */ one?: boolean; testID?: string; children?: ReactNode }) {
  return (
    <Tap role={one ? 'radio' : 'checkbox'} on={on} label={detail ? `${title}. ${detail}` : title} onPress={onPress} testID={testID} style={[s.option, on && s.chosen]}>
      <View style={s.fill}><Txt role="strong">{title}</Txt>{detail ? <Txt role="small" tone="soft">{detail}</Txt> : null}{children}</View>
      <Mark on={on} round={one} />
    </Tap>
  );
}
export function Chip({ label, on, onPress, one, testID, style, spoken }: { label: string; on: boolean; onPress: () => void; one?: boolean; testID?: string; style?: StyleProp<ViewStyle>; spoken?: string }) {
  return <Tap role={one ? 'radio' : 'checkbox'} on={on} label={spoken ?? label} onPress={onPress} testID={testID} style={[s.chip, on && s.chipOn, style]}><Txt role="smallStrong" tone={on ? 'white' : 'ink'} align="center">{label}</Txt></Tap>;
}
/** A short choice between a few words, side by side. */
export function Segments<T extends string | number>({ items, value, onChange, label, testID }: { items: readonly { id: T; title: string; spoken?: string }[]; value: T | null; onChange: (id: T) => void; label: string; testID: string }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.segments}>{items.map((x) => <Chip key={x.id} one label={x.title} spoken={x.spoken} on={value === x.id} onPress={() => onChange(x.id)} testID={`${testID}-${x.id}`} style={s.segment} />)}</View>;
}
export function Switch({ on, onPress, label, testID }: { on: boolean; onPress: () => void; label: string; testID: string }) {
  return <Tap role="switch" on={on} label={label} onPress={onPress} testID={testID} style={s.switchHit}><View style={[s.track, on && s.trackOn]}><View style={[s.thumb, on && s.thumbOn]} /></View></Tap>;
}

/** What an answer does to the plan, said where the answer is given. */
export function Effect({ children, title = 'What this changes', testID, art }: { children: ReactNode; title?: string; testID?: string; art?: ReactNode }) {
  const ui = useUi();
  return (
    <View testID={testID} accessibilityLiveRegion="polite" style={[s.effect, art && !ui.large ? s.effectRow : null]}>
      {art ? <View style={s.effectArt}>{art}</View> : null}
      <View style={[s.gap4, !ui.large && s.fill]}><Txt role="tiny" tone="accent">{title}</Txt>{typeof children === 'string' ? <Txt role="body">{children}</Txt> : children}</View>
    </View>
  );
}
export function FactLine({ fact }: { fact: Fact }) {
  return (
    <View style={s.fact}>
      <Txt role="small">{fact.text}</Txt>
      <Pressable accessibilityRole="link" accessibilityLabel={`Source: ${fact.source}. Opens a web page.`} onPress={() => void Linking.openURL(fact.url)} style={s.source}><Txt role="small" tone="accent" style={s.underline}>{fact.source}</Txt></Pressable>
    </View>
  );
}
const LABELS: Record<Still, string> = {
  'sit-to-stand': 'standing up from a chair', 'counter-push-up': 'doing a push-up with hands on a counter', 'floor-push-up': 'doing a push-up on the floor', 'hip-hinge': 'bending at the hips with a long back', 'dumbbell-hinge': 'bending at the hips, holding two dumbbells', 'dumbbell-row': 'bent forward, pulling two dumbbells up',
  'band-row': 'standing tall, pulling a band back', 'heel-raise': 'standing on tiptoe', march: 'lifting one knee, standing', 'one-leg': 'standing on one leg with a hand on a counter', 'step-up': 'stepping up', 'overhead-press': 'pressing two dumbbells overhead', 'bench-press': 'lying on a bench, pressing two dumbbells',
  'dumbbell-squat': 'squatting with two dumbbells', 'side-raise': 'lifting two dumbbells out to the sides', curl: 'bending the elbows with two dumbbells', lunge: 'in a long step back',
};
/** The same person every time, standing on nothing but the page. */
export function Figure({ still, height, width, style, quiet }: { still: Still; height: number; width?: number; style?: StyleProp<ViewStyle>; quiet?: boolean }) {
  return <View style={[{ height, width }, s.figure, style]}><Image source={STILLS[still]} resizeMode="contain" style={s.image} accessible={!quiet} accessibilityLabel={quiet ? undefined : `A person ${LABELS[still]}`} /></View>;
}

/* ---------------- the one sheet ---------------- */

export function Sheet({ title, onClose, children, actions, testID }: { title: string; onClose: () => void; children: ReactNode; actions: ReactNode; testID: string }) {
  const ui = useUi(), rise = useSharedValue(0);
  useEffect(() => { rise.value = withTiming(1, { duration: ui.reduce ? pace.quick : pace.sheet, reduceMotion: ReduceMotion.Never }); }, [rise, ui.reduce]);
  const scrim = useAnimatedStyle(() => ({ opacity: rise.value })), lift = useAnimatedStyle(() => (ui.reduce ? { opacity: rise.value } : { transform: [{ translateY: (1 - rise.value) * size.still }], opacity: rise.value }));
  return (
    <View style={s.over} testID={testID} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
      <Reanimated.View style={[StyleSheet.absoluteFill, scrim]}><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={s.scrim} /></Reanimated.View>
      <Reanimated.View style={[s.sheet, { maxHeight: ui.height - ui.top - sp.s16, paddingBottom: ui.bottom + sp.s12 }, lift]}>
        <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled">
          <Txt role="heading" accessibilityRole="header">{title}</Txt>
          {children}
        </ScrollView>
        <View style={s.sheetActions}>{actions}</View>
      </Reanimated.View>
    </View>
  );
}
/** Content settles in once; it can be read and used from the first moment. */
export function Settle({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ui = useUi(), v = useSharedValue(0), [first] = useState(ui.reduce);
  useEffect(() => { v.value = withTiming(1, { duration: pace.settle, reduceMotion: ReduceMotion.Never }); }, [v]);
  const move = useAnimatedStyle(() => ({ opacity: 0.4 + v.value * 0.6, transform: first ? [] : [{ translateY: (1 - v.value) * 8 }] }));
  return <Reanimated.View style={[style, move]}>{children}</Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, pressed: { opacity: see.press }, gap4: { gap: sp.s4 }, underline: { textDecorationLine: 'underline' },
  button: { minHeight: size.button, borderRadius: round.button, paddingHorizontal: sp.s24, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8 },
  quiet: { minHeight: size.target, paddingVertical: sp.s8, paddingHorizontal: sp.s12 },
  ask: { minHeight: size.target, justifyContent: 'center', alignSelf: 'flex-start' },
  mark: { width: size.mark, height: size.mark, borderRadius: round.s / 2, borderWidth: size.edge, borderColor: color.edge, alignItems: 'center', justifyContent: 'center', backgroundColor: color.card }, circle: { borderRadius: round.full }, marked: { backgroundColor: color.accent, borderColor: color.accent },
  option: { minHeight: size.option, borderRadius: round.m, borderWidth: size.edge, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: sp.s16, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', gap: sp.s12 }, chosen: { borderColor: color.accent, backgroundColor: color.tint },
  chip: { minHeight: size.target, borderRadius: round.button, borderWidth: size.edge, borderColor: color.line, backgroundColor: color.card, paddingHorizontal: sp.s12, paddingVertical: sp.s8, alignItems: 'center', justifyContent: 'center' }, chipOn: { backgroundColor: color.accent, borderColor: color.accent },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, segment: { flexGrow: 1 },
  switchHit: { minWidth: size.toggle, minHeight: size.target, justifyContent: 'center' }, track: { width: size.toggle, height: size.toggleH, borderRadius: round.full, backgroundColor: color.edge, padding: (size.toggleH - size.thumb) / 2 }, trackOn: { backgroundColor: color.accent }, thumb: { width: size.thumb, height: size.thumb, borderRadius: round.full, backgroundColor: color.card, boxShadow: shadow.knob }, thumbOn: { alignSelf: 'flex-end' },
  effect: { borderRadius: round.m, backgroundColor: color.tint, padding: sp.s16, gap: sp.s12 }, effectRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s16 }, effectArt: { alignItems: 'center' },
  fact: { borderTopWidth: size.line, borderTopColor: color.line, paddingTop: sp.s12 }, source: { minHeight: size.target, justifyContent: 'center', alignSelf: 'flex-start' },
  figure: { alignItems: 'center', justifyContent: 'flex-end' }, image: { width: '100%', height: '100%' },
  over: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', alignItems: 'center' }, scrim: { flex: 1, backgroundColor: color.scrim },
  sheet: { width: '100%', maxWidth: size.maxWidth, backgroundColor: color.card, borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, boxShadow: shadow.sheet }, sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetBody: { paddingHorizontal: size.gutter, paddingTop: sp.s24, paddingBottom: sp.s12, gap: sp.s12 }, sheetActions: { paddingHorizontal: size.gutter, paddingTop: sp.s8, gap: sp.s4 },
});
