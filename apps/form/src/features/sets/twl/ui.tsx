// The small building blocks every version shares: a box, a tap, phone text, watch text and a few controls. Points everywhere.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { PHONE_LARGER, PHONE_TEXT, state, WATCH_TEXT, type Look, type PhoneSize, type WatchSize } from './tokens';

export const web = Platform.OS === 'web' && typeof window !== 'undefined';
export const asked = (name: string): string | null => { try { return web ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };
/** Larger text comes from the gallery's own text choice; `ax2` and `large` both show the larger layout. */
export const BIG = ['ax2', 'large'].includes(asked('text') ?? '');

export const LookContext = createContext<Look | null>(null);
export const useLook = (): Look => { const look = useContext(LookContext); if (!look) throw new Error('A version needs its look'); return look; };
/** On a lowered wrist the watch dims: words stay, controls step back. */
export const DimContext = createContext(false);

export function useCalm(): boolean {
  const [calm, setCalm] = useState(() => asked('motion') === 'reduced' || (web && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  useEffect(() => { if (web) return undefined; let live = true; AccessibilityInfo.isReduceMotionEnabled().then((x) => { if (live) setCalm(x); }, () => undefined); return () => { live = false; }; }, []);
  return calm;
}

type Side = number | 'auto';
export type BoxProps = {
  row?: boolean; g?: number; p?: number; px?: number; py?: number; pt?: number; pb?: number; pl?: number; pr?: number; mt?: Side; mb?: Side; ml?: Side; mr?: Side; mx?: Side;
  w?: number | `${number}%`; h?: number | `${number}%`; minH?: number; maxH?: number; maxW?: number; minW?: number; f?: number; shrink?: boolean; a?: 'start' | 'center' | 'end' | 'stretch' | 'baseline'; j?: 'start' | 'center' | 'end' | 'between' | 'around';
  self?: 'start' | 'center' | 'end' | 'stretch'; bg?: string; r?: number; b?: string; bw?: number; o?: number; wrap?: boolean; hide?: boolean; at?: { t?: number; l?: number; r?: number; b?: number }; lift?: boolean; style?: StyleProp<ViewStyle>;
};
const flex = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', between: 'space-between', around: 'space-around', baseline: 'baseline' } as const;
export function boxStyle(q: BoxProps): ViewStyle {
  const s: Record<string, unknown> = {}, put = (key: string, value: unknown) => { if (value !== undefined) s[key] = value; };
  if (q.row) s.flexDirection = 'row'; if (q.wrap) s.flexWrap = 'wrap'; if (q.hide) s.overflow = 'hidden';
  put('gap', q.g); put('padding', q.p); put('paddingHorizontal', q.px); put('paddingVertical', q.py); put('paddingTop', q.pt); put('paddingBottom', q.pb); put('paddingLeft', q.pl); put('paddingRight', q.pr);
  put('marginTop', q.mt); put('marginBottom', q.mb); put('marginLeft', q.ml); put('marginRight', q.mr); put('marginHorizontal', q.mx);
  put('width', q.w); put('height', q.h); put('minHeight', q.minH); put('maxHeight', q.maxH); put('maxWidth', q.maxW); put('minWidth', q.minW); put('flex', q.f); if (q.shrink) s.flexShrink = 1;
  if (q.a) s.alignItems = flex[q.a]; if (q.j) s.justifyContent = flex[q.j]; if (q.self) s.alignSelf = flex[q.self];
  put('backgroundColor', q.bg); put('borderRadius', q.r); put('opacity', q.o); if (q.b) { s.borderColor = q.b; s.borderWidth = q.bw ?? 1; }
  if (q.at) { s.position = 'absolute'; put('top', q.at.t); put('left', q.at.l); put('right', q.at.r); put('bottom', q.at.b); }
  if (q.lift) s.boxShadow = '0 6px 22px #1b3a3a14';
  return s as ViewStyle;
}
type Rest = { children?: ReactNode; testID?: string; label?: string; role?: 'image' | 'header' | 'summary' | 'text' | 'timer'; live?: boolean };
const split = (q: BoxProps & Rest) => [boxStyle(q), q.style];
export function Box(q: BoxProps & Rest) {
  return <View testID={q.testID} accessible={q.label ? true : undefined} accessibilityLabel={q.label} accessibilityRole={q.role} accessibilityLiveRegion={q.live ? 'polite' : undefined} style={split(q)}>{q.children}</View>;
}
export type TapProps = BoxProps & { children?: ReactNode; id?: string; say: string; hint?: string; on?: () => void; hold?: () => void; off?: boolean; picked?: boolean; as?: 'button' | 'radio' | 'switch' | 'link'; slop?: number };
export function Tap(q: TapProps) {
  const as = q.as ?? 'button';
  return (
    <Pressable testID={q.id} accessibilityRole={as} accessibilityLabel={q.say} accessibilityHint={q.hint} disabled={q.off} hitSlop={q.slop} onPress={q.on} onLongPress={q.hold} delayLongPress={320}
      accessibilityState={{ disabled: q.off, ...(as === 'button' || as === 'link' ? (q.picked === undefined ? {} : { selected: q.picked }) : { checked: !!q.picked }) }}
      style={({ pressed }) => [boxStyle(q), q.style, pressed && !q.off ? { opacity: state.pressed, transform: [{ scale: 0.98 }] } : null]}>
      {q.children}
    </Pressable>
  );
}

type Words = { children?: ReactNode; c?: string; font?: string; center?: boolean; end?: boolean; lines?: number; head?: boolean; under?: boolean; num?: boolean; style?: StyleProp<TextStyle>; testID?: string; fit?: boolean; live?: boolean; f?: number; tight?: boolean };
const face = (look: Look, q: Words, titled: boolean) => q.font ?? (q.num ? look.num : titled ? look.title : look.text);
function words(q: Words, size: number, high: number, font: string, color: string): StyleProp<TextStyle> {
  return [{ fontSize: size, lineHeight: high, fontFamily: font, color }, q.num ? { fontVariant: ['tabular-nums'] } : null, q.center ? { textAlign: 'center' } : q.end ? { textAlign: 'right' } : null, q.under ? { textDecorationLine: 'underline' } : null, q.f === undefined ? null : { flex: q.f }, size >= 30 ? { letterSpacing: -0.015 * size } : null, q.style];
}
/** Figures of one width keep a clock from jumping about; its colon keeps its own, narrower width. */
const COLON: TextStyle = { fontVariant: ['proportional-nums'] };
function told(q: Words): ReactNode {
  const [before, after] = q.num && typeof q.children === 'string' ? q.children.split(':') : [];
  return after === undefined ? q.children : <>{before}<Text style={COLON}>:</Text>{after}</>;
}
/** Text on the phone. `tight` marks text inside a Live Activity or widget, which Apple lets grow only a little. */
export function P(q: Words & { s?: PhoneSize; soft?: boolean; strong?: boolean }) {
  const look = useLook(), size = q.s ?? 'body', [points, high] = PHONE_TEXT[size], grow = BIG ? (q.tight || points >= 40 ? PHONE_LARGER.tight : PHONE_LARGER.app) : 1, titled = points >= 23, font = q.strong && !q.font ? look.strong : face(look, q, titled);
  return <Text testID={q.testID} accessibilityRole={q.head ? 'header' : undefined} accessibilityLiveRegion={q.live ? 'polite' : undefined} numberOfLines={q.lines} style={words(q, points * grow, high * grow, font, q.c ?? (q.soft ? look.soft : look.ink))}>{told(q)}</Text>;
}
/** Text on the watch, in Apple's own sizes for a 46 mm screen. */
export function W(q: Words & { s?: WatchSize; soft?: boolean; strong?: boolean }) {
  const look = useLook(), dim = useContext(DimContext), size = q.s ?? 'body', [points, high] = WATCH_TEXT[size][BIG ? 1 : 0], font = q.strong && !q.font ? look.strong : face(look, q, points >= 30);
  return <Text testID={q.testID} accessibilityRole={q.head ? 'header' : undefined} accessibilityLiveRegion={q.live ? 'polite' : undefined} numberOfLines={q.lines} style={words(q, points, high, font, q.c && !(dim && q.c === look.onFill) ? q.c : q.soft || dim && q.c === look.onFill ? look.faceSoft : look.face)}>{told(q)}</Text>;
}

export function I({ n, s = 22, c }: { n: IconName; s?: number; c?: string }) { const look = useLook(); return <Icon name={n} size={BIG ? s * 1.12 : s} color={c ?? look.ink} />; }

/** The phone app's main button and its quieter sibling. */
export function Button({ say, on, quiet, icon, id, off, wide = true, plain }: { say: string; on?: () => void; quiet?: boolean; plain?: boolean; icon?: IconName; id?: string; off?: boolean; wide?: boolean }) {
  const look = useLook(), color = quiet || plain ? look.action : look.onAction;
  return (
    <Tap id={id} say={say} on={on} off={off} row g={8} a="center" j="center" minH={plain ? 44 : 54} px={plain ? 8 : 22} py={plain ? 6 : 10} r={28} bg={plain ? undefined : quiet ? look.quiet : look.action} self={wide ? 'stretch' : 'start'} o={off ? 0.5 : 1}>
      {icon ? <I n={icon} s={20} c={color} /> : null}<P font={look.strong} c={color} center>{say}</P>
    </Tap>
  );
}
export function Switch({ on, change, say, id }: { on: boolean; change: (on: boolean) => void; say: string; id?: string }) {
  const look = useLook(), calm = useCalm(), at = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.timing(at, { toValue: on ? 1 : 0, duration: calm ? 0 : 160, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [on, calm, at]);
  return (
    <Tap id={id} say={say} as="switch" picked={on} on={() => change(!on)} h={44} w={60} a="center" j="center">
      <Box w={54} h={32} r={16} p={3} bg={on ? look.action : look.line} j="center"><Animated.View style={[boxStyle({ w: 26, h: 26, r: 13, bg: look.card }), { transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }] }]} /></Box>
    </Tap>
  );
}
/** What just changed, where it changed, with Undo beside it. */
export function Changed({ text, undo, id = 'undo', c, bg, tight }: { text: string; undo: () => void; id?: string; c?: string; bg?: string; tight?: boolean }) {
  const look = useLook();
  return (
    <Box row g={4} a="center" self="start" r={22} pl={14} bg={bg ?? look.quiet} live>
      <P s="small" c={c ?? look.ink} tight={tight}>{text}</P>
      <Tap id={id} say="Undo" on={undo} minH={44} px={12} j="center"><P s="small" strong c={c ?? look.action} tight={tight} under>Undo</P></Tap>
    </Box>
  );
}
/** Fades new content in once; with reduced motion it is simply there. */
export function Arrive({ on, children, style, from = 8, side }: { on: unknown; children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; side?: boolean }) {
  const calm = useCalm(), at = useRef(new Animated.Value(1)).current, first = useRef(true);
  useEffect(() => { if (first.current || calm) { first.current = false; at.setValue(1); return; } at.setValue(0); Animated.timing(at, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [on, calm, at]);
  const move = at.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return <Animated.View style={[style, { opacity: at, transform: [side ? { translateX: move } : { translateY: move }] }]}>{children}</Animated.View>;
}
/** A width or height that settles to its new share instead of jumping. */
export function Level({ share, tall, bg, r = 4, h, w, slow }: { share: number; tall?: boolean; bg: string; r?: number; h?: number | `${number}%`; w?: number | `${number}%`; slow?: boolean }) {
  const calm = useCalm(), at = useRef(new Animated.Value(share)).current;
  useEffect(() => { Animated.timing(at, { toValue: share, duration: calm ? 0 : slow ? 1000 : 320, easing: slow ? Easing.linear : Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [share, calm, at, slow]);
  const size = at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return <Animated.View style={[boxStyle({ bg, r, h, w }), tall ? { height: size } : { width: size }]} />;
}
