// The small set of parts every page of "Show your sources" is made from: lettering, the light behind a page, buttons,
// the link that opens a study, the filled question mark, and an answer that opens to show the work beneath it.
import { useFonts } from 'expo-font';
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon as SharedIcon, iconSize, type IconName, type IconSize } from '../shared/icons';
import { motionEasing } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { linkText, sourceOf, type SourceId } from './evidence';
import type { Look } from './model';
import { DEEP, EASY, EASY_SCALE, FONT_SET, PAPER, R, S, SIZE, STUDY, TIME, TYPE, type Palette, type TypeRole } from './tokens';

/** Newsreader ships inside this design's own folder, so no other screen loads it. */
export function useSourceFonts(): boolean {
  const [loaded, error] = useFonts({
    SourcesNewsreader400: require('./fonts/Newsreader_400Regular.ttf'),
    SourcesNewsreader500: require('./fonts/Newsreader_500Medium.ttf'),
  });
  return loaded || Boolean(error);
}

type Ground = 'paper' | 'deep' | 'study';
type LookState = { palette: Palette; ground: Ground; scale: number; easy: boolean; large: boolean; calm: boolean };
const LookContext = createContext<LookState>({ palette: PAPER, ground: 'paper', scale: 1, easy: false, large: false, calm: false });
export const useLook = () => useContext(LookContext);

/** Sets the ground a group of parts sits on, and the reading comfort the person chose. */
export function Ground({ ground, look, children }: { ground: Ground; look: Look; children: ReactNode }) {
  const preview = usePreviewTextScale() ?? 1, calm = useReduceMotion(), easy = look === 'easy';
  const value = useMemo<LookState>(() => {
    const base = ground === 'paper' ? PAPER : ground === 'deep' ? DEEP : STUDY;
    const palette = easy ? { ...base, ...(ground === 'paper' ? EASY.paper : EASY.deep), ...(ground === 'study' ? { page: STUDY.page } : null) } : base;
    const scale = Math.max(preview, easy ? EASY_SCALE : 1);
    return { palette, ground, scale, easy, large: scale > 1.5, calm };
  }, [ground, easy, preview, calm]);
  return <LookContext.Provider value={value}>{children}</LookContext.Provider>;
}

export type Tone = 'ink' | 'soft' | 'accent' | 'onAccent' | 'mark' | 'onPick' | 'onPickSoft' | 'onNotice';
export function Txt({ role = 'body', tone = 'ink', style, center, ...props }: Omit<TextProps, 'role'> & { role?: TypeRole; tone?: Tone; center?: boolean; style?: StyleProp<TextStyle> }) {
  const { palette, scale } = useLook(), spec = TYPE[role], k = Math.min(scale, spec.cap);
  return <Text {...props} style={[{ fontFamily: FONT_SET[spec.face], fontSize: spec.size * k, lineHeight: spec.line * k, letterSpacing: spec.track, color: palette[tone] }, center && s.center, style]} />;
}

/** An icon that grows with the words beside it. */
export function Icon({ name, size = 'standard', color }: { name: IconName; size?: IconSize; color: string }) {
  const { scale } = useLook();
  return <View style={s.fixed}><SharedIcon name={name} size={Math.round(iconSize[size] * Math.min(scale, 1.5))} color={color} /></View>;
}

/** A slow change of light across the whole page. No picture in it, only where the brightness falls. */
export function Light({ at }: { at: number }) {
  const { palette, ground } = useLook(), id = `sources-light-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const x = 0.15 + (at % 4) * 0.23, y = ground === 'paper' ? 0.02 : 0.12 + (at % 3) * 0.1;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.page }]} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx={x} cy={y} r={0.85} fx={x} fy={y}>
            <Stop offset="0" stopColor={palette.wash} stopOpacity={1} />
            <Stop offset="1" stopColor={palette.page} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** 0 to 1 once per `run`, on the display's own clock. Used by every chart so numbers and marks arrive together. */
export function useGrow(run: unknown, ms: number = TIME.grow, delay = 0): number {
  const { calm } = useLook(), [t, setT] = useState(calm ? 1 : 0);
  useEffect(() => {
    if (calm || typeof requestAnimationFrame !== 'function') { setT(1); return undefined; }
    let frame = 0, start: number | null = null;
    setT(0);
    const step = (now: number) => {
      start ??= now;
      const x = Math.min(1, Math.max(0, (now - start - delay) / ms));
      setT(1 - (1 - x) ** 3);
      if (x < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [run, ms, delay, calm]);
  return t;
}

/** Text settles into place line by line, as if set on the page. Content is always there; only its position moves. */
export function Settle({ order = 0, children, style }: { order?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useLook(), p = useSharedValue(calm ? 1 : 0);
  useEffect(() => { p.value = calm ? 1 : withDelay(order * 70, withTiming(1, { duration: TIME.lift, easing: motionEasing.out })); }, [p, calm, order]);
  const move = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * p.value, transform: [{ translateY: (1 - p.value) * 18 }] }));
  return <Reanimated.View style={[style, move]}>{children}</Reanimated.View>;
}

/** Opens a block to its own height, pushing what is below down. */
export function Open({ open, children }: { open: boolean; children: ReactNode }) {
  const { calm } = useLook(), [height, setHeight] = useState(0), p = useSharedValue(open ? 1 : 0), first = useRef(true), [kept, setKept] = useState(open);
  useEffect(() => {
    if (open) setKept(true);
    if (first.current) { first.current = false; return undefined; }
    p.value = withTiming(open ? 1 : 0, { duration: calm ? 0 : TIME.open, easing: motionEasing.out });
    if (open) return undefined;
    const timer = setTimeout(() => setKept(false), calm ? 0 : TIME.open);
    return () => clearTimeout(timer);
  }, [open, calm, p]);
  const style = useAnimatedStyle(() => (height === 0 ? { height: p.value === 1 ? undefined : 0, opacity: p.value } : { height: height * p.value, opacity: p.value }), [height]);
  // Under Reduce Motion a block is simply there or not, with nothing to wait for.
  if (calm) return open ? <View>{children}</View> : null;
  if (!open && !kept) return null;
  return (
    <Reanimated.View style={[s.clip, style]}>
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={open ? undefined : s.over}>{children}</View>
    </Reanimated.View>
  );
}

export function Button({ label, onPress, icon, kind = 'solid', disabled, testID, hint, style }: {
  label: string; onPress: () => void; icon?: IconName; kind?: 'solid' | 'soft' | 'plain'; disabled?: boolean; testID?: string; hint?: string; style?: StyleProp<ViewStyle>;
}) {
  const { palette: c } = useLook(), solid = kind === 'solid', off = Boolean(disabled), color = off ? c.soft : solid ? c.onAccent : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, kind !== 'solid' && s.buttonLow, { backgroundColor: off ? c.pressed : solid ? (pressed ? c.accentPressed : c.accent) : kind === 'soft' ? (pressed ? c.pressed : c.raised) : pressed ? c.raised : 'transparent' }, style]}>
      <Label role="strong" color={color}>{label}</Label>
      {icon ? <Icon name={icon} size="inline" color={color} /> : null}
    </Pressable>
  );
}
export function Label({ role = 'strong', color, children, style, lines }: { role?: TypeRole; color: string; children: ReactNode; style?: StyleProp<TextStyle>; lines?: number }) {
  return <Txt role={role} style={[{ color }, style]} numberOfLines={lines}>{children}</Txt>;
}

/** A page with lines on it: the one mark that always means "open the study". */
export function PageMark({ color, size = 20 }: { color: string; size?: number }) {
  const { scale } = useLook(), k = Math.round(size * Math.min(scale, 1.5));
  return (
    <Svg width={k} height={k} style={s.fixed} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6.5 3h8L19 7.5V19a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><Path d="M8.5 12h6.5M8.5 16h4M14 3.4V8h4.6" />
    </Svg>
  );
}

const OpenSource = createContext<(id: SourceId) => void>(() => {});
export const SourceOpener = OpenSource.Provider;
export const useOpenSource = () => useContext(OpenSource);

/** Opens the study behind a sentence. Always sits directly under the sentence it supports. */
export function SourceLink({ id, color, testID }: { id: SourceId; color?: string; testID?: string }) {
  const { palette } = useLook(), open = useOpenSource(), source = sourceOf(id), ink = color ?? palette.mark;
  return (
    <Pressable testID={testID ?? `sources-open-${id}`} accessibilityRole="button" accessibilityLabel={`Open ${linkText(source)}: ${source.name}`} onPress={() => open(id)}
      style={({ pressed }) => [s.link, pressed && s.dimmed]}>
      <PageMark color={ink} />
      <Label role="metaStrong" color={ink} style={s.underline}>{linkText(source)}</Label>
      <Icon name="chevron-right" size="status" color={ink} />
    </Pressable>
  );
}

/** The filled question mark. Its answer opens in place, right under the question. */
export function useHelp(text: string): { button: ReactNode; answer: ReactNode } {
  const { palette: c } = useLook(), [open, setOpen] = useState(false);
  return {
    button: (
      <Pressable testID="sources-why" accessibilityRole="button" accessibilityLabel="Why we ask" aria-expanded={open} onPress={() => setOpen((x) => !x)} style={s.help}>
        <View style={[s.helpDot, { backgroundColor: open ? c.ink : c.mark }]}><Label role="mark" color={c.page} style={s.helpMark}>{open ? '×' : '?'}</Label></View>
      </Pressable>
    ),
    answer: <Open open={open}><View style={[s.helpText, { backgroundColor: c.raised }]}><Txt role="meta" tone="ink">{text}</Txt></View></Open>,
  };
}

export function Heading({ title, why, lead }: { title: string; why?: string; lead?: string }) {
  const help = useHelp(why ?? '');
  return (
    <View style={s.heading}>
      <View style={s.headingRow}><Txt role="title" accessibilityRole="header" style={s.fill}>{title}</Txt>{why ? help.button : null}</View>
      {why ? help.answer : null}
      {lead ? <Txt role="body" tone="soft">{lead}</Txt> : null}
    </View>
  );
}

/** Lets a part of the page ask to be brought fully into view, once it has opened. */
export type Box = { measureInWindow: (then: (x: number, y: number, width: number, height: number) => void) => void };
const RevealContext = createContext<(box: Box | null) => void>(() => {});
export const Reveal = RevealContext.Provider;

/** True where the edge of the study shows under the page. The edge is then the way in, and the answer does not repeat it. */
const EdgeContext = createContext(false);
export const EdgeBelow = EdgeContext.Provider;

/** One answer. When chosen it turns to the research color and opens to the reason and the study behind it. */
export function Answer({ title, detail, because, source, on, onPress, testID }: { title: string; detail?: string; because?: string; source?: SourceId; on: boolean; onPress: () => void; testID: string }) {
  const { palette: c, calm } = useLook(), reveal = useContext(RevealContext), edge = useContext(EdgeContext), short = useWindowDimensions().height < SIZE.short, box = useRef<View | null>(null);
  const choose = () => { onPress(); if (because) setTimeout(() => reveal(box.current), calm ? 30 : TIME.open + 40); };
  return (
    <View ref={box} style={[s.answer, { backgroundColor: on ? c.pick : 'transparent' }]}>
      <Pressable testID={testID} accessibilityRole="radio" aria-checked={on} accessibilityLabel={title} onPress={choose} style={({ pressed }) => [s.answerRow, short && s.answerShort, pressed && !on && { backgroundColor: c.pressed }]}>
        <View style={[s.radio, { borderColor: on ? c.onPick : c.ring }]}>{on ? <View style={[s.radioDot, { backgroundColor: c.onPick }]} /> : null}</View>
        <View style={s.fill}><Label role="heading" color={on ? c.onPick : c.ink}>{title}</Label>{detail ? <Label role="meta" color={on ? c.onPickSoft : c.soft}>{detail}</Label> : null}</View>
      </Pressable>
      {because ? (
        <Open open={on}>
          <View style={s.because}>
            <Label role="body" color={c.onPick}>{because}</Label>
            {source && !edge ? <SourceLink id={source} color={c.onPick} /> : <View style={s.gap6} />}
          </View>
        </Open>
      ) : null}
    </View>
  );
}

export function Chip({ title, on, onPress, testID, role = 'checkbox', raised }: { title: string; on: boolean; onPress: () => void; testID?: string; role?: 'checkbox' | 'radio'; /** On a raised ground, the chip takes the page color. */ raised?: boolean }) {
  const { palette: c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole={role} aria-checked={on} accessibilityLabel={title} onPress={onPress}
      style={({ pressed }) => [s.chip, { borderColor: on ? c.pick : c.ring, backgroundColor: on ? c.pick : pressed ? c.pressed : raised ? c.page : 'transparent' }]}>
      {role === 'checkbox' ? <Icon name={on ? 'check' : 'plus'} size="inline" color={on ? c.onPick : c.soft} /> : null}
      <Label role="strong" color={on ? c.onPick : c.ink}>{title}</Label>
    </Pressable>
  );
}

/** Two to four choices side by side; the chosen ground slides between them. */
export function Tabs<T extends string>({ options, value, onChange, label, testID }: { options: readonly { id: T; title: string }[]; value: T; onChange: (id: T) => void; label: string; testID: string }) {
  const { palette: c, calm, large } = useLook(), [width, setWidth] = useState(0), found = options.findIndex((o) => o.id === value), index = Math.max(0, found), x = useSharedValue(index);
  useEffect(() => { x.value = withTiming(index, { duration: calm ? 0 : TIME.open, easing: motionEasing.out }); }, [index, calm, x]);
  const cell = width / options.length;
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * cell }] }), [cell]);
  if (large) return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.tabsTall}>{options.map((o) => <Chip key={o.id} title={o.title} role="radio" on={o.id === value} onPress={() => onChange(o.id)} testID={`${testID}-${o.id}`} />)}</View>;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.tabs, { backgroundColor: c.raised }]}>
      <View style={s.fillRow} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width && found >= 0 ? <Reanimated.View style={[s.tabGround, { width: cell, backgroundColor: c.pick }, slide]} /> : null}
        {options.map((o) => (
          <Pressable key={o.id} testID={`${testID}-${o.id}`} accessibilityRole="radio" aria-checked={o.id === value} accessibilityLabel={o.title} onPress={() => onChange(o.id)} style={s.tab}>
            <Label role="metaStrong" color={o.id === value ? c.onPick : c.ink} style={s.center}>{o.title}</Label>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** What just changed, with the way back beside it. */
export function UndoLine({ text, onUndo, testID }: { text: string; onUndo: () => void; testID?: string }) {
  const { palette: c } = useLook();
  return (
    <View style={[s.undo, { backgroundColor: c.notice }]} accessibilityLiveRegion="polite">
      <Label role="meta" color={c.onNotice} style={s.fill}>{text}</Label>
      <Pressable testID={testID ?? 'sources-undo'} accessibilityRole="button" accessibilityLabel="Undo" onPress={onUndo} style={s.undoButton}><Icon name="undo-2" size="inline" color={c.onNotice} /><Label role="metaStrong" color={c.onNotice}>Undo</Label></Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  center: { textAlign: 'center' }, fixed: { flexShrink: 0 }, fill: { flex: 1 }, clip: { overflow: 'hidden' }, over: { position: 'absolute', left: 0, right: 0 }, dimmed: { opacity: SIZE.dimmed },
  button: { minHeight: SIZE.button, paddingHorizontal: S.s28, paddingVertical: S.s12, borderRadius: R.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.s10 },
  buttonLow: { minHeight: SIZE.target, paddingHorizontal: S.s20 },
  link: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s8, alignSelf: 'flex-start', paddingRight: S.s12 }, underline: { textDecorationLine: 'underline', flexShrink: 1 },
  help: { width: SIZE.target, minHeight: SIZE.target, alignItems: 'flex-end', justifyContent: 'center' },
  helpDot: { width: SIZE.helpDot, height: SIZE.helpDot, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' }, helpMark: { lineHeight: SIZE.helpDot },
  helpText: { borderRadius: R.field, padding: S.s16, marginBottom: S.s8 },
  heading: { gap: S.s8, marginBottom: S.s8 }, headingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.s4 },
  answer: { borderRadius: R.block, overflow: 'hidden', marginHorizontal: -S.s16 }, answerRow: { minHeight: SIZE.day, flexDirection: 'row', alignItems: 'center', gap: S.s14, paddingHorizontal: S.s16, paddingVertical: S.s14 },
  radio: { flexShrink: 0, width: SIZE.radio, height: SIZE.radio, borderRadius: R.full, borderWidth: SIZE.stroke, alignItems: 'center', justifyContent: 'center' }, radioDot: { width: SIZE.radioDot, height: SIZE.radioDot, borderRadius: R.full },
  answerShort: { minHeight: S.s48, paddingVertical: S.s8 }, gap6: { height: S.s6 },
  because: { paddingLeft: S.s16 + SIZE.radio + S.s14, paddingRight: S.s16, paddingBottom: S.s8, gap: S.s4 },
  chip: { minHeight: SIZE.target, borderWidth: S.hair, borderRadius: R.full, paddingHorizontal: S.s16, paddingVertical: S.s10, flexDirection: 'row', alignItems: 'center', gap: S.s8 },
  tabs: { borderRadius: R.full, padding: S.s4 }, tabsTall: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s8 }, fillRow: { flexDirection: 'row' }, tab: { flex: 1, minHeight: SIZE.target, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.s4 },
  tabGround: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: R.full },
  undo: { borderRadius: R.field, paddingLeft: S.s16, paddingVertical: S.s6, flexDirection: 'row', alignItems: 'center', gap: S.s8 }, undoButton: { minHeight: SIZE.target, paddingHorizontal: S.s16, flexDirection: 'row', alignItems: 'center', gap: S.s6 },
});
