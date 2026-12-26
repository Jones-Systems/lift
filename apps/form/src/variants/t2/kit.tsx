// Performance Lab's hand: Lexend, round controls that give under the thumb, numbers that roll, and arrivals with momentum.
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import { useReveal } from '../lab/reveal';
import type { SheetSkin } from '../lab/sheet';
import { kit } from './kit.tokens';
import { c, move, type, type Kind } from './tokens';

/** Springs that honour the app's own reduced-motion switch, which every caller has already checked. */
export const spring = (kind: 'swing' | 'snap' | 'float') => ({ ...move[kind], reduceMotion: ReduceMotion.Never });

function useTypeOf(kind: Kind): TextStyle {
  const { textScale } = useDevice();
  const { cap, ...spec } = type[kind];
  const scale = cap ? Math.min(cap, textScale) : textScale;
  return { ...spec, fontSize: spec.fontSize * scale, lineHeight: spec.lineHeight * scale };
}
export type TxtProps = TextProps & { kind?: Kind; tone?: string; center?: boolean };
/** All text goes through here, so the larger text settings always apply. */
export function Txt({ kind = 'body', tone = c.ink, center, style, ...rest }: TxtProps) {
  const base = useTypeOf(kind);
  return <Text maxFontSizeMultiplier={type[kind].cap || undefined} {...rest} style={[base, { color: tone }, center && { textAlign: 'center' }, style]} />;
}

/** A number whose digits roll like an odometer when it changes. Reads as one plain value to assistive tech. */
export function Roll({ value, kind = 'number', tone = c.ink, label, clock }: { value: string; kind?: Kind; tone?: string; label?: string; /** For a running time: each step lands exactly, with no swing. */ clock?: boolean }) {
  const chars = value.split('');
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={label ?? value} style={kit.rollRow}>
      {chars.map((char, i) => (/\d/.test(char)
        ? <RollDigit key={`d${chars.length - i}`} digit={Number(char)} kind={kind} tone={tone} order={chars.length - 1 - i} clock={clock} />
        : <Txt key={`c${chars.length - i}`} kind={kind} tone={tone} aria-hidden>{char}</Txt>))}
    </View>
  );
}
/** The last 0 lets 9 roll on to 0, so a clock ticking from 1:00 to 0:59 moves one step and never flashes a wrong time. */
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0] as const;
function RollDigit({ digit, kind, tone, order, clock }: { digit: number; kind: Kind; tone: string; order: number; clock?: boolean }) {
  const { reduceMotion } = useApp();
  const height = useTypeOf(kind).lineHeight as number;
  // `turns` counts on past 9 and below 0, always the short way round.
  const turns = useRef(digit);
  const at = useSharedValue(digit);
  useEffect(() => {
    const step = (((digit - turns.current) % 10) + 15) % 10 - 5;
    turns.current += step;
    at.value = reduceMotion ? turns.current : clock ? withTiming(turns.current, { duration: move.tick, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }) : withDelay(order * 25, withSpring(turns.current, spring('swing')));
  }, [digit, reduceMotion, order, at, clock]);
  const strip = useAnimatedStyle(() => ({ transform: [{ translateY: -(((at.value % 10) + 10) % 10) * height }] }));
  return (
    <View aria-hidden style={[kit.rollDigit, { height }]}>
      <Reanimated.View style={strip}>{DIGITS.map((n, i) => <Txt key={i} kind={kind} tone={tone} center style={{ height }}>{n}</Txt>)}</Reanimated.View>
    </View>
  );
}

type PressProps = { label: string; onPress: () => void; icon?: IconName; hint?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string };
/** Every control squashes a little under the thumb and springs back. The tap itself is never delayed. */
export function Give({ label, hint, onPress, disabled, style, testID, children, selected }: Omit<PressProps, 'icon'> & { children: ReactNode; selected?: boolean }) {
  const { reduceMotion } = useApp();
  const down = useSharedValue(0);
  const squash = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.045 }] }));
  return (
    <Reanimated.View style={[squash, disabled && kit.disabled]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} aria-disabled={disabled} aria-selected={selected} testID={testID} disabled={disabled} onPress={onPress}
        onPressIn={() => { if (!reduceMotion) down.value = withTiming(1, { duration: move.press, reduceMotion: ReduceMotion.Never }); }}
        onPressOut={() => { down.value = reduceMotion ? 0 : withSpring(0, spring('snap')); }} style={style}>
        {children}
      </Pressable>
    </Reanimated.View>
  );
}
export function Primary({ icon, style, ...rest }: PressProps) {
  return (
    <Give {...rest} style={[kit.primary, style]}>
      {icon ? <Icon name={icon} size={22} color={c.onLime} /> : null}
      <Txt kind="button" tone={c.onLime} center style={{ flexShrink: 1 }}>{rest.label}</Txt>
    </Give>
  );
}
export function Quiet({ icon, style, tone = c.ink, ...rest }: PressProps & { tone?: string }) {
  return (
    <Give {...rest} style={[kit.quiet, style]}>
      {icon ? <Icon name={icon} size={20} color={tone} /> : null}
      <Txt kind="strong" tone={tone} center style={{ flexShrink: 1 }}>{rest.label}</Txt>
    </Give>
  );
}
export function RoundBtn({ icon, style, fill = c.lift2, tone = c.ink, ...rest }: PressProps & { icon: IconName; fill?: string; tone?: string }) {
  return <Give {...rest} style={[kit.round, { backgroundColor: fill }, style]}><Icon name={icon} size={22} color={tone} /></Give>;
}
export function LinkBtn({ label, onPress, icon = 'chevron-right', hint, style, testID }: PressProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} testID={testID} onPress={onPress} style={({ pressed }) => [kit.link, pressed && kit.linkPressed, style]}>
      <Txt kind="strong" tone={c.lime} style={{ flexShrink: 1 }}>{label}</Txt>
      <Icon name={icon} size={18} color={c.lime} />
    </Pressable>
  );
}

/** Swings in from one side with momentum. Alternate `from` so a screen never marches in at one even pace. Readable throughout. */
export function Swing({ order = 0, from = 'right', children, style }: { order?: number; from?: 'left' | 'right' | 'below'; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const { ref, shown } = useReveal();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(order * move.stagger, withSpring(1, spring('swing'))); }, [shown, reduceMotion, order, p]);
  const dx = from === 'below' ? 0 : from === 'left' ? -46 : 46;
  const swing = useAnimatedStyle(() => ({
    opacity: Math.min(1, 0.35 + p.value * 0.65),
    transform: [{ translateX: (1 - p.value) * dx }, { translateY: from === 'below' ? (1 - p.value) * 40 : 0 }, { scale: 0.96 + p.value * 0.04 }],
  }));
  return <Reanimated.View ref={ref as never} style={[swing, style]}>{children}</Reanimated.View>;
}

export const sheetSkin: SheetSkin = {
  panel: kit.sheet as ViewStyle, scrim: c.scrim, handle: c.lift3, spring: { stiffness: 260, damping: 24, mass: 1 }, exitMs: 200,
  header: (title, close) => (
    <View style={kit.sheetHead}>
      <Txt kind="title" accessibilityRole="header" style={kit.shrink}>{title}</Txt>
      <RoundBtn icon="x" label="Close" onPress={close} />
    </View>
  ),
};
