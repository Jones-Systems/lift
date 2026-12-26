// Quiet Editorial's hand: type set in Newsreader, buttons with soft round ends, and arrivals that behave like ink and paper.
import { useEffect, type ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import { useReveal } from '../lab/reveal';
import type { SheetSkin } from '../lab/sheet';
import { kit } from './kit.tokens';
import { c, move, type, type Kind } from './tokens';

export const ease = Easing.bezier(...move.ease);
export const drawEase = Easing.bezier(...move.draw);
/** Timing that honours the app's own reduced-motion switch, which every caller has already checked. */
export const glide = (duration: number, easing = ease) => ({ duration, easing, reduceMotion: ReduceMotion.Never });

export type TxtProps = TextProps & { kind?: Kind; tone?: string; center?: boolean };
/** All text goes through here, so the larger text settings always apply. */
export function Txt({ kind = 'body', tone = c.ink, center, style, ...rest }: TxtProps) {
  const { textScale } = useDevice();
  const { cap, ...spec } = type[kind];
  const scale = cap ? Math.min(cap, textScale) : textScale;
  const base: TextStyle = { ...spec, fontSize: spec.fontSize * scale, lineHeight: spec.lineHeight * scale, color: tone, ...(center && { textAlign: 'center' }) };
  return <Text maxFontSizeMultiplier={cap || undefined} {...rest} style={[base, style]} />;
}

type PressProps = { label: string; onPress: () => void; icon?: IconName; hint?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string };
const pressable = (label: string, hint?: string) => ({ accessibilityRole: 'button' as const, accessibilityLabel: label, accessibilityHint: hint });
/** The one filled button per screen. */
export function Primary({ label, onPress, icon, hint, disabled, style, testID }: PressProps) {
  return (
    <Pressable {...pressable(label, hint)} testID={testID} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [kit.primary, pressed && kit.primaryPressed, disabled && kit.disabled, style]}>
      {icon ? <Icon name={icon} size={22} color={c.onGreen} /> : null}
      <Txt kind="button" tone={c.onGreen} center style={{ flexShrink: 1 }}>{label}</Txt>
    </Pressable>
  );
}
export function Quiet({ label, onPress, icon, hint, disabled, style, testID }: PressProps) {
  return (
    <Pressable {...pressable(label, hint)} testID={testID} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [kit.quiet, pressed && kit.quietPressed, disabled && kit.disabled, style]}>
      {icon ? <Icon name={icon} size={20} color={c.greenDeep} /> : null}
      <Txt kind="strong" tone={c.greenDeep} center style={{ flexShrink: 1 }}>{label}</Txt>
    </Pressable>
  );
}
export function LinkBtn({ label, onPress, icon = 'chevron-right', hint, style, testID }: PressProps) {
  return (
    <Pressable {...pressable(label, hint)} testID={testID} onPress={onPress} style={({ pressed }) => [kit.link, pressed && kit.linkPressed, style]}>
      <Txt kind="strong" tone={c.green} style={{ flexShrink: 1 }}>{label}</Txt>
      <View style={kit.linkIcon}><Icon name={icon} size={18} color={c.green} /></View>
    </Pressable>
  );
}
export function RoundBtn({ label, onPress, icon, hint, disabled, style, testID, fill = c.sage, tone = c.greenDeep }: PressProps & { icon: IconName; fill?: string; tone?: string }) {
  return (
    <Pressable {...pressable(label, hint)} testID={testID} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [kit.round, { backgroundColor: fill }, pressed && kit.quietPressed, disabled && kit.disabled, style]}>
      <Icon name={icon} size={22} color={tone} />
    </Pressable>
  );
}

/** A short line that rises from behind the paper's edge, like type being set. Give each line its own `order`. */
export function SetLine({ order = 0, children, style }: { order?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const { ref, shown } = useReveal();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(order * move.stagger, withTiming(1, glide(move.rise))); }, [shown, reduceMotion, order, p]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateY: `${(1 - p.value) * 72}%` }, { rotate: `${(1 - p.value) * 1.6}deg` }] }));
  return <View ref={ref} style={[kit.lineMask, style]}><Reanimated.View style={line}>{children}</Reanimated.View></View>;
}
/** A piece of paper laid onto the page: it slides the last few points into place and straightens. It is readable throughout. */
export function Lay({ order = 0, tilt = 1.2, children, style }: { order?: number; tilt?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const { ref, shown } = useReveal();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(order * move.stagger, withTiming(1, glide(move.rise))); }, [shown, reduceMotion, order, p]);
  const laid = useAnimatedStyle(() => ({ opacity: 0.35 + p.value * 0.65, transform: [{ translateY: (1 - p.value) * 22 }, { rotate: `${(1 - p.value) * tilt}deg` }] }));
  return <Reanimated.View ref={ref as never} style={[laid, style]}>{children}</Reanimated.View>;
}

export const sheetSkin: SheetSkin = {
  panel: kit.sheet as ViewStyle, scrim: c.scrim, handle: c.sageDeep, spring: move.settle, exitMs: 260,
  header: (title, close) => (
    <View style={kit.sheetHead}>
      <Txt kind="title" accessibilityRole="header" style={kit.shrink}>{title}</Txt>
      <RoundBtn icon="x" label="Close" onPress={close} />
    </View>
  ),
};
